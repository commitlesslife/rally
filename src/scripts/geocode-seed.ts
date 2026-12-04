/**
 * One-off: resolve coordinates for seed localities and real seed venues from
 * OpenStreetMap Nominatim (ODbL). Respects the Nominatim usage policy:
 * max 1 request/second, identifying User-Agent, results cached in a file.
 *
 *   npx tsx src/scripts/geocode-seed.ts
 *
 * Writes src/content/geo/hyderabad-geo.json (committed; re-run only to refresh).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const QUERIES: Record<string, string> = {
  // Localities (origin areas)
  loc_gachibowli: "Gachibowli, Hyderabad, Telangana",
  loc_jubilee_hills: "Jubilee Hills, Hyderabad, Telangana",
  loc_banjara_hills: "Banjara Hills, Hyderabad, Telangana",
  loc_madhapur: "Madhapur, Hyderabad, Telangana",
  loc_kondapur: "Kondapur, Hyderabad, Telangana",
  loc_tank_bund: "Hussain Sagar, Hyderabad, Telangana",
  loc_old_city: "Charminar, Hyderabad, Telangana",
  loc_secunderabad: "Secunderabad, Telangana",
  loc_sainikpuri: "Sainikpuri, Hyderabad",
  loc_begumpet: "Begumpet, Hyderabad, Telangana",
  // Real venues in the seed catalog
  ven_kbr_park: "KBR National Park, Hyderabad",
  ven_lamakaan: "Lamakaan, Banjara Hills, Hyderabad",
  ven_shilparamam: "Shilparamam, Madhapur, Hyderabad",
  ven_salar_jung: "Salar Jung Museum, Hyderabad",
  ven_golconda: "Golconda Fort, Hyderabad",
  ven_nimrah_charminar: "Charminar, Hyderabad",
  ven_durgam_cheruvu: "Durgam Cheruvu, Hyderabad",
};

interface GeoPoint {
  lat: number;
  lng: number;
  displayName: string;
  osmType: string;
  osmId: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function geocode(q: string): Promise<GeoPoint | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "in");
  const res = await fetch(url, {
    headers: { "User-Agent": "rally-seed-geocoder/0.1 (one-off dev script)" },
  });
  if (!res.ok) throw new Error(`Nominatim ${res.status} for ${q}`);
  const [hit] = (await res.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
    osm_type: string;
    osm_id: number;
  }>;
  if (!hit) return null;
  return {
    lat: Number(hit.lat),
    lng: Number(hit.lon),
    displayName: hit.display_name,
    osmType: hit.osm_type,
    osmId: hit.osm_id,
  };
}

// Rough Hyderabad metro bounding box: reject anything outside it.
const inHyderabad = (p: GeoPoint) => p.lat > 17.2 && p.lat < 17.65 && p.lng > 78.2 && p.lng < 78.7;

async function main() {
  const out: Record<string, GeoPoint> = {};
  for (const [id, q] of Object.entries(QUERIES)) {
    const hit = await geocode(q);
    if (!hit || !inHyderabad(hit)) {
      console.warn(`SKIP ${id}: ${hit ? "outside Hyderabad bbox" : "no result"} (${q})`);
    } else {
      out[id] = hit;
      console.log(`${id}: ${hit.lat.toFixed(5)}, ${hit.lng.toFixed(5)}  ${hit.displayName.slice(0, 70)}`);
    }
    await sleep(1100);
  }
  const dir = path.join(process.cwd(), "src", "content", "geo");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, "hyderabad-geo.json"),
    JSON.stringify(
      {
        attribution: "© OpenStreetMap contributors (ODbL), via Nominatim",
        generatedAt: new Date().toISOString(),
        points: out,
      },
      null,
      2,
    ) + "\n",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
