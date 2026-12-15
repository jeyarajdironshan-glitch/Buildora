import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT, type MsgKey } from "@/lib/i18n";
import { projectWireframe } from "@/lib/buildora/wireframe-mesh";

import stageFoundationImg from "@/assets/images/build_stage_foundation_1795940109140.jpg";
import stageWallsImg from "@/assets/images/build_stage_walls_1795940109675.jpg";
import stageRoofImg from "@/assets/images/build_stage_roof_1795940110069.jpg";
import stageCompletedImg from "@/assets/images/build_stage_completed_1795940110505.jpg";
import duskSkylineImg from "@/assets/images/dusk_apartment_skyline_1795940111396.jpg";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface BuildStage {
  id: string;
  image: string;
  labelKey: MsgKey;
  titleKey: MsgKey;
  descKey: MsgKey;
  elevation: string;
}

const BUILD_STAGES: BuildStage[] = [
  {
    id: "foundation",
    image: stageFoundationImg,
    labelKey: "seq_stage1_label",
    titleKey: "seq_stage1_title",
    descKey: "seq_stage1_desc",
    elevation: "EL +0.00m",
  },
  {
    id: "structure",
    image: stageWallsImg,
    labelKey: "seq_stage2_label",
    titleKey: "seq_stage2_title",
    descKey: "seq_stage2_desc",
    elevation: "EL +3.60m",
  },
  {
    id: "enclosure",
    image: stageRoofImg,
    labelKey: "seq_stage3_label",
    titleKey: "seq_stage3_title",
    descKey: "seq_stage3_desc",
    elevation: "EL +7.20m",
  },
  {
    id: "completion",
    image: stageCompletedImg,
    labelKey: "seq_stage4_label",
    titleKey: "seq_stage4_title",
    descKey: "seq_stage4_desc",
    elevation: "EL +10.80m",
  },
];

export function GroundUpBuildSequence() {
  const { t } = useT();
  const prefersReducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeStage, setActiveStage] = useState(0);
  const [lockedStage, setLockedStage] = useState<number | null>(null);
  const lastScrollStageRef = useRef(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const idx = Math.min(BUILD_STAGES.length - 1, Math.max(0, Math.floor(latest * BUILD_STAGES.length - 0.001)));
    if (idx !== lastScrollStageRef.current) {
      lastScrollStageRef.current = idx;
      setLockedStage(null);
      setActiveStage(idx);
    }
  });

  const displayStage = lockedStage ?? activeStage;
  const current = BUILD_STAGES[displayStage] ?? BUILD_STAGES[0];
  const progressRatio = (displayStage + 1) / BUILD_STAGES.length;

  return (
    <section
      ref={trackRef}
      aria-label={t("seq_heading")}
      className="relative bg-[#06080d] text-stone-100 overflow-x-clip md:min-h-[210vh]"
      data-testid="ground-up-sequence"
      data-active-stage={displayStage}
    >
      <div className="md:sticky md:top-0 md:h-[100svh] md:min-h-[600px]">
        <div className="relative h-[82svh] min-h-[540px] w-full overflow-hidden md:h-full">
          <AnimatePresence mode="sync" initial={false}>
            <motion.div
              key={current.id}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 1.055 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
              transition={{ duration: prefersReducedMotion ? 0.15 : 0.72, ease: EASE_OUT }}
              className="absolute inset-0"
            >
              <img
                src={current.image}
                alt={t(current.titleKey)}
                className="size-full object-cover"
                loading="eager"
              />
            </motion.div>
          </AnimatePresence>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(7,10,15,0.68) 0%, rgba(7,10,15,0.18) 42%, rgba(7,10,15,0.88) 88%, rgba(7,10,15,0.98) 100%)",
            }}
          />

          <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-between px-4 py-10 sm:px-6 sm:py-14">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-gold">
                  {t("seq_kicker")} · {current.elevation}
                </p>
                <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {t("seq_heading")}
                </h2>
              </div>
              <div className="hidden items-center gap-3 sm:flex">
                <span className="font-mono text-xs tabular-nums text-stone-300">
                  0{displayStage + 1} / 0{BUILD_STAGES.length}
                </span>
                <div className="h-0.5 w-28 overflow-hidden bg-white/20">
                  <motion.div
                    className="h-full bg-gold"
                    animate={{ width: `${progressRatio * 100}%` }}
                    transition={{ duration: 0.4, ease: EASE_OUT }}
                  />
                </div>
              </div>
            </div>

            <div className="grid items-end gap-8 lg:grid-cols-[1.25fr_1fr]">
              <div className="max-w-2xl">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={current.id}
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                    transition={{ duration: 0.45, ease: EASE_OUT }}
                  >
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold">
                      {t(current.labelKey)}
                    </p>
                    <h3 className="mt-2 text-2xl font-bold leading-tight text-white sm:text-3xl md:text-4xl">
                      {t(current.titleKey)}
                    </h3>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-200/90 sm:text-base">
                      {t(current.descKey)}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2" role="group" aria-label={t("seq_heading")}>
                {BUILD_STAGES.map((stage, idx) => {
                  const isActive = idx === displayStage;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setLockedStage(idx);
                        setActiveStage(idx);
                      }}
                      className={cn(
                        "group relative flex flex-col items-start border px-3.5 py-3 text-left transition-all duration-300 backdrop-blur-md",
                        isActive
                          ? "border-gold/80 bg-[#0d141d]/85 text-white shadow-lift"
                          : "border-white/15 bg-black/40 text-stone-300 hover:border-white/35 hover:bg-black/60 hover:text-white",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mb-2 block h-0.5 transition-all duration-300",
                          isActive ? "w-8 bg-gold" : "w-4 bg-white/30 group-hover:w-6 group-hover:bg-white/60",
                        )}
                      />
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-stone-200">
                        {t(stage.labelKey)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const STAR_POINTS = [
  { x: 12, y: 18, r: 1.4, o: 0.7 },
  { x: 24, y: 11, r: 1.1, o: 0.45 },
  { x: 37, y: 26, r: 1.2, o: 0.55 },
  { x: 52, y: 9, r: 2.2, o: 0.95 },
  { x: 66, y: 21, r: 1.3, o: 0.6 },
  { x: 78, y: 14, r: 1.6, o: 0.75 },
  { x: 89, y: 28, r: 1.1, o: 0.5 },
  { x: 18, y: 46, r: 1.2, o: 0.45 },
  { x: 42, y: 42, r: 1.4, o: 0.65 },
  { x: 73, y: 44, r: 1.3, o: 0.5 },
  { x: 85, y: 52, r: 1.5, o: 0.65 },
  { x: 31, y: 66, r: 1.1, o: 0.4 },
  { x: 61, y: 68, r: 1.4, o: 0.6 },
];

export function TwilightHorizonShowcase() {
  const { t } = useT();
  const prefersReducedMotion = useReducedMotion();
  const horizonRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: horizonRef,
    offset: ["start end", "end start"],
  });

  const skyY = useTransform(scrollYProgress, [0, 1], prefersReducedMotion ? [0, 0] : [-36, 42]);
  const skyScale = useTransform(scrollYProgress, [0, 0.5, 1], prefersReducedMotion ? [1, 1, 1] : [1.06, 1.0, 1.04]);
  const col1Y = useTransform(scrollYProgress, [0.1, 0.9], prefersReducedMotion ? [0, 0] : [36, -38]);
  const col2Y = useTransform(scrollYProgress, [0.1, 0.9], prefersReducedMotion ? [0, 0] : [64, -72]);
  const col3Y = useTransform(scrollYProgress, [0.1, 0.9], prefersReducedMotion ? [0, 0] : [22, -46]);

  return (
    <section
      ref={horizonRef}
      className="relative overflow-x-clip bg-[#06080d] text-stone-100"
      data-testid="twilight-horizon-section"
    >
      {/* Coastal Dusk Panorama */}
      <div className="relative h-[58svh] min-h-[420px] w-full overflow-hidden sm:h-[68svh]">
        <motion.img
          src={duskSkylineImg}
          alt={t("twilight_heading")}
          style={{ y: skyY, scale: skyScale }}
          className="absolute inset-0 size-full object-cover will-change-transform"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(6,8,13,0.94) 0%, rgba(6,8,13,0.22) 38%, rgba(6,8,13,0.82) 86%, rgba(6,8,13,1) 100%)",
          }}
        />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-12 sm:px-6 sm:pb-16">
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-gold">
            {t("twilight_kicker")}
          </p>
          <h2 className="mt-2 max-w-3xl font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            {t("twilight_heading")}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-200/85 sm:text-base">
            {t("twilight_sub")}
          </p>
        </div>
      </div>

      {/* Evening Star Perspective Gallery */}
      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pb-28 sm:pt-12">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 75"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full opacity-55"
        >
          {STAR_POINTS.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={pt.r * 0.16}
              fill={idx === 3 ? "#f6d58e" : "#e7e5e4"}
              fillOpacity={pt.o}
            />
          ))}
        </svg>

        <div className="relative grid gap-6 md:grid-cols-3 md:items-start md:gap-7">
          <motion.figure
            style={{ y: col1Y }}
            className="group overflow-hidden border border-white/10 bg-[#0b1018]/90 shadow-lift"
          >
            <div className="aspect-[4/5] overflow-hidden">
              <img
                src="/assets/aistudio/image_305e9946.png"
                alt={t("star_caption_1")}
                className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
            </div>
            <figcaption className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs text-stone-300">
              <span className="font-mono uppercase tracking-[0.14em] text-gold">01</span>
              <span>{t("star_caption_1")}</span>
            </figcaption>
          </motion.figure>

          <motion.figure
            style={{ y: col2Y }}
            className="group overflow-hidden border border-white/15 bg-[#0b1018]/90 shadow-lift md:mt-12"
          >
            <div className="aspect-[4/5] overflow-hidden">
              <img
                src="/assets/aistudio/image_00dce8de.png"
                alt={t("star_caption_2")}
                className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
            </div>
            <figcaption className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs text-stone-300">
              <span className="font-mono uppercase tracking-[0.14em] text-gold">02</span>
              <span>{t("star_caption_2")}</span>
            </figcaption>
          </motion.figure>

          <motion.figure
            style={{ y: col3Y }}
            className="group overflow-hidden border border-white/10 bg-[#0b1018]/90 shadow-lift"
          >
            <div className="aspect-[4/5] overflow-hidden">
              <img
                src={stageCompletedImg}
                alt={t("star_caption_3")}
                className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
            </div>
            <figcaption className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs text-stone-300">
              <span className="font-mono uppercase tracking-[0.14em] text-gold">03</span>
              <span>{t("star_caption_3")}</span>
            </figcaption>
          </motion.figure>
        </div>
      </div>
    </section>
  );
}

export function ArchitecturalWireframeEthos() {
  const { t } = useT();
  const prefersReducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [yaw, setYaw] = useState(0.58);
  const pointerOffsetRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastClientXRef = useRef(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const scrollYawRef = useRef(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    scrollYawRef.current = v * Math.PI * 0.65;
  });

  useEffect(() => {
    if (prefersReducedMotion) {
      setYaw(0.62);
      return;
    }

    let rafId = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const elapsedSec = (now - startedAt) / 1000;
      setYaw(0.42 + elapsedSec * 0.24 + scrollYawRef.current + pointerOffsetRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion]);

  const segments = useMemo(() => projectWireframe(yaw, -0.2, 560, 420, 74), [yaw]);

  return (
    <section
      ref={sectionRef}
      className="relative border-y border-white/10 bg-[#05070b] py-16 text-stone-100 sm:py-24"
      data-testid="wireframe-ethos-section"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-gold">
            {t("ethos_kicker")}
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-white text-balance sm:text-4xl md:text-5xl">
            {t("ethos_title")}
          </h2>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-stone-300/90 sm:text-base">
            {t("ethos_body")}
          </p>
          <div className="mt-8">
            <Button
              asChild
              variant="gold"
              size="lg"
              className="h-auto min-h-11 px-6 py-2.5 transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <Link to="/auth" search={{ mode: "signup" }}>
                {t("ethos_cta")} <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div
          className="relative overflow-hidden border border-white/10 bg-[radial-gradient(circle_at_50%_46%,rgba(196,158,86,0.14),rgba(5,7,11,0.96)_68%)] p-3 sm:p-5 select-none cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            isDraggingRef.current = true;
            lastClientXRef.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (!isDraggingRef.current) return;
            const dx = e.clientX - lastClientXRef.current;
            lastClientXRef.current = e.clientX;
            pointerOffsetRef.current += dx * 0.008;
            if (prefersReducedMotion) {
              setYaw((prev) => prev + dx * 0.008);
            }
          }}
          onPointerUp={() => {
            isDraggingRef.current = false;
          }}
          onPointerLeave={() => {
            isDraggingRef.current = false;
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(rgba(218,179,102,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(218,179,102,0.18) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
          <svg
            viewBox="0 0 560 420"
            className="relative z-10 h-auto w-full"
            role="img"
            aria-label={t("ethos_title")}
            data-testid="wireframe-ethos-svg"
          >
            {segments.map((seg, i) => (
              <line
                key={i}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={seg.accent ? "#e8c272" : "#7dc4b7"}
                strokeOpacity={seg.alpha}
                strokeWidth={seg.accent ? 1.5 : 0.9}
                strokeLinecap="round"
              />
            ))}
          </svg>
        </div>
      </div>
    </section>
  );
}

const DECK_KEYS: { n: MsgKey; t: MsgKey; d: MsgKey }[] = [
  { n: "deck_c1_n", t: "deck_c1_t", d: "deck_c1_d" },
  { n: "deck_c2_n", t: "deck_c2_t", d: "deck_c2_d" },
  { n: "deck_c3_n", t: "deck_c3_t", d: "deck_c3_d" },
  { n: "deck_c4_n", t: "deck_c4_t", d: "deck_c4_d" },
  { n: "deck_c5_n", t: "deck_c5_t", d: "deck_c5_d" },
];

export function DisciplineGlassDeck() {
  const { t } = useT();
  const prefersReducedMotion = useReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  return (
    <section
      className="relative overflow-hidden bg-[#080c12] py-16 text-stone-100 sm:py-24"
      data-testid="discipline-glass-deck"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(212,175,98,0.10), transparent 70%)",
        }}
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.26em] text-gold">
              {t("deck_kicker")}
            </p>
            <h2 className="mt-2 max-w-2xl font-display text-3xl font-extrabold tracking-tight text-white text-balance sm:text-4xl md:text-5xl">
              {t("deck_title")}
            </h2>
          </div>
          <Button
            asChild
            variant="glass"
            size="lg"
            className="h-auto min-h-11 self-start px-5 py-2.5 md:self-auto"
          >
            <Link to="/how-it-works">
              {t("explore_how")} <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-0 lg:px-2">
          {DECK_KEYS.map((card, idx) => {
            const isHovered = hoveredIdx === idx;
            const restingY = [0, 12, -4, 10, 4][idx] ?? 0;
            const restingRotate = [-2, -0.8, 0, 0.8, 2][idx] ?? 0;
            return (
              <motion.div
                key={card.n}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.5, delay: idx * 0.06, ease: EASE_OUT }}
                style={{ zIndex: isHovered ? 20 : 10 + idx }}
                className="relative lg:-ml-3 lg:first:ml-0"
              >
                <motion.article
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  animate={{
                    y: prefersReducedMotion ? 0 : isHovered ? -14 : restingY,
                    rotate: prefersReducedMotion ? 0 : isHovered ? 0 : restingRotate,
                    scale: prefersReducedMotion ? 1 : isHovered ? 1.02 : 1,
                  }}
                  transition={{ duration: 0.35, ease: EASE_OUT }}
                  className={cn(
                    "relative flex min-h-[230px] h-full flex-col justify-between border border-white/15 bg-[#0e151f]/88 p-6 backdrop-blur-xl transition-colors duration-300",
                    isHovered && "border-gold/75 bg-[#131d2b]/95 shadow-lift",
                  )}
                >
                  <span aria-hidden="true" className="absolute right-3 top-3 size-2 border-r border-t border-gold/55" />
                  <span aria-hidden="true" className="absolute bottom-3 left-3 size-2 border-b border-l border-gold/35" />

                  <div>
                    <span className="font-mono text-2xl font-medium tabular-nums text-gold">
                      {t(card.n)}
                    </span>
                    <h3 className="mt-5 font-display text-xl font-bold text-white">
                      {t(card.t)}
                    </h3>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-stone-300/90">
                    {t(card.d)}
                  </p>
                </motion.article>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function MonumentalWordmarkBand() {
  const { t } = useT();
  const prefersReducedMotion = useReducedMotion();
  const bandRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: bandRef,
    offset: ["start end", "end end"],
  });

  const yOffset = useTransform(scrollYProgress, [0, 1], prefersReducedMotion ? [0, 0] : [48, 0]);
  const opacityVal = useTransform(scrollYProgress, [0, 0.75], prefersReducedMotion ? [1, 1] : [0.35, 1]);

  return (
    <section
      ref={bandRef}
      aria-label="Buildora architectural mark"
      className="overflow-hidden border-t border-white/10 bg-[#05070b] pt-10 text-stone-100 sm:pt-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-stone-400">
          {t("wordmark_note")}
        </p>
        <motion.div
          style={{ y: yOffset, opacity: opacityVal }}
          className="mt-4 select-none pb-2"
        >
          <p className="font-brand text-[clamp(2.15rem,8.6vw,7.5rem)] font-extrabold leading-[0.88] tracking-[-0.03em] text-white/95">
            BUILD<span className="brand-wordmark-accent">ORA</span>
          </p>
        </motion.div>
      </div>
    </section>
  );
}
