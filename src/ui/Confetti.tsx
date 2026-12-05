"use client";

import { createContext, useCallback, useContext, useEffect, useRef } from "react";

const COLORS = ["#ff4f8b", "#ff8a3d", "#c9f25d", "#5ce1e6", "#9b7bff", "#f4ecda"];
const NOTES = ["♪", "♫", "♬"];

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  color: string;
  note: string | null;
  life: number;
}

const ConfettiContext = createContext<((opts?: { x?: number; y?: number; count?: number }) => void) | null>(null);

/** Canvas confetti: tape snippets and music notes. Skipped for reduced motion. */
export function ConfettiProvider({ children }: { children: React.ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pieces = useRef<Piece[]>([]);
  const raf = useRef<number | null>(null);

  const loop = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = window.devicePixelRatio || 1;
    pieces.current = pieces.current.filter((p) => p.life > 0 && p.y < canvas.height / dpr + 40);
    for (const p of pieces.current) {
      p.vy += 0.32;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 1;
      ctx.save();
      ctx.translate(p.x * dpr, p.y * dpr);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, p.life / 30);
      ctx.fillStyle = p.color;
      if (p.note) {
        ctx.font = `${18 * dpr}px system-ui`;
        ctx.fillText(p.note, -6 * dpr, 6 * dpr);
      } else {
        ctx.fillRect((-p.w / 2) * dpr, (-p.h / 2) * dpr, p.w * dpr, p.h * dpr);
      }
      ctx.restore();
    }
    if (pieces.current.length) raf.current = requestAnimationFrame(loop);
    else raf.current = null;
  }, []);

  const fire = useCallback(
    (opts: { x?: number; y?: number; count?: number } = {}) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const x = opts.x ?? window.innerWidth / 2;
      const y = opts.y ?? window.innerHeight * 0.35;
      const count = opts.count ?? 90;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 4 + Math.random() * 9;
        pieces.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 6,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.3,
          w: 6 + Math.random() * 10,
          h: 3 + Math.random() * 4,
          color: COLORS[i % COLORS.length]!,
          note: Math.random() < 0.15 ? NOTES[i % NOTES.length]! : null,
          life: 90 + Math.random() * 60,
        });
      }
      if (raf.current === null) raf.current = requestAnimationFrame(loop);
    },
    [loop],
  );

  useEffect(() => {
    const resize = () => {
      const c = canvasRef.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      c.width = window.innerWidth * dpr;
      c.height = window.innerHeight * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, []);

  return (
    <ConfettiContext.Provider value={fire}>
      {children}
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-[55] h-full w-full" />
    </ConfettiContext.Provider>
  );
}

export function useConfetti() {
  const ctx = useContext(ConfettiContext);
  if (!ctx) throw new Error("useConfetti must be used inside <ConfettiProvider>");
  return ctx;
}
