/**
 * Privacy scrubbing for error reports (Sentry), used by both the browser and
 * server setups. Rally's URLs carry secret plan tokens (/plan/<token>), and
 * requests carry host/participant keys in headers: neither may leave the app.
 */
// Both page URLs (/plan/<token>) and API calls (/api/plans/<token>) carry the secret.
const TOKEN_IN_PATH = /\/(plans?)\/[A-Za-z0-9_-]{8,}/g;
const TOKEN_PARAM = /([?&](?:token|share|host)[^=&]*=)[^&#\s]+/gi;

export function scrubText<T>(value: T): T {
  if (typeof value !== "string") return value;
  return value.replace(TOKEN_IN_PATH, "/$1/[token]").replace(TOKEN_PARAM, "$1[redacted]") as T;
}

type Crumb = { message?: string; data?: Record<string, unknown> };
type ScrubbableEvent = {
  request?: { url?: string; headers?: unknown; cookies?: unknown; data?: unknown; query_string?: unknown };
  transaction?: string;
  message?: string;
  user?: unknown;
  breadcrumbs?: Crumb[];
  exception?: { values?: Array<{ value?: string }> };
  tags?: Record<string, unknown>;
};

/** Removes tokens, headers, cookies, bodies and user info from an event. */
export function scrubEvent<E extends ScrubbableEvent>(event: E): E {
  if (event.request) {
    event.request.url = scrubText(event.request.url);
    delete event.request.headers;
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.query_string;
  }
  delete event.user;
  event.transaction = scrubText(event.transaction);
  event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) ex.value = scrubText(ex.value);
  for (const b of event.breadcrumbs ?? []) {
    b.message = scrubText(b.message);
    if (b.data) for (const k of Object.keys(b.data)) b.data[k] = scrubText(b.data[k]);
  }
  if (event.tags) for (const k of Object.keys(event.tags)) event.tags[k] = scrubText(event.tags[k]);
  return event;
}

/** Shared, privacy-first SDK options: errors only, no tracing/replay/PII. */
export const SENTRY_BASE_OPTIONS = {
  sendDefaultPii: false,
  tracesSampleRate: 0,
  maxBreadcrumbs: 30,
} as const;
