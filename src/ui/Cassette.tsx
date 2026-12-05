"use client";

import { useId } from "react";

type Tone = "magenta" | "tangerine" | "lime" | "cyan" | "violet";

const SHELL: Record<Tone, { shell: string; edge: string }> = {
  magenta: { shell: "#ff4f8b", edge: "#c72a64" },
  tangerine: { shell: "#ff8a3d", edge: "#c95e1c" },
  lime: { shell: "#c9f25d", edge: "#8fb52a" },
  cyan: { shell: "#5ce1e6", edge: "#2aa7ac" },
  violet: { shell: "#9b7bff", edge: "#6c4ee0" },
};

function Reel({ cx, cy, r, spinning, speed }: { cx: number; cy: number; r: number; spinning: boolean; speed: number }) {
  return (
    <g
      style={{
        transformOrigin: `${cx}px ${cy}px`,
        animation: `spin-reel ${2.4 / speed}s linear infinite`,
        animationPlayState: spinning ? "running" : "paused",
      }}
    >
      <circle cx={cx} cy={cy} r={r} fill="#f4ecda" />
      <circle cx={cx} cy={cy} r={r * 0.42} fill="#15111e" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <rect
          key={deg}
          x={cx - 2}
          y={cy - r * 0.95}
          width={4}
          height={r * 0.34}
          rx={2}
          fill="#15111e"
          transform={`rotate(${deg} ${cx} ${cy})`}
        />
      ))}
    </g>
  );
}

/**
 * Original SVG cassette. Reels spin while `spinning`; the left reel's tape pack
 * shrinks as `progress` (0..1) grows, like a tape actually playing.
 */
export function Cassette({
  label = "RALLY MIX",
  sublabel = "vol. 1",
  tone = "magenta",
  spinning = true,
  speed = 1,
  progress = 0.35,
  side = "A",
  className,
}: {
  label?: string;
  sublabel?: string;
  tone?: Tone;
  spinning?: boolean;
  speed?: number;
  progress?: number;
  side?: "A" | "B";
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const c = SHELL[tone];
  const p = Math.min(1, Math.max(0, progress));
  const leftPack = 30 - p * 14;
  const rightPack = 16 + p * 14;

  return (
    <svg viewBox="0 0 320 204" className={className} role="img" aria-label={`Cassette: ${label} ${sublabel}`}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={c.shell} />
          <stop offset="1" stopColor={c.edge} />
        </linearGradient>
      </defs>
      {/* shell */}
      <rect x="4" y="4" width="312" height="196" rx="18" fill={`url(#g${id})`} stroke="#15111e" strokeWidth="4" />
      {/* screws */}
      {[
        [18, 18],
        [302, 18],
        [18, 186],
        [302, 186],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="5" fill="#15111e" opacity="0.6" />
          <path d={`M${x! - 3} ${y} h6`} stroke="#f4ecda" strokeWidth="1.2" opacity="0.6" />
        </g>
      ))}
      {/* paper label */}
      <rect x="26" y="20" width="268" height="122" rx="10" fill="#f4ecda" />
      <rect x="26" y="20" width="268" height="24" rx="10" fill="#15111e" opacity="0.08" />
      <text x="40" y="38" fontFamily="var(--font-space-mono), monospace" fontSize="11" fill="#5a4f6b">
        SIDE {side}
      </text>
      <text x="280" y="38" textAnchor="end" fontFamily="var(--font-space-mono), monospace" fontSize="11" fill="#5a4f6b">
        ◉ REC
      </text>
      <text x="40" y="66" fontFamily="var(--font-caveat), cursive" fontSize="26" fontWeight="700" fill="#1b1626">
        {label.length > 22 ? `${label.slice(0, 21)}…` : label}
      </text>
      <text x="280" y="66" textAnchor="end" fontFamily="var(--font-caveat), cursive" fontSize="20" fill="#e0306f">
        {sublabel}
      </text>
      {/* tape window */}
      <rect x="70" y="78" width="180" height="52" rx="26" fill="#15111e" />
      {/* tape packs */}
      <circle cx="110" cy="104" r={leftPack} fill="#3b2a1f" />
      <circle cx="210" cy="104" r={rightPack} fill="#3b2a1f" />
      <Reel cx={110} cy={104} r={14} spinning={spinning} speed={speed} />
      <Reel cx={210} cy={104} r={14} spinning={spinning} speed={speed} />
      {/* bottom trapezoid */}
      <path d="M70 200 L90 160 H230 L250 200 Z" fill="#15111e" opacity="0.85" />
      <circle cx="120" cy="182" r="6" fill={c.edge} />
      <circle cx="200" cy="182" r="6" fill={c.edge} />
      <rect x="150" y="174" width="20" height="14" rx="3" fill={c.edge} />
    </svg>
  );
}
