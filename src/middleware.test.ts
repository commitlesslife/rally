import { describe, expect, it } from "vitest";
import { buildCsp, sentryOrigin } from "./middleware";

const directive = (csp: string, name: string) =>
  csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

describe("Content-Security-Policy", () => {
  it("allows only nonced scripts in production", () => {
    const csp = buildCsp("abc123", false);
    const script = directive(csp, "script-src");
    expect(script).toContain("'nonce-abc123'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(directive(csp, "connect-src")).toBe("connect-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("relaxes only what the dev server needs", () => {
    const csp = buildCsp("abc123", true);
    expect(directive(csp, "script-src")).toContain("'unsafe-eval'");
    expect(directive(csp, "connect-src")).toContain("ws:");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("allows only the Sentry ingest origin, and only when a DSN is set", () => {
    expect(sentryOrigin(undefined)).toEqual([]);
    expect(sentryOrigin("not a url")).toEqual([]);
    expect(sentryOrigin("http://insecure@example.com/1")).toEqual([]);
    const origin = sentryOrigin("https://abc123@o42.ingest.de.sentry.io/7");
    expect(origin).toEqual(["https://o42.ingest.de.sentry.io"]);
    expect(directive(buildCsp("n", false, origin), "connect-src")).toBe("connect-src 'self' https://o42.ingest.de.sentry.io");
  });
});
