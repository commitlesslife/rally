import { describe, expect, it } from "vitest";
import { validateDayTrips } from "./import-daytrips";

const dest = {
  id: "dest_bhongir",
  name: "Bhongir Fort",
  region: "Yadadri Bhuvanagiri District, Telangana",
  minDurationHours: 5,
  maxDurationHours: 8,
  approxTravelTimeLabel: "About 1.5 hrs by road",
  transportNotes: "Road trip via NH163.",
  seasonNotes: null,
  officialUrl: "https://tourism.telangana.gov.in/",
  checkedAt: "2026-12-09T10:00:00+05:30",
};
const act = {
  id: "act_dt_bhongir",
  destinationId: "dest_bhongir",
  title: "Climb Bhongir Fort",
  shortSummary: "A rock-top fort with wide views over the plains.",
  categoryId: "heritage",
  tagIds: ["tag_monuments"],
  moodTags: [],
  avoidConflicts: [],
  recurringScheduleText: null,
  durationMinutes: 180,
  approxTravelMinutes: 90,
  priceMinPaise: null,
  priceMaxPaise: null,
  priceUnit: null,
  mandatoryFeeNote: null,
  ageNote: null,
  indoorOutdoor: "outdoor",
  bookingRequired: false,
  officialUrl: "https://tourism.telangana.gov.in/",
  dataStatus: "needs_confirmation",
  evidence: ["https://tourism.telangana.gov.in/ - checked"],
};

describe("day-trip import", () => {
  it("accepts a well-formed file", () => {
    expect(validateDayTrips({ destinations: [dest], activities: [act] }).errors).toEqual([]);
  });

  it("rejects orphans, guessed prices and missing evidence", () => {
    const { errors } = validateDayTrips({
      destinations: [dest],
      activities: [
        { ...act, id: "act_dt_a", destinationId: "dest_nowhere" },
        { ...act, id: "act_dt_b", priceUnit: "per_person" },
        { ...act, id: "act_dt_c", evidence: [] },
      ],
    });
    expect(errors).toHaveLength(3);
  });
});
