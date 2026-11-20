import { NextResponse } from "next/server";
import {
  getPlanByShareToken,
  listCatalogActivities,
  recordPlanFeedback,
} from "@/data/store";
import { handleRouteError } from "@/lib/api-errors";
import { feedbackSchema } from "@/lib/validation";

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
    const record = await getPlanByShareToken(shareToken);
    if (!record) {
      return NextResponse.json(
        { error: "This plan was not found or has expired." },
        { status: 404 },
      );
    }

    const catalog = await listCatalogActivities(record.plan.constraints.cityId);
    const activityExists = catalog.some((a) => a.id === parsed.data.activityId);
    if (!activityExists) {
      return NextResponse.json(
        { error: "Unknown activityId for this plan's catalog." },
        { status: 400 },
      );
    }

    if (parsed.data.participantId) {
      const belongsToPlan = record.participants.some(
        (p) => p.id === parsed.data.participantId,
      );
      if (!belongsToPlan) {
        return NextResponse.json(
          { error: "Participant does not belong to this plan." },
          { status: 400 },
        );
      }
    }

    const saved = await recordPlanFeedback(record.plan.id, {
      participantId: parsed.data.participantId ?? null,
      activityId: parsed.data.activityId,
      value: parsed.data.value,
      reasonCode: parsed.data.reasonCode ?? null,
    });

    return NextResponse.json({ ok: true, id: saved.id }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
