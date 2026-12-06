import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  createAdminSessionValue,
  isAdminEnabled,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { adminLoginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: "Admin is not enabled." }, { status: 404 });
  }

  // Per-IP limit plus a global cap (guessing from many IPs still hits a wall).
  // Both fail closed: if the counter store is down, admin login waits.
  const rl = await checkRateLimit(`admin_login:${getClientIp(request)}`, 5, 60_000, { failClosed: true });
  const global = rl.allowed
    ? await checkRateLimit("admin_login:global", 30, 15 * 60_000, { failClosed: true })
    : rl;
  if (!rl.allowed || !global.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.max(rl.retryAfterSeconds, global.retryAfterSeconds)) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success || !verifyAdminPassword(parsed.data.password)) {
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }

  const session = createAdminSessionValue();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
  return res;
}
