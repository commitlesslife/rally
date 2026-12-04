import { NextResponse } from "next/server";
import { resolveReport } from "@/data/admin-store";
import { requireAdmin } from "@/lib/admin-auth";
import { handleRouteError } from "@/lib/api-errors";
import { adminResolveReportSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // empty body is fine
  }
  const parsed = adminResolveReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    const ok = await resolveReport(id, parsed.data.resolutionNote ?? null);
    if (!ok) return NextResponse.json({ error: "Report not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
