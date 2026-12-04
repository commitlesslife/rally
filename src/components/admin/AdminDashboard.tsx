"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ActivityForm,
  type ActivityPrefill,
  type AdminActivity,
  type AdminSourceOption,
} from "./ActivityForm";
import { ImportQueue } from "./ImportQueue";

interface Overview {
  storageMode: string;
  activePlans: number;
  activeParticipants: number;
  feedbackLast7Days: number;
  openReports: number;
  activities: number;
  staleActivities: number;
  demoOnlyActivities: number;
  permittedActivities: number;
}

interface Report {
  id: string;
  activityId: string;
  activityTitle: string | null;
  fieldName: string;
  note: string | null;
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

interface OverviewResponse {
  overview: Overview;
  activities: AdminActivity[];
  reports: Report[];
  sources: AdminSourceOption[];
}

type Tab = "catalog" | "imports" | "reports";
type Editing =
  | AdminActivity
  | "new"
  | { promote: true; candidateId: string; prefill: ActivityPrefill }
  | null;
type CatalogFilter = "all" | "stale" | "demo_only" | "permitted";

function Stat({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${warn ? "border-[#B23A2B] bg-[#FBE9E5]" : "border-[#DDD5C7] bg-[#FFFBF4]"}`}>
      <p className="font-mono-data text-[11px] uppercase tracking-wider text-[#59415F]">{label}</p>
      <p className="font-display mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone: "ok" | "warn" | "muted" }) {
  const cls =
    tone === "ok"
      ? "bg-[#E3F0E8] text-[#1F5C46]"
      : tone === "warn"
        ? "bg-[#FBE9E5] text-[#B23A2B]"
        : "bg-[#EFEAE0] text-[#5C5666]";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{children}</span>;
}

export function AdminDashboard() {
  const router = useRouter();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("catalog");
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Editing>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.status === 401) {
      router.refresh();
      return;
    }
    if (!res.ok) {
      setError("Could not load admin data (is the database reachable?).");
      return;
    }
    setData((await res.json()) as OverviewResponse);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleActivities = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.activities.filter((a) => {
      if (filter === "stale" && !a.stale) return false;
      if (filter === "demo_only" && a.permissionStatus !== "demo_only") return false;
      if (filter === "permitted" && a.permissionStatus !== "permitted") return false;
      if (q && !`${a.title} ${a.localityName ?? ""} ${a.id}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, filter, query]);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  async function resolve(report: Report) {
    const note = window.prompt("Resolution note (optional)", "") ;
    if (note === null) return;
    const res = await fetch(`/api/admin/reports/${report.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolutionNote: note.trim() || null }),
    });
    if (res.ok) await load();
  }

  if (error) return <p role="alert" className="text-[#B23A2B]">{error}</p>;
  if (!data) return <p className="text-[#5C5666]">Loading admin…</p>;

  const o = data.overview;
  const openReports = data.reports.filter((r) => !r.resolvedAt);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-data text-xs uppercase tracking-wider text-[#59415F]">Rally admin · {o.storageMode}</p>
          <h1 className="font-display text-3xl font-bold">Catalog & ops</h1>
        </div>
        <button onClick={() => void logout()} className="rounded-xl border border-[#DDD5C7] px-3 py-1.5 text-sm">
          Sign out
        </button>
      </header>

      {o.storageMode === "memory_demo" && (
        <p className="rounded-xl bg-[#FFF4D6] p-3 text-sm">
          Running without <code>DATABASE_URL</code>: edits are kept in memory and lost on restart.
        </p>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Active plans" value={o.activePlans} />
        <Stat label="Participants" value={o.activeParticipants} />
        <Stat label="Votes (7d)" value={o.feedbackLast7Days} />
        <Stat label="Open reports" value={o.openReports} warn={o.openReports > 0} />
        <Stat label="Activities" value={o.activities} />
        <Stat label="Permitted" value={o.permittedActivities} />
        <Stat label="Demo only" value={o.demoOnlyActivities} warn={o.demoOnlyActivities > 0} />
        <Stat label="Need re-check" value={o.staleActivities} warn={o.staleActivities > 0} />
      </section>

      <nav className="flex gap-2 border-b border-[#DDD5C7]" role="tablist">
        {(["catalog", "imports", "reports"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${
              tab === t ? "border-[#1F5C46] text-[#1F5C46]" : "border-transparent text-[#5C5666]"
            }`}
          >
            {t === "catalog"
              ? "Catalog"
              : t === "imports"
                ? "Import queue"
                : `Reports (${openReports.length} open)`}
          </button>
        ))}
      </nav>

      {(tab === "catalog" || tab === "imports") && editing && (
        <section className="rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-5">
          <ActivityForm
            key={editing === "new" ? "new" : "promote" in editing ? editing.candidateId : editing.id}
            activity={editing === "new" || "promote" in editing ? null : editing}
            prefill={editing !== "new" && "promote" in editing ? editing.prefill : undefined}
            candidateId={editing !== "new" && "promote" in editing ? editing.candidateId : undefined}
            sources={data.sources}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              void load();
            }}
          />
        </section>
      )}

      {tab === "catalog" && !editing && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, locality, id"
              className="w-60 rounded-lg border border-[#DDD5C7] bg-white px-3 py-1.5 text-sm"
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as CatalogFilter)}
              className="rounded-lg border border-[#DDD5C7] bg-white px-2 py-1.5 text-sm"
            >
              <option value="all">All</option>
              <option value="stale">Needs re-check</option>
              <option value="demo_only">Demo only</option>
              <option value="permitted">Permitted</option>
            </select>
            <button
              onClick={() => setEditing("new")}
              className="ml-auto rounded-xl bg-[#1F5C46] px-3 py-1.5 text-sm font-semibold text-white"
            >
              + Add activity
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#DDD5C7] bg-[#FFFBF4]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#EFEAE0] text-xs uppercase tracking-wide text-[#59415F]">
                <tr>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Locality</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Checked</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {visibleActivities.map((a) => (
                  <tr key={a.id} className="border-t border-[#EFEAE0]">
                    <td className="px-3 py-2">
                      <p className="font-semibold">{a.title}</p>
                      <p className="font-mono-data text-[11px] text-[#5C5666]">{a.id}</p>
                    </td>
                    <td className="px-3 py-2">{a.localityName ?? "—"}</td>
                    <td className="px-3 py-2">
                      {a.priceUnit === "free"
                        ? "Free"
                        : a.priceMinPaise == null
                          ? <Pill tone="warn">unknown</Pill>
                          : `₹${a.priceMinPaise / 100}${a.priceMaxPaise != null && a.priceMaxPaise !== a.priceMinPaise ? `–${a.priceMaxPaise / 100}` : ""}`}
                    </td>
                    <td className="space-x-1 px-3 py-2">
                      <Pill tone={a.permissionStatus === "permitted" ? "ok" : a.permissionStatus === "revoked" ? "warn" : "muted"}>
                        {a.permissionStatus}
                      </Pill>
                      <Pill tone={a.dataStatus === "verified_current" ? "ok" : a.dataStatus === "expired" ? "warn" : "muted"}>
                        {a.dataStatus}
                      </Pill>
                      {a.stale && <Pill tone="warn">re-check</Pill>}
                    </td>
                    <td className="px-3 py-2 text-xs">{new Date(a.checkedAt).toLocaleDateString("en-IN")}</td>
                    <td className="px-3 py-2 text-right">
                      <button onClick={() => setEditing(a)} className="rounded-lg border border-[#DDD5C7] px-2.5 py-1 text-xs font-semibold">
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {visibleActivities.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-[#5C5666]">No activities match.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "imports" && !editing && (
        <ImportQueue
          onPromote={(candidateId, prefill) => setEditing({ promote: true, candidateId, prefill })}
        />
      )}

      {tab === "reports" && (
        <section className="space-y-2">
          {data.reports.length === 0 && <p className="text-[#5C5666]">No reports yet.</p>}
          {data.reports.map((r) => (
            <article
              key={r.id}
              className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3 ${
                r.resolvedAt ? "border-[#EFEAE0] opacity-60" : "border-[#DDD5C7] bg-[#FFFBF4]"
              }`}
            >
              <div>
                <p className="font-semibold">
                  {r.activityTitle ?? r.activityId} · <Pill tone="warn">{r.fieldName}</Pill>
                </p>
                {r.note && <p className="mt-1 text-sm">“{r.note}”</p>}
                <p className="mt-1 text-xs text-[#5C5666]">
                  Reported {new Date(r.createdAt).toLocaleString("en-IN")}
                  {r.resolvedAt && ` · resolved ${new Date(r.resolvedAt).toLocaleDateString("en-IN")}`}
                  {r.resolutionNote && ` — ${r.resolutionNote}`}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const a = data.activities.find((x) => x.id === r.activityId);
                    if (a) {
                      setEditing(a);
                      setTab("catalog");
                    }
                  }}
                  className="rounded-lg border border-[#DDD5C7] px-2.5 py-1 text-xs font-semibold"
                >
                  Edit activity
                </button>
                {!r.resolvedAt && (
                  <button
                    onClick={() => void resolve(r)}
                    className="rounded-lg bg-[#1F5C46] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Resolve
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
