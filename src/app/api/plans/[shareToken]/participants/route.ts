import { NextResponse } from "next/server";
import { joinGuestToPlan } from "@/data/store";
import { handleRouteError } from "@/lib/api-errors";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { joinParticipantSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ shareToken: string }> },
) {
  const ip = getClientIp(request);
  const maxPerMin = Number(process.env.RATE_LIMIT_JOIN_PLAN_PER_MIN ?? 60);
  const rl = await checkRateLimit(`join_plan:${ip}`, maxPerMin);
  if (!rl.allowed) return tooManyRequests("Too many join requests. Please wait a moment.", rl);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = joinParticipantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const { shareToken } = await context.params;
    const joined = await joinGuestToPlan(shareToken, {
      displayLabel: parsed.data.displayLabel,
      mood: parsed.data.mood ?? null,
      interestTagIds: parsed.data.interestTagIds,
      mustHaveTagIds: parsed.data.mustHaveTagIds,
      avoidTagIds: parsed.data.avoidTagIds,
      optionalHintText: parsed.data.optionalHintText ?? null,
    });

    if (!joined) {
      return NextResponse.json(
        { error: "This plan was not found or has expired." },
        { status: 404 },
      );
    }

    const { participant, participantToken } = joined;
    return NextResponse.json(
      {
        id: participant.id,
        // Private: lets this person edit their picks, vote, or leave.
        participantToken,
        displayLabel: participant.displayLabel,
        isHost: participant.isHost,
        mood: participant.mood,
        interestTagIds: participant.interestTagIds,
        mustHaveTagIds: participant.mustHaveTagIds,
        avoidTagIds: participant.avoidTagIds,
        joinedAt: participant.joinedAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
