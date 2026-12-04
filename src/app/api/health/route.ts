import { NextResponse } from "next/server";
import { getStorageMode, listCatalogActivities } from "@/data/store";
import { MVP_PROVIDER_REGISTRY } from "@/providers/types";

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
      {
        ok: false,
        product: "Rally",
        storageMode,
        error: "DATABASE_URL is configured, but PostgreSQL is unreachable.",
        providers: MVP_PROVIDER_REGISTRY,
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }

  const catalog = await listCatalogActivities("hyd");

  return NextResponse.json({
    ok: true,
    product: "Rally",
    storageMode,
    catalogCount: catalog.length,
    providers: MVP_PROVIDER_REGISTRY,
    timestamp: new Date().toISOString(),
  });
}
