"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSoundEngine, type UiSound } from "./engine";

interface SoundContextValue {
  /** Play a UI sound (no-op when UI sounds are muted). */
  sfx: (name: UiSound) => void;
  uiSounds: boolean;
  music: boolean;
  toggleUiSounds: () => void;
  toggleMusic: () => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

const UI_KEY = "rally_sound_ui";
const MUSIC_KEY = "rally_sound_music";

export function SoundProvider({ children }: { children: React.ReactNode }) {
  // UI sounds default ON (they only start after the first tap anyway); music is opt-in.
  const [uiSounds, setUiSounds] = useState(true);
  const [music, setMusic] = useState(false);

  useEffect(() => {
    try {
      setUiSounds(localStorage.getItem(UI_KEY) !== "off");
      // Music never auto-resumes on load: browsers block it and it surprises people.
    } catch {
      /* storage unavailable */
    }
  }, []);

  const sfx = useCallback(
    (name: UiSound) => {
      if (uiSounds) getSoundEngine().play(name);
    },
    [uiSounds],
  );

  const toggleUiSounds = useCallback(() => {
    setUiSounds((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(UI_KEY, next ? "on" : "off");
      } catch {
        /* ignore */
      }
      if (next) getSoundEngine().play("pop");
      return next;
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusic((prev) => {
      const next = !prev;
      const engine = getSoundEngine();
      if (next) engine.startMusic();
      else engine.stopMusic();
      try {
        localStorage.setItem(MUSIC_KEY, next ? "on" : "off");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  useEffect(() => () => getSoundEngine().stopMusic(), []);

  const value = useMemo(
    () => ({ sfx, uiSounds, music, toggleUiSounds, toggleMusic }),
    [sfx, uiSounds, music, toggleUiSounds, toggleMusic],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error("useSound must be used inside <SoundProvider>");
  return ctx;
}
