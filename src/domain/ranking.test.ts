import { describe, expect, it } from "vitest";
import { generateRecommendations } from "./ranking";
import type { CatalogActivity, ParticipantPreference, PlanConstraints } from "./types";

function makeActivity(overrides: Partial<CatalogActivity>): CatalogActivity {
  return {
    id: "act_default",
    kind: "place",
    title: "Default Activity",
    shortSummary: "Summary",
    categoryId: "outdoors",
    tagIds: ["tag_walks"],
    moodTags: ["chill"],
    avoidConflicts: [],
    cityId: "hyd",
    localityId: "loc_jubilee_hills",
    localityName: "Jubilee Hills",
    destinationId: null,
    destinationName: null,
    startAt: null,
    endAt: null,
    recurringScheduleText: "Daily",
    durationMinutes: 90,
    approxTravelMinutes: 20,
    travelEstimateSource: "Demo estimate",
    lat: null,
    lng: null,
    groupMin: 1,
    groupMax: 10,
    priceMinPaise: 10000,
    priceMaxPaise: 10000,
    priceUnit: "per_person",
    currency: "INR",
    mandatoryFeeNote: null,
    ageMin: null,
    ageNote: null,
    accessibilityTags: [],
    indoorOutdoor: "outdoor",
    bookingRequired: false,
    officialUrl: "https://example.org",
    sourceId: "src_rally_demo_hyd",
    sourceName: "Demo",
    sourceAttribution: "Demo fixture",
    permissionStatus: "demo_only",
    checkedAt: new Date("2026-11-20T10:00:00+05:30"),
    validUntil: new Date("2027-06-01T00:00:00+05:30"),
    dataStatus: "source_listed",
    ...overrides,
  };
}

function makePlan(overrides: Partial<PlanConstraints> = {}): PlanConstraints {
  return {
    cityId: "hyd",
    outingScope: "local",
    originLabel: "Gachibowli",
    outingStart: new Date("2026-11-28T16:00:00+05:30"),
    durationMinutes: 180,
    groupSize: 3,
    travelMode: "cab_auto",
    maxTravelMinutes: 45,
    budgetMode: "per_person",
    budgetAmountPaise: 50000, // ₹500
    budgetCurrency: "INR",
    transportIncluded: false,
    brokeMode: false,
    includeUnconfirmedPrices: false,
    ...overrides,
  };
}

describe("Rally deterministic domain engine (acceptance scenarios)", () => {
  it("1. Group of 1 treats per-person and group-total budget equivalently", () => {
    const activity = makeActivity({ id: "a1", priceMinPaise: 40000, priceUnit: "per_person" });
    const soloPlan = makePlan({
      groupSize: 1,
      budgetMode: "group_total",
      budgetAmountPaise: 50000,
    });
    const res = generateRecommendations([activity], soloPlan, []);
    expect(res.featured?.activity.id).toBe("a1");
  });

  it("2. Strict ₹500/person Broke Mode excludes unknown ticket price and never treats null as free", () => {
    const freePlace = makeActivity({
      id: "free_place",
      title: "Free Lake Walk",
      priceMinPaise: 0,
      priceMaxPaise: 0,
      priceUnit: "free",
    });
    const unknownPrice = makeActivity({
      id: "unknown_price",
      title: "Unknown Price Event",
      priceMinPaise: null,
      priceMaxPaise: null,
      priceUnit: null,
      dataStatus: "needs_confirmation",
    });

    const brokePlan = makePlan({
      brokeMode: true,
      budgetAmountPaise: 50000,
      includeUnconfirmedPrices: false,
    });

    const res = generateRecommendations([freePlace, unknownPrice], brokePlan, []);
    expect(res.featured?.activity.id).toBe("free_place");
    expect(res.alternates).toHaveLength(0);
    expect(res.needsConfirmation).toHaveLength(0);
    expect(res.blockers.some((b) => b.code === "unconfirmed_price")).toBe(true);
  });

  it("3. Candidate exceeding max trip duration is filtered before taste ranking", () => {
    const tooLong = makeActivity({
      id: "too_long",
      durationMinutes: 300,
      tagIds: ["tag_walks", "tag_pottery_craft"],
    });
    const fitsTime = makeActivity({
      id: "fits_time",
      durationMinutes: 120,
      tagIds: ["tag_walks"],
    });

    const plan = makePlan({ durationMinutes: 180 });
    const res = generateRecommendations([tooLong, fitsTime], plan, []);
    expect(res.featured?.activity.id).toBe("fits_time");
    expect(res.alternates).toHaveLength(0);
  });

  it("4. Maximin fairness: balanced candidate beats host-only strong match", () => {
    const hostOnly = makeActivity({
      id: "host_only",
      categoryId: "arts_making",
      tagIds: ["tag_pottery_craft"],
      moodTags: ["chill"],
    });
    const balanced = makeActivity({
      id: "balanced",
      categoryId: "food_drink",
      tagIds: ["tag_chai_bakery", "tag_monuments"],
      moodTags: ["social"],
    });

    const participants: ParticipantPreference[] = [
      {
        id: "p1",
        displayLabel: "Host",
        isHost: true,
        mood: "chill",
        interestTagIds: ["tag_pottery_craft", "tag_chai_bakery"],
        mustHaveTagIds: [],
        avoidTagIds: [],
      },
      {
        id: "p2",
        displayLabel: "Guest 2",
        isHost: false,
        mood: "social",
        interestTagIds: ["tag_monuments", "tag_chai_bakery"],
        mustHaveTagIds: [],
        avoidTagIds: [],
      },
    ];

    const res = generateRecommendations([hostOnly, balanced], makePlan({ groupSize: 2 }), participants);
    expect(res.featured?.activity.id).toBe("balanced");
  });

  it("5. Expired event never appears as current", () => {
    const expired = makeActivity({
      id: "expired_1",
      kind: "event",
      dataStatus: "expired",
      validUntil: new Date("2026-10-01T00:00:00+05:30"),
    });
    const res = generateRecommendations(
      [expired],
      makePlan(),
      [],
      new Date("2026-11-26T10:00:00+05:30"),
    );
    expect(res.featured).toBeNull();
    expect(res.alternates).toHaveLength(0);
  });

  it("6. Avoid tags exclude conflicting activities", () => {
    const crowded = makeActivity({
      id: "crowded",
      avoidConflicts: ["avoid_crowds"],
    });
    const calm = makeActivity({
      id: "calm",
      avoidConflicts: [],
    });
    const participants: ParticipantPreference[] = [
      {
        id: "p1",
        displayLabel: "Guest",
        isHost: false,
        mood: "chill",
        interestTagIds: ["tag_walks"],
        mustHaveTagIds: [],
        avoidTagIds: ["avoid_crowds"],
      },
    ];

    const res = generateRecommendations([crowded, calm], makePlan({ groupSize: 1 }), participants);
    expect(res.featured?.activity.id).toBe("calm");
    expect(res.alternates).toHaveLength(0);
  });

  it("7. Budget range whose min fits but max exceeds cap is excluded", () => {
    const rangeExceeds = makeActivity({
      id: "range_exceeds",
      priceMinPaise: 30000,
      priceMaxPaise: 35000,
      priceUnit: "per_person",
    });
    const incompleteRange = makeActivity({
      id: "range_incomplete",
      priceMinPaise: 20000,
      priceMaxPaise: null,
      priceUnit: "per_person",
    });

    const plan = makePlan({
      budgetMode: "per_person",
      budgetAmountPaise: 30000, // ₹300
      brokeMode: true,
    });
    const res = generateRecommendations([rangeExceeds, incompleteRange], plan, []);
    expect(res.featured).toBeNull();
    expect(res.blockers.some((b) => b.code === "budget")).toBe(true);
    expect(res.blockers.some((b) => b.code === "unconfirmed_price")).toBe(true);
  });

  it("8. Event start/end window excludes events before or after outing and keeps overlapping", () => {
    // Outing: 16:00 to 19:00 IST
    const beforeEvent = makeActivity({
      id: "ev_before",
      kind: "event",
      startAt: new Date("2026-11-28T12:00:00+05:30"),
      endAt: new Date("2026-11-28T15:00:00+05:30"),
    });
    const afterEvent = makeActivity({
      id: "ev_after",
      kind: "event",
      startAt: new Date("2026-11-28T19:30:00+05:30"),
      endAt: new Date("2026-11-28T21:30:00+05:30"),
    });
    const overlapEvent = makeActivity({
      id: "ev_overlap",
      kind: "event",
      startAt: new Date("2026-11-28T17:00:00+05:30"),
      endAt: new Date("2026-11-28T18:30:00+05:30"),
    });

    const res = generateRecommendations(
      [beforeEvent, afterEvent, overlapEvent],
      makePlan(),
      [],
    );
    expect(res.featured?.activity.id).toBe("ev_overlap");
    expect(res.alternates).toHaveLength(0);
    expect(res.blockers.some((b) => b.code === "event_window")).toBe(true);
  });

  it("9. Must-have tags filter out non-matching activities and flag incomplete tag coverage", () => {
    const pottery = makeActivity({
      id: "pottery",
      tagIds: ["tag_pottery_craft"],
    });
    const walks = makeActivity({
      id: "walks",
      tagIds: ["tag_walks"],
    });
    const incompleteTags = makeActivity({
      id: "incomplete_tags",
      tagIds: [],
    });

    const participants: ParticipantPreference[] = [
      {
        id: "p1",
        displayLabel: "Host",
        isHost: true,
        mood: "chill",
        interestTagIds: ["tag_pottery_craft"],
        mustHaveTagIds: ["tag_pottery_craft"],
        avoidTagIds: [],
      },
    ];

    const res = generateRecommendations(
      [pottery, walks, incompleteTags],
      makePlan({ groupSize: 1 }),
      participants,
    );
    expect(res.featured?.activity.id).toBe("pottery");
    expect(res.alternates.map((a) => a.activity.id)).toEqual(["incomplete_tags"]);
    expect(res.alternates[0]?.unknowns).toContain(
      "Must-have cannot be verified (incomplete activity tags)",
    );
    expect(res.blockers.some((b) => b.code === "must_have")).toBe(true);
  });

  it("11. Shows only the nearest eligible outlet of a brand", () => {
    const outlet = (id: string, minutes: number, extra: Partial<CatalogActivity> = {}) =>
      makeActivity({ id, brandKey: "starbucks", categoryId: "food_drink", tagIds: ["tag_casual_cafes"],
        approxTravelMinutes: minutes, ...extra });
    const near = outlet("sb_near", 10);
    const far = outlet("sb_far", 30);
    const other = makeActivity({ id: "park", approxTravelMinutes: 25 });

    const res = generateRecommendations([far, near, other], makePlan(), []);
    const ids = [res.featured?.activity.id, ...res.alternates.map((a) => a.activity.id)];
    expect(ids).toContain("sb_near");
    expect(ids).not.toContain("sb_far");
    expect(ids).toContain("park");

    // A nearer outlet that breaks the budget must not hide a farther one that fits.
    const pricey = outlet("sb_pricey", 5, { priceMinPaise: 90000, priceMaxPaise: 90000 });
    const res2 = generateRecommendations([pricey, far], makePlan({ budgetAmountPaise: 50000 }), []);
    const ids2 = [res2.featured?.activity.id, ...res2.alternates.map((a) => a.activity.id)];
    expect(ids2).toEqual(["sb_far"]);
  });

  it("12. Blocker messages agree in number (1 option needs / 2 options need)", () => {
    const tooLong = (id: string) => makeActivity({ id, durationMinutes: 600 });
    const one = generateRecommendations([tooLong("a")], makePlan({ durationMinutes: 180 }), []);
    expect(one.blockers.find((b) => b.code === "duration")?.label).toBe("1 option needs more than 3 hrs");
    const two = generateRecommendations([tooLong("a"), tooLong("b")], makePlan({ durationMinutes: 180 }), []);
    expect(two.blockers.find((b) => b.code === "duration")?.label).toBe("2 options need more than 3 hrs");
  });

  it("10. 'Why it fits' counts everyone who matched, not only strong fits", () => {
    const park = makeActivity({ id: "park", tagIds: ["tag_walks", "tag_quiet_gardens"] });
    const person = (id: string, interestTagIds: string[]): ParticipantPreference => ({
      id,
      displayLabel: id,
      isHost: id === "Asha",
      mood: null,
      interestTagIds,
      mustHaveTagIds: [],
      avoidTagIds: [],
    });

    // All three like park walks; only Asha also likes quiet gardens (so only she is a strong fit).
    const allMatch = generateRecommendations([park], makePlan({ groupSize: 3 }), [
      person("Asha", ["tag_walks", "tag_quiet_gardens"]),
      person("Ravi", ["tag_walks", "tag_monuments", "tag_heritage_walk"]),
      person("Zoya", ["tag_walks", "tag_live_music", "tag_board_games"]),
    ]);
    expect(allMatch.featured?.whyItFits).toMatch(/for all 3 of you\.$/);

    const someMatch = generateRecommendations([park], makePlan({ groupSize: 3 }), [
      person("Asha", ["tag_walks"]),
      person("Ravi", ["tag_monuments"]),
      person("Zoya", ["tag_board_games"]),
    ]);
    expect(someMatch.featured?.whyItFits).toMatch(/for 1 of 3 in your group\.$/);

    const pair = generateRecommendations([park], makePlan({ groupSize: 2 }), [
      person("Asha", ["tag_walks"]),
      person("Ravi", ["tag_quiet_gardens"]),
    ]);
    expect(pair.featured?.whyItFits).toMatch(/for both of you\.$/);
  });

  it("13. Rain plan skips outdoor-only places and puts indoor ones first", () => {
    const park = makeActivity({ id: "park", indoorOutdoor: "outdoor" });
    const cafe = makeActivity({ id: "cafe", indoorOutdoor: "mixed" });
    const museum = makeActivity({ id: "museum", indoorOutdoor: "indoor" });
    const res = generateRecommendations([park, cafe, museum], makePlan({ rainPlan: true }), []);
    const ids = [res.featured, ...res.alternates].map((r) => r?.activity.id);
    expect(ids).not.toContain("park");
    expect(res.featured?.activity.id).toBe("museum");
    expect(res.blockers.find((b) => b.code === "weather")?.eliminatedCount).toBe(1);
  });

  it("14. Places closed at the outing time are left out; unknown hours stay in", () => {
    const satThu = [{ days: [0, 1, 2, 3, 4, 6], open: "10:00", close: "17:00" }];
    const museum = makeActivity({ id: "museum", openingHours: satThu });
    const unknown = makeActivity({ id: "unknown", openingHours: null });
    // Friday 27 Nov 2026, 11:00: the museum is closed on Fridays
    const friday = makePlan({ outingStart: new Date("2026-11-27T11:00:00+05:30") });
    const res = generateRecommendations([museum, unknown], friday, []);
    const ids = [res.featured, ...res.alternates].map((r) => r?.activity.id);
    expect(ids).toEqual(["unknown"]);
    expect(res.blockers.find((b) => b.code === "closed")?.eliminatedCount).toBe(1);
    // Saturday at 11:00 it is open
    const sat = generateRecommendations([museum], makePlan({ outingStart: new Date("2026-11-28T11:00:00+05:30") }), []);
    expect(sat.featured?.activity.id).toBe("museum");
    expect(sat.featured?.fitPills).toContain("Open at your time");
  });
});
