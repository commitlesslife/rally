"use client";

import React, { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowDown, ArrowUpRight, Compass, Sparkles, Users } from "lucide-react";
import { RallyHeader } from "@/components/RallyHeader";
import {
  PlanSetupForm,
  type QuickPresetId,
} from "@/components/PlanSetupForm";
import {
  KineticMarquee,
  ParallaxFrame,
  RALLY_SPRING,
  ScrollProgressRule,
  ScrollReveal,
  TiltDeckCard,
} from "@/components/MotionPrimitives";

const MARQUEE_ITEMS = [
  "Gachibowli",
  "Jubilee Hills",
  "Charminar & Old City",
  "Durgam Cheruvu",
  "Banjara Hills",
  "Sainikpuri",
  "Ananthagiri Hills",
  "Broke Mode Friendly",
  "Zero Accounts",
];

const ZINE_SPREADS: Array<{
  id: QuickPresetId;
  fig: string;
  title: string;
  subtitle: string;
  budgetHint: string;
  image: string;
  alt: string;
  badge: string;
}> = [
  {
    id: "broke_chill",
    fig: "FIG. 01",
    title: "Chai, Bookshops & Lakefront Strolls",
    subtitle:
      "Slow evenings around Jubilee Hills, Durgam Cheruvu, and quiet reading rooms without draining anyone's wallet.",
    budgetHint: "₹250/person · Broke Mode",
    image: "/art/chai-walk-riso.jpg",
    alt: "Risograph illustration of two cups of Irani chai, biscuits, and a Hyderabad city field guide",
    badge: "Low-cost favorite",
  },
  {
    id: "heritage_walk",
    fig: "FIG. 02",
    title: "Deccan Arches & Old City Trails",
    subtitle:
      "Granite citadels, museum galleries, and bustling bazaar walks calibrated for mixed-interest groups.",
    budgetHint: "₹400/person · 3 hrs",
    image: "/art/hero-hyderabad-zine.jpg",
    alt: "Risograph illustration of friends walking along a Hyderabad lakefront promenade with heritage arches",
    badge: "Balanced group pick",
  },
  {
    id: "day_trip",
    fig: "FIG. 03",
    title: "Misty Hills & Full-Day Escapes",
    subtitle:
      "Curated road-trip templates to Ananthagiri, Warangal, and Ramappa with honest travel-time estimates.",
    budgetHint: "₹800/person · Full day",
    image: "/art/hills-escape-riso.jpg",
    alt: "Risograph illustration of misty rolling hills and trails at sunrise",
    badge: "Day trip template",
  },
];

export function EditorialLanding() {
  const [selectedPreset, setSelectedPreset] = useState<{
    id: QuickPresetId;
    nonce: number;
  } | null>(null);

  const storyRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: storyProgress } = useScroll({
    target: storyRef,
    offset: ["start 0.85", "end 0.55"],
  });
  const pathLength = useTransform(storyProgress, [0, 1], [0, 1]);

  function jumpToPlanner(presetId?: QuickPresetId) {
    if (presetId) {
      setSelectedPreset({ id: presetId, nonce: Date.now() });
    }
    const el = document.getElementById("planner");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="min-h-screen bg-[#F5F0E7] text-[#24212B]">
      <ScrollProgressRule />
      <RallyHeader currentStep={1} />

      {/* 1. Kinetic Editorial Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-data inline-flex items-center gap-2 rounded-full border border-[#24212B] bg-[#FFFBF4] px-3 py-1 text-xs font-semibold text-[#24212B]">
                <span className="h-2 w-2 rounded-full bg-[#E85D43]" />
                ISSUE 01 · HYDERABAD FIELD GUIDE
              </span>
              <span className="font-mono-data rounded-full border border-[#DDD5C7] bg-[#EFE9F1] px-3 py-1 text-[11px] font-medium text-[#59415F]">
                No accounts · No scraping
              </span>
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.03] tracking-tight text-[#24212B] sm:text-6xl">
              Stop arguing in the group chat.{" "}
              <span className="inline-block rounded-xl border-[1.5px] border-[#24212B] bg-[#D6E86A] px-2.5 py-0.5 text-[#24212B]">
                What should we do together?
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#5C5666] sm:text-lg">
              Rally turns your crew&apos;s mixed interests, real budget, and
              starting neighborhood into one fair, explainable shortlist—with
              honest prices, data freshness, and zero guesswork.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={RALLY_SPRING}
                onClick={() => jumpToPlanner()}
                className="rally-interactive ticket-stub-border inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-[#E85D43] px-6 py-3 text-base font-bold text-[#24212B] hover:bg-[#D64B31]"
              >
                Start planning now
                <ArrowDown className="h-4 w-4" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={RALLY_SPRING}
                onClick={() => jumpToPlanner("broke_chill")}
                className="rally-interactive inline-flex min-h-[52px] items-center gap-2 rounded-xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] px-5 py-3 text-sm font-bold text-[#24212B] hover:bg-[#D6E86A]"
              >
                <Sparkles className="h-4 w-4 text-[#59415F]" />
                Try Broke Mode (₹250)
              </motion.button>
            </div>
          </motion.div>

          {/* Interactive 3D Risograph Zine Art Deck */}
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="relative grid grid-cols-12 items-center gap-3 py-4">
              <TiltDeckCard
                baseRotate={-3}
                className="col-span-7 col-start-1 row-start-1 z-20 cursor-pointer overflow-hidden rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-2.5 shadow-[5px_5px_0px_#24212B]"
              >
                <img
                  src="/art/hero-hyderabad-zine.jpg"
                  alt="Editorial risograph art of friends exploring Hyderabad at golden hour"
                  className="aspect-[4/3] w-full rounded-xl border border-[#24212B]/15 object-cover"
                />
                <div className="mt-2 flex items-center justify-between px-1">
                  <span className="font-mono-data text-[10px] font-semibold uppercase tracking-wider text-[#59415F]">
                    FIG. 01 · CITY WALKS
                  </span>
                  <span className="font-mono-data text-[10px] text-[#5C5666]">
                    RISO PRINT
                  </span>
                </div>
              </TiltDeckCard>

              <TiltDeckCard
                baseRotate={4}
                className="col-span-6 col-start-7 row-start-1 z-10 -mt-10 cursor-pointer overflow-hidden rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-2 shadow-[4px_4px_0px_#59415F]"
              >
                <img
                  src="/art/chai-walk-riso.jpg"
                  alt="Editorial risograph art of Irani chai and city field guide"
                  className="aspect-square w-full rounded-xl border border-[#24212B]/15 object-cover"
                />
                <p className="font-mono-data mt-1.5 px-1 text-[10px] font-semibold uppercase text-[#24212B]">
                  FIG. 02 · CHAI &amp; CAFÉS
                </p>
              </TiltDeckCard>

              <TiltDeckCard
                baseRotate={-2}
                className="col-span-6 col-start-6 row-start-1 z-30 mt-36 cursor-pointer overflow-hidden rounded-2xl border-[1.5px] border-[#24212B] bg-[#D6E86A] p-2 shadow-[4px_4px_0px_#24212B]"
              >
                <img
                  src="/art/hills-escape-riso.jpg"
                  alt="Editorial risograph art of misty Ananthagiri hills"
                  className="aspect-[4/3] w-full rounded-xl border border-[#24212B]/20 object-cover"
                />
                <p className="font-mono-data mt-1.5 px-1 text-[10px] font-bold uppercase text-[#24212B]">
                  FIG. 03 · DAY TRIPS
                </p>
              </TiltDeckCard>
            </div>
            <p className="font-mono-data mt-2 text-right text-[11px] text-[#5C5666]">
              Original Rally editorial risograph art · not venue photos
            </p>
          </div>
        </div>
      </section>

      {/* 2. Kinetic Neighborhood Marquee */}
      <KineticMarquee items={MARQUEE_ITEMS} />

      {/* 3. Scroll-Driven 3-Act Editorial Story */}
      <section
        ref={storyRef}
        className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16"
      >
        <ScrollReveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono-data text-xs font-semibold uppercase tracking-wider text-[#59415F]">
              How Rally decides fairly
            </p>
            <h2 className="font-display mt-1 text-3xl font-extrabold text-[#24212B] sm:text-4xl">
              Feasibility first. Fairness second. Zero fluff.
            </h2>
          </div>
          <a
            href="#vibes"
            className="font-mono-data inline-flex items-center gap-1 text-xs font-semibold text-[#24212B] underline underline-offset-4"
          >
            Browse Hyderabad moods <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </ScrollReveal>

        {/* Animated SVG route line on desktop */}
        <div className="relative">
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 40"
            className="mb-3 hidden h-8 w-full md:block"
            fill="none"
          >
            <path
              d="M 40 20 Q 260 4 500 20 T 960 20"
              stroke="#DDD5C7"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
            <motion.path
              d="M 40 20 Q 260 4 500 20 T 960 20"
              stroke="#E85D43"
              strokeWidth="3"
              strokeLinecap="round"
              style={{ pathLength }}
            />
          </svg>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <ScrollReveal delay={0}>
              <div className="h-full rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-5 shadow-[3px_3px_0px_#24212B]">
                <div className="flex items-center justify-between">
                  <span className="font-mono-data rounded-full bg-[#D6E86A] px-2.5 py-0.5 text-xs font-bold">
                    01
                  </span>
                  <Compass className="h-5 w-5 text-[#E85D43]" />
                </div>
                <h3 className="font-display mt-4 text-xl font-bold">
                  Real constraints up front
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5666]">
                  Set your starting area, time window, and per-person or group
                  budget. Missing prices are never guessed as ₹0.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.08}>
              <div className="h-full rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-5 shadow-[3px_3px_0px_#24212B]">
                <div className="flex items-center justify-between">
                  <span className="font-mono-data rounded-full bg-[#EFE9F1] px-2.5 py-0.5 text-xs font-bold text-[#59415F]">
                    02
                  </span>
                  <Users className="h-5 w-5 text-[#59415F]" />
                </div>
                <h3 className="font-display mt-4 text-xl font-bold">
                  Invite with one expiring link
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5666]">
                  Friends add up to 5 interests, mood, and must-haves without
                  creating an account. Plans auto-expire after the outing.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.16}>
              <div className="h-full rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-5 shadow-[3px_3px_0px_#24212B]">
                <div className="flex items-center justify-between">
                  <span className="font-mono-data rounded-full bg-[#E85D43] px-2.5 py-0.5 text-xs font-bold text-[#24212B]">
                    03
                  </span>
                  <Sparkles className="h-5 w-5 text-[#24212B]" />
                </div>
                <h3 className="font-display mt-4 text-xl font-bold">
                  Maximin group ranking
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5666]">
                  We optimize for the least-happy friend too (55% weakest fit),
                  show exact trade-offs, and let everyone vote on the shortlist.
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 4. Interactive Hyderabad Zine Reel */}
      <section
        id="vibes"
        className="border-y border-[#DDD5C7] bg-[#FFFBF4] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <ScrollReveal className="mb-8">
            <p className="font-mono-data text-xs font-semibold uppercase tracking-wider text-[#59415F]">
              Curated Hyderabad Moods
            </p>
            <h2 className="font-display mt-1 text-3xl font-extrabold text-[#24212B] sm:text-4xl">
              Pick a vibe to pre-fill your plan
            </h2>
          </ScrollReveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {ZINE_SPREADS.map((spread, i) => (
              <ParallaxFrame key={spread.id} offset={i % 2 === 0 ? 12 : -12}>
                <motion.article
                  whileHover={{ y: -4 }}
                  transition={RALLY_SPRING}
                  className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[#24212B] bg-[#F5F0E7] p-4 shadow-[4px_4px_0px_#24212B]"
                >
                  <div>
                    <div className="relative overflow-hidden rounded-xl border border-[#24212B]/20">
                      <img
                        src={spread.image}
                        alt={spread.alt}
                        className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                      <span className="font-mono-data absolute left-2.5 top-2.5 rounded-full border border-[#24212B] bg-[#D6E86A] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#24212B]">
                        {spread.badge}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <span className="font-mono-data text-[11px] font-semibold text-[#59415F]">
                        {spread.fig}
                      </span>
                      <span className="font-mono-data text-[11px] font-medium text-[#24212B]">
                        {spread.budgetHint}
                      </span>
                    </div>

                    <h3 className="font-display mt-1.5 text-xl font-bold text-[#24212B]">
                      {spread.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C5666]">
                      {spread.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => jumpToPlanner(spread.id)}
                    className="rally-interactive mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] px-4 py-2 text-xs font-bold text-[#24212B] hover:bg-[#D6E86A]"
                  >
                    Use this vibe in planner
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </motion.article>
              </ParallaxFrame>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Interactive Planner Studio */}
      <main
        id="planner"
        className="mx-auto max-w-4xl scroll-mt-6 px-4 py-12 sm:px-6 sm:py-16"
      >
        <ScrollReveal className="mb-8">
          <p className="font-mono-data inline-flex items-center gap-2 rounded-full border border-[#DDD5C7] bg-[#FFFBF4] px-3 py-1 text-xs font-medium text-[#59415F]">
            Step 1 of 3 · Build your outing
          </p>
          <h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-[#24212B] sm:text-4xl">
            Set the group&apos;s ground rules
          </h2>
          <p className="mt-2 text-sm text-[#5C5666] sm:text-base">
            Choose a local Hyderabad outing or day trip, your starting
            neighborhood, and your budget.
          </p>
        </ScrollReveal>

        <PlanSetupForm externalPreset={selectedPreset} />
      </main>
    </div>
  );
}
