import { NextResponse } from "next/server";
import {
  getAdminOverview,
  isActivityStale,
  listAdminReports,
  listAdminSources,
} from "@/data/admin-store";
import { listCatalogActivities } from "@/data/store";
import { requireAdmin } from "@/lib/admin-auth";
import { handleRouteError } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const [overview, activities, reports, sources] = await Promise.all([
      getAdminOverview("hyd"),
      listCatalogActivities("hyd"),
      listAdminReports(),
      listAdminSources(),
    ]);
    const now = new Date();
    return NextResponse.json({
      overview,
      sources,
      reports,
      activities: activities
        .map((a) => ({ ...a, stale: isActivityStale(a, now) }))
        .sort((a, b) => Number(b.stale) - Number(a.stale) || a.title.localeCompare(b.title)),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
