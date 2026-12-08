import { describe, expect, it } from "vitest";
import { isOpenForOuting, minutesOpenDuring, type OpeningHours } from "./hours";

const ist = (s: string) => new Date(`${s}+05:30`);
const SAT_THU_10_17: OpeningHours = [{ days: [0, 1, 2, 3, 4, 6], open: "10:00", close: "17:00" }];
const LATE_BAR: OpeningHours = [
  { days: [0, 1, 2, 3, 4], open: "12:00", close: "00:00" },
  { days: [5, 6], open: "12:00", close: "01:00" },
];

describe("opening hours", () => {
  it("counts open minutes inside the outing window", () => {
    // Wed 9 Dec 2026, 16:00-19:00 → open 16:00-17:00
    expect(minutesOpenDuring(SAT_THU_10_17, ist("2026-12-09T16:00:00"), ist("2026-12-09T19:00:00"))).toBe(60);
  });

  it("knows the closed day", () => {
    // Fri 11 Dec 2026 is closed
    expect(isOpenForOuting(SAT_THU_10_17, ist("2026-12-11T11:00:00"), 180, 120)).toBe(false);
    expect(isOpenForOuting(SAT_THU_10_17, ist("2026-12-12T11:00:00"), 180, 120)).toBe(true);
  });

  it("needs at least an hour, not a last-minute sliver", () => {
    expect(isOpenForOuting(SAT_THU_10_17, ist("2026-12-09T16:30:00"), 180, 120)).toBe(false);
  });

  it("handles past-midnight closing", () => {
    // Saturday 12 Dec 2026, 23:30 → Fri/Sat slot runs to 01:00
    expect(minutesOpenDuring(LATE_BAR, ist("2026-12-12T23:30:00"), ist("2026-12-13T02:00:00"))).toBe(90);
    // Sunday 13 Dec 23:30 → closes at midnight
    expect(minutesOpenDuring(LATE_BAR, ist("2026-12-13T23:30:00"), ist("2026-12-14T02:00:00"))).toBe(30);
  });

  it("returns null when hours are unknown", () => {
    expect(isOpenForOuting(null, ist("2026-12-09T11:00:00"), 180, null)).toBeNull();
    expect(isOpenForOuting([], ist("2026-12-09T11:00:00"), 180, null)).toBeNull();
  });
});
