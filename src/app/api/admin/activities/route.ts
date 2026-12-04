import { NextResponse } from "next/server";
import { createActivity } from "@/data/admin-store";
import { requireAdmin } from "@/lib/admin-auth";
import { handleRouteError } from "@/lib/api-errors";
import { adminActivityCreateSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = adminActivityCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const { id } = await createActivity(parsed.data);
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
