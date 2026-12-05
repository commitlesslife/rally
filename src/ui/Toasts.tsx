"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { useSound } from "./sound/SoundProvider";

type Tone = "magenta" | "lime" | "cyan" | "tangerine" | "danger";

interface Toast {
  id: number;
  title: string;
  body?: string;
  emoji?: string;
  tone: Tone;
}

interface ToastContextValue {
  toast: (t: Omit<Toast, "id" | "tone"> & { tone?: Tone; silent?: boolean }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE: Record<Tone, string> = {
  magenta: "bg-magenta text-night",
  lime: "bg-lime text-night",
  cyan: "bg-cyan text-night",
  tangerine: "bg-tangerine text-night",
  danger: "bg-danger text-night",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const { sfx } = useSound();

  const toast = useCallback<ToastContextValue["toast"]>(
    ({ tone = "lime", silent, ...t }) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-2), { id, tone, ...t }]);
      if (!silent) sfx(tone === "danger" ? "error" : "pop");
      setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3800);
    },
    [sfx],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence>
          {toasts.map((t, i) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 40, scale: 0.8, rotate: i % 2 ? 3 : -3 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: i % 2 ? 1 : -1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className={`pointer-events-auto flex max-w-sm items-start gap-3 rounded-2xl px-4 py-3 shadow-[0_6px_0_rgba(0,0,0,0.5)] ${TONE[t.tone]}`}
            >
              {t.emoji && (
                <span className="text-2xl" aria-hidden>
                  {t.emoji}
                </span>
              )}
              <div>
                <p className="font-display font-bold leading-tight">{t.title}</p>
                {t.body && <p className="mt-0.5 text-sm opacity-80">{t.body}</p>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
