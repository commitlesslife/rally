/**
 * Pull named parks, lakes, museums, galleries, heritage sites, viewpoints and
 * theatres in Hyderabad from OpenStreetMap (Overpass API) into the
 * `catalog_candidates` review queue. Nothing goes live until an admin
 * promotes it in /admin (Import queue tab).
 *
 *   DATABASE_URL=... npx tsx src/scripts/import-osm.ts
 *   npx tsx src/scripts/import-osm.ts --out=osm-candidates.json   # dry run, no DB
 *
 * Data © OpenStreetMap contributors, ODbL 1.0. Keep OSM-derived records
 * separate from other datasets (see docs/DATA-SOURCES.md).
 */
import { writeFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { getDb, getPool } from "@/db";
import { catalogCandidates } from "@/db/schema";
import { OSM_SOURCE_ID } from "@/content/seed/hyderabad-catalog";

// Public instances (shared, often busy). Set OVERPASS_URL to use your own.
const OVERPASS_URLS = process.env.OVERPASS_URL
  ? [process.env.OVERPASS_URL]
  : [
      "https://overpass-api.de/api/interpreter",
      "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
    ];
// Greater Hyderabad: south, west, north, east
const BBOX = "17.25,78.25,17.60,78.65";

const QUERY = `
[out:json][timeout:120];
(
  nwr["leisure"="park"]["name"](${BBOX});
  nwr["leisure"="nature_reserve"]["name"](${BBOX});
  nwr["natural"="water"]["water"="lake"]["name"](${BBOX});
  nwr["tourism"="viewpoint"]["name"](${BBOX});
  nwr["tourism"="museum"]["name"](${BBOX});
  nwr["tourism"="gallery"]["name"](${BBOX});
  nwr["amenity"="arts_centre"]["name"](${BBOX});
  nwr["amenity"="theatre"]["name"](${BBOX});
  nwr["historic"~"^(fort|castle|monument|ruins|archaeological_site|palace|tomb|memorial)$"]["name"](${BBOX});
);
out center tags;
`;

interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface Candidate {
  id: string;
  sourceId: string;
  sourceLicense: string;
  name: string;
  suggestedCategoryId: string | null;
  rawTags: Record<string, string>;
  lat: number;
  lng: number;
  website: string | null;
  openingHours: string | null;
  feeTag: string | null;
}

export function suggestCategory(tags: Record<string, string>): string | null {
  if (tags.historic) return "heritage";
  if (tags.tourism === "museum" || tags.tourism === "gallery" || tags.amenity === "arts_centre") {
    return "arts_making";
  }
  if (tags.amenity === "theatre") return "live_culture";
  if (
    tags.leisure === "park" ||
    tags.leisure === "nature_reserve" ||
    tags.natural === "water" ||
    tags.tourism === "viewpoint"
  ) {
    return "outdoors";
  }
  return null;
}

function cleanUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const url = raw.split(";")[0]!.trim();
  if (!url) return null;
  const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    return new URL(withScheme).toString();
  } catch {
    return null;
  }
}

export function toCandidate(el: OsmElement): Candidate | null {
  const tags = el.tags ?? {};
  const name = (tags["name:en"] ?? tags.name)?.trim();
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (!name || lat === undefined || lng === undefined) return null;
  return {
    id: `osm:${el.type}/${el.id}`,
    sourceId: OSM_SOURCE_ID,
    sourceLicense: "ODbL 1.0 · © OpenStreetMap contributors",
    name,
    suggestedCategoryId: suggestCategory(tags),
    rawTags: tags,
    lat,
    lng,
    website: cleanUrl(tags.website ?? tags["contact:website"] ?? tags.url),
    openingHours: tags.opening_hours ?? null,
    feeTag: tags.fee ?? null,
  };
}

/** POST the query, rotating instances and backing off when they are busy. */
async function fetchOverpass(): Promise<{ elements: OsmElement[] }> {
  const delays = [0, 20_000, 45_000, 90_000];
  for (let attempt = 0; ; attempt++) {
    const url = OVERPASS_URLS[attempt % OVERPASS_URLS.length]!;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "rally-catalog-importer/0.1 (low-volume batch import)",
      },
      body: new URLSearchParams({ data: QUERY }).toString(),
    });
    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (res.ok && isJson) return (await res.json()) as { elements: OsmElement[] };
    // Instances report runtime errors (timeouts, broken DB) as HTML with status 200.
    const retryable = [429, 502, 503, 504].includes(res.status) || (res.ok && !isJson);
    if (!retryable || attempt >= delays.length) {
      throw new Error(`Overpass ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    console.warn(`${url} busy (${res.status}); retrying in ${delays[attempt]! / 1000}s…`);
    await new Promise((r) => setTimeout(r, delays[attempt]));
  }
}

async function main() {
  const outArg = process.argv.find((a) => a.startsWith("--out="))?.slice("--out=".length);

  console.log(`Querying Overpass for bbox ${BBOX}…`);
  const { elements } = await fetchOverpass();

  const byId = new Map<string, Candidate>();
  for (const el of elements) {
    const c = toCandidate(el);
    if (c) byId.set(c.id, c);
  }
  const candidates = [...byId.values()];
  const counts = candidates.reduce<Record<string, number>>((acc, c) => {
    const k = c.suggestedCategoryId ?? "uncategorised";
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`Found ${candidates.length} named places:`, counts);

  if (outArg) {
    writeFileSync(outArg, JSON.stringify(candidates, null, 2));
    console.log(`Wrote ${outArg}`);
    return;
  }

  const db = getDb();
  if (!db) throw new Error("DATABASE_URL is not configured (or pass --out=file.json for a dry run).");

  for (const c of candidates) {
    await db
      .insert(catalogCandidates)
      .values(c)
      .onConflictDoUpdate({
        target: catalogCandidates.id,
        // Refresh OSM facts but never reset an admin's promote/reject decision.
        set: {
          name: c.name,
          suggestedCategoryId: c.suggestedCategoryId,
          rawTags: c.rawTags,
          lat: c.lat,
          lng: c.lng,
          website: c.website,
          openingHours: c.openingHours,
          feeTag: c.feeTag,
          importedAt: sql`now()`,
        },
      });
  }
  console.log(`Upserted ${candidates.length} candidates into catalog_candidates.`);
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/import-osm.ts");
if (isDirectRun) {
  main()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => getPool()?.end());
}
