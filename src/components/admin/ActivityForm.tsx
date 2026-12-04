"use client";

import { useState } from "react";
import {
  ACTIVITY_CATEGORIES,
  AVOID_TAGS,
  HYDERABAD_LOCALITIES,
  INTEREST_TAGS,
  MOOD_OPTIONS,
} from "@/content/taxonomy";

export interface AdminActivity {
  id: string;
  kind: string;
  title: string;
  shortSummary: string;
  categoryId: string;
  tagIds: string[];
  moodTags: string[];
  avoidConflicts: string[];
  localityId: string | null;
  localityName: string | null;
  lat: number | null;
  lng: number | null;
  recurringScheduleText: string | null;
  durationMinutes: number | null;
  approxTravelMinutes: number | null;
  groupMin: number | null;
  groupMax: number | null;
  priceMinPaise: number | null;
  priceMaxPaise: number | null;
  priceUnit: "per_person" | "group_total" | "free" | null;
  mandatoryFeeNote: string | null;
  ageMin: number | null;
  ageNote: string | null;
  indoorOutdoor: "indoor" | "outdoor" | "mixed" | null;
  bookingRequired: boolean | null;
  officialUrl: string;
  sourceId: string;
  sourceName: string;
  permissionStatus: "demo_only" | "permitted" | "revoked";
  dataStatus: "verified_current" | "source_listed" | "needs_confirmation" | "expired";
  checkedAt: string;
  validUntil: string | null;
  stale: boolean;
}

export interface AdminSourceOption {
  id: string;
  providerName: string;
}

type FormState = {
  kind: string;
  title: string;
  shortSummary: string;
  categoryId: string;
  tagIds: string[];
  moodTags: string[];
  avoidConflicts: string[];
  localityId: string;
  lat: string;
  lng: string;
  recurringScheduleText: string;
  durationMinutes: string;
  approxTravelMinutes: string;
  groupMin: string;
  groupMax: string;
  priceMinRupees: string;
  priceMaxRupees: string;
  priceUnit: string;
  mandatoryFeeNote: string;
  ageMin: string;
  ageNote: string;
  indoorOutdoor: string;
  bookingRequired: string;
  officialUrl: string;
  sourceId: string;
  sourceLicense: string;
  permissionStatus: AdminActivity["permissionStatus"];
  dataStatus: AdminActivity["dataStatus"];
  validUntil: string;
};

const str = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : String(v));
const intOrNull = (v: string) => (v.trim() === "" ? null : Math.round(Number(v)));
const textOrNull = (v: string) => (v.trim() === "" ? null : v.trim());
const rupeesToPaise = (v: string) => (v.trim() === "" ? null : Math.round(Number(v) * 100));

/** Pre-filled values when promoting an imported record. */
export type ActivityPrefill = Partial<AdminActivity> & { sourceLicense?: string };

function toFormState(a: ActivityPrefill | null, defaultSourceId: string): FormState {
  return {
    kind: a?.kind ?? "place",
    title: a?.title ?? "",
    shortSummary: a?.shortSummary ?? "",
    categoryId: a?.categoryId ?? ACTIVITY_CATEGORIES[0]!.id,
    tagIds: a?.tagIds ?? [],
    moodTags: a?.moodTags ?? [],
    avoidConflicts: a?.avoidConflicts ?? [],
    localityId: a?.localityId ?? "",
    lat: str(a?.lat),
    lng: str(a?.lng),
    recurringScheduleText: a?.recurringScheduleText ?? "",
    durationMinutes: str(a?.durationMinutes),
    approxTravelMinutes: str(a?.approxTravelMinutes),
    groupMin: str(a?.groupMin),
    groupMax: str(a?.groupMax),
    priceMinRupees: a?.priceMinPaise != null ? String(a.priceMinPaise / 100) : "",
    priceMaxRupees: a?.priceMaxPaise != null ? String(a.priceMaxPaise / 100) : "",
    priceUnit: a?.priceUnit ?? "",
    mandatoryFeeNote: a?.mandatoryFeeNote ?? "",
    ageMin: str(a?.ageMin),
    ageNote: a?.ageNote ?? "",
    indoorOutdoor: a?.indoorOutdoor ?? "",
    bookingRequired: a?.bookingRequired === null || a?.bookingRequired === undefined ? "" : String(a.bookingRequired),
    officialUrl: a?.officialUrl ?? "",
    sourceId: a?.sourceId ?? defaultSourceId,
    sourceLicense: a?.sourceLicense ?? "Rally curated",
    permissionStatus: a?.permissionStatus ?? "demo_only",
    dataStatus: a?.dataStatus ?? "needs_confirmation",
    validUntil: a?.validUntil ? a.validUntil.slice(0, 10) : "",
  };
}

function toPayload(f: FormState) {
  return {
    title: f.title.trim(),
    shortSummary: f.shortSummary.trim(),
    categoryId: f.categoryId,
    tagIds: f.tagIds,
    moodTags: f.moodTags,
    avoidConflicts: f.avoidConflicts,
    localityId: f.localityId || null,
    lat: f.lat.trim() === "" ? null : Number(f.lat),
    lng: f.lng.trim() === "" ? null : Number(f.lng),
    recurringScheduleText: textOrNull(f.recurringScheduleText),
    durationMinutes: intOrNull(f.durationMinutes),
    approxTravelMinutes: intOrNull(f.approxTravelMinutes),
    groupMin: intOrNull(f.groupMin),
    groupMax: intOrNull(f.groupMax),
    priceMinPaise: rupeesToPaise(f.priceMinRupees),
    priceMaxPaise: rupeesToPaise(f.priceMaxRupees),
    priceUnit: (f.priceUnit || null) as AdminActivity["priceUnit"],
    mandatoryFeeNote: textOrNull(f.mandatoryFeeNote),
    ageMin: intOrNull(f.ageMin),
    ageNote: textOrNull(f.ageNote),
    indoorOutdoor: (f.indoorOutdoor || null) as AdminActivity["indoorOutdoor"],
    bookingRequired: f.bookingRequired === "" ? null : f.bookingRequired === "true",
    officialUrl: f.officialUrl.trim(),
    permissionStatus: f.permissionStatus,
    dataStatus: f.dataStatus,
    // End of the chosen day in IST.
    validUntil: f.validUntil ? `${f.validUntil}T23:59:59+05:30` : null,
  };
}

const input = "mt-1 w-full rounded-lg border border-[#DDD5C7] bg-white px-2.5 py-1.5 text-sm";
const label = "block text-xs font-semibold uppercase tracking-wide text-[#59415F]";

function Chips({
  options,
  selected,
  onChange,
}: {
  options: { id: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o.id);
        return (
          <button
            type="button"
            key={o.id}
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((x) => x !== o.id) : [...selected, o.id])}
            className={`rounded-full border px-2.5 py-1 text-xs ${
              on ? "border-[#1F5C46] bg-[#1F5C46] text-white" : "border-[#DDD5C7] bg-white"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function ActivityForm({
  activity,
  prefill,
  candidateId,
  sources,
  onSaved,
  onCancel,
}: {
  activity: AdminActivity | null;
  prefill?: ActivityPrefill;
  candidateId?: string;
  sources: AdminSourceOption[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const isNew = activity === null;
  const [f, setF] = useState<FormState>(() =>
    toFormState(activity ?? prefill ?? null, sources[0]?.id ?? ""),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setF((prev) => ({ ...prev, [key]: value }));

  async function save(markVerified: boolean) {
    setBusy(true);
    setError(null);
    const payload = toPayload(f);
    const body = isNew
      ? {
          ...payload,
          kind: f.kind,
          sourceId: f.sourceId,
          sourceLicense: f.sourceLicense.trim(),
          ...(candidateId ? { candidateId } : {}),
        }
      : { ...payload, ...(markVerified ? { markVerified: true } : {}) };
    try {
      const res = await fetch(isNew ? "/api/admin/activities" : `/api/admin/activities/${activity.id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
          details?: { fieldErrors?: Record<string, string[]>; formErrors?: string[] };
        };
        const fieldMsgs = Object.entries(err.details?.fieldErrors ?? {}).map(
          ([k, v]) => `${k}: ${v.join(", ")}`,
        );
        setError([err.error, ...(err.details?.formErrors ?? []), ...fieldMsgs].filter(Boolean).join(" · "));
        return;
      }
      onSaved();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
      className="space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">
          {!isNew ? `Edit: ${activity.title}` : candidateId ? `Promote: ${prefill?.title ?? ""}` : "Add activity"}
        </h2>
        {!isNew && (
          <span className="font-mono-data text-xs text-[#5C5666]">
            {activity.id} · checked {new Date(activity.checkedAt).toLocaleDateString("en-IN")}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Title
          <input className={input} value={f.title} onChange={(e) => set("title", e.target.value)} required />
        </label>
        <label className={label}>
          Official URL
          <input className={input} type="url" value={f.officialUrl} onChange={(e) => set("officialUrl", e.target.value)} required />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Short summary
          <textarea className={input} rows={2} value={f.shortSummary} onChange={(e) => set("shortSummary", e.target.value)} required />
        </label>

        {isNew && (
          <>
            <label className={label}>
              Kind
              <select className={input} value={f.kind} onChange={(e) => set("kind", e.target.value)}>
                <option value="place">Place</option>
                <option value="recurring_activity">Recurring activity</option>
                <option value="event">Event</option>
              </select>
            </label>
            <label className={label}>
              Source
              <select className={input} value={f.sourceId} onChange={(e) => set("sourceId", e.target.value)}>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>{s.providerName}</option>
                ))}
              </select>
            </label>
            <label className={label}>
              Source licence
              <input className={input} value={f.sourceLicense} onChange={(e) => set("sourceLicense", e.target.value)} required />
            </label>
          </>
        )}

        <label className={label}>
          Category
          <select className={input} value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            {ACTIVITY_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label.en}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          Locality
          <select className={input} value={f.localityId} onChange={(e) => set("localityId", e.target.value)}>
            <option value="">—</option>
            {HYDERABAD_LOCALITIES.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className={label}>
        Interest tags
        <Chips
          options={INTEREST_TAGS.map((t) => ({ id: t.id, label: t.label.en }))}
          selected={f.tagIds}
          onChange={(v) => set("tagIds", v)}
        />
      </div>
      <div className={label}>
        Moods
        <Chips
          options={MOOD_OPTIONS.map((m) => ({ id: m.id, label: m.label.en }))}
          selected={f.moodTags}
          onChange={(v) => set("moodTags", v)}
        />
      </div>
      <div className={label}>
        Conflicts with avoidances
        <Chips
          options={AVOID_TAGS.map((t) => ({ id: t.id, label: t.label.en }))}
          selected={f.avoidConflicts}
          onChange={(v) => set("avoidConflicts", v)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <label className={label}>
          Min price ₹
          <input className={input} type="number" min={0} step="1" value={f.priceMinRupees} onChange={(e) => set("priceMinRupees", e.target.value)} placeholder="unknown" />
        </label>
        <label className={label}>
          Max price ₹
          <input className={input} type="number" min={0} step="1" value={f.priceMaxRupees} onChange={(e) => set("priceMaxRupees", e.target.value)} placeholder="unknown" />
        </label>
        <label className={label}>
          Price unit
          <select className={input} value={f.priceUnit} onChange={(e) => set("priceUnit", e.target.value)}>
            <option value="">unknown</option>
            <option value="per_person">Per person</option>
            <option value="group_total">Group total</option>
            <option value="free">Free</option>
          </select>
        </label>
        <label className={label}>
          Fee note
          <input className={input} value={f.mandatoryFeeNote} onChange={(e) => set("mandatoryFeeNote", e.target.value)} />
        </label>

        <label className={label}>
          Duration (min)
          <input className={input} type="number" min={0} value={f.durationMinutes} onChange={(e) => set("durationMinutes", e.target.value)} />
        </label>
        <label className={label}>
          Travel est. (min)
          <input className={input} type="number" min={0} value={f.approxTravelMinutes} onChange={(e) => set("approxTravelMinutes", e.target.value)} />
        </label>
        <label className={label}>
          Group min
          <input className={input} type="number" min={0} value={f.groupMin} onChange={(e) => set("groupMin", e.target.value)} />
        </label>
        <label className={label}>
          Group max
          <input className={input} type="number" min={0} value={f.groupMax} onChange={(e) => set("groupMax", e.target.value)} />
        </label>

        <label className={label}>
          Min age
          <input className={input} type="number" min={0} max={99} value={f.ageMin} onChange={(e) => set("ageMin", e.target.value)} />
        </label>
        <label className={label}>
          Indoor / outdoor
          <select className={input} value={f.indoorOutdoor} onChange={(e) => set("indoorOutdoor", e.target.value)}>
            <option value="">unknown</option>
            <option value="indoor">Indoor</option>
            <option value="outdoor">Outdoor</option>
            <option value="mixed">Mixed</option>
          </select>
        </label>
        <label className={label}>
          Booking required
          <select className={input} value={f.bookingRequired} onChange={(e) => set("bookingRequired", e.target.value)}>
            <option value="">unknown</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
        <label className={label}>
          Valid until
          <input className={input} type="date" value={f.validUntil} onChange={(e) => set("validUntil", e.target.value)} />
        </label>

        <label className={label}>
          Latitude
          <input className={input} type="number" step="any" value={f.lat} onChange={(e) => set("lat", e.target.value)} placeholder="17.4..." />
        </label>
        <label className={label}>
          Longitude
          <input className={input} type="number" step="any" value={f.lng} onChange={(e) => set("lng", e.target.value)} placeholder="78.4..." />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Schedule text
          <input className={input} value={f.recurringScheduleText} onChange={(e) => set("recurringScheduleText", e.target.value)} placeholder="e.g. Tue–Sun, 10:00–17:00" />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Age note
          <input className={input} value={f.ageNote} onChange={(e) => set("ageNote", e.target.value)} />
        </label>

        <label className={label}>
          Permission
          <select className={input} value={f.permissionStatus} onChange={(e) => set("permissionStatus", e.target.value as FormState["permissionStatus"])}>
            <option value="demo_only">demo_only</option>
            <option value="permitted">permitted</option>
            <option value="revoked">revoked</option>
          </select>
        </label>
        <label className={label}>
          Data status
          <select className={input} value={f.dataStatus} onChange={(e) => set("dataStatus", e.target.value as FormState["dataStatus"])}>
            <option value="verified_current">verified_current</option>
            <option value="source_listed">source_listed</option>
            <option value="needs_confirmation">needs_confirmation</option>
            <option value="expired">expired</option>
          </select>
        </label>
      </div>

      {error && <p role="alert" className="rounded-lg bg-[#FBE9E5] p-3 text-sm text-[#B23A2B]">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="rounded-xl bg-[#1F5C46] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? "Saving…" : isNew ? "Create" : "Save"}
        </button>
        {!isNew && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(true)}
            className="rounded-xl border-[1.5px] border-[#1F5C46] px-4 py-2 text-sm font-semibold text-[#1F5C46] disabled:opacity-60"
            title="Save and set 'last checked' to now"
          >
            Save &amp; mark checked today
          </button>
        )}
        <button type="button" onClick={onCancel} className="rounded-xl px-4 py-2 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
