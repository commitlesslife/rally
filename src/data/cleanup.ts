import { and, eq, lt, or } from "drizzle-orm";
import { ALLEVENTS_SOURCE_ID } from "@/content/seed/hyderabad-catalog";
import { getDb } from "@/db";
import { activities, participants, plans, rateLimits } from "@/db/schema";
import { PersistenceError, getMemoryState, shouldUsePostgres } from "./store";

export interface CleanupResult {
  plans: number;
  participants: number;
  rateLimitRows: number;
  /** AllEvents events that have ended (their terms: remove them from storage). */
  endedEvents: number;
}

/**
 * Hard-deletes expired/deleted plans (participants & feedback cascade),
 * soft-deleted participants, and old rate-limit windows.
 */
export async function purgeExpiredData(now: Date = new Date()): Promise<CleanupResult> {
  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) throw new PersistenceError("Database is configured but unavailable.");
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const deletedPlans = await db
      .delete(plans)
      .where(or(lt(plans.expiresAt, now), eq(plans.status, "deleted")))
      .returning({ id: plans.id });
    const deletedParticipants = await db
      .delete(participants)
      .where(lt(participants.deletedAt, now))
      .returning({ id: participants.id });
    const deletedRl = await db
      .delete(rateLimits)
      .where(lt(rateLimits.windowStart, dayAgo))
      .returning({ key: rateLimits.key });
    const endedEvents = await db
      .delete(activities)
      .where(and(eq(activities.sourceId, ALLEVENTS_SOURCE_ID), lt(activities.endAt, now)))
      .returning({ id: activities.id });
    return {
      plans: deletedPlans.length,
      participants: deletedParticipants.length,
      rateLimitRows: deletedRl.length,
      endedEvents: endedEvents.length,
    };
  }

  const mem = getMemoryState();
  let removed = 0;
  for (const [hash, plan] of mem.plans) {
    if (plan.expiresAt <= now || plan.status !== "active") {
      mem.plans.delete(hash);
      mem.participants.delete(plan.id);
      mem.feedback.delete(plan.id);
      removed += 1;
    }
  }
  return { plans: removed, participants: 0, rateLimitRows: 0, endedEvents: 0 };
}
