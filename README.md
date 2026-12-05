# Rally — Hyderabad Group Activity Planner

A mobile-first, Hyderabad-first group activity planner that turns a group's interests, budget, available time, and starting area into a fair, explainable shortlist—without user accounts, scraping, or fabricated venue facts.

## Key Product & Engineering Guardrails

- **Open Data, No Scraping:** Rally builds its catalog from open data and never scrapes ticketing sites or map apps. External provider adapters in `src/providers/types.ts` are typed interfaces disabled in MVP.
- **Deterministic Fairness Ranking:** Pure domain logic in `src/domain/` filters hard constraints first (expiry, group size, duration, travel time, avoidances, budget) and ranks eligible options using a maximin-style group score (`55%` weakest participant fit, `30%` mean fit, `15%` practical fit) with category diversification.
- **Honest Broke Mode & Unknowns:** Money is stored in integer minor units (paise). Missing/unknown prices (`null`) are **never** treated as ₹0 or silently passed through a strict budget cap.
- **Ephemeral Privacy:** Guests join via unguessable, expiring invite tokens (stored as SHA-256 hashes). Approximate neighborhoods/landmarks are used instead of exact GPS.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

> **Storage mode:** If `DATABASE_URL` is not set, Rally runs with an in-memory ephemeral store backed by the local Hyderabad seed catalog (`storageMode: "memory_demo"` in `GET /api/health`). For persistent PostgreSQL storage, configure `.env` from `.env.example`.

## Database & migrations

Schema changes go through generated SQL migrations in `src/db/migrations` (do not use `db:push` against shared databases).

```bash
docker compose up -d            # optional local Postgres
cp .env.example .env
npm run db:migrate              # apply migrations (uses DIRECT_DATABASE_URL if set)
npm run db:seed:demo            # demo fixtures for local development
npm run db:generate             # after editing src/db/schema.ts
```

## Deploying (Vercel + Supabase, Mumbai)

1. Create a Supabase project in **ap-south-1 (Mumbai)**. Use the *transaction pooler* URL (port 6543) as `DATABASE_URL` and the *direct* URL (port 5432) as `DIRECT_DATABASE_URL`.
2. Run `npm run db:migrate` against it. Migration `0001_enable_rls` turns on row-level security so Supabase's auto-generated REST API exposes nothing.
3. Import a Vercel project from the repo. `vercel.json` pins functions to `bom1` (Mumbai) and schedules a daily cleanup cron.
4. Set env vars in Vercel: `DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `CRON_SECRET`.
5. `GET /api/health` should report `"storageMode": "postgres"`.

Without `DATABASE_URL`, production refuses to start serving data (`storageMode: "misconfigured"`) unless `ALLOW_MEMORY_DEMO=true`.

## Catalog pipeline

| Step | Command | Notes |
|---|---|---|
| Pull places from OpenStreetMap | `npm run import:osm` | Parks, lakes, museums, heritage, theatres in Hyderabad go into the `/admin` → *Import queue*. Dry run: `npm run import:osm -- --out=osm.json` |
| Pull cafes, studios, venues from Overture | `npm run import:overture` | DuckDB reads Overture's public Places data (CDLA-Permissive-2.0). Never merged with OSM rows; reject duplicates in the queue. Dry run: `-- --out=overture.json` |
| Metro & bus times | `npm run gtfs:fetch` then `npm run travel:transit` | Public HMRL + TGSRTC GTFS, precomputed and stored (no live API). Credit both operators. |
| Review & publish | `/admin` | Write the summary, tags, prices; promote or reject. Nothing is live until promoted. |
| Travel times | `npm run travel:matrix` | Needs a self-hosted Valhalla (`VALHALLA_URL`); see the script header. Without it, Rally uses a labelled distance estimate from the plan's starting locality. |
| Seed coordinates | `npm run geo:seed` | Re-geocodes seed localities/venues via Nominatim (already committed). |

Data sources, licences and rules (ODbL separation, Google Places restrictions) are documented in [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md).

## Demo vs. Pilot Seed Mode

- **Demo mode (`npm run db:seed:demo` / `npm run db:seed`):** Explicitly loads the `demo_only` fixtures in `src/content/seed/hyderabad-catalog.ts` for local development and UI testing. Demo records are never labeled `verified_current`.
- **Pilot mode (`npm run db:seed:pilot`):** Calls `validateCatalogSeed(..., { pilotMode: true })` before any database write and fails if any `demo_only` source/activity or `example.org` placeholder URL is present. Use this mode once every record has a reviewed source, allowed fields, attribution, checked date, and `permitted` status.

## Verification Commands

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint + Next.js checks
npm test            # Vitest domain + API seam tests
npm run build       # Production Next.js standalone build
```
