import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Box, Calculator, Building2, Sparkles, PenTool, ShieldCheck, MapPin, ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SiteHeader, SiteFooter } from "@/components/site/SiteHeader";
import { AppWalkthroughVideo } from "@/components/site/AppWalkthroughVideo";
import {
  GroundUpBuildSequence,
  TwilightHorizonShowcase,
  ArchitecturalWireframeEthos,
  DisciplineGlassDeck,
  MonumentalWordmarkBand,
} from "@/components/site/ArchitecturalMotionShowcase";
import { BlueprintShowcase, Reveal } from "@/components/ui/motion-primitives";
import hero from "@/assets/hero-house.jpg";
import { cn } from "@/lib/utils";
import { useT, type MsgKey } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Buildora – Your Dream Home Starts With a Smarter Plan" },
      { name: "description", content: "Design your home with AI, explore it in 3D, understand construction costs and connect with trusted builders across Sri Lanka." },
      { property: "og:title", content: "Buildora – Imagine. Design. Build." },
      { property: "og:description", content: "AI floor plans, 3D homes and Sri Lankan construction cost estimates in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const STEPS = [1, 2, 3, 4, 5].map((n) => ({ n: `0${n}`, t: `step${n}_t`, d: `step${n}_d` }) as { n: string; t: MsgKey; d: MsgKey });

const FEATURES = [Sparkles, PenTool, Box, Calculator, Building2, ShieldCheck].map((i, k) => ({ i, t: `feat${k + 1}_t`, d: `feat${k + 1}_d` }) as { i: typeof Sparkles; t: MsgKey; d: MsgKey });

const FAQ = [1, 2, 3, 4].map((n) => [`faq${n}_q`, `faq${n}_a`] as [MsgKey, MsgKey]);

const QUOTES: [string, string, MsgKey][] = [["Nimal P.", "Kandy", "quote1"], ["Ayesha R.", "Colombo", "quote2"], ["Kasun W.", "Galle", "quote3"]];

function Index() {
  const { t } = useT();
  const [walkthroughStep, setWalkthroughStep] = useState(0);
  return (
    <div className="min-h-screen overflow-x-clip">
      <section className="relative min-h-[85svh] overflow-hidden sm:min-h-[92vh]">
        <img src={hero} alt="Modern tropical two-storey house in Sri Lanka" width={1600} height={1008} className="animate-hero-drift absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-hero-overlay" />
        <SiteHeader overlay />
        <div className="relative mx-auto flex min-h-[85svh] max-w-7xl flex-col justify-end px-4 pb-12 pt-24 sm:min-h-[92vh] sm:px-5 sm:pb-20 sm:pt-32">
          <div className="animate-rise flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-brand text-sm font-extrabold uppercase tracking-[0.14em] text-navy-foreground sm:text-base sm:tracking-[0.18em]">
              BUILD<span className="brand-wordmark-accent">ORA</span>
            </span>
            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.6, delay: 0.15, ease: EASE_OUT }}
              className="h-px w-8 origin-left bg-gold/80 sm:w-10"
            />
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold sm:text-xs sm:tracking-[0.3em]">{t("tagline")}</p>
          </div>
          <h1 className="animate-rise-1 mt-3.5 max-w-3xl text-3xl font-extrabold leading-[1.08] text-navy-foreground text-balance sm:mt-4 sm:text-4xl md:text-6xl md:leading-[1.05]">{t("hero_title")}</h1>
          <p className="animate-rise-2 mt-4 max-w-2xl text-base text-navy-foreground/85 sm:mt-5 sm:text-lg">{t("hero_body")}</p>
          <div className="animate-rise-3 mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
            <Button asChild variant="gold" size="lg" className="h-auto min-h-11 w-full max-w-full justify-center whitespace-normal py-2.5 text-center transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] sm:w-auto">
              <Link to="/auth" search={{ mode: "signup" }}>{t("start_designing")} <ArrowRight /></Link>
            </Button>
            <Button asChild variant="glass" size="lg" className="h-auto min-h-11 w-full max-w-full justify-center whitespace-normal py-2.5 text-center transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] sm:w-auto">
              <Link to="/how-it-works">{t("explore_how")}</Link>
            </Button>
          </div>
        </div>
      </section>

      <GroundUpBuildSequence />

      <TwilightHorizonShowcase />

      <ArchitecturalWireframeEthos />

      <DisciplineGlassDeck />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-5 sm:py-24">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-widest text-primary">{t("how_kicker")}</p>
          <div className="mt-2 flex flex-col justify-between gap-3 md:flex-row md:items-end md:gap-4">
            <h2 className="max-w-2xl text-2xl font-extrabold text-balance sm:text-3xl md:text-4xl">{t("how_title")}</h2>
            <p className="max-w-md text-sm text-muted-foreground">{t("wt_subtitle")}</p>
          </div>
        </Reveal>
        <div className="mt-8 sm:mt-10">
          <AppWalkthroughVideo stepIndex={walkthroughStep} onStepChange={setWalkthroughStep} />
        </div>
        <div className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
          {STEPS.map((s, idx) => {
            const active = idx === walkthroughStep;
            return (
              <motion.button
                key={s.n}
                type="button"
                onClick={() => setWalkthroughStep(idx)}
                aria-current={active ? "step" : undefined}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE_OUT }}
                whileHover={{ y: -4 }}
                className={cn(
                  "group rounded-xl border bg-card p-4 text-left shadow-soft transition-all hover:shadow-lift sm:p-5",
                  active && "border-primary ring-1 ring-primary/30",
                )}
              >
                <span className="inline-block font-mono text-sm text-gold transition-transform duration-200 group-hover:translate-x-0.5">{s.n}</span>
                <h3 className="mt-2 font-bold sm:mt-3">{t(s.t)}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground sm:mt-2">{t(s.d)}</p>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section className="bg-navy py-14 text-navy-foreground sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-5">
          <Reveal>
            <p className="font-mono text-xs uppercase tracking-widest text-gold">{t("features_kicker")}</p>
            <h2 className="mt-2 max-w-2xl text-2xl font-extrabold text-balance sm:text-3xl md:text-4xl">{t("features_title")}</h2>
          </Reveal>
          <div className="mt-8 grid gap-px overflow-hidden rounded-2xl bg-navy-foreground/10 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, idx) => (
              <motion.div
                key={f.t}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.42, delay: idx * 0.05, ease: EASE_OUT }}
                className="group bg-navy p-5 transition-colors duration-200 hover:bg-navy-foreground/[0.04] sm:p-7"
              >
                <f.i className="size-6 text-gold transition-transform duration-200 group-hover:scale-110" />
                <h3 className="mt-3.5 text-lg font-bold sm:mt-4">{t(f.t)}</h3>
                <p className="mt-2 text-sm text-navy-foreground/70">{t(f.d)}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 sm:gap-12 sm:px-5 sm:py-24 md:grid-cols-2">
        <Reveal className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">2D ⇄ 3D</p>
          <h2 className="mt-2 text-2xl font-extrabold text-balance sm:text-3xl md:text-4xl">{t("sync_title")}</h2>
          <p className="mt-3 text-sm text-muted-foreground sm:mt-4 sm:text-base">{t("sync_body")}</p>
          <div className="mt-5 grid grid-cols-3 gap-2 font-mono text-sm sm:mt-6 sm:gap-3">
            {([["4", "stat_layouts"], ["LKR", "stat_rates"], ["25", "stat_districts"]] as [string, MsgKey][]).map(([a, b], idx) => (
              <motion.div
                key={b}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: 0.1 + idx * 0.06, ease: EASE_OUT }}
                className="min-w-0 rounded-lg border bg-card p-3 shadow-soft sm:p-4"
              >
                <div className="text-lg font-medium tabular-nums text-primary sm:text-2xl">{a}</div>
                <div className="mt-0.5 break-words text-[11px] leading-tight text-muted-foreground sm:text-xs">{t(b)}</div>
              </motion.div>
            ))}
          </div>
        </Reveal>
        <BlueprintShowcase />
      </section>

      <section className="bg-secondary py-14 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-5">
          <Reveal className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-primary">{t("testimonials")}</p>
              <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t("testimonials_title")}</h2>
            </div>
            <span className="text-xs text-muted-foreground">{t("sample_note")}</span>
          </Reveal>
          <div className="mt-8 grid gap-4 sm:mt-10 sm:gap-5 md:grid-cols-3">
            {QUOTES.map(([n, d, q], idx) => (
              <motion.figure
                key={n}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE_OUT }}
                whileHover={{ y: -3 }}
                className="rounded-xl bg-card p-5 shadow-soft transition-shadow hover:shadow-lift sm:p-6"
              >
                <blockquote className="text-sm leading-relaxed">“{t(q)}”</blockquote>
                <figcaption className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold">{n}<span className="flex items-center gap-1 font-normal text-muted-foreground"><MapPin className="size-3" />{d}</span></figcaption>
              </motion.figure>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-5 sm:py-24">
        <Reveal>
          <h2 className="text-2xl font-extrabold sm:text-3xl">{t("faq_title")}</h2>
        </Reveal>
        <Accordion type="single" collapsible className="mt-6 sm:mt-8">
          {FAQ.map(([q, a]) => (
            <AccordionItem key={q} value={q}><AccordionTrigger className="text-left">{t(q)}</AccordionTrigger><AccordionContent className="text-muted-foreground">{t(a)}</AccordionContent></AccordionItem>
          ))}
        </Accordion>
        <Reveal className="mt-10 sm:mt-14">
          <div className="rounded-2xl bg-emerald-gradient p-6 text-center text-white shadow-soft sm:p-10">
            <h3 className="text-xl font-extrabold sm:text-2xl">{t("cta_title")}</h3>
            <Button asChild variant="gold" size="lg" className="mt-5 h-auto min-h-11 w-full whitespace-normal py-2.5 transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] sm:mt-6 sm:w-auto">
              <Link to="/auth" search={{ mode: "signup" }}>{t("start_designing")} <ArrowRight /></Link>
            </Button>
          </div>
        </Reveal>
      </section>

      <MonumentalWordmarkBand />

      <SiteFooter />
    </div>
  );
}
