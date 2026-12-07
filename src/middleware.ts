import { NextResponse, type NextRequest } from "next/server";

/**
 * Content-Security-Policy with a fresh nonce per request (the pattern Next.js
 * recommends). Next reads the nonce from the request's CSP header and puts it
 * on its own scripts; any other script is blocked. Plan, host and participant
 * tokens live in this origin's storage, so blocking injected scripts and
 * off-site requests is what keeps them from being stolen.
 */
export function buildCsp(nonce: string, isDev: boolean, extraConnect: string[] = []): string {
  return [
    "default-src 'self'",
    // 'strict-dynamic' lets Next's nonced loader pull in its own chunks.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes come from the animation library and next/font.
    "style-src 'self' 'unsafe-inline'",
    // OpenStreetMap tiles for the (opt-in) map on the results page.
    "img-src 'self' data: blob: https://tile.openstreetmap.org",
    "font-src 'self' data:",
    `connect-src 'self'${extraConnect.map((o) => ` ${o}`).join("")}${isDev ? " ws: wss:" : ""}`,
    "media-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** Origin of the Sentry ingest server, if error monitoring is configured. */
export function sentryOrigin(dsn: string | undefined): string[] {
  if (!dsn?.trim()) return [];
  try {
    const u = new URL(dsn.trim());
    return u.protocol === "https:" ? [u.origin] : [];
  } catch {
    return [];
  }
}

export function middleware(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(
    nonce,
    process.env.NODE_ENV === "development",
    sentryOrigin(process.env.NEXT_PUBLIC_SENTRY_DSN),
  );

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: API routes return JSON, static files and images need no CSP.
      source: "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|opengraph-image|robots.txt).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
