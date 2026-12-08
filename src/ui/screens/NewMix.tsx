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
import { LOCALE, type MessageKey, useI18n } from "../i18n";
import { useSound } from "../sound/SoundProvider";
import { useToast } from "../Toasts";

const STEP_TITLES: MessageKey[] = ["new.step0", "new.step1", "new.step2", "new.step3", "new.step4"];

const TIME_SLOTS = [
  { id: "09:00", label: "new.morning" as MessageKey, emoji: "🌤" },
  { id: "13:00", label: "new.afternoon" as MessageKey, emoji: "☀️" },
  { id: "17:00", label: "new.evening" as MessageKey, emoji: "🌇" },
  { id: "20:00", label: "new.night" as MessageKey, emoji: "🌙" },
];

function istDateKey(d: Date): string {
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

function nextDays(n: number) {
  const out: Array<{ key: string; index: number; date: Date }> = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const date = new Date(now.getTime() + i * 86_400_000);
    out.push({ key: istDateKey(date), index: i, date });
  }
  return out;
}


function TapeProgress({ step, total }: { step: number; total: number }) {
  const { t } = useI18n();
  const p = step / (total - 1);
  return (
    <div className="flex items-center gap-3" aria-label={t("new.stepOf", { n: step + 1, total })}>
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
  const { t, label, lang } = useI18n();
  const days = useMemo(() => nextDays(7), []);
  const dayLabel = (d: { index: number; date: Date }) =>
    d.index === 0
      ? t("new.today")
      : d.index === 1
        ? t("new.tomorrow")
        : d.date.toLocaleDateString(LOCALE[lang], { weekday: "short", timeZone: "Asia/Kolkata" });
  const daySub = (d: { date: Date }) =>
    d.date.toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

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
  const [rainPlan, setRainPlan] = useState(false);
  const [interests, setInterests] = useState<string[]>([]);
  const [mood, setMood] = useState<string | null>(null);
  const [adult, setAdult] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locality = HYDERABAD_LOCALITIES.find((l) => l.id === localityId);
  const durations =
    scope === "local"
      ? [
          { v: 120, l: t("new.hrs", { n: 2 }) },
          { v: 180, l: t("new.hrs", { n: 3 }) },
          { v: 240, l: t("new.hrs", { n: 4 }) },
          { v: 360, l: t("new.hrs", { n: 6 }) },
          { v: 480, l: t("new.allDay") },
        ]
      : [
          { v: 600, l: t("new.dayTrip") },
          { v: 1440, l: t("new.oneNight") },
          { v: 2880, l: t("new.twoNights") },
        ];

  const todayKey = days[0]!.key;
  const nowIstHour = new Date(Date.now() + 5.5 * 3600_000).getUTCHours();
  const slotPast = (slot: string) => dateKey === todayKey && Number(slot.slice(0, 2)) <= nowIstHour;

  function canAdvance(): string | null {
    if (step === 1 && !localityId) return t("new.errPlace");
    if (step === 2 && slotPast(time)) return t("new.errPast");
    if (step === 4 && interests.length === 0) return t("new.errInterest");
    if (step === 4 && !adult) return t("common.adultError");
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
          rainPlan,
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
      toast({ title: t("new.jammed"), body: err instanceof Error ? err.message : t("new.tryAgain"), tone: "danger", emoji: "📼" });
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
              <p className="font-mono text-xs uppercase tracking-widest text-magenta">{t("new.track", { n: String(step + 1).padStart(2, "0") })}</p>
              <h1 className="mt-1 text-4xl font-extrabold sm:text-5xl">{t(STEP_TITLES[step]!)}</h1>

              {step === 0 && (
                <div className="mt-8 space-y-8">
                  <div>
                    <p className="text-fog">{t("new.howMany")}</p>
                    <div className="mt-4 flex items-center gap-4">
                      <DeckButton variant="ghost" aria-label={t("new.fewer")} sound="click" onClick={() => setGroupSize((g) => Math.max(1, g - 1))}>
                        −
                      </DeckButton>
                      <motion.span key={groupSize} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="w-20 text-center font-display text-6xl font-extrabold">
                        {groupSize}
                      </motion.span>
                      <DeckButton variant="ghost" aria-label={t("new.more")} sound="click" onClick={() => setGroupSize((g) => Math.min(12, g + 1))}>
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
                    {groupSize === 1 && <p className="hand mt-3 text-2xl text-lime">{t("new.solo")}</p>}
                  </div>
                  <label className="block">
                    <span className="text-fog">{t("new.callYou")}</span>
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
                      { v: "local" as const, t: t("new.inCity"), s: t("new.inCitySub"), e: "🏙" },
                      { v: "day_trip" as const, t: t("new.roadTrip"), s: t("new.roadTripSub"), e: "🛣" },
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
                    <p className="text-fog">{t("new.startFrom")}</p>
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
                        <p className="text-fog">{t("new.gettingAround")}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {TRAVEL_MODES.map((m) => (
                            <Chip key={m.id} selected={travelMode === m.id} onToggle={() => setTravelMode(m.id)} emoji={m.emoji} tone="lime">
                              {t(`travel.${m.id}` as MessageKey)}
                            </Chip>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-fog">{t("new.maxTravel")}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {[20, 30, 45, 60, 90].map((m) => (
                            <Chip key={m} selected={maxTravel === m} onToggle={() => setMaxTravel(m)} tone="tangerine">
                              {t("new.minutes", { n: m })}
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
                        <span className="block font-display font-bold">{dayLabel(d)}</span>
                        <span className="text-xs opacity-75">{daySub(d)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={slotPast(slot.id)}
                        aria-pressed={time === slot.id}
                        onClick={() => {
                          sfx("click");
                          setTime(slot.id);
                        }}
                        className={`deck-key rounded-2xl p-3 text-left ${time === slot.id ? "bg-paper text-ink" : "bg-night-2"}`}
                      >
                        <span className="text-2xl" aria-hidden>
                          {slot.emoji}
                        </span>
                        <span className="mt-1 block font-bold">{t(slot.label)}</span>
                        <span className="font-mono text-xs opacity-70">{t("new.from", { t: slot.id })}</span>
                      </button>
                    ))}
                  </div>
                  <div>
                    <p className="text-fog">{t("new.howLong")}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {durations.map((d) => (
                        <Chip key={d.v} selected={duration === d.v} onToggle={() => setDuration(d.v)} tone="lime">
                          {d.l}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <Switch checked={rainPlan} onChange={setRainPlan} label={t("new.rain")} hint={t("new.rainHint")} />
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
                      <span className="text-fog">{budgetMode === "per_person" ? t("new.perPerson") : t("new.wholeGroup")}</span>
                      <motion.span key={budget} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-5xl font-extrabold">
                        {budget === 0 ? t("new.freeOnly") : `₹${budget.toLocaleString("en-IN")}`}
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
                      aria-label={t("new.budget")}
                      className="mt-4 w-full accent-magenta"
                    />
                    <div className="mt-4 flex gap-2">
                      {(["per_person", "group_total"] as const).map((m) => (
                        <Chip key={m} selected={budgetMode === m} onToggle={() => { setBudgetMode(m); setBudget(m === "per_person" ? 500 : 2000); }} tone="cyan">
                          {m === "per_person" ? t("new.perPerson") : t("new.groupTotal")}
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
                        toast({ title: t("new.brokeToast"), body: t("new.brokeToastBody"), emoji: "📼", tone: "tangerine", silent: true });
                      }
                    }}
                    label={t("new.broke")}
                    hint={t("new.brokeHint")}
                  />
                  <Switch checked={transportIncluded} onChange={setTransportIncluded} label={t("new.transport")} hint={t("new.transportHint")} />
                  <Switch checked={unconfirmed} onChange={setUnconfirmed} label={t("new.unconfirmed")} hint={t("new.unconfirmedHint")} />
                </div>
              )}

              {step === 4 && (
                <div className="mt-8 space-y-8">
                  <div>
                    <p className="text-fog">{t("new.pickInterests")}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {INTEREST_TAGS.map((tag) => (
                        <Chip
                          key={tag.id}
                          selected={interests.includes(tag.id)}
                          disabled={interests.length >= 5}
                          emoji={TAG_EMOJI[tag.id]}
                          onToggle={() => setInterests((prev) => (prev.includes(tag.id) ? prev.filter((x) => x !== tag.id) : [...prev, tag.id]))}
                        >
                          {label(tag.label)}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-fog">{t("new.mood")}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {MOOD_OPTIONS.map((m) => (
                        <Chip key={m.id} selected={mood === m.id} onToggle={() => setMood(mood === m.id ? null : m.id)} emoji={MOOD_EMOJI[m.id]} tone="lime">
                          {label(m.label)}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-night-line bg-night-2 p-4">
                    <input type="checkbox" checked={adult} onChange={(e) => { setAdult(e.target.checked); sfx("click"); }} className="mt-1 h-5 w-5 accent-lime" />
                    <span>{t("common.adult")}</span>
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
            {t("common.back")}
          </DeckButton>
          {step < STEP_TITLES.length - 1 ? (
            <DeckButton onClick={() => go(1)} sound="none">
              {t("common.next")}
            </DeckButton>
          ) : (
            <DeckButton onClick={record} disabled={recording} sound="none" className="text-lg">
              <span className="h-3 w-3 animate-rec rounded-full bg-night" aria-hidden /> {t("new.record")}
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
              <span className="h-2 w-2 animate-rec rounded-full bg-night" /> {t("new.recording")}
            </Sticker>
            <p className="hand text-3xl text-paper">{t("new.firstTrack")}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
