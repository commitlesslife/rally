"use client";

import React, { useState } from "react";
import { Drawer } from "vaul";
import {
  X,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Flag,
} from "lucide-react";
import type { RankedRecommendation } from "@/domain/types";
import { CategoryArtwork } from "./CategoryArtwork";

interface ResultDetailSheetProps {
  item: RankedRecommendation | null;
  onClose: () => void;
}

export function ResultDetailSheet({ item, onClose }: ResultDetailSheetProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [reportField, setReportField] = useState("price");
  const [reportNote, setReportNote] = useState("");
  const [reportSent, setReportSent] = useState(false);

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;
    const res = await fetch("/api/catalog/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activityId: item.activity.id,
        fieldName: reportField,
        note: reportNote.trim() || null,
      }),
    });
    if (res.ok) {
      setReportSent(true);
      setReportNote("");
    }
  }

  return (
    <Drawer.Root
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) {
          setReportOpen(false);
          setReportSent(false);
          onClose();
        }
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-[#24212B]/45" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] shadow-2xl focus:outline-none sm:bottom-6 sm:rounded-2xl">
          {/* Mobile swipe grabber handle */}
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-[#DDD5C7]" />

          {item && (
            <>
              {/* Sticky header */}
              <div className="flex items-start justify-between gap-4 border-b border-[#DDD5C7]/80 px-5 pb-3 pt-3 sm:px-6">
                <div className="min-w-0">
                  <span className="font-mono-data text-xs uppercase tracking-wider text-[#59415F]">
                    {item.activity.kind.replace("_", " ")} ·{" "}
                    {item.activity.localityName ??
                      item.activity.destinationName ??
                      "Hyderabad"}
                  </span>
                  <Drawer.Title className="font-display mt-1 text-2xl font-bold text-[#24212B]">
                    {item.activity.title}
                  </Drawer.Title>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="rally-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] text-[#24212B]"
                  aria-label="Back to options"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable content */}
              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
                <CategoryArtwork
                  categoryId={item.activity.categoryId}
                  isDayTrip={item.activity.kind === "destination_activity"}
                  className="h-36 w-full"
                />

                <Drawer.Description className="text-sm leading-relaxed text-[#24212B]">
                  {item.activity.shortSummary}
                </Drawer.Description>

                {/* Cost & practical facts */}
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] p-4 sm:grid-cols-2">
                  <div>
                    <p className="font-mono-data text-[11px] uppercase tracking-wider text-[#5C5666]">
                      Cost breakdown
                    </p>
                    <p className="font-mono-data mt-1 text-sm font-semibold text-[#24212B]">
                      {item.cost.displayLabel}
                    </p>
                    {item.cost.uncertaintyNote && (
                      <p className="mt-1 text-xs text-[#5C5666]">
                        {item.cost.uncertaintyNote}
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="font-mono-data text-[11px] uppercase tracking-wider text-[#5C5666]">
                      Schedule &amp; travel
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#24212B]">
                      {item.activity.recurringScheduleText ??
                        "Check official page for hours"}
                    </p>
                    <p className="font-mono-data mt-1 text-xs text-[#5C5666]">
                      {item.activity.approxTravelMinutes
                        ? `About ${item.activity.approxTravelMinutes} min · ${item.activity.travelEstimateSource ?? "estimate"}`
                        : "Travel time not confirmed"}
                    </p>
                  </div>
                </div>

                {/* Group fit */}
                <div className="space-y-3">
                  <h3 className="font-mono-data text-xs font-semibold uppercase tracking-wider text-[#59415F]">
                    How it fits the group
                  </h3>
                  <p className="text-sm text-[#24212B]">
                    <span className="font-semibold">Why it fits:</span>{" "}
                    {item.whyItFits}
                  </p>
                  <p className="text-sm text-[#5C5666]">
                    <span className="font-semibold text-[#24212B]">
                      Trade-off:
                    </span>{" "}
                    {item.tradeOff}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.participantFits.map((pf) => (
                      <div
                        key={pf.participantId}
                        className="flex items-center gap-2 rounded-full border border-[#DDD5C7] bg-white px-3 py-1 text-xs"
                      >
                        <span className="font-semibold text-[#24212B]">
                          {pf.displayLabel}
                        </span>
                        <span
                          className={`font-mono-data rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            pf.band === "Strong fit"
                              ? "bg-[#D6E86A] text-[#24212B]"
                              : pf.band === "Some fit"
                                ? "bg-[#EFE9F1] text-[#59415F]"
                                : "bg-[#FDF1D6] text-[#6D4600]"
                          }`}
                        >
                          {pf.band}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Unknowns & age/accessibility */}
                <div className="space-y-2 rounded-xl border border-[#DDD5C7] bg-white p-4">
                  <p className="font-mono-data text-[11px] uppercase tracking-wider text-[#5C5666]">
                    Source, age &amp; unknowns
                  </p>
                  <p className="text-xs text-[#24212B]">
                    <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5 text-[#59415F]" />
                    {item.activity.sourceAttribution} · checked{" "}
                    {new Date(item.activity.checkedAt).toLocaleDateString(
                      "en-IN",
                      { day: "numeric", month: "short", year: "numeric" },
                    )}
                  </p>
                  {item.activity.ageNote && (
                    <p className="text-xs text-[#5C5666]">
                      Age &amp; access: {item.activity.ageNote}
                    </p>
                  )}
                  {item.unknowns.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.unknowns.map((u) => (
                        <span
                          key={u}
                          className="inline-flex items-center gap-1 rounded-full bg-[#FDF1D6] px-2.5 py-1 text-[11px] font-medium text-[#6D4600]"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {u}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Report wrong detail */}
                <div>
                  {!reportOpen ? (
                    <button
                      type="button"
                      onClick={() => setReportOpen(true)}
                      className="rally-interactive inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-[#5C5666] hover:text-[#24212B]"
                    >
                      <Flag className="h-3.5 w-3.5" /> Report a wrong or stale
                      detail
                    </button>
                  ) : reportSent ? (
                    <p className="rounded-xl bg-[#ECF4B5] px-3 py-2 text-xs font-medium text-[#24212B]">
                      Thanks — flagged for review without storing your identity.
                    </p>
                  ) : (
                    <form
                      onSubmit={handleReportSubmit}
                      className="space-y-2.5 rounded-xl border border-[#DDD5C7] bg-[#F5F0E7] p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#24212B]">
                          Which detail looks wrong?
                        </span>
                        <button
                          type="button"
                          onClick={() => setReportOpen(false)}
                          className="text-xs text-[#5C5666]"
                        >
                          Cancel
                        </button>
                      </div>
                      <select
                        value={reportField}
                        onChange={(e) => setReportField(e.target.value)}
                        className="min-h-[40px] w-full rounded-lg border border-[#DDD5C7] bg-white px-2.5 text-xs"
                      >
                        <option value="price">Price changed or wrong</option>
                        <option value="hours">
                          Opening hours / schedule wrong
                        </option>
                        <option value="closed">
                          Venue closed or event ended
                        </option>
                        <option value="age_rule">
                          Age or accessibility note missing
                        </option>
                        <option value="link">Official link broken</option>
                        <option value="other">Other detail</option>
                      </select>
                      <input
                        type="text"
                        value={reportNote}
                        onChange={(e) => setReportNote(e.target.value)}
                        placeholder="Optional short note"
                        maxLength={300}
                        className="min-h-[40px] w-full rounded-lg border border-[#DDD5C7] bg-white px-2.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="rally-interactive min-h-[40px] rounded-lg border border-[#24212B] bg-[#D6E86A] px-3 py-1.5 text-xs font-bold text-[#24212B]"
                      >
                        Submit report
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Sticky footer CTA (never clipped below scroll fold) */}
              <div className="flex flex-col gap-2.5 border-t border-[#DDD5C7] bg-[#FFFBF4] px-5 py-3.5 sm:flex-row sm:rounded-b-2xl sm:px-6">
                <a
                  href={item.activity.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rally-interactive ticket-stub-border inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#E85D43] px-5 py-2.5 text-sm font-bold text-[#24212B] hover:bg-[#D64B31]"
                >
                  Open official details
                  <ExternalLink className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="rally-interactive inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#DDD5C7] bg-white px-5 py-2.5 text-sm font-semibold text-[#24212B]"
                >
                  Back to options
                </button>
              </div>
            </>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
