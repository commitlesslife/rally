import { afterEach, describe, expect, it } from "vitest";
import { GET as healthCheck } from "@/app/api/health/route";
import { POST as createPlan } from "./route";
import { GET as getPlan, DELETE as deletePlan } from "./[shareToken]/route";
import { POST as joinPlan } from "./[shareToken]/participants/route";
import { POST as getRecommendations } from "./[shareToken]/recommendations/route";
import { POST as submitFeedback } from "./[shareToken]/feedback/route";

const originalDatabaseUrl = process.env.DATABASE_URL;

afterEach(() => {
  if (originalDatabaseUrl === undefined) {
    delete process.env.DATABASE_URL;
  } else {
    process.env.DATABASE_URL = originalDatabaseUrl;
  }
});

describe("Plans API seam lifecycle & hardening", () => {
  it("creates a plan, ignores client isHost, enforces groupSize capacity, validates feedback, and deletes by host token", async () => {
    const createReq = new Request("http://localhost/api/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cityId: "hyd",
        outingScope: "local",
        originLocalityId: "loc_gachibowli",
        originLabel: "Gachibowli",
        durationMinutes: 180,
        groupSize: 2,
        travelMode: "cab_auto",
        maxTravelMinutes: 45,
        budgetMode: "per_person",
        budgetAmountPaise: 50000,
        transportIncluded: false,
        brokeMode: true,
        hostLabel: "You",
        hostInterests: ["tag_walks", "tag_chai_bakery"],
        hostMood: "chill",
      }),
    });

    const createRes = await createPlan(createReq);
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      shareToken: string;
      hostToken: string;
    };

    // Guest attempts to set isHost: true -> server must ignore it and store isHost: false
    const joinReq = new Request(
      `http://localhost/api/plans/${created.shareToken}/participants`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayLabel: "Guest 2",
          isHost: true,
          mood: "curious",
          interestTagIds: ["tag_monuments", "tag_walks"],
        }),
      },
    );
    const joinRes = await joinPlan(joinReq, {
      params: Promise.resolve({ shareToken: created.shareToken }),
    });
    expect(joinRes.status).toBe(201);
    const joinedGuest = (await joinRes.json()) as { id: string; isHost: boolean };
    expect(joinedGuest.isHost).toBe(false);

    // Third participant exceeds groupSize=2 -> 409 Conflict
    const fullJoinReq = new Request(
      `http://localhost/api/plans/${created.shareToken}/participants`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayLabel: "Guest 3",
          interestTagIds: ["tag_walks"],
        }),
      },
    );
    const fullJoinRes = await joinPlan(fullJoinReq, {
      params: Promise.resolve({ shareToken: created.shareToken }),
    });
    expect(fullJoinRes.status).toBe(409);

    // Feedback with unknown activityId -> 400
    const badActivityFb = await submitFeedback(
      new Request(`http://localhost/api/plans/${created.shareToken}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityId: "act_does_not_exist", value: "like" }),
      }),
      { params: Promise.resolve({ shareToken: created.shareToken }) },
    );
    expect(badActivityFb.status).toBe(400);

    // Feedback with participantId outside the plan -> 400
    const badParticipantFb = await submitFeedback(
      new Request(`http://localhost/api/plans/${created.shareToken}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId: "act_durgam_sunset",
          participantId: "prt_foreign_id",
          value: "like",
        }),
      }),
      { params: Promise.resolve({ shareToken: created.shareToken }) },
    );
    expect(badParticipantFb.status).toBe(400);

    // Valid feedback succeeds
    const okFb = await submitFeedback(
      new Request(`http://localhost/api/plans/${created.shareToken}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId: "act_durgam_sunset",
          participantId: joinedGuest.id,
          value: "like",
        }),
      }),
      { params: Promise.resolve({ shareToken: created.shareToken }) },
    );
    expect(okFb.status).toBe(201);

    const recRes = await getRecommendations(
      new Request(
        `http://localhost/api/plans/${created.shareToken}/recommendations`,
        { method: "POST" },
      ),
      { params: Promise.resolve({ shareToken: created.shareToken }) },
    );
    expect(recRes.status).toBe(200);

    // Host delete
    const delRes = await deletePlan(
      new Request(`http://localhost/api/plans/${created.shareToken}`, {
        method: "DELETE",
        headers: { "x-host-token": created.hostToken },
      }),
      { params: Promise.resolve({ shareToken: created.shareToken }) },
    );
    expect(delRes.status).toBe(200);

    const getAfter = await getPlan(
      new Request(`http://localhost/api/plans/${created.shareToken}`),
      { params: Promise.resolve({ shareToken: created.shareToken }) },
    );
    expect(getAfter.status).toBe(404);
  });

  it("returns 503 and refuses memory fallback when DATABASE_URL is configured but unreachable", async () => {
    process.env.DATABASE_URL = "postgresql://rally:bad@127.0.0.1:59999/rally";

    const healthRes = await healthCheck();
    expect(healthRes.status).toBe(503);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      storageMode: string;
    };
    expect(healthJson.ok).toBe(false);
    expect(healthJson.storageMode).toBe("postgres_unavailable");

    const createRes = await createPlan(
      new Request("http://localhost/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityId: "hyd",
          outingScope: "local",
          originLabel: "Gachibowli",
          durationMinutes: 180,
          groupSize: 2,
          budgetAmountPaise: 50000,
        }),
      }),
    );
    expect(createRes.status).toBe(503);
  });
});
