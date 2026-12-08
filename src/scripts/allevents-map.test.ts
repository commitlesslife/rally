import { describe, expect, it } from "vitest";
import { type AllEventsEvent, mapAllEventsEvent } from "./allevents-map";

const NOW = new Date("2026-12-08T12:00:00+05:30");
const base: AllEventsEvent = {
  event_id: "123",
  eventname: "Pottery taster",
  event_url: "https://allevents.in/hyderabad/pottery-taster/123?utm_source=ae_api&utm_medium=api",
  start_at: "2026-12-12T15:00:00+05:30",
  end_at: "2026-12-12T17:00:00+05:30",
  is_online: false,
  categories: ["workshops", "crafts"],
  venue: { name: "Clay Studio, Road No. 10, Jubilee Hills", latitude: 17.4278, longitude: 78.413 },
  price: { currency: "INR", min: null, max: null, is_free: null },
  tickets: { has_tickets: false },
  display: { short: "12 Dec 3PM - 5PM" },
};
const map = (over: Partial<AllEventsEvent>) => mapAllEventsEvent({ ...base, ...over }, NOW);

describe("AllEvents mapping", () => {
  it("maps a workshop with facts only and keeps the link exactly", () => {
    const r = map({});
    if (!r.ok) throw new Error(r.reason);
    const a = r.activity;
    expect(a.id).toBe("act_ae_123");
    expect(a.kind).toBe("event");
    expect(a.categoryId).toBe("arts_making");
    expect(a.tagIds).toEqual(["tag_pottery_craft"]);
    expect(a.officialUrl).toBe(base.event_url); // UTM kept
    expect(a.durationMinutes).toBe(120);
    expect(a.recurringScheduleText).toBe("12 Dec 3PM - 5PM");
    expect(a.shortSummary).toMatch(/^Workshop or exhibition at Clay Studio\./);
    expect(a.validUntil.toISOString()).toBe(new Date(base.end_at!).toISOString());
    expect(a.localityId).not.toBeNull();
  });

  it("keeps a missing price unknown, never free", () => {
    const r = map({});
    if (!r.ok) throw new Error(r.reason);
    expect([r.activity.priceMinPaise, r.activity.priceMaxPaise, r.activity.priceUnit]).toEqual([null, null, null]);
    const free = map({ price: { is_free: true, min: 0, max: 0, currency: "INR" } });
    if (!free.ok) throw new Error(free.reason);
    expect([free.activity.priceMinPaise, free.activity.priceUnit]).toEqual([0, "free"]);
    const paid = map({ price: { is_free: false, min: 499, max: 999, currency: "INR" }, tickets: { has_tickets: true } });
    if (!paid.ok) throw new Error(paid.reason);
    expect([paid.activity.priceMinPaise, paid.activity.priceMaxPaise, paid.activity.bookingRequired]).toEqual([49900, 99900, true]);
    expect(paid.activity.avoidConflicts).toContain("avoid_booking");
  });

  it("drops non-outings, online and ended events", () => {
    expect(map({ categories: ["workshops", "technology", "education"] })).toEqual({ ok: false, reason: "not an outing (technology)" });
    expect(map({ categories: ["medical"] }).ok).toBe(false);
    expect(map({ is_online: true }).ok).toBe(false);
    expect(map({ end_at: "2026-12-08T10:00:00+05:30" })).toEqual({ ok: false, reason: "already ended" });
    expect(map({ categories: ["parties"] }).ok).toBe(false);
  });

  it("treats the city-centre fallback point as an unknown location", () => {
    const r = map({ venue: { name: "Somewhere, Hyderabad", latitude: 17.38504409790039, longitude: 78.4866714477539 } });
    if (!r.ok) throw new Error(r.reason);
    expect([r.activity.lat, r.activity.lng, r.activity.localityId]).toEqual([null, null, null]);
  });

  it("classifies comedy as live culture and multi-day events without a fake duration", () => {
    const r = map({ categories: ["parties", "comedy"], end_at: "2026-12-15T20:00:00+05:30" });
    if (!r.ok) throw new Error(r.reason);
    expect([r.activity.categoryId, r.activity.tagIds[0], r.activity.durationMinutes]).toEqual(["live_culture", "tag_theatre", null]);
  });
});
