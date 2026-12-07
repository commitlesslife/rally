"use client";

import { MotionConfig } from "motion/react";
import { SoundProvider } from "./sound/SoundProvider";
import { ToastProvider } from "./Toasts";
import { ConfettiProvider } from "./Confetti";
import { LanguageProvider } from "./i18n";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <SoundProvider>
          <ConfettiProvider>
            <ToastProvider>{children}</ToastProvider>
          </ConfettiProvider>
        </SoundProvider>
      </LanguageProvider>
    </MotionConfig>
  );
}
