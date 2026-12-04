import { NextResponse } from "next/server";
import { removeParticipant, updateParticipant, type StoredParticipant } from "@/data/store";
import { handleRouteError } from "@/lib/api-errors";
import { resolvePlanParticipant } from "@/lib/participant-auth";
import { updateParticipantSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ shareToken: string }> };

function serialize(p: StoredParticipant) {
  return {
    id: p.id,
    displayLabel: p.displayLabel,
    isHost: p.isHost,
    mood: p.mood,
    interestTagIds: p.interestTagIds,
    mustHaveTagIds: p.mustHaveTagIds,
    avoidTagIds: p.avoidTagIds,
    optionalHintText: p.optionalHintText,
    joinedAt: p.joinedAt.toISOString(),
  };
}

/** Who am I in this plan (lets a returning guest restore their session). */
export async function GET(request: Request, context: Ctx) {
  try {
    const { shareToken } = await context.params;
    const resolved = await resolvePlanParticipant(request, shareToken);
    if (resolved instanceof Response) return resolved;
    return NextResponse.json(serialize(resolved.participant));
  } catch (err) {
    return handleRouteError(err);
  }
}

/** Edit my own picks. */
export async function PATCH(request: Request, context: Ctx) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = updateParticipantSchema.safeParse(body);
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

    const patch = { ...parsed.data };
    // Must-haves must stay a subset of interests.
    if (patch.interestTagIds || patch.mustHaveTagIds) {
      const interests = patch.interestTagIds ?? participant.interestTagIds;
      patch.mustHaveTagIds = (patch.mustHaveTagIds ?? participant.mustHaveTagIds).filter((t) =>
        interests.includes(t),
      );
    }

    await updateParticipant(record.plan.id, participant.id, patch);
    return NextResponse.json(serialize({ ...participant, ...patch }));
  } catch (err) {
    return handleRouteError(err);
  }
}

/** Leave the plan (removes my picks and votes). The host deletes the plan instead. */
export async function DELETE(request: Request, context: Ctx) {
  try {
    const { shareToken } = await context.params;
    const resolved = await resolvePlanParticipant(request, shareToken);
    if (resolved instanceof Response) return resolved;
    if (resolved.participant.isHost) {
      return NextResponse.json(
        { error: "The host cannot leave; delete the plan instead." },
        { status: 409 },
      );
    }
    await removeParticipant(resolved.record.plan.id, resolved.participant.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
