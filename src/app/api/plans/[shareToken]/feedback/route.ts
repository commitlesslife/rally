import { NextResponse } from "next/server";
import { listCatalogActivities, recordPlanFeedback } from "@/data/store";
import { handleRouteError } from "@/lib/api-errors";
import { resolvePlanParticipant } from "@/lib/participant-auth";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { feedbackSchema } from "@/lib/validation";

/** Record (or change) the calling participant's vote on one activity. */
export async function POST(
  request: Request,
  context: { params: Promise<{ shareToken: string }> },
) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const { shareToken } = await context.params;
    const resolved = await resolvePlanParticipant(request, shareToken);
    if (resolved instanceof Response) return resolved;
    const { record, participant } = resolved;

    const rl = await checkRateLimit(`feedback:${participant.id}`, 60);
    if (!rl.allowed) return tooManyRequests("Too many votes. Slow down a little.", rl);

    const catalog = await listCatalogActivities(record.plan.constraints.cityId);
    if (!catalog.some((a) => a.id === parsed.data.activityId)) {
      return NextResponse.json(
        { error: "Unknown activityId for this plan's catalog." },
        { status: 400 },
      );
    }

    const saved = await recordPlanFeedback(record.plan.id, {
      participantId: participant.id,
      activityId: parsed.data.activityId,
      value: parsed.data.value,
      reasonCode: parsed.data.reasonCode ?? null,
    });

    return NextResponse.json({ ok: true, id: saved.id }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
