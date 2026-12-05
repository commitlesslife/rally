# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for security problems.

Report privately through GitHub instead: open the repository's **Security** tab and choose **Report a vulnerability**. Include:

- what you found and where (route, file, or screen),
- steps to reproduce,
- the impact you think it has.

You should get a reply within 7 days. Please give a reasonable window to fix the issue before sharing details publicly.

## Scope

In scope: the Rally web app and API in this repository (plan and invite links, participant tokens, the `/admin` area, the cleanup cron, and the data-import scripts).

Out of scope: third-party services and data sources (Vercel, Supabase, OpenStreetMap, Overture, HMRL/TGSRTC GTFS feeds), and reports that need physical access to a device or a compromised account.

## Supported versions

Only the latest `main` branch is supported.
