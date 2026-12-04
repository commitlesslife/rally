"use client";

import { planSession } from "@/lib/client-session";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ThumbsUp,
  ThumbsDown,
  ExternalLink,
  AlertTriangle,
  SlidersHorizontal,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { RallyHeader } from "@/components/RallyHeader";
import { CategoryArtwork } from "@/components/CategoryArtwork";
import { ResultDetailSheet } from "@/components/ResultDetailSheet";
import {
  InkStamp,
  StaggerContainer,
  StaggerItem,
} from "@/components/MotionPrimitives";
import { formatRupeesFromPaise } from "@/domain/budget";
import type {
  ConstraintBlocker,
  PlanConstraints,
  RankedRecommendation,
  RecommendationResult,
} from "@/domain/types";

interface ApiRecommendationsResponse extends RecommendationResult {
  reactionCounts: Record<string, { like: number; not_for_us: number }>;
  constraints: Omit<PlanConstraints, "outingStart"> & { outingStart: string };
  participantCount: number;
}

type QuickFilter = "all" | "free" | "indoor" | "outdoor";

export default function ResultsPage() {
  const params = useParams<{ shareToken: string }>();
  const router = useRouter();
  const shareToken = params.shareToken;

  const [data, setData] = useState<ApiRecommendationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState<RankedRecommendation | null>(
    null,
  );
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [localVotes, setLocalVotes] = useState<Record<string, "like" | "not_for_us">>({});
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");

  const fetchRecommendations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/plans/${shareToken}/recommendations`, {
        method: "POST",
      });
      if (!res.ok) {
        setData(null);
        return;
      }
      const json = (await res.json()) as ApiRecommendationsResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [shareToken]);

  useEffect(() => {
    setHostToken(planSession.getHostToken(shareToken));
    fetchRecommendations();
  }, [shareToken, fetchRecommendations]);

  async function handleReaction(
    activityId: string,
    value: "like" | "not_for_us",
  ) {
    const participantToken = planSession.getParticipantToken(shareToken);
    if (!participantToken) {
      // Votes count per person: join the plan first.
      router.push(`/plan/${shareToken}`);
      return;
    }
    setLocalVotes((prev) => ({ ...prev, [activityId]: value }));
    await fetch(`/api/plans/${shareToken}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-participant-token": participantToken },
      body: JSON.stringify({ activityId, value }),
    });
    await fetchRecommendations();
  }

  async function handleRelaxConstraint(blocker: ConstraintBlocker) {
    if (!data || !hostToken) {
      router.push(`/plan/${shareToken}`);
      return;
    }

    const patch: Record<string, unknown> = {};
    if (blocker.code === "budget") {
      patch.budgetAmountPaise = data.constraints.budgetAmountPaise + 30000;
    } else if (blocker.code === "travel_time") {
      patch.maxTravelMinutes = data.constraints.maxTravelMinutes + 25;
    } else if (blocker.code === "duration") {
      patch.durationMinutes = data.constraints.durationMinutes + 120;
    } else if (blocker.code === "unconfirmed_price") {
      patch.includeUnconfirmedPrices = true;
    }

    const res = await fetch(`/api/plans/${shareToken}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-host-token": hostToken,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await fetchRecommendations();
    }
  }

  const allItems = useMemo(() => {
    if (!data) return [];
    const list: RankedRecommendation[] = [];
    if (data.featured) list.push(data.featured);
    list.push(...data.alternates);
    return list;
  }, [data]);

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      if (quickFilter === "free") return item.cost.status === "known_free";
      if (quickFilter === "indoor") return item.activity.indoorOutdoor === "indoor";
      if (quickFilter === "outdoor") return item.activity.indoorOutdoor === "outdoor";
      return true;
    });
  }, [allItems, quickFilter]);

  const leadingItem = useMemo(() => {
    if (!data) return null;
    let best: { item: RankedRecommendation; likes: number } | null = null;
    for (const item of allItems) {
      const likes = data.reactionCounts[item.activity.id]?.like ?? 0;
      if (likes > 0 && (!best || likes > best.likes)) {
        best = { item, likes };
      }
    }
    return best;
  }, [allItems, data]);

  function renderCard(item: RankedRecommendation, isFeatured: boolean) {
    const { activity, cost, fitPills, whyItFits, tradeOff } = item;
    const counts = data?.reactionCounts[activity.id] ?? { like: 0, not_for_us: 0 };
    const myVote = localVotes[activity.id];
    const checkedDate = new Date(activity.checkedAt).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });

    return (
      <article
        key={activity.id}
        className={`rounded-2xl bg-[#FFFBF4] p-5 transition-colors ${
          isFeatured
            ? "ticket-stub-border"
            : "border border-[#DDD5C7] hover:border-[#24212B]"
        }`}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
          <CategoryArtwork
            categoryId={activity.categoryId}
            isDayTrip={activity.kind === "destination_activity"}
            className="h-36 w-full sm:h-full"
          />

          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {isFeatured && (
                  <span className="font-mono-data rounded-full border border-[#24212B] bg-[#D6E86A] px-2.5 py-0.5 text-[11px] font-bold text-[#24212B]">
                    Best group fit
                  </span>
                )}
                <span className="font-mono-data text-[11px] uppercase tracking-wider text-[#59415F]">
                  {activity.localityName ?? activity.destinationName ?? "Hyderabad"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {myVote === "like" && (
                  <InkStamp className="font-mono-data rounded border border-[#24212B] bg-[#D6E86A] px-2 py-0.5 text-[10px] font-bold uppercase text-[#24212B]">
                    Voted in
                  </InkStamp>
                )}
                {activity.permissionStatus === "demo_only" && (
                  <span className="font-mono-data rounded-full border border-[#DDD5C7] bg-[#F5F0E7] px-2.5 py-0.5 text-[11px] font-medium text-[#5C5666]">
                    Demo example
                  </span>
                )}
                {activity.dataStatus === "needs_confirmation" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF1D6] px-2.5 py-0.5 text-[11px] font-medium text-[#6D4600]">
                    <AlertTriangle className="h-3 w-3" />
                    Not confirmed
                  </span>
                )}
              </div>
            </div>

            <div>
              <h2 className="font-display text-xl font-bold leading-snug text-[#24212B] sm:text-2xl">
                {activity.title}
              </h2>
              <p className="mt-1 text-sm text-[#5C5666]">{whyItFits}</p>
            </div>

            {/* Compact data labels */}
            <div className="font-mono-data flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-[#24212B]">
              <span>{cost.displayLabel}</span>
              {activity.approxTravelMinutes !== null && (
                <span>· About {activity.approxTravelMinutes} min away</span>
              )}
            </div>

            {/* Clear group decision pills */}
            <div className="flex flex-wrap gap-1.5">
              {fitPills.map((pill) => (
                <span
                  key={pill}
                  className="rounded-full border border-[#DDD5C7] bg-[#F5F0E7] px-2.5 py-0.5 text-xs font-medium text-[#24212B]"
                >
                  {pill}
                </span>
              ))}
            </div>

            <p className="text-xs text-[#5C5666]">
              <span className="font-semibold text-[#24212B]">Trade-off:</span>{" "}
              {tradeOff}
            </p>

            <div
              className={`flex flex-wrap items-center justify-between gap-3 pt-3 ${
                isFeatured
                  ? "ticket-perforation"
                  : "border-t border-[#DDD5C7]/80"
              }`}
            >
              <span className="font-mono-data text-[11px] text-[#5C5666]">
                {activity.sourceAttribution} · checked {checkedDate}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleReaction(activity.id, "like")}
                  className={`rally-interactive inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    myVote === "like"
                      ? "border-[#24212B] bg-[#D6E86A] text-[#24212B]"
                      : "border-[#DDD5C7] bg-white text-[#24212B] hover:border-[#24212B]"
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  Could work {counts.like > 0 && `(${counts.like})`}
                </button>

                <button
                  type="button"
                  onClick={() => handleReaction(activity.id, "not_for_us")}
                  className={`rally-interactive inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    myVote === "not_for_us"
                      ? "border-[#8E2318] bg-[#FDE8E5] text-[#8E2318]"
                      : "border-[#DDD5C7] bg-white text-[#5C5666] hover:border-[#24212B]"
                  }`}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                  Not for us {counts.not_for_us > 0 && `(${counts.not_for_us})`}
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedDetail(item)}
                  className="rally-interactive inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-[1.5px] border-[#24212B] bg-[#E85D43] px-3.5 py-1.5 text-xs font-bold text-[#24212B] hover:bg-[#D64B31]"
                >
                  Details
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F0E7]">
      <RallyHeader currentStep={3} />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push(`/plan/${shareToken}`)}
            className="rally-interactive inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-[#FFFBF4] px-3.5 py-2 text-xs font-semibold text-[#24212B]"
          >
            <ArrowLeft className="h-4 w-4" />
            Edit group picks
          </button>

          {data?.constraints.brokeMode && (
            <span className="font-mono-data rounded-full border border-[#24212B] bg-[#D6E86A] px-3 py-1 text-xs font-semibold text-[#24212B]">
              Broke Mode · showing verified low-cost first
            </span>
          )}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-8 text-center text-sm text-[#5C5666]">
            Filtering feasible Hyderabad options for your group...
          </div>
        ) : !data ? (
          <div className="rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-8 text-center">
            <h1 className="font-display text-2xl font-bold">
              Plan not found or expired
            </h1>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rally-interactive mt-4 rounded-xl border-[1.5px] border-[#24212B] bg-[#D6E86A] px-5 py-2.5 text-sm font-bold"
            >
              Start a new plan
            </button>
          </div>
        ) : !data.featured && data.alternates.length === 0 ? (
          /* Screen E: Calm No-Match / Weak Data state */
          <section className="rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-6 sm:p-8">
            <p className="font-mono-data text-xs uppercase tracking-wider text-[#59415F]">
              No full match yet
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold text-[#24212B]">
              Nothing fits all those limits yet.
            </h1>
            <p className="mt-2 text-sm text-[#5C5666]">
              Rather than guessing or hiding costs, here is what narrowed out
              the catalog:
            </p>

            <ul className="mt-4 space-y-2">
              {data.blockers.map((b) => (
                <li
                  key={b.code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] px-4 py-3 text-sm"
                >
                  <span className="text-[#24212B]">{b.label}</span>
                  {hostToken && (
                    <button
                      type="button"
                      onClick={() => handleRelaxConstraint(b)}
                      className="rally-interactive inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#24212B] bg-[#D6E86A] px-3 py-1.5 text-xs font-bold text-[#24212B]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      {b.relaxActionLabel}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <div>
              <h1 className="font-display text-3xl font-extrabold text-[#24212B] sm:text-4xl">
                A few plans fit your group
              </h1>
              <p className="font-mono-data mt-2 text-xs text-[#5C5666]">
                {data.constraints.groupSize}{" "}
                {data.constraints.groupSize === 1 ? "person" : "people"} ·{" "}
                {Math.round(data.constraints.durationMinutes / 60)} hrs · Up to{" "}
                {formatRupeesFromPaise(data.constraints.budgetAmountPaise)}{" "}
                {data.constraints.budgetMode === "per_person" ? "each" : "total"} ·{" "}
                {data.participantCount} joined
              </p>
              <p className="mt-2 text-xs text-[#5C5666]">{data.coverageNote}</p>
            </div>

            {/* Group's current consensus lead */}
            {leadingItem && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[1.5px] border-[#24212B] bg-[#ECF4B5] px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm">
                  <Sparkles className="h-4 w-4 text-[#24212B]" />
                  <span>
                    <strong className="font-display">Group lead:</strong>{" "}
                    {leadingItem.item.activity.title}
                  </span>
                </div>
                <span className="font-mono-data rounded-full border border-[#24212B] bg-[#FFFBF4] px-2.5 py-0.5 text-xs font-semibold">
                  {leadingItem.likes} vote{leadingItem.likes > 1 ? "s" : ""}
                </span>
              </div>
            )}

            {/* Quick filter pills */}
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter shortlist">
              {(
                [
                  { id: "all", label: `All (${allItems.length})` },
                  { id: "free", label: "Free only" },
                  { id: "indoor", label: "Indoor" },
                  { id: "outdoor", label: "Outdoor" },
                ] as const
              ).map((f) => {
                const active = quickFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setQuickFilter(f.id)}
                    className={`rally-interactive min-h-[38px] rounded-full border px-3.5 py-1 text-xs font-semibold ${
                      active
                        ? "border-[#24212B] bg-[#24212B] text-[#F5F0E7]"
                        : "border-[#DDD5C7] bg-[#FFFBF4] text-[#24212B] hover:border-[#24212B]"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-6 text-center text-sm text-[#5C5666]">
                No shortlist items match that quick filter.{" "}
                <button
                  type="button"
                  onClick={() => setQuickFilter("all")}
                  className="font-semibold text-[#24212B] underline"
                >
                  Show all options
                </button>
              </div>
            ) : (
              <StaggerContainer className="space-y-4">
                {filteredItems.map((item, idx) => (
                  <StaggerItem key={item.activity.id}>
                    {renderCard(item, idx === 0 && quickFilter === "all")}
                  </StaggerItem>
                ))}
              </StaggerContainer>
            )}

            {data.needsConfirmation.length > 0 && (
              <section
                aria-label="Options with price to confirm"
                className="space-y-4 border-t border-[#DDD5C7] pt-6"
              >
                <div>
                  <h2 className="font-mono-data text-xs font-semibold uppercase tracking-wider text-[#6D4600]">
                    Price needs confirmation
                  </h2>
                  <p className="mt-1 text-xs text-[#5C5666]">
                    These fit your time and interests, but their current price is
                    not confirmed in the source.
                  </p>
                </div>
                {data.needsConfirmation.map((item) => renderCard(item, false))}
              </section>
            )}
          </>
        )}
      </main>

      <ResultDetailSheet
        item={selectedDetail}
        onClose={() => setSelectedDetail(null)}
      />
    </div>
  );
}
