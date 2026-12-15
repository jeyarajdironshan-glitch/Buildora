import { useT } from "@/lib/i18n";
import { fmt, mToFt } from "@/lib/buildora/units";
import { resolveDesignStyle } from "@/lib/buildora/design-styles";
import { UDA_STOREY_HEIGHT_M } from "@/lib/buildora/uda-regulations";
import { effectiveParkingFloors, type Finishes, type LengthUnit, type Plan, type Requirements } from "@/lib/buildora/types";

const INK = "#2c2f2d";
const INK_MUTED = "#595c57";
const PAPER = "#faf4e2";

function ElevationSheet({
  kind,
  plan,
  req,
  finishes,
  unit,
}: {
  kind: "front" | "side";
  plan: Plan;
  req: Requirements;
  finishes: Finishes;
  unit: LengthUnit;
}) {
  const { t } = useT();
  const floors = Math.max(1, plan.floors || req.floors || 1);
  const storeyH = UDA_STOREY_HEIGHT_M;
  const bodyW = Math.max(6, kind === "front" ? plan.footprint.w || 10 : plan.footprint.h || 14);
  const totalH = floors * storeyH;
  const isApartment = req.category === "apartment";
  const parkingFloors = isApartment ? effectiveParkingFloors(floors, plan.parkingFloors ?? req.parkingFloors) : 0;
  const resFloors = Math.max(1, floors - parkingFloors);
  const styleSpec = resolveDesignStyle(finishes.designStyle, isApartment ? "apartment" : "house");
  const isCurvedApt = isApartment && styleSpec.id === "apt_curved_terrace";
  const isJaaliApt = isApartment && styleSpec.id === "apt_cantilever_jaali";
  const isForestCubicApt = isApartment && styleSpec.id === "apt_forest_cubic";
  const isSteppedPergolaApt = isApartment && styleSpec.id === "apt_stepped_pergola";
  const fac = req.apartmentFacilities;
  const hasRoofFeature = isApartment && (fac?.rooftopGarden || fac?.swimmingPool || fac?.gym);
  const roofExtraH =
    finishes.roofType === "pitched"
      ? Math.min(3.0, bodyW * 0.22)
      : isCurvedApt || isForestCubicApt || isSteppedPergolaApt || hasRoofFeature
        ? 2.45
        : 1.3;
  const padL = 3.2;
  const padR = 2.6;
  const padT = 1.6;
  const padB = 1.5;
  const vbW = bodyW + padL + padR;
  const vbH = totalH + roofExtraH + padT + padB;
  const wallFill = finishes.wall || "#ece9e2";
  const roofFill = finishes.roof || "#3c4046";
  const frameTone =
    finishes.doorWindowDesign === "timber_louvre"
      ? "#6c492c"
      : finishes.doorWindowDesign === "upvc_double_glazed"
        ? "#d9e1e6"
        : "#2e353b";
  const groundY = padT + roofExtraH + totalH;
  const x0 = padL;
  const d = (m: number) => (unit === "ft" ? `${fmt(mToFt(m), 1)}'` : `${fmt(m, 1)}${t("unit_m")}`);
  const bays = Math.max(2, Math.min(6, Math.round(bodyW / 2.8)));

  return (
    <div className="grid gap-2 rounded-xl border bg-card p-3 shadow-soft" data-elev-style={styleSpec.id}>
      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span>{kind === "front" ? t("elev_front") : t("elev_side")}</span>
        <span className="font-mono text-muted-foreground">
          {d(bodyW)} × {d(totalH)} ({floors}F)
        </span>
      </div>
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="block w-full rounded-lg border"
        style={{ backgroundColor: PAPER, maxHeight: floors > 10 ? "68vh" : "52vh" }}
      >
        <rect x={0} y={0} width={vbW} height={vbH} fill={PAPER} />
        {/* Ground datum & sky hatching */}
        <line x1={0.8} y1={groundY} x2={vbW - 0.8} y2={groundY} stroke={INK} strokeWidth={0.08} />
        {Array.from({ length: Math.floor((vbW - 1.6) / 0.5) }, (_, i) => (
          <line
            key={i}
            x1={0.8 + i * 0.5}
            y1={groundY}
            x2={0.6 + i * 0.5}
            y2={groundY + 0.35}
            stroke={INK_MUTED}
            strokeWidth={0.025}
          />
        ))}

        {/* Building facade body */}
        <rect x={x0} y={groundY - totalH} width={bodyW} height={totalH} fill={wallFill} stroke={INK} strokeWidth={0.08} />

        {/* Vertical architectural fins for Apartment Design A */}
        {isCurvedApt && kind === "front" && (
          <g>
            {/* Left glass staircase curtain tower */}
            <rect
              x={x0 + 0.25}
              y={groundY - totalH}
              width={bodyW * 0.14}
              height={totalH}
              fill="#b8d5e2"
              stroke="#2d3238"
              strokeWidth={0.05}
            />
            <line
              x1={x0 + 0.25 + bodyW * 0.07}
              y1={groundY - totalH}
              x2={x0 + 0.25 + bodyW * 0.07}
              y2={groundY}
              stroke="#2d3238"
              strokeWidth={0.035}
            />
            {/* Full-height dark charcoal fin piers */}
            <rect
              x={x0 + 0.35 + bodyW * 0.14}
              y={groundY - totalH - 1.4}
              width={0.34}
              height={totalH + 1.4}
              fill="#33373e"
              stroke={INK}
              strokeWidth={0.04}
            />
            <rect
              x={x0 + bodyW - 0.52}
              y={groundY - totalH - 2.1}
              width={0.38}
              height={totalH + 2.1}
              fill="#33373e"
              stroke={INK}
              strokeWidth={0.04}
            />
          </g>
        )}

        {/* Full-height central diamond bronze/timber jaali spine & right fluted louvers for Apartment Design B */}
        {isJaaliApt && kind === "front" && (
          <g>
            <rect
              x={x0 + bodyW * 0.36}
              y={groundY - totalH}
              width={bodyW * 0.13}
              height={Math.max(storeyH, totalH - parkingFloors * storeyH)}
              fill="#824523"
              fillOpacity={0.85}
              stroke={INK}
              strokeWidth={0.04}
            />
            {Array.from({ length: Math.max(4, resFloors * 3) }, (__, di) => {
              const spanH = Math.max(storeyH, totalH - parkingFloors * storeyH);
              const jy = groundY - totalH + di * (spanH / Math.max(4, resFloors * 3));
              const jx = x0 + bodyW * 0.425;
              return (
                <polygon
                  key={di}
                  points={`${jx},${jy + 0.1} ${jx + bodyW * 0.05},${jy + 0.45} ${jx},${jy + 0.8} ${jx - bodyW * 0.05},${jy + 0.45}`}
                  fill="none"
                  stroke="#f4d6a8"
                  strokeWidth={0.03}
                />
              );
            })}
          </g>
        )}

        {/* Storey floor slabs, datum ticks & architectural fenestration */}
        {Array.from({ length: floors }, (_, f) => {
          const yBot = groundY - f * storeyH;
          const yTop = yBot - storeyH;
          const isGroundParking = isApartment && f === 0;
          const isUpperParkingDeck = isApartment && f > 0 && f < parkingFloors;
          const showDatum = floors <= 8 || f === 0 || f === parkingFloors || f === floors - 1 || f % 3 === 0;
          return (
            <g key={f}>
              {/* Slab band */}
              <rect
                x={x0 - (isCurvedApt ? 0.28 : 0.14)}
                y={yTop}
                width={bodyW + (isCurvedApt ? 0.56 : 0.28)}
                height={0.22}
                fill={isCurvedApt ? "#f3f1eb" : "#8a8b84"}
                stroke={INK}
                strokeWidth={0.04}
              />

              {/* Left Datum marker */}
              {showDatum && (
                <g>
                  <line x1={0.9} y1={yBot} x2={x0 - 0.18} y2={yBot} stroke={INK_MUTED} strokeWidth={0.025} strokeDasharray="0.18 0.14" />
                  <text x={x0 - 0.35} y={yBot - 0.14} textAnchor="end" fontSize={floors > 12 ? 0.55 : 0.38} fill={INK_MUTED} fontFamily="Roboto Mono">
                    {f === 0 ? "GL" : `L${f}`} +{fmt(f * storeyH, 0)}m
                  </text>
                </g>
              )}

              {isGroundParking ? (
                isCurvedApt && kind === "front" ? (
                  /* Apartment A: Open Stilt Columns + Front Compound Iron Gate */
                  <g>
                    <rect x={x0 + 0.3 + bodyW * 0.16} y={yTop + 0.24} width={bodyW * 0.8 - 0.5} height={storeyH - 0.25} fill="#464b52" fillOpacity={0.18} />
                    {[0.25, 0.45, 0.65, 0.85].map((r) => (
                      <rect key={r} x={x0 + bodyW * r} y={yTop + 0.22} width={0.28} height={storeyH - 0.22} fill="#f4f3ef" stroke={INK} strokeWidth={0.04} />
                    ))}
                    <rect x={x0 + bodyW * 0.25} y={yBot - 1.4} width={bodyW * 0.48} height={1.4} fill="none" stroke="#1d2228" strokeWidth={0.05} />
                    {[0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.66].map((gx) => (
                      <line key={gx} x1={x0 + bodyW * gx} y1={yBot - 1.4} x2={x0 + bodyW * gx} y2={yBot} stroke="#1d2228" strokeWidth={0.03} />
                    ))}
                  </g>
                ) : isJaaliApt && kind === "front" ? (
                  /* Apartment B: Recessed 3-Bay Illuminated Lobby Storefront */
                  <g>
                    <rect x={x0 + bodyW * 0.08} y={yTop + 0.22} width={bodyW * 0.84} height={storeyH - 0.22} fill="#262930" stroke={INK} strokeWidth={0.05} />
                    {[0.12, 0.39, 0.66].map((rx, bi) => (
                      <rect
                        key={bi}
                        x={x0 + bodyW * rx}
                        y={yTop + 0.42}
                        width={bodyW * 0.22}
                        height={storeyH - 0.44}
                        fill="#ffe2a8"
                        stroke="#c4c8ce"
                        strokeWidth={0.06}
                      />
                    ))}
                  </g>
                ) : isForestCubicApt && kind === "front" ? (
                  /* Apartment C Ground: Monumental Gatehouse Portal & Illuminated Guard Bay */
                  <g>
                    <rect x={x0} y={yTop + 0.2} width={bodyW} height={storeyH - 0.2} fill="#1d332c" stroke={INK} strokeWidth={0.04} />
                    <rect x={x0 + bodyW * 0.14} y={yBot - 2.25} width={bodyW * 0.22} height={2.25} fill="#eaf5fa" stroke={INK} strokeWidth={0.05} />
                    <rect x={x0 + bodyW * 0.17} y={yBot - 1.5} width={bodyW * 0.12} height={1.0} fill="#ffd99a" stroke={INK} strokeWidth={0.04} />
                    <rect x={x0 + bodyW * 0.14} y={yBot - 2.35} width={bodyW * 0.56} height={0.34} fill="#eaf5fa" stroke={INK} strokeWidth={0.05} />
                    <rect x={x0 + bodyW * 0.36} y={yBot - 1.75} width={bodyW * 0.32} height={1.75} fill="#272c31" stroke={INK} strokeWidth={0.04} />
                  </g>
                ) : isSteppedPergolaApt && kind === "front" ? (
                  /* Apartment D Ground: Illuminated 6-Bay Glass Retail Podium */
                  <g>
                    <rect x={x0} y={yTop + 0.2} width={bodyW} height={storeyH - 0.2} fill="#ffe9c2" stroke={INK} strokeWidth={0.05} />
                    <rect x={x0} y={yTop + 0.2} width={bodyW} height={0.36} fill="#23201f" stroke={INK} strokeWidth={0.04} />
                    {Array.from({ length: 6 }, (__, mi) => (
                      <line
                        key={mi}
                        x1={x0 + (mi + 1) * (bodyW / 7)}
                        y1={yTop + 0.56}
                        x2={x0 + (mi + 1) * (bodyW / 7)}
                        y2={yBot}
                        stroke="#332a26"
                        strokeWidth={0.05}
                      />
                    ))}
                  </g>
                ) : (
                  /* Default Apartment Ground Parking + Entry Lobby */
                  <g>
                    <rect x={x0 + 0.15} y={yTop + 0.28} width={bodyW - 0.3} height={storeyH - 0.3} fill="#c8c6bd" stroke={INK} strokeWidth={0.04} />
                    {Array.from({ length: bays }, (__, bi) => {
                      const bx = x0 + 0.3 + bi * ((bodyW - 0.6) / bays);
                      const bw = (bodyW - 0.6) / bays - 0.28;
                      const isLobbyBay = bi === Math.floor(bays / 2);
                      return isLobbyBay ? (
                        <g key={bi}>
                          <rect x={bx} y={yTop + 0.55} width={bw} height={storeyH - 0.58} fill="#b7d5e0" stroke={frameTone} strokeWidth={0.06} />
                          <line x1={bx + bw / 2} y1={yTop + 0.55} x2={bx + bw / 2} y2={yBot} stroke={frameTone} strokeWidth={0.04} />
                        </g>
                      ) : (
                        <g key={bi}>
                          <rect x={bx} y={yTop + 0.6} width={bw} height={storeyH - 0.62} fill="#6a6d68" opacity={0.35} stroke={INK} strokeWidth={0.03} />
                          {[0.25, 0.5, 0.75].map((r) => (
                            <line key={r} x1={bx + 0.1} y1={yTop + 0.6 + (storeyH - 0.65) * r} x2={bx + bw - 0.1} y2={yTop + 0.6 + (storeyH - 0.65) * r} stroke={INK_MUTED} strokeWidth={0.025} />
                          ))}
                        </g>
                      );
                    })}
                  </g>
                )
              ) : isUpperParkingDeck ? (
                /* Additional Covered Parking Podium Decks (L1..parkingFloors-1) */
                <g>
                  <rect x={x0 + 0.12} y={yTop + 0.24} width={bodyW - 0.24} height={storeyH - 0.26} fill={isForestCubicApt ? "#1d332c" : "#3a3e45"} fillOpacity={isCurvedApt ? 0.24 : 0.85} stroke={INK} strokeWidth={0.04} />
                  {Array.from({ length: bays }, (__, bi) => {
                    const bx = x0 + 0.28 + bi * ((bodyW - 0.56) / bays);
                    const bw = (bodyW - 0.56) / bays - 0.24;
                    return (
                      <g key={bi}>
                        <rect x={bx} y={yTop + 0.48} width={bw} height={storeyH - 0.92} fill="#1f242b" fillOpacity={0.48} stroke={INK} strokeWidth={0.03} />
                        {[0.25, 0.5, 0.75].map((ratio) => (
                          <line key={ratio} x1={bx + 0.08} y1={yTop + 0.48 + (storeyH - 0.92) * ratio} x2={bx + bw - 0.08} y2={yTop + 0.48 + (storeyH - 0.92) * ratio} stroke="#b8c0c8" strokeWidth={0.035} />
                        ))}
                        <rect x={bx - 0.06} y={yBot - 0.42} width={bw + 0.12} height={0.4} fill={isCurvedApt ? "#f4f3ef" : "#7b8085"} stroke={INK} strokeWidth={0.03} />
                      </g>
                    );
                  })}
                </g>
              ) : isCurvedApt && kind === "front" ? (
                /* Apartment A Upper Storeys: Warm Cedar Glazed Terraces + Clear Glass Balustrades */
                <g>
                  <rect x={x0 + 0.4 + bodyW * 0.18} y={yTop + 0.32} width={bodyW * 0.56} height={storeyH - 0.36} fill="#b87a42" fillOpacity={0.45} />
                  <rect x={x0 + 0.5 + bodyW * 0.18} y={yTop + 0.42} width={bodyW * 0.5} height={storeyH - 0.55} fill="#bdd8e4" stroke={frameTone} strokeWidth={0.05} />
                  {/* Continuous frameless glass balcony railing */}
                  <rect x={x0 + 0.35 + bodyW * 0.18} y={yBot - 1.02} width={bodyW * 0.72} height={0.96} fill="#dcecf2" fillOpacity={0.62} stroke={INK} strokeWidth={0.04} />
                  {/* Linear soffit warm LED highlight */}
                  <line x1={x0 + 0.35 + bodyW * 0.18} y1={yTop + 0.25} x2={x0 + bodyW * 0.88} y2={yTop + 0.25} stroke="#f3c567" strokeWidth={0.06} />
                </g>
              ) : isJaaliApt && kind === "front" ? (
                /* Apartment B Upper Storeys: Alternating Teak Portal Frame + Fluted Right Louvers */
                <g>
                  {(() => {
                    const isPortal = f === parkingFloors || f === floors - 1 || (f - parkingFloors) % 3 === 0;
                    return (
                      <g>
                        {/* Left wing teak / light stucco + twin window */}
                        <rect x={x0 + 0.1} y={yTop + 0.24} width={bodyW * 0.34} height={storeyH - 0.28} fill={isPortal ? "#9c562c" : "#dad7cf"} stroke={INK} strokeWidth={0.04} />
                        <rect x={x0 + bodyW * 0.12} y={yTop + 0.62} width={bodyW * 0.16} height={storeyH * 0.54} fill="#ffd9a0" stroke={INK} strokeWidth={0.045} />
                        {/* Mid window beside central jaali */}
                        <rect x={x0 + bodyW * 0.5} y={yTop + 0.24} width={bodyW * 0.14} height={storeyH - 0.28} fill={isPortal ? "#9c562c" : "#dad7cf"} />
                        <rect x={x0 + bodyW * 0.53} y={yTop + 0.65} width={bodyW * 0.08} height={storeyH * 0.5} fill="#ffd9a0" stroke={INK} strokeWidth={0.04} />
                        {/* Right vertical dark fluted louver bay */}
                        <rect x={x0 + bodyW * 0.64} y={yTop + 0.24} width={bodyW * 0.32} height={storeyH - 0.28} fill="#3a3e45" stroke={INK} strokeWidth={0.04} />
                        {Array.from({ length: 6 }, (__, li) => (
                          <line
                            key={li}
                            x1={x0 + bodyW * 0.67 + li * (bodyW * 0.048)}
                            y1={yTop + 0.28}
                            x2={x0 + bodyW * 0.67 + li * (bodyW * 0.048)}
                            y2={yBot - 0.04}
                            stroke="#1c1f24"
                            strokeWidth={0.03}
                          />
                        ))}
                        {isPortal ? (
                          <rect x={x0 + 0.04} y={yTop + 0.2} width={bodyW * 0.6} height={storeyH - 0.22} fill="none" stroke="#262930" strokeWidth={0.14} />
                        ) : (
                          /* Planter green balcony ledge */
                          <rect x={x0 + bodyW * 0.49} y={yBot - 0.55} width={bodyW * 0.48} height={0.34} fill="#466e39" stroke={INK} strokeWidth={0.03} />
                        )}
                      </g>
                    );
                  })()}
                </g>
              ) : isForestCubicApt && kind === "front" ? (
                /* Apartment C Upper Storeys: Staggered Ice-White Cubic Balconies + Gold Jaali Strips */
                <g>
                  <rect x={x0} y={yTop + 0.22} width={bodyW * 0.16} height={storeyH - 0.22} fill="#465e57" stroke={INK} strokeWidth={0.04} />
                  <rect x={x0 + bodyW * 0.16} y={yTop + 0.22} width={bodyW * 0.68} height={storeyH - 0.22} fill="#1d332c" />
                  <rect x={x0 + bodyW * ((f - parkingFloors) % 2 === 0 ? 0.18 : 0.22)} y={yTop + 0.28} width={bodyW * 0.24} height={storeyH - 0.34} fill="#ffe0ad" stroke="#eaf5fa" strokeWidth={0.14} />
                  <rect x={x0 + bodyW * 0.48} y={yTop + 0.22} width={bodyW * 0.05} height={storeyH - 0.22} fill="#d9b46c" />
                  <rect x={x0 + bodyW * ((f - parkingFloors) % 2 === 0 ? 0.58 : 0.54)} y={yTop + 0.28} width={bodyW * 0.24} height={storeyH - 0.34} fill="#ffe0ad" stroke="#eaf5fa" strokeWidth={0.14} />
                  <rect x={x0 + bodyW * 0.84} y={yTop + 0.22} width={bodyW * 0.16} height={storeyH - 0.22} fill="#1d332c" stroke={INK} strokeWidth={0.04} />
                </g>
              ) : isSteppedPergolaApt && kind === "front" ? (
                /* Apartment D Upper Storeys: 3 Crisp White Portal Bays + Walnut Spandrels + Planters */
                <g>
                  {[0.02, 0.36, 0.7].map((rx, bi) => (
                    <g key={bi}>
                      <rect x={x0 + bodyW * rx} y={yTop + 0.24} width={bodyW * 0.28} height={storeyH - 0.28} fill="#6d5547" stroke="#f7f7f5" strokeWidth={0.12} />
                      <rect x={x0 + bodyW * (rx + 0.04)} y={yTop + 0.56} width={bodyW * 0.2} height={storeyH * 0.48} fill="#ffd99a" stroke="#332a26" strokeWidth={0.04} />
                      <rect x={x0 + bodyW * (rx + 0.02)} y={yBot - 0.42} width={bodyW * 0.24} height={0.22} fill="#4d7738" />
                    </g>
                  ))}
                </g>
              ) : (
                /* House Plan & Side Elevations: Standard window bays & cantilevered glass balconies */
                <g>
                  {Array.from({ length: bays }, (__, bi) => {
                    const colW = (bodyW - 0.6) / bays;
                    const bx = x0 + 0.3 + bi * colW + 0.18;
                    const bw = Math.max(0.7, colW - 0.36);
                    const isBalconyBay = (kind === "front" && (bi === 0 || bi === bays - 1)) || (kind === "side" && bi === 0);
                    return (
                      <g key={bi}>
                        <rect x={bx} y={yTop + 0.65} width={bw} height={isBalconyBay ? storeyH - 0.72 : storeyH * 0.52} fill="#bdd8e4" stroke={frameTone} strokeWidth={0.055} />
                        <line x1={bx + bw / 2} y1={yTop + 0.65} x2={bx + bw / 2} y2={yTop + (isBalconyBay ? storeyH - 0.08 : 0.65 + storeyH * 0.52)} stroke={frameTone} strokeWidth={0.035} />
                        {isBalconyBay && (
                          <g>
                            <rect x={bx - 0.14} y={yBot - 1.05} width={bw + 0.28} height={1.0} fill="#dcecf2" fillOpacity={0.62} stroke={frameTone} strokeWidth={0.045} />
                            <line x1={bx - 0.14} y1={yBot - 1.05} x2={bx + bw + 0.14} y2={yBot - 1.05} stroke={INK} strokeWidth={0.06} />
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}
            </g>
          );
        })}

        {/* Roofline / Rooftop Amenities / Lift Overrun */}
        {finishes.roofType === "pitched" ? (
          <polygon
            points={`${x0 - 0.35},${groundY - totalH} ${x0 + bodyW / 2},${groundY - totalH - roofExtraH} ${x0 + bodyW + 0.35},${groundY - totalH}`}
            fill={roofFill}
            stroke={INK}
            strokeWidth={0.07}
          />
        ) : isCurvedApt ? (
          /* Apartment A: Cantilevered Dark Charcoal Fascia + Slatted Rooftop Pergola */
          <g>
            <rect x={x0 - 0.28} y={groundY - totalH - 0.9} width={bodyW + 0.56} height={0.9} fill="#dcecf2" fillOpacity={0.58} stroke={INK} strokeWidth={0.05} />
            <rect x={x0 - 0.38} y={groundY - totalH - 2.15} width={bodyW + 0.76} height={0.28} fill="#33373e" stroke={INK} strokeWidth={0.05} />
            {Array.from({ length: 7 }, (_, pi) => (
              <rect
                key={pi}
                x={x0 + bodyW * 0.22 + pi * (bodyW * 0.065)}
                y={groundY - totalH - 1.88}
                width={0.14}
                height={0.12}
                fill="#ecebe6"
                stroke={INK}
                strokeWidth={0.025}
              />
            ))}
          </g>
        ) : isForestCubicApt ? (
          /* Apartment C: Stepped Emerald Penthouse Cores + Ice-White Portal Crown */
          <g>
            <rect x={x0 + bodyW * 0.16} y={groundY - totalH - 1.45} width={bodyW * 0.24} height={1.45} fill="#1d332c" stroke={INK} strokeWidth={0.05} />
            <rect x={x0 + bodyW * 0.42} y={groundY - totalH - 1.85} width={bodyW * 0.16} height={1.85} fill="none" stroke="#eaf5fa" strokeWidth={0.14} />
            <rect x={x0 + bodyW * 0.62} y={groundY - totalH - 1.25} width={bodyW * 0.24} height={1.25} fill="#1d332c" stroke={INK} strokeWidth={0.05} />
          </g>
        ) : isSteppedPergolaApt ? (
          /* Apartment D: Tallest Right Penthouse Portal + Diagonal Sloped Pergola Crown */
          <g>
            <rect x={x0} y={groundY - totalH - 0.35} width={bodyW} height={0.35} fill="#2f3238" stroke={INK} strokeWidth={0.04} />
            <polygon
              points={`${x0 + bodyW * 0.68},${groundY - totalH} ${x0 + bodyW * 0.68},${groundY - totalH - 1.2} ${x0 + bodyW},${groundY - totalH - 2.1} ${x0 + bodyW},${groundY - totalH}`}
              fill="#f7f7f5"
              fillOpacity={0.65}
              stroke={INK}
              strokeWidth={0.06}
            />
          </g>
        ) : (
          <g>
            {/* Parapet wall */}
            <rect x={x0} y={groundY - totalH - 0.95} width={bodyW} height={0.95} fill={wallFill} stroke={INK} strokeWidth={0.06} />
            <rect x={x0 - 0.12} y={groundY - totalH - 1.05} width={bodyW + 0.24} height={0.14} fill={roofFill} stroke={INK} strokeWidth={0.04} />
            {/* Stair/Elevator Overrun Headroom Tower */}
            <rect x={x0 + bodyW * 0.36} y={groundY - totalH - 2.35} width={bodyW * 0.26} height={1.4} fill={wallFill} stroke={INK} strokeWidth={0.06} />
            <rect x={x0 + bodyW * 0.34} y={groundY - totalH - 2.45} width={bodyW * 0.3} height={0.14} fill={roofFill} stroke={INK} strokeWidth={0.04} />
            {/* Optional Rooftop Garden planters */}
            {isApartment && fac?.rooftopGarden && (
              <g fill="#5b8c5a" stroke={INK} strokeWidth={0.03}>
                <rect x={x0 + 0.35} y={groundY - totalH - 1.4} width={bodyW * 0.22} height={0.35} rx={0.12} />
                <circle cx={x0 + 0.8} cy={groundY - totalH - 1.55} r={0.28} />
                <circle cx={x0 + 1.4} cy={groundY - totalH - 1.5} r={0.24} />
              </g>
            )}
            {/* Optional Rooftop Gym / Pool glass pavilion */}
            {isApartment && (fac?.gym || fac?.swimmingPool) && (
              <rect
                x={x0 + bodyW * 0.68}
                y={groundY - totalH - 2.0}
                width={bodyW * 0.24}
                height={1.0}
                fill="#b8d9e6"
                stroke={frameTone}
                strokeWidth={0.05}
              />
            )}
          </g>
        )}

        {/* Right Overall Height Dimension Line */}
        <g stroke={INK} strokeWidth={0.04}>
          <line x1={x0 + bodyW + 0.55} y1={groundY} x2={x0 + bodyW + 1.25} y2={groundY} />
          <line x1={x0 + bodyW + 0.55} y1={groundY - totalH} x2={x0 + bodyW + 1.25} y2={groundY - totalH} />
          <line x1={x0 + bodyW + 0.95} y1={groundY + 0.15} x2={x0 + bodyW + 0.95} y2={groundY - totalH - 0.15} />
          <text
            x={x0 + bodyW + 1.35}
            y={groundY - totalH / 2}
            textAnchor="middle"
            fontSize={0.42}
            fill={INK}
            stroke="none"
            fontFamily="Roboto Mono"
            transform={`rotate(90 ${x0 + bodyW + 1.35} ${groundY - totalH / 2})`}
          >
            H = {d(totalH)}
          </text>
        </g>
      </svg>
    </div>
  );
}

export function BuildingElevations({
  plan,
  req,
  finishes,
  unit = "m",
}: {
  plan: Plan;
  req: Requirements;
  finishes: Finishes;
  unit?: LengthUnit;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="building-elevations">
      <ElevationSheet kind="front" plan={plan} req={req} finishes={finishes} unit={unit} />
      <ElevationSheet kind="side" plan={plan} req={req} finishes={finishes} unit={unit} />
    </div>
  );
}
