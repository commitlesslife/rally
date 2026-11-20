import { NextResponse } from "next/server";
import { recordCatalogReport } from "@/data/store";
import { handleRouteError } from "@/lib/api-errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { reportSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`report:${ip}`, 30);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reports submitted. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = await recordCatalogReport({
      activityId: parsed.data.activityId,
      fieldName: parsed.data.fieldName,
      note: parsed.data.note ?? null,
    });

    return NextResponse.json({ ok: true, reportId: result.id }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
