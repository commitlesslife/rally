import { randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  activities as activitiesTable,
  catalogReports,
  destinations as destinationsTable,
  feedback as feedbackTable,
  localities as localitiesTable,
  participants as participantsTable,
  plans as plansTable,
  sources as sourcesTable,
} from "@/db/schema";
import {
  SEED_ACTIVITIES,
  SEED_DESTINATIONS,
  SEED_SOURCES,
} from "@/content/seed/hyderabad-catalog";
import { HYDERABAD_LOCALITIES } from "@/content/taxonomy";
import { seedPoint } from "@/content/geo";
import type {
  CatalogActivity,
  ParticipantPreference,
  PlanConstraints,
} from "@/domain/types";
import { computePlanExpiresAt, generateOpaqueToken, hashToken } from "@/lib/tokens";

export class PersistenceError extends Error {
  readonly statusCode = 503;
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "PersistenceError";
  }
}

/**
 * True when Postgres should be used. Without DATABASE_URL we fall back to the
 * in-memory demo store, except in production where that would silently lose
 * data: there it throws unless ALLOW_MEMORY_DEMO=true is set explicitly.
 */
export function shouldUsePostgres(): boolean {
  if (isDatabaseConfigured()) return true;
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_MEMORY_DEMO !== "true") {
    throw new PersistenceError(
      "DATABASE_URL is not set in production (set ALLOW_MEMORY_DEMO=true to run the in-memory demo).",
    );
  }
  return false;
}

export class GroupFullError extends Error {
  readonly statusCode = 409;
  constructor(message: string = "This group plan is already full.") {
    super(message);
    this.name = "GroupFullError";
  }
}

export interface StoredPlan {
  id: string;
  shareTokenHash: string;
  hostTokenHash: string;
  constraints: PlanConstraints;
  status: "active" | "deleted" | "expired";
  createdAt: Date;
  expiresAt: Date;
}

export interface StoredParticipant extends ParticipantPreference {
  planId: string;
  optionalHintText: string | null;
  joinedAt: Date;
}

export interface StoredFeedback {
  id: string;
  planId: string;
  participantId: string | null;
  activityId: string;
  value: "like" | "pass" | "not_for_us";
  reasonCode: string | null;
  createdAt: Date;
}

// Ephemeral in-memory store ONLY used when DATABASE_URL is absent (memory_demo mode).
// Kept on globalThis because Next.js may load this module once per route bundle
// (notably in `next dev`); module-level Maps would otherwise not be shared.
interface MemoryStore {
  plans: Map<string, StoredPlan>;
  participants: Map<string, StoredParticipant[]>;
  participantTokens: Map<string, string>; // tokenHash -> participantId
  feedback: Map<string, StoredFeedback[]>;
  reports: StoredCatalogReport[];
  catalog: CatalogActivity[] | null;
}
const globalForRally = globalThis as typeof globalThis & { __rallyMemoryStore?: MemoryStore };
const mem: MemoryStore = (globalForRally.__rallyMemoryStore ??= {
  plans: new Map(),
  participants: new Map(),
  participantTokens: new Map(),
  feedback: new Map(),
  reports: [],
  catalog: null,
});
const memPlans = mem.plans;
const memParticipants = mem.participants;
const memFeedback = mem.feedback;
export interface StoredCatalogReport {
  id: string;
  activityId: string;
  fieldName: string;
  note: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
  resolutionNote: string | null;
}

const memReports = mem.reports;

/** Memory-mode internals, exposed for the admin data layer only. */
export function getMemoryState() {
  mem.catalog ??= seedActivitiesToDomain();
  return {
    catalog: mem.catalog,
    plans: memPlans,
    participants: memParticipants,
    feedback: memFeedback,
    reports: memReports,
  };
}

function seedActivitiesToDomain(): CatalogActivity[] {
  const sourceMap = new Map(SEED_SOURCES.map((s) => [s.id, s]));
  const localityMap = new Map(HYDERABAD_LOCALITIES.map((l) => [l.id, l.name]));
  const destMap = new Map(SEED_DESTINATIONS.map((d) => [d.id, d.name]));

  return SEED_ACTIVITIES.map((a) => {
    const src = sourceMap.get(a.sourceId);
    const safeDataStatus =
      a.permissionStatus === "demo_only" && a.dataStatus === "verified_current"
        ? "source_listed"
        : a.dataStatus;

    return {
      id: a.id,
      kind: a.kind,
      title: a.title,
      shortSummary: a.shortSummary,
      categoryId: a.categoryId,
      tagIds: a.tagIds,
      moodTags: a.moodTags,
      avoidConflicts: a.avoidConflicts ?? [],
      cityId: a.cityId,
      localityId: a.localityId,
      localityName: a.localityId ? (localityMap.get(a.localityId) ?? null) : null,
      destinationId: a.destinationId,
      destinationName: a.destinationId ? (destMap.get(a.destinationId) ?? null) : null,
      startAt: a.startAt ? new Date(a.startAt) : null,
      endAt: a.endAt ? new Date(a.endAt) : null,
      recurringScheduleText: a.recurringScheduleText,
      durationMinutes: a.durationMinutes,
      approxTravelMinutes: a.approxTravelMinutes,
      travelEstimateSource: a.travelEstimateSource,
      ...(seedPoint(a.venueId) ?? seedPoint(a.localityId) ?? { lat: null, lng: null }),
      groupMin: a.groupMin,
      groupMax: a.groupMax,
      priceMinPaise: a.priceMinPaise,
      priceMaxPaise: a.priceMaxPaise,
      priceUnit: a.priceUnit,
      currency: a.currency,
      mandatoryFeeNote: a.mandatoryFeeNote,
      ageMin: a.ageMin,
      ageNote: a.ageNote,
      accessibilityTags: a.accessibilityTags,
      indoorOutdoor: a.indoorOutdoor,
      bookingRequired: a.bookingRequired,
      officialUrl: a.officialUrl,
      brandKey: a.brandKey ?? null,
      sourceId: a.sourceId,
      sourceName: src?.providerName ?? "Local source",
      sourceAttribution: src?.attributionText ?? "Source recorded",
      permissionStatus: a.permissionStatus,
      checkedAt: new Date(a.checkedAt),
      validUntil: a.validUntil ? new Date(a.validUntil) : null,
      dataStatus: safeDataStatus,
    };
  });
}

export async function getStorageMode(): Promise<
  "postgres" | "postgres_unavailable" | "memory_demo" | "misconfigured"
> {
  if (!isDatabaseConfigured()) {
    try {
      shouldUsePostgres();
    } catch {
      return "misconfigured";
    }
    return "memory_demo";
  }
  const db = getDb();
  if (!db) return "postgres_unavailable";
  try {
    await db.select({ id: sourcesTable.id }).from(sourcesTable).limit(1);
    return "postgres";
  } catch {
    return "postgres_unavailable";
  }
}

export async function listCatalogActivities(cityId: string): Promise<CatalogActivity[]> {
  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      const rows = await db
        .select()
        .from(activitiesTable)
        .where(eq(activitiesTable.cityId, cityId));

      const [srcs, locs, dests] = await Promise.all([
        db.select().from(sourcesTable),
        db.select().from(localitiesTable),
        db.select().from(destinationsTable),
      ]);
      const srcMap = new Map(srcs.map((s) => [s.id, s]));
      const locMap = new Map(locs.map((l) => [l.id, l.name]));
      const locGeo = new Map(locs.map((l) => [l.id, l]));
      const destMap = new Map(dests.map((d) => [d.id, d.name]));

      return rows.map((r) => {
        const src = srcMap.get(r.sourceId);
        const permStatus = r.permissionStatus as CatalogActivity["permissionStatus"];
        const rawDataStatus = r.dataStatus as CatalogActivity["dataStatus"];
        const safeDataStatus =
          permStatus === "demo_only" && rawDataStatus === "verified_current"
            ? "source_listed"
            : rawDataStatus;

        return {
          id: r.id,
          kind: r.kind as CatalogActivity["kind"],
          title: r.title,
          shortSummary: r.shortSummary,
          categoryId: r.categoryId,
          tagIds: r.tagIds,
          moodTags: r.moodTags,
          avoidConflicts: r.avoidConflicts ?? [],
          cityId: r.cityId,
          localityId: r.localityId,
          localityName: r.localityId ? (locMap.get(r.localityId) ?? null) : null,
          destinationId: r.destinationId,
          destinationName: r.destinationId ? (destMap.get(r.destinationId) ?? null) : null,
          startAt: r.startAt,
          endAt: r.endAt,
          recurringScheduleText: r.recurringScheduleText,
          durationMinutes: r.durationMinutes,
          approxTravelMinutes: r.approxTravelMinutes,
          travelEstimateSource: r.travelEstimateSource,
          lat: r.lat ?? (r.localityId ? (locGeo.get(r.localityId)?.lat ?? null) : null),
          lng: r.lng ?? (r.localityId ? (locGeo.get(r.localityId)?.lng ?? null) : null),
          groupMin: r.groupMin,
          groupMax: r.groupMax,
          priceMinPaise: r.priceMinPaise,
          priceMaxPaise: r.priceMaxPaise,
          priceUnit: r.priceUnit as CatalogActivity["priceUnit"],
          currency: "INR",
          mandatoryFeeNote: r.mandatoryFeeNote,
          ageMin: r.ageMin,
          ageNote: r.ageNote,
          accessibilityTags: r.accessibilityTags,
          indoorOutdoor: r.indoorOutdoor as CatalogActivity["indoorOutdoor"],
          bookingRequired: r.bookingRequired,
          officialUrl: r.officialUrl,
          brandKey: r.brandKey ?? null,
          imageUrl: r.imageUrl ?? null,
          imageCredit: r.imageCredit ?? null,
          imageLicense: r.imageLicense ?? null,
          imageSourceUrl: r.imageSourceUrl ?? null,
          imageGallery: r.imageGallery ?? null,
          openingHours: r.openingHours ?? null,
          sourceId: r.sourceId,
          sourceName: src?.providerName ?? "Source",
          sourceAttribution: src?.attributionText ?? "Source recorded",
          permissionStatus: permStatus,
          checkedAt: r.checkedAt,
          validUntil: r.validUntil,
          dataStatus: safeDataStatus,
        };
      });
    } catch (err) {
      throw new PersistenceError("Failed to query catalog from PostgreSQL.", err);
    }
  }

  return getMemoryState().catalog.filter((a) => a.cityId === cityId);
}

export async function createPlanRecord(
  constraints: PlanConstraints & { originLocalityId?: string | null },
  initialHost?: {
    displayLabel: string;
    mood: string | null;
    interestTagIds: string[];
  },
): Promise<{
  plan: StoredPlan;
  shareToken: string;
  hostToken: string;
  hostParticipantToken: string | null;
}> {
  const id = `pln_${randomUUID()}`;
  const hostParticipantToken = initialHost ? generateOpaqueToken(18) : null;
  const hostParticipantTokenHash = hostParticipantToken ? hashToken(hostParticipantToken) : null;
  const shareToken = generateOpaqueToken(18);
  const hostToken = generateOpaqueToken(18);
  const shareTokenHash = hashToken(shareToken);
  const hostTokenHash = hashToken(hostToken);
  const now = new Date();
  const expiresAt = computePlanExpiresAt(constraints.outingStart, now);

  const plan: StoredPlan = {
    id,
    shareTokenHash,
    hostTokenHash,
    constraints,
    status: "active",
    createdAt: now,
    expiresAt,
  };

  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      await db.transaction(async (tx) => {
        await tx.insert(plansTable).values({
          id,
          shareTokenHash,
          hostTokenHash,
          cityId: constraints.cityId,
          outingScope: constraints.outingScope,
          originLocalityId: constraints.originLocalityId ?? null,
          originLabel: constraints.originLabel,
          outingStart: constraints.outingStart,
          outingEnd: null,
          durationMinutes: constraints.durationMinutes,
          groupSize: constraints.groupSize,
          travelMode: constraints.travelMode,
          maxTravelMinutes: constraints.maxTravelMinutes,
          budgetMode: constraints.budgetMode,
          budgetAmountPaise: constraints.budgetAmountPaise,
          budgetCurrency: constraints.budgetCurrency,
          transportIncluded: constraints.transportIncluded,
          brokeMode: constraints.brokeMode,
          rainPlan: constraints.rainPlan ?? false,
          includeUnconfirmedPrices: constraints.includeUnconfirmedPrices,
          status: "active",
          createdAt: now,
          expiresAt,
        });

        if (initialHost) {
          await tx.insert(participantsTable).values({
            id: `prt_${randomUUID()}`,
            planId: id,
            displayLabel: initialHost.displayLabel,
            tokenHash: hostParticipantTokenHash,
            isHost: true,
            mood: initialHost.mood,
            interestTagIds: initialHost.interestTagIds,
            mustHaveTagIds: [],
            avoidTagIds: [],
            optionalHintText: null,
            joinedAt: now,
          });
        }
      });

      return { plan, shareToken, hostToken, hostParticipantToken };
    } catch (err) {
      throw new PersistenceError("Failed to create plan in PostgreSQL.", err);
    }
  }

  memPlans.set(shareTokenHash, plan);
  const initialList: StoredParticipant[] = [];
  if (initialHost) {
    const hostParticipantId = `prt_${randomUUID()}`;
    mem.participantTokens.set(hostParticipantTokenHash!, hostParticipantId);
    initialList.push({
      id: hostParticipantId,
      planId: id,
      displayLabel: initialHost.displayLabel,
      isHost: true,
      mood: initialHost.mood,
      interestTagIds: initialHost.interestTagIds,
      mustHaveTagIds: [],
      avoidTagIds: [],
      optionalHintText: null,
      joinedAt: now,
    });
  }
  memParticipants.set(id, initialList);
  memFeedback.set(id, []);

  return { plan, shareToken, hostToken, hostParticipantToken };
}

export async function getPlanByShareToken(rawShareToken: string): Promise<{
  plan: StoredPlan;
  participants: StoredParticipant[];
  feedback: StoredFeedback[];
} | null> {
  const tokenHash = hashToken(rawShareToken);
  const now = new Date();

  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      const [row] = await db
        .select()
        .from(plansTable)
        .where(
          and(
            eq(plansTable.shareTokenHash, tokenHash),
            eq(plansTable.status, "active"),
            gt(plansTable.expiresAt, now),
          ),
        )
        .limit(1);

      if (!row) return null;

      const [parts, fbs] = await Promise.all([
        db
          .select()
          .from(participantsTable)
          .where(
            and(
              eq(participantsTable.planId, row.id),
              isNull(participantsTable.deletedAt),
            ),
          ),
        db.select().from(feedbackTable).where(eq(feedbackTable.planId, row.id)),
      ]);

      return {
        plan: {
          id: row.id,
          shareTokenHash: row.shareTokenHash,
          hostTokenHash: row.hostTokenHash,
          constraints: {
            cityId: row.cityId,
            originLocalityId: row.originLocalityId,
            outingScope: row.outingScope as PlanConstraints["outingScope"],
            originLabel: row.originLabel,
            outingStart: row.outingStart,
            durationMinutes: row.durationMinutes,
            groupSize: row.groupSize,
            travelMode: row.travelMode as PlanConstraints["travelMode"],
            maxTravelMinutes: row.maxTravelMinutes,
            budgetMode: row.budgetMode as PlanConstraints["budgetMode"],
            budgetAmountPaise: row.budgetAmountPaise,
            budgetCurrency: "INR",
            transportIncluded: row.transportIncluded,
            brokeMode: row.brokeMode,
            rainPlan: row.rainPlan,
            includeUnconfirmedPrices: row.includeUnconfirmedPrices,
          },
          status: row.status as StoredPlan["status"],
          createdAt: row.createdAt,
          expiresAt: row.expiresAt,
        },
        participants: parts.map((p) => ({
          id: p.id,
          planId: p.planId,
          displayLabel: p.displayLabel,
          isHost: p.isHost,
          mood: p.mood,
          interestTagIds: p.interestTagIds,
          mustHaveTagIds: p.mustHaveTagIds,
          avoidTagIds: p.avoidTagIds,
          optionalHintText: p.optionalHintText,
          joinedAt: p.joinedAt,
        })),
        feedback: fbs.map((f) => ({
          id: f.id,
          planId: f.planId,
          participantId: f.participantId,
          activityId: f.activityId,
          value: f.value as StoredFeedback["value"],
          reasonCode: f.reasonCode,
          createdAt: f.createdAt,
        })),
      };
    } catch (err) {
      throw new PersistenceError("Failed to read plan from PostgreSQL.", err);
    }
  }

  const memPlan = memPlans.get(tokenHash);
  if (!memPlan || memPlan.status !== "active" || memPlan.expiresAt <= now) {
    return null;
  }

  return {
    plan: memPlan,
    participants: memParticipants.get(memPlan.id) ?? [],
    feedback: memFeedback.get(memPlan.id) ?? [],
  };
}

/**
 * Joins a guest to a plan atomically while enforcing the plan's groupSize limit
 * and always setting isHost = false on the server.
 */
export async function joinGuestToPlan(
  rawShareToken: string,
  input: Omit<StoredParticipant, "id" | "planId" | "joinedAt" | "isHost">,
): Promise<{ participant: StoredParticipant; participantToken: string } | null> {
  const tokenHash = hashToken(rawShareToken);
  const now = new Date();
  const participantToken = generateOpaqueToken(18);
  const participantTokenHash = hashToken(participantToken);

  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      return await db.transaction(async (tx) => {
        const [planRow] = await tx
          .select()
          .from(plansTable)
          .where(
            and(
              eq(plansTable.shareTokenHash, tokenHash),
              eq(plansTable.status, "active"),
              gt(plansTable.expiresAt, now),
            ),
          )
          .for("update");

        if (!planRow) return null;

        const existingParticipants = await tx
          .select({ id: participantsTable.id })
          .from(participantsTable)
          .where(
            and(
              eq(participantsTable.planId, planRow.id),
              isNull(participantsTable.deletedAt),
            ),
          );

        if (existingParticipants.length >= planRow.groupSize) {
          throw new GroupFullError(
            `This plan is full (${planRow.groupSize}/${planRow.groupSize} spots taken).`,
          );
        }

        const participant: StoredParticipant = {
          id: `prt_${randomUUID()}`,
          planId: planRow.id,
          isHost: false,
          joinedAt: now,
          ...input,
        };

        await tx
          .insert(participantsTable)
          .values({ ...participant, tokenHash: participantTokenHash });
        return { participant, participantToken };
      });
    } catch (err) {
      if (err instanceof GroupFullError) throw err;
      throw new PersistenceError("Failed to join plan in PostgreSQL.", err);
    }
  }

  const memPlan = memPlans.get(tokenHash);
  if (!memPlan || memPlan.status !== "active" || memPlan.expiresAt <= now) {
    return null;
  }

  const list = memParticipants.get(memPlan.id) ?? [];
  if (list.length >= memPlan.constraints.groupSize) {
    throw new GroupFullError(
      `This plan is full (${memPlan.constraints.groupSize}/${memPlan.constraints.groupSize} spots taken).`,
    );
  }

  const participant: StoredParticipant = {
    id: `prt_${randomUUID()}`,
    planId: memPlan.id,
    isHost: false,
    joinedAt: now,
    ...input,
  };
  list.push(participant);
  memParticipants.set(memPlan.id, list);
  mem.participantTokens.set(participantTokenHash, participant.id);
  return { participant, participantToken };
}

export async function updatePlanConstraints(
  rawShareToken: string,
  rawHostToken: string,
  patch: Partial<PlanConstraints>,
): Promise<{
  updated: StoredPlan | null;
  forbidden: boolean;
  error?: "group_too_small" | "outing_passed";
}> {
  const existing = await getPlanByShareToken(rawShareToken);
  if (!existing) return { updated: null, forbidden: false };

  if (hashToken(rawHostToken) !== existing.plan.hostTokenHash) {
    return { updated: null, forbidden: true };
  }

  // Can't shrink the group below the people who already joined.
  if (patch.groupSize !== undefined && patch.groupSize < existing.participants.length) {
    return { updated: null, forbidden: false, error: "group_too_small" };
  }

  const merged: PlanConstraints = {
    ...existing.plan.constraints,
    ...patch,
  };

  // Moving the outing moves the promised deletion time ("24h after the outing"),
  // still capped by the maximum age counted from when the plan was created.
  const outingMoved =
    patch.outingStart !== undefined &&
    patch.outingStart.getTime() !== existing.plan.constraints.outingStart.getTime();
  const expiresAt = outingMoved
    ? computePlanExpiresAt(merged.outingStart, existing.plan.createdAt)
    : existing.plan.expiresAt;
  if (outingMoved && expiresAt.getTime() <= Date.now()) {
    return { updated: null, forbidden: false, error: "outing_passed" };
  }

  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      await db
        .update(plansTable)
        .set({
          durationMinutes: merged.durationMinutes,
          groupSize: merged.groupSize,
          maxTravelMinutes: merged.maxTravelMinutes,
          budgetMode: merged.budgetMode,
          budgetAmountPaise: merged.budgetAmountPaise,
          transportIncluded: merged.transportIncluded,
          brokeMode: merged.brokeMode,
          rainPlan: merged.rainPlan ?? false,
          includeUnconfirmedPrices: merged.includeUnconfirmedPrices,
          outingStart: merged.outingStart,
          expiresAt,
        })
        .where(eq(plansTable.id, existing.plan.id));
    } catch (err) {
      throw new PersistenceError("Failed to update plan in PostgreSQL.", err);
    }
  } else {
    const tokenHash = hashToken(rawShareToken);
    const memPlan = memPlans.get(tokenHash);
    if (memPlan) {
      memPlan.constraints = merged;
      memPlan.expiresAt = expiresAt;
    }
  }

  return {
    updated: {
      ...existing.plan,
      constraints: merged,
      expiresAt,
    },
    forbidden: false,
  };
}

export async function deletePlanByHostToken(
  rawShareToken: string,
  rawHostToken: string,
): Promise<{ deleted: boolean; forbidden: boolean }> {
  const existing = await getPlanByShareToken(rawShareToken);
  if (!existing) return { deleted: false, forbidden: false };

  if (hashToken(rawHostToken) !== existing.plan.hostTokenHash) {
    return { deleted: false, forbidden: true };
  }

  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      await db.delete(plansTable).where(eq(plansTable.id, existing.plan.id));
    } catch (err) {
      throw new PersistenceError("Failed to delete plan in PostgreSQL.", err);
    }
  } else {
    memPlans.delete(hashToken(rawShareToken));
    memParticipants.delete(existing.plan.id);
    memFeedback.delete(existing.plan.id);
  }

  return { deleted: true, forbidden: false };
}

export async function recordPlanFeedback(
  planId: string,
  input: {
    participantId: string | null;
    activityId: string;
    value: "like" | "pass" | "not_for_us";
    reasonCode: string | null;
  },
): Promise<StoredFeedback> {
  const item: StoredFeedback = {
    id: `fb_${randomUUID()}`,
    planId,
    participantId: input.participantId,
    activityId: input.activityId,
    value: input.value,
    reasonCode: input.reasonCode,
    createdAt: new Date(),
  };

  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      if (item.participantId) {
        // One vote per participant per activity: a new vote replaces the old one.
        await db
          .insert(feedbackTable)
          .values(item)
          .onConflictDoUpdate({
            target: [feedbackTable.planId, feedbackTable.participantId, feedbackTable.activityId],
            set: { value: item.value, reasonCode: item.reasonCode, createdAt: item.createdAt },
          });
      } else {
        await db.insert(feedbackTable).values(item);
      }
      return item;
    } catch (err) {
      throw new PersistenceError("Failed to save feedback in PostgreSQL.", err);
    }
  }

  const list = (memFeedback.get(planId) ?? []).filter(
    (f) =>
      !(item.participantId && f.participantId === item.participantId && f.activityId === item.activityId),
  );
  list.push(item);
  memFeedback.set(planId, list);
  return item;
}

export async function recordCatalogReport(input: {
  activityId: string;
  fieldName: string;
  note: string | null;
}): Promise<{ id: string }> {
  const id = `rep_${randomUUID()}`;
  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) {
      throw new PersistenceError("Database is configured but unavailable.");
    }
    try {
      await db.insert(catalogReports).values({
        id,
        activityId: input.activityId,
        fieldName: input.fieldName,
        note: input.note,
      });
      return { id };
    } catch (err) {
      throw new PersistenceError("Failed to save catalog report in PostgreSQL.", err);
    }
  }

  memReports.push({
    id,
    activityId: input.activityId,
    fieldName: input.fieldName,
    note: input.note,
    createdAt: new Date(),
    resolvedAt: null,
    resolutionNote: null,
  });
  return { id };
}

/**
 * Resolves a participant's private token within a plan. Returns null when the
 * token does not belong to an active participant of that plan.
 */
export async function findParticipantByToken(
  planId: string,
  rawParticipantToken: string,
): Promise<StoredParticipant | null> {
  const tokenHash = hashToken(rawParticipantToken);
  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) throw new PersistenceError("Database is configured but unavailable.");
    try {
      const [p] = await db
        .select()
        .from(participantsTable)
        .where(
          and(
            eq(participantsTable.planId, planId),
            eq(participantsTable.tokenHash, tokenHash),
            isNull(participantsTable.deletedAt),
          ),
        )
        .limit(1);
      if (!p) return null;
      return {
        id: p.id,
        planId: p.planId,
        displayLabel: p.displayLabel,
        isHost: p.isHost,
        mood: p.mood,
        interestTagIds: p.interestTagIds,
        mustHaveTagIds: p.mustHaveTagIds,
        avoidTagIds: p.avoidTagIds,
        optionalHintText: p.optionalHintText,
        joinedAt: p.joinedAt,
      };
    } catch (err) {
      throw new PersistenceError("Failed to look up participant.", err);
    }
  }
  const participantId = mem.participantTokens.get(tokenHash);
  if (!participantId) return null;
  return (memParticipants.get(planId) ?? []).find((p) => p.id === participantId) ?? null;
}

export type ParticipantPatch = Partial<
  Pick<
    StoredParticipant,
    "displayLabel" | "mood" | "interestTagIds" | "mustHaveTagIds" | "avoidTagIds" | "optionalHintText"
  >
>;

export async function updateParticipant(
  planId: string,
  participantId: string,
  patch: ParticipantPatch,
): Promise<void> {
  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) throw new PersistenceError("Database is configured but unavailable.");
    try {
      await db
        .update(participantsTable)
        .set(patch)
        .where(and(eq(participantsTable.id, participantId), eq(participantsTable.planId, planId)));
      return;
    } catch (err) {
      throw new PersistenceError("Failed to update participant.", err);
    }
  }
  const p = (memParticipants.get(planId) ?? []).find((x) => x.id === participantId);
  if (p) Object.assign(p, patch);
}

/** Removes a participant from a plan, together with their votes. */
export async function removeParticipant(planId: string, participantId: string): Promise<void> {
  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) throw new PersistenceError("Database is configured but unavailable.");
    try {
      await db.transaction(async (tx) => {
        await tx
          .delete(feedbackTable)
          .where(and(eq(feedbackTable.planId, planId), eq(feedbackTable.participantId, participantId)));
        await tx
          .delete(participantsTable)
          .where(and(eq(participantsTable.id, participantId), eq(participantsTable.planId, planId)));
      });
      return;
    } catch (err) {
      throw new PersistenceError("Failed to remove participant.", err);
    }
  }
  memParticipants.set(
    planId,
    (memParticipants.get(planId) ?? []).filter((p) => p.id !== participantId),
  );
  memFeedback.set(
    planId,
    (memFeedback.get(planId) ?? []).filter((f) => f.participantId !== participantId),
  );
  for (const [hash, id] of mem.participantTokens) {
    if (id === participantId) mem.participantTokens.delete(hash);
  }
}
