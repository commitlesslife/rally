"use client";

import React from "react";
import { X, Lock, Clock, Database } from "lucide-react";

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyModal({ open, onClose }: PrivacyModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#24212B]/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-6 shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono-data text-xs uppercase tracking-wider text-[#59415F]">
              How Rally works
            </p>
            <h2
              id="privacy-modal-title"
              className="font-display mt-1 text-2xl font-bold text-[#24212B]"
            >
              Privacy &amp; Data Provenance
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rally-interactive flex h-11 w-11 items-center justify-center rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B]"
            aria-label="Close privacy details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#24212B]">
          <div className="flex gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#59415F]" />
            <div>
              <p className="font-semibold">No accounts, no exact GPS</p>
              <p className="text-[#5C5666]">
                Guests join with a temporary nickname. Rally uses your chosen
                neighborhood or landmark—never your home address or live
                device location.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#59415F]" />
            <div>
              <p className="font-semibold">Plans expire automatically</p>
              <p className="text-[#5C5666]">
                Shared plans and participant preferences expire 24 hours after
                the outing (or 7 days after creation), and hosts can delete a
                plan anytime.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#59415F]" />
            <div>
              <p className="font-semibold">Honest sources &amp; unknowns</p>
              <p className="text-[#5C5666]">
                Every listing shows its source and last-checked date. Unknown
                prices or unconfirmed hours are never guessed or treated as free.
                Current pilot records are marked as demo fixtures until
                organizer-confirmed.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rally-interactive min-h-[44px] rounded-xl border-[1.5px] border-[#24212B] bg-[#D6E86A] px-5 py-2.5 text-sm font-semibold text-[#24212B]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
