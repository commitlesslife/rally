import { NextResponse } from "next/server";
import { getStorageMode, listCatalogActivities } from "@/data/store";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { MVP_PROVIDER_REGISTRY } from "@/providers/types";

/**
 * Public: just enough for uptime and deploy checks (ok + storageMode).
 * Signed-in admins also get the catalog count and provider registry.
 */
export async function GET() {
  const storageMode = await getStorageMode();

  if (storageMode === "misconfigured") {
    return NextResponse.json(
      { ok: false, product: "Rally", storageMode, error: "DATABASE_URL is not set in production." },
      { status: 503 },
    );
  }

  if (storageMode === "postgres_unavailable") {
    return NextResponse.json(
      { ok: false, product: "Rally", storageMode, error: "Database unreachable." },
      { status: 503 },
    );
  }

  const base = { ok: true, product: "Rally", storageMode, timestamp: new Date().toISOString() };
  if (!(await isAdminAuthenticated().catch(() => false))) {
    return NextResponse.json(base);
  }

  const catalog = await listCatalogActivities("hyd");
  return NextResponse.json({ ...base, catalogCount: catalog.length, providers: MVP_PROVIDER_REGISTRY });
}
