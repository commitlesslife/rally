import { findParticipantByToken, getPlanByShareToken, type StoredParticipant } from "@/data/store";

export const PARTICIPANT_TOKEN_HEADER = "x-participant-token";

type PlanRecord = NonNullable<Awaited<ReturnType<typeof getPlanByShareToken>>>;

/**
 * Loads the plan for a share token and the calling participant (from the
 * x-participant-token header). Returns a Response to short-circuit on failure.
 */
export async function resolvePlanParticipant(
  request: Request,
  shareToken: string,
): Promise<{ record: PlanRecord; participant: StoredParticipant } | Response> {
  const token = request.headers.get(PARTICIPANT_TOKEN_HEADER)?.trim();
  if (!token) {
    return Response.json({ error: "Join this plan first." }, { status: 401 });
  }
  const record = await getPlanByShareToken(shareToken);
  if (!record) {
    return Response.json({ error: "This plan was not found or has expired." }, { status: 404 });
  }
  const participant = await findParticipantByToken(record.plan.id, token);
  if (!participant) {
    return Response.json({ error: "You are not part of this plan." }, { status: 403 });
  }
  return { record, participant };
}
