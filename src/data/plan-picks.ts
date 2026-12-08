import { getPlanByShareToken } from "@/data/store";
import { getTravelAdjustedCatalog } from "@/data/travel";
import { generateRecommendations } from "@/domain/ranking";
import type { RankedRecommendation } from "@/domain/types";

export interface PlanPicks {
  outingStart: Date;
  participantCount: number;
  top: RankedRecommendation | null;
  rest: RankedRecommendation[];
}

/** The plan's current mix (top pick + the rest), for share pictures and link previews. Null if the plan is gone. */
export async function getPlanPicks(shareToken: string): Promise<PlanPicks | null> {
  const record = await getPlanByShareToken(shareToken);
  if (!record) return null;
  const catalog = await getTravelAdjustedCatalog(record.plan.constraints);
  const result = generateRecommendations(catalog, record.plan.constraints, record.participants);
  return {
    outingStart: record.plan.constraints.outingStart,
    participantCount: record.participants.length,
    top: result.featured,
    rest: result.alternates,
  };
}

/** Caption for a place photo: the venue name for venue photos, author · licence for free-licence ones. */
export function photoCaption(a: RankedRecommendation["activity"]): string | null {
  if (!a.imageUrl || !a.imageCredit) return null;
  return a.imageSourceUrl ? `Photo: ${a.imageCredit} · ${a.imageLicense ?? ""}` : a.imageCredit;
}
