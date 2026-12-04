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

/**
 * Fixed-window rate limiter. Uses Postgres when configured so limits hold
 * across serverless instances. Fails open if the counter store errors: rate
 * limiting must never take the app down.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number = 60_000,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStartMs = Math.floor(now / windowMs) * windowMs;
  const retryAfterSeconds = Math.max(1, Math.ceil((windowStartMs + windowMs - now) / 1000));

  let count: number;
  try {
    if (shouldUsePostgres()) {
      const db = getDb();
      if (!db) return { allowed: true, remaining: maxRequests, retryAfterSeconds: 0 };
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
    return { allowed: true, remaining: maxRequests, retryAfterSeconds: 0 };
  }

  if (count > maxRequests) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return { allowed: true, remaining: maxRequests - count, retryAfterSeconds: 0 };
}

export function getClientIp(request: Request): string {
  // On Vercel, x-real-ip / x-forwarded-for are set by the platform edge.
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
