"use client";

import { planSession } from "@/lib/client-session";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  Compass,
  MapPin,
  Sparkles,
  Users,
  Clock,
  Wallet,
  ArrowRight,
  Minus,
  Plus,
  Check,
} from "lucide-react";
import { InkStamp, RALLY_SPRING } from "@/components/MotionPrimitives";
import {
  HYDERABAD_LOCALITIES,
  INTEREST_TAGS,
  MOOD_OPTIONS,
} from "@/content/taxonomy";

const DURATION_OPTIONS = [
  { label: "2 hrs", minutes: 120 },
  { label: "3 hrs", minutes: 180 },
  { label: "Half day (5 hrs)", minutes: 300 },
  { label: "Full day (10 hrs)", minutes: 600 },
] as const;

const TRAVEL_LIMITS = [
  { label: "20 min", minutes: 20 },
  { label: "35 min", minutes: 35 },
  { label: "45 min", minutes: 45 },
  { label: "60+ min", minutes: 90 },
] as const;

export type QuickPresetId = "broke_chill" | "heritage_walk" | "day_trip";

export function PlanSetupForm({
  externalPreset,
}: {
  externalPreset?: { id: QuickPresetId; nonce: number } | null;
}) {
  const router = useRouter();

  const [outingScope, setOutingScope] = useState<"local" | "day_trip">("local");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [originLocalityId, setOriginLocalityId] = useState<string | null>(
    "loc_gachibowli",
  );
  const [originLabel, setOriginLabel] = useState("Gachibowli");
  const [dateInput, setDateInput] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [timeSlot, setTimeSlot] = useState("16:00");
  const [durationMinutes, setDurationMinutes] = useState(180);
  const [groupSize, setGroupSize] = useState(3);
  const [maxTravelMinutes, setMaxTravelMinutes] = useState(45);
  const [budgetMode, setBudgetMode] = useState<"per_person" | "group_total">(
    "per_person",
  );
  const [brokeMode, setBrokeMode] = useState(false);
  const [budgetRupees, setBudgetRupees] = useState(500);
  const [transportIncluded, setTransportIncluded] = useState(false);

  // Optional quick preferences right on setup so solo/fast planners can see ideas immediately
  const [hostInterests, setHostInterests] = useState<string[]>([]);
  const [hostMood, setHostMood] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState<"lobby" | "results" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (!externalPreset) return;
    applyQuickPreset(externalPreset.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPreset?.nonce]);

  function handleScopeChange(scope: "local" | "day_trip") {
    setOutingScope(scope);
    if (scope === "day_trip" && durationMinutes < 420) {
      setDurationMinutes(600);
      setMaxTravelMinutes(240);
    } else if (scope === "local" && durationMinutes > 360) {
      setDurationMinutes(180);
      setMaxTravelMinutes(45);
    }
  }

  function handleBrokeModeToggle(next: boolean) {
    setBrokeMode(next);
    if (next && budgetRupees > 350) {
      setBudgetRupees(300);
    }
  }

  function toggleInterest(tagId: string) {
    setHostInterests((prev) => {
      if (prev.includes(tagId)) return prev.filter((id) => id !== tagId);
      if (prev.length >= 5) return prev;
      return [...prev, tagId];
    });
  }

  async function submitPlan(destination: "lobby" | "results") {
    setErrorMsg(null);
    if (!ageConfirmed) {
      setErrorMsg("Please confirm you are 18 or older. Rally is for adults only.");
      return;
    }
    if (originLabel.trim().length < 2) {
      setErrorMsg("Choose a starting neighborhood or type a landmark.");
      return;
    }

    setSubmitting(destination);
    try {
      const outingStartIso = new Date(`${dateInput}T${timeSlot}:00+05:30`).toISOString();
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityId: "hyd",
          outingScope,
          originLocalityId,
          originLabel: originLabel.trim(),
          outingStart: outingStartIso,
          durationMinutes,
          groupSize,
          travelMode: "any",
          maxTravelMinutes,
          budgetMode,
          budgetAmountPaise: Math.max(0, Math.round(budgetRupees * 100)),
          transportIncluded,
          brokeMode,
          includeUnconfirmedPrices: false,
          hostLabel: "You",
          hostInterests,
          hostMood,
          ageConfirmed: true,
        }),
      });

      const data = (await res.json()) as {
        shareToken?: string;
        hostToken?: string;
        hostParticipantToken?: string | null;
        error?: string;
      };

      if (!res.ok || !data.shareToken) {
        setErrorMsg(data.error ?? "Could not create plan. Check your inputs.");
        setSubmitting(null);
        return;
      }

      if (data.hostToken) {
        planSession.setHostToken(data.shareToken, data.hostToken);
      }
      if (data.hostParticipantToken) {
        planSession.setParticipantToken(data.shareToken, data.hostParticipantToken);
      }

      if (destination === "results" || groupSize === 1) {
        router.push(`/plan/${data.shareToken}/results`);
      } else {
        router.push(`/plan/${data.shareToken}`);
      }
    } catch {
      setErrorMsg("Network error while creating your plan. Please try again.");
      setSubmitting(null);
    }
  }

  function applyQuickPreset(preset: "broke_chill" | "heritage_walk" | "day_trip") {
    if (preset === "broke_chill") {
      setOutingScope("local");
      setDurationMinutes(180);
      setMaxTravelMinutes(45);
      setBrokeMode(true);
      setBudgetMode("per_person");
      setBudgetRupees(250);
      setHostMood("chill");
      setHostInterests(["tag_walks", "tag_chai_bakery", "tag_bookstores"]);
    } else if (preset === "heritage_walk") {
      setOutingScope("local");
      setDurationMinutes(180);
      setMaxTravelMinutes(45);
      setBrokeMode(false);
      setBudgetMode("per_person");
      setBudgetRupees(400);
      setHostMood("curious");
      setHostInterests(["tag_monuments", "tag_heritage_walk", "tag_chai_bakery"]);
    } else {
      setOutingScope("day_trip");
      setDurationMinutes(600);
      setMaxTravelMinutes(240);
      setBrokeMode(false);
      setBudgetMode("per_person");
      setBudgetRupees(800);
      setHostMood("adventurous");
      setHostInterests(["tag_easy_hike", "tag_sunrise_view", "tag_monuments"]);
    }
  }

  return (
    <div className="space-y-8">
      {/* Quick editorial presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono-data text-[11px] uppercase tracking-wider text-[#5C5666]">
          Quick starters:
        </span>
        <button
          type="button"
          onClick={() => applyQuickPreset("broke_chill")}
          className="rally-interactive min-h-[36px] rounded-full border border-[#24212B]/25 bg-[#FFFBF4] px-3 py-1 text-xs font-medium text-[#24212B] hover:border-[#24212B] hover:bg-[#D6E86A]"
        >
          Chai &amp; free strolls (₹250)
        </button>
        <button
          type="button"
          onClick={() => applyQuickPreset("heritage_walk")}
          className="rally-interactive min-h-[36px] rounded-full border border-[#24212B]/25 bg-[#FFFBF4] px-3 py-1 text-xs font-medium text-[#24212B] hover:border-[#24212B] hover:bg-[#D6E86A]"
        >
          Old City &amp; monuments
        </button>
        <button
          type="button"
          onClick={() => applyQuickPreset("day_trip")}
          className="rally-interactive min-h-[36px] rounded-full border border-[#24212B]/25 bg-[#FFFBF4] px-3 py-1 text-xs font-medium text-[#24212B] hover:border-[#24212B] hover:bg-[#D6E86A]"
        >
          Day trip escape
        </button>
      </div>

      {/* Scope choice tiles */}
      <section aria-labelledby="scope-heading">
        <h2
          id="scope-heading"
          className="font-mono-data text-xs font-semibold uppercase tracking-wider text-[#59415F]"
        >
          1 · What kind of outing?
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleScopeChange("local")}
            className={`rally-interactive flex min-h-[88px] items-start gap-3.5 rounded-2xl border-[1.5px] p-4 text-left ${
              outingScope === "local"
                ? "border-[#24212B] bg-[#D6E86A] text-[#24212B]"
                : "border-[#DDD5C7] bg-[#FFFBF4] text-[#24212B] hover:border-[#24212B]"
            }`}
            aria-pressed={outingScope === "local"}
          >
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#24212B]/20 bg-[#FFFBF4]">
              <MapPin className="h-5 w-5 text-[#E85D43]" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold">
                  Around Hyderabad
                </span>
                {outingScope === "local" && <Check className="h-4 w-4" />}
              </div>
              <p className="mt-0.5 text-sm text-[#24212B]/80">
                Parks, cafés, workshops, games, and heritage spots in the city.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleScopeChange("day_trip")}
            className={`rally-interactive flex min-h-[88px] items-start gap-3.5 rounded-2xl border-[1.5px] p-4 text-left ${
              outingScope === "day_trip"
                ? "border-[#24212B] bg-[#D6E86A] text-[#24212B]"
                : "border-[#DDD5C7] bg-[#FFFBF4] text-[#24212B] hover:border-[#24212B]"
            }`}
            aria-pressed={outingScope === "day_trip"}
          >
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#24212B]/20 bg-[#FFFBF4]">
              <Compass className="h-5 w-5 text-[#59415F]" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold">
                  Plan a day trip
                </span>
                {outingScope === "day_trip" && <Check className="h-4 w-4" />}
              </div>
              <p className="mt-0.5 text-sm text-[#24212B]/80">
                Curated escapes like Ananthagiri Hills or Warangal &amp; Ramappa.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Starting area & timing */}
      <section className="grid grid-cols-1 gap-6 rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-5 sm:p-6 md:grid-cols-2">
        <div className="space-y-3">
          <label
            htmlFor="origin-input"
            className="font-mono-data block text-xs font-semibold uppercase tracking-wider text-[#59415F]"
          >
            2 · Starting area
          </label>
          <input
            id="origin-input"
            type="text"
            value={originLabel}
            onChange={(e) => {
              setOriginLabel(e.target.value);
              setOriginLocalityId(null);
            }}
            placeholder="Choose a neighborhood or landmark"
            className="rally-interactive min-h-[46px] w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2.5 text-base text-[#24212B] placeholder:text-[#5C5666]/70 focus:border-[#24212B]"
          />
          <div className="flex flex-wrap gap-1.5">
            {HYDERABAD_LOCALITIES.slice(0, 7).map((loc) => {
              const selected = originLocalityId === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => {
                    setOriginLocalityId(loc.id);
                    setOriginLabel(loc.name);
                  }}
                  className={`rally-interactive min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium ${
                    selected
                      ? "border-[#24212B] bg-[#D6E86A] text-[#24212B]"
                      : "border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B] hover:border-[#24212B]"
                  }`}
                >
                  {selected && "✓ "}
                  {loc.name}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#5C5666]">
            Your plan uses an approximate starting area. We never need your home address.
          </p>
        </div>

        <div className="space-y-4">
          <span className="font-mono-data block text-xs font-semibold uppercase tracking-wider text-[#59415F]">
            3 · When &amp; how long?
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="outing-date" className="block text-xs text-[#5C5666]">
                Date
              </label>
              <input
                id="outing-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="rally-interactive mt-1 min-h-[44px] w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#24212B]"
              />
            </div>
            <div>
              <label htmlFor="outing-time" className="block text-xs text-[#5C5666]">
                Start time
              </label>
              <select
                id="outing-time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="rally-interactive mt-1 min-h-[44px] w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#24212B]"
              >
                <option value="07:00">7:00 AM (Morning)</option>
                <option value="10:30">10:30 AM (Late morning)</option>
                <option value="14:00">2:00 PM (Afternoon)</option>
                <option value="16:00">4:00 PM (Evening)</option>
                <option value="18:30">6:30 PM (Night)</option>
              </select>
            </div>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs text-[#5C5666]">
              <Clock className="h-3.5 w-3.5" /> Time available
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.minutes}
                  type="button"
                  onClick={() => setDurationMinutes(opt.minutes)}
                  className={`rally-interactive min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-medium ${
                    durationMinutes === opt.minutes
                      ? "border-[#24212B] bg-[#24212B] text-[#F5F0E7]"
                      : "border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B] hover:border-[#24212B]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Group size & Budget + Broke Mode */}
      <section className="grid grid-cols-1 gap-6 rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-5 sm:p-6 md:grid-cols-2">
        <div className="space-y-4">
          <span className="font-mono-data flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#59415F]">
            <Users className="h-3.5 w-3.5" /> 4 · Group size &amp; travel
          </span>

          <div className="flex items-center justify-between rounded-xl border border-[#DDD5C7] bg-white p-3">
            <div>
              <p className="text-sm font-semibold text-[#24212B]">How many people?</p>
              <p className="text-xs text-[#5C5666]">
                {groupSize === 1 ? "Solo outing" : `Group of ${groupSize}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGroupSize((g) => Math.max(1, g - 1))}
                disabled={groupSize <= 1}
                aria-label="Decrease group size"
                className="rally-interactive flex h-11 w-11 items-center justify-center rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-data w-8 text-center text-lg font-bold">
                {groupSize}
              </span>
              <button
                type="button"
                onClick={() => setGroupSize((g) => Math.min(20, g + 1))}
                disabled={groupSize >= 20}
                aria-label="Increase group size"
                className="rally-interactive flex h-11 w-11 items-center justify-center rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {outingScope === "local" && (
            <div>
              <span className="block text-xs text-[#5C5666]">
                Max travel time from {originLabel || "start"}
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TRAVEL_LIMITS.map((t) => (
                  <button
                    key={t.minutes}
                    type="button"
                    onClick={() => setMaxTravelMinutes(t.minutes)}
                    className={`rally-interactive min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-medium ${
                      maxTravelMinutes === t.minutes
                        ? "border-[#24212B] bg-[#24212B] text-[#F5F0E7]"
                        : "border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B] hover:border-[#24212B]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <span className="font-mono-data flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#59415F]">
            <Wallet className="h-3.5 w-3.5" /> 5 · Budget &amp; Broke Mode
          </span>

          {/* Fun & respectful Broke Mode switch */}
          <button
            type="button"
            onClick={() => handleBrokeModeToggle(!brokeMode)}
            aria-pressed={brokeMode}
            className={`rally-interactive flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] p-3.5 text-left ${
              brokeMode
                ? "border-[#24212B] bg-[#D6E86A] text-[#24212B]"
                : "border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B] hover:border-[#24212B]"
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold">Broke Mode</span>
                <span className="font-mono-data rounded-full border border-[#24212B]/20 bg-[#FFFBF4] px-2 py-0.5 text-[11px] font-medium">
                  {brokeMode ? "ON" : "OFF"}
                </span>
                <AnimatePresence>
                  {brokeMode && (
                    <InkStamp className="font-mono-data rounded border border-[#24212B] bg-[#E85D43] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#24212B]">
                      Low-cost
                    </InkStamp>
                  )}
                </AnimatePresence>
              </div>
              <p className="mt-0.5 text-xs text-[#24212B]/80">
                Prioritize free and low-cost ideas. Set your max below.
              </p>
            </div>
            <span
              className={`flex h-7 w-12 shrink-0 items-center rounded-full border border-[#24212B] p-0.5 transition-colors ${
                brokeMode ? "bg-[#24212B]" : "bg-white"
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full transition-transform ${
                  brokeMode
                    ? "translate-x-5 bg-[#D6E86A]"
                    : "translate-x-0 bg-[#5C5666]"
                }`}
              />
            </span>
          </button>

          <div className="flex items-center gap-2">
            <div className="relative inline-flex rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] p-1">
              {(["per_person", "group_total"] as const).map((mode) => {
                const active = budgetMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBudgetMode(mode)}
                    className={`relative z-10 min-h-[38px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      active ? "text-[#F5F0E7]" : "text-[#5C5666]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="budget-mode-pill"
                        transition={RALLY_SPRING}
                        className="absolute inset-0 -z-10 rounded-lg bg-[#24212B]"
                      />
                    )}
                    {mode === "per_person" ? "Per person" : "Whole group"}
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1">
              <span className="font-mono-data pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#5C5666]">
                ₹
              </span>
              <input
                type="number"
                min={0}
                max={50000}
                step={50}
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(Number(e.target.value) || 0)}
                aria-label="Maximum budget in rupees"
                className="rally-interactive font-mono-data min-h-[44px] w-full rounded-xl border border-[#DDD5C7] bg-white pl-7 pr-3 py-2 text-sm font-semibold text-[#24212B]"
              />
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs text-[#5C5666]">
            <input
              type="checkbox"
              checked={transportIncluded}
              onChange={(e) => setTransportIncluded(e.target.checked)}
              className="h-4 w-4 rounded border-[#24212B] accent-[#24212B]"
            />
            <span>Activity budget only (transport is always separate in MVP)</span>
          </label>
        </div>
      </section>

      {/* Quick mood & interests (optional) */}
      <section className="rounded-2xl border border-[#DDD5C7] bg-[#FFFBF4] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-mono-data flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#59415F]">
            <Sparkles className="h-3.5 w-3.5" /> 6 · Your mood &amp; interests (optional)
          </span>
          <span className="text-xs text-[#5C5666]">
            Pick up to 5 ({hostInterests.length}/5)
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {MOOD_OPTIONS.map((m) => {
            const active = hostMood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setHostMood(active ? null : m.id)}
                className={`rally-interactive min-h-[38px] rounded-full border px-3.5 py-1 text-xs font-semibold ${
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

        <div className="mt-4 flex flex-wrap gap-2">
          {INTEREST_TAGS.map((tag) => {
            const selected = hostInterests.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleInterest(tag.id)}
                className={`rally-interactive min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-medium ${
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
      </section>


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

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#8E2318] bg-[#FDE8E5] px-4 py-3 text-sm font-medium text-[#8E2318]"
        >
          {errorMsg}
        </div>
      )}

      {/* Primary CTAs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {groupSize > 1 ? (
          <>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => submitPlan("lobby")}
              className="rally-interactive ticket-stub-border inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#E85D43] px-6 py-3 text-base font-bold text-[#24212B] hover:bg-[#D64B31]"
            >
              {submitting === "lobby" ? "Creating plan..." : "Set up the group & invite"}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => submitPlan("results")}
              className="rally-interactive inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] px-5 py-3 text-sm font-semibold text-[#24212B] hover:bg-[#D6E86A]"
            >
              {submitting === "results" ? "Loading..." : "Skip invite & see ideas now"}
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => submitPlan("results")}
            className="rally-interactive ticket-stub-border inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#E85D43] px-6 py-3 text-base font-bold text-[#24212B] hover:bg-[#D64B31] sm:w-auto"
          >
            {submitting === "results" ? "Finding ideas..." : "Find ideas for me"}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
