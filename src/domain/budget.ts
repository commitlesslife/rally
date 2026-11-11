import type { CatalogActivity, CostBreakdown, PlanConstraints } from "./types";

export function formatRupeesFromPaise(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

/**
 * Computes transparent per-person and group-total cost in integer paise.
 * Never treats missing/null price as zero, and never includes transport in MVP.
 */
export function computeCostBreakdown(
  activity: CatalogActivity,
  plan: PlanConstraints,
): CostBreakdown {
  const groupSize = Math.max(1, plan.groupSize);

  if (
    activity.priceUnit === "free" ||
    (activity.priceMinPaise === 0 && activity.priceMaxPaise === 0)
  ) {
    return {
      status: "known_free",
      perPersonMinPaise: 0,
      perPersonMaxPaise: 0,
      groupTotalMinPaise: 0,
      groupTotalMaxPaise: 0,
      transportIncludedInPrice: false,
      displayLabel: "Free entry · transport separate",
      uncertaintyNote: activity.mandatoryFeeNote,
    };
  }

  if (activity.priceMinPaise === null || activity.priceUnit === null) {
    return {
      status: "unknown",
      perPersonMinPaise: null,
      perPersonMaxPaise: null,
      groupTotalMinPaise: null,
      groupTotalMaxPaise: null,
      transportIncludedInPrice: false,
      displayLabel: "Price needs confirmation",
      uncertaintyNote:
        activity.mandatoryFeeNote ?? "Price not confirmed in source; check official link.",
    };
  }

  // Incomplete range: minimum is known, upper bound is missing
  if (activity.priceMaxPaise === null) {
    const minPerPerson =
      activity.priceUnit === "per_person"
        ? activity.priceMinPaise
        : Math.ceil(activity.priceMinPaise / groupSize);
    const minGroup =
      activity.priceUnit === "per_person"
        ? activity.priceMinPaise * groupSize
        : activity.priceMinPaise;

    return {
      status: "unknown",
      perPersonMinPaise: minPerPerson,
      perPersonMaxPaise: null,
      groupTotalMinPaise: minGroup,
      groupTotalMaxPaise: null,
      transportIncludedInPrice: false,
      isRangeIncomplete: true,
      displayLabel: `From ${formatRupeesFromPaise(minPerPerson)}/person · upper price unconfirmed`,
      uncertaintyNote:
        activity.mandatoryFeeNote ?? "Upper price bound is not confirmed in source.",
    };
  }

  const minRaw = activity.priceMinPaise;
  const maxRaw = activity.priceMaxPaise;

  const perPersonMin =
    activity.priceUnit === "per_person" ? minRaw : Math.ceil(minRaw / groupSize);
  const perPersonMax =
    activity.priceUnit === "per_person" ? maxRaw : Math.ceil(maxRaw / groupSize);
  const groupMin =
    activity.priceUnit === "per_person" ? minRaw * groupSize : minRaw;
  const groupMax =
    activity.priceUnit === "per_person" ? maxRaw * groupSize : maxRaw;

  const rangeText =
    perPersonMin === perPersonMax
      ? `${formatRupeesFromPaise(perPersonMin)}/person`
      : `${formatRupeesFromPaise(perPersonMin)}–${formatRupeesFromPaise(perPersonMax)}/person`;

  const travelClause = plan.transportIncluded
    ? "activity only · transport separate"
    : "transport separate";

  return {
    status: "known_paid",
    perPersonMinPaise: perPersonMin,
    perPersonMaxPaise: perPersonMax,
    groupTotalMinPaise: groupMin,
    groupTotalMaxPaise: groupMax,
    transportIncludedInPrice: false,
    displayLabel: `${rangeText} · ${travelClause}`,
    uncertaintyNote: activity.mandatoryFeeNote,
  };
}

/**
 * Checks whether a candidate fits the plan's hard budget cap.
 * Always treats the known upper bound (perPersonMaxPaise) as the hard cap check.
 */
export function checkBudgetEligibility(
  cost: CostBreakdown,
  plan: PlanConstraints,
): { eligible: boolean; reason?: "budget" | "unconfirmed_price" } {
  if (cost.status === "unknown") {
    return { eligible: false, reason: "unconfirmed_price" };
  }

  if (cost.status === "known_free") {
    return { eligible: true };
  }

  const capPerPerson =
    plan.budgetMode === "per_person" || plan.groupSize === 1
      ? plan.budgetAmountPaise
      : Math.floor(plan.budgetAmountPaise / Math.max(1, plan.groupSize));

  const upperBoundPerPerson = cost.perPersonMaxPaise ?? cost.perPersonMinPaise ?? 0;
  if (upperBoundPerPerson > capPerPerson) {
    return { eligible: false, reason: "budget" };
  }

  return { eligible: true };
}
