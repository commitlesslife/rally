"use client";

import { useState } from "react";
import { AVOID_TAGS, INTEREST_TAGS, MOOD_OPTIONS } from "@/content/taxonomy";
import { Chip, DeckButton } from "../controls";
import { AVOID_EMOJI, MOOD_EMOJI, TAG_EMOJI } from "../content";
import { useI18n } from "../i18n";
import { useSound } from "../sound/SoundProvider";

export interface TrackValues {
  displayLabel: string;
  interestTagIds: string[];
  mustHaveTagIds: string[];
  avoidTagIds: string[];
  mood: string | null;
  optionalHintText: string | null;
}

export const EMPTY_TRACK: TrackValues = {
  displayLabel: "",
  interestTagIds: [],
  mustHaveTagIds: [],
  avoidTagIds: [],
  mood: null,
  optionalHintText: null,
};

/** "Add your track": the per-person preferences form (join + edit). */
export function TrackForm({
  initial = EMPTY_TRACK,
  mode,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: TrackValues;
  mode: "join" | "edit";
  busy: boolean;
  onSubmit: (v: TrackValues) => void;
  onCancel?: () => void;
}) {
  const { sfx } = useSound();
  const { t, label } = useI18n();
  const [v, setV] = useState<TrackValues>(initial);
  const [adult, setAdult] = useState(mode === "edit");
  const [error, setError] = useState<string | null>(null);

  const toggle = (key: "interestTagIds" | "avoidTagIds", id: string, max: number) =>
    setV((prev) => {
      const has = prev[key].includes(id);
      if (!has && prev[key].length >= max) return prev;
      const next = has ? prev[key].filter((x) => x !== id) : [...prev[key], id];
      return {
        ...prev,
        [key]: next,
        // dropping an interest also drops its must-play star
        mustHaveTagIds: key === "interestTagIds" ? prev.mustHaveTagIds.filter((m) => next.includes(m)) : prev.mustHaveTagIds,
      };
    });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.displayLabel.trim()) return fail(t("track.errName"));
    if (v.interestTagIds.length === 0) return fail(t("track.errInterest"));
    if (!adult) return fail(t("common.adultError"));
    setError(null);
    onSubmit({ ...v, displayLabel: v.displayLabel.trim(), optionalHintText: v.optionalHintText?.trim() || null });
  }
  function fail(msg: string) {
    sfx("error");
    setError(msg);
  }

  return (
    <form onSubmit={submit} className="space-y-7">
      <label className="block">
        <span className="font-mono text-xs uppercase tracking-widest text-fog">{t("track.name")}</span>
        <input
          value={v.displayLabel}
          onChange={(e) => setV({ ...v, displayLabel: e.target.value })}
          maxLength={40}
          placeholder="e.g. Asha"
          className="mt-2 w-full rounded-2xl border-2 border-night-line bg-night px-4 py-3 text-lg outline-none focus:border-magenta"
        />
      </label>

      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-fog">{t("track.into")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {INTEREST_TAGS.map((tag) => (
            <Chip
              key={tag.id}
              selected={v.interestTagIds.includes(tag.id)}
              disabled={v.interestTagIds.length >= 5}
              emoji={TAG_EMOJI[tag.id]}
              onToggle={() => toggle("interestTagIds", tag.id, 5)}
            >
              {label(tag.label)}
            </Chip>
          ))}
        </div>
      </div>

      {v.interestTagIds.length > 0 && (
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-fog">{t("track.mustPlays")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {v.interestTagIds.map((id) => {
              const starred = v.mustHaveTagIds.includes(id);
              return (
                <Chip
                  key={id}
                  tone="tangerine"
                  star={starred}
                  selected={starred}
                  disabled={!starred && v.mustHaveTagIds.length >= 2}
                  emoji={TAG_EMOJI[id]}
                  onToggle={() =>
                    setV({
                      ...v,
                      mustHaveTagIds: starred ? v.mustHaveTagIds.filter((x) => x !== id) : [...v.mustHaveTagIds, id],
                    })
                  }
                >
                  {(() => { const tag = INTEREST_TAGS.find((x) => x.id === id); return tag ? label(tag.label) : id; })()}
                </Chip>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-fog">{t("track.skips")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {AVOID_TAGS.map((a) => (
            <Chip
              key={a.id}
              tone="danger"
              selected={v.avoidTagIds.includes(a.id)}
              emoji={AVOID_EMOJI[a.id]}
              onToggle={() => toggle("avoidTagIds", a.id, 4)}
            >
              {label(a.label)}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-fog">{t("track.mood")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {MOOD_OPTIONS.map((m) => (
            <Chip key={m.id} tone="lime" selected={v.mood === m.id} emoji={MOOD_EMOJI[m.id]} onToggle={() => setV({ ...v, mood: v.mood === m.id ? null : m.id })}>
              {label(m.label)}
            </Chip>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="font-mono text-xs uppercase tracking-widest text-fog">{t("track.note")}</span>
        <input
          value={v.optionalHintText ?? ""}
          onChange={(e) => setV({ ...v, optionalHintText: e.target.value })}
          maxLength={120}
          placeholder={t("track.notePh")}
          className="mt-2 w-full rounded-2xl border-2 border-night-line bg-night px-4 py-3 outline-none focus:border-magenta"
        />
      </label>

      {mode === "join" && (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-night-line bg-night p-4">
          <input type="checkbox" checked={adult} onChange={(e) => { setAdult(e.target.checked); sfx("click"); }} className="mt-1 h-5 w-5 accent-lime" />
          <span>{t("common.adult")}</span>
        </label>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger/15 px-4 py-3 font-semibold text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <DeckButton type="submit" disabled={busy} sound="rec">
          <span className="h-3 w-3 animate-rec rounded-full bg-night" aria-hidden />
          {busy ? t("track.recording") : mode === "join" ? t("track.join") : t("track.save")}
        </DeckButton>
        {onCancel && (
          <DeckButton type="button" variant="ghost" onClick={onCancel} sound="click">
            {t("common.cancel")}
          </DeckButton>
        )}
      </div>
    </form>
  );
}
