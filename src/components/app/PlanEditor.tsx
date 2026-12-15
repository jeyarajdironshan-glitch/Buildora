import { useId, useRef, useState, type PointerEvent as RPE } from "react";
import type { Land, Plan, Room } from "@/lib/buildora/types";
import { buildableRect, overlaps } from "@/lib/buildora/planner";
import { fmt, mToFt } from "@/lib/buildora/units";
import { useT } from "@/lib/i18n";
import { roomName } from "@/lib/i18n-domain";

const INK = "#2c2f2d";
const INK_MUTED = "#595c57";
const PAPER = "#faf4e2";
const GRID_LINE = "#e6dec8";

export function architecturalFill(type: string): string {
  if (type === "bathroom" || type === "attached_bath" || type === "laundry") return "#dcebf0";
  if (type === "balcony") return "#e5e3dc";
  if (type === "parking") return "#dedcd5";
  if (type === "staircase") return "#e7dec8";
  if (type === "lobby") return "#efe2c6";
  if (type === "security" || type === "utility" || type === "waste") return "#dcd7cc";
  if (type === "master" || type === "bedroom" || type === "guest" || type === "prayer") return "#efe0be";
  return "#f4e7cb";
}

const snap = (n: number) => Math.round(n * 10) / 10;

export function landPolygon(land: Land) {
  const { width: W, length: L } = land;
  if (land.shape === "l-shaped" && land.cutWidth && land.cutLength) {
    const cw = land.cutWidth;
    const cl = land.cutLength;
    return `0,0 ${W},0 ${W},${L - cl} ${W - cw},${L - cl} ${W - cw},${L} 0,${L}`;
  }
  return `0,0 ${W},0 ${W},${L} 0,${L}`;
}

function hasNeighborOnEdge(r: Room, rooms: Room[], edge: "top" | "bottom" | "left" | "right"): boolean {
  const tol = 0.25;
  return rooms.some((o) => {
    if (o.id === r.id) return false;
    if (edge === "top") {
      return Math.abs(o.y + o.h - r.y) < tol && Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x) > 0.3;
    }
    if (edge === "bottom") {
      return Math.abs(o.y - (r.y + r.h)) < tol && Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x) > 0.3;
    }
    if (edge === "left") {
      return Math.abs(o.x + o.w - r.x) < tol && Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y) > 0.3;
    }
    return Math.abs(o.x - (r.x + r.w)) < tol && Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y) > 0.3;
  });
}

function CarSilhouette({ cx, cy, len, wid, vertical }: { cx: number; cy: number; len: number; wid: number; vertical: boolean }) {
  const bodyW = vertical ? wid : len;
  const bodyH = vertical ? len : wid;
  const x = cx - bodyW / 2;
  const y = cy - bodyH / 2;
  return (
    <g stroke={INK} strokeWidth={0.032} fill="#f7f4ec" opacity={0.95}>
      <rect x={x} y={y} width={bodyW} height={bodyH} rx={Math.min(bodyW, bodyH) * 0.24} />
      {vertical ? (
        <>
          <rect x={x + bodyW * 0.14} y={y + bodyH * 0.24} width={bodyW * 0.72} height={bodyH * 0.5} rx={0.14} fill="#cfd7dc" />
          <line x1={x + bodyW * 0.18} y1={y + bodyH * 0.38} x2={x + bodyW * 0.82} y2={y + bodyH * 0.38} />
          <line x1={x + bodyW * 0.18} y1={y + bodyH * 0.62} x2={x + bodyW * 0.82} y2={y + bodyH * 0.62} />
          <rect x={x - 0.04} y={y + bodyH * 0.28} width={0.04} height={0.14} fill={INK} />
          <rect x={x + bodyW} y={y + bodyH * 0.28} width={0.04} height={0.14} fill={INK} />
        </>
      ) : (
        <>
          <rect x={x + bodyW * 0.24} y={y + bodyH * 0.14} width={bodyW * 0.5} height={bodyH * 0.72} rx={0.14} fill="#cfd7dc" />
          <line x1={x + bodyW * 0.38} y1={y + bodyH * 0.18} x2={x + bodyW * 0.38} y2={y + bodyH * 0.82} />
          <line x1={x + bodyW * 0.62} y1={y + bodyH * 0.18} x2={x + bodyW * 0.62} y2={y + bodyH * 0.82} />
          <rect x={x + bodyW * 0.28} y={y - 0.04} width={0.14} height={0.04} fill={INK} />
          <rect x={x + bodyW * 0.28} y={y + bodyH} width={0.14} height={0.04} fill={INK} />
        </>
      )}
    </g>
  );
}

export function RoomArchitecturalSymbols({ r, totalFloors }: { r: Room; totalFloors: number }) {
  const pad = 0.16;
  const x = r.x + pad;
  const y = r.y + pad;
  const w = Math.max(0.2, r.w - pad * 2);
  const h = Math.max(0.2, r.h - pad * 2);
  const cx = x + w / 2;
  const cy = y + h / 2;

  if (w < 1.1 || h < 1.1) return null;

  if (r.type === "living" || r.type === "family") {
    const s = Math.min(1, w / 4.2, h / 3.8);
    const rugW = Math.min(w * 0.74, 3.0 * s);
    const rugH = Math.min(h * 0.72, 2.7 * s);
    const sofaLen = Math.min(rugW * 0.82, 2.15 * s);
    const sofaDepth = 0.72 * s;
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.032} fill="none">
        {/* Woven rug */}
        <rect x={cx - rugW / 2} y={cy - rugH / 2} width={rugW} height={rugH} fill="#eddcc0" fillOpacity={0.6} stroke="#8c826e" strokeWidth={0.025} />
        {/* Main sofa */}
        <g fill="#f6efe2">
          <rect x={cx - sofaLen / 2} y={cy - rugH / 2 + 0.06} width={sofaLen} height={sofaDepth} rx={0.06} />
          <rect x={cx - sofaLen / 2 + 0.08} y={cy - rugH / 2 + 0.06} width={sofaLen - 0.16} height={sofaDepth * 0.26} fill="#e1d3b9" />
          <line x1={cx} y1={cy - rugH / 2 + 0.06 + sofaDepth * 0.26} x2={cx} y2={cy - rugH / 2 + 0.06 + sofaDepth} />
        </g>
        {/* Coffee table */}
        <rect x={cx - sofaLen * 0.28} y={cy - 0.18 * s} width={sofaLen * 0.56} height={0.44 * s} rx={0.04} fill="#dfcba8" />
        {/* Side accent sofa or chair if room allows */}
        {rugW > 1.8 && (
          <g fill="#f6efe2">
            <rect x={cx + rugW / 2 - sofaDepth - 0.06} y={cy - sofaLen * 0.36} width={sofaDepth} height={sofaLen * 0.72} rx={0.06} />
            <rect x={cx + rugW / 2 - sofaDepth * 0.26 - 0.06} y={cy - sofaLen * 0.3} width={sofaDepth * 0.26} height={sofaLen * 0.6} fill="#e1d3b9" />
          </g>
        )}
        {/* TV Credenza */}
        <g>
          <rect x={cx - rugW / 2 + 0.02} y={cy - sofaLen * 0.42} width={0.28 * s} height={sofaLen * 0.84} fill="#ccb692" />
          <rect x={cx - rugW / 2 + 0.06} y={cy - sofaLen * 0.28} width={0.07 * s} height={sofaLen * 0.56} fill={INK} />
        </g>
      </g>
    );
  }

  if (r.type === "dining") {
    const s = Math.min(1, w / 3.2, h / 2.9);
    const tw = Math.min(w * 0.55, 1.55 * s);
    const th = Math.min(h * 0.48, 0.96 * s);
    const chair = 0.34 * s;
    const tx = cx - tw / 2;
    const ty = cy - th / 2;
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.032}>
        {/* Chairs */}
        {[-0.28, 0.28].map((offset, idx) => (
          <g key={idx} fill="#e6d6ba">
            <rect x={cx + offset * tw - chair / 2} y={ty - chair * 0.85} width={chair} height={chair * 0.8} rx={0.06} />
            <rect x={cx + offset * tw - chair / 2} y={ty + th + 0.05} width={chair} height={chair * 0.8} rx={0.06} />
          </g>
        ))}
        <rect x={tx - chair * 0.8} y={cy - chair / 2} width={chair * 0.75} height={chair} rx={0.06} fill="#e6d6ba" />
        <rect x={tx + tw + 0.05} y={cy - chair / 2} width={chair * 0.75} height={chair} rx={0.06} fill="#e6d6ba" />
        {/* Table */}
        <rect x={tx} y={ty} width={tw} height={th} rx={0.05} fill="#d2bc97" />
      </g>
    );
  }

  if (r.type === "kitchen") {
    const counterD = Math.min(0.65, h * 0.25, w * 0.25);
    const hasIsland = w >= 3.1 && h >= 2.8;
    const stoveW = Math.min(0.7, w * 0.24);
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        {/* Rear/top counter */}
        <rect x={x} y={y} width={w} height={counterD} fill="#e3d5b8" />
        {/* Stove 4-burner */}
        <g transform={`translate(${x + Math.min(w * 0.22, 0.7)}, ${y + counterD * 0.14})`}>
          <rect x={0} y={0} width={stoveW} height={counterD * 0.72} fill="#f7f2e7" />
          {[0.28, 0.72].map((fx) =>
            [0.3, 0.7].map((fy) => (
              <circle key={`${fx}-${fy}`} cx={stoveW * fx} cy={counterD * 0.72 * fy} r={Math.min(stoveW, counterD) * 0.12} fill="none" />
            )),
          )}
        </g>
        {/* Sink */}
        <g transform={`translate(${x + w - Math.min(w * 0.34, 0.95)}, ${y + counterD * 0.15})`}>
          <rect x={0} y={0} width={Math.min(0.65, w * 0.22)} height={counterD * 0.7} rx={0.04} fill="#e7eff2" />
          <circle cx={Math.min(0.65, w * 0.22) / 2} cy={counterD * 0.35} r={0.04} fill={INK} />
        </g>
        {/* Island & stools */}
        {hasIsland && (
          <g>
            <rect x={cx - Math.min(1.0, w * 0.32)} y={cy - 0.18} width={Math.min(2.0, w * 0.64)} height={0.68} rx={0.04} fill="#dfcea9" />
            {[-0.48, 0, 0.48].map((sx) => (
              <circle key={sx} cx={cx + sx * Math.min(1, w * 0.32)} cy={cy + 0.66} r={0.14} fill="#e8dbc1" />
            ))}
          </g>
        )}
      </g>
    );
  }

  if (r.type === "master" || r.type === "bedroom" || r.type === "guest") {
    const horiz = w > h * 1.15;
    const s = Math.min(1, w / 3.1, h / 3.1);
    const bedW = 1.65 * s;
    const bedL = 2.0 * s;
    const closetDepth = Math.min(0.55, (horiz ? w : h) * 0.18);
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.032}>
        {/* Built-in Wardrobe strip */}
        {horiz ? (
          <g>
            <rect x={x} y={y} width={closetDepth} height={h * 0.82} fill="#d7c39f" />
            <line x1={x + closetDepth * 0.5} y1={y + 0.08} x2={x + closetDepth * 0.5} y2={y + h * 0.82 - 0.08} strokeDasharray="0.16 0.12" strokeWidth={0.024} />
          </g>
        ) : (
          <g>
            <rect x={x} y={y} width={w * 0.72} height={closetDepth} fill="#d7c39f" />
            <line x1={x + 0.08} y1={y + closetDepth * 0.5} x2={x + w * 0.72 - 0.08} y2={y + closetDepth * 0.5} strokeDasharray="0.16 0.12" strokeWidth={0.024} />
          </g>
        )}
        {/* Bed anchored neatly */}
        {horiz ? (
          <g transform={`translate(${x + w - bedL - 0.08}, ${cy - bedW / 2})`}>
            <rect x={bedL - 0.42 * s} y={-0.46 * s} width={0.38 * s} height={0.38 * s} fill="#d7c39f" />
            <rect x={bedL - 0.42 * s} y={bedW + 0.08 * s} width={0.38 * s} height={0.38 * s} fill="#d7c39f" />
            <rect x={0} y={0} width={bedL} height={bedW} rx={0.05} fill="#faf6ea" />
            <rect x={bedL - 0.12 * s} y={0} width={0.12 * s} height={bedW} fill="#cbb48e" />
            <rect x={bedL - 0.55 * s} y={0.14 * s} width={0.34 * s} height={bedW * 0.36} rx={0.04} fill="#fffdf7" />
            <rect x={bedL - 0.55 * s} y={bedW - 0.14 * s - bedW * 0.36} width={0.34 * s} height={bedW * 0.36} rx={0.04} fill="#fffdf7" />
            <line x1={bedL * 0.52} y1={0} x2={bedL * 0.52} y2={bedW} />
            <polygon points={`${bedL * 0.52},0 ${bedL * 0.36},0 ${bedL * 0.52},${bedW * 0.24}`} fill="#e7d9bf" />
          </g>
        ) : (
          <g transform={`translate(${cx - bedW / 2}, ${y + h - bedL - 0.08})`}>
            <rect x={-0.46 * s} y={bedL - 0.42 * s} width={0.38 * s} height={0.38 * s} fill="#d7c39f" />
            <rect x={bedW + 0.08 * s} y={bedL - 0.42 * s} width={0.38 * s} height={0.38 * s} fill="#d7c39f" />
            <rect x={0} y={0} width={bedW} height={bedL} rx={0.05} fill="#faf6ea" />
            <rect x={0} y={bedL - 0.12 * s} width={bedW} height={0.12 * s} fill="#cbb48e" />
            <rect x={0.14 * s} y={bedL - 0.55 * s} width={bedW * 0.36} height={0.34 * s} rx={0.04} fill="#fffdf7" />
            <rect x={bedW - 0.14 * s - bedW * 0.36} y={bedL - 0.55 * s} width={bedW * 0.36} height={0.34 * s} rx={0.04} fill="#fffdf7" />
            <line x1={0} y1={bedL * 0.5} x2={bedW} y2={bedL * 0.5} />
            <polygon points={`${bedW},${bedL * 0.5} ${bedW},${bedL * 0.34} ${bedW * 0.76},${bedL * 0.5}`} fill="#e7d9bf" />
          </g>
        )}
      </g>
    );
  }

  if (r.type === "bathroom" || r.type === "attached_bath") {
    const s = Math.min(1, w / 2.2, h / 2.2);
    const vanityW = Math.min(w * 0.48, 0.85 * s);
    const vanityD = Math.min(h * 0.25, 0.48 * s);
    const isShower = r.type === "attached_bath";
    const bathW = Math.min(w * 0.88, 1.35 * s);
    const bathH = Math.min(h * 0.34, 0.68 * s);
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        {/* Vanity + basin */}
        <rect x={x + 0.04} y={y + 0.04} width={vanityW} height={vanityD} fill="#dfd2b9" />
        <ellipse cx={x + 0.04 + vanityW / 2} cy={y + 0.04 + vanityD / 2} rx={vanityW * 0.28} ry={vanityD * 0.32} fill="#f4f9fb" />
        {/* WC Toilet */}
        <g transform={`translate(${x + w - 0.48 * s}, ${y + 0.06})`}>
          <rect x={0} y={0} width={0.38 * s} height={0.18 * s} rx={0.03} fill="#f8fbfc" />
          <ellipse cx={0.19 * s} cy={0.34 * s} rx={0.16 * s} ry={0.21 * s} fill="#f8fbfc" />
        </g>
        {/* Shower stall (attached bath) or Bathtub (common bath) */}
        {isShower ? (
          <g transform={`translate(${x + w - bathW * 0.68 - 0.04}, ${y + h - Math.min(h * 0.42, 0.82 * s) - 0.04})`}>
            <rect x={0} y={0} width={bathW * 0.68} height={Math.min(h * 0.42, 0.82 * s)} fill="#cee3eb" />
            <line x1={0} y1={0} x2={bathW * 0.68} y2={Math.min(h * 0.42, 0.82 * s)} strokeWidth={0.022} />
            <line x1={bathW * 0.68} y1={0} x2={0} y2={Math.min(h * 0.42, 0.82 * s)} strokeWidth={0.022} />
            <circle cx={bathW * 0.34} cy={Math.min(h * 0.42, 0.82 * s) / 2} r={0.05} fill={INK} />
          </g>
        ) : (
          <g transform={`translate(${cx - bathW / 2}, ${y + h - bathH - 0.04})`}>
            <rect x={0} y={0} width={bathW} height={bathH} rx={0.06} fill="#edf6f9" />
            <rect x={0.08} y={0.08} width={bathW - 0.16} height={bathH - 0.16} rx={bathH * 0.32} fill="#d3e7ef" />
          </g>
        )}
      </g>
    );
  }

  if (r.type === "parking") {
    const cols = Math.max(1, Math.min(4, Math.floor((w + 0.15) / 2.25)));
    const rows = h >= 8.2 ? 2 : 1;
    const bayW = w / cols;
    const bayH = h / rows;
    const carLen = Math.min(3.9, Math.max(1.8, (bayW > bayH ? bayW : bayH) * 0.72));
    const carWid = Math.min(1.65, Math.max(1.0, (bayW > bayH ? bayH : bayW) * 0.6));
    const vertical = bayH >= bayW;
    return (
      <g pointerEvents="none">
        {Array.from({ length: cols - 1 }, (_, i) => (
          <line key={`c-${i}`} x1={x + (i + 1) * bayW} y1={y} x2={x + (i + 1) * bayW} y2={y + h} stroke="#7b7d77" strokeWidth={0.04} strokeDasharray="0.22 0.16" />
        ))}
        {rows > 1 && <line x1={x} y1={y + bayH} x2={x + w} y2={y + bayH} stroke="#7b7d77" strokeWidth={0.04} strokeDasharray="0.22 0.16" />}
        {Array.from({ length: rows }, (_, row) =>
          Array.from({ length: cols }, (__, col) => {
            const bx = x + (col + 0.5) * bayW;
            const by = y + (row + 0.5) * bayH;
            return (
              <g key={`${row}-${col}`}>
                <CarSilhouette cx={bx} cy={by} len={carLen} wid={carWid} vertical={vertical} />
                <text
                  x={x + col * bayW + 0.18}
                  y={y + row * bayH + 0.34}
                  fontSize={0.28}
                  fontWeight={700}
                  fontFamily="Roboto Mono"
                  fill={INK_MUTED}
                >
                  P{row * cols + col + 1}
                </text>
              </g>
            );
          }),
        )}
      </g>
    );
  }

  if (r.type === "staircase") {
    const horizontal = w > h;
    const majorLen = horizontal ? w : h;
    const minorLen = horizontal ? h : w;
    const showLift = totalFloors >= 5 && majorLen >= 3.2;
    const liftSize = showLift ? Math.min(minorLen - 0.24, 1.9, majorLen * 0.28) : 0;
    const stairLen = Math.min(4.2, showLift ? majorLen - liftSize - 0.22 : majorLen);
    const assemblyLen = stairLen + (showLift ? liftSize + 0.16 : 0);
    const startOffset = Math.max(0, (majorLen - assemblyLen) / 2);
    const sx = horizontal ? x + startOffset : x;
    const sy = horizontal ? y : y + startOffset;
    const count = Math.max(6, Math.min(13, Math.floor(stairLen / 0.32)));
    const liftX = horizontal ? sx + stairLen + 0.12 : x + (w - liftSize) / 2;
    const liftY = horizontal ? y + (h - liftSize) / 2 : sy + stairLen + 0.12;
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.025} fill="none">
        {Array.from({ length: count }, (_, i) =>
          horizontal ? (
            <line
              key={i}
              x1={sx + (i / count) * stairLen}
              x2={sx + (i / count) * stairLen}
              y1={y + 0.08}
              y2={y + h - 0.08}
              stroke="#5c594f"
            />
          ) : (
            <line
              key={i}
              y1={sy + (i / count) * stairLen}
              y2={sy + (i / count) * stairLen}
              x1={x + 0.08}
              x2={x + w - 0.08}
              stroke="#5c594f"
            />
          ),
        )}
        {/* Direction arrow */}
        {horizontal ? (
          <path d={`M ${sx + 0.28} ${cy} L ${sx + stairLen - 0.28} ${cy} m -0.22 -0.16 l 0.22 0.16 l -0.22 0.16`} stroke={INK} strokeWidth={0.045} />
        ) : (
          <path d={`M ${cx} ${sy + 0.28} L ${cx} ${sy + stairLen - 0.28} m -0.16 -0.22 l 0.16 0.22 l 0.16 -0.22`} stroke={INK} strokeWidth={0.045} />
        )}
        {/* Compact square lift shaft for 5-floor apartment buildings */}
        {showLift && liftSize > 0.65 && (
          <g transform={`translate(${liftX}, ${liftY})`}>
            <rect x={0} y={0} width={liftSize} height={liftSize} fill="#dcd7cb" stroke={INK} strokeWidth={0.04} />
            <line x1={0} y1={0} x2={liftSize} y2={liftSize} strokeWidth={0.025} />
            <line x1={liftSize} y1={0} x2={0} y2={liftSize} strokeWidth={0.025} />
          </g>
        )}
      </g>
    );
  }

  if (r.type === "study") {
    const dw = Math.min(1.4, w * 0.56);
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        <rect x={cx - dw / 2} y={y + 0.14} width={dw} height={0.58} rx={0.03} fill="#d7c29d" />
        <circle cx={cx} cy={y + 0.96} r={0.22} fill="#e6d6b8" />
      </g>
    );
  }

  if (r.type === "lobby") {
    const cw = Math.min(1.5, w * 0.48);
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        <rect x={cx - cw / 2} y={y + 0.12} width={cw} height={0.44} rx={0.04} fill="#dbc6a0" />
        <rect x={cx - 0.55} y={y + h - 0.5} width={1.1} height={0.4} fill="#d2cbb8" strokeDasharray="0.1 0.08" />
      </g>
    );
  }

  if (r.type === "security") {
    const dw = Math.min(1.4, w * 0.6);
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        <rect x={cx - dw / 2} y={y + 0.12} width={dw} height={0.44} rx={0.04} fill="#d2c3a4" />
        <rect x={cx - 0.28} y={y + 0.18} width={0.22} height={0.14} fill="#89a8b8" />
        <rect x={cx + 0.06} y={y + 0.18} width={0.22} height={0.14} fill="#89a8b8" />
      </g>
    );
  }

  if (r.type === "utility") {
    const gw = Math.min(1.3, w * 0.45);
    const gh = Math.min(0.85, h * 0.42);
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        <rect x={x + 0.12} y={y + 0.14} width={gw} height={gh} rx={0.04} fill="#c8c5bb" />
        <line x1={x + 0.12} y1={y + 0.14} x2={x + 0.12 + gw} y2={y + 0.14 + gh} strokeWidth={0.02} />
        <circle cx={x + w - 0.42} cy={y + h - 0.42} r={Math.min(0.32, Math.min(w, h) * 0.22)} fill="#cde2ea" />
      </g>
    );
  }

  if (r.type === "waste") {
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        <rect x={x + 0.12} y={y + 0.14} width={0.44} height={0.44} rx={0.04} fill="#c4cbb9" />
        <rect x={x + 0.66} y={y + 0.14} width={0.44} height={0.44} rx={0.04} fill="#d3cbb5" />
      </g>
    );
  }

  if (r.type === "laundry") {
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.03}>
        <rect x={x + 0.08} y={y + 0.08} width={0.62} height={0.62} fill="#f7fbfc" />
        <circle cx={x + 0.39} cy={y + 0.39} r={0.2} fill="#d5e7ed" />
      </g>
    );
  }

  if (r.type === "store") {
    return (
      <g pointerEvents="none" stroke={INK} strokeWidth={0.025} fill="#d8c8a8">
        <rect x={x + 0.05} y={y + 0.05} width={w - 0.1} height={0.34} />
        {h > 2 && <rect x={x + 0.05} y={y + h - 0.39} width={w - 0.1} height={0.34} />}
      </g>
    );
  }

  if (r.type === "balcony") {
    return (
      <g pointerEvents="none" stroke="#6a6c66" strokeWidth={0.03} fill="none">
        <rect x={x + 0.04} y={y + 0.04} width={w - 0.08} height={h - 0.08} strokeDasharray="0.2 0.15" />
      </g>
    );
  }

  return null;
}

export function ExteriorWindows({ r, rooms }: { r: Room; rooms: Room[] }) {
  if (["parking", "staircase", "store", "waste", "utility"].includes(r.type)) return null;
  const bars: Array<{ x1: number; y1: number; x2: number; y2: number; horiz: boolean }> = [];
  const spanW = Math.min(1.6, Math.max(0.7, r.w * 0.42));
  const spanH = Math.min(1.6, Math.max(0.7, r.h * 0.42));

  if (r.w >= 1.6 && !hasNeighborOnEdge(r, rooms, "top")) {
    bars.push({ x1: r.x + r.w / 2 - spanW / 2, y1: r.y, x2: r.x + r.w / 2 + spanW / 2, y2: r.y, horiz: true });
  }
  if (r.w >= 1.6 && !hasNeighborOnEdge(r, rooms, "bottom")) {
    bars.push({ x1: r.x + r.w / 2 - spanW / 2, y1: r.y + r.h, x2: r.x + r.w / 2 + spanW / 2, y2: r.y + r.h, horiz: true });
  }
  if (r.h >= 1.6 && !hasNeighborOnEdge(r, rooms, "left")) {
    bars.push({ x1: r.x, y1: r.y + r.h / 2 - spanH / 2, x2: r.x, y2: r.y + r.h / 2 + spanH / 2, horiz: false });
  }
  if (r.h >= 1.6 && !hasNeighborOnEdge(r, rooms, "right")) {
    bars.push({ x1: r.x + r.w, y1: r.y + r.h / 2 - spanH / 2, x2: r.x + r.w, y2: r.y + r.h / 2 + spanH / 2, horiz: false });
  }

  return (
    <g pointerEvents="none">
      {bars.map((b, idx) =>
        b.horiz ? (
          <g key={idx}>
            <rect x={b.x1} y={b.y1 - 0.08} width={b.x2 - b.x1} height={0.16} fill="#f7fbfd" stroke={INK} strokeWidth={0.035} />
            <line x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} stroke="#5d7682" strokeWidth={0.03} />
          </g>
        ) : (
          <g key={idx}>
            <rect x={b.x1 - 0.08} y={b.y1} width={0.16} height={b.y2 - b.y1} fill="#f7fbfd" stroke={INK} strokeWidth={0.035} />
            <line x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} stroke="#5d7682" strokeWidth={0.03} />
          </g>
        ),
      )}
    </g>
  );
}

export function DoorSwingArc({ r, rooms }: { r: Room; rooms: Room[] }) {
  if (r.type === "staircase" || r.type === "parking") return null;
  const rad = Math.min(0.72, r.w * 0.28, r.h * 0.28);
  if (rad < 0.32) return null;

  // Prefer opening from an interior wall adjoining staircase/hall, or fallback to top-left corner
  const touchTop = hasNeighborOnEdge(r, rooms, "top");
  const touchBottom = hasNeighborOnEdge(r, rooms, "bottom");
  const touchLeft = hasNeighborOnEdge(r, rooms, "left");
  const touchRight = hasNeighborOnEdge(r, rooms, "right");

  let hx = r.x + 0.28;
  let hy = r.y;
  let lx = hx;
  let ly = hy + rad;
  let ax = hx + rad;
  let ay = hy;
  let sweep = 0;

  if (touchBottom) {
    hx = r.x + 0.28;
    hy = r.y + r.h;
    lx = hx;
    ly = hy - rad;
    ax = hx + rad;
    ay = hy;
    sweep = 1;
  } else if (touchLeft && !touchTop) {
    hx = r.x;
    hy = r.y + 0.28;
    lx = hx + rad;
    ly = hy;
    ax = hx;
    ay = hy + rad;
    sweep = 1;
  } else if (touchRight && !touchTop) {
    hx = r.x + r.w;
    hy = r.y + 0.28;
    lx = hx - rad;
    ly = hy;
    ax = hx;
    ay = hy + rad;
    sweep = 0;
  }

  return (
    <g pointerEvents="none">
      {/* Clear wall break under door */}
      {Math.abs(hy - r.y) < 0.05 || Math.abs(hy - (r.y + r.h)) < 0.05 ? (
        <line x1={hx} y1={hy} x2={ax} y2={ay} stroke={architecturalFill(r.type)} strokeWidth={0.2} />
      ) : (
        <line x1={hx} y1={hy} x2={ax} y2={ay} stroke={architecturalFill(r.type)} strokeWidth={0.2} />
      )}
      <path d={`M ${lx} ${ly} A ${rad} ${rad} 0 0 ${sweep} ${ax} ${ay}`} fill="none" stroke={INK_MUTED} strokeWidth={0.03} strokeDasharray="0.08 0.05" />
      <line x1={hx} y1={hy} x2={lx} y2={ly} stroke={INK} strokeWidth={0.055} />
    </g>
  );
}

export function MepOverlay({ rooms }: { rooms: Room[] }) {
  if (rooms.length === 0) return null;
  const stair = rooms.find((r) => r.type === "staircase") ?? rooms[0];
  const coreCx = stair.x + stair.w / 2;
  const coreCy = stair.y + stair.h / 2;
  const wetTypes = new Set(["bathroom", "attached_bath", "kitchen", "laundry", "utility"]);
  const acTypes = new Set(["living", "master", "bedroom", "study", "lobby", "security"]);

  return (
    <g pointerEvents="none">
      {/* Main electrical DB & plumbing riser node inside core */}
      <g transform={`translate(${coreCx - 0.45}, ${coreCy - 0.25})`}>
        <rect x={0} y={0} width={0.44} height={0.28} rx={0.03} fill="#d97706" stroke="#fff" strokeWidth={0.02} />
        <text x={0.22} y={0.2} textAnchor="middle" fontSize={0.18} fontWeight="800" fill="#ffffff" fontFamily="Roboto Mono">DB</text>
        <circle cx={0.72} cy={0.14} r={0.14} fill="#0284c7" stroke="#ffffff" strokeWidth={0.025} />
        <text x={0.72} y={0.19} textAnchor="middle" fontSize={0.14} fontWeight="800" fill="#ffffff" fontFamily="Roboto Mono">W</text>
      </g>
      {rooms.map((r) => {
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const isWet = wetTypes.has(r.type);
        const hasAc = acTypes.has(r.type) && r.w >= 2.2 && r.h >= 2.2;
        return (
          <g key={`mep-${r.id}`}>
            {/* Electrical circuit feed to ceiling light */}
            {r.type !== "staircase" && (
              <>
                <line x1={coreCx - 0.22} y1={coreCy} x2={cx} y2={cy} stroke="#d97706" strokeWidth={0.025} strokeDasharray="0.16 0.1" opacity={0.72} />
                <circle cx={cx} cy={cy} r={0.11} fill="#fef3c7" stroke="#d97706" strokeWidth={0.03} />
                <line x1={cx - 0.08} y1={cy - 0.08} x2={cx + 0.08} y2={cy + 0.08} stroke="#b45309" strokeWidth={0.025} />
                <line x1={cx + 0.08} y1={cy - 0.08} x2={cx - 0.08} y2={cy + 0.08} stroke="#b45309" strokeWidth={0.025} />
              </>
            )}
            {/* Split AC & wall socket indicator */}
            {hasAc && (
              <rect x={r.x + r.w * 0.65} y={r.y + 0.14} width={0.46} height={0.14} rx={0.02} fill="#f59e0b" stroke="#78350f" strokeWidth={0.02} />
            )}
            {/* Cold water supply + drainage soil stack for wet rooms */}
            {isWet && (
              <>
                <line x1={coreCx + 0.25} y1={coreCy} x2={r.x + 0.24} y2={r.y + 0.24} stroke="#0284c7" strokeWidth={0.035} opacity={0.85} />
                <circle cx={r.x + 0.24} cy={r.y + 0.24} r={0.09} fill="#0284c7" stroke="#fff" strokeWidth={0.02} />
                <circle cx={r.x + r.w - 0.24} cy={r.y + r.h - 0.24} r={0.09} fill="#dc2626" stroke="#fff" strokeWidth={0.02} />
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}

interface Props {
  plan: Plan;
  land: Land;
  floor: number;
  unit?: "m" | "ft";
  selected?: string | null;
  unitFilter?: number | null;
  showMep?: boolean;
  onSelect?: (id: string | null) => void;
  onChange?: (rooms: Room[]) => void;
}

export function PlanView({ plan, land, floor, unit = "m", selected, unitFilter = null, showMep = false, onSelect, onChange }: Props) {
  const { t } = useT();
  const uid = useId().replace(/:/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ id: string; mode: "move" | "resize"; ox: number; oy: number; r: Room } | null>(null);
  const editable = !!onChange && !unitFilter;
  const pad = 2.2;
  const allFloorRooms = plan.rooms.filter((r) => r.floor === floor);
  const rooms = unitFilter ? allFloorRooms.filter((r) => r.unit === unitFilter) : allFloorRooms;
  const b = buildableRect(land, plan.floors || 1, plan.unitsPerFloor ? "apartment" : "house");
  const d = (m: number) => (unit === "ft" ? `${fmt(mToFt(m), 1)}'` : `${fmt(m, 1)}${t("unit_m")}`);

  const pt = (e: RPE) => {
    const s = svg.current!;
    const p = s.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const tPt = p.matrixTransform(s.getScreenCTM()!.inverse());
    return { x: tPt.x, y: tPt.y };
  };

  const down = (e: RPE, r: Room, mode: "move" | "resize") => {
    onSelect?.(r.id);
    if (!editable) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = pt(e);
    setDrag({ id: r.id, mode, ox: p.x, oy: p.y, r: { ...r } });
  };
  const move = (e: RPE) => {
    if (!drag || !onChange) return;
    const p = pt(e);
    const dx = p.x - drag.ox;
    const dy = p.y - drag.oy;
    const next = plan.rooms.map((r) => {
      if (r.id !== drag.id) return r;
      if (drag.mode === "move") return { ...r, x: snap(drag.r.x + dx), y: snap(drag.r.y + dy) };
      return { ...r, w: Math.max(1, snap(drag.r.w + dx)), h: Math.max(1, snap(drag.r.h + dy)) };
    });
    onChange(next);
  };

  const fp = (() => {
    if (unitFilter && rooms.length > 0) {
      const minX = Math.min(...rooms.map((r) => r.x));
      const minY = Math.min(...rooms.map((r) => r.y));
      const maxX = Math.max(...rooms.map((r) => r.x + r.w));
      const maxY = Math.max(...rooms.map((r) => r.y + r.h));
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    }
    return plan.footprint;
  })();
  const hasFootprint = rooms.length > 0 && fp.w > 0 && fp.h > 0;
  const gridId = `grid-${uid}`;
  const viewBox =
    unitFilter && hasFootprint
      ? `${fp.x - 1.6} ${fp.y - 2.0} ${fp.w + 3.2} ${fp.h + 3.6}`
      : `${-pad} ${-pad - 1.5} ${land.width + pad * 2} ${land.length + pad * 2 + 1.5}`;

  const unitGroups = (() => {
    if (unitFilter || floor < (plan.parkingFloors ?? 1)) return [] as Array<{ unit: number; x: number; y: number }>;
    const map = new Map<number, { minX: number; minY: number }>();
    for (const r of rooms) {
      if (!r.unit) continue;
      const cur = map.get(r.unit);
      if (!cur) map.set(r.unit, { minX: r.x, minY: r.y });
      else {
        if (r.y < cur.minY || (r.y === cur.minY && r.x < cur.minX)) {
          cur.minX = r.x;
          cur.minY = r.y;
        }
      }
    }
    return [...map.entries()].map(([u, pos]) => ({ unit: u, x: pos.minX, y: pos.minY }));
  })();

  return (
    <svg
      ref={svg}
      viewBox={viewBox}
      className="block w-full touch-none select-none"
      style={{ maxHeight: "70vh", backgroundColor: PAPER }}
      onPointerMove={move}
      onPointerUp={() => setDrag(null)}
      onPointerDown={() => onSelect?.(null)}
    >
      <defs>
        <pattern id={gridId} width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M1 0H0V1" fill="none" stroke={GRID_LINE} strokeWidth="0.03" />
        </pattern>
        {rooms.map((r) => (
          <clipPath key={`clip-${r.id}`} id={`clip-${uid}-${r.id}`}>
            <rect x={r.x + 0.09} y={r.y + 0.09} width={Math.max(0.1, r.w - 0.18)} height={Math.max(0.1, r.h - 0.18)} />
          </clipPath>
        ))}
      </defs>

      {/* Warm architectural drafting sheet */}
      {unitFilter && hasFootprint ? (
        <rect x={fp.x - 1.6} y={fp.y - 2.0} width={fp.w + 3.2} height={fp.h + 3.6} fill={PAPER} />
      ) : (
        <>
          <rect x={-pad} y={-pad - 1.5} width={land.width + pad * 2} height={land.length + pad * 2 + 1.5} fill={PAPER} />
          {/* Site plot boundary + grid */}
          <polygon points={landPolygon(land)} fill={`url(#${gridId})`} stroke="var(--primary)" strokeWidth="0.11" />
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="#c3952c" strokeWidth="0.055" strokeDasharray="0.3 0.2" />
          {/* Outer site / road header */}
          <text x={land.width / 2} y={-0.75} textAnchor="middle" fontSize="0.58" fill={INK_MUTED} fontFamily="Roboto Mono">
            {land.roadSide === "front" ? t("plan_road") : t("plan_front")} · {d(land.width)}
          </text>
          <text
            x={-0.75}
            y={land.length / 2}
            textAnchor="middle"
            fontSize="0.58"
            fill={INK_MUTED}
            fontFamily="Roboto Mono"
            transform={`rotate(-90 ${-0.75} ${land.length / 2})`}
          >
            {d(land.length)}
          </text>
        </>
      )}

      {/* Architectural building dimension tick lines along footprint */}
      {hasFootprint && (
        <g pointerEvents="none" stroke="#454743" strokeWidth="0.035">
          {/* Top dimension bar */}
          <line x1={fp.x} y1={fp.y - 0.35} x2={fp.x} y2={fp.y - 0.85} />
          <line x1={fp.x + fp.w} y1={fp.y - 0.35} x2={fp.x + fp.w} y2={fp.y - 0.85} />
          <line x1={fp.x - 0.12} y1={fp.y - 0.65} x2={fp.x + fp.w + 0.12} y2={fp.y - 0.65} />
          <line x1={fp.x - 0.1} y1={fp.y - 0.55} x2={fp.x + 0.1} y2={fp.y - 0.75} strokeWidth="0.05" />
          <line x1={fp.x + fp.w - 0.1} y1={fp.y - 0.55} x2={fp.x + fp.w + 0.1} y2={fp.y - 0.75} strokeWidth="0.05" />
          <text
            x={fp.x + fp.w / 2}
            y={fp.y - 0.88}
            textAnchor="middle"
            fontSize="0.46"
            fill={INK}
            stroke="none"
            fontFamily="Roboto Mono"
          >
            {d(fp.w)}
          </text>

          {/* Right dimension bar */}
          <line x1={fp.x + fp.w + 0.35} y1={fp.y} x2={fp.x + fp.w + 0.85} y2={fp.y} />
          <line x1={fp.x + fp.w + 0.35} y1={fp.y + fp.h} x2={fp.x + fp.w + 0.85} y2={fp.y + fp.h} />
          <line x1={fp.x + fp.w + 0.65} y1={fp.y - 0.12} x2={fp.x + fp.w + 0.65} y2={fp.y + fp.h + 0.12} />
          <line x1={fp.x + fp.w + 0.55} y1={fp.y + 0.1} x2={fp.x + fp.w + 0.75} y2={fp.y - 0.1} strokeWidth="0.05" />
          <line x1={fp.x + fp.w + 0.55} y1={fp.y + fp.h + 0.1} x2={fp.x + fp.w + 0.75} y2={fp.y + fp.h - 0.1} strokeWidth="0.05" />
          <text
            x={fp.x + fp.w + 0.92}
            y={fp.y + fp.h / 2}
            textAnchor="middle"
            fontSize="0.46"
            fill={INK}
            stroke="none"
            fontFamily="Roboto Mono"
            transform={`rotate(90 ${fp.x + fp.w + 0.92} ${fp.y + fp.h / 2})`}
          >
            {d(fp.h)}
          </text>
        </g>
      )}

      {/* Room fills + clipped furniture */}
      {rooms.map((r) => {
        const bad = rooms.some((o) => o.id !== r.id && overlaps(o, r));
        const sel = selected === r.id;
        const fill = architecturalFill(r.type);
        return (
          <g key={`base-${r.id}`}>
            <rect
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              fill={fill}
              stroke={bad ? "var(--destructive)" : sel ? "var(--primary)" : INK}
              strokeWidth={sel ? 0.2 : bad ? 0.17 : 0.15}
              className={editable ? "cursor-move" : ""}
              onPointerDown={(e) => down(e, r, "move")}
            />
            <g clipPath={`url(#clip-${uid}-${r.id})`}>
              <RoomArchitecturalSymbols r={r} totalFloors={plan.floors} />
            </g>
          </g>
        );
      })}

      {/* Windows, doors & legible room typography above walls */}
      {rooms.map((r) => {
        const sel = selected === r.id;
        const fill = architecturalFill(r.type);
        const label = roomName(t, r.name).toUpperCase();
        const words = label.split(/\s+/).filter(Boolean);
        let lines = [label];
        if (words.length >= 2 && (r.w < 4.4 || label.length > 10)) {
          const mid = Math.ceil(words.length / 2);
          lines = [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
        }
        const maxChars = Math.max(4, ...lines.map((l) => l.length));
        const dimText = `${d(r.w)} × ${d(r.h)}`;
        const showDims = r.w >= 1.15 && r.h >= 1.1;
        const innerW = Math.max(0.5, r.w - 0.28);
        const innerH = Math.max(0.5, r.h - 0.26);
        const fs = Math.max(
          0.16,
          Math.min(
            0.44,
            innerW / (maxChars * 0.62),
            innerH / (lines.length * 1.2 + (showDims ? 1.05 : 0.3)),
          ),
        );
        const dimFs = Math.min(fs * 0.78, innerW / (Math.max(4, dimText.length) * 0.62));
        const lineStep = fs * 1.18;
        const blockH = lines.length * lineStep + (showDims ? dimFs * 1.15 : 0);
        const startY = r.y + r.h / 2 - blockH / 2 + fs * 0.78;
        return (
          <g key={`overlay-${r.id}`}>
            <ExteriorWindows r={r} rooms={rooms} />
            <DoorSwingArc r={r} rooms={rooms} />
            {lines.map((lineText, idx) => (
              <text
                key={idx}
                x={r.x + r.w / 2}
                y={startY + idx * lineStep}
                textAnchor="middle"
                fontSize={fs}
                fontWeight="800"
                fill={INK}
                stroke={fill}
                strokeWidth={fs * 0.42}
                paintOrder="stroke"
                strokeLinejoin="round"
                fontFamily="Manrope"
                letterSpacing="0.02em"
                pointerEvents="none"
              >
                {lineText}
              </text>
            ))}
            {showDims && (
              <text
                x={r.x + r.w / 2}
                y={startY + (lines.length - 1) * lineStep + fs * 1.05}
                textAnchor="middle"
                fontSize={dimFs}
                fontWeight="600"
                fill={INK_MUTED}
                stroke={fill}
                strokeWidth={dimFs * 0.42}
                paintOrder="stroke"
                strokeLinejoin="round"
                fontFamily="Roboto Mono"
                pointerEvents="none"
              >
                {dimText}
              </text>
            )}
            {editable && sel && (
              <rect
                x={r.x + r.w - 0.36}
                y={r.y + r.h - 0.36}
                width={0.54}
                height={0.54}
                fill="var(--primary)"
                stroke="#ffffff"
                strokeWidth={0.05}
                className="cursor-nwse-resize"
                onPointerDown={(e) => down(e, r, "resize")}
              />
            )}
          </g>
        );
      })}
      {showMep && <MepOverlay rooms={rooms} />}
      {unitGroups.length > 1 &&
        unitGroups.map((ug) => (
          <g key={`unit-tag-${ug.unit}`} pointerEvents="none" transform={`translate(${ug.x + 0.14}, ${ug.y + 0.14})`}>
            <rect x={0} y={0} width={1.08} height={0.34} rx={0.06} fill={INK} opacity={0.82} />
            <text x={0.54} y={0.23} textAnchor="middle" fontSize={0.2} fontWeight="800" fill="#faf4e2" fontFamily="Roboto Mono">
              UNIT {ug.unit}
            </text>
          </g>
        ))}
    </svg>
  );
}
