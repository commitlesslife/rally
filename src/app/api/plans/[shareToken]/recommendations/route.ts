import { NextResponse } from "next/server";
import { getPlanByShareToken } from "@/data/store";
import { getTravelAdjustedCatalog } from "@/data/travel";
import { generateRecommendations } from "@/domain/ranking";
import { handleRouteError } from "@/lib/api-errors";

export async function POST(
  _request: Request,
  context: { params: Promise<{ shareToken: string }> },
) {
  try {
    const { shareToken } = await context.params;
    const record = await getPlanByShareToken(shareToken);
    if (!record) {
      return NextResponse.json(
        { error: "This plan was not found or has expired." },
        { status: 404 },
      );
    }

    const catalog = await getTravelAdjustedCatalog(record.plan.constraints);
    const result = generateRecommendations(
      catalog,
      record.plan.constraints,
      record.participants,
    );

    // Tally reactions for current plan
    const reactionCounts: Record<string, { like: number; not_for_us: number }> = {};
    for (const fb of record.feedback) {
      const entry = reactionCounts[fb.activityId] ?? { like: 0, not_for_us: 0 };
      if (fb.value === "like") entry.like += 1;
      if (fb.value === "not_for_us") entry.not_for_us += 1;
      reactionCounts[fb.activityId] = entry;
    }

    return NextResponse.json({
      ...result,
      reactionCounts,
      constraints: {
        ...record.plan.constraints,
        outingStart: record.plan.constraints.outingStart.toISOString(),
      },
      participantCount: record.participants.length,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
