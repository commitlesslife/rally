import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";
import { shouldUsePostgres } from "@/data/store";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

// In-memory fallback for memory_demo mode only (single process).
const globalForRl = globalThis as typeof globalThis & {
  __rallyRateLimits?: Map<string, number>;
};
const memCounters = (globalForRl.__rallyRateLimits ??= new Map());

export interface RateLimitOptions {
  /**
   * Deny the request when the counter store is unavailable. Use for
   * security-sensitive keys (admin login) where "no limit" is worse than
   * "try again shortly".
   */
  failClosed?: boolean;
}

/**
 * Fixed-window rate limiter. Uses Postgres when configured so limits hold
 * across serverless instances. By default it fails open if the counter store
 * errors (rate limiting must never take the app down); pass
 * `{ failClosed: true }` for keys that must stay limited.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number = 60_000,
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStartMs = Math.floor(now / windowMs) * windowMs;
  const retryAfterSeconds = Math.max(1, Math.ceil((windowStartMs + windowMs - now) / 1000));
  const unavailable: RateLimitResult = options.failClosed
    ? { allowed: false, remaining: 0, retryAfterSeconds: 30 }
    : { allowed: true, remaining: maxRequests, retryAfterSeconds: 0 };

  let count: number;
  try {
    if (shouldUsePostgres()) {
      const db = getDb();
      if (!db) return unavailable;
      const [row] = await db
        .insert(rateLimits)
        .values({ key, windowStart: new Date(windowStartMs), count: 1 })
        .onConflictDoUpdate({
          target: [rateLimits.key, rateLimits.windowStart],
          set: { count: sql`${rateLimits.count} + 1` },
        })
        .returning({ count: rateLimits.count });
      count = row?.count ?? 1;
    } else {
      const memKey = `${key}@${windowStartMs}`;
      count = (memCounters.get(memKey) ?? 0) + 1;
      memCounters.set(memKey, count);
      if (memCounters.size > 10_000) {
        for (const k of memCounters.keys()) {
          if (Number(k.split("@").pop()) < windowStartMs) memCounters.delete(k);
        }
      }
    }
  } catch {
    return unavailable;
  }

  if (count > maxRequests) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return { allowed: true, remaining: maxRequests - count, retryAfterSeconds: 0 };
}

/**
 * True when a proxy we control sets the client-IP headers. On Vercel the edge
 * overwrites x-real-ip / x-forwarded-for, so they can be trusted. Self-hosted
 * deployments behind their own reverse proxy opt in with TRUST_PROXY=true.
 */
function proxyHeadersTrusted(): boolean {
  return process.env.VERCEL === "1" || process.env.TRUST_PROXY === "true";
}

/**
 * Client IP used as a rate-limit key. Without a trusted proxy the headers are
 * attacker-controlled (anyone can send a fresh x-forwarded-for per request),
 * so every caller shares one bucket instead: limits get stricter, never looser.
 */
export function getClientIp(request: Request): string {
  if (!proxyHeadersTrusted()) return "untrusted-proxy";
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return "local";
}

/** Standard 429 response body/headers helper. */
export function tooManyRequests(message: string, rl: RateLimitResult): Response {
  return Response.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
  );
}
