"use client";

import { useCallback, useEffect, useState } from "react";
import { HYDERABAD_LOCALITIES } from "@/content/taxonomy";
import { seedPoint } from "@/content/geo";
import { haversineKm } from "@/domain/travel";
import type { ActivityPrefill } from "./ActivityForm";

interface Candidate {
  id: string;
  sourceId: string;
  sourceLicense: string;
  name: string;
  suggestedCategoryId: string | null;
  lat: number;
  lng: number;
  website: string | null;
  openingHours: string | null;
  feeTag: string | null;
  rawTags: Record<string, string>;
}

/** Nearest seed locality within 5 km (helps travel estimates), else none. */
function nearestLocalityId(lat: number, lng: number): string | null {
  let best: { id: string; km: number } | null = null;
  for (const l of HYDERABAD_LOCALITIES) {
    const p = seedPoint(l.id);
    if (!p) continue;
    const km = haversineKm(p, { lat, lng });
    if (!best || km < best.km) best = { id: l.id, km };
  }
  return best && best.km <= 5 ? best.id : null;
}

function osmUrl(candidateId: string): string | null {
  const m = /^osm:(node|way|relation)\/(\d+)$/.exec(candidateId);
  return m ? `https://www.openstreetmap.org/${m[1]}/${m[2]}` : null;
}

export function candidateToPrefill(c: Candidate): ActivityPrefill {
  const free = c.feeTag === "no";
  const category = c.suggestedCategoryId ?? "outdoors";
  return {
    title: c.name,
    shortSummary: "",
    categoryId: category,
    lat: c.lat,
    lng: c.lng,
    localityId: nearestLocalityId(c.lat, c.lng),
    officialUrl: c.website ?? osmUrl(c.id) ?? "",
    recurringScheduleText: c.openingHours,
    priceUnit: free ? "free" : null,
    priceMinPaise: free ? 0 : null,
    priceMaxPaise: free ? 0 : null,
    indoorOutdoor: category === "outdoors" ? "outdoor" : null,
    sourceId: c.sourceId,
    sourceLicense: c.sourceLicense,
    permissionStatus: "permitted",
    dataStatus: "source_listed",
  };
}

export function ImportQueue({
  onPromote,
}: {
  onPromote: (candidateId: string, prefill: ActivityPrefill) => void;
}) {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [available, setAvailable] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/candidates?status=pending", { cache: "no-store" });
    if (!res.ok) {
      setError("Could not load the import queue.");
      return;
    }
    const body = (await res.json()) as { available: boolean; candidates: Candidate[] };
    setAvailable(body.available);
    setCandidates(body.candidates);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function reject(id: string) {
    const res = await fetch("/api/admin/candidates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "rejected" }),
    });
    if (res.ok) setCandidates((prev) => prev?.filter((c) => c.id !== id) ?? null);
  }

  if (error) return <p role="alert" className="text-[#B23A2B]">{error}</p>;
  if (!candidates) return <p className="text-[#5C5666]">Loading import queue…</p>;
  if (!available) {
    return (
      <p className="rounded-xl bg-[#FFF4D6] p-3 text-sm">
        The import queue needs Postgres. Set <code>DATABASE_URL</code>, then run{" "}
        <code>npm run import:osm</code>.
      </p>
    );
  }
  if (candidates.length === 0) {
    return (
      <p className="text-[#5C5666]">
        Queue is empty. Run <code>npm run import:osm</code> to pull places from OpenStreetMap.
      </p>
    );
  }

  return (
    <section className="space-y-2">
      <p className="text-xs text-[#5C5666]">
        Showing up to 100 pending places, best-documented first. Data © OpenStreetMap contributors
        (ODbL). Check each place against its official source before marking it verified.
      </p>
      <div className="overflow-x-auto rounded-xl border border-[#DDD5C7] bg-[#FFFBF4]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#EFEAE0] text-xs uppercase tracking-wide text-[#59415F]">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Hours / fee</th>
              <th className="px-3 py-2">Links</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {candidates.map((c) => (
              <tr key={c.id} className="border-t border-[#EFEAE0]">
                <td className="px-3 py-2">
                  <p className="font-semibold">{c.name}</p>
                  <p className="font-mono-data text-[11px] text-[#5C5666]">{c.id}</p>
                </td>
                <td className="px-3 py-2">{c.suggestedCategoryId ?? "—"}</td>
                <td className="px-3 py-2 text-xs">
                  {c.openingHours ?? "hours unknown"}
                  {c.feeTag ? ` · fee: ${c.feeTag}` : ""}
                </td>
                <td className="space-x-2 px-3 py-2 text-xs">
                  {c.website && (
                    <a className="underline" href={c.website} target="_blank" rel="noreferrer noopener">
                      website
                    </a>
                  )}
                  {osmUrl(c.id) && (
                    <a className="underline" href={osmUrl(c.id)!} target="_blank" rel="noreferrer noopener">
                      OSM
                    </a>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  <button
                    onClick={() => onPromote(c.id, candidateToPrefill(c))}
                    className="mr-2 rounded-lg bg-[#1F5C46] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Review &amp; add
                  </button>
                  <button
                    onClick={() => void reject(c.id)}
                    className="rounded-lg border border-[#DDD5C7] px-2.5 py-1 text-xs font-semibold"
                  >
                    Reject
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
