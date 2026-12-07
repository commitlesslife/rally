import { describe, expect, it } from "vitest";
import { scrubEvent, scrubText } from "./sentry-scrub";

describe("error-report scrubbing", () => {
  it("removes plan tokens from URLs and text", () => {
    expect(scrubText("https://rally.app/plan/AbC123xyz_-90/results?x=1")).toBe("https://rally.app/plan/[token]/results?x=1");
    expect(scrubText("GET /api/plans/AbC123xyz_-90/participants")).toBe("GET /api/plans/[token]/participants");
    expect(scrubText("POST /api/plans")).toBe("POST /api/plans");
    expect(scrubText(42)).toBe(42);
  });

  it("drops headers, cookies, bodies and user info and scrubs messages", () => {
    const event = scrubEvent({
      request: { url: "https://rally.app/plan/AbC123xyz_-90", headers: { "x-host-token": "secret" }, cookies: "a=b", data: "{}" },
      user: { ip_address: "1.2.3.4" },
      transaction: "/plan/AbC123xyz_-90",
      exception: { values: [{ value: "failed on /plan/AbC123xyz_-90" }] },
      breadcrumbs: [{ message: "nav /plan/AbC123xyz_-90", data: { url: "/plan/AbC123xyz_-90/results" } }],
    });
    expect(event.request).toEqual({ url: "https://rally.app/plan/[token]" });
    expect(event.user).toBeUndefined();
    expect(event.transaction).toBe("/plan/[token]");
    expect(event.exception?.values?.[0]?.value).toBe("failed on /plan/[token]");
    expect(event.breadcrumbs?.[0]).toEqual({ message: "nav /plan/[token]", data: { url: "/plan/[token]/results" } });
  });
});
