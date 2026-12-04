# Rally — Data Sources, Travel Time & Hosting Research

**Checked:** 4 December 2026, from public docs and pricing pages.
Items marked *(unverified)* came from third-party sources and should be re-checked before anything is signed.

## 1. Catalog (places & activities)

| Source | What it gives us | Can we store it? | Cost | Role |
|---|---|---|---|---|
| **Overture Maps Places** | Name, category, lat/lng, website, phone, confidence, operating status. No hours or photos. | Yes (CDLA-Permissive-2.0 / Apache / CC0; not share-alike) | Free (monthly dumps; DuckDB by bbox) | **Base catalog**: cafés, board-game cafés, studios, workshops |
| **Foursquare OS Places** (open dataset) | Name, category, lat/lng, address, website, closed date. No hours, photos or prices. | Yes (Apache 2.0) | Free | Alternative or complement to Overture |
| **OpenStreetMap** (Geofabrik southern-zone extract / Overpass) | Parks, lakes, museums, heritage, viewpoints; `opening_hours` and `fee` where tagged | Yes, under **ODbL share-alike** | Free | **Base catalog**: outdoors and heritage |
| **Wikidata** (+ Commons / Wikivoyage) | Heritage and day-trip destinations, official URLs, licensable photos, blurbs | Wikidata CC0; Commons per-file licence; Wikivoyage CC BY-SA | Free | Day trips, photos, descriptions |
| Google Places (New) | Best hours, prices and photos in India | **No.** Only `place_id` may be kept (forever), lat/lng for 30 days | Enterprise Details 1K/mo free, then $20 per 1K; Photos 1K free, then $7 per 1K | Live enrichment on the detail page only |
| Foursquare Places API | Hours, price, photos (Premium fields) | No (only IDs) | Premium has no free tier (about $18.75 per 1K) | Skip |
| Geoapify / OpenTripMap / HERE / TomTom / Mapbox | OSM-derived or commercial POIs | Varies; mostly temporary caching | Varies | Skip (OSM direct is better) |
| Telangana / data.gov.in | No machine-readable POI dataset found; tourism lists, HMDA lake registry | GODL where published | Free | Manual validation only |

**ODbL rule:** take *whole categories* from OSM (parks, lakes, heritage) and never merge or dedupe OSM rows with Overture/FSQ rows. Otherwise share-alike can spread to the rest of the catalog. Show "© OpenStreetMap contributors".

## 2. Events

| Source | Status |
|---|---|
| **AllEvents API** | Has city / geo / category search. 100 free trial credits, then paid. **Best Hyderabad option**; check storage terms. |
| Eventbrite | Location search was removed in 2020. Only organiser/venue lookups by ID. |
| Meetup | API needs Meetup Pro ($55+/mo). Public iCal feeds for chosen groups work. |
| Luma, Townscript | Only for calendars or organisers you own or partner with. |
| Commercial ticketing apps | No public API. **Out.** |
| Organizer submissions | Via the admin page, with permission and a `validUntil` date. |

## 3. Travel time

| Option | Notes | Cost | Role |
|---|---|---|---|
| **Valhalla (self-hosted)** on an OSM extract | Matrix API with `auto`, `motor_scooter` (two-wheeler) and `pedestrian` profiles; results storable (ODbL) | Free (laptop, or a $5–12/mo VPS) | **Precompute locality × venue matrix** |
| OSRM (self-hosted) | Same idea; no two-wheeler profile | Free | Alternative |
| OpenRouteService hosted | 500 matrix req/day free; storable | Free | Fallback |
| **OpenTripPlanner** + HMRL metro GTFS + TGSRTC bus GTFS | Both feeds are public (Open Data Telangana; Mobility Database mdb-3361). Credit TGSRTC/HMRL. | Free | Precomputed metro/bus times |
| Google Route Matrix | Traffic-aware; India pricing has 35K free Pro elements/mo | **Results cannot be stored** | Optional live check for the top ~10 results only |
| Ola Maps (Krutrim) | India-focused; 100K free pairs/mo (from Sep 2026) | Terms unread (PDF) *(unverified)* | Possible live alternative |
| Mapbox, Mappls, HERE, TomTom, GraphHopper | restrictive terms, too expensive, no caching, or non-commercial only | — | Skip |

Plan: Valhalla matrix for ~40 localities × N venues per mode, with our own peak-hour multipliers (for example ×1.6 car, ×1.3 two-wheeler, since OSM speeds ignore Hyderabad traffic). Refresh monthly, and compute new venues the same day. **API cost: $0.**

## 4. Hosting & storage (cold starts)

| Platform | Sleeps? | Wake time |
|---|---|---|
| Railway **Free** | Yes, after 5–10 min idle (opt-in on paid plans) | First request may return 502 |
| Render Free | Yes, after 15 min | **About 1 minute** |
| Fly.io (default) | Auto-stop | About 2 s (stopped), hundreds of ms (suspended) |
| Vercel Functions | No sleep; Fluid compute pre-warms production | Small |
| Neon Free | Scale-to-zero after 5 min (can't disable on Free) | A few hundred ms |
| Supabase Free | Pauses only after **7 days** of no activity | Manual restore (a daily cron prevents it) |

Turso, Cloudflare D1, Firestore and Mongo were rejected: no `SELECT … FOR UPDATE`, or a full rewrite. CockroachDB's free tier is gone.

**Recommended stack ($0):**
- **Vercel Hobby**, region `bom1` (Mumbai).
- **Supabase Free Postgres**, Mumbai, through the transaction pooler (port 6543). Migrations use the direct URL (5432).
- Rate limits in a Postgres table (or Upstash Redis Mumbai).
- **Vercel Cron**, once a day, for cleanup. This also keeps Supabase from pausing.
- Keep `pg` + Drizzle as-is; set Pool `max` to about 5.

Caveat: Vercel Hobby is for **non-commercial** use. Move to Pro ($20/mo) or a $5 always-on Railway/Fly box once Rally earns money.
Fallback: Neon Singapore + Vercel `sin1` (a few hundred ms cold resume).

## 5. Key sources
Google Places policies: https://developers.google.com/maps/documentation/places/web-service/policies ·
Overture attribution: https://docs.overturemaps.org/attribution/ ·
FSQ OS Places: https://docs.foursquare.com/data-products/docs/access-fsq-os-places ·
OSMF collective DB guideline: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline ·
AllEvents: https://developer.allevents.in/ ·
Valhalla matrix: https://valhalla.github.io/valhalla/api/matrix/ ·
TGSRTC GTFS: https://mobilitydatabase.org/feeds/gtfs/mdb-3361 ·
Google India pricing: https://developers.google.com/maps/billing-and-pricing/pricing-india ·
Railway sleeping: https://docs.railway.com/reference/app-sleeping ·
Render free: https://render.com/docs/free ·
Neon scale-to-zero: https://neon.com/docs/introduction/scale-to-zero ·
Supabase pricing: https://supabase.com/pricing ·
Vercel Hobby: https://vercel.com/docs/plans/hobby
