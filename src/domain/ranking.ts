import { INTEREST_TAGS } from "@/content/taxonomy";
import { filterEligibleActivities, type EligibleCandidate } from "./eligibility";
import type {
  CatalogActivity,
  ParticipantFitBand,
  ParticipantFitSummary,
  ParticipantPreference,
  PlanConstraints,
  RankedRecommendation,
  RecommendationResult,
} from "./types";

/**
 * Initial heuristic weights.
 * Labeled as initial heuristics, not empirically validated probabilities.
 */
export const RANKING_HEURISTIC_WEIGHTS = {
  version: "mvp-maximin-v1",
  weakestParticipant: 0.55,
  meanParticipant: 0.30,
  practicalFit: 0.15,
} as const;

const TAG_LABEL_MAP = new Map<string, string>(
  INTEREST_TAGS.map((t) => [t.id, t.label.en]),
);

function scoreParticipant(
  participant: ParticipantPreference,
  activity: CatalogActivity,
): ParticipantFitSummary {
  const interests = participant.interestTagIds;
  const matchedTags = interests.filter((t) => activity.tagIds.includes(t));

  let interestScore = 0.5; // Neutral baseline when participant hasn't picked tags yet
  if (interests.length > 0) {
    interestScore = matchedTags.length / Math.min(interests.length, 3);
    interestScore = Math.min(1, interestScore);
  }

  let moodScore = 0.5;
  if (participant.mood && activity.moodTags.length > 0) {
    moodScore = activity.moodTags.includes(participant.mood) ? 1.0 : 0.35;
  }

  let mustHaveBonus = 0;
  if (participant.mustHaveTagIds.length > 0) {
    const matchedMust = participant.mustHaveTagIds.filter((t) =>
      activity.tagIds.includes(t),
    );
    mustHaveBonus = matchedMust.length === participant.mustHaveTagIds.length ? 0.15 : -0.2;
  }

  const rawScore = Math.max(
    0,
    Math.min(1, 0.72 * interestScore + 0.28 * moodScore + mustHaveBonus),
  );

  let band: ParticipantFitBand = "Needs a trade-off";
  if (rawScore >= 0.65) {
    band = "Strong fit";
  } else if (rawScore >= 0.4) {
    band = "Some fit";
  }

  return {
    participantId: participant.id,
    displayLabel: participant.displayLabel,
    score: Number(rawScore.toFixed(3)),
    band,
    matchedTagIds: matchedTags,
  };
}

function scorePracticalFit(
  candidate: EligibleCandidate,
  plan: PlanConstraints,
): number {
  const { activity, cost } = candidate;
  let score = 0.5;

  // Broke Mode favors verified free and lower-cost options
  if (plan.brokeMode) {
    if (cost.status === "known_free") {
      score += 0.35;
    } else if (
      cost.status === "known_paid" &&
      cost.perPersonMinPaise !== null &&
      plan.budgetAmountPaise > 0
    ) {
      const cap =
        plan.budgetMode === "per_person" || plan.groupSize === 1
          ? plan.budgetAmountPaise
          : Math.floor(plan.budgetAmountPaise / Math.max(1, plan.groupSize));
      const ratio = 1 - Math.min(1, cost.perPersonMinPaise / Math.max(1, cap));
      score += 0.25 * ratio;
    }
  } else if (cost.status === "known_free" || cost.status === "known_paid") {
    score += 0.15;
  }

  // Travel comfort
  if (activity.approxTravelMinutes !== null && plan.maxTravelMinutes > 0) {
    const travelComfort =
      1 - Math.min(1, activity.approxTravelMinutes / plan.maxTravelMinutes);
    score += 0.15 * travelComfort;
  }

  // Rain plan: a roof over everyone's head is a plus
  if (plan.rainPlan && activity.indoorOutdoor === "indoor") {
    score += 0.1;
  }

  // Data freshness bonus
  if (activity.dataStatus === "verified_current") {
    score += 0.08;
  }

  return Math.max(0, Math.min(1, Number(score.toFixed(3))));
}

function buildExplanations(
  candidate: EligibleCandidate,
  participantFits: ParticipantFitSummary[],
  plan: PlanConstraints,
): Pick<RankedRecommendation, "fitPills" | "whyItFits" | "tradeOff" | "unknowns"> {
  const { activity, cost } = candidate;
  const fitPills: string[] = [];

  if (cost.status === "known_free") {
    fitPills.push("Free entry");
  } else if (cost.status === "known_paid") {
    fitPills.push("Fits everyone's budget");
  } else {
    fitPills.push("Price needs confirmation");
  }

  const uniqueMatchedTags = new Set<string>();
  for (const pf of participantFits) {
    for (const tag of pf.matchedTagIds) {
      uniqueMatchedTags.add(tag);
    }
  }

  if (uniqueMatchedTags.size > 0) {
    fitPills.push(
      `${uniqueMatchedTags.size} shared interest${uniqueMatchedTags.size > 1 ? "s" : ""}`,
    );
  }

  if (activity.durationMinutes !== null && activity.durationMinutes <= plan.durationMinutes) {
    fitPills.push("Good for your available time");
  }
  if (activity.openingHours?.length) {
    fitPills.push("Open at your time");
  }
  if (plan.rainPlan && activity.indoorOutdoor === "indoor") {
    fitPills.push("Indoors");
  }

  const matchedLabels = Array.from(uniqueMatchedTags)
    .slice(0, 3)
    .map((id) => TAG_LABEL_MAP.get(id) ?? id);

  // Count the people who actually matched at least one of the listed interests
  // (not just "Strong fit" bands, which made "across 1" read wrong when all matched).
  const total = participantFits.length;
  const matchedCount = participantFits.filter((p) => p.matchedTagIds.length > 0).length;
  const forWhom =
    total <= 1
      ? "you"
      : matchedCount === total
        ? total === 2
          ? "both of you"
          : `all ${total} of you`
        : `${matchedCount} of ${total} in your group`;
  const whyItFits =
    matchedLabels.length > 0
      ? `Matches ${matchedLabels.join(", ")} for ${forWhom}.`
      : `Balanced ${activity.kind.replace("_", " ")} option within your time and ${plan.brokeMode ? "Broke Mode " : ""}budget limits.`;

  // Honest trade-off
  const weakest = participantFits.reduce(
    (min, cur) => (cur.score < min.score ? cur : min),
    participantFits[0]!,
  );
  let tradeOff = "No major constraint trade-offs noted in source data.";
  if (cost.status === "unknown") {
    tradeOff = "Entry or session price is not confirmed in the source.";
  } else if (
    activity.approxTravelMinutes !== null &&
    activity.approxTravelMinutes >= plan.maxTravelMinutes * 0.75
  ) {
    tradeOff = `Slightly longer travel (${activity.approxTravelMinutes} min estimate) from ${plan.originLabel}.`;
  } else if (weakest && weakest.band === "Needs a trade-off") {
    tradeOff = `Fewer direct tag matches for ${weakest.displayLabel}.`;
  } else if (activity.bookingRequired) {
    tradeOff = "Advance booking is recommended before heading out.";
  }

  const unknowns: string[] = [];
  if (activity.permissionStatus === "demo_only") {
    unknowns.push("Demo example — verify details on official site");
  }
  if (cost.status === "unknown") {
    unknowns.push(
      cost.isRangeIncomplete ? "Upper price bound not confirmed" : "Price not confirmed",
    );
  }
  if (activity.approxTravelMinutes === null) unknowns.push("Travel time not confirmed");
  if (activity.ageNote === null && activity.ageMin === null) {
    unknowns.push("Age guidance not listed — check source");
  }
  if (
    activity.kind === "event" ||
    activity.dataStatus === "needs_confirmation" ||
    (activity.recurringScheduleText && !activity.startAt && !activity.endAt && !activity.openingHours?.length)
  ) {
    unknowns.push("Schedule/hours need confirmation on official page");
  }
  const hasMustHaves = participantFits.some((pf) =>
    // Check if any participant has must-haves when activity lacks tag coverage
    pf.matchedTagIds.length === 0 && activity.tagIds.length === 0,
  );
  if (hasMustHaves) {
    unknowns.push("Must-have cannot be verified (incomplete activity tags)");
  }

  return { fitPills, whyItFits, tradeOff, unknowns };
}

function rankCandidateList(
  candidates: EligibleCandidate[],
  plan: PlanConstraints,
  participants: ParticipantPreference[],
): RankedRecommendation[] {
  const activeParticipants =
    participants.length > 0
      ? participants
      : [
          {
            id: "solo",
            displayLabel: "You",
            isHost: true,
            mood: null,
            interestTagIds: [],
            mustHaveTagIds: [],
            avoidTagIds: [],
          },
        ];

  const scored: RankedRecommendation[] = candidates.map((candidate) => {
    const participantFits = activeParticipants.map((p) =>
      scoreParticipant(p, candidate.activity),
    );
    const weakestFit = Math.min(...participantFits.map((p) => p.score));
    const meanFit =
      participantFits.reduce((sum, p) => sum + p.score, 0) /
      participantFits.length;
    const practicalFit = scorePracticalFit(candidate, plan);

    const groupScore = Number(
      (
        RANKING_HEURISTIC_WEIGHTS.weakestParticipant * weakestFit +
        RANKING_HEURISTIC_WEIGHTS.meanParticipant * meanFit +
        RANKING_HEURISTIC_WEIGHTS.practicalFit * practicalFit
      ).toFixed(4),
    );

    const explanation = buildExplanations(candidate, participantFits, plan);

    return {
      activity: candidate.activity,
      cost: candidate.cost,
      groupScore,
      scoreComponents: {
        weakestFit: Number(weakestFit.toFixed(3)),
        meanFit: Number(meanFit.toFixed(3)),
        practicalFit: Number(practicalFit.toFixed(3)),
        rankingVersion: RANKING_HEURISTIC_WEIGHTS.version,
      },
      participantFits,
      ...explanation,
    };
  });

  return scored.sort((a, b) => b.groupScore - a.groupScore);
}

/**
 * Diversifies top results so the shortlist doesn't stack 5 items from the same category.
 */
function diversifyTopResults(
  sorted: RankedRecommendation[],
  maxCount: number = 6,
): RankedRecommendation[] {
  if (sorted.length <= 2) return sorted.slice(0, maxCount);

  const selected: RankedRecommendation[] = [];
  const usedIds = new Set<string>();
  const seenCategories = new Set<string>();

  // First pass: pick highest-scoring distinct categories
  for (const item of sorted) {
    if (selected.length >= maxCount) break;
    if (!seenCategories.has(item.activity.categoryId)) {
      selected.push(item);
      usedIds.add(item.activity.id);
      seenCategories.add(item.activity.categoryId);
    }
  }

  // Second pass: fill remaining slots in score order
  for (const item of sorted) {
    if (selected.length >= maxCount) break;
    if (!usedIds.has(item.activity.id)) {
      selected.push(item);
      usedIds.add(item.activity.id);
    }
  }

  return selected;
}

/**
 * Keep only the nearest outlet of each brand (by travel time from the plan's
 * starting area). Runs after the eligibility filter, so an outlet that breaks
 * someone's limits never hides a farther one that works. Unknown travel time
 * counts as farthest; ties keep the first. Activities without a brandKey pass.
 */
export function nearestOutletPerBrand<T extends { activity: CatalogActivity }>(
  candidates: T[],
  alreadyShownBrands: ReadonlySet<string> = new Set(),
): T[] {
  const best = new Map<string, T>();
  const minutes = (c: T) => c.activity.approxTravelMinutes ?? Number.POSITIVE_INFINITY;
  for (const c of candidates) {
    const key = c.activity.brandKey;
    if (!key || alreadyShownBrands.has(key)) continue;
    const current = best.get(key);
    if (!current || minutes(c) < minutes(current)) best.set(key, c);
  }
  return candidates.filter((c) => {
    const key = c.activity.brandKey;
    if (!key) return true;
    return !alreadyShownBrands.has(key) && best.get(key) === c;
  });
}

export function generateRecommendations(
  activities: CatalogActivity[],
  plan: PlanConstraints,
  participants: ParticipantPreference[],
  now: Date = new Date(),
): RecommendationResult {
  const filtered = filterEligibleActivities(activities, plan, participants, now);
  const { blockers } = filtered;
  const eligible = nearestOutletPerBrand(filtered.eligible);
  const shownBrands = new Set(
    eligible.map((c) => c.activity.brandKey).filter((k): k is string => Boolean(k)),
  );
  // A brand already recommended doesn't reappear under "needs confirmation".
  const needsConfirmation = nearestOutletPerBrand(filtered.needsConfirmation, shownBrands);

  const rankedEligible = diversifyTopResults(
    rankCandidateList(eligible, plan, participants),
    6,
  );

  const rankedNeedsConfirmation = rankCandidateList(
    needsConfirmation,
    plan,
    participants,
  ).slice(0, 4);

  const featured = rankedEligible[0] ?? null;
  const alternates = rankedEligible.slice(1);

  const hasLiveEvents = rankedEligible.some((r) => r.activity.kind === "event");
  const coverageNote = hasLiveEvents
    ? "Results combine checked local places, recurring activities, and listed events."
    : "Live event listings are limited here; these options are from checked place and demo organizer sources.";

  return {
    featured,
    alternates,
    needsConfirmation: rankedNeedsConfirmation,
    blockers,
    coverageNote,
    rankingVersion: RANKING_HEURISTIC_WEIGHTS.version,
  };
}
