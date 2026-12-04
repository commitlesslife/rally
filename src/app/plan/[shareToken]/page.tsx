"use client";

import { planSession } from "@/lib/client-session";
import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Copy,
  Check,
  Share2,
  ArrowRight,
  Trash2,
  UserPlus,
} from "lucide-react";
import { RallyHeader } from "@/components/RallyHeader";
import {
  ACTIVITY_CATEGORIES,
  AVOID_TAGS,
  INTEREST_TAGS,
  MOOD_OPTIONS,
} from "@/content/taxonomy";
import { formatRupeesFromPaise } from "@/domain/budget";

interface PlanParticipant {
  id: string;
  displayLabel: string;
  isHost: boolean;
  mood: string | null;
  interestTagIds: string[];
  avoidTagIds: string[];
}

interface PlanDetailsResponse {
  planId: string;
  constraints: {
    cityId: string;
    outingScope: "local" | "day_trip";
    originLabel: string;
    outingStart: string;
    durationMinutes: number;
    groupSize: number;
    budgetMode: "per_person" | "group_total";
    budgetAmountPaise: number;
    brokeMode: boolean;
  };
  expiresAt: string;
  participants: PlanParticipant[];
}

export default function GroupLobbyPage() {
  const params = useParams<{ shareToken: string }>();
  const router = useRouter();
  const shareToken = params.shareToken;

  const [plan, setPlan] = useState<PlanDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [copied, setCopied] = useState(false);
  const [hostToken, setHostToken] = useState<string | null>(null);

  // Guest / participant form
  const [nickname, setNickname] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [selectedMustHaves, setSelectedMustHaves] = useState<string[]>([]);
  const [selectedAvoids, setSelectedAvoids] = useState<string[]>([]);
  const [hintText, setHintText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [joinedMessage, setJoinedMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [me, setMe] = useState<{ displayLabel: string; isHost: boolean } | null>(null);

  const loadPlan = useCallback(async () => {
    try {
      const res = await fetch(`/api/plans/${shareToken}`);
      if (res.status === 404) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!res.ok) throw new Error("Failed to load plan");
      const data = (await res.json()) as PlanDetailsResponse;
      setPlan(data);
    } catch {
      setErrorMsg("Could not load this plan.");
    } finally {
      setLoading(false);
    }
  }, [shareToken]);

  const loadMe = useCallback(async () => {
    const token = planSession.getParticipantToken(shareToken);
    if (!token) {
      setMe(null);
      return;
    }
    const res = await fetch(`/api/plans/${shareToken}/participants/me`, {
      headers: { "x-participant-token": token },
    });
    if (res.ok) {
      setMe((await res.json()) as { displayLabel: string; isHost: boolean });
    } else if (res.status === 403) {
      planSession.setParticipantToken(shareToken, null);
      setMe(null);
    }
  }, [shareToken]);

  useEffect(() => {
    setHostToken(planSession.getHostToken(shareToken));
    loadPlan();
    loadMe();
    // Keep the lobby live while people join.
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadPlan();
    }, 8000);
    return () => clearInterval(timer);
  }, [shareToken, loadPlan, loadMe]);

  async function handleLeavePlan() {
    const token = planSession.getParticipantToken(shareToken);
    if (!token) return;
    const res = await fetch(`/api/plans/${shareToken}/participants/me`, {
      method: "DELETE",
      headers: { "x-participant-token": token },
    });
    if (res.ok) {
      planSession.setParticipantToken(shareToken, null);
      setMe(null);
      await loadPlan();
    }
  }

  async function handleCopyInvite() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join our Rally plan in Hyderabad",
          text: "Pick your interests and mood so we can find a fair outing.",
          url,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function toggleInterest(id: string) {
    setSelectedInterests((prev) => {
      if (prev.includes(id)) {
        setSelectedMustHaves((mh) => mh.filter((t) => t !== id));
        return prev.filter((t) => t !== id);
      }
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  }

  function toggleMustHave(id: string) {
    setSelectedMustHaves((prev) => {
      if (prev.includes(id)) return prev.filter((t) => t !== id);
      if (prev.length >= 2) return prev;
      return [...prev, id];
    });
  }

  function toggleAvoid(id: string) {
    setSelectedAvoids((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    );
  }

  async function handleAddParticipant(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setJoinedMessage(null);

    if (!nickname.trim()) {
      setErrorMsg("Enter a temporary nickname (e.g. Asha or Guest 2).");
      return;
    }
    if (!ageConfirmed) {
      setErrorMsg("Please confirm you are 18 or older. Rally is for adults only.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/plans/${shareToken}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayLabel: nickname.trim(),
          mood,
          interestTagIds: selectedInterests,
          mustHaveTagIds: selectedMustHaves,
          avoidTagIds: selectedAvoids,
          optionalHintText: hintText.trim() || null,
          ageConfirmed: true,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setErrorMsg(err.error ?? "Could not save preferences.");
        return;
      }
      const joined = (await res.json()) as { participantToken?: string };
      // The first person to join from this device "owns" it (can vote, edit, leave).
      if (joined.participantToken && !planSession.getParticipantToken(shareToken)) {
        planSession.setParticipantToken(shareToken, joined.participantToken);
        await loadMe();
      }
      setJoinedMessage(`Added ${nickname.trim()} to the group!`);
      setAgeConfirmed(false);
      setNickname("");
      setMood(null);
      setSelectedInterests([]);
      setSelectedMustHaves([]);
      setSelectedAvoids([]);
      setHintText("");
      await loadPlan();
    } catch {
      setErrorMsg("Network error saving preferences.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeletePlan() {
    if (!hostToken) return;
    const res = await fetch(`/api/plans/${shareToken}`, {
      method: "DELETE",
      headers: { "x-host-token": hostToken },
    });
    if (res.ok) {
      planSession.clear(shareToken);
      router.push("/");
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F0E7]">
        <RallyHeader currentStep={2} />
        <main className="mx-auto max-w-4xl px-4 py-12 text-center text-[#5C5666]">
          Loading group plan...
        </main>
      </div>
    );
  }

  if (notFound || !plan) {
    return (
      <div className="min-h-screen bg-[#F5F0E7]">
        <RallyHeader />
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="font-display text-3xl font-bold text-[#24212B]">
            This plan has expired or been removed
          </h1>
          <p className="mt-3 text-sm text-[#5C5666]">
            Rally automatically deletes temporary group plans after an outing.
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="rally-interactive mt-6 rounded-xl border-[1.5px] border-[#24212B] bg-[#D6E86A] px-5 py-3 text-sm font-bold text-[#24212B]"
          >
            Start a new plan
          </button>
        </main>
      </div>
    );
  }

  const { constraints, participants } = plan;
  const unjoinedCount = Math.max(0, constraints.groupSize - participants.length);
  const budgetLabel =
    constraints.budgetMode === "per_person"
      ? `Up to ${formatRupeesFromPaise(constraints.budgetAmountPaise)} each`
      : `Up to ${formatRupeesFromPaise(constraints.budgetAmountPaise)} total`;

  return (
    <div className="min-h-screen bg-[#F5F0E7]">
      <RallyHeader currentStep={2} />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Compact plan summary strip */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-4 sm:p-5">
          <div>
            <p className="font-mono-data text-xs uppercase tracking-wider text-[#59415F]">
              Step 2 of 3 · Add the group
            </p>
            <p className="mt-1 text-sm font-semibold text-[#24212B] sm:text-base">
              {constraints.groupSize}{" "}
              {constraints.groupSize === 1 ? "person" : "people"} ·{" "}
              {Math.round(constraints.durationMinutes / 60)} hrs · {budgetLabel} ·{" "}
              {constraints.originLabel}
            </p>
            {constraints.brokeMode && (
              <span className="font-mono-data mt-1.5 inline-block rounded-full border border-[#24212B] bg-[#D6E86A] px-2.5 py-0.5 text-[11px] font-semibold text-[#24212B]">
                Broke Mode active
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="rally-interactive inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[1.5px] border-[#24212B] bg-[#D6E86A] px-4 py-2 text-xs font-bold text-[#24212B]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" /> Link copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <Share2 className="h-3.5 w-3.5 sm:hidden" /> Copy invite link
                </>
              )}
            </button>

            {hostToken && (
              <button
                type="button"
                onClick={handleDeletePlan}
                className="rally-interactive inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-medium text-[#8E2318] hover:border-[#8E2318]"
                aria-label="Delete this plan immediately"
              >
                <Trash2 className="h-4 w-4" />
                <span className="hidden sm:inline">Delete plan</span>
              </button>
            )}
          </div>
        </section>

        {/* Participant initials row */}
        <section aria-label="Group members">
          <div className="flex flex-wrap items-center gap-3">
            {participants.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 rounded-full border border-[#24212B] bg-[#FFFBF4] py-1 pl-1.5 pr-3"
              >
                <span className="font-display flex h-7 w-7 items-center justify-center rounded-full bg-[#59415F] text-xs font-bold text-white">
                  {p.displayLabel.slice(0, 1).toUpperCase()}
                </span>
                <span className="text-xs font-semibold text-[#24212B]">
                  {p.displayLabel}
                </span>
                <span className="font-mono-data text-[11px] text-[#5C5666]">
                  {p.interestTagIds.length > 0
                    ? `${p.interestTagIds.length} picks`
                    : "Joined"}
                </span>
              </div>
            ))}

            {Array.from({ length: unjoinedCount }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="flex items-center gap-2 rounded-full border border-dashed border-[#DDD5C7] bg-[#F5F0E7] py-1 pl-1.5 pr-3 text-[#5C5666]"
              >
                <span className="font-mono-data flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-[#DDD5C7] text-xs">
                  ?
                </span>
                <span className="text-xs">Not joined yet</span>
              </div>
            ))}
          </div>
        </section>

        {/* Guest preference form */}
        <form
          onSubmit={handleAddParticipant}
          className="space-y-6 rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl font-bold text-[#24212B]">
              What sounds good to each of you?
            </h1>
            <span className="text-xs text-[#5C5666]">
              Pick up to 5 ({selectedInterests.length}/5). No account needed.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="guest-nickname"
                className="block text-xs font-semibold text-[#24212B]"
              >
                Your nickname
              </label>
              <input
                id="guest-nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Rohan or Guest 2"
                maxLength={40}
                className="rally-interactive mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2 text-sm text-[#24212B]"
              />
            </div>

            <div>
              <label
                htmlFor="guest-hint"
                className="block text-xs font-semibold text-[#24212B]"
              >
                Add a specific interest (optional)
              </label>
              <input
                id="guest-hint"
                type="text"
                value={hintText}
                onChange={(e) => setHintText(e.target.value)}
                placeholder="e.g. acoustic music or shaded walk"
                maxLength={120}
                className="rally-interactive mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2 text-sm text-[#24212B]"
              />
            </div>
          </div>

          {/* Mood */}
          <div>
            <span className="font-mono-data block text-xs font-semibold uppercase tracking-wider text-[#59415F]">
              Mood
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {MOOD_OPTIONS.map((m) => {
                const active = mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(active ? null : m.id)}
                    className={`rally-interactive min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                      active
                        ? "border-[#24212B] bg-[#59415F] text-white"
                        : "border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B] hover:border-[#24212B]"
                    }`}
                  >
                    {m.label.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grouped interest chips */}
          <div className="space-y-4">
            {ACTIVITY_CATEGORIES.map((cat) => {
              const tags = INTEREST_TAGS.filter((t) => t.categoryId === cat.id);
              return (
                <div key={cat.id}>
                  <h2 className="text-xs font-semibold text-[#5C5666]">
                    {cat.label.en}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {tags.map((tag) => {
                      const selected = selectedInterests.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleInterest(tag.id)}
                          className={`rally-interactive min-h-[42px] rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                            selected
                              ? "border-[#24212B] bg-[#D6E86A] font-semibold text-[#24212B]"
                              : "border-[#DDD5C7] bg-white text-[#24212B] hover:border-[#24212B]"
                          }`}
                        >
                          {selected && "✓ "}
                          {tag.label.en}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Must-haves from selected interests */}
          {selectedInterests.length > 0 && (
            <div>
              <span className="font-mono-data block text-xs font-semibold uppercase tracking-wider text-[#59415F]">
                Must-have (optional · pick up to 2)
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedInterests.map((tagId) => {
                  const tagDef = INTEREST_TAGS.find((t) => t.id === tagId);
                  if (!tagDef) return null;
                  const active = selectedMustHaves.includes(tagId);
                  return (
                    <button
                      key={`mh-${tagId}`}
                      type="button"
                      onClick={() => toggleMustHave(tagId)}
                      className={`rally-interactive min-h-[38px] rounded-full border px-3 py-1 text-xs font-semibold ${
                        active
                          ? "border-[#24212B] bg-[#59415F] text-white"
                          : "border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B]"
                      }`}
                    >
                      {active ? "★ Must-have: " : "+ Make must-have: "}
                      {tagDef.label.en}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Avoidances */}
          <div>
            <span className="font-mono-data block text-xs font-semibold uppercase tracking-wider text-[#59415F]">
              Anything to avoid? (optional)
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {AVOID_TAGS.map((av) => {
                const active = selectedAvoids.includes(av.id);
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => toggleAvoid(av.id)}
                    className={`rally-interactive min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                      active
                        ? "border-[#8E2318] bg-[#FDE8E5] font-semibold text-[#8E2318]"
                        : "border-[#DDD5C7] bg-white text-[#24212B] hover:border-[#24212B]"
                    }`}
                  >
                    {active && "× "}
                    {av.label.en}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#8E2318] bg-[#FDE8E5] px-4 py-3 text-sm text-[#8E2318]"
            >
              {errorMsg}
            </div>
          )}

          {me && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD5C7] bg-white px-4 py-3 text-sm">
              <span>
                You are in this plan as <strong>{me.displayLabel}</strong>
                {me.isHost ? " (host)" : ""}. Use the form only to add someone without a phone.
              </span>
              {!me.isHost && (
                <button
                  type="button"
                  onClick={handleLeavePlan}
                  className="rounded-lg border border-[#DDD5C7] px-3 py-1 text-xs font-medium text-[#8E2318]"
                >
                  Leave plan
                </button>
              )}
            </div>
          )}

          <label className="flex items-start gap-3 rounded-xl border border-[#DDD5C7] bg-[#FFFBF4] px-4 py-3 text-sm text-[#24212B]">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1F5C46]"
            />
            <span>
              I confirm I am <strong>18 or older</strong>. Rally is for adults only.
            </span>
          </label>

          {joinedMessage && (
            <div
              role="status"
              className="rounded-xl border border-[#24212B] bg-[#ECF4B5] px-4 py-3 text-sm font-medium text-[#24212B]"
            >
              {joinedMessage}
            </div>
          )}

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <button
              type="submit"
              disabled={submitting}
              className="rally-interactive inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#24212B] bg-white px-5 py-2.5 text-sm font-bold text-[#24212B] hover:bg-[#D6E86A]"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? "Saving..." : "Save my picks"}
            </button>

            <button
              type="button"
              onClick={() => router.push(`/plan/${shareToken}/results`)}
              className="rally-interactive ticket-stub-border inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#E85D43] px-6 py-2.5 text-base font-bold text-[#24212B] hover:bg-[#D64B31]"
            >
              Find ideas
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
