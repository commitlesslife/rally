import { describe, expect, it } from "vitest";
import { validateCurated } from "./import-curated";

const good = {
  id: "act_cur_chowmahalla_palace",
  title: "Visit Chowmahalla Palace",
  shortSummary: "The Nizams' grand palace complex in the Old City.",
  categoryId: "heritage",
  tagIds: ["tag_monuments"],
  moodTags: ["curious"],
  avoidConflicts: [],
  localityId: "loc_old_city",
  lat: 17.3578,
  lng: 78.4717,
  recurringScheduleText: "Saturday-Thursday · 10:00-17:00",
  durationMinutes: null,
  priceMinPaise: 15000,
  priceMaxPaise: 15000,
  priceUnit: "per_person",
  mandatoryFeeNote: "Indian adults Rs 150",
  ageNote: null,
  indoorOutdoor: "indoor",
  bookingRequired: false,
  officialUrl: "https://www.chowmahalla.in/",
  brandKey: null,
  dataStatus: "verified_current",
  checkedAt: "2026-12-07T12:00:00+05:30",
  sourceRecordId: "row-16",
};

describe("curated places import", () => {
  it("accepts a well-formed row", () => {
    expect(validateCurated([good])).toEqual({ rows: [good], errors: [] });
  });

  it("rejects bad taxonomy, prices that pretend to be known, and junk links", () => {
    const bad = [
      { ...good, id: "act_cur_a", categoryId: "nightclubs" },
      { ...good, id: "act_cur_b", tagIds: ["tag_made_up"] },
      { ...good, id: "act_cur_c", priceMinPaise: null, priceMaxPaise: null }, // unit without price
      { ...good, id: "act_cur_d", priceUnit: "free" }, // free but 15000
      { ...good, id: "act_cur_e", officialUrl: "javascript:alert(1)" },
      { ...good, id: "act_cur_f", lat: 12.97, lng: 77.59 }, // Bengaluru
      { ...good, id: "act_cur_g", extra: "field" },
    ];
    const { rows, errors } = validateCurated(bad);
    expect(rows).toHaveLength(0);
    expect(errors).toHaveLength(7);
  });

  it("labels every photo, and needs a licence for photos from a source page", () => {
    const photo = { imageUrl: "/photos/act_cur_chowmahalla_palace.jpg", imageCredit: "A. Photographer", imageLicense: "CC BY-SA 4.0", imageSourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" };
    expect(validateCurated([{ ...good, ...photo }]).errors).toEqual([]);
    expect(validateCurated([{ ...good, ...photo, imageCredit: null }]).errors).toHaveLength(1);
    expect(validateCurated([{ ...good, ...photo, imageLicense: null }]).errors).toHaveLength(1);
    expect(validateCurated([{ ...good, ...photo, imageCredit: "Habitat Cafe", imageLicense: null, imageSourceUrl: null }]).errors).toEqual([]);
    expect(validateCurated([{ ...good, ...photo, imageGallery: ["/photos/x_2.jpg", "/photos/x_3.jpg"] }]).errors).toEqual([]);
    expect(validateCurated([{ ...good, imageGallery: ["/photos/x_2.jpg"] }]).errors).toHaveLength(1); // gallery without a main photo
    expect(validateCurated([{ ...good, ...photo, imageUrl: "https://evil.example/x.jpg" }]).errors).toHaveLength(1);
  });

  it("flags duplicate ids", () => {
    expect(validateCurated([good, good]).errors).toEqual(["row 1: duplicate id act_cur_chowmahalla_palace"]);
  });
});
