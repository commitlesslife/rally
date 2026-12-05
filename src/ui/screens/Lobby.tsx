"use client";

import { AnimatePresence, motion } from "motion/react";
import { Copy, Share2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { HYDERABAD_LOCALITIES, MOOD_OPTIONS } from "@/content/taxonomy";
import { planSession } from "@/lib/client-session";
import { Cassette } from "../Cassette";
import { Footer, Header, Modal } from "../Chrome";
import { useConfetti } from "../Confetti";
import { DeckButton, DeckLink, Sticker } from "../controls";
import { MOOD_EMOJI, TAG_EMOJI, TRAVEL_MODES, formatWhen, rupees, trackNo } from "../content";
import { useSound } from "../sound/SoundProvider";
import { useToast } from "../Toasts";
import { TrackForm, type TrackValues } from "./TrackForm";

interface Participant {
  id: string;
  displayLabel: string;
  isHost: boolean;
  mood: string | null;
  interestTagIds: string[];
  mustHaveTagIds: string[];
  avoidTagIds: string[];
  joinedAt: string;
}

interface PlanResponse {
  constraints: {
    outingScope: "local" | "day_trip";
    originLocalityId?: string | null;
    originLabel: string;
    outingStart: string;
    durationMinutes: number;
    groupSize: number;
    travelMode: string;
    budgetMode: "per_person" | "group_total";
    budgetAmountPaise: number;
    brokeMode: boolean;
  };
  expiresAt: string;
  participants: Participant[];
}

interface Me extends TrackValues {
  id: string;
  isHost: boolean;
}

const COLORS = ["#ff4f8b", "#ff8a3d", "#c9f25d", "#5ce1e6", "#9b7bff"];

export function Lobby({ shareToken }: { shareToken: string }) {
  const router = useRouter();
  const { sfx } = useSound();
  const { toast } = useToast();
  const confetti = useConfetti();

  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [missing, setMissing] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const myId = useRef<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState("");

  const loadPlan = useCallback(async () => {
    const res = await fetch(`/api/plans/${shareToken}`, { cache: "no-store" });
    if (res.status === 404) {
      setMissing(true);
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as PlanResponse;
    // Pop-up when someone new joins (not on first load, not for yourself).
    const ids = new Set(data.participants.map((p) => p.id));
    if (known.current) {
      for (const p of data.participants) {
        if (!known.current.has(p.id) && p.id !== myId.current) {
          toast({ title: `${p.displayLabel} added a track`, body: "The mix just got better.", emoji: "🎙", tone: "cyan" });
        }
      }
    }
    known.current = ids;
    setPlan(data);
  }, [shareToken, toast]);

  const loadMe = useCallback(async () => {
    const token = planSession.getParticipantToken(shareToken);
    if (!token) return setMe(null);
    const res = await fetch(`/api/plans/${shareToken}/participants/me`, { headers: { "x-participant-token": token } });
    if (res.ok) {
      const data = (await res.json()) as Me;
      myId.current = data.id;
      setMe(data);
    }
    else if (res.status === 403) {
      planSession.setParticipantToken(shareToken, null);
      setMe(null);
    }
  }, [shareToken]);

  useEffect(() => {
    setHostToken(planSession.getHostToken(shareToken));
    setInviteUrl(window.location.href.split("#")[0]!);
    void loadMe();
  }, [shareToken, loadMe]);

  useEffect(() => {
    void loadPlan();
    const t = setInterval(() => document.visibilityState === "visible" && void loadPlan(), 6000);
    return () => clearInterval(t);
  }, [loadPlan]);

  const inviteText = "Add your track to our Rally mix 📼 (pick what you're into, takes 30 sec):";

  async function copyLink() {
    await navigator.clipboard.writeText(inviteUrl);
    sfx("pop");
    toast({ title: "Link copied", body: "Paste it in the group chat.", emoji: "🔗", tone: "lime", silent: true });
  }
  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Rally mix", text: inviteText, url: inviteUrl });
        return;
      } catch {
        /* cancelled */
      }
    }
    await copyLink();
  }

  async function join(v: TrackValues) {
    setBusy(true);
    try {
      const res = await fetch(`/api/plans/${shareToken}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v, ageConfirmed: true }),
      });
      const data = (await res.json()) as { id?: string; participantToken?: string; error?: string };
      if (!res.ok || !data.participantToken) throw new Error(data.error ?? "Could not add your track.");
      myId.current = data.id ?? null;
      planSession.setParticipantToken(shareToken, data.participantToken);
      sfx("chime");
      confetti();
      toast({ title: "You're on the tape!", body: "Now wait for the others, or play the mix.", emoji: "🎉", tone: "lime", silent: true });
      await loadMe();
      await loadPlan();
    } catch (err) {
      toast({ title: "Couldn't record that", body: err instanceof Error ? err.message : undefined, emoji: "📼", tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(v: TrackValues) {
    const token = planSession.getParticipantToken(shareToken);
    if (!token) return;
    setBusy(true);
    const res = await fetch(`/api/plans/${shareToken}/participants/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-participant-token": token },
      body: JSON.stringify(v),
    });
    setBusy(false);
    if (res.ok) {
      setEditing(false);
      sfx("chime");
      toast({ title: "Track re-recorded", emoji: "🔁", tone: "cyan", silent: true });
      await loadMe();
      await loadPlan();
    } else {
      toast({ title: "Couldn't save", tone: "danger", emoji: "📼" });
    }
  }

  async function leave() {
    const token = planSession.getParticipantToken(shareToken);
    if (!token) return;
    const res = await fetch(`/api/plans/${shareToken}/participants/me`, { method: "DELETE", headers: { "x-participant-token": token } });
    if (res.ok) {
      planSession.setParticipantToken(shareToken, null);
      setMe(null);
      sfx("skip");
      toast({ title: "You left the mix", emoji: "👋", tone: "tangerine", silent: true });
      await loadPlan();
    }
  }

  async function deletePlan() {
    if (!hostToken) return;
    const res = await fetch(`/api/plans/${shareToken}`, { method: "DELETE", headers: { "x-host-token": hostToken } });
    if (res.ok) {
      planSession.clear(shareToken);
      sfx("rewind");
      router.push("/");
    }
  }

  if (missing) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-lg px-4 py-20 text-center">
          <div className="mx-auto w-64 -rotate-6 opacity-80">
            <Cassette label="tape eaten" sublabel="404" spinning={false} tone="violet" className="w-full" />
          </div>
          <h1 className="mt-8 text-4xl font-extrabold">This tape got eaten.</h1>
          <p className="mt-3 text-fog">The plan expired or the host deleted it. Plans clean themselves up after the outing.</p>
          <div className="mt-8 flex justify-center">
            <DeckLink href="/new">◉ Start a new mix</DeckLink>
          </div>
        </main>
      </>
    );
  }

  if (!plan) {
    return (
      <>
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center">
          <div className="w-48">
            <Cassette label="loading" sublabel="…" speed={3} className="w-full" />
          </div>
        </main>
      </>
    );
  }

  const c = plan.constraints;
  const joined = plan.participants.length;
  const full = joined >= c.groupSize;
  const locality = HYDERABAD_LOCALITIES.find((l) => l.id === c.originLocalityId)?.name ?? c.originLabel;
  const mode = TRAVEL_MODES.find((m) => m.id === c.travelMode);
  const budgetText =
    c.budgetAmountPaise === 0 ? "free only" : `${rupees(c.budgetAmountPaise)} ${c.budgetMode === "per_person" ? "each" : "total"}`;

  return (
    <>
      <Header
        right={
          hostToken ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="deck-key hidden h-10 items-center gap-1.5 rounded-xl bg-night-3 px-3 text-sm font-semibold text-danger sm:flex"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          ) : null
        }
      />
      <main className="mx-auto max-w-6xl px-4 pb-10 pt-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
          {/* LEFT: the tape + tracklist (sticky on desktop while the form scrolls) */}
          <section className="self-start lg:sticky lg:top-24">
            <div className="flex flex-wrap gap-2">
              <Sticker tone="magenta">◉ {c.brokeMode ? "B-side · broke mode" : "Side A"}</Sticker>
              <Sticker tone="cyan" rotate={3}>
                {formatWhen(c.outingStart)}
              </Sticker>
            </div>
            <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mt-6 max-w-md">
              <Cassette
                label={`${plan.participants.find((p) => p.isHost)?.displayLabel ?? "the"}'s mix`}
                sublabel={`${joined}/${c.groupSize}`}
                progress={joined / c.groupSize}
                tone={c.brokeMode ? "tangerine" : "magenta"}
                side={c.brokeMode ? "B" : "A"}
                className="w-full drop-shadow-[0_24px_30px_rgba(0,0,0,0.55)]"
              />
            </motion.div>

            <div className="mt-6 flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-night-3 px-3 py-1.5">📍 from {locality}</span>
              {mode && (
                <span className="rounded-full bg-night-3 px-3 py-1.5">
                  {mode.emoji} {mode.label}
                </span>
              )}
              <span className="rounded-full bg-night-3 px-3 py-1.5">💸 {budgetText}</span>
              <span className="rounded-full bg-night-3 px-3 py-1.5">⏱ {Math.round(c.durationMinutes / 60)} hrs</span>
            </div>

            <div className="jcard mt-8 p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs font-bold uppercase tracking-widest text-ink-soft">Tracklist</p>
                <p className="font-mono text-xs text-ink-soft">
                  {joined}/{c.groupSize} recorded
                </p>
              </div>
              <ol className="mt-3 space-y-1">
                <AnimatePresence initial={false}>
                  {plan.participants.map((p, i) => (
                    <motion.li
                      key={p.id}
                      layout
                      initial={{ opacity: 0, x: -30, backgroundColor: "#c9f25d" }}
                      animate={{ opacity: 1, x: 0, backgroundColor: "rgba(0,0,0,0)" }}
                      exit={{ opacity: 0, x: 30 }}
                      transition={{ duration: 0.6 }}
                      className="flex items-center gap-3 rounded-xl px-2 py-2 text-ink"
                    >
                      <span className="font-mono text-sm text-ink-soft">{trackNo(i)}</span>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display font-bold text-night" style={{ backgroundColor: COLORS[i % COLORS.length] }}>
                        {p.displayLabel.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-lg font-bold">
                          {p.displayLabel}
                          {p.isHost && <span className="ml-2 font-mono text-[10px] uppercase text-magenta-deep">host</span>}
                          {me?.id === p.id && <span className="ml-2 font-mono text-[10px] uppercase text-ink-soft">you</span>}
                        </span>
                        <span className="text-sm" aria-label="interests">
                          {p.interestTagIds.map((t) => TAG_EMOJI[t] ?? "•").join(" ")}
                          {p.mood && ` · ${MOOD_EMOJI[p.mood] ?? ""} ${MOOD_OPTIONS.find((m) => m.id === p.mood)?.label.en ?? ""}`}
                        </span>
                      </span>
                    </motion.li>
                  ))}
                  {Array.from({ length: Math.max(0, c.groupSize - joined) }, (_, i) => (
                    <li key={`empty-${i}`} className="flex items-center gap-3 rounded-xl px-2 py-2 text-ink-soft">
                      <span className="font-mono text-sm">{trackNo(joined + i)}</span>
                      <span className="h-9 w-9 rounded-full border-2 border-dashed border-ink-soft/50" />
                      <span className="hand text-xl">waiting for a friend…</span>
                    </li>
                  ))}
                </AnimatePresence>
              </ol>
            </div>
          </section>

          {/* RIGHT: invite + your track */}
          <section className="space-y-6">
            <div className="panel p-6">
              <p className="font-mono text-xs uppercase tracking-widest text-lime">Pass the mic</p>
              <h2 className="mt-1 text-3xl font-extrabold">Get everyone on the tape</h2>
              <p className="mt-2 text-fog">Anyone with this link can add their track. It expires after the outing.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${inviteText} ${inviteUrl}`)}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={() => sfx("pop")}
                  className="deck-key inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[#25d366] px-5 font-display font-bold text-night"
                >
                  💬 WhatsApp
                </a>
                <DeckButton variant="paper" onClick={copyLink} sound="none">
                  <Copy className="h-4 w-4" /> Copy link
                </DeckButton>
                <DeckButton variant="ghost" onClick={nativeShare} sound="none">
                  <Share2 className="h-4 w-4" /> Share
                </DeckButton>
              </div>
            </div>

            <div className="panel p-6">
              {me && !editing ? (
                <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                  <p className="font-mono text-xs uppercase tracking-widest text-cyan">Your track</p>
                  <h2 className="mt-1 text-3xl font-extrabold">You&apos;re on the tape, {me.displayLabel}.</h2>
                  <p className="mt-3 text-2xl">{me.interestTagIds.map((t) => TAG_EMOJI[t]).join(" ")}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <DeckButton variant="ghost" sound="rewind" onClick={() => setEditing(true)}>
                      🔁 Re-record
                    </DeckButton>
                    {!me.isHost && (
                      <DeckButton variant="ghost" sound="skip" onClick={leave}>
                        Leave
                      </DeckButton>
                    )}
                  </div>
                </motion.div>
              ) : me && editing ? (
                <>
                  <p className="font-mono text-xs uppercase tracking-widest text-cyan">Re-record your track</p>
                  <div className="mt-5">
                    <TrackForm mode="edit" initial={me} busy={busy} onSubmit={saveEdit} onCancel={() => setEditing(false)} />
                  </div>
                </>
              ) : full ? (
                <>
                  <p className="font-mono text-xs uppercase tracking-widest text-tangerine">Tape&apos;s full</p>
                  <h2 className="mt-1 text-3xl font-extrabold">All {c.groupSize} spots are taken.</h2>
                  <p className="mt-2 text-fog">Ask the host to make room, or just listen to the mix.</p>
                </>
              ) : (
                <>
                  <p className="font-mono text-xs uppercase tracking-widest text-magenta">Add your track</p>
                  <h2 className="mt-1 text-3xl font-extrabold">What are you into?</h2>
                  <p className="mt-2 text-fog">30 seconds, no account. Only this group sees it.</p>
                  <div className="mt-6">
                    <TrackForm mode="join" busy={busy} onSubmit={join} />
                  </div>
                </>
              )}
            </div>

            <motion.div whileHover={{ rotate: -1 }} className="jcard flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-ink-soft">Ready when you are</p>
                <p className="font-display text-2xl font-extrabold text-ink">
                  {joined < c.groupSize ? `${joined} of ${c.groupSize} in. Play anyway?` : "Everyone's in."}
                </p>
              </div>
              <DeckLink href={`/plan/${shareToken}/results`} className="text-lg">
                ▶ Play the mix
              </DeckLink>
            </motion.div>

            {hostToken && (
              <button type="button" onClick={() => setConfirmDelete(true)} className="text-sm text-fog underline sm:hidden">
                Delete this plan
              </button>
            )}
          </section>
        </div>
      </main>
      <Footer />

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this plan">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft">Erase tape</p>
        <h2 className="mt-1 text-3xl font-extrabold text-ink">Delete this mix for everyone?</h2>
        <p className="mt-2 text-ink-soft">Everyone&apos;s picks and votes are wiped right away. This can&apos;t be undone.</p>
        <div className="mt-6 flex gap-3">
          <DeckButton variant="danger" onClick={deletePlan} sound="none">
            <Trash2 className="h-4 w-4" /> Delete
          </DeckButton>
          <DeckButton variant="paper" onClick={() => setConfirmDelete(false)} sound="click">
            Keep it
          </DeckButton>
        </div>
      </Modal>
    </>
  );
}
