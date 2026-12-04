import { randomUUID } from "node:crypto";
import { and, count, desc, eq, gt, gte, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  activities as activitiesTable,
  catalogReports,
  feedback as feedbackTable,
  participants as participantsTable,
  plans as plansTable,
  sources as sourcesTable,
} from "@/db/schema";
import { SEED_SOURCES } from "@/content/seed/hyderabad-catalog";
import { HYDERABAD_LOCALITIES } from "@/content/taxonomy";
import type { CatalogActivity } from "@/domain/types";
import type { AdminActivityCreate, AdminActivityPatch } from "@/lib/validation";
import {
  PersistenceError,
  getMemoryState,
  getStorageMode,
  listCatalogActivities,
  shouldUsePostgres,
  type StoredCatalogReport,
} from "./store";

/** An activity needs re-checking when its validity window has passed or it hasn't been checked in this many days. */
export const STALE_AFTER_DAYS = 90;

export function isActivityStale(a: Pick<CatalogActivity, "checkedAt" | "validUntil" | "dataStatus">, now = new Date()): boolean {
  if (a.dataStatus === "expired") return true;
  if (a.validUntil && a.validUntil <= now) return true;
  return now.getTime() - a.checkedAt.getTime() > STALE_AFTER_DAYS * 24 * 60 * 60 * 1000;
}

export interface AdminOverview {
  storageMode: Awaited<ReturnType<typeof getStorageMode>>;
  activePlans: number;
  activeParticipants: number;
  feedbackLast7Days: number;
  openReports: number;
  activities: number;
  staleActivities: number;
  demoOnlyActivities: number;
  permittedActivities: number;
}

export interface AdminReport extends StoredCatalogReport {
  activityTitle: string | null;
}

export interface AdminSource {
  id: string;
  providerName: string;
  permissionState: string;
}

function requireDb() {
  const db = getDb();
  if (!db) throw new PersistenceError("Database is configured but unavailable.");
  return db;
}

export async function getAdminOverview(cityId = "hyd"): Promise<AdminOverview> {
  const storageMode = await getStorageMode();
  const catalog = await listCatalogActivities(cityId);
  const now = new Date();
  const catalogStats = {
    activities: catalog.length,
    staleActivities: catalog.filter((a) => isActivityStale(a, now)).length,
    demoOnlyActivities: catalog.filter((a) => a.permissionStatus === "demo_only").length,
    permittedActivities: catalog.filter((a) => a.permissionStatus === "permitted").length,
  };
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  if (shouldUsePostgres()) {
    const db = requireDb();
    try {
      const [[planRow], [partRow], [fbRow], [repRow]] = await Promise.all([
        db
          .select({ n: count() })
          .from(plansTable)
          .where(and(eq(plansTable.status, "active"), gt(plansTable.expiresAt, now))),
        db
          .select({ n: count() })
          .from(participantsTable)
          .innerJoin(plansTable, eq(participantsTable.planId, plansTable.id))
          .where(
            and(
              isNull(participantsTable.deletedAt),
              eq(plansTable.status, "active"),
              gt(plansTable.expiresAt, now),
            ),
          ),
        db.select({ n: count() }).from(feedbackTable).where(gte(feedbackTable.createdAt, weekAgo)),
        db.select({ n: count() }).from(catalogReports).where(isNull(catalogReports.resolvedAt)),
      ]);
      return {
        storageMode,
        activePlans: planRow?.n ?? 0,
        activeParticipants: partRow?.n ?? 0,
        feedbackLast7Days: fbRow?.n ?? 0,
        openReports: repRow?.n ?? 0,
        ...catalogStats,
      };
    } catch (err) {
      throw new PersistenceError("Failed to load admin overview.", err);
    }
  }

  const mem = getMemoryState();
  const activePlans = Array.from(mem.plans.values()).filter(
    (p) => p.status === "active" && p.expiresAt > now,
  );
  return {
    storageMode,
    activePlans: activePlans.length,
    activeParticipants: activePlans.reduce(
      (sum, p) => sum + (mem.participants.get(p.id)?.length ?? 0),
      0,
    ),
    feedbackLast7Days: Array.from(mem.feedback.values())
      .flat()
      .filter((f) => f.createdAt >= weekAgo).length,
    openReports: mem.reports.filter((r) => !r.resolvedAt).length,
    ...catalogStats,
  };
}

export async function listAdminReports(): Promise<AdminReport[]> {
  if (shouldUsePostgres()) {
    const db = requireDb();
    try {
      const rows = await db
        .select({
          id: catalogReports.id,
          activityId: catalogReports.activityId,
          fieldName: catalogReports.fieldName,
          note: catalogReports.note,
          createdAt: catalogReports.createdAt,
          resolvedAt: catalogReports.resolvedAt,
          resolutionNote: catalogReports.resolutionNote,
          activityTitle: activitiesTable.title,
        })
        .from(catalogReports)
        .leftJoin(activitiesTable, eq(catalogReports.activityId, activitiesTable.id))
        .orderBy(desc(catalogReports.createdAt))
        .limit(200);
      return rows;
    } catch (err) {
      throw new PersistenceError("Failed to load catalog reports.", err);
    }
  }

  const mem = getMemoryState();
  const titles = new Map(mem.catalog.map((a) => [a.id, a.title]));
  return [...mem.reports]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((r) => ({ ...r, activityTitle: titles.get(r.activityId) ?? null }));
}

export async function resolveReport(id: string, resolutionNote: string | null): Promise<boolean> {
  const resolvedAt = new Date();
  if (shouldUsePostgres()) {
    const db = requireDb();
    try {
      const updated = await db
        .update(catalogReports)
        .set({ resolvedAt, resolutionNote })
        .where(eq(catalogReports.id, id))
        .returning({ id: catalogReports.id });
      return updated.length > 0;
    } catch (err) {
      throw new PersistenceError("Failed to resolve report.", err);
    }
  }
  const report = getMemoryState().reports.find((r) => r.id === id);
  if (!report) return false;
  report.resolvedAt = resolvedAt;
  report.resolutionNote = resolutionNote;
  return true;
}

export async function listAdminSources(): Promise<AdminSource[]> {
  if (shouldUsePostgres()) {
    const db = requireDb();
    try {
      return await db
        .select({
          id: sourcesTable.id,
          providerName: sourcesTable.providerName,
          permissionState: sourcesTable.permissionState,
        })
        .from(sourcesTable);
    } catch (err) {
      throw new PersistenceError("Failed to load sources.", err);
    }
  }
  return SEED_SOURCES.map((s) => ({
    id: s.id,
    providerName: s.providerName,
    permissionState: s.permissionState,
  }));
}

function patchToColumns(patch: AdminActivityPatch) {
  const { markVerified, validUntil, ...rest } = patch;
  return {
    ...rest,
    ...(validUntil !== undefined ? { validUntil: validUntil ? new Date(validUntil) : null } : {}),
    ...(markVerified ? { checkedAt: new Date() } : {}),
  };
}

export async function updateActivity(id: string, patch: AdminActivityPatch): Promise<boolean> {
  const columns = patchToColumns(patch);

  if (shouldUsePostgres()) {
    const db = requireDb();
    try {
      const updated = await db
        .update(activitiesTable)
        .set(columns)
        .where(eq(activitiesTable.id, id))
        .returning({ id: activitiesTable.id });
      return updated.length > 0;
    } catch (err) {
      throw new PersistenceError("Failed to update activity.", err);
    }
  }

  const activity = getMemoryState().catalog.find((a) => a.id === id);
  if (!activity) return false;
  Object.assign(activity, columns);
  if (columns.localityId !== undefined) {
    activity.localityName =
      HYDERABAD_LOCALITIES.find((l) => l.id === columns.localityId)?.name ?? null;
  }
  return true;
}

export async function createActivity(input: AdminActivityCreate): Promise<{ id: string }> {
  const id = `act_${randomUUID().slice(0, 8)}`;
  const now = new Date();
  const { validUntil, sourceLicense, markVerified: _ignored, ...rest } = input;
  void _ignored;
  const base = {
    ...rest,
    id,
    cityId: "hyd",
    destinationId: null,
    startAt: null,
    endAt: null,
    travelEstimateSource: rest.approxTravelMinutes !== null ? "admin_estimate" : null,
    lat: rest.lat ?? null,
    lng: rest.lng ?? null,
    accessibilityTags: [] as string[],
    currency: "INR" as const,
    checkedAt: now,
    validUntil: validUntil ? new Date(validUntil) : null,
  };

  if (shouldUsePostgres()) {
    const db = requireDb();
    try {
      await db.insert(activitiesTable).values({
        ...base,
        venueId: null,
        sourceRecordId: id,
        sourceLicense,
      });
      return { id };
    } catch (err) {
      throw new PersistenceError("Failed to create activity.", err);
    }
  }

  const source = SEED_SOURCES.find((s) => s.id === input.sourceId);
  getMemoryState().catalog.push({
    ...base,
    localityName: HYDERABAD_LOCALITIES.find((l) => l.id === input.localityId)?.name ?? null,
    destinationName: null,
    sourceName: source?.providerName ?? "Source",
    sourceAttribution: source?.attributionText ?? "Source recorded",
  });
  return { id };
}
