"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HYDERABAD_LOCALITIES, INTEREST_TAGS, MOOD_OPTIONS } from "@/content/taxonomy";
import { planSession } from "@/lib/client-session";
import { Cassette } from "../Cassette";
import { Header } from "../Chrome";
import { Chip, DeckButton, Sticker, Switch } from "../controls";
import { MOOD_EMOJI, TAG_EMOJI, TRAVEL_MODES } from "../content";
import { useSound } from "../sound/SoundProvider";
import { useToast } from "../Toasts";

const STEP_TITLES = ["Who's on this tape?", "Where's it starting?", "When does it drop?", "What's the budget?", "Your tracks"];

const TIME_SLOTS = [
  { id: "09:00", label: "Morning", emoji: "🌤" },
  { id: "13:00", label: "Afternoon", emoji: "☀️" },
  { id: "17:00", label: "Evening", emoji: "🌇" },
  { id: "20:00", label: "Night", emoji: "🌙" },
];

function istDateKey(d: Date): string {
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

function nextDays(n: number) {
  const out: Array<{ key: string; label: string; sub: string }> = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    const key = istDateKey(d);
    const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
    const sub = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
    out.push({ key, label, sub });
  }
  return out;
}

function TapeProgress({ step, total }: { step: number; total: number }) {
  const p = step / (total - 1);
  return (
    <div className="flex items-center gap-3" aria-label={`Step ${step + 1} of ${total}`}>
      <span className="h-5 w-5 rounded-full border-4 border-paper" aria-hidden />
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-night-3">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-magenta via-tangerine to-lime"
          animate={{ width: `${Math.max(6, p * 100)}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
      <span className="h-5 w-5 rounded-full border-4 border-paper" aria-hidden />
      <span className="font-mono text-xs text-fog">
        {String(step + 1).padStart(2, "0")}/{String(total).padStart(2, "0")}
      </span>
    </div>
  );
}

export function NewMix() {
  const router = useRouter();
  const { sfx } = useSound();
  const { toast } = useToast();
  const days = useMemo(() => nextDays(7), []);

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);

  const [groupSize, setGroupSize] = useState(4);
  const [hostLabel, setHostLabel] = useState("");
  const [scope, setScope] = useState<"local" | "day_trip">("local");
  const [localityId, setLocalityId] = useState<string | null>(null);
  const [travelMode, setTravelMode] = useState<string>("cab_auto");
  const [maxTravel, setMaxTravel] = useState(45);
  const [dateKey, setDateKey] = useState(days[1]!.key);
  const [time, setTime] = useState("17:00");
  const [duration, setDuration] = useState(180);
  const [budgetMode, setBudgetMode] = useState<"per_person" | "group_total">("per_person");
  const [budget, setBudget] = useState(500);
  const [broke, setBroke] = useState(false);
  const [transportIncluded, setTransportIncluded] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [interests, setInterests] = useState<string[]>([]);
  const [mood, setMood] = useState<string | null>(null);
  const [adult, setAdult] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locality = HYDERABAD_LOCALITIES.find((l) => l.id === localityId);
  const durations =
    scope === "local"
      ? [
          { v: 120, l: "2 hrs" },
          { v: 180, l: "3 hrs" },
          { v: 240, l: "4 hrs" },
          { v: 360, l: "6 hrs" },
          { v: 480, l: "All day" },
        ]
      : [
          { v: 600, l: "Day trip" },
          { v: 1440, l: "1 night" },
          { v: 2880, l: "2 nights" },
        ];

  const todayKey = days[0]!.key;
  const nowIstHour = new Date(Date.now() + 5.5 * 3600_000).getUTCHours();
  const slotPast = (slot: string) => dateKey === todayKey && Number(slot.slice(0, 2)) <= nowIstHour;

  function canAdvance(): string | null {
    if (step === 1 && !localityId) return "Pick where you're starting from.";
    if (step === 2 && slotPast(time)) return "That time has already passed today.";
    if (step === 4 && interests.length === 0) return "Add at least one track you're into.";
    if (step === 4 && !adult) return "Rally is 18+. Please confirm.";
    return null;
  }

  function go(delta: number) {
    if (delta > 0) {
      const problem = canAdvance();
      if (problem) {
        sfx("error");
        setError(problem);
        return;
      }
    }
    setError(null);
    setDir(delta);
    setStep((s) => Math.min(STEP_TITLES.length - 1, Math.max(0, s + delta)));
    sfx(delta > 0 ? "key" : "rewind");
  }

  async function record() {
    const problem = canAdvance();
    if (problem) {
      sfx("error");
      setError(problem);
      return;
    }
    setError(null);
    setRecording(true);
    sfx("rec");
    const started = Date.now();
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityId: "hyd",
          outingScope: scope,
          originLocalityId: localityId,
          originLabel: locality?.name ?? "Hyderabad",
          outingStart: new Date(`${dateKey}T${time}:00+05:30`).toISOString(),
          durationMinutes: duration,
          groupSize,
          travelMode,
          maxTravelMinutes: scope === "local" ? maxTravel : 300,
          budgetMode,
          budgetAmountPaise: Math.round(budget * 100),
          transportIncluded,
          brokeMode: broke,
          includeUnconfirmedPrices: unconfirmed,
          hostLabel: hostLabel.trim() || "You",
          hostInterests: interests,
          hostMood: mood,
          ageConfirmed: true,
        }),
      });
      const data = (await res.json()) as {
        shareToken?: string;
        hostToken?: string;
        hostParticipantToken?: string | null;
        error?: string;
      };
      if (!res.ok || !data.shareToken) throw new Error(data.error ?? "Could not record the mix.");
      planSession.setHostToken(data.shareToken, data.hostToken ?? null);
      if (data.hostParticipantToken) planSession.setParticipantToken(data.shareToken, data.hostParticipantToken);
      // Let the reels spin a beat — it's the fun part.
      await new Promise((r) => setTimeout(r, Math.max(0, 1300 - (Date.now() - started))));
      sfx("chime");
      router.push(groupSize === 1 ? `/plan/${data.shareToken}/results` : `/plan/${data.shareToken}`);
    } catch (err) {
      setRecording(false);
      sfx("error");
      toast({ title: "Tape jammed", body: err instanceof Error ? err.message : "Try again.", tone: "danger", emoji: "📼" });
    }
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-8">
        <TapeProgress step={step} total={STEP_TITLES.length} />

        <div className="relative mt-8 min-h-[460px]">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.section
              key={step}
              custom={dir}
              initial={{ opacity: 0, x: dir * 60, rotate: dir * 1.5 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              exit={{ opacity: 0, x: dir * -60, rotate: dir * -1.5 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
            >
              <p className="font-mono text-xs uppercase tracking-widest text-magenta">Track {String(step + 1).padStart(2, "0")}</p>
              <h1 className="mt-1 text-4xl font-extrabold sm:text-5xl">{STEP_TITLES[step]}</h1>

              {step === 0 && (
                <div className="mt-8 space-y-8">
                  <div>
                    <p className="text-fog">How many people, including you?</p>
                    <div className="mt-4 flex items-center gap-4">
                      <DeckButton variant="ghost" aria-label="Fewer people" sound="click" onClick={() => setGroupSize((g) => Math.max(1, g - 1))}>
                        −
                      </DeckButton>
                      <motion.span key={groupSize} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="w-20 text-center font-display text-6xl font-extrabold">
                        {groupSize}
                      </motion.span>
                      <DeckButton variant="ghost" aria-label="More people" sound="click" onClick={() => setGroupSize((g) => Math.min(12, g + 1))}>
                        +
                      </DeckButton>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-1.5" aria-hidden>
                      {Array.from({ length: groupSize }, (_, i) => (
                        <motion.span
                          key={i}
                          initial={{ scale: 0, rotate: -30 }}
                          animate={{ scale: 1, rotate: 0 }}
                          className="flex h-10 w-10 items-center justify-center rounded-full text-lg"
                          style={{ backgroundColor: ["#ff4f8b", "#ff8a3d", "#c9f25d", "#5ce1e6", "#9b7bff"][i % 5] }}
                        >
                          {i === 0 ? "🎧" : "🙂"}
                        </motion.span>
                      ))}
                    </div>
                    {groupSize === 1 && <p className="hand mt-3 text-2xl text-lime">a solo mixtape. respect.</p>}
                  </div>
                  <label className="block">
                    <span className="text-fog">What should your friends call you?</span>
                    <input
                      value={hostLabel}
                      onChange={(e) => setHostLabel(e.target.value)}
                      maxLength={40}
                      placeholder="e.g. Sunny"
                      className="mt-2 w-full rounded-2xl border-2 border-night-line bg-night-2 px-4 py-3 text-lg outline-none focus:border-magenta"
                    />
                  </label>
                </div>
              )}

              {step === 1 && (
                <div className="mt-8 space-y-8">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { v: "local" as const, t: "In the city", s: "Side A · a few hours", e: "🏙" },
                      { v: "day_trip" as const, t: "Road trip", s: "Side B · out of town", e: "🛣" },
                    ].map((o) => (
                      <button
                        key={o.v}
                        type="button"
                        aria-pressed={scope === o.v}
                        onClick={() => {
                          sfx("key");
                          setScope(o.v);
                          setDuration(o.v === "local" ? 180 : 600);
                        }}
                        className={`deck-key rounded-2xl p-4 text-left ${scope === o.v ? "bg-paper text-ink" : "bg-night-2 text-paper"}`}
                      >
                        <span className="text-3xl" aria-hidden>
                          {o.e}
                        </span>
                        <span className="mt-2 block font-display text-xl font-bold">{o.t}</span>
                        <span className="text-sm opacity-70">{o.s}</span>
                      </button>
                    ))}
                  </div>
                  <div>
                    <p className="text-fog">Where is everyone starting from?</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {HYDERABAD_LOCALITIES.map((l) => (
                        <Chip key={l.id} selected={localityId === l.id} onToggle={() => setLocalityId(localityId === l.id ? null : l.id)} emoji="📍" tone="cyan">
                          {l.name}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  {scope === "local" && (
                    <>
                      <div>
                        <p className="text-fog">Getting around by</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {TRAVEL_MODES.map((m) => (
                            <Chip key={m.id} selected={travelMode === m.id} onToggle={() => setTravelMode(m.id)} emoji={m.emoji} tone="lime">
                              {m.label}
                            </Chip>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-fog">Longest you&apos;ll travel</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {[20, 30, 45, 60, 90].map((m) => (
                            <Chip key={m} selected={maxTravel === m} onToggle={() => setMaxTravel(m)} tone="tangerine">
                              {m} min
                            </Chip>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="mt-8 space-y-8">
                  <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
                    {days.map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        aria-pressed={dateKey === d.key}
                        onClick={() => {
                          sfx("click");
                          setDateKey(d.key);
                        }}
                        className={`deck-key min-w-20 shrink-0 rounded-2xl px-3 py-3 text-center ${dateKey === d.key ? "bg-magenta text-night" : "bg-night-2"}`}
                      >
                        <span className="block font-display font-bold">{d.label}</span>
                        <span className="text-xs opacity-75">{d.sub}</span>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {TIME_SLOTS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={slotPast(t.id)}
                        aria-pressed={time === t.id}
                        onClick={() => {
                          sfx("click");
                          setTime(t.id);
                        }}
                        className={`deck-key rounded-2xl p-3 text-left ${time === t.id ? "bg-paper text-ink" : "bg-night-2"}`}
                      >
                        <span className="text-2xl" aria-hidden>
                          {t.emoji}
                        </span>
                        <span className="mt-1 block font-bold">{t.label}</span>
                        <span className="font-mono text-xs opacity-70">from {t.id}</span>
                      </button>
                    ))}
                  </div>
                  <div>
                    <p className="text-fog">How long have you got?</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {durations.map((d) => (
                        <Chip key={d.v} selected={duration === d.v} onToggle={() => setDuration(d.v)} tone="lime">
                          {d.l}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="mt-8 space-y-6">
                  <motion.div
                    animate={{ rotateY: broke ? 180 : 0 }}
                    transition={{ type: "spring", stiffness: 80, damping: 12 }}
                    style={{ transformStyle: "preserve-3d" }}
                    className="mx-auto max-w-xs"
                  >
                    <div style={{ transform: broke ? "rotateY(180deg)" : undefined }}>
                      <Cassette label={broke ? "broke mode" : "the budget"} sublabel={broke ? "B-side" : "side A"} side={broke ? "B" : "A"} tone={broke ? "tangerine" : "magenta"} className="w-full" />
                    </div>
                  </motion.div>
                  <div className="panel p-5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-fog">{budgetMode === "per_person" ? "Per person" : "For the whole group"}</span>
                      <motion.span key={budget} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-5xl font-extrabold">
                        {budget === 0 ? "Free only" : `₹${budget.toLocaleString("en-IN")}`}
                      </motion.span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={budgetMode === "per_person" ? 3000 : 20000}
                      step={budgetMode === "per_person" ? 50 : 250}
                      value={budget}
                      onChange={(e) => {
                        setBudget(Number(e.target.value));
                        sfx("tick");
                      }}
                      aria-label="Budget"
                      className="mt-4 w-full accent-magenta"
                    />
                    <div className="mt-4 flex gap-2">
                      {(["per_person", "group_total"] as const).map((m) => (
                        <Chip key={m} selected={budgetMode === m} onToggle={() => { setBudgetMode(m); setBudget(m === "per_person" ? 500 : 2000); }} tone="cyan">
                          {m === "per_person" ? "Per person" : "Group total"}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <Switch
                    checked={broke}
                    onChange={(v) => {
                      setBroke(v);
                      if (v) {
                        sfx("rewind");
                        if (budgetMode === "per_person" && budget > 300) setBudget(300);
                        toast({ title: "Flipped to the B-side", body: "Free & cheap plans play first.", emoji: "📼", tone: "tangerine", silent: true });
                      }
                    }}
                    label="Broke Mode"
                    hint="Free and cheap first. Unknown prices never count as free."
                  />
                  <Switch checked={transportIncluded} onChange={setTransportIncluded} label="Budget includes getting there" hint="Count autos & tickets inside the budget." />
                  <Switch checked={unconfirmed} onChange={setUnconfirmed} label="Show places with unconfirmed prices" hint="They'll be clearly marked." />
                </div>
              )}

              {step === 4 && (
                <div className="mt-8 space-y-8">
                  <div>
                    <p className="text-fog">Pick up to 5 things you&apos;re into. Your friends add theirs next.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {INTEREST_TAGS.map((t) => (
                        <Chip
                          key={t.id}
                          selected={interests.includes(t.id)}
                          disabled={interests.length >= 5}
                          emoji={TAG_EMOJI[t.id]}
                          onToggle={() => setInterests((prev) => (prev.includes(t.id) ? prev.filter((x) => x !== t.id) : [...prev, t.id]))}
                        >
                          {t.label.en}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-fog">Today&apos;s mood</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {MOOD_OPTIONS.map((m) => (
                        <Chip key={m.id} selected={mood === m.id} onToggle={() => setMood(mood === m.id ? null : m.id)} emoji={MOOD_EMOJI[m.id]} tone="lime">
                          {m.label.en}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-night-line bg-night-2 p-4">
                    <input type="checkbox" checked={adult} onChange={(e) => { setAdult(e.target.checked); sfx("click"); }} className="mt-1 h-5 w-5 accent-lime" />
                    <span>
                      I&apos;m <strong>18 or older</strong>. Rally is for adults only.
                    </span>
                  </label>
                </div>
              )}
            </motion.section>
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, x: [0, -6, 6, -3, 0] }}
              exit={{ opacity: 0 }}
              className="mb-4 rounded-xl bg-danger/15 px-4 py-3 font-semibold text-danger"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>

        <div className="flex items-center justify-between gap-3">
          <DeckButton variant="ghost" onClick={() => go(-1)} disabled={step === 0} sound="none">
            ◀◀ Back
          </DeckButton>
          {step < STEP_TITLES.length - 1 ? (
            <DeckButton onClick={() => go(1)} sound="none">
              Next ▶
            </DeckButton>
          ) : (
            <DeckButton onClick={record} disabled={recording} sound="none" className="text-lg">
              <span className="h-3 w-3 animate-rec rounded-full bg-night" aria-hidden /> Press record
            </DeckButton>
          )}
        </div>
      </main>

      <AnimatePresence>
        {recording && (
          <motion.div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-night/95 px-6 text-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="status"
          >
            <motion.div initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} className="w-72">
              <Cassette label={hostLabel.trim() ? `${hostLabel.trim()}'s mix` : "your mix"} sublabel="rec" speed={4} tone={broke ? "tangerine" : "magenta"} className="w-full" />
            </motion.div>
            <Sticker tone="magenta" rotate={-2}>
              <span className="h-2 w-2 animate-rec rounded-full bg-night" /> Recording
            </Sticker>
            <p className="hand text-3xl text-paper">laying down the first track…</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
