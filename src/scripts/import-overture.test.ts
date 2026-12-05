import { describe, expect, it } from "vitest";
import { buildQuery, mapCategory, toCandidate, type OvertureRow } from "./import-overture";

const row = (over: Partial<OvertureRow> = {}): OvertureRow => ({
  id: "08f2a1b2c3d4e5f6",
  name: "Lock N Escape",
  primary: "escape_room",
  alternates: null,
  basicCategory: "gaming_venue",
  confidence: 0.979,
  operatingStatus: null,
  website: "www.locknescape.in",
  phone: "+919121030033",
  address: "3rd Floor, Aztec Towers, Road No. 1",
  locality: "Hyderabad",
  postcode: "500034",
  brand: null,
  brandWikidata: null,
  datasets: ["meta", "Overture"],
  licenses: ["CDLA-Permissive-2.0"],
  lat: 17.4156,
  lng: 78.4482,
  ...over,
});

describe("Overture import mapping", () => {
  it("maps Overture taxonomy labels to our categories", () => {
    expect(mapCategory("cafe")).toBe("food_drink");
    expect(mapCategory("tea_room")).toBe("food_drink");
    expect(mapCategory("bowling_alley")).toBe("play_movement");
    expect(mapCategory("art_gallery")).toBe("arts_making");
    expect(mapCategory("comedy_club")).toBe("live_culture");
    expect(mapCategory("bookstore")).toBe("quiet_places");
    expect(mapCategory("park")).toBeNull(); // parks come from OSM
    expect(mapCategory("pharmacy")).toBeNull();
    expect(mapCategory(null)).toBeNull();
  });

  it("falls back to alternate categories", () => {
    expect(mapCategory("restaurant", ["shopping", "board_game_cafe"])).toBe("food_drink");
  });

  it("builds a separate src_overture candidate with flattened attribution tags", () => {
    const c = toCandidate(row());
    expect(c).toMatchObject({
      id: "overture:08f2a1b2c3d4e5f6",
      sourceId: "src_overture",
      name: "Lock N Escape",
      suggestedCategoryId: "play_movement",
      lat: 17.4156,
      lng: 78.4482,
      website: "https://www.locknescape.in/",
      openingHours: null,
      feeTag: null,
    });
    expect(c!.sourceLicense).toContain("CDLA-Permissive-2.0");
    expect(c!.rawTags).toEqual({
      category: "escape_room",
      basic_category: "gaming_venue",
      confidence: "0.979",
      address: "3rd Floor, Aztec Towers, Road No. 1",
      locality: "Hyderabad",
      postcode: "500034",
      phone: "+919121030033",
      source_datasets: "meta;Overture",
      source_licenses: "CDLA-Permissive-2.0",
    });
    expect(Object.values(c!.rawTags).every((v) => typeof v === "string")).toBe(true);
  });

  it("drops low-confidence, closed, unmapped, unnamed or location-less rows", () => {
    expect(toCandidate(row({ confidence: 0.4 }))).toBeNull();
    expect(toCandidate(row({ confidence: 0.4 }), 0.3)).not.toBeNull();
    expect(toCandidate(row({ confidence: null }))).toBeNull();
    expect(toCandidate(row({ operatingStatus: "permanently_closed" }))).toBeNull();
    expect(toCandidate(row({ operatingStatus: "open" }))).not.toBeNull();
    expect(toCandidate(row({ primary: "pharmacy" }))).toBeNull();
    expect(toCandidate(row({ name: "  " }))).toBeNull();
    expect(toCandidate(row({ lat: null }))).toBeNull();
  });

  it("ignores Google Maps links as websites", () => {
    expect(toCandidate(row({ website: "https://www.google.com/maps/place/X" }))!.website).toBeNull();
  });

  it("filters by bbox and release in the DuckDB query", () => {
    const q = buildQuery("2026-11-18.0", 0.6);
    expect(q).toContain("release/2026-11-18.0/theme=places/type=place/*");
    expect(q).toContain("bbox.xmin <= 78.65");
    expect(q).toContain("confidence >= 0.6");
    expect(() => buildQuery("2026-11-18.0'; DROP", 0.6)).toThrow();
  });
});
