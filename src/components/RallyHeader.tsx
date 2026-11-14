"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, ShieldCheck } from "lucide-react";
import { PrivacyModal } from "./PrivacyModal";

interface RallyHeaderProps {
  currentStep?: 1 | 2 | 3;
}

const STEPS = [
  { num: 1, label: "Plan" },
  { num: 2, label: "Group" },
  { num: 3, label: "Results" },
] as const;

export function RallyHeader({ currentStep }: RallyHeaderProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [storageMode, setStorageMode] = useState<
    "postgres" | "postgres_unavailable" | "memory_demo" | null
  >(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { storageMode?: "postgres" | "postgres_unavailable" | "memory_demo" }) => {
        if (active && data.storageMode) {
          setStorageMode(data.storageMode);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <header className="border-b border-[#DDD5C7] bg-[#F5F0E7]/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="rally-interactive inline-flex items-center gap-2.5 rounded-lg px-1 py-1 text-[#24212B]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#24212B] bg-[#D6E86A] text-[#24212B]">
              <MapPin className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight">
              Rally
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {storageMode === "memory_demo" && (
              <span className="font-mono-data hidden rounded-full border border-[#DDD5C7] bg-[#FDF1D6] px-2.5 py-1 text-[11px] font-medium text-[#6D4600] sm:inline-flex">
                Demo mode (ephemeral)
              </span>
            )}
            {storageMode === "postgres_unavailable" && (
              <span className="font-mono-data inline-flex rounded-full border border-[#8E2318] bg-[#FDE8E5] px-2.5 py-1 text-[11px] font-medium text-[#8E2318]">
                DB offline
              </span>
            )}
            <span className="font-mono-data inline-flex items-center gap-1.5 rounded-full border border-[#DDD5C7] bg-[#FFFBF4] px-3 py-1 text-xs font-medium text-[#24212B]">
              <span className="h-2 w-2 rounded-full bg-[#E85D43]" aria-hidden="true" />
              Hyderabad
            </span>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="rally-interactive inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#5C5666] hover:bg-[#FFFBF4] hover:text-[#24212B]"
              aria-label="About Rally data sources and privacy"
            >
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Privacy &amp; Data</span>
            </button>
          </div>
        </div>

        {currentStep && (
          <nav
            aria-label="Planning progress"
            className="mx-auto flex max-w-5xl items-center gap-2 border-t border-[#DDD5C7]/70 px-4 py-2 sm:px-6"
          >
            {STEPS.map((step, idx) => {
              const isActive = step.num === currentStep;
              const isDone = step.num < currentStep;
              return (
                <React.Fragment key={step.num}>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span
                      className={`font-mono-data flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold ${
                        isActive
                          ? "border-[#24212B] bg-[#D6E86A] text-[#24212B]"
                          : isDone
                            ? "border-[#59415F] bg-[#59415F] text-white"
                            : "border-[#DDD5C7] bg-[#FFFBF4] text-[#5C5666]"
                      }`}
                    >
                      {step.num}
                    </span>
                    <span
                      className={
                        isActive
                          ? "font-semibold text-[#24212B]"
                          : "text-[#5C5666]"
                      }
                    >
                      {step.label}
                    </span>
                  </div>
                  {idx < STEPS.length - 1 && (
                    <span className="h-px w-4 bg-[#DDD5C7]" aria-hidden="true" />
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        )}
      </header>

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </>
  );
}
