"use client";

import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, Heart, ImageIcon, Info, RotateCcw, SkipForward } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { seedPoint } from "@/content/geo";
import { HYDERABAD_LOCALITIES } from "@/content/taxonomy";
import { planSession } from "@/lib/client-session";
import { Cassette } from "../Cassette";
import { Footer, Header, Modal } from "../Chrome";
import { useConfetti } from "../Confetti";
import { DeckButton, DeckLink, Sticker } from "../controls";
import { FitEqualizer, bandLevel } from "../Equalizer";
import {
  CATEGORY_EMOJI,
  formatWhen,
  freshnessBadge,
  TRAVEL_MODES,
  trackNo,
} from "../content";
import { LOCALE, type MessageKey, useI18n } from "../i18n";
import { useSound } from "../sound/SoundProvider";
import { useToast } from "../Toasts";

// Leaflet + tiles load only when someone opens the map.
const MixMap = dynamic(() => import("../MixMap").then((m) => m.MixMap), { ssr: false });

interface Activity {
  id: string;
  lat?: number | null;
  lng?: number | null;
  imageUrl?: string | null;
  imageCredit?: string | null;
  imageLicense?: string | null;
  imageSourceUrl?: string | null;
  imageGallery?: string[] | null;
  kind: string;
  title: string;
  shortSummary: string;
  categoryId: string;
  localityName: string | null;
  destinationName: string | null;
  recurringScheduleText: string | null;
  durationMinutes: number | null;
  approxTravelMinutes: number | null;
  travelEstimateSource: string | null;
  ageNote: string | null;
  indoorOutdoor: string | null;
  bookingRequired: boolean | null;
  officialUrl: string;
  sourceName: string;
  sourceAttribution: string;
  permissionStatus: string;
  dataStatus: string;
  checkedAt: string;
}

interface Ranked {
  activity: Activity;
  cost: { displayLabel: string; uncertaintyNote: string | null; status: string };
  participantFits: Array<{ participantId: string; displayLabel: string; score: number; band: string }>;
  fitPills: string[];
  whyItFits: string;
  tradeOff: string;
  unknowns: string[];
}

interface Blocker {
  code: string;
  label: string;
  eliminatedCount: number;
  relaxActionLabel: string;
}

interface MixResponse {
  featured: Ranked | null;
  alternates: Ranked[];
  needsConfirmation: Ranked[];
  blockers: Blocker[];
  coverageNote: string;
  reactionCounts: Record<string, { like: number; not_for_us: number }>;
  constraints: {
    originLocalityId?: string | null;
    originLabel: string;
    outingStart: string;
    travelMode: string;
    budgetAmountPaise: number;
    maxTravelMinutes: number;
    durationMinutes: number;
    brokeMode: boolean;
    rainPlan?: boolean;
    groupSize: number;
  };
  participantCount: number;
}

type Vote = "like" | "not_for_us";

/** A place photo with its required credit (author · licence), linked to the original. */
function PlacePhoto({ a, className = "", gallery = false }: { a: Activity; className?: string; gallery?: boolean }) {
  const { t } = useI18n();
  const photos = a.imageUrl ? [a.imageUrl, ...(a.imageGallery ?? []).filter((u) => u !== a.imageUrl)] : [];
  const [shown, setShown] = useState(0);
  if (photos.length === 0) return null;
  const src = photos[Math.min(shown, photos.length - 1)];
  return (
    <div className={gallery ? "mt-4" : ""}>
      <figure className={`relative overflow-hidden rounded-2xl bg-night-3 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small self-hosted photos; next/image adds nothing here */}
        <img src={src} alt={a.title} loading="lazy" className="h-full w-full object-cover" />
        {a.imageCredit && (
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pb-1.5 pt-6 text-[11px] text-white">
            {a.imageSourceUrl ? (
              <a href={a.imageSourceUrl} target="_blank" rel="noreferrer noopener" className="underline-offset-2 hover:underline">
                {t("photo.credit", { credit: a.imageCredit, license: a.imageLicense ?? "" })}
              </a>
            ) : (
              // Venue's own photo: just the venue name
              a.imageCredit
            )}
          </figcaption>
        )}
      </figure>
      {gallery && photos.length > 1 && (
        <div className="mt-2 flex gap-2" role="group" aria-label={t("photo.more")}>
          {photos.map((u, i) => (
            <button
              key={u}
              type="button"
              aria-pressed={i === shown}
              aria-label={t("photo.n", { n: i + 1, total: photos.length })}
              onClick={() => setShown(i)}
              className={`h-14 w-20 overflow-hidden rounded-lg ring-2 ${i === shown ? "ring-magenta" : "ring-transparent opacity-70 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small self-hosted thumbnail */}
              <img src={u} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Fits({ r, size }: { r: Ranked; size: "sm" | "md" }) {
  return (
    <FitEqualizer
      size={size}
      fits={r.participantFits.map((f) => ({ name: f.displayLabel, band: f.band, level: bandLevel(f.band, f.score) }))}
    />
  );
}

function FreshBadge({ a }: { a: Activity }) {
  const f = freshnessBadge(a.dataStatus, a.permissionStatus);
  const { t } = useI18n();
  const key: MessageKey =
    f.label === "Demo data" ? "fresh.demo" : f.label === "Checked" ? "fresh.checked" : f.label === "Listed by source" ? "fresh.listed" : "fresh.needs";
  return (
    <Sticker tone={f.tone} rotate={-2}>
      {t(key)}
    </Sticker>
  );
}

function VoteButtons({
  id,
  counts,
  mine,
  onVote,
  dark,
}: {
  id: string;
  counts?: { like: number; not_for_us: number };
  mine?: Vote;
  onVote: (id: string, v: Vote) => void;
  dark?: boolean;
}) {
  const { t } = useI18n();
  const base = dark ? "bg-night-3 text-paper" : "bg-paper-2 text-ink";
  return (
    <div className="flex gap-2">
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        aria-pressed={mine === "like"}
        onClick={() => onVote(id, "like")}
        className={`deck-key inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 font-bold ${mine === "like" ? "bg-magenta text-night" : base}`}
      >
        <Heart className={`h-4 w-4 ${mine === "like" ? "fill-current" : ""}`} /> {t("mix.onRepeat")}
        {counts?.like ? <span className="font-mono text-xs">×{counts.like}</span> : null}
      </motion.button>
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        aria-pressed={mine === "not_for_us"}
        onClick={() => onVote(id, "not_for_us")}
        className={`deck-key inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 font-bold ${mine === "not_for_us" ? "bg-tangerine text-night" : base}`}
      >
        <SkipForward className="h-4 w-4" /> {t("mix.skip")}
        {counts?.not_for_us ? <span className="font-mono text-xs">×{counts.not_for_us}</span> : null}
      </motion.button>
    </div>
  );
}

function ReportForm({ activityId, onDone }: { activityId: string; onDone: () => void }) {
  const { toast } = useToast();
  const { t } = useI18n();
  const [field, setField] = useState("price");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    const res = await fetch("/api/catalog/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activityId, fieldName: field, note: note.trim() || null }),
    });
    setBusy(false);
    if (res.ok) {
      toast({ title: t("mix.thanks"), emoji: "🛠", tone: "lime" });
      onDone();
    } else toast({ title: t("mix.errSend"), tone: "danger", emoji: "📼" });
  }
  return (
    <div className="mt-6 rounded-2xl bg-paper-2 p-4">
      <p className="font-display text-lg font-bold">{t("mix.wrongHere")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          ["price", t("mix.rPrice")],
          ["hours", t("mix.rHours")],
          ["closed", t("mix.rClosed")],
          ["age_rule", t("mix.rAge")],
          ["link", t("mix.rLink")],
          ["other", t("mix.rOther")],
        ].map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={field === v}
            onClick={() => setField(v!)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${field === v ? "bg-ink text-paper" : "bg-paper text-ink"}`}
          >
            {l}
          </button>
        ))}
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={300}
        placeholder={t("mix.whatSaw")}
        className="mt-3 w-full rounded-xl border-2 border-paper-line bg-paper px-3 py-2 outline-none focus:border-magenta"
      />
      <div className="mt-3">
        <DeckButton variant="primary" onClick={send} disabled={busy} sound="click" className="!min-h-10 text-sm">
          {t("mix.sendReport")}
        </DeckButton>
      </div>
    </div>
  );
}

export function Mix({ shareToken }: { shareToken: string }) {
  const { sfx } = useSound();
  const { toast } = useToast();
  const { t, lang } = useI18n();
  const when = (iso: string) => formatWhen(iso, LOCALE[lang]);
  const day = (iso: string | Date) => new Date(iso).toLocaleDateString(LOCALE[lang]);
  const travel = (minutes: number | null, source: string | null, mode: string) => {
    if (minutes === null) return t("mix.travelUnknown");
    const how = t(`travel.${TRAVEL_MODES.some((m) => m.id === mode) ? mode : "cab_auto"}` as MessageKey);
    return t("mix.travelBy", { approx: source === "distance_estimate" ? "~" : "", n: minutes, how: lang === "en" ? how.toLowerCase() : how });
  };
  const sourceNote = (source: string | null) =>
    source === "distance_estimate" ? t("mix.srcDistance") : source === "road_network_osm" ? t("mix.srcRoad") : source === "gtfs_hmrl_tgsrtc" ? t("mix.srcGtfs") : null;
  const confetti = useConfetti();
  const [data, setData] = useState<MixResponse | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [detail, setDetail] = useState<Ranked | null>(null);
  const [reporting, setReporting] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [votes, setVotes] = useState<Record<string, Vote>>({});
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const celebrated = useRef(false);
  const votesKey = `rally_votes_${shareToken}`;

  const load = useCallback(async () => {
    const res = await fetch(`/api/plans/${shareToken}/recommendations`, { method: "POST", cache: "no-store" });
    if (res.status === 404) return setState("missing");
    if (!res.ok) {
      toast({ title: t("mix.errMix"), body: t("mix.tryMoment"), tone: "danger", emoji: "📼" });
      return;
    }
    const json = (await res.json()) as MixResponse;
    setData(json);
    setState("ready");
    if (json.featured && !celebrated.current) {
      celebrated.current = true;
      setTimeout(() => {
        confetti({ y: window.innerHeight * 0.3 });
        sfx("chime");
      }, 450);
    }
  }, [shareToken, toast, confetti, sfx, t]);

  useEffect(() => {
    setHostToken(planSession.getHostToken(shareToken));
    setHasToken(Boolean(planSession.getParticipantToken(shareToken)));
    try {
      setVotes(JSON.parse(localStorage.getItem(votesKey) ?? "{}") as Record<string, Vote>);
    } catch {
      /* ignore */
    }
    void load();
  }, [shareToken, load, votesKey]);

  async function vote(activityId: string, value: Vote) {
    const token = planSession.getParticipantToken(shareToken);
    if (!token) {
      sfx("error");
      toast({ title: t("mix.trackFirst"), body: t("mix.votesPerPerson"), emoji: "🎙", tone: "tangerine", silent: true });
      return;
    }
    sfx(value === "like" ? "pop" : "skip");
    const next = { ...votes, [activityId]: value };
    setVotes(next);
    localStorage.setItem(votesKey, JSON.stringify(next));
    const res = await fetch(`/api/plans/${shareToken}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-participant-token": token },
      body: JSON.stringify({ activityId, value }),
    });
    if (res.ok) {
      if (value === "like") confetti({ count: 24, y: window.innerHeight * 0.6 });
      void load();
    }
  }

  async function relax(b: Blocker) {
    if (!data || !hostToken) return;
    const patch: Record<string, unknown> = {};
    if (b.code === "budget") patch.budgetAmountPaise = data.constraints.budgetAmountPaise + 30000;
    else if (b.code === "travel_time") patch.maxTravelMinutes = Math.min(480, data.constraints.maxTravelMinutes + 25);
    else if (b.code === "duration") patch.durationMinutes = Math.min(2880, data.constraints.durationMinutes + 120);
    else if (b.code === "unconfirmed_price") patch.includeUnconfirmedPrices = true;
    else if (b.code === "weather") patch.rainPlan = false;
    else return;
    sfx("rewind");
    const res = await fetch(`/api/plans/${shareToken}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-host-token": hostToken },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      celebrated.current = false;
      await load();
    }
  }

  const [picturing, setPicturing] = useState(false);
  /** Story-sized picture of the plan: share it where supported, else download it. */
  async function sharePicture() {
    if (picturing) return;
    setPicturing(true);
    try {
      const res = await fetch(`/api/plans/${shareToken}/card`);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], "rally-plan.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: t("mix.pictureTitle") });
        } catch {
          // closed the share sheet: nothing to do
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "rally-plan.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast({ title: t("mix.pictureSaved"), emoji: "🖼", tone: "lime", silent: true });
    } catch {
      toast({ title: t("mix.pictureFailed"), emoji: "⚠️", tone: "tangerine", silent: true });
    } finally {
      setPicturing(false);
    }
  }

  async function share() {
    const url = `${window.location.origin}/plan/${shareToken}/results`;
    if (navigator.share) {
      try {
        await navigator.share({ title: t("mix.shareTitle"), text: t("mix.shareText"), url });
        return;
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard.writeText(url);
    toast({ title: t("mix.copied"), emoji: "🔗", tone: "lime" });
  }

  if (state === "missing") {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-lg px-4 py-20 text-center">
          <div className="mx-auto w-64 -rotate-6">
            <Cassette label="tape eaten" sublabel="404" spinning={false} tone="violet" className="w-full" />
          </div>
          <h1 className="mt-8 text-4xl font-extrabold">{t("lobby.eaten")}</h1>
          <p className="mt-3 text-fog">{t("mix.expired")}</p>
          <div className="mt-8 flex justify-center">
            <DeckLink href="/new">{t("lobby.newMix")}</DeckLink>
          </div>
        </main>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <Header />
        <main className="flex min-h-[70vh] flex-col items-center justify-center gap-6">
          <div className="w-64">
            <Cassette label="mixing" sublabel="…" speed={5} className="w-full" />
          </div>
          <p className="hand text-3xl">{t("mix.rewinding")}</p>
        </main>
      </>
    );
  }

  const c = data.constraints;
  const from = HYDERABAD_LOCALITIES.find((l) => l.id === c.originLocalityId)?.name ?? c.originLabel;
  const tracks = [data.featured, ...data.alternates].filter(Boolean) as Ranked[];
  const f = data.featured;
  // Group favourite: most hearts (net of skips), once at least two people loved it.
  const crowd = tracks
    .map((r, i) => ({ r, i, c: data.reactionCounts[r.activity.id] ?? { like: 0, not_for_us: 0 } }))
    .filter((x) => x.c.like >= 2)
    .sort((x, y) => y.c.like - y.c.not_for_us - (x.c.like - x.c.not_for_us) || x.i - y.i)[0];

  return (
    <>
      <Header
        right={
          <Link href={`/plan/${shareToken}`} className="hidden font-semibold text-fog hover:text-paper sm:inline">
            {t("mix.lobby")}
          </Link>
        }
      />
      <main className="mx-auto max-w-6xl px-4 pb-10 pt-8">
        {/* NOW PLAYING */}
        <section className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Sticker tone="lime">{t("mix.nowPlaying")}</Sticker>
            <h1 className="mt-4 text-5xl font-extrabold sm:text-7xl">{t("mix.title")}</h1>
            <p className="mt-3 text-lg text-fog">
              {t("mix.mixedFor", { n: data.participantCount, who: data.participantCount === 1 ? t("mix.person") : t("mix.friends"), place: from, when: when(c.outingStart) })}
              {c.brokeMode && t("mix.bside")}
            </p>
            {c.rainPlan && <Sticker tone="cyan" className="mt-3">{t("mix.rainPlan")}</Sticker>}
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                (f
                  ? t("mix.waMsg", { when: when(c.outingStart), top: f.activity.title }) +
                    (tracks.length > 2 ? t("mix.waMore", { n: tracks.length - 1 }) : tracks.length === 2 ? t("mix.waMoreOne") : "") +
                    t("mix.waVote")
                  : t("mix.waPlain")) + `${typeof window === "undefined" ? "" : window.location.origin}/plan/${shareToken}/results`,
              )}`}
              target="_blank"
              rel="noreferrer noopener"
              onClick={() => sfx("pop")}
              className="deck-key inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[#25d366] px-5 font-display font-bold text-night"
            >
              💬 WhatsApp
            </a>
            <DeckButton variant="ghost" sound="click" onClick={() => void sharePicture()} disabled={picturing}>
              <ImageIcon className="h-4 w-4" /> {picturing ? t("mix.pictureMaking") : t("mix.picture")}
            </DeckButton>
            <DeckButton
              variant="ghost"
              sound="rewind"
              onClick={() => {
                celebrated.current = false;
                void load();
              }}
            >
              <RotateCcw className="h-4 w-4" /> {t("mix.remix")}
            </DeckButton>
            <DeckButton variant="paper" sound="click" onClick={share}>
              {t("mix.share")}
            </DeckButton>
          </div>
        </section>

        {!hasToken && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-tangerine/15 px-5 py-4">
            <p className="font-semibold text-tangerine">{t("mix.wantSay")}</p>
            <DeckLink href={`/plan/${shareToken}`} variant="primary" className="!min-h-10 text-sm">
              {t("mix.addMine")}
            </DeckLink>
          </motion.div>
        )}

        {crowd && (
          <motion.p
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl bg-magenta/15 px-5 py-4 font-semibold text-magenta"
          >
            <Heart className="h-5 w-5 fill-current" aria-hidden />
            {crowd.i === 0
              ? t("mix.crowdTop", { title: crowd.r.activity.title, n: crowd.c.like })
              : t("mix.crowdPick", { title: crowd.r.activity.title, n: crowd.c.like, track: trackNo(crowd.i + 1) })}
          </motion.p>
        )}

        {f ? (
          <>
            {/* TITLE TRACK */}
            <motion.article
              initial={{ y: 50, opacity: 0, rotate: -2 }}
              animate={{ y: 0, opacity: 1, rotate: -0.6 }}
              transition={{ type: "spring", stiffness: 90, damping: 14 }}
              className="jcard relative mt-10 grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.5fr_1fr]"
            >
              <div className="tape-strip absolute -top-3 left-1/2 h-7 w-36 -translate-x-1/2 rotate-2" aria-hidden />
              <div>
                <PlacePhoto a={f.activity} className="mb-6 aspect-[16/9] w-full" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-magenta-deep">{t("mix.titleTrack")}</span>
                  <FreshBadge a={f.activity} />
                </div>
                <h2 className="mt-3 text-4xl font-extrabold text-ink sm:text-5xl">
                  <span aria-hidden>{CATEGORY_EMOJI[f.activity.categoryId] ?? "✦"} </span>
                  {f.activity.title}
                </h2>
                <p className="mt-2 text-ink-soft">
                  {f.activity.localityName ?? f.activity.destinationName ?? "Hyderabad"}
                  {f.activity.recurringScheduleText && ` · ${f.activity.recurringScheduleText}`}
                </p>
                <p className="hand mt-5 text-2xl leading-snug text-ink">{f.whyItFits}</p>
                {f.tradeOff && !/^No major/i.test(f.tradeOff) && <p className="mt-2 text-sm text-ink-soft">{t("mix.tradeOff", { text: f.tradeOff })}</p>}
                <div className="mt-6 flex flex-wrap gap-2 text-sm text-ink">
                  <span className="rounded-full bg-paper-2 px-3 py-1.5 font-semibold">💸 {f.cost.displayLabel}</span>
                  <span className="rounded-full bg-paper-2 px-3 py-1.5 font-semibold" title={sourceNote(f.activity.travelEstimateSource) ?? undefined}>
                    🧭 {travel(f.activity.approxTravelMinutes, f.activity.travelEstimateSource, c.travelMode)}
                  </span>
                  {f.activity.durationMinutes && (
                    <span className="rounded-full bg-paper-2 px-3 py-1.5 font-semibold">⏱ {t("mix.hrsApprox", { n: Math.round(f.activity.durationMinutes / 60 * 10) / 10 })}</span>
                  )}
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <VoteButtons id={f.activity.id} counts={data.reactionCounts[f.activity.id]} mine={votes[f.activity.id]} onVote={vote} />
                  <button type="button" onClick={() => { sfx("click"); setDetail(f); }} className="inline-flex items-center gap-1 font-semibold text-ink underline">
                    <Info className="h-4 w-4" /> {t("mix.liner")}
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-5 self-start rounded-2xl bg-night p-6 text-paper">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-fog">{t("mix.levels")}</p>
                  <p className="mt-1 text-sm text-fog">{t("mix.fitsEach")}</p>
                </div>
                <Fits r={f} size="md" />
                <p className="text-xs text-fog">{t("mix.taller")}</p>
                <p className="text-xs text-fog">
                  {t("mix.checked", { date: day(f.activity.checkedAt) })} · {f.activity.sourceName}
                </p>
              </div>
            </motion.article>

            {/* MAP (opt-in) */}
            <section className="mt-8">
              <button
                type="button"
                aria-expanded={showMap}
                onClick={() => {
                  sfx("click");
                  setShowMap((v) => !v);
                }}
                className="deck-key inline-flex min-h-11 items-center rounded-2xl bg-night-3 px-4 font-display font-bold"
              >
                {showMap ? t("map.hide") : t("map.show")}
              </button>
              {showMap && (
                <div className="mt-4">
                  <MixMap
                    origin={seedPoint(c.originLocalityId ?? null)}
                    originLabel={from}
                    startLabel={t("map.start")}
                    picks={tracks
                      .map((r, i) => ({ n: i + 1, title: r.activity.title, lat: r.activity.lat ?? NaN, lng: r.activity.lng ?? NaN }))
                      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))}
                  />
                  <p className="mt-2 text-xs text-fog">{t("map.note")}</p>
                </div>
              )}
            </section>

            {/* TRACKLIST */}
            {tracks.length > 1 && (
              <section className="mt-16">
                <p className="font-mono text-xs uppercase tracking-widest text-cyan">{t("mix.restOfTape")}</p>
                <h2 className="mt-1 text-4xl font-extrabold">{t("mix.tracklist")}</h2>
                <ol className="mt-6 space-y-3">
                  {tracks.slice(1).map((r, i) => (
                    <motion.li
                      key={r.activity.id}
                      initial={{ opacity: 0, x: -30 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.06 }}
                      className="panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
                    >
                      <span className="font-mono text-2xl font-bold text-fog">{trackNo(i + 1)}</span>
                      {r.activity.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element -- small self-hosted thumbnail
                        <img src={r.activity.imageUrl} alt="" loading="lazy" className="h-16 w-24 shrink-0 rounded-xl object-cover" />
                      )}
                      <button type="button" onClick={() => { sfx("click"); setDetail(r); }} className="min-w-0 flex-1 text-left">
                        <span className="block font-display text-xl font-bold">
                          <span aria-hidden>{CATEGORY_EMOJI[r.activity.categoryId] ?? "✦"} </span>
                          {r.activity.title}
                        </span>
                        <span className="mt-1 block text-sm text-fog">
                          {r.activity.localityName ?? "Hyderabad"} · {r.cost.displayLabel} ·{" "}
                          {travel(r.activity.approxTravelMinutes, r.activity.travelEstimateSource, c.travelMode)}
                        </span>
                      </button>
                      <Fits r={r} size="sm" />
                      <VoteButtons id={r.activity.id} counts={data.reactionCounts[r.activity.id]} mine={votes[r.activity.id]} onVote={vote} dark />
                    </motion.li>
                  ))}
                </ol>
              </section>
            )}
          </>
        ) : (
          /* TAPE JAMMED */
          <motion.section
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="jcard mt-10 grid items-center gap-8 p-8 lg:grid-cols-[1fr_1.4fr]"
          >
            <motion.div animate={{ rotate: [-4, 4, -4] }} transition={{ duration: 0.4, repeat: 3 }} className="mx-auto w-64">
              <Cassette label="tape jammed" sublabel="!!" spinning={false} tone="tangerine" className="w-full" />
            </motion.div>
            <div className="text-ink">
              <h2 className="text-4xl font-extrabold">{t("mix.jammed")}</h2>
              <p className="mt-2 text-ink-soft">{t("mix.jammedBody")}</p>
              <ul className="mt-5 space-y-3">
                {data.blockers.map((b) => (
                  <li key={b.code} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper-2 p-4">
                    <span className="font-semibold">{b.label}</span>
                    {hostToken && ["budget", "travel_time", "duration", "unconfirmed_price", "weather"].includes(b.code) ? (
                      <DeckButton variant="primary" sound="none" onClick={() => relax(b)} className="!min-h-10 text-sm">
                        {b.relaxActionLabel}
                      </DeckButton>
                    ) : null}
                  </li>
                ))}
              </ul>
              {!hostToken && <p className="mt-4 text-sm text-ink-soft">{t("mix.hostOnly")}</p>}
            </div>
          </motion.section>
        )}

        {data.needsConfirmation.length > 0 && (
          <section className="mt-16">
            <p className="font-mono text-xs uppercase tracking-widest text-tangerine">{t("mix.bonus")}</p>
            <h2 className="mt-1 text-3xl font-extrabold">{t("mix.couldWork")}</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {data.needsConfirmation.map((r) => (
                <button key={r.activity.id} type="button" onClick={() => { sfx("click"); setDetail(r); }} className="panel p-4 text-left hover:border-fog">
                  <span className="font-display text-lg font-bold">{r.activity.title}</span>
                  <span className="mt-1 block text-sm text-fog">{r.cost.displayLabel}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <p className="mt-12 text-center text-sm text-fog">{data.coverageNote}</p>
      </main>
      <Footer />

      <Modal open={detail !== null} onClose={() => { setDetail(null); setReporting(false); }} title={detail?.activity.title ?? t("mix.details")}>
        <AnimatePresence mode="wait">
          {detail && (
            <motion.div key={detail.activity.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-ink">
              <p className="font-mono text-xs uppercase tracking-widest text-ink-soft">{t("mix.liner")}</p>
              <h2 className="mt-1 pr-10 text-3xl font-extrabold">{detail.activity.title}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <FreshBadge a={detail.activity} />
              </div>
              <PlacePhoto key={detail.activity.id} a={detail.activity} gallery className="aspect-[16/9] w-full" />
              <p className="mt-4 text-ink-soft">{detail.activity.shortSummary}</p>
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="font-semibold">{t("mix.cost")}</dt>
                <dd>
                  {detail.cost.displayLabel}
                  {detail.cost.uncertaintyNote && <span className="block text-ink-soft">{detail.cost.uncertaintyNote}</span>}
                </dd>
                <dt className="font-semibold">{t("mix.gettingThere")}</dt>
                <dd>
                  {travel(detail.activity.approxTravelMinutes, detail.activity.travelEstimateSource, c.travelMode)}
                  {sourceNote(detail.activity.travelEstimateSource) && (
                    <span className="block text-ink-soft">{sourceNote(detail.activity.travelEstimateSource)}</span>
                  )}
                </dd>
                {detail.activity.recurringScheduleText && (
                  <>
                    <dt className="font-semibold">{t("mix.when")}</dt>
                    <dd>{detail.activity.recurringScheduleText}</dd>
                  </>
                )}
                {detail.activity.ageNote && (
                  <>
                    <dt className="font-semibold">{t("mix.age")}</dt>
                    <dd>{detail.activity.ageNote}</dd>
                  </>
                )}
                {detail.activity.bookingRequired !== null && (
                  <>
                    <dt className="font-semibold">{t("mix.booking")}</dt>
                    <dd>{detail.activity.bookingRequired ? t("mix.bookAhead") : t("mix.walkIn")}</dd>
                  </>
                )}
                <dt className="font-semibold">{t("mix.source")}</dt>
                <dd>
                  {t("mix.sourceChecked", { source: detail.activity.sourceAttribution, date: day(detail.activity.checkedAt) })}
                </dd>
              </dl>
              {detail.unknowns.length > 0 && (
                <p className="mt-4 rounded-xl bg-tangerine/20 px-3 py-2 text-sm">{t("mix.unknown", { list: detail.unknowns.join(" · ") })}</p>
              )}
              <div className="mt-5">
                <p className="font-mono text-xs uppercase tracking-widest text-ink-soft">{t("mix.levels")}</p>
                <div className="mt-3 rounded-2xl bg-night p-4 text-paper">
                  <Fits r={detail} size="md" />
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={detail.activity.officialUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="deck-key inline-flex min-h-12 items-center gap-2 rounded-2xl bg-ink px-5 font-display font-bold text-paper"
                >
                  {detail.activity.kind === "event" ? t("mix.tickets") : t("mix.official")} <ExternalLink className="h-4 w-4" />
                </a>
                <button type="button" onClick={() => setReporting((r) => !r)} className="font-semibold underline">
                  {t("mix.reportWrong")}
                </button>
              </div>
              {reporting && <ReportForm activityId={detail.activity.id} onDone={() => setReporting(false)} />}
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>
    </>
  );
}
