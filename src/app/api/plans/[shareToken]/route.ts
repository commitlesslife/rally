import { NextResponse } from "next/server";
import {
  deletePlanByHostToken,
  getPlanByShareToken,
  updatePlanConstraints,
} from "@/data/store";
import { handleRouteError } from "@/lib/api-errors";
import { updatePlanSchema } from "@/lib/validation";

export async function GET(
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

    return NextResponse.json({
      planId: record.plan.id,
      constraints: {
        ...record.plan.constraints,
        outingStart: record.plan.constraints.outingStart.toISOString(),
      },
      expiresAt: record.plan.expiresAt.toISOString(),
      participants: record.participants.map((p) => ({
        id: p.id,
        displayLabel: p.displayLabel,
        isHost: p.isHost,
        mood: p.mood,
        interestTagIds: p.interestTagIds,
        mustHaveTagIds: p.mustHaveTagIds,
        avoidTagIds: p.avoidTagIds,
        joinedAt: p.joinedAt.toISOString(),
      })),
      feedback: record.feedback.map((f) => ({
        id: f.id,
        activityId: f.activityId,
        value: f.value,
        createdAt: f.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shareToken: string }> },
) {
  const hostToken = request.headers.get("x-host-token");
  if (!hostToken) {
    return NextResponse.json({ error: "Host token required" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updatePlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { outingStart, ...rest } = parsed.data;
  const patch = {
    ...rest,
    ...(outingStart ? { outingStart: new Date(outingStart) } : {}),
  };

  try {
    const { shareToken } = await context.params;
    const result = await updatePlanConstraints(shareToken, hostToken, patch);
    if (result.forbidden) {
      return NextResponse.json({ error: "Invalid host token" }, { status: 403 });
    }
    if (result.error === "group_too_small") {
      return NextResponse.json(
        { error: "More people have already joined than that group size." },
        { status: 409 },
      );
    }
    if (result.error === "outing_passed") {
      return NextResponse.json({ error: "That outing time has already passed." }, { status: 400 });
    }
    if (!result.updated) {
      return NextResponse.json({ error: "Plan not found or expired" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      expiresAt: result.updated.expiresAt.toISOString(),
      constraints: {
        ...result.updated.constraints,
        outingStart: result.updated.constraints.outingStart.toISOString(),
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ shareToken: string }> },
) {
  const hostToken = request.headers.get("x-host-token");
  if (!hostToken) {
    return NextResponse.json({ error: "Host token required" }, { status: 401 });
  }

  try {
    const { shareToken } = await context.params;
    const result = await deletePlanByHostToken(shareToken, hostToken);
    if (result.forbidden) {
      return NextResponse.json({ error: "Invalid host token" }, { status: 403 });
    }
    if (!result.deleted) {
      return NextResponse.json({ error: "Plan not found or expired" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
