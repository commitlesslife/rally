import type { OpeningHours } from "./hours";

export type OutingScope = "local" | "day_trip";
export type TravelMode = "cab_auto" | "metro_bus" | "two_wheeler" | "walking" | "any";
export type BudgetMode = "per_person" | "group_total";
export type DataStatus =
  | "verified_current"
  | "source_listed"
  | "needs_confirmation"
  | "expired";

export interface PlanConstraints {
  cityId: string;
  /** Known starting locality (enables real travel-time estimates). */
  originLocalityId?: string | null;
  outingScope: OutingScope;
  originLabel: string;
  outingStart: Date;
  durationMinutes: number;
  groupSize: number;
  travelMode: TravelMode;
  maxTravelMinutes: number;
  budgetMode: BudgetMode;
  budgetAmountPaise: number;
  budgetCurrency: "INR";
  transportIncluded: boolean;
  brokeMode: boolean;
  /** Rain plan: skip outdoor-only places and favour indoor ones. */
  rainPlan?: boolean;
  includeUnconfirmedPrices: boolean;
}

export interface ParticipantPreference {
  id: string;
  displayLabel: string;
  isHost: boolean;
  mood: string | null;
  interestTagIds: string[];
  mustHaveTagIds: string[];
  avoidTagIds: string[];
}

export interface CatalogActivity {
  id: string;
  kind: "place" | "event" | "recurring_activity" | "destination_activity";
  title: string;
  shortSummary: string;
  categoryId: string;
  tagIds: string[];
  moodTags: string[];
  avoidConflicts: string[];
  cityId: string;
  localityId: string | null;
  localityName: string | null;
  destinationId: string | null;
  destinationName: string | null;
  startAt: Date | null;
  endAt: Date | null;
  recurringScheduleText: string | null;
  durationMinutes: number | null;
  approxTravelMinutes: number | null;
  travelEstimateSource: string | null;
  /** Venue coordinates (or the locality centroid when the exact spot is unknown). */
  lat: number | null;
  lng: number | null;
  groupMin: number | null;
  groupMax: number | null;
  priceMinPaise: number | null;
  priceMaxPaise: number | null;
  priceUnit: "per_person" | "group_total" | "free" | null;
  currency: "INR";
  mandatoryFeeNote: string | null;
  ageMin: number | null;
  ageNote: string | null;
  accessibilityTags: string[];
  indoorOutdoor: "indoor" | "outdoor" | "mixed" | null;
  bookingRequired: boolean | null;
  officialUrl: string;
  /**
   * Shared key for outlets of one brand (e.g. "starbucks", "karachi_bakery").
   * Only the nearest eligible outlet of a brand is recommended to a group.
   */
  brandKey?: string | null;
  /** Self-hosted photo path (/photos/...) plus the credit every photo must show. */
  imageUrl?: string | null;
  imageCredit?: string | null;
  imageLicense?: string | null;
  imageSourceUrl?: string | null;
  /** More photos of the place (same credit), for the details popup. */
  imageGallery?: string[] | null;
  /** Structured opening hours (IST); null when not confirmed. */
  openingHours?: OpeningHours | null;
  sourceId: string;
  sourceName: string;
  sourceAttribution: string;
  permissionStatus: "demo_only" | "permitted" | "revoked";
  checkedAt: Date;
  validUntil: Date | null;
  dataStatus: DataStatus;
}

export interface CostBreakdown {
  status: "known_free" | "known_paid" | "unknown";
  perPersonMinPaise: number | null;
  perPersonMaxPaise: number | null;
  groupTotalMinPaise: number | null;
  groupTotalMaxPaise: number | null;
  transportIncludedInPrice: boolean;
  isRangeIncomplete?: boolean;
  displayLabel: string;
  uncertaintyNote: string | null;
}

export type ParticipantFitBand = "Strong fit" | "Some fit" | "Needs a trade-off";

export interface ParticipantFitSummary {
  participantId: string;
  displayLabel: string;
  score: number; // 0..1 normalized heuristic score (internal)
  band: ParticipantFitBand;
  matchedTagIds: string[];
}

export interface RankedRecommendation {
  activity: CatalogActivity;
  cost: CostBreakdown;
  groupScore: number;
  scoreComponents: {
    weakestFit: number;
    meanFit: number;
    practicalFit: number;
    rankingVersion: string;
  };
  participantFits: ParticipantFitSummary[];
  fitPills: string[];
  whyItFits: string;
  tradeOff: string;
  unknowns: string[];
}

export interface ConstraintBlocker {
  code:
    | "budget"
    | "travel_time"
    | "duration"
    | "group_size"
    | "avoid_tag"
    | "must_have"
    | "event_window"
    | "unconfirmed_price"
    | "scope"
    | "closed"
    | "weather";
  label: string;
  eliminatedCount: number;
  relaxActionLabel: string;
}

export interface RecommendationResult {
  featured: RankedRecommendation | null;
  alternates: RankedRecommendation[];
  needsConfirmation: RankedRecommendation[];
  blockers: ConstraintBlocker[];
  coverageNote: string;
  rankingVersion: string;
}
