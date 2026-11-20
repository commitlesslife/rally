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

## PostgreSQL & Drizzle Setup

```bash
# Optional: start local PostgreSQL 18 via Docker
docker compose up -d

# Push schema and import provenance-validated seed catalog
cp .env.example .env
npm run db:push

# Demo mode (explicit): loads demo_only fixtures for local development
npm run db:seed:demo

# Pilot mode (strict): rejects any demo_only records or example.org URLs
npm run db:seed:pilot

# Purge expired plans and soft-deleted participants
npm run db:cleanup
```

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
