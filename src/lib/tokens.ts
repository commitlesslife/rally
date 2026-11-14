import { createHash, randomBytes } from "node:crypto";

export function generateOpaqueToken(bytes: number = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Default TTL is 24 hours after the planned outing or 7 days after creation,
 * whichever comes first.
 */
export function computePlanExpiresAt(outingStart: Date, now: Date = new Date()): Date {
  const maxDays = Number(process.env.PLAN_DEFAULT_MAX_TTL_DAYS ?? 7);
  const postOutingHours = Number(process.env.PLAN_POST_OUTING_TTL_HOURS ?? 24);

  const maxCreatedExpiry = new Date(now.getTime() + maxDays * 24 * 60 * 60 * 1000);
  const postOutingExpiry = new Date(
    outingStart.getTime() + postOutingHours * 60 * 60 * 1000,
  );

  return postOutingExpiry.getTime() < maxCreatedExpiry.getTime()
    ? postOutingExpiry
    : maxCreatedExpiry;
}
