import { NextResponse } from "next/server";
import { z } from "zod";
import { listCandidates, setCandidateStatus } from "@/data/admin-store";
import { requireAdmin } from "@/lib/admin-auth";
import { handleRouteError } from "@/lib/api-errors";
import { adminCandidateStatusSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Import queue (records pulled from open datasets awaiting review). */
export async function GET(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const status = new URL(request.url).searchParams.get("status") ?? "pending";
  if (!["pending", "rejected", "promoted"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }
  try {
    const candidates = await listCandidates(status);
    if (candidates === null) {
      return NextResponse.json({ available: false, candidates: [] });
    }
    return NextResponse.json({ available: true, candidates });
  } catch (err) {
    return handleRouteError(err);
  }
}

// One id, or up to 100 ids for bulk review.
const patchSchema = adminCandidateStatusSchema
  .extend({
    id: z.string().min(1).max(200).optional(),
    ids: z.array(z.string().min(1).max(200)).min(1).max(100).optional(),
  })
  .refine((v) => Boolean(v.id) !== Boolean(v.ids), { message: "Send either id or ids." });

/** Reject (or un-reject) one or many candidates. Promotion happens via POST /api/admin/activities. */
export async function PATCH(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  try {
    const ids = parsed.data.ids ?? [parsed.data.id!];
    let updated = 0;
    for (const id of ids) {
      if (await setCandidateStatus(id, parsed.data.status)) updated += 1;
    }
    if (updated === 0) return NextResponse.json({ error: "Candidate not found." }, { status: 404 });
    return NextResponse.json({ ok: true, updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
