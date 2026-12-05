"use client";

import { MotionConfig } from "motion/react";
import { SoundProvider } from "./sound/SoundProvider";
import { ToastProvider } from "./Toasts";
import { ConfettiProvider } from "./Confetti";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <SoundProvider>
        <ConfettiProvider>
          <ToastProvider>{children}</ToastProvider>
        </ConfettiProvider>
      </SoundProvider>
    </MotionConfig>
  );
}
