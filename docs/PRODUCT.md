# Rally — Product Requirements Document (PRD)

## 1. Product summary

A mobile-first group planner that turns a set of people's interests, budget, time, location, and group size into a small set of feasible outing plans. It supports nearby activities and selected trips from Hyderabad. Each result explains its fit, shows data freshness and source, and links to the official venue/organizer/provider.

Working feature label: **Broke Mode** for low-budget planning.

## 2. Problem

Groups often spend time negotiating an outing without checking whether an option fits everyone's interests, budget, schedule, travel limit, and group size. Existing listings can be fragmented, and popularity alone does not make a fair group choice. Current event data can also be stale or incomplete.

## 3. Goals

- Help a group reach a feasible choice quickly.
- Let each participant influence recommendations without creating an account.
- Respect hard constraints before taste ranking.
- Avoid one person dominating the group result.
- Make source, freshness, uncertainty, and cost breakdown visible.
- Support Hyderabad now and additional city hubs later without city-specific database redesign.
- Deliver useful results from open data, without depending on a paid recommendation or ticketing API.

## 4. Non-goals for MVP

- India-wide event aggregation.
- Booking tickets, collecting money, or handling refunds.
- Scraping ticketing sites, map apps, or event websites.
- A social network, public profile, follower graph, or public meetup feed.
- Exact live-location tracking.
- AI-generated events, prices, schedules, menu details, or route claims.
- Full transit itinerary planning or guaranteed intercity fares.

## 5. Target users

- A host organizing an outing for friends or family.
- Guests with different interests and spending limits.
- A person planning alone who wants a tailored local option.
- Later: event organizers who submit and maintain their own listings.

## 6. Primary journeys

### Group outing
1. Host chooses local outing or destination trip, date/time, origin area, group size, and budget mode.
2. Host shares an expiring invite link.
3. Each guest selects a few interests and optional must-haves/avoidances.
4. Planner removes infeasible options, ranks the remaining choices fairly, and explains trade-offs.
5. Group likes, rejects, or rerolls; it opens the official source to confirm/book.

### Solo outing
Same flow without invitees; per-person and group budget are equivalent.

### Low-cost outing
User activates Broke Mode or sets a budget cap. Results prioritize verified free/low-cost activities; unknown costs are visibly separated and never treated as free.

## 7. MVP feature requirements

- Responsive web app usable on a phone.
- Create/join temporary group plan.
- Group size from 1 to a configurable MVP limit.
- User-selected locality or landmark; no stored home location.
- Date, time window, total duration, travel mode and maximum travel time.
- Interest tags, must-haves, avoidances, and category preferences.
- Per-person or group-total budget with transport-included setting.
- Local activities, places, and a small set of destination plans.
- Hard-constraint filtering and explainable, fairness-aware ranking.
- Result cards with cost breakdown, time/distance where verified, source, last-checked time, and uncertainty labels.
- Outbound links to official venue/organizer pages.
- Feedback: fits / not for us / data wrong, with optional reason.
- Expiry and deletion of group inputs.

## 8. Success measures for pilot

- Median time from host start to a group shortlist: under 3 minutes.
- A group reaches a choice or saves a plan in at least half of completed pilot sessions.
- Participants report that the shortlist represents the group, not just the host.
- Track click-through and post-outing confirmation as separate signals; a click is not proof that an outing occurred.
- Track stale/incorrect listing reports and percentage of results with known source and freshness.

Do not optimize for raw recommendation clicks at the cost of data accuracy or fairness.

## 9. Product principles

- Feasibility first, preference second.
- Group fairness over popularity-only ranking.
- Honest uncertainty over fabricated precision.
- Each result should be actionable.
- Minimize personal data and retain it only as long as a plan needs it.
- Data-source permissions are product requirements, not post-launch cleanup.

## 10. Rollout

- Internal prototype: synthetic fixtures plus small, permissioned seed data.
- Hyderabad pilot: invited groups only; static places, organizer-submitted events, and curated destination records.
- Expand event/provider coverage only after written permission and a data-freshness process.
- Expand cities after coverage and user demand are demonstrated.
