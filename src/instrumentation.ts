// Server error monitoring. Does nothing unless SENTRY_DSN (or NEXT_PUBLIC_SENTRY_DSN) is set.
import * as Sentry from "@sentry/nextjs";
import { SENTRY_BASE_OPTIONS, scrubEvent } from "@/lib/sentry-scrub";

const dsn = (process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN)?.trim();

export async function register() {
  if (!dsn) return;
  Sentry.init({
    dsn,
    ...SENTRY_BASE_OPTIONS,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    beforeSend: (event) => scrubEvent(event),
  });
}

/** Reports errors thrown while rendering pages or handling API requests. */
export const onRequestError: typeof Sentry.captureRequestError = (...args) => {
  if (!dsn) return;
  return Sentry.captureRequestError(...args);
};
