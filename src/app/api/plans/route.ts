import { NextResponse } from "next/server";
import { createPlanRecord } from "@/data/store";
import { handleRouteError } from "@/lib/api-errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createPlanSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const maxPerMin = Number(process.env.RATE_LIMIT_CREATE_PLAN_PER_MIN ?? 20);
  const rl = checkRateLimit(`create_plan:${ip}`, maxPerMin);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many plans created. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid plan setup", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const outingStart = data.outingStart
    ? new Date(data.outingStart)
    : new Date(Date.now() + 24 * 60 * 60 * 1000);

  const initialHost =
    data.hostInterests || data.hostMood || data.hostLabel
      ? {
          displayLabel: data.hostLabel ?? "You",
          mood: data.hostMood ?? null,
          interestTagIds: data.hostInterests ?? [],
        }
      : undefined;

  try {
    const { plan, shareToken, hostToken } = await createPlanRecord(
      {
        cityId: data.cityId,
        outingScope: data.outingScope,
        originLocalityId: data.originLocalityId ?? null,
        originLabel: data.originLabel,
        outingStart,
        durationMinutes: data.durationMinutes,
        groupSize: data.groupSize,
        travelMode: data.travelMode,
        maxTravelMinutes: data.maxTravelMinutes,
        budgetMode: data.budgetMode,
        budgetAmountPaise: data.budgetAmountPaise,
        budgetCurrency: "INR",
        transportIncluded: data.transportIncluded,
        brokeMode: data.brokeMode,
        includeUnconfirmedPrices: data.includeUnconfirmedPrices,
      },
      initialHost,
    );

    return NextResponse.json(
      {
        planId: plan.id,
        shareToken,
        hostToken,
        sharePath: `/plan/${shareToken}`,
        expiresAt: plan.expiresAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
