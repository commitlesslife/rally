/**
 * Server-only provider adapter interfaces.
 *
 * MVP policy:
 * - No scraping of ticketing sites, map apps, or Google Places.
 * - All external provider adapters remain disabled until written permission,
 *   retention policy, attribution, and spending limits are recorded.
 */

export interface ProviderStatus {
  id: string;
  name: string;
  enabled: boolean;
  reason: string;
}

export interface ExternalActivityCandidate {
  sourceId: string;
  sourceRecordId: string;
  title: string;
  officialUrl: string;
  checkedAt: string;
}

export interface ActivityProviderAdapter {
  readonly id: string;
  readonly name: string;
  readonly enabled: boolean;
  getStatus(): ProviderStatus;
  fetchCandidates(_params: {
    cityId: string;
    outingStartIso: string;
  }): Promise<ExternalActivityCandidate[]>;
}

export const MVP_PROVIDER_REGISTRY: ProviderStatus[] = [
  {
    id: "local_catalog",
    name: "Rally Curated & Demo Catalog",
    enabled: true,
    reason: "Active local provenance-tracked catalog.",
  },
  {
    id: "events_partner",
    name: "Events partner",
    enabled: false,
    reason: "Disabled in MVP: written client access and data reuse rights not confirmed.",
  },
  {
    id: "google_routes",
    name: "Google Routes",
    enabled: false,
    reason: "Disabled in MVP: requires billing cap and API key restrictions.",
  },
];
