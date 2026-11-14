"use client";

import React, { useRef } from "react";
import {
  MotionConfig,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";

export const RALLY_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 28,
  mass: 0.8,
};

export const RALLY_HEAVY_SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 24,
  mass: 1,
};

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Scroll-driven editorial progress hairline along the top of the viewport.
 */
export function ScrollProgressRule() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed left-0 right-0 top-0 z-50 h-[3px] origin-left bg-[#E85D43]"
    />
  );
}

/**
 * Scroll-linked vertical parallax container for editorial art & headlines.
 */
export function ParallaxFrame({
  children,
  offset = 36,
  className = "",
}: {
  children: React.ReactNode;
  offset?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset]);
  const smoothY = useSpring(y, { stiffness: 180, damping: 28 });

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y: smoothY }}>{children}</motion.div>
    </div>
  );
}

/**
 * Mouse-reactive 3D tilt card with crisp offset ink shadow.
 */
export function TiltDeckCard({
  children,
  className = "",
  baseRotate = 0,
}: {
  children: React.ReactNode;
  className?: string;
  baseRotate?: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [7, -7]), {
    stiffness: 300,
    damping: 24,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-7, 7]), {
    stiffness: 300,
    damping: 24,
  });

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  }

  function handlePointerLeave() {
    mouseX.set(0);
    mouseY.set(0);
  }

  return (
    <motion.div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={{ opacity: 0, y: 24, rotate: baseRotate - 3 }}
      animate={{ opacity: 1, y: 0, rotate: baseRotate }}
      whileHover={{ scale: 1.03, y: -6, rotate: 0, zIndex: 30 }}
      transition={RALLY_HEAVY_SPRING}
      style={{
        rotateX,
        rotateY,
        transformStyle: "preserve-3d",
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Continuous kinetic marquee of Hyderabad neighborhoods & vibes.
 */
export function KineticMarquee({
  items,
  className = "",
}: {
  items: string[];
  className?: string;
}) {
  const repeated = [...items, ...items];
  return (
    <div
      className={`overflow-hidden border-y-[1.5px] border-[#24212B] bg-[#D6E86A] py-2.5 ${className}`}
      aria-hidden="true"
    >
      <motion.div
        className="flex w-max items-center gap-6 whitespace-nowrap"
        animate={{ x: ["0%", "-50%"] }}
        transition={{
          repeat: Infinity,
          ease: "linear",
          duration: 28,
        }}
      >
        {repeated.map((label, idx) => (
          <span
            key={`${label}-${idx}`}
            className="font-mono-data inline-flex items-center gap-6 text-xs font-bold uppercase tracking-widest text-[#24212B]"
          >
            <span>{label}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#E85D43]" />
          </span>
        ))}
      </motion.div>
    </div>
  );
}

export function StaggerContainer({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.06,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScrollReveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function InkStamp({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.span
      initial={{ scale: 1.4, opacity: 0, rotate: -7 }}
      animate={{ scale: 1, opacity: 1, rotate: -2 }}
      transition={RALLY_SPRING}
      className={`inline-flex items-center ${className}`}
    >
      {children}
    </motion.span>
  );
}
