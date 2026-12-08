import { computeCostBreakdown, checkBudgetEligibility } from "./budget";
import { isOpenForOuting } from "./hours";
import type {
  CatalogActivity,
  ConstraintBlocker,
  CostBreakdown,
  ParticipantPreference,
  PlanConstraints,
} from "./types";

export interface EligibleCandidate {
  activity: CatalogActivity;
  cost: CostBreakdown;
  priceNeedsConfirmation: boolean;
}

export interface EligibilityOutput {
  eligible: EligibleCandidate[];
  needsConfirmation: EligibleCandidate[];
  blockers: ConstraintBlocker[];
}

export function filterEligibleActivities(
  activities: CatalogActivity[],
  plan: PlanConstraints,
  participants: ParticipantPreference[],
  now: Date = new Date(),
): EligibilityOutput {
  const eligible: EligibleCandidate[] = [];
  const needsConfirmation: EligibleCandidate[] = [];

  const counts = {
    scope: 0,
    group_size: 0,
    duration: 0,
    travel_time: 0,
    avoid_tag: 0,
    must_have: 0,
    event_window: 0,
    budget: 0,
    unconfirmed_price: 0,
    closed: 0,
    weather: 0,
  };

  const allAvoidTags = new Set<string>();
  const allMustHaveTags = new Set<string>();
  for (const p of participants) {
    for (const tag of p.avoidTagIds) {
      allAvoidTags.add(tag);
    }
    for (const tag of p.mustHaveTagIds) {
      allMustHaveTags.add(tag);
    }
  }

  const outingStartMs = plan.outingStart.getTime();
  const outingEndMs = outingStartMs + plan.durationMinutes * 60_000;

  for (const activity of activities) {
    // 1. Permission & freshness gate (FR-12)
    if (activity.permissionStatus === "revoked") continue;
    if (activity.dataStatus === "expired") continue;
    if (activity.validUntil && activity.validUntil.getTime() < now.getTime()) continue;

    // 2. Event start/end overlap against requested outing window
    if (activity.startAt || activity.endAt) {
      const evStart = activity.startAt?.getTime() ?? null;
      const evEnd = activity.endAt?.getTime() ?? null;

      if (evEnd !== null && evEnd <= outingStartMs) {
        counts.event_window += 1;
        continue;
      }
      if (evStart !== null && evStart >= outingEndMs) {
        counts.event_window += 1;
        continue;
      }
    }

    // 3. City & scope gate
    if (activity.cityId !== plan.cityId) continue;
    const isDayTrip = activity.kind === "destination_activity";
    if (plan.outingScope === "local" && isDayTrip) {
      counts.scope += 1;
      continue;
    }
    if (plan.outingScope === "day_trip" && !isDayTrip) {
      counts.scope += 1;
      continue;
    }

    // 3b. Rain plan: outdoor-only places are out (mixed and indoor stay)
    if (plan.rainPlan && activity.indoorOutdoor === "outdoor") {
      counts.weather += 1;
      continue;
    }

    // 3c. Opening hours (when known): open for at least an hour of the outing
    if (isOpenForOuting(activity.openingHours, plan.outingStart, plan.durationMinutes, activity.durationMinutes) === false) {
      counts.closed += 1;
      continue;
    }

    // 4. Group size gate (when known)
    if (activity.groupMin !== null && plan.groupSize < activity.groupMin) {
      counts.group_size += 1;
      continue;
    }
    if (activity.groupMax !== null && plan.groupSize > activity.groupMax) {
      counts.group_size += 1;
      continue;
    }

    // 5. Duration gate (when known)
    if (
      activity.durationMinutes !== null &&
      activity.durationMinutes > plan.durationMinutes
    ) {
      counts.duration += 1;
      continue;
    }

    // 6. Travel time gate (when known)
    if (
      plan.outingScope === "local" &&
      activity.approxTravelMinutes !== null &&
      activity.approxTravelMinutes > plan.maxTravelMinutes
    ) {
      counts.travel_time += 1;
      continue;
    }

    // 7. Explicit avoidances gate
    const hasAvoidConflict = activity.avoidConflicts.some((c) => allAvoidTags.has(c));
    if (hasAvoidConflict) {
      counts.avoid_tag += 1;
      continue;
    }

    // 8. Must-have gate (when activity has tag coverage)
    if (allMustHaveTags.size > 0 && activity.tagIds.length > 0) {
      const missingMustHave = Array.from(allMustHaveTags).some(
        (tag) => !activity.tagIds.includes(tag),
      );
      if (missingMustHave) {
        counts.must_have += 1;
        continue;
      }
    }

    // 9. Budget gate
    const cost = computeCostBreakdown(activity, plan);
    const budgetCheck = checkBudgetEligibility(cost, plan);

    if (!budgetCheck.eligible) {
      if (budgetCheck.reason === "unconfirmed_price") {
        counts.unconfirmed_price += 1;
        if (!plan.brokeMode || plan.includeUnconfirmedPrices) {
          needsConfirmation.push({ activity, cost, priceNeedsConfirmation: true });
        }
      } else {
        counts.budget += 1;
      }
      continue;
    }

    eligible.push({ activity, cost, priceNeedsConfirmation: false });
  }

  const blockers: ConstraintBlocker[] = [];
  if (counts.budget > 0) {
    blockers.push({
      code: "budget",
      label: `${counts.budget} option${counts.budget > 1 ? "s" : ""} exceeded your budget cap`,
      eliminatedCount: counts.budget,
      relaxActionLabel: "Raise the budget",
    });
  }
  if (counts.unconfirmed_price > 0) {
    blockers.push({
      code: "unconfirmed_price",
      label: `${counts.unconfirmed_price} option${counts.unconfirmed_price > 1 ? "s have" : " has"} unconfirmed prices`,
      eliminatedCount: counts.unconfirmed_price,
      relaxActionLabel: "Include places with price to confirm",
    });
  }
  if (counts.event_window > 0) {
    blockers.push({
      code: "event_window",
      label: `${counts.event_window} event${counts.event_window > 1 ? "s fall" : " falls"} outside your outing window`,
      eliminatedCount: counts.event_window,
      relaxActionLabel: "Try another date or time",
    });
  }
  if (counts.closed > 0) {
    blockers.push({
      code: "closed",
      label: `${counts.closed} place${counts.closed > 1 ? "s are" : " is"} closed at that time`,
      eliminatedCount: counts.closed,
      relaxActionLabel: "Try another day or time",
    });
  }
  if (counts.weather > 0) {
    blockers.push({
      code: "weather",
      label: `${counts.weather} outdoor place${counts.weather > 1 ? "s" : ""} skipped for the rain plan`,
      eliminatedCount: counts.weather,
      relaxActionLabel: "Turn off the rain plan",
    });
  }
  if (counts.must_have > 0) {
    blockers.push({
      code: "must_have",
      label: `${counts.must_have} option${counts.must_have > 1 ? "s" : ""} didn't match every must-have tag`,
      eliminatedCount: counts.must_have,
      relaxActionLabel: "Edit group must-haves",
    });
  }
  if (counts.travel_time > 0) {
    blockers.push({
      code: "travel_time",
      label: `${counts.travel_time} option${counts.travel_time > 1 ? "s are" : " is"} farther than ${plan.maxTravelMinutes} min`,
      eliminatedCount: counts.travel_time,
      relaxActionLabel: "Widen travel time",
    });
  }
  if (counts.duration > 0) {
    blockers.push({
      code: "duration",
      label: `${counts.duration} option${counts.duration > 1 ? "s need" : " needs"} more than ${Math.round(plan.durationMinutes / 60)} hrs`,
      eliminatedCount: counts.duration,
      relaxActionLabel: "Allow more time",
    });
  }
  if (counts.group_size > 0) {
    blockers.push({
      code: "group_size",
      label: `${counts.group_size} option${counts.group_size > 1 ? "s don't" : " doesn't"} fit a group of ${plan.groupSize}`,
      eliminatedCount: counts.group_size,
      relaxActionLabel: "Adjust group size",
    });
  }

  return { eligible, needsConfirmation, blockers };
}
