"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Cassette } from "../Cassette";
import { LiveEqualizer } from "../Equalizer";
import { DeckLink, Sticker } from "../controls";
import { Footer, Header, Marquee } from "../Chrome";
import { useSound } from "../sound/SoundProvider";

// Positioned around (not on) the cassette so they never cover its label.
const FLOATERS = [
  { e: "☕", x: "-9%", y: "8%", r: -12, d: 0 },
  { e: "🏰", x: "92%", y: "-14%", r: 10, d: 0.6 },
  { e: "🎲", x: "97%", y: "62%", r: -8, d: 1.2 },
  { e: "🌅", x: "-11%", y: "70%", r: 14, d: 1.8 },
  { e: "🎸", x: "42%", y: "-22%", r: -6, d: 2.4 },
];

const STEPS = [
  {
    n: "01",
    title: "Press record",
    body: "Set when, where you're starting, and the budget. Broke? Flip to the B-side.",
    emoji: "⏺",
    tone: "bg-magenta",
  },
  {
    n: "02",
    title: "Pass the mic",
    body: "Drop the link in the group chat. Friends add their tracks: what they love, what they'd skip. No accounts.",
    emoji: "🎙",
    tone: "bg-cyan",
  },
  {
    n: "03",
    title: "Play the mix",
    body: "Rally mixes a tracklist of real Hyderabad plans where even the hardest-to-please friend is still vibing.",
    emoji: "▶",
    tone: "bg-lime",
  },
];

const FRIENDS = ["You", "Asha", "Ravi", "Zoya"];
const LOUDEST = [1, 0.95, 0.15, 0.3];
const FAIR = [0.78, 0.72, 0.74, 0.8];

function FairnessDemo() {
  const [fair, setFair] = useState(true);
  const { sfx } = useSound();
  const levels = fair ? FAIR : LOUDEST;
  return (
    <div className="jcard relative p-6 sm:p-8">
      <div className="tape-strip absolute -top-3 left-10 h-6 w-28 -rotate-3" aria-hidden />
      <p className="font-mono text-xs uppercase tracking-widest text-ink-soft">The fairness bit</p>
      <h3 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
        We don&apos;t play the loudest friend&apos;s song.
      </h3>
      <p className="mt-3 max-w-lg text-ink-soft">
        Rally ranks plans by how the <em>least</em> happy person feels first, then everyone else. Tap the
        two mixes and watch the levels.
      </p>
      <div className="mt-6 flex flex-wrap gap-2" role="radiogroup" aria-label="Compare mixes">
        {[
          { v: false, label: "Loudest friend picks" },
          { v: true, label: "Rally mix" },
        ].map((o) => (
          <button
            key={o.label}
            role="radio"
            aria-checked={fair === o.v}
            onClick={() => {
              sfx(o.v ? "chime" : "skip");
              setFair(o.v);
            }}
            className={`deck-key rounded-xl px-4 py-2 font-display font-bold ${
              fair === o.v ? (o.v ? "bg-lime text-night" : "bg-danger text-night") : "bg-paper-2 text-ink"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-8 flex items-end gap-6">
        {FRIENDS.map((name, i) => (
          <div key={name} className="flex flex-col items-center gap-2">
            <div className="flex h-36 w-12 items-end rounded-xl bg-ink/10 p-1">
              <motion.div
                className="w-full rounded-lg"
                style={{ backgroundColor: ["#ff4f8b", "#ff8a3d", "#5ce1e6", "#9b7bff"][i] }}
                animate={{ height: `${levels[i]! * 100}%` }}
                transition={{ type: "spring", stiffness: 140, damping: 14 }}
              />
            </div>
            <span className="font-mono text-xs font-bold uppercase text-ink">{name}</span>
            <span className="text-lg" aria-hidden>
              {levels[i]! < 0.4 ? "😑" : levels[i]! > 0.9 ? "🤩" : "😊"}
            </span>
          </div>
        ))}
      </div>
      <p className="hand mt-4 text-xl text-magenta-deep">
        {fair ? "everyone's in. nobody's sulking in the auto." : "Ravi & Zoya are already texting excuses…"}
      </p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-ink-soft">Illustration</p>
    </div>
  );
}

export function Landing() {
  const { sfx } = useSound();
  return (
    <>
      <Header right={<DeckLink href="/new" className="hidden !min-h-10 !px-4 !py-2 text-sm sm:inline-flex">Start a mix</DeckLink>} />
      <main>
        {/* HERO */}
        <section className="relative mx-auto grid max-w-6xl items-center gap-10 overflow-x-clip px-4 pb-16 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
          <div>
            <div className="flex flex-wrap gap-2">
              <Sticker tone="lime" rotate={-3}>
                ◉ Rec · Hyderabad
              </Sticker>
              <Sticker tone="cyan" rotate={2}>
                Side A · tonight
              </Sticker>
            </div>
            <h1 className="mt-6 text-6xl font-extrabold leading-[0.9] sm:text-7xl lg:text-8xl">
              Press{" "}
              <span className="relative inline-block text-magenta">
                record
                <motion.svg
                  viewBox="0 0 200 20"
                  className="absolute -bottom-2 left-0 w-full"
                  aria-hidden
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                >
                  <motion.path
                    d="M2 14 Q 50 2 100 12 T 198 8"
                    fill="none"
                    stroke="#c9f25d"
                    strokeWidth="5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.9, delay: 0.4 }}
                  />
                </motion.svg>
              </span>
              <br />
              on tonight.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-fog sm:text-xl">
              Make a mixtape of plans with your friends. Everyone adds what they&apos;re into, and Rally finds
              Hyderabad plans <span className="text-paper">nobody has to sit out</span>.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <DeckLink href="/new" className="text-lg">
                <span className="h-3 w-3 animate-rec rounded-full bg-night" aria-hidden /> Start a mix
              </DeckLink>
              <a
                href="#how"
                onClick={() => sfx("rewind")}
                className="deck-key inline-flex min-h-12 items-center rounded-2xl bg-night-3 px-5 font-display font-bold"
              >
                How it plays ↓
              </a>
            </div>
            <p className="mt-5 font-mono text-xs uppercase tracking-widest text-fog">
              Free · no accounts · 18+ only
            </p>
          </div>

          <div className="relative mx-auto mt-10 w-full max-w-md px-6 lg:mt-0">
            {FLOATERS.map((f) => (
              <motion.span
                key={f.e}
                aria-hidden
                className="absolute z-10 text-4xl"
                style={{ left: f.x, top: f.y }}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1, y: [0, -12, 0], rotate: [f.r, f.r + 8, f.r] }}
                transition={{
                  opacity: { delay: 0.3 + f.d * 0.2 },
                  scale: { delay: 0.3 + f.d * 0.2, type: "spring" },
                  y: { duration: 5 + f.d, repeat: Infinity, ease: "easeInOut" },
                  rotate: { duration: 6 + f.d, repeat: Infinity, ease: "easeInOut" },
                }}
                whileHover={{ scale: 1.4 }}
              >
                {f.e}
              </motion.span>
            ))}
            <motion.div
              initial={{ rotate: -14, y: 40, opacity: 0 }}
              animate={{ rotate: -6, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 90, damping: 12 }}
              whileHover={{ rotate: -2, scale: 1.03 }}
              onHoverStart={() => sfx("tick")}
            >
              <Cassette label="saturday mix" sublabel="vol. 1" className="w-full drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)]" />
            </motion.div>
            <motion.div
              className="absolute -bottom-6 right-2 rotate-3"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.8 }}
            >
              <div className="jcard flex items-center gap-3 px-4 py-3">
                <LiveEqualizer bars={6} className="h-7" />
                <div>
                  <p className="font-mono text-[10px] uppercase text-ink-soft">now mixing</p>
                  <p className="font-display text-sm font-bold text-ink">4 friends · ₹300 each</p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <Marquee
          items={[
            "Now playing in Hyderabad",
            "Irani chai at the Old City",
            "Sunset at Durgam Cheruvu",
            "Board-game nights",
            "Golconda echoes",
            "Open mic Thursdays",
            "Broke & still fun",
          ]}
        />

        {/* HOW IT PLAYS */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24">
          <p className="font-mono text-xs uppercase tracking-widest text-lime">Tracklist</p>
          <h2 className="mt-2 text-5xl font-extrabold sm:text-6xl">How it plays</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <motion.article
                key={s.n}
                initial={{ opacity: 0, y: 40, rotate: i === 1 ? 2 : -2 }}
                whileInView={{ opacity: 1, y: 0, rotate: i === 1 ? 1 : -1 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ type: "spring", stiffness: 100, damping: 14, delay: i * 0.12 }}
                whileHover={{ rotate: 0, y: -6 }}
                className="jcard p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-ink-soft">TRACK {s.n}</span>
                  <span className={`flex h-12 w-12 items-center justify-center rounded-full text-xl text-night ${s.tone}`} aria-hidden>
                    {s.emoji}
                  </span>
                </div>
                <h3 className="mt-6 text-3xl font-extrabold text-ink">{s.title}</h3>
                <p className="mt-2 text-ink-soft">{s.body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        {/* FAIRNESS + BROKE MODE */}
        <section className="mx-auto grid max-w-6xl gap-6 px-4 lg:grid-cols-[1.4fr_1fr]">
          <FairnessDemo />
          <div className="flex flex-col gap-6">
            <motion.div
              initial={{ rotateY: 90 }}
              whileInView={{ rotateY: 0 }}
              viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 70, damping: 12 }}
              className="panel relative overflow-hidden p-6"
            >
              <Sticker tone="tangerine" rotate={4} className="absolute right-4 top-4">
                B-side
              </Sticker>
              <p className="font-mono text-xs uppercase tracking-widest text-tangerine">Broke Mode</p>
              <h3 className="mt-2 text-3xl font-extrabold">Flip the tape when you&apos;re broke.</h3>
              <p className="mt-2 text-fog">
                Free and cheap plans play first. A price we haven&apos;t checked never sneaks in as &ldquo;free&rdquo;.
              </p>
            </motion.div>
            <div className="panel p-6">
              <p className="font-mono text-xs uppercase tracking-widest text-cyan">Liner notes</p>
              <ul className="mt-3 space-y-2 text-fog">
                <li>🔗 Plans live on a private link that expires after the outing.</li>
                <li>🧭 Travel times from where you actually start, metro & bus included.</li>
                <li>🏷️ Every plan shows where its info came from and when it was checked.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-4 pt-24 text-center">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true }}
            className="mx-auto max-w-xs"
          >
            <Cassette label="your mix here" sublabel="vol. ?" tone="cyan" speed={0.6} className="w-full" />
          </motion.div>
          <h2 className="mt-8 text-5xl font-extrabold sm:text-6xl">The group chat can stop arguing now.</h2>
          <div className="mt-8 flex justify-center">
            <DeckLink href="/new" className="text-lg">
              ◉ Start a mix
            </DeckLink>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
