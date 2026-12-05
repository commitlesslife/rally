/**
 * Pull group-outing venues (cafés, dessert shops, bowling, escape rooms,
 * arcades, studios, galleries, music/comedy venues, bookstores…) in Hyderabad
 * from Overture Maps Places into the `catalog_candidates` review queue.
 * Nothing goes live until an admin promotes it in /admin (Import queue tab).
 *
 *   DATABASE_URL=... npx tsx src/scripts/import-overture.ts
 *   npx tsx src/scripts/import-overture.ts --out=overture-candidates.json   # dry run, no DB
 *
 * Env: OVERTURE_RELEASE (e.g. "2026-11-18.0", or "latest" to ask the STAC
 * catalog), OVERTURE_MIN_CONFIDENCE (default 0.6).
 *
 * Data: Overture Maps Foundation, CDLA-Permissive-2.0 (some upstream sources
 * carry their own notes, e.g. Foursquare Apache-2.0). Per-record source
 * datasets/licences are kept in rawTags for attribution. Overture records are
 * NEVER merged or deduped with OSM (ODbL) records — they stay separate
 * candidates under sourceId "src_overture" (docs/DATA-SOURCES.md).
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { sql } from "drizzle-orm";
import { getDb, getPool } from "@/db";
import { catalogCandidates } from "@/db/schema";
import type { DuckDBConnection } from "@duckdb/node-api";
import type { Candidate } from "./import-osm";

import { OVERTURE_SOURCE_ID } from "@/content/seed/hyderabad-catalog";
export { OVERTURE_SOURCE_ID };
export const OVERTURE_LICENSE = "CDLA-Permissive-2.0 · Overture Maps Foundation";
export const DEFAULT_RELEASE = "2026-11-18.0";

// Greater Hyderabad (same box as import-osm.ts)
const BBOX = { south: 17.25, west: 78.25, north: 17.6, east: 78.65 };

/**
 * Overture `taxonomy.primary` (or an alternate) → our category id.
 * Parks/lakes/heritage come from OSM instead. Cinemas, bars and clubs are
 * deliberately left out.
 */
export const CATEGORY_MAP: Readonly<Record<string, string>> = {
  // food_drink: cafés, tea, bakeries, dessert
  cafe: "food_drink",
  coffee_shop: "food_drink",
  coffee_roastery: "food_drink",
  tea_room: "food_drink",
  bubble_tea_shop: "food_drink",
  board_game_cafe: "food_drink",
  bakery: "food_drink",
  patisserie_cake_shop: "food_drink",
  dessert_shop: "food_drink",
  ice_cream_shop: "food_drink",
  frozen_yoghurt_shop: "food_drink",
  chocolatier: "food_drink",
  donut_shop: "food_drink",
  // play_movement: games & active fun
  bowling_alley: "play_movement",
  escape_room: "play_movement",
  arcade: "play_movement",
  pool_billiards: "play_movement",
  laser_tag: "play_movement",
  paintball: "play_movement",
  go_kart_club: "play_movement",
  go_kart_track: "play_movement",
  trampoline_park: "play_movement",
  climbing_gym: "play_movement",
  rock_climbing_spot: "play_movement",
  indoor_playcenter: "play_movement",
  roller_skating_rink: "play_movement",
  ice_skating_rink: "play_movement",
  archery_range: "play_movement",
  amusement_park: "play_movement",
  // arts_making: studios, workshops, galleries, museums
  artist_studio: "arts_making",
  arts_and_crafts_space: "arts_making",
  pottery_studio: "arts_making",
  ceramics_studio: "arts_making",
  art_school: "arts_making",
  cooking_school: "arts_making",
  art_gallery: "arts_making",
  museum: "arts_making",
  art_museum: "arts_making",
  history_museum: "arts_making",
  science_museum: "arts_making",
  community_museum: "arts_making",
  // live_culture: performance venues
  music_venue: "live_culture",
  jazz_and_blues: "live_culture",
  comedy_club: "live_culture",
  theatre_venue: "live_culture",
  performing_arts_venue: "live_culture",
  cultural_center: "live_culture",
  // quiet_places: books
  bookstore: "quiet_places",
  comic_books_store: "quiet_places",
  books_music_and_video_store: "quiet_places",
  library: "quiet_places",
};

const CLOSED_STATUSES = new Set(["permanently_closed", "temporarily_closed", "closed"]);

/** Category from the primary label, falling back to the first mapped alternate. */
export function mapCategory(primary: string | null, alternates: readonly string[] = []): string | null {
  if (primary && CATEGORY_MAP[primary]) return CATEGORY_MAP[primary]!;
  for (const alt of alternates) if (CATEGORY_MAP[alt]) return CATEGORY_MAP[alt]!;
  return null;
}

/** One flattened row as returned by the DuckDB query below. */
export interface OvertureRow {
  id: string;
  name: string | null;
  primary: string | null;
  alternates: string[] | null;
  basicCategory: string | null;
  confidence: number | null;
  operatingStatus: string | null;
  website: string | null;
  phone: string | null;
  address: string | null;
  locality: string | null;
  postcode: string | null;
  brand: string | null;
  brandWikidata: string | null;
  datasets: string[] | null;
  licenses: string[] | null;
  lat: number | null;
  lng: number | null;
}

function cleanUrl(raw: string | null): string | null {
  const url = raw?.trim();
  if (!url) return null;
  const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    const parsed = new URL(withScheme);
    // Some records carry a Google Maps link instead of a venue website.
    if (/(^|\.)google\.[a-z.]+$/i.test(parsed.hostname) || parsed.hostname === "goo.gl") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function toCandidate(row: OvertureRow, minConfidence = 0.6): Candidate | null {
  const name = row.name?.trim();
  if (!row.id || !name || row.lat == null || row.lng == null) return null;
  if (row.confidence == null || row.confidence < minConfidence) return null;
  if (row.operatingStatus && CLOSED_STATUSES.has(row.operatingStatus)) return null;
  const suggestedCategoryId = mapCategory(row.primary, row.alternates ?? []);
  if (!suggestedCategoryId) return null;

  const rawTags: Record<string, string> = {};
  const put = (k: string, v: string | number | null | undefined) => {
    if (v !== null && v !== undefined && String(v).trim() !== "") rawTags[k] = String(v);
  };
  put("category", row.primary);
  put("alternate_categories", row.alternates?.join(";"));
  put("basic_category", row.basicCategory);
  put("confidence", Math.round(row.confidence * 1000) / 1000);
  put("operating_status", row.operatingStatus);
  put("address", row.address);
  put("locality", row.locality);
  put("postcode", row.postcode);
  put("phone", row.phone);
  put("brand", row.brand);
  put("brand_wikidata", row.brandWikidata);
  put("source_datasets", row.datasets?.join(";"));
  put("source_licenses", row.licenses?.join(";"));

  return {
    id: `overture:${row.id}`,
    sourceId: OVERTURE_SOURCE_ID,
    sourceLicense: OVERTURE_LICENSE,
    name,
    suggestedCategoryId,
    rawTags,
    lat: row.lat,
    lng: row.lng,
    website: cleanUrl(row.website),
    openingHours: null, // Overture has no opening hours
    feeTag: null,
  };
}

const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;

export function buildQuery(release: string, minConfidence: number): string {
  if (!/^\d{4}-\d{2}-\d{2}\.\d+$/.test(release)) throw new Error(`Bad OVERTURE_RELEASE: ${release}`);
  const cats = Object.keys(CATEGORY_MAP).map(sqlString).join(", ");
  const { south, west, north, east } = BBOX;
  return `
SELECT
  id,
  names.primary AS name,
  taxonomy.primary AS "primary",
  taxonomy.alternates AS alternates,
  basic_category AS "basicCategory",
  confidence,
  operating_status AS "operatingStatus",
  websites[1] AS website,
  phones[1] AS phone,
  addresses[1].freeform AS address,
  addresses[1].locality AS locality,
  addresses[1].postcode AS postcode,
  brand.names.primary AS brand,
  brand.wikidata AS "brandWikidata",
  list_distinct(list_transform(sources, lambda s: s.dataset)) AS datasets,
  list_distinct(list_transform(sources, lambda s: s.license)) AS licenses,
  (bbox.ymin + bbox.ymax) / 2 AS lat,
  (bbox.xmin + bbox.xmax) / 2 AS lng
FROM read_parquet('s3://overturemaps-us-west-2/release/${release}/theme=places/type=place/*')
WHERE bbox.xmin <= ${east} AND bbox.xmax >= ${west}
  AND bbox.ymin <= ${north} AND bbox.ymax >= ${south}
  AND confidence >= ${minConfidence}
  AND (operating_status IS NULL OR operating_status = 'open')
  AND (taxonomy.primary IN (${cats}) OR list_has_any(taxonomy.alternates, [${cats}]))
`;
}

async function resolveRelease(): Promise<string> {
  const env = process.env.OVERTURE_RELEASE?.trim();
  if (env && env !== "latest") return env;
  if (env === "latest") {
    const res = await fetch("https://stac.overturemaps.org/catalog.json");
    const latest = res.ok ? ((await res.json()) as { latest?: string }).latest : undefined;
    if (latest) return latest;
    console.warn("Could not read the latest release from STAC; using the default.");
  }
  return DEFAULT_RELEASE;
}

/**
 * Load httpfs. DuckDB's own extension download can hang on some Windows
 * networks, so if httpfs isn't installed yet we fetch it with Node and
 * INSTALL it from a local file (it's the signed official build).
 */
async function ensureHttpfs(conn: DuckDBConnection) {
  await conn.run("SET autoinstall_known_extensions = false");
  try {
    await conn.run("LOAD httpfs");
    return;
  } catch {
    // not installed yet
  }
  const version = String((await conn.runAndReadAll("SELECT version() AS v")).getRowObjectsJson()[0]!.v);
  const platform = String((await conn.runAndReadAll("PRAGMA platform")).getRowObjectsJson()[0]!.platform);
  const url = `https://extensions.duckdb.org/${version}/${platform}/httpfs.duckdb_extension.gz`;
  console.log(`Downloading DuckDB httpfs extension from ${url}…`);
  let gz: Buffer | null = null;
  for (let attempt = 1; !gz; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      gz = Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt >= 4) throw new Error(`httpfs download failed: ${String(err)}`);
      console.warn(`httpfs download stalled (${String(err)}); retrying…`);
    }
  }
  // DuckDB derives the extension name from the file name, so it must be httpfs.duckdb_extension.
  const file = path.join(mkdtempSync(path.join(tmpdir(), "duckdb-httpfs-")), "httpfs.duckdb_extension");
  writeFileSync(file, gunzipSync(gz));
  await conn.run(`INSTALL ${sqlString(file.replace(/\\/g, "/"))}`);
  await conn.run("LOAD httpfs");
}

async function queryOverture(release: string, minConfidence: number): Promise<OvertureRow[]> {
  const { DuckDBInstance } = await import("@duckdb/node-api");
  const instance = await DuckDBInstance.create(":memory:");
  const conn = await instance.connect();
  try {
    await ensureHttpfs(conn);
    await conn.run("SET s3_region = 'us-west-2'");
    const reader = await conn.runAndReadAll(buildQuery(release, minConfidence));
    return reader.getRowObjectsJson() as unknown as OvertureRow[];
  } finally {
    conn.closeSync();
    instance.closeSync();
  }
}

async function main() {
  const outArg = process.argv.find((a) => a.startsWith("--out="))?.slice("--out=".length);
  const minConfidence = Number(process.env.OVERTURE_MIN_CONFIDENCE ?? 0.6);
  if (!Number.isFinite(minConfidence)) throw new Error("OVERTURE_MIN_CONFIDENCE must be a number");
  const release = await resolveRelease();

  console.log(`Querying Overture places ${release} for Hyderabad (confidence ≥ ${minConfidence})…`);
  const started = Date.now();
  const rows = await queryOverture(release, minConfidence);
  console.log(`Scanned in ${((Date.now() - started) / 1000).toFixed(1)}s; ${rows.length} matching rows.`);

  const byId = new Map<string, Candidate>();
  for (const row of rows) {
    const c = toCandidate(row, minConfidence);
    if (c) byId.set(c.id, c);
  }
  const candidates = [...byId.values()];
  const counts = candidates.reduce<Record<string, number>>((acc, c) => {
    const k = c.suggestedCategoryId ?? "uncategorised";
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`Found ${candidates.length} places:`, counts);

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
        // Refresh Overture facts but never reset an admin's promote/reject decision.
        set: {
          name: c.name,
          sourceLicense: c.sourceLicense,
          suggestedCategoryId: c.suggestedCategoryId,
          rawTags: c.rawTags,
          lat: c.lat,
          lng: c.lng,
          website: c.website,
          importedAt: sql`now()`,
        },
      });
  }
  console.log(`Upserted ${candidates.length} candidates into catalog_candidates.`);
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/import-overture.ts");
if (isDirectRun) {
  main()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => getPool()?.end());
}
