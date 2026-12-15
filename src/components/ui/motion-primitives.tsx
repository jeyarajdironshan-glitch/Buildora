import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Box, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { DesignStyleSelector } from "@/components/app/DesignStyleSelector";
import { applyDesignStyleToFinishes, type DesignStyleId } from "@/lib/buildora/design-styles";
import { generatePlans } from "@/lib/buildora/planner";
import { DEFAULT_FINISHES, DEFAULT_LAND, DEFAULT_REQ, type Finishes } from "@/lib/buildora/types";
import { useT } from "@/lib/i18n";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const LazyHouse3D = lazy(() =>
  import("@/components/app/House3D").then((m) => ({ default: m.House3D })),
);

export function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface DemoRoom {
  id: string;
  name: string;
  dims: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

const DEMO_ROOMS: DemoRoom[] = [
  { id: "living", name: "Living", dims: "18' × 14'", x: 10, y: 10, w: 120, h: 90, fill: "var(--plan-public)" },
  { id: "kitchen", name: "Kitchen", dims: "12' × 14'", x: 130, y: 10, w: 80, h: 90, fill: "var(--plan-service)" },
  { id: "dining", name: "Dining", dims: "12' × 14'", x: 210, y: 10, w: 80, h: 90, fill: "var(--plan-public)" },
  { id: "bedroom", name: "Bedroom", dims: "14' × 13'", x: 10, y: 100, w: 100, h: 90, fill: "var(--plan-private)" },
  { id: "stairs", name: "Stairs", dims: "8' × 13'", x: 110, y: 100, w: 60, h: 90, fill: "var(--plan-core)" },
  { id: "master", name: "Master", dims: "17' × 13'", x: 170, y: 100, w: 120, h: 90, fill: "var(--plan-private)" },
];

export function BlueprintShowcase() {
  const { t } = useT();
  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const [active, setActive] = useState<string>("living");
  const [demoFinishes, setDemoFinishes] = useState<Finishes>(DEFAULT_FINISHES);
  const current = DEMO_ROOMS.find((r) => r.id === active) ?? DEMO_ROOMS[0];
  const samplePlan = useMemo(() => generatePlans(DEFAULT_LAND, DEFAULT_REQ)[0], []);

  const handleStylePick = (styleId: DesignStyleId) => {
    setDemoFinishes((prev) => applyDesignStyleToFinishes(prev, styleId));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
      className="blueprint-grid relative min-w-0 overflow-hidden rounded-2xl border bg-card p-4 shadow-soft sm:p-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground">{current.name}</span>
          <span className="font-mono tabular-nums">{current.dims}</span>
        </div>
        <div className="inline-flex rounded-lg border bg-muted/60 p-0.5" role="group" aria-label="2D or 3D showcase">
          <button
            type="button"
            onClick={() => setViewMode("2d")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              viewMode === "2d" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Layers className="size-3" />
            {t("showcase_2d")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("3d")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              viewMode === "3d" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Box className="size-3" />
            {t("showcase_3d")}
          </button>
        </div>
      </div>

      {viewMode === "3d" && samplePlan ? (
        <div className="grid gap-3">
          <Suspense
            fallback={
              <div className="flex h-[330px] items-center justify-center rounded-lg border bg-[#070b12] text-xs text-white/70 sm:h-[410px]">
                {t("loading")}
              </div>
            }
          >
            <LazyHouse3D plan={samplePlan} land={DEFAULT_LAND} finishes={demoFinishes} compact />
          </Suspense>
          <DesignStyleSelector value={demoFinishes.designStyle} onChange={handleStylePick} compact />
        </div>
      ) : (
        <>
          <svg viewBox="0 0 300 200" className="w-full" role="img" aria-label="Interactive floor plan layout">
            {DEMO_ROOMS.map((room, idx) => {
              const selected = room.id === active;
              return (
                <g
                  key={room.id}
                  className="cursor-pointer"
                  onMouseEnter={() => setActive(room.id)}
                  onClick={() => setActive(room.id)}
                >
                  <motion.rect
                    x={room.x}
                    y={room.y}
                    width={room.w}
                    height={room.h}
                    fill={room.fill}
                    fillOpacity={selected ? 1 : 0.78}
                    stroke={selected ? "var(--primary)" : "var(--border)"}
                    strokeWidth={selected ? 2.5 : 1.75}
                    initial={{ pathLength: 0, opacity: 0 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      pathLength: { duration: 0.7, delay: idx * 0.08, ease: EASE_OUT },
                      opacity: { duration: 0.25, delay: idx * 0.06 },
                      strokeWidth: { duration: 0.18 },
                    }}
                  />
                  <text
                    x={room.x + 8}
                    y={room.y + 18}
                    fontSize="10"
                    fill="var(--foreground)"
                    fontFamily="Manrope"
                    fontWeight="700"
                  >
                    {room.name}
                  </text>
                  <text
                    x={room.x + 8}
                    y={room.y + 31}
                    fontSize="7.5"
                    fill="var(--muted-foreground)"
                    fontFamily="Roboto Mono"
                  >
                    {room.dims}
                  </text>
                </g>
              );
            })}
            <rect
              x={current.x}
              y={current.y}
              width={current.w}
              height={current.h}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2.5}
              className="pointer-events-none transition-all duration-200"
            />
          </svg>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {DEMO_ROOMS.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => setActive(room.id)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0",
                  active === room.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                {room.name}
              </button>
            ))}
          </div>
        </>
      )}
    </motion.div>
  );
}
