// Browser error monitoring. Does nothing unless NEXT_PUBLIC_SENTRY_DSN is set.
import * as Sentry from "@sentry/nextjs";
import { SENTRY_BASE_OPTIONS, scrubEvent, scrubText } from "@/lib/sentry-scrub";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

if (dsn) {
  Sentry.init({
    dsn,
    ...SENTRY_BASE_OPTIONS,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    // No session replay, no performance tracing: crash reports only.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (crumb) => {
      crumb.message = scrubText(crumb.message);
      if (crumb.data) for (const k of Object.keys(crumb.data)) crumb.data[k] = scrubText(crumb.data[k]);
      return crumb;
    },
  });
}

export const onRouterTransitionStart = dsn ? Sentry.captureRouterTransitionStart : undefined;
