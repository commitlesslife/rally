"use client";

import { motion } from "motion/react";

const COLORS = ["#ff4f8b", "#ff8a3d", "#c9f25d", "#5ce1e6", "#9b7bff"];

/** Decorative, always-dancing equalizer. */
export function LiveEqualizer({ bars = 7, className = "h-8" }: { bars?: number; className?: string }) {
  return (
    <div className={`flex items-end gap-1 ${className}`} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <motion.span
          key={i}
          className="w-1.5 rounded-full"
          style={{ backgroundColor: COLORS[i % COLORS.length] }}
          animate={{ height: ["30%", "100%", "45%", "80%", "30%"] }}
          transition={{ duration: 1.2 + (i % 3) * 0.25, repeat: Infinity, ease: "easeInOut", delay: i * 0.09 }}
        />
      ))}
    </div>
  );
}

/**
 * One bar per friend: how well a track fits each person. Levels are bands,
 * not calibrated percentages, so we never print a number.
 */
export function FitEqualizer({
  fits,
  size = "md",
}: {
  fits: Array<{ name: string; level: number; band: string }>;
  size?: "sm" | "md";
}) {
  const h = size === "sm" ? 34 : 120;
  return (
    <div className="flex items-end gap-2" role="list" aria-label="How this fits each friend">
      {fits.map((f, i) => (
        <div key={`${f.name}-${i}`} role="listitem" className="flex flex-col items-center gap-1" title={`${f.name}: ${f.band}`}>
          <div className="flex items-end rounded-md bg-white/10 p-0.5" style={{ height: h, width: size === "sm" ? 9 : 26 }}>
            <motion.div
              className="w-full rounded-[4px]"
              style={{ backgroundColor: COLORS[i % COLORS.length] }}
              initial={{ height: 0 }}
              whileInView={{ height: `${Math.round(Math.max(0.12, f.level) * 100)}%` }}
              viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 120, damping: 14, delay: i * 0.08 }}
            />
          </div>
          {size === "md" && (
            <span className="max-w-14 truncate font-mono text-[10px] uppercase tracking-wide opacity-70">{f.name}</span>
          )}
          <span className="sr-only">
            {f.name}: {f.band}
          </span>
        </div>
      ))}
    </div>
  );
}

export function bandLevel(band: string, score: number): number {
  if (band === "Strong fit") return Math.max(0.78, Math.min(1, score));
  if (band === "Some fit") return Math.min(0.72, Math.max(0.45, score));
  return Math.min(0.38, Math.max(0.15, score));
}
