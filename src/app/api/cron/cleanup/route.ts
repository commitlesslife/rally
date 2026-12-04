import { timingSafeEqual, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { purgeExpiredData } from "@/data/cleanup";
import { handleRouteError } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const a = createHash("sha256").update(header).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}

/** Called daily by Vercel Cron (sends `Authorization: Bearer $CRON_SECRET`). */
export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await purgeExpiredData();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleRouteError(err);
  }
}
