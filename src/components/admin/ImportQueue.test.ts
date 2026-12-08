import { describe, expect, it } from "vitest";
import { findLikelyDuplicates } from "./ImportQueue";

const cand = (id: string, name: string, lat: number, lng: number, sourceId = "src_osm") => ({
  id,
  sourceId,
  sourceLicense: "ODbL",
  name,
  suggestedCategoryId: null,
  lat,
  lng,
  website: null,
  openingHours: null,
  feeTag: null,
  rawTags: {},
});

describe("import queue duplicate flags", () => {
  it("flags the same place listed twice nearby, not different places", () => {
    const dupes = findLikelyDuplicates([
      cand("osm:way/1", "KBR National Park", 17.4239, 78.4231),
      cand("overture:a", "K.B.R. National Park", 17.4243, 78.4236, "src_overture"), // ~70 m away, odd spelling
      cand("overture:b", "KBR National Park", 17.4300, 78.4400, "src_overture"), // ~1.9 km away: different gate
      cand("osm:node/2", "Ravindra Bharathi Theatre", 17.4017, 78.4683),
      cand("osm:node/3", "Lamakaan", 17.4205, 78.4410),
    ]);
    expect(dupes.get("osm:way/1")?.map((c) => c.id)).toEqual(["overture:a"]);
    expect(dupes.has("overture:b")).toBe(false);
    expect(dupes.has("osm:node/2")).toBe(false);
  });
});
