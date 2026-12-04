import geo from "./hyderabad-geo.json";

/** Coordinates for seed localities (loc_*) and seed venues (ven_*), from OSM Nominatim. */
export const SEED_GEO_ATTRIBUTION = geo.attribution;

const points = geo.points as Record<string, { lat: number; lng: number }>;

export function seedPoint(id: string | null | undefined): { lat: number; lng: number } | null {
  if (!id) return null;
  const p = points[id];
  return p ? { lat: p.lat, lng: p.lng } : null;
}
