import { describe, expect, it } from "vitest";
import { suggestCategory, toCandidate } from "./import-osm";

describe("OSM import mapping", () => {
  it("suggests categories from OSM tags", () => {
    expect(suggestCategory({ historic: "fort" })).toBe("heritage");
    expect(suggestCategory({ tourism: "museum" })).toBe("arts_making");
    expect(suggestCategory({ amenity: "theatre" })).toBe("live_culture");
    expect(suggestCategory({ leisure: "park" })).toBe("outdoors");
    expect(suggestCategory({ natural: "water", water: "lake" })).toBe("outdoors");
    expect(suggestCategory({ shop: "books" })).toBeNull();
  });

  it("maps a way with a centre point, preferring the English name and cleaning URLs", () => {
    const c = toCandidate({
      type: "way",
      id: 238284090,
      center: { lat: 17.3714, lon: 78.4801 },
      tags: {
        name: "సాలార్ జంగ్ మ్యూజియం",
        "name:en": "Salar Jung Museum",
        tourism: "museum",
        website: "salarjungmuseum.in; https://other.example",
        opening_hours: "Sa-Th 10:00-17:00",
        fee: "yes",
      },
    });
    expect(c).toMatchObject({
      id: "osm:way/238284090",
      sourceId: "src_osm",
      name: "Salar Jung Museum",
      suggestedCategoryId: "arts_making",
      lat: 17.3714,
      lng: 78.4801,
      website: "https://salarjungmuseum.in/",
      openingHours: "Sa-Th 10:00-17:00",
      feeTag: "yes",
    });
    expect(c!.sourceLicense).toContain("ODbL");
  });

  it("skips unnamed or location-less elements", () => {
    expect(toCandidate({ type: "node", id: 1, lat: 17.4, lon: 78.4, tags: {} })).toBeNull();
    expect(toCandidate({ type: "relation", id: 2, tags: { name: "X" } })).toBeNull();
  });
});
