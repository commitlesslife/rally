"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { motion } from "motion/react";
import { useSound } from "./sound/SoundProvider";
import type { UiSound } from "./sound/engine";

type Variant = "primary" | "paper" | "ghost" | "lime" | "danger";

const VARIANT: Record<Variant, string> = {
  primary: "bg-magenta text-night hover:bg-[#ff6a9d]",
  lime: "bg-lime text-night hover:bg-[#d6f77d]",
  paper: "bg-paper text-ink hover:bg-white",
  ghost: "bg-night-3 text-paper hover:bg-night-line !shadow-none",
  danger: "bg-danger text-night hover:bg-[#ff857a]",
};

const BASE =
  "deck-key inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 py-3 font-display text-base font-bold tracking-tight select-none";

/** Chunky tape-deck key button. */
export const DeckButton = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; sound?: UiSound | "none" }
>(function DeckButton({ variant = "primary", sound = "key", className = "", onClick, ...props }, ref) {
  const { sfx } = useSound();
  return (
    <button
      ref={ref}
      {...props}
      onClick={(e) => {
        if (sound !== "none") sfx(sound);
        onClick?.(e);
      }}
      className={`${BASE} ${VARIANT[variant]} ${className}`}
    />
  );
});

export function DeckLink({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
}) {
  const { sfx } = useSound();
  return (
    <Link href={href} onClick={() => sfx("key")} className={`${BASE} ${VARIANT[variant]} ${className}`}>
      {children}
    </Link>
  );
}

/** Toggleable chip ("genre" sticker). */
export function Chip({
  selected,
  onToggle,
  emoji,
  children,
  disabled,
  tone = "magenta",
  star,
}: {
  selected: boolean;
  onToggle: () => void;
  emoji?: string;
  children: React.ReactNode;
  disabled?: boolean;
  tone?: "magenta" | "lime" | "cyan" | "tangerine" | "danger";
  star?: boolean;
}) {
  const { sfx } = useSound();
  const on = {
    magenta: "bg-magenta text-night border-magenta",
    lime: "bg-lime text-night border-lime",
    cyan: "bg-cyan text-night border-cyan",
    tangerine: "bg-tangerine text-night border-tangerine",
    danger: "bg-danger text-night border-danger",
  }[tone];
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      disabled={disabled && !selected}
      whileTap={{ scale: 0.92, rotate: -2 }}
      animate={selected ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={{ duration: 0.25 }}
      onClick={() => {
        sfx(selected ? "click" : "pop");
        onToggle();
      }}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        selected ? on : "border-night-line bg-night-2 text-paper hover:border-fog"
      }`}
    >
      {emoji && <span aria-hidden>{emoji}</span>}
      {children}
      {star && <span aria-label="must-play">★</span>}
    </motion.button>
  );
}

/** Rotated sticker badge. */
export function Sticker({
  children,
  className = "",
  rotate = -4,
  tone = "lime",
}: {
  children: React.ReactNode;
  className?: string;
  rotate?: number;
  tone?: "lime" | "magenta" | "cyan" | "tangerine" | "paper" | "violet";
}) {
  const bg = {
    lime: "bg-lime text-night",
    magenta: "bg-magenta text-night",
    cyan: "bg-cyan text-night",
    tangerine: "bg-tangerine text-night",
    paper: "bg-paper text-ink",
    violet: "bg-violet text-night",
  }[tone];
  return (
    <motion.span
      whileHover={{ rotate: rotate + 6, scale: 1.06 }}
      style={{ rotate }}
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider shadow-[0_3px_0_rgba(0,0,0,0.45)] ${bg} ${className}`}
    >
      {children}
    </motion.span>
  );
}

/** Toggle switch styled like a cassette-deck slider. */
export function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  hint?: React.ReactNode;
}) {
  const { sfx } = useSound();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        sfx("key");
        onChange(!checked);
      }}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-night-line bg-night-2 px-4 py-3 text-left hover:border-fog"
    >
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-fog">{hint}</span>}
      </span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? "bg-lime" : "bg-night-3"}`}>
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className={`absolute top-1 h-6 w-6 rounded-full bg-paper shadow ${checked ? "right-1" : "left-1"}`}
        />
      </span>
    </button>
  );
}
