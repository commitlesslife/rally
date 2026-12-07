# Rally — Hyderabad Group Activity Planner

A mobile-first, Hyderabad-first group activity planner that turns a group's interests, budget, available time, and starting area into a fair, explainable shortlist—without user accounts, scraping, or fabricated venue facts.

**Less polling. More going.** Rally finds group plans in Hyderabad that nobody has to sit out.

![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle%20ORM-4169e1?logo=postgresql&logoColor=white)
[![CI](https://github.com/sunildehru/rally/actions/workflows/ci.yml/badge.svg)](https://github.com/sunildehru/rally/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-all%20rights%20reserved-ff4f8b)

https://github.com/user-attachments/assets/a7db0403-254f-475f-b0f7-751e9f3b5cd9

## What it does

1. **Press record.** The host picks a starting area, a time, a budget, and what they're into.
2. **Pass the mic.** Friends open a private link and add their own track: interests, mood, and anything to avoid. No accounts, no app to install.
3. **Play the mix.** Rally drops everything that breaks someone's limits, then ranks what's left so even the hardest-to-please friend is happy. Every pick explains why it made the cut.



Short on money? Flip to the **B-side**: Broke Mode puts free and cheap plans first and never pretends an unknown price is free.

## Screenshots

| Start a mix | Broke Mode | The group | The Rally Mix |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/1-landing.jpg" width="200" alt="Landing page: Press record on tonight"> | <img src="docs/screenshots/2-broke-mode.jpg" width="200" alt="Budget step with Broke Mode switched on"> | <img src="docs/screenshots/3-lobby.jpg" width="200" alt="Lobby with three friends' tracks"> | <img src="docs/screenshots/4-the-mix.jpg" width="200" alt="Results: The Rally Mix"> |

<sub>Captured from the app running locally with its demo catalog.</sub>

## How it's different

- **Fair by design.** Rally ranks for the group, not the loudest voice: the friend with the weakest fit counts most.
- **Honest about money.** Prices are stored in whole paise. An unknown price is shown as unknown, never as ₹0, and never slips past a strict budget.
- **Private by default.** Guests join through unguessable invite links that expire. Tokens are stored only as SHA-256 hashes, and Rally uses neighbourhoods and landmarks, never exact GPS.
- **Built on open data.** Places come from OpenStreetMap and Overture Maps, and metro and bus times from public timetables. Every record keeps its source, licence, and the date it was last checked.

## How the ranking works

```mermaid
flowchart LR
  A[Everyone's tracks] --> B{Hard limits}
  B -- breaks a limit --> X[Dropped:<br/>budget · travel time · duration<br/>group size · avoidances · expired]
  B -- fits everyone --> C[Score each friend's fit]
  C --> D[Group score<br/>55% weakest friend<br/>30% average · 15% practical]
  D --> E[Mix up categories]
  E --> F[The Rally Mix]
```

The ranking is deterministic and lives in pure functions in [`src/domain/`](src/domain), so every result can be explained and tested.

## Tech stack

| Layer | Tools |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, Motion |
| Data | PostgreSQL with Drizzle ORM and SQL migrations, Zod validation, row-level security |
| Pipeline | OpenStreetMap Overpass, Overture Places via DuckDB, GTFS timetable router |
| Quality | Vitest, ESLint, GitHub Actions CI |
| Hosting | Vercel and Supabase, both in Mumbai |

## Getting started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without a database, Rally runs on an in-memory store loaded with its Hyderabad demo catalog. To use PostgreSQL, copy `.env.example` to `.env` and see *Self-hosting* below.

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint + Next.js rules
npm test            # Vitest: ranking, budget, API and importer tests
npm run build       # production build
```

## Status and roadmap

The product and engineering are pilot-ready. The catalog is still **demo data**, and the app labels it that way on every card.

- [x] Fair ranking, Broke Mode, private expiring invites
- [x] Admin review queue with OpenStreetMap and Overture importers
- [x] Metro and bus travel times from public timetables
- [ ] Import, check, and publish a real Hyderabad catalog
- [ ] Public launch on Vercel

<details>
<summary><b>Self-hosting and deployment</b></summary>

### Database and migrations

Schema changes go through generated SQL migrations in `src/db/migrations` (don't use `db:push` against shared databases).

```bash
docker compose up -d            # optional local Postgres
cp .env.example .env
npm run db:migrate              # apply migrations (uses DIRECT_DATABASE_URL if set)
npm run db:seed:demo            # demo catalog for local development
npm run db:generate             # after editing src/db/schema.ts
```

`npm run db:seed:pilot` refuses to load any demo or placeholder record. Use it once every place has a reviewed source and checked date.

### Deploying (Vercel + Supabase, Mumbai)

1. Create a Supabase project in **ap-south-1 (Mumbai)**. Use the *transaction pooler* URL (port 6543) as `DATABASE_URL` and the *direct* URL (port 5432) as `DIRECT_DATABASE_URL`.
2. Run `npm run db:migrate` against it. Migration `0001_enable_rls` turns on row-level security so Supabase's auto-generated REST API exposes nothing.
3. Import the repo into Vercel. `vercel.json` pins functions to `bom1` (Mumbai) and schedules a daily cleanup of expired plans.
4. Set `DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, and `CRON_SECRET` in Vercel.
5. `GET /api/health` should report `"storageMode": "postgres"`.

Without `DATABASE_URL`, production refuses to serve data unless `ALLOW_MEMORY_DEMO=true`.

### Backups

Supabase's free plan has no downloadable backups, so back up from your machine:

```bash
npm run db:backup                                   # -> .data/backups/rally-<time>.json.gz (git-ignored)
npm run db:restore -- <file>                        # dry run into an empty database
npm run db:restore -- <file> --confirm              # restore (refuses tables that already have rows)
```

Backups contain plan data: keep them private and never upload them to a public place (including CI artifacts on a public repo).

</details>

<details>
<summary><b>Catalog pipeline</b></summary>

| Step | Command | Notes |
|---|---|---|
| Places from OpenStreetMap | `npm run import:osm` | Parks, lakes, museums, heritage, theatres. Lands in `/admin` → *Import queue*. Dry run: `-- --out=osm.json` |
| Cafés, studios, venues from Overture | `npm run import:overture` | DuckDB reads Overture's public Places data. Never merged with OpenStreetMap rows. Dry run: `-- --out=overture.json` |
| Metro and bus times | `npm run gtfs:fetch`, then `npm run travel:transit` | Public HMRL and TGSRTC timetables, precomputed (no live API). |
| Road travel times | `npm run travel:matrix` | Needs a self-hosted Valhalla (`VALHALLA_URL`). Without it, Rally shows a labelled distance estimate. |
| Seed coordinates | `npm run geo:seed` | Re-geocodes seed localities and venues with Nominatim. |
| Review and publish | `/admin` | Write the summary, tags, and prices, then promote or reject. Nothing goes live until it's promoted. |

Sources, licences, and the rules for combining them are in [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md).

</details>

## Data and credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License (ODbL). Geocoding by [Nominatim](https://nominatim.org/).
- Place data from the [Overture Maps Foundation](https://overturemaps.org/), under CDLA-Permissive-2.0.
- Metro timetables from Hyderabad Metro Rail (HMRL) and bus timetables from TGSRTC, through public GTFS feeds.
- Fonts: Bricolage Grotesque, DM Sans, Space Mono, and Caveat, via Google Fonts (SIL Open Font License).

## Security

Found a vulnerability? Please report it privately; see [SECURITY.md](SECURITY.md).

## License

© 2026 Sunil Dehru. All rights reserved.

The source is public to read and review, but no license is granted to copy, modify, or redistribute it. Map, place, and transit data keep their own licences and attributions; see [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md).
