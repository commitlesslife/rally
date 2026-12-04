import { NextResponse } from "next/server";
import { updateActivity } from "@/data/admin-store";
import { listCatalogActivities } from "@/data/store";
import { requireAdmin } from "@/lib/admin-auth";
import { handleRouteError } from "@/lib/api-errors";
import { adminActivityPatchSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = adminActivityPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const { id } = await context.params;
    // Re-check provenance rules against the merged record, not just the patch.
    const existing = (await listCatalogActivities("hyd")).find((a) => a.id === id);
    if (!existing) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }
    const merged = { ...existing, ...parsed.data };
    if (merged.permissionStatus === "demo_only" && merged.dataStatus === "verified_current") {
      return NextResponse.json(
        { error: "Demo-only records can never be marked verified_current." },
        { status: 400 },
      );
    }
    if (merged.permissionStatus === "permitted" && merged.officialUrl.includes("example.org")) {
      return NextResponse.json(
        { error: "Permitted records need a real official URL, not a placeholder." },
        { status: 400 },
      );
    }

    await updateActivity(id, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
