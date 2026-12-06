import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE = "rally_admin";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

/**
 * Admin access is disabled unless ADMIN_PASSWORD is set (min 12 chars).
 * The session cookie is signed with ADMIN_SESSION_SECRET. Locally it may fall
 * back to the password so one env var is enough; in production a separate
 * secret (16+ chars, different from the password) is required, so a leaked
 * password alone can't be used to forge long-lived session cookies.
 */
export function isAdminEnabled(): boolean {
  const password = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (password.length < 12) return false;
  if (process.env.NODE_ENV === "production") {
    const secret = process.env.ADMIN_SESSION_SECRET?.trim() ?? "";
    if (secret.length < 16 || secret === password) return false;
  }
  return true;
}

function sessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET?.trim() || process.env.ADMIN_PASSWORD!.trim();
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  // Compare HMACs of both values so lengths always match (no length leak).
  const key = "rally-admin-compare";
  const ah = createHmac("sha256", key).update(ab).digest();
  const bh = createHmac("sha256", key).update(bb).digest();
  return timingSafeEqual(ah, bh);
}

export function verifyAdminPassword(candidate: string): boolean {
  if (!isAdminEnabled()) return false;
  return safeEqual(candidate, process.env.ADMIN_PASSWORD!.trim());
}

export function createAdminSessionValue(now: number = Date.now()): {
  value: string;
  expiresAt: Date;
} {
  const exp = now + SESSION_TTL_MS;
  const payload = `v1.${exp}`;
  return { value: `${payload}.${sign(payload)}`, expiresAt: new Date(exp) };
}

export function isValidAdminSession(value: string | undefined | null, now: number = Date.now()): boolean {
  if (!value || !isAdminEnabled()) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp <= now) return false;
  return safeEqual(parts[2]!, sign(`${parts[0]}.${parts[1]}`));
}

/** For server components / pages. */
export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return isValidAdminSession(store.get(ADMIN_COOKIE)?.value);
}

/**
 * For admin route handlers. Returns a NextResponse to short-circuit with when
 * the caller is not an authenticated admin, or null when access is allowed.
 */
export async function requireAdmin(): Promise<NextResponse | null> {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: "Admin is not enabled." }, { status: 404 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }
  return null;
}
