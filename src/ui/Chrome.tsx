"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Check, MoreHorizontal, Music2, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LANGS, useI18n } from "./i18n";
import { useSound } from "./sound/SoundProvider";
import { LiveEqualizer } from "./Equalizer";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 40 26" className="h-6 w-9" aria-hidden>
        <rect x="1" y="1" width="38" height="24" rx="5" fill="#ff4f8b" stroke="#15111e" strokeWidth="2" />
        <rect x="6" y="5" width="28" height="11" rx="3" fill="#f4ecda" />
        <circle cx="13" cy="10.5" r="3" fill="#15111e" />
        <circle cx="27" cy="10.5" r="3" fill="#15111e" />
        <path d="M9 25 L12 19 H28 L31 25" fill="#15111e" />
      </svg>
      <span className="font-display text-2xl font-extrabold tracking-tight">rally</span>
    </span>
  );
}

export function SoundControls() {
  const { music, toggleMusic, uiSounds, toggleUiSounds } = useSound();
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleMusic}
        aria-pressed={music}
        className={`deck-key flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold ${
          music ? "bg-lime text-night" : "bg-night-3 text-paper"
        }`}
        title={music ? "Pause the lo-fi loop" : "Play an original lo-fi loop"}
      >
        {music ? <LiveEqualizer bars={4} className="h-4" /> : <Music2 className="h-4 w-4" />}
        <span className="hidden sm:inline">{music ? "Vibing" : "Music"}</span>
      </button>
      <button
        type="button"
        onClick={toggleUiSounds}
        aria-pressed={uiSounds}
        aria-label={uiSounds ? "Mute sound effects" : "Unmute sound effects"}
        className="deck-key flex h-10 w-10 items-center justify-center rounded-xl bg-night-3 text-paper"
      >
        {uiSounds ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </button>
    </div>
  );
}

/** Small "⋯" menu: settings that shouldn't take space on every screen (language). */
export function MoreMenu() {
  const { lang, setLang, t } = useI18n();
  const { sfx } = useSound();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("menu.open")}
        onClick={() => setOpen((o) => !o)}
        className="deck-key flex h-10 w-10 items-center justify-center rounded-xl bg-night-3 text-paper"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-12 z-50 w-52 rounded-2xl border border-night-line bg-night-2 p-2 shadow-xl"
          >
            <p className="px-3 pb-1 pt-2 font-mono text-xs uppercase tracking-widest text-fog">{t("menu.language")}</p>
            {LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="menuitemradio"
                aria-checked={lang === l.id}
                lang={l.id}
                onClick={() => {
                  setLang(l.id);
                  sfx("click");
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-night-3"
              >
                <span>{l.label}</span>
                {lang === l.id && <Check className="h-4 w-4 text-lime" aria-hidden />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Header({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-night-line/60 bg-night/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" aria-label="Rally home">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          {right}
          <SoundControls />
          <MoreMenu />
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-night-line/60">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-fog sm:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs">Group plans in Hyderabad that nobody has to sit out.</p>
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-paper">The fine print</p>
          <p>
            Rally is for adults <strong className="text-paper">18+</strong>. No accounts. Plans and picks
            delete themselves after the outing.
          </p>
          <p>Prices or times we haven&apos;t checked are labelled. Always confirm on the official page.</p>
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-paper">Data credits</p>
          <p>
            Places © <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>{" "}
            (ODbL) and © Overture Maps Foundation. Contains data provided by Hyderabad Metro Rail Ltd. and TGSRTC.
          </p>
          <p>Music and sounds are generated live in your browser.</p>
        </div>
      </div>
      <nav
        aria-label="Fine print"
        className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-2 px-4 pb-10 font-mono text-xs uppercase tracking-widest text-fog"
      >
        <Link href="/privacy" className="hover:text-paper">
          Privacy
        </Link>
        <Link href="/terms" className="hover:text-paper">
          Terms
        </Link>
        <Link href="/credits" className="hover:text-paper">
          Data &amp; credits
        </Link>
      </nav>
    </footer>
  );
}

export function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="relative overflow-hidden border-y-2 border-night bg-lime py-3 text-night" aria-hidden>
      <div className="flex w-max animate-marquee gap-8 whitespace-nowrap font-display text-lg font-extrabold uppercase">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-8">
            {t}
            <span className="text-magenta">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Pop-up modal / bottom sheet. */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 80, opacity: 0, rotate: -1 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="jcard relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-b-none p-6 sm:rounded-[22px]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-ink/10 hover:bg-ink/20"
            >
              <X className="h-5 w-5" />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
