import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, Shape } from "three";
import { resolveDesignStyle } from "@/lib/buildora/design-styles";
import { effectiveParkingFloors, type Finishes, type Land, type Plan } from "@/lib/buildora/types";
import { createBrickTexture, createStoneTexture } from "./architectural-textures";

const H = 3;

export function CutawayBalconyRailings({
  plan,
  floor,
  palette,
}: {
  plan: Plan;
  floor: number;
  palette: Record<string, string>;
}) {
  const minResFloor = plan.parkingFloors ?? 1;
  if (floor < minResFloor) return null;
  const fp = plan.footprint;
  const front = fp.y;
  const balconyW = Math.min(fp.w * 0.58, Math.max(2.6, fp.w - 0.8));
  const balconyX = fp.x + fp.w - balconyW / 2 - 0.25;
  const frameColor = palette["frame"] || "#fcfcfa";
  const metalColor = palette["metal"] || "#262b31";
  const glassColor = palette["window"] || "#b4dbe3";

  return (
    <group>
      <mesh position={[balconyX, 0.08, front - 0.68]} castShadow receiveShadow>
        <boxGeometry args={[balconyW, 0.16, 1.38]} />
        <meshStandardMaterial color={frameColor} roughness={0.62} />
      </mesh>
      <mesh position={[balconyX, 0.66, front - 1.34]}>
        <boxGeometry args={[balconyW - 0.14, 0.98, 0.04]} />
        <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.14} clearcoat={1} />
      </mesh>
      <mesh position={[balconyX - balconyW / 2 + 0.04, 0.66, front - 0.68]}>
        <boxGeometry args={[0.04, 0.98, 1.3]} />
        <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.14} clearcoat={1} />
      </mesh>
      <mesh position={[balconyX + balconyW / 2 - 0.04, 0.66, front - 0.68]}>
        <boxGeometry args={[0.04, 0.98, 1.3]} />
        <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.14} clearcoat={1} />
      </mesh>
      <mesh position={[balconyX, 1.16, front - 1.34]} castShadow>
        <boxGeometry args={[balconyW, 0.05, 0.07]} />
        <meshStandardMaterial color={metalColor} roughness={0.3} metalness={0.85} />
      </mesh>
      <mesh position={[balconyX - balconyW / 2 + 0.04, 1.16, front - 0.68]} castShadow>
        <boxGeometry args={[0.06, 0.05, 1.34]} />
        <meshStandardMaterial color={metalColor} roughness={0.3} metalness={0.85} />
      </mesh>
      <mesh position={[balconyX + balconyW / 2 - 0.04, 1.16, front - 0.68]} castShadow>
        <boxGeometry args={[0.06, 0.05, 1.34]} />
        <meshStandardMaterial color={metalColor} roughness={0.3} metalness={0.85} />
      </mesh>
    </group>
  );
}

function Box({
  p,
  s,
  c,
  r = 0.8,
  m = 0,
}: {
  p: [number, number, number];
  s: [number, number, number];
  c?: string;
  r?: number;
  m?: number;
}) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={r} metalness={m} />
    </mesh>
  );
}

/**
 * Geometric white jaali / breeze-block screen used in Urban Brick Terrace parapets & boundary walls.
 */
function JaaliLattice({
  position,
  width,
  height,
  color = "#f7f5f0",
  backlit = false,
  lampGlow = 1.2,
}: {
  position: [number, number, number];
  width: number;
  height: number;
  color?: string;
  backlit?: boolean;
  lampGlow?: number;
}) {
  const cols = Math.max(3, Math.round(width / 0.24));
  const rows = Math.max(4, Math.round(height / 0.28));
  return (
    <group position={position}>
      {backlit && (
        <mesh position={[0, 0, 0.06]}>
          <boxGeometry args={[width - 0.08, height - 0.08, 0.03]} />
          <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow * 0.65} roughness={0.3} />
        </mesh>
      )}
      <Box p={[0, height / 2 - 0.03, 0]} s={[width, 0.06, 0.09]} c={color} r={0.55} />
      <Box p={[0, -height / 2 + 0.03, 0]} s={[width, 0.06, 0.09]} c={color} r={0.55} />
      <Box p={[-width / 2 + 0.03, 0, 0]} s={[0.06, height, 0.09]} c={color} r={0.55} />
      <Box p={[width / 2 - 0.03, 0, 0]} s={[0.06, height, 0.09]} c={color} r={0.55} />
      {Array.from({ length: cols + 1 }, (_, i) => {
        const dx = -width / 2 + (i * width) / cols;
        return (
          <mesh key={`d1-${i}`} position={[dx, 0, 0]} rotation-z={Math.PI / 5}>
            <boxGeometry args={[0.032, Math.min(height, 0.45), 0.06]} />
            <meshStandardMaterial color={color} roughness={0.55} />
          </mesh>
        );
      })}
      {Array.from({ length: rows - 1 }, (_, i) => {
        const dy = -height / 2 + ((i + 1) * height) / rows;
        return <Box key={`h-${i}`} p={[0, dy, 0]} s={[width - 0.06, 0.03, 0.06]} c={color} r={0.55} />;
      })}
    </group>
  );
}

/**
 * Distinct 3D exterior residential architecture switched by `finishes.designStyle`.
 */
export function ModernFacade({
  plan,
  land,
  finishes,
  palette,
  twilight = true,
  category,
}: {
  plan: Plan;
  land: Land;
  finishes: Finishes;
  palette: Record<string, string>;
  twilight?: boolean;
  category?: "house" | "apartment";
}) {
  const styleSpec = resolveDesignStyle(finishes.designStyle, category);
  const styleId = styleSpec.id;
  const isAptStyle =
    styleId === "apt_forest_cubic" ||
    styleId === "apt_stepped_pergola" ||
    styleId === "apt_curved_terrace" ||
    styleId === "apt_cantilever_jaali";

  const fp = plan.footprint;
  const front = fp.y;
  const cx = fp.x + fp.w / 2;
  const top = plan.floors * H;
  const parkingFloors = isAptStyle ? effectiveParkingFloors(plan.floors, plan.parkingFloors) : 1;
  const residentialCount = Math.max(1, plan.floors - parkingFloors);

  const capColor = palette["stone"] || "#3d4246";
  const metalColor = palette["metal"] || "#262b31";
  const woodColor = palette["wood"] || "#b99a77";
  const frameColor = palette["frame"] || "#fcfcfa";
  const pavingColor = palette["paving"] || "#b9b4aa";
  const hedgeColor = palette["hedge"] || "#4f7a3a";
  const glassColor = palette["window"] || "#b4dbe3";
  const lampGlow = twilight ? 1.8 : 0.35;

  const brickTex = useMemo(() => createBrickTexture(styleSpec.palette.accentColor), [styleSpec.palette.accentColor]);
  const stoneTex = useMemo(
    () => createStoneTexture(styleId === "charcoal_gable_stone" ? styleSpec.palette.accentColor : styleSpec.palette.secondaryColor),
    [styleId, styleSpec.palette.accentColor, styleSpec.palette.secondaryColor],
  );
  useEffect(() => () => brickTex.dispose(), [brickTex]);
  useEffect(() => () => stoneTex.dispose(), [stoneTex]);

  // Slanted mono-pitch carport roof geometry for `tropical_sloped_carport`
  const monoCarportGeo = useMemo(() => {
    const cw = Math.min(fp.w * 0.62, Math.max(3.2, fp.w * 0.56));
    const shape = new Shape();
    shape.moveTo(0, 0);
    shape.lineTo(cw, 0.85);
    shape.lineTo(cw, 0.97);
    shape.lineTo(0, 0.12);
    shape.closePath();
    const geom = new ExtrudeGeometry(shape, { depth: 2.55, bevelEnabled: false });
    geom.computeVertexNormals();
    return geom;
  }, [fp.w]);

  // Carport side gable roof geometry for `classic_pavilion_carport`
  const pavilionRoofGeo = useMemo(() => {
    const pw = Math.min(3.5, Math.max(2.7, land.width * 0.27));
    const shape = new Shape();
    shape.moveTo(-pw / 2 - 0.2, 0);
    shape.lineTo(0, 0.92);
    shape.lineTo(pw / 2 + 0.2, 0);
    shape.closePath();
    const geom = new ExtrudeGeometry(shape, { depth: 3.3, bevelEnabled: false });
    geom.computeVertexNormals();
    return geom;
  }, [land.width]);

  useEffect(() => () => monoCarportGeo.dispose(), [monoCarportGeo]);
  useEffect(() => () => pavilionRoofGeo.dispose(), [pavilionRoofGeo]);

  // Compound wall dimensions around the parcel
  const wallH = styleId === "charcoal_gable_stone" ? 1.72 : 1.48;
  const wallT = 0.22;
  const pedGateW = Math.min(1.2, Math.max(0.85, land.width * 0.1));
  const driveGateW = Math.min(3.8, Math.max(2.7, land.width * 0.28));
  const rightMargin = 0.55;
  const driveGateX =
    styleId === "urban_brick_terrace" || styleId === "classic_pavilion_carport"
      ? 0.55 + driveGateW / 2
      : land.width - rightMargin - driveGateW / 2;
  const pedGap = 0.65;
  const pedGateX =
    styleId === "urban_brick_terrace" || styleId === "classic_pavilion_carport"
      ? driveGateX + driveGateW / 2 + pedGap + pedGateW / 2
      : driveGateX - driveGateW / 2 - pedGap - pedGateW / 2;
  const porticoX = fp.x + fp.w * 0.52;

  const upperStartFloor = Math.max(1, plan.floors - 1);
  const upperBaseY = plan.floors > 1 ? upperStartFloor * H : 0;

  return (
    <group>
      {/* =====================================================================
          DESIGN 1: Urban Brick Terrace (image_c06a8b54.png)
          Exposed red brick piers, cantilevered white L-frame upper portal,
          dark walnut horizontal slat wing, white jaali boundary inset & planter.
         ===================================================================== */}
      {styleId === "urban_brick_terrace" && (
        <group>
          {/* Exposed textured brick vertical masonry piers on left & right */}
          {[fp.x + 0.36, fp.x + fp.w - 0.36].map((bx, i) => (
            <mesh key={i} position={[bx, top / 2 + 0.1, front - 0.1]} castShadow receiveShadow>
              <boxGeometry args={[0.72, top + 0.2, 0.36]} />
              <meshStandardMaterial map={brickTex} color="#ffffff" roughness={0.86} />
            </mesh>
          ))}

          {/* Recessed entry soffit & warm recessed downlights */}
          <Box p={[cx, 2.74, front - 0.52]} s={[Math.min(fp.w, 4.2), 0.18, 1.15]} c={frameColor} r={0.55} />
          {[-1.1, 0, 1.1].map((lx, i) => (
            <mesh key={i} position={[cx + lx, 2.63, front - 0.6]}>
              <cylinderGeometry args={[0.08, 0.08, 0.02, 12]} />
              <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow} />
            </mesh>
          ))}

          {/* Upper floor cantilevered white portal L-box + dark horizontal wood slat bay */}
          {Array.from({ length: Math.max(1, plan.floors - 1) }, (_, idx) => {
            const f = idx + 1;
            const fy = f * H;
            const spanW = fp.w - 0.5;
            const woodW = Math.min(1.5, spanW * 0.26);
            const woodX = fp.x + 0.35 + woodW / 2;
            const portalX = fp.x + 0.35 + woodW + (spanW - woodW) / 2;
            const portalW = Math.max(2.0, spanW - woodW);

            return (
              <group key={f}>
                {/* Left protruding dark walnut horizontal slat cladding volume with sconce */}
                <Box p={[woodX, fy + 1.48, front - 0.72]} s={[woodW, 2.75, 1.32]} c={styleSpec.palette.timberColor} r={0.62} />
                {Array.from({ length: 10 }, (_, sl) => (
                  <Box
                    key={sl}
                    p={[woodX, fy + 0.26 + sl * 0.26, front - 1.39]}
                    s={[woodW + 0.02, 0.14, 0.04]}
                    c="#3d2417"
                    r={0.6}
                  />
                ))}
                {/* Glowing warm up/down sconce on wood volume */}
                <mesh position={[woodX, fy + 1.45, front - 1.41]}>
                  <boxGeometry args={[0.16, 0.22, 0.08]} />
                  <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow * 1.15} />
                </mesh>

                {/* Crisp white cantilevered C/L portal box around open balcony */}
                <Box p={[portalX, fy + 0.12, front - 0.75]} s={[portalW + 0.2, 0.24, 1.45]} c={frameColor} r={0.5} />
                <Box p={[portalX, fy + 2.84, front - 0.75]} s={[portalW + 0.2, 0.22, 1.45]} c={frameColor} r={0.5} />
                <Box p={[portalX + portalW / 2 - 0.04, fy + 1.48, front - 0.75]} s={[0.24, 2.75, 1.45]} c={frameColor} r={0.5} />
                {/* Glass balustrade inside upper balcony */}
                <mesh position={[portalX - 0.12, fy + 0.68, front - 1.36]}>
                  <boxGeometry args={[portalW - 0.45, 0.94, 0.04]} />
                  <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.14} clearcoat={1} />
                </mesh>
                <Box p={[portalX - 0.12, fy + 1.16, front - 1.36]} s={[portalW - 0.4, 0.04, 0.06]} c={metalColor} r={0.3} m={0.8} />
                {/* Recessed warm downlights in upper portal soffit */}
                {[-portalW * 0.25, portalW * 0.22].map((lx, i) => (
                  <mesh key={i} position={[portalX + lx, fy + 2.71, front - 0.85]}>
                    <cylinderGeometry args={[0.075, 0.075, 0.02, 12]} />
                    <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow} />
                  </mesh>
                ))}
              </group>
            );
          })}

          {/* Urban brick boundary wall: grey wall segments + cantilevered white planter trough + white jaali screen cutout */}
          <group>
            <Box p={[driveGateX, 0.8, 0.16]} s={[driveGateW - 0.12, 1.4, 0.07]} c={styleSpec.palette.timberColor} r={0.62} />
            {Array.from({ length: 6 }, (_, i) => (
              <Box key={i} p={[driveGateX, 0.22 + i * 0.22, 0.12]} s={[driveGateW - 0.18, 0.12, 0.04]} c={woodColor} r={0.62} />
            ))}
            <Box p={[pedGateX, 0.8, 0.16]} s={[pedGateW, 1.4, 0.07]} c={styleSpec.palette.timberColor} r={0.62} />
            {/* Right front wall with cantilevered planter trough + white jaali cutout */}
            {(() => {
              const rightWallStart = pedGateX + pedGateW / 2 + 0.35;
              const rightWallLen = Math.max(1.8, land.width - rightWallStart);
              const rCx = rightWallStart + rightWallLen / 2;
              return (
                <group>
                  <Box p={[rCx, wallH / 2, 0.16]} s={[rightWallLen, wallH, wallT]} c={styleSpec.palette.secondaryColor} r={0.82} />
                  <Box p={[rCx - rightWallLen * 0.16, wallH * 0.65, 0.0]} s={[Math.min(1.8, rightWallLen * 0.45), 0.22, 0.34]} c={frameColor} r={0.55} />
                  <Box p={[rCx - rightWallLen * 0.16, wallH * 0.86, 0.0]} s={[Math.min(1.65, rightWallLen * 0.4), 0.32, 0.28]} c={hedgeColor} r={0.95} />
                  <JaaliLattice
                    position={[rCx + rightWallLen * 0.25, wallH * 0.5, 0.14]}
                    width={Math.min(0.95, rightWallLen * 0.24)}
                    height={wallH * 0.72}
                    color={styleSpec.palette.jaaliColor}
                    backlit={twilight}
                    lampGlow={lampGlow}
                  />
                </group>
              );
            })()}
          </group>
        </group>
      )}

      {/* =====================================================================
          DESIGN 2: Tropical Sloped Carport (image_14b684b1.png)
          Warm saffron-ochre right/side wing wall, stacked warm sandstone pier,
          slanted mono-pitch carport roof with exposed underside wood rafters
          resting on 1 slender front white column + raised pale carport terrace.
         ===================================================================== */}
      {styleId === "tropical_sloped_carport" && (
        <group>
          {/* Warm saffron-ochre side facade & corner wing visible from front-right hero angle */}
          <Box p={[fp.x + fp.w + 0.02, top / 2 + 0.08, front + fp.h * 0.34]} s={[0.16, top + 0.16, fp.h * 0.68]} c={styleSpec.palette.accentColor} r={0.78} />
          <Box p={[fp.x + fp.w - fp.w * 0.16, top / 2 + 0.08, front - 0.04]} s={[fp.w * 0.32, top + 0.16, 0.14]} c={styleSpec.palette.accentColor} r={0.78} />
          <mesh position={[fp.x + fp.w + 0.11, 1.9, front + 0.85]}>
            <boxGeometry args={[0.08, 0.2, 0.12]} />
            <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow} />
          </mesh>

          {/* Center stacked split-face warm sandstone pier + recessed sconce */}
          <mesh position={[cx + fp.w * 0.04, Math.min(top, 5.4) / 2 + 0.1, front - 0.14]} castShadow receiveShadow>
            <boxGeometry args={[Math.min(1.65, fp.w * 0.24), Math.min(top, 5.4) + 0.2, 0.34]} />
            <meshStandardMaterial map={stoneTex} color="#ffffff" roughness={0.88} />
          </mesh>
          <mesh position={[cx + fp.w * 0.04, 2.45, front - 0.34]}>
            <boxGeometry args={[0.14, 0.24, 0.08]} />
            <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow * 1.1} />
          </mesh>

          {/* Mahogany front door & tall portrait foyer window next to sandstone pier */}
          <Box p={[cx - fp.w * 0.14, 1.24, front - 0.1]} s={[0.96, 2.15, 0.1]} c="#4c2312" r={0.55} />
          <Box p={[cx + fp.w * 0.04, 1.26, front - 0.32]} s={[0.88, 1.72, 0.06]} c={glassColor} r={0.12} />

          {/* Sweeping slanted mono-pitch carport roof with warm wood soffit & slender white column */}
          {(() => {
            const cw = Math.min(fp.w * 0.62, Math.max(3.2, fp.w * 0.56));
            const startX = fp.x + fp.w * 0.08;
            const eaveY = Math.min(top - 0.3, 2.72);
            return (
              <group>
                {/* Pale cream tiled carport floor apron */}
                <Box p={[startX + cw * 0.48, 0.06, front - 1.35]} s={[cw + 0.25, 0.12, 2.55]} c="#ebe2d0" r={0.78} />
                {/* Slanted mono-pitch carport roof */}
                <mesh position={[startX, eaveY, front - 2.45]} geometry={monoCarportGeo} castShadow receiveShadow>
                  <meshStandardMaterial color={finishes.roof} roughness={0.62} metalness={0.25} />
                </mesh>
                {/* Warm timber underside soffit board & exposed ceiling rafters along slanted slope */}
                {Array.from({ length: 6 }, (_, i) => {
                  const rx = startX + 0.3 + (i * (cw - 0.6)) / 5;
                  const ry = eaveY + (rx - startX) * (0.85 / cw) - 0.04;
                  return (
                    <Box
                      key={i}
                      p={[rx, ry, front - 1.18]}
                      s={[0.11, 0.16, 2.48]}
                      c={styleSpec.palette.timberColor}
                      r={0.65}
                    />
                  );
                })}
                {/* Single slender crisp white square column supporting low front corner */}
                <Box p={[startX + 0.22, eaveY / 2 + 0.04, front - 2.18]} s={[0.24, eaveY + 0.05, 0.24]} c="#fafaf8" r={0.5} />
              </group>
            );
          })()}

          {/* Open compound wall with low planters so carport & column stay hero */}
          <Box p={[land.width / 2, 0.24, land.length - 0.12]} s={[land.width, 0.48, wallT]} c={finishes.wall} r={0.85} />
          <Box p={[0.12, 0.35, land.length / 2]} s={[wallT, 0.7, land.length]} c={finishes.wall} r={0.85} />
          <Box p={[land.width - 0.12, 0.35, land.length / 2]} s={[wallT, 0.7, land.length]} c={finishes.wall} r={0.85} />
        </group>
      )}

      {/* =====================================================================
          DESIGN 3: Charcoal Gable & Stone (image_8d41fb8b.png)
          Dark charcoal ground garage block with cantilevered greenery planter,
          full-height dry-stack dark granite stone tower center core,
          and charcoal vertical metal picket compound fence.
         ===================================================================== */}
      {styleId === "charcoal_gable_stone" && (
        <group>
          {/* Full-height central dry-stack granite stone feature core rising above eaves */}
          <mesh position={[cx - fp.w * 0.04, (top + 1.2) / 2, front - 0.18]} castShadow receiveShadow>
            <boxGeometry args={[Math.min(1.65, fp.w * 0.22), top + 1.25, 0.56]} />
            <meshStandardMaterial map={stoneTex} color="#ffffff" roughness={0.92} />
          </mesh>
          {/* Warm architectural wall sconces on stone core */}
          <mesh position={[cx - fp.w * 0.04, Math.min(top, 4.2), front - 0.48]}>
            <boxGeometry args={[0.16, 0.24, 0.06]} />
            <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow} />
          </mesh>

          {/* Charcoal ground garage bay & wide cantilevered green planter shelf on upper right */}
          {(() => {
            const garW = Math.min(fp.w * 0.54, Math.max(3.1, fp.w * 0.48));
            const garX = fp.x + fp.w - garW / 2 + 0.15;
            return (
              <group>
                {/* Charcoal garage surround frame */}
                <Box p={[garX, 1.42, front - 0.65]} s={[garW, 2.84, 1.3]} c={styleSpec.palette.secondaryColor} r={0.72} />
                {/* Dark slatted recessed garage interior back panel */}
                <Box p={[garX, 1.25, front - 0.12]} s={[garW - 0.55, 2.32, 0.08]} c="#181b20" r={0.6} />
                {/* Glowing garage downlights */}
                {[-garW * 0.25, garW * 0.25].map((lx, i) => (
                  <mesh key={i} position={[garX + lx, 2.66, front - 1.1]}>
                    <cylinderGeometry args={[0.075, 0.075, 0.02, 12]} />
                    <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow} />
                  </mesh>
                ))}
                {/* Long cantilevered upper planter trough with overflowing greenery */}
                <Box p={[garX, 2.95, front - 1.28]} s={[garW + 0.2, 0.34, 0.45]} c={frameColor} r={0.55} />
                {Array.from({ length: 7 }, (_, i) => (
                  <mesh key={i} position={[garX - garW * 0.42 + (i * garW * 0.84) / 6, 3.24, front - 1.3]} castShadow>
                    <dodecahedronGeometry args={[0.24 + (i % 2) * 0.05, 1]} />
                    <meshStandardMaterial color={i % 2 === 0 ? "#2e5e2b" : hedgeColor} roughness={0.92} />
                  </mesh>
                ))}
              </group>
            );
          })()}

          {/* Left upper terrace with glowing planter trough & dark vertical steel column */}
          {plan.floors > 1 && (
            <group>
              <Box p={[fp.x + fp.w * 0.22, upperBaseY + 0.12, front - 0.72]} s={[fp.w * 0.42, 0.22, 1.4]} c={styleSpec.palette.secondaryColor} r={0.65} />
              <Box p={[fp.x + 0.28, upperBaseY + 1.45, front - 1.28]} s={[0.22, 2.68, 0.22]} c={styleSpec.palette.secondaryColor} r={0.6} />
              <Box p={[fp.x + fp.w * 0.22, upperBaseY + 0.36, front - 1.32]} s={[fp.w * 0.36, 0.32, 0.34]} c="#2d5a28" r={0.95} />
            </group>
          )}

          {/* Smooth dark grey front compound wall + tall black vertical steel picket gate */}
          <Box p={[front * 0.15 + 1.1, wallH / 2, 0.16]} s={[Math.max(1.2, fp.x), wallH, wallT]} c="#4c5057" r={0.85} />
          <Box p={[driveGateX, wallH / 2, 0.16]} s={[driveGateW, 0.08, 0.08]} c={metalColor} r={0.3} m={0.85} />
          {Array.from({ length: 14 }, (_, i) => (
            <Box
              key={i}
              p={[driveGateX - driveGateW / 2 + 0.1 + (i * (driveGateW - 0.2)) / 13, wallH / 2, 0.16]}
              s={[0.045, wallH, 0.045]}
              c="#1a1d22"
              r={0.35}
              m={0.85}
            />
          ))}
          <Box p={[land.width / 2, 0.28, -0.35]} s={[land.width - 1, 0.56, 0.52]} c="#356630" r={0.95} />
        </group>
      )}

      {/* =====================================================================
          DESIGN 4: Classic Pavilion Carport (image_90d08c7e.png)
          Sunlit white stucco + projecting twin-column crimson pavilion carport,
          sweeping front crimson verandah roof, centered mahogany French double
          doors framed by brick strips, and large timber-mullioned windows.
         ===================================================================== */}
      {styleId === "classic_pavilion_carport" && (
        <group>
          {/* Wide lower front crimson verandah roof */}
          <mesh position={[cx + 0.35, 2.86, front - 0.85]} rotation-x={0.22} castShadow receiveShadow>
            <boxGeometry args={[fp.w + 0.4, 0.14, 1.85]} />
            <meshStandardMaterial color={finishes.roof} roughness={0.68} />
          </mesh>
          <Box p={[cx + 0.35, 2.66, front - 1.65]} s={[fp.w + 0.35, 0.12, 0.14]} c={frameColor} r={0.6} />

          {/* Centered wide mahogany glazed French double doors framed by terracotta brick strips */}
          <group position={[cx + 0.2, 0, front - 0.06]}>
            <Box p={[0, 1.24, 0]} s={[1.85, 2.28, 0.1]} c={styleSpec.palette.timberColor} r={0.55} />
            {[-0.45, 0.45].map((dx, i) => (
              <mesh key={i} position={[dx, 1.28, -0.055]}>
                <boxGeometry args={[0.68, 1.85, 0.03]} />
                <meshPhysicalMaterial
                  color={twilight ? "#ffdca8" : glassColor}
                  transparent
                  opacity={0.5}
                  emissive={twilight ? "#ffbb66" : "#000000"}
                  emissiveIntensity={twilight ? 0.7 : 0}
                />
              </mesh>
            ))}
            {[-1.12, 1.12].map((bx, i) => (
              <mesh key={i} position={[bx, 1.28, -0.04]} castShadow>
                <boxGeometry args={[0.32, 2.38, 0.14]} />
                <meshStandardMaterial map={brickTex} color="#ffffff" roughness={0.85} />
              </mesh>
            ))}
          </group>

          {/* Right wing timber-mullioned 4-pane window & front porch steps */}
          <Box p={[fp.x + fp.w - 1.15, 1.38, front - 0.08]} s={[1.45, 1.25, 0.1]} c={styleSpec.palette.timberColor} r={0.55} />
          <Box p={[cx + 0.2, 0.08, front - 0.78]} s={[fp.w * 0.72, 0.16, 1.55]} c="#e2e4e8" r={0.82} />

          {/* Projecting left/front twin-column crimson pavilion carport */}
          {(() => {
            const pw = Math.min(3.5, Math.max(2.7, land.width * 0.27));
            const px = Math.max(1.8, fp.x - pw * 0.28);
            const pzFront = front - 3.35;
            return (
              <group>
                {/* Paved carport slab */}
                <Box p={[px, 0.04, front - 1.75]} s={[pw + 0.35, 0.08, 3.45]} c="#d5d8de" r={0.88} />
                {/* 4 square white columns seated on heavy grey stone plinth bases */}
                {[
                  [px - pw / 2 + 0.22, front - 3.1],
                  [px + pw / 2 - 0.22, front - 3.1],
                  [px - pw / 2 + 0.22, front - 0.45],
                  [px + pw / 2 - 0.22, front - 0.45],
                ].map(([colX, colZ], idx) => (
                  <group key={idx} position={[colX, 0, colZ]}>
                    <Box p={[0, 0.34, 0]} s={[0.42, 0.68, 0.42]} c="#5a6068" r={0.85} />
                    <Box p={[0, 1.68, 0]} s={[0.28, 2.02, 0.28]} c="#ffffff" r={0.62} />
                  </group>
                ))}
                {/* Carport crimson gable pavilion roof */}
                <mesh position={[px, 2.74, pzFront]} geometry={pavilionRoofGeo} castShadow receiveShadow>
                  <meshStandardMaterial color={finishes.roof} roughness={0.68} />
                </mesh>
                {/* Clean white front pediment trim under carport gable */}
                <Box p={[px, 2.72, pzFront + 0.02]} s={[pw + 0.32, 0.14, 0.12]} c="#ffffff" r={0.55} />
              </group>
            );
          })()}

          {/* Open paved entry plaza & lawn planters instead of solid front block wall */}
          <Box p={[porticoX, -0.025, Math.max(0.6, (front - 0.5) / 2)]} s={[1.8, 0.05, Math.max(0.6, front - 0.5)]} c={pavingColor} r={0.9} />
          <Box p={[0.12, 0.52, land.length / 2]} s={[wallT, 1.04, land.length]} c={finishes.wall} r={0.88} />
          <Box p={[land.width - 0.12, 0.52, land.length / 2]} s={[wallT, 1.04, land.length]} c={finishes.wall} r={0.88} />
          <Box p={[land.width / 2, 0.52, land.length - 0.12]} s={[land.width, 1.04, wallT]} c={finishes.wall} r={0.88} />
        </group>
      )}

      {/* =====================================================================
          APARTMENT DESIGN A: White Cantilever Terrace & Stilt Parking (image_305e9946.png)
          Open cylindrical stilt parking columns + iron security gate on ground,
          full-height left glass staircase curtain wall + vertical dark charcoal fin piers,
          continuous white cantilevered concrete balconies with frameless glass balustrades,
          warm cedar recessed soffit lighting, and right recessed pocket balcony bays.
         ===================================================================== */}
      {styleId === "apt_curved_terrace" && (
        <group>
          {/* Stilt & Multi-Level Parking Podium (0..parkingFloors-1): cylindrical columns + parking deck aprons */}
          {Array.from({ length: parkingFloors }, (_, pf) => {
            const pBaseY = pf * H;
            const cols = Math.max(4, Math.min(6, Math.round(fp.w / 2.6)));
            return (
              <group key={`pkg-${pf}`}>
                {Array.from({ length: cols }, (__, ci) => {
                  const colX = fp.x + 0.4 + (ci * (fp.w - 0.8)) / (cols - 1);
                  return (
                    <group key={ci}>
                      <mesh position={[colX, pBaseY + (H - 0.1) / 2 + 0.08, front - 0.15]} castShadow receiveShadow>
                        <cylinderGeometry args={[0.2, 0.22, H - 0.1, 14]} />
                        <meshStandardMaterial color="#f5f4f0" roughness={0.55} />
                      </mesh>
                      <mesh position={[colX, pBaseY + (H - 0.1) / 2 + 0.08, front + fp.h * 0.45]} castShadow receiveShadow>
                        <cylinderGeometry args={[0.18, 0.2, H - 0.1, 12]} />
                        <meshStandardMaterial color="#eceae4" roughness={0.62} />
                      </mesh>
                    </group>
                  );
                })}
                {Array.from({ length: 4 }, (__, li) => {
                  const lx = fp.x + fp.w * (0.2 + li * 0.2);
                  return (
                    <mesh key={li} position={[lx, pBaseY + H - 0.16, front - 0.25]}>
                      <cylinderGeometry args={[0.1, 0.1, 0.03, 12]} />
                      <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow * 1.1} />
                    </mesh>
                  );
                })}
                {pf > 0 && (
                  /* Concrete safety parapet along upper parking deck edge */
                  <Box p={[cx, pBaseY + 0.56, front - 0.25]} s={[fp.w + 0.3, 0.9, 0.18]} c="#e7e5de" r={0.65} />
                )}
                {/* Parking deck transfer slab apron */}
                <Box p={[cx, pBaseY + H - 0.04, front - 0.55]} s={[fp.w + 0.55, 0.22, 1.35]} c={frameColor} r={0.5} />
              </group>
            );
          })}

          {/* Left Full-Height Glass Staircase / Lift Curtain Wall + Charcoal Mullions */}
          {(() => {
            const stairW = Math.max(1.35, Math.min(2.15, fp.w * 0.16));
            const stairX = fp.x + stairW / 2 - 0.1;
            const towerH = top;
            return (
              <group>
                {/* Solid crisp white left stair surround wall on extreme left */}
                <Box p={[fp.x - 0.12, towerH / 2 + 0.1, front + 0.45]} s={[0.24, towerH + 0.2, 1.45]} c={frameColor} r={0.55} />
                {/* Tall vertical glass staircase curtain wall spanning ground to roof */}
                <mesh position={[stairX, towerH / 2 + 0.1, front - 0.22]}>
                  <boxGeometry args={[stairW, towerH - 0.25, 0.07]} />
                  <meshPhysicalMaterial
                    color={twilight ? "#d7e8f0" : glassColor}
                    transparent
                    opacity={twilight ? 0.54 : 0.42}
                    roughness={0.08}
                    metalness={0.18}
                    clearcoat={1}
                    emissive={twilight ? "#ffcf8c" : "#000000"}
                    emissiveIntensity={twilight ? 0.42 : 0}
                  />
                </mesh>
                {/* Horizontal & vertical dark charcoal curtain mullions */}
                {Array.from({ length: plan.floors + 1 }, (_, fi) => (
                  <Box key={`smh-${fi}`} p={[stairX, Math.max(0.16, fi * H), front - 0.25]} s={[stairW + 0.06, 0.09, 0.12]} c={styleSpec.palette.accentColor} r={0.35} m={0.55} />
                ))}
                {[-stairW * 0.48, 0, stairW * 0.48].map((dx, mi) => (
                  <Box key={`smv-${mi}`} p={[stairX + dx, towerH / 2 + 0.1, front - 0.26]} s={[0.08, towerH, 0.12]} c={styleSpec.palette.accentColor} r={0.35} m={0.55} />
                ))}
                {/* Primary vertical dark charcoal structural fin pier separating stair tower from residential balconies */}
                <Box p={[fp.x + stairW + 0.22, (towerH + 1.4) / 2, front - 0.42]} s={[0.42, towerH + 1.4, 0.92]} c={styleSpec.palette.accentColor} r={0.62} />
                <Box p={[fp.x + stairW + 0.22, (towerH + 1.4) / 2, front - 0.9]} s={[0.14, towerH + 1.4, 0.08]} c="#202328" r={0.5} m={0.4} />
              </group>
            );
          })()}

          {/* Twin Tall Right-Edge Dark Charcoal Architectural Fins rising above roofline */}
          <Box p={[fp.x + fp.w - 0.35, (top + 2.15) / 2, front - 0.22]} s={[0.42, top + 2.15, 0.85]} c={styleSpec.palette.accentColor} r={0.62} />
          <Box p={[fp.x + fp.w - 0.85, (top + 1.65) / 2, front - 0.35]} s={[0.24, top + 1.65, 0.65]} c="#454a52" r={0.65} />

          {/* Identical Upper Residential Floors (parkingFloors..floors-1): Continuous Cantilevered White Balconies */}
          {Array.from({ length: residentialCount }, (_, idx) => {
            const f = idx + parkingFloors;
            const fy = f * H;
            const stairOffset = Math.max(1.35, Math.min(2.15, fp.w * 0.16)) + 0.48;
            const remW = Math.max(3.2, fp.w - stairOffset - 1.05);
            const mainBalW = remW * 0.72;
            const mainBalX = fp.x + stairOffset + mainBalW / 2;
            const pocketW = remW * 0.28;
            const pocketX = fp.x + stairOffset + mainBalW + pocketW / 2;

            return (
              <group key={f}>
                {/* Crisp white projecting cantilevered balcony slab + stepped end return */}
                <Box p={[mainBalX, fy + 0.11, front - 0.72]} s={[mainBalW + 0.25, 0.22, 1.42]} c={frameColor} r={0.48} />
                <Box p={[mainBalX + mainBalW / 2 + 0.1, fy + 0.56, front - 1.25]} s={[0.22, 0.92, 0.28]} c={frameColor} r={0.48} />

                {/* Recessed pocket curved balcony slab on right wing */}
                <Box p={[pocketX, fy + 0.11, front - 0.35]} s={[pocketW + 0.1, 0.2, 0.76]} c={styleSpec.palette.secondaryColor} r={0.5} />

                {/* Warm cedar recessed apartment cladding behind sliding glass balcony doors */}
                <Box p={[mainBalX, fy + 1.48, front - 0.12]} s={[mainBalW - 0.2, 2.55, 0.1]} c={styleSpec.palette.timberColor} r={0.62} />
                {/* Wide panoramic sliding balcony glazing */}
                <mesh position={[mainBalX - mainBalW * 0.08, fy + 1.42, front - 0.19]}>
                  <boxGeometry args={[mainBalW * 0.74, 2.35, 0.05]} />
                  <meshPhysicalMaterial
                    color={twilight ? "#ffdca8" : glassColor}
                    transparent
                    opacity={twilight ? 0.58 : 0.38}
                    roughness={0.06}
                    metalness={0.14}
                    clearcoat={1}
                    emissive={twilight ? "#ffbb66" : "#000000"}
                    emissiveIntensity={twilight ? 0.72 : 0}
                  />
                </mesh>

                {/* Warm linear LED soffit glow under each projecting white balcony */}
                <mesh position={[mainBalX, fy + 2.86, front - 1.28]}>
                  <boxGeometry args={[mainBalW - 0.1, 0.04, 0.09]} />
                  <meshStandardMaterial color="#fff3dc" emissive="#ffd180" emissiveIntensity={lampGlow * 1.15} />
                </mesh>

                {/* Frameless clear glass balcony balustrade + top rail */}
                <mesh position={[mainBalX, fy + 0.72, front - 1.38]}>
                  <boxGeometry args={[mainBalW - 0.16, 0.98, 0.04]} />
                  <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.16} clearcoat={1} />
                </mesh>
                <Box p={[mainBalX, fy + 1.22, front - 1.38]} s={[mainBalW - 0.12, 0.04, 0.06]} c={metalColor} r={0.3} m={0.85} />
                {/* Pocket balcony glass balustrade */}
                <mesh position={[pocketX, fy + 0.68, front - 0.7]}>
                  <boxGeometry args={[pocketW - 0.12, 0.9, 0.04]} />
                  <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.16} clearcoat={1} />
                </mesh>
              </group>
            );
          })}

          {/* Crisp White Perimeter Gate Piers + Dark Iron Sliding Gate + Clipped Front Hedge */}
          <Box p={[0.55, 0.9, 0.18]} s={[0.9, 1.8, 0.24]} c="#f5f4f0" r={0.75} />
          <Box p={[land.width - 0.55, 0.9, 0.18]} s={[0.9, 1.8, 0.24]} c="#f5f4f0" r={0.75} />
          <Box p={[driveGateX - driveGateW / 2 - 0.22, 0.95, 0.18]} s={[0.38, 1.9, 0.28]} c="#f5f4f0" r={0.7} />
          <Box p={[driveGateX + driveGateW / 2 + 0.22, 0.95, 0.18]} s={[0.38, 1.9, 0.28]} c="#f5f4f0" r={0.7} />
          {/* Dark vertical iron gate bars */}
          <Box p={[driveGateX, 0.88, 0.18]} s={[driveGateW - 0.08, 0.06, 0.06]} c={metalColor} r={0.3} m={0.85} />
          <Box p={[driveGateX, 1.62, 0.18]} s={[driveGateW - 0.08, 0.06, 0.06]} c={metalColor} r={0.3} m={0.85} />
          {Array.from({ length: 12 }, (_, gi) => (
            <Box
              key={gi}
              p={[driveGateX - driveGateW / 2 + 0.12 + (gi * (driveGateW - 0.24)) / 11, 0.9, 0.18]}
              s={[0.045, 1.56, 0.045]}
              c="#1b1f24"
              r={0.35}
              m={0.85}
            />
          ))}
          {/* Neatly clipped green roadside hedge strip */}
          <Box p={[land.width / 2, 0.34, -0.32]} s={[Math.max(2, land.width - driveGateW - 1.5), 0.62, 0.45]} c={hedgeColor} r={0.94} />
        </group>
      )}

      {/* =====================================================================
          APARTMENT DESIGN B: Cantilevered Teak Boxes & Central Diamond Jaali (image_00dce8de.png)
          Recessed 3-bay illuminated glass ground lobby podium beneath bold
          alternating white/charcoal cantilevered teak portal frames, full-height
          central backlit bronze/timber diamond jaali spine, fluted right louvers,
          and planted green balcony ledges.
         ===================================================================== */}
      {styleId === "apt_cantilever_jaali" && (
        <group>
          {/* Recessed Ground Lobby Podium (3 tall brightly lit glass bays) */}
          {(() => {
            const podW = Math.max(4.5, fp.w * 0.84);
            const podX = cx;
            const podZ = front + 0.55;
            const bayCount = 3;
            const baySpacing = podW / bayCount;
            return (
              <group>
                <Box p={[podX, 0.1, podZ]} s={[podW + 0.3, 0.2, 1.4]} c="#35383e" r={0.78} />
                <Box p={[podX, H / 2, podZ + 0.45]} s={[podW, H, 0.6]} c="#272a30" r={0.78} />
                {Array.from({ length: bayCount }, (_, bi) => {
                  const bx = podX - podW / 2 + baySpacing * (bi + 0.5);
                  const bw = baySpacing - 0.42;
                  return (
                    <group key={bi}>
                      {/* Warmly lit interior lobby showroom backing */}
                      <mesh position={[bx, H * 0.48, podZ + 0.14]}>
                        <boxGeometry args={[bw - 0.08, H * 0.78, 0.06]} />
                        <meshStandardMaterial
                          color="#ffefd4"
                          emissive="#ffcf88"
                          emissiveIntensity={twilight ? 1.55 : 0.45}
                          roughness={0.35}
                        />
                      </mesh>
                      {/* Clean clear storefront glass frame */}
                      <mesh position={[bx, H * 0.48, podZ]}>
                        <boxGeometry args={[bw, H * 0.82, 0.04]} />
                        <meshPhysicalMaterial color={glassColor} transparent opacity={0.32} roughness={0.05} metalness={0.18} clearcoat={1} />
                      </mesh>
                      {/* Silver-charcoal lobby transom & mullions */}
                      <Box p={[bx, H * 0.9, podZ]} s={[bw + 0.08, 0.08, 0.1]} c="#c4c8ce" r={0.3} m={0.75} />
                      <Box p={[bx - bw / 2, H * 0.48, podZ]} s={[0.09, H * 0.86, 0.1]} c="#c4c8ce" r={0.3} m={0.75} />
                      <Box p={[bx + bw / 2, H * 0.48, podZ]} s={[0.09, H * 0.86, 0.1]} c="#c4c8ce" r={0.3} m={0.75} />
                    </group>
                  );
                })}
              </group>
            );
          })()}

          {/* Cantilevered Upper Apartment Massing across 1..floors-1 */}
          {(() => {
            const leftW = fp.w * 0.34;
            const leftX = fp.x + leftW / 2;
            const jaaliW = Math.max(1.05, fp.w * 0.13);
            const jaaliX = fp.x + leftW + jaaliW / 2;
            const midWinW = fp.w * 0.15;
            const midWinX = fp.x + leftW + jaaliW + midWinW / 2;
            const louverW = Math.max(1.6, fp.w - (leftW + jaaliW + midWinW) - 0.15);
            const louverX = fp.x + leftW + jaaliW + midWinW + louverW / 2;
            const louverCount = Math.max(8, Math.round(louverW / 0.24));

            return (
              <group>
                {/* Upper Parking Podium Decks (1..parkingFloors-1) with ventilated charcoal louvers */}
                {Array.from({ length: Math.max(0, parkingFloors - 1) }, (_, pi) => {
                  const pY = (pi + 1) * H;
                  return (
                    <group key={`pdeck-b-${pi}`}>
                      <Box p={[cx, pY + H / 2, front - 0.1]} s={[fp.w + 0.2, H - 0.24, 0.4]} c="#2b2f36" r={0.75} />
                      <Box p={[cx, pY + H * 0.6, front - 0.34]} s={[fp.w - 0.5, 0.08, 0.08]} c="#9aa0a6" r={0.4} m={0.65} />
                      <Box p={[cx, pY + H * 0.35, front - 0.34]} s={[fp.w - 0.5, 0.08, 0.08]} c="#9aa0a6" r={0.4} m={0.65} />
                      <Box p={[cx, pY + 0.1, front - 0.22]} s={[fp.w + 0.42, 0.2, 0.95]} c={frameColor} r={0.48} />
                    </group>
                  );
                })}

                {/* Continuous Deep White Overhang Cantilevered Podium Transfer Slab above parking */}
                <Box p={[cx, parkingFloors * H + 0.1, front - 0.35]} s={[fp.w + 0.5, 0.22, 1.3]} c={frameColor} r={0.48} />

                {/* Full-height Backlit Geometric Diamond Timber/Bronze Jaali Column */}
                {Array.from({ length: residentialCount }, (_, idx) => {
                  const f = idx + parkingFloors;
                  const fy = f * H;
                  const isPortalFloor = f === parkingFloors || f === plan.floors - 1 || (f - parkingFloors) % 3 === 0;
                  const wallTone = isPortalFloor ? styleSpec.palette.accentColor : "#dad7cf";

                  return (
                    <group key={f}>
                      {/* Floor horizontal slab & overhang reveal */}
                      <Box p={[cx, fy + 0.1, front - 0.22]} s={[fp.w + 0.42, 0.2, 1.05]} c={frameColor} r={0.48} />
                      <Box p={[cx, fy + H - 0.08, front - 0.22]} s={[fp.w + 0.42, 0.16, 1.05]} c={frameColor} r={0.48} />

                      {/* Left wing facade (warm horizontal teak on portal floors, light concrete stucco in between) */}
                      <Box p={[leftX, fy + H / 2, front - 0.14]} s={[leftW, H - 0.24, 0.14]} c={wallTone} r={0.62} />
                      {/* Double window inset on left wing */}
                      <mesh position={[leftX + leftW * 0.08, fy + H * 0.55, front - 0.23]}>
                        <boxGeometry args={[leftW * 0.46, H * 0.54, 0.05]} />
                        <meshPhysicalMaterial
                          color={twilight ? "#ffdca8" : glassColor}
                          transparent
                          opacity={0.62}
                          emissive={twilight ? "#ffbb66" : "#000000"}
                          emissiveIntensity={twilight ? 0.85 : 0}
                          roughness={0.08}
                        />
                      </mesh>
                      <Box p={[leftX + leftW * 0.08, fy + H * 0.55, front - 0.26]} s={[0.05, H * 0.54, 0.06]} c={metalColor} r={0.35} />

                      {/* Center backlit diamond timber/bronze Jaali lattice spine */}
                      <JaaliLattice
                        position={[jaaliX, fy + H / 2, front - 0.2]}
                        width={jaaliW}
                        height={H - 0.22}
                        color={styleSpec.palette.timberColor}
                        backlit={true}
                        lampGlow={lampGlow * 1.15}
                      />

                      {/* Narrow mid window beside jaali */}
                      <Box p={[midWinX, fy + H / 2, front - 0.14]} s={[midWinW, H - 0.24, 0.14]} c={wallTone} r={0.62} />
                      <mesh position={[midWinX, fy + H * 0.55, front - 0.23]}>
                        <boxGeometry args={[midWinW * 0.55, H * 0.52, 0.05]} />
                        <meshPhysicalMaterial
                          color={twilight ? "#ffdca8" : glassColor}
                          transparent
                          opacity={0.65}
                          emissive={twilight ? "#ffbb66" : "#000000"}
                          emissiveIntensity={twilight ? 0.9 : 0}
                          roughness={0.08}
                        />
                      </mesh>

                      {/* Right wing fluted dark vertical metal louver screen */}
                      <Box p={[louverX, fy + H / 2, front - 0.1]} s={[louverW, H - 0.24, 0.1]} c="#272a30" r={0.6} />
                      {Array.from({ length: louverCount }, (__, li) => {
                        const lx = louverX - louverW / 2 + 0.12 + (li * (louverW - 0.24)) / Math.max(1, louverCount - 1);
                        return (
                          <Box
                            key={li}
                            p={[lx, fy + H / 2, front - 0.22]}
                            s={[0.06, H - 0.26, 0.14]}
                            c={styleSpec.palette.secondaryColor}
                            r={0.38}
                            m={0.72}
                          />
                        );
                      })}

                      {/* Bold cantilevered white & charcoal portal frames on alternating portal floors */}
                      {isPortalFloor ? (
                        <group>
                          {/* Top/Bottom thick crisp white + charcoal inner frame wrapping left+jaali+mid portal */}
                          <Box p={[fp.x - 0.08, fy + H / 2, front - 0.42]} s={[0.24, H, 0.72]} c={frameColor} r={0.45} />
                          <Box p={[fp.x + 0.06, fy + H / 2, front - 0.46]} s={[0.1, H - 0.22, 0.68]} c="#262930" r={0.45} />
                          <Box p={[fp.x + (leftW + jaaliW + midWinW) / 2, fy + H - 0.12, front - 0.46]} s={[leftW + jaaliW + midWinW + 0.2, 0.14, 0.72]} c="#262930" r={0.45} />
                          <Box p={[fp.x + (leftW + jaaliW + midWinW) / 2, fy + 0.16, front - 0.46]} s={[leftW + jaaliW + midWinW + 0.2, 0.14, 0.72]} c="#262930" r={0.45} />
                          {/* Right vertical box frame */}
                          <Box p={[fp.x + fp.w + 0.06, fy + H / 2, front - 0.42]} s={[0.24, H, 0.72]} c={frameColor} r={0.45} />
                          {/* Warm glowing soffit cove strip inside portal frame */}
                          <mesh position={[leftX + leftW * 0.25, fy + H - 0.24, front - 0.45]}>
                            <boxGeometry args={[leftW + jaaliW * 0.5, 0.04, 0.12]} />
                            <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow} />
                          </mesh>
                        </group>
                      ) : (
                        /* Intermediate Floors: Planter Balcony Troughs + Glass Guardrail + Green Shrubs */
                        <group>
                          <Box p={[louverX - 0.08, fy + 0.28, front - 0.58]} s={[louverW + midWinW, 0.34, 0.45]} c="#b8b5ad" r={0.62} />
                          <Box p={[louverX - 0.08, fy + 0.56, front - 0.58]} s={[louverW + midWinW - 0.14, 0.32, 0.3]} c={styleSpec.palette.jaaliColor} r={0.94} />
                          <Box p={[leftX - leftW * 0.22, fy + 0.28, front - 0.58]} s={[leftW * 0.56, 0.34, 0.45]} c="#b8b5ad" r={0.62} />
                          <Box p={[leftX - leftW * 0.22, fy + 0.56, front - 0.58]} s={[leftW * 0.5, 0.32, 0.3]} c={styleSpec.palette.jaaliColor} r={0.94} />
                        </group>
                      )}
                    </group>
                  );
                })}
              </group>
            );
          })()}

          {/* Open landscaped street frontage & low boundary kerbs */}
          <Box p={[0.14, 0.38, land.length / 2]} s={[wallT, 0.76, land.length]} c="#b4b0a8" r={0.88} />
          <Box p={[land.width - 0.14, 0.38, land.length / 2]} s={[wallT, 0.76, land.length]} c="#b4b0a8" r={0.88} />
        </group>
      )}

      {/* =====================================================================
          APARTMENT DESIGN C: Emerald Cubic Balconies & Gatehouse (image_4da3bfc2.png)
          Deep forest-emerald structural tower wings, interlocking staggered
          sky-white cubic balcony frames, warm glowing balcony pockets, vertical
          gold perforated jaali strips, and monumental front entry gatehouse.
         ===================================================================== */}
      {styleId === "apt_forest_cubic" && (
        <group>
          {(() => {
            const emerald = styleSpec.palette.accentColor; // #1d332c
            const sage = styleSpec.palette.secondaryColor; // #465e57
            const iceWhite = styleSpec.palette.jaaliColor; // #d6eef8
            const goldJaali = styleSpec.palette.timberColor; // #d9b46c
            const wingLeftW = Math.max(1.25, fp.w * 0.16);
            const wingLeftX = fp.x + wingLeftW / 2;
            const towerStart = fp.x + wingLeftW;
            const towerW = Math.max(4.5, fp.w - wingLeftW);
            const jaaliStripW = Math.max(0.42, towerW * 0.055);
            const bay1W = towerW * 0.32;
            const bay1X = towerStart + bay1W / 2;
            const strip1X = towerStart + bay1W + jaaliStripW / 2;
            const bay2W = towerW * 0.31;
            const bay2X = towerStart + bay1W + jaaliStripW + bay2W / 2;
            const strip2X = towerStart + bay1W + jaaliStripW + bay2W + jaaliStripW / 2;
            const rightWingW = Math.max(1.2, fp.x + fp.w - (strip2X + jaaliStripW / 2));
            const rightWingX = fp.x + fp.w - rightWingW / 2;

            return (
              <group>
                {/* Recessed deep emerald-forest side/setback wings */}
                <Box p={[wingLeftX, top / 2, front + 0.32]} s={[wingLeftW, top, 0.55]} c={sage} r={0.82} />
                <Box p={[rightWingX, top / 2, front + 0.08]} s={[rightWingW, top, 0.55]} c={emerald} r={0.82} />

                {/* Full-height backlit perforated gold jaali vertical slots */}
                {[strip1X, strip2X].map((sx, si) => (
                  <group key={si}>
                    <Box p={[sx, top / 2, front - 0.12]} s={[jaaliStripW, top - 0.3, 0.14]} c={emerald} r={0.75} />
                    {Array.from({ length: Math.max(6, plan.floors * 2) }, (__, ji) => {
                      const jy = 0.65 + ji * ((top - 1.1) / Math.max(6, plan.floors * 2));
                      return (
                        <mesh key={ji} position={[sx, jy, front - 0.2]}>
                          <boxGeometry args={[jaaliStripW * 0.72, 0.14, 0.05]} />
                          <meshStandardMaterial
                            color={goldJaali}
                            emissive={twilight ? "#ffcf78" : "#000000"}
                            emissiveIntensity={twilight ? 0.95 : 0}
                            roughness={0.45}
                            metalness={0.35}
                          />
                        </mesh>
                      );
                    })}
                  </group>
                ))}

                {/* Storey-by-storey staggered interlocking ice-white cubic balcony frames */}
                {Array.from({ length: plan.floors }, (_, f) => {
                  const fy = f * H;
                  const isParkingDeck = f < parkingFloors;
                  const staggerA = (f - parkingFloors) % 2 === 0;
                  const bay1Depth = staggerA ? 0.95 : 0.62;
                  const bay2Depth = staggerA ? 0.62 : 0.98;
                  return (
                    <group key={f}>
                      {/* Left setback wing horizontal ribbon window */}
                      <mesh position={[wingLeftX, fy + H * 0.56, front + 0.03]}>
                        <boxGeometry args={[wingLeftW * 0.55, 0.65, 0.05]} />
                        <meshStandardMaterial
                          color={isParkingDeck ? "#9ec4d4" : "#ffd99a"}
                          emissive={twilight ? (isParkingDeck ? "#6aa8bf" : "#ffbe66") : "#000000"}
                          emissiveIntensity={twilight ? 0.75 : 0}
                          roughness={0.2}
                        />
                      </mesh>

                      {/* Ventilated Parking Podium Bay on Floors 1..parkingFloors-1 */}
                      {f > 0 && isParkingDeck && (
                        <group>
                          <Box p={[bay1X, fy + H / 2, front - 0.12]} s={[bay1W, H - 0.25, 0.28]} c={emerald} r={0.78} />
                          <Box p={[bay2X, fy + H / 2, front - 0.12]} s={[bay2W, H - 0.25, 0.28]} c={emerald} r={0.78} />
                          <Box p={[bay1X, fy + H * 0.56, front - 0.28]} s={[bay1W - 0.3, 0.14, 0.12]} c={goldJaali} r={0.45} m={0.35} />
                          <Box p={[bay2X, fy + H * 0.56, front - 0.28]} s={[bay2W - 0.3, 0.14, 0.12]} c={goldJaali} r={0.45} m={0.35} />
                        </group>
                      )}

                      {/* Primary Left Cubic Balcony Bay */}
                      {!isParkingDeck && (
                        <group>
                          {/* Glowing warm apartment pocket behind balcony */}
                          <mesh position={[bay1X, fy + H * 0.52, front - 0.12]}>
                            <boxGeometry args={[bay1W - 0.36, H - 0.55, 0.08]} />
                            <meshStandardMaterial
                              color="#ffe0ad"
                              emissive={twilight ? "#ffbd62" : "#000000"}
                              emissiveIntensity={twilight ? 1.05 : 0.15}
                              roughness={0.35}
                            />
                          </mesh>
                          {/* Interlocking Sky-White Cubic Balcony Box Frame */}
                          <Box p={[bay1X, fy + 0.12, front - bay1Depth / 2]} s={[bay1W, 0.22, bay1Depth]} c={iceWhite} r={0.5} />
                          <Box p={[bay1X, fy + H - 0.1, front - bay1Depth / 2]} s={[bay1W, 0.2, bay1Depth]} c={iceWhite} r={0.5} />
                          <Box p={[bay1X - bay1W / 2 + 0.12, fy + H / 2, front - bay1Depth / 2]} s={[0.24, H, bay1Depth]} c={iceWhite} r={0.5} />
                          <Box p={[bay1X + bay1W / 2 - 0.12, fy + H / 2, front - bay1Depth / 2]} s={[0.24, H, bay1Depth]} c={iceWhite} r={0.5} />
                          {/* Glass + crisp balustrade railing */}
                          <mesh position={[bay1X, fy + 0.68, front - bay1Depth + 0.06]}>
                            <boxGeometry args={[bay1W - 0.42, 0.9, 0.04]} />
                            <meshPhysicalMaterial color={glassColor} transparent opacity={0.42} roughness={0.08} clearcoat={1} />
                          </mesh>
                        </group>
                      )}

                      {/* Center-Right Alternating Cubic Balcony Bay */}
                      {!isParkingDeck && (
                        <group>
                          <mesh position={[bay2X, fy + H * 0.52, front - 0.12]}>
                            <boxGeometry args={[bay2W - 0.36, H - 0.55, 0.08]} />
                            <meshStandardMaterial
                              color="#ffe0ad"
                              emissive={twilight ? "#ffbd62" : "#000000"}
                              emissiveIntensity={twilight ? 0.92 : 0.15}
                              roughness={0.35}
                            />
                          </mesh>
                          <Box p={[bay2X, fy + 0.12, front - bay2Depth / 2]} s={[bay2W, 0.22, bay2Depth]} c={staggerA ? "#f4fbfe" : iceWhite} r={0.5} />
                          <Box p={[bay2X, fy + H - 0.1, front - bay2Depth / 2]} s={[bay2W, 0.2, bay2Depth]} c={staggerA ? "#f4fbfe" : iceWhite} r={0.5} />
                          <Box p={[bay2X - bay2W / 2 + 0.12, fy + H / 2, front - bay2Depth / 2]} s={[0.24, H, bay2Depth]} c={iceWhite} r={0.5} />
                          <Box p={[bay2X + bay2W / 2 - 0.12, fy + H / 2, front - bay2Depth / 2]} s={[0.24, H, bay2Depth]} c={iceWhite} r={0.5} />
                          <mesh position={[bay2X, fy + 0.68, front - bay2Depth + 0.06]}>
                            <boxGeometry args={[bay2W - 0.42, 0.9, 0.04]} />
                            <meshPhysicalMaterial color={glassColor} transparent opacity={0.42} roughness={0.08} clearcoat={1} />
                          </mesh>
                        </group>
                      )}

                      {/* Right Emerald Tower Punched Window + Corner Balcony */}
                      <mesh position={[rightWingX, fy + H * 0.56, front - 0.2]}>
                        <boxGeometry args={[rightWingW * 0.52, 1.15, 0.06]} />
                        <meshStandardMaterial
                          color="#ffe4b5"
                          emissive={twilight ? "#ffbd62" : "#000000"}
                          emissiveIntensity={twilight ? 0.85 : 0}
                          roughness={0.22}
                        />
                      </mesh>
                    </group>
                  );
                })}

                {/* Monumental Front Compound Gatehouse L-Portal + Guard Cabin + Perimeter Piers */}
                <group position={[0, 0, 0.28]}>
                  {/* Guard house cabin volume on left of gate */}
                  <Box p={[driveGateX - driveGateW / 2 - 1.1, 1.55, 0]} s={[1.95, 3.1, 0.95]} c={iceWhite} r={0.55} />
                  <mesh position={[driveGateX - driveGateW / 2 - 1.1, 1.05, -0.49]}>
                    <boxGeometry args={[1.15, 1.35, 0.05]} />
                    <meshStandardMaterial
                      color="#ffe2ad"
                      emissive={twilight ? "#ffc672" : "#000000"}
                      emissiveIntensity={twilight ? 1.25 : 0.25}
                      roughness={0.2}
                    />
                  </mesh>
                  {/* Gatehouse cantilevered overhead portal beam & right pier */}
                  <Box p={[driveGateX - 0.4, 2.95, 0]} s={[driveGateW + 2.3, 0.42, 0.9]} c={iceWhite} r={0.5} />
                  <Box p={[driveGateX + driveGateW / 2 + 0.45, 1.48, 0]} s={[0.68, 2.95, 0.72]} c={iceWhite} r={0.55} />
                  {/* Hanging planter greenery atop gatehouse portal */}
                  <Box p={[driveGateX - driveGateW / 2 - 1.0, 3.22, -0.22]} s={[1.8, 0.28, 0.36]} c={hedgeColor} r={0.92} />
                  {/* Sliding charcoal entrance gate */}
                  <Box p={[driveGateX, 0.95, 0.08]} s={[driveGateW - 0.15, 1.75, 0.08]} c="#272c31" r={0.55} m={0.45} />
                  {/* Perimeter boundary wall with rhythmically spaced emerald-slate piers & sconces */}
                  <Box p={[land.width / 2, 0.88, 0.12]} s={[land.width - 0.4, 1.5, 0.18]} c={emerald} r={0.85} />
                  {Array.from({ length: Math.max(4, Math.round(land.width / 2.8)) }, (_, pi) => {
                    const px = 0.8 + (pi * (land.width - 1.6)) / Math.max(3, Math.round(land.width / 2.8) - 1);
                    if (Math.abs(px - driveGateX) < driveGateW / 2 + 1.2) return null;
                    return (
                      <group key={pi} position={[px, 0.98, 0.1]}>
                        <Box p={[0, 0, 0]} s={[0.42, 1.96, 0.28]} c={emerald} r={0.78} />
                        <Box p={[0, 0.45, -0.15]} s={[0.24, 0.22, 0.06]} c="#ffe4b5" r={0.3} />
                      </group>
                    );
                  })}
                </group>
              </group>
            );
          })()}
        </group>
      )}

      {/* =====================================================================
          APARTMENT DESIGN D: Stepped Portal & Sloped Pergola (image_357ac7f5.png)
          Full-width illuminated glass retail/showroom ground floor podium,
          stepped crisp white architectural portal frames rising left-to-right,
          warm walnut horizontal spandrels, dark mullions, and planted terraces.
         ===================================================================== */}
      {styleId === "apt_stepped_pergola" && (
        <group>
          {(() => {
            const crispWhite = styleSpec.palette.secondaryColor; // #f7f7f5
            const walnut = styleSpec.palette.accentColor; // #6d5547
            const bronze = styleSpec.palette.timberColor; // #332a26
            const green = styleSpec.palette.jaaliColor; // #4d7738
            const bayCount = 3;
            const gapW = Math.max(0.9, fp.w * 0.1);
            const portalW = (fp.w - gapW * (bayCount - 1)) / bayCount;

            return (
              <group>
                {/* Ground Floor Full-Width Illuminated Retail / Lobby Glass Podium */}
                <Box p={[cx, 0.08, front + 0.22]} s={[fp.w + 0.55, 0.16, 1.1]} c="#27292e" r={0.75} />
                <Box p={[cx, H * 0.82, front - 0.18]} s={[fp.w + 0.42, 0.46, 0.22]} c="#23201f" r={0.55} />
                <mesh position={[cx, H * 0.42, front + 0.05]}>
                  <boxGeometry args={[fp.w - 0.2, H * 0.72, 0.08]} />
                  <meshStandardMaterial
                    color="#ffe9c2"
                    emissive={twilight ? "#ffcb7d" : "#ffdba8"}
                    emissiveIntensity={twilight ? 1.35 : 0.4}
                    roughness={0.3}
                  />
                </mesh>
                <mesh position={[cx, H * 0.42, front - 0.16]}>
                  <boxGeometry args={[fp.w, H * 0.74, 0.04]} />
                  <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.18} clearcoat={1} />
                </mesh>
                {Array.from({ length: 7 }, (_, mi) => {
                  const mx = fp.x + (mi * fp.w) / 6;
                  return <Box key={mi} p={[mx, H * 0.44, front - 0.17]} s={[0.08, H * 0.78, 0.1]} c={bronze} r={0.35} m={0.65} />;
                })}
                {/* Upper Parking Podium Decks (1..parkingFloors-1) */}
                {Array.from({ length: Math.max(0, parkingFloors - 1) }, (_, pi) => {
                  const pY = (pi + 1) * H;
                  return (
                    <group key={`pdeck-d-${pi}`}>
                      <Box p={[cx, pY + H / 2, front - 0.08]} s={[fp.w + 0.4, H - 0.22, 0.36]} c={bronze} r={0.68} />
                      <Box p={[cx, pY + H * 0.55, front - 0.28]} s={[fp.w - 0.4, 0.09, 0.1]} c={walnut} r={0.45} />
                      <Box p={[cx, pY + 0.1, front - 0.22]} s={[fp.w + 0.6, 0.2, 0.95]} c={crispWhite} r={0.48} />
                    </group>
                  );
                })}

                {/* Crisp overhanging white podium transfer slab above parking floors */}
                <Box p={[cx, parkingFloors * H + 0.08, front - 0.35]} s={[fp.w + 0.75, 0.22, 1.15]} c={crispWhite} r={0.48} />

                {/* Upper Storeys: 3 Stepped Crisp White Portal Towers + Recessed Terraces */}
                {Array.from({ length: residentialCount }, (_, idx) => {
                  const f = idx + parkingFloors;
                  const fy = f * H;
                  return (
                    <group key={f}>
                      {Array.from({ length: bayCount }, (__, bi) => {
                        const bx = fp.x + bi * (portalW + gapW) + portalW / 2;
                        const maxSteppedFloor =
                          bi === 0
                            ? parkingFloors - 1 + Math.max(1, Math.floor(residentialCount * 0.65))
                            : bi === 1
                              ? parkingFloors - 1 + Math.max(2, Math.floor(residentialCount * 0.85))
                              : plan.floors - 1;
                        if (f > maxSteppedFloor) return null;

                        return (
                          <group key={bi}>
                            {/* Crisp white projecting perimeter portal frame around each bay */}
                            <Box p={[bx, fy + 0.1, front - 0.45]} s={[portalW + 0.12, 0.2, 0.9]} c={crispWhite} r={0.45} />
                            <Box p={[bx, fy + H - 0.09, front - 0.45]} s={[portalW + 0.12, 0.18, 0.9]} c={crispWhite} r={0.45} />
                            <Box p={[bx - portalW / 2 + 0.1, fy + H / 2, front - 0.45]} s={[0.2, H, 0.9]} c={crispWhite} r={0.45} />
                            <Box p={[bx + portalW / 2 - 0.1, fy + H / 2, front - 0.45]} s={[0.2, H, 0.9]} c={crispWhite} r={0.45} />

                            {/* Warm walnut horizontal spandrel & recessed glazed apartment band */}
                            <Box p={[bx, fy + 0.36, front - 0.22]} s={[portalW - 0.24, 0.38, 0.14]} c={walnut} r={0.62} />
                            <mesh position={[bx, fy + H * 0.56, front - 0.24]}>
                              <boxGeometry args={[portalW - 0.32, H * 0.56, 0.05]} />
                              <meshPhysicalMaterial
                                color={twilight ? "#ffdca8" : glassColor}
                                transparent
                                opacity={0.6}
                                emissive={twilight ? "#ffbb66" : "#000000"}
                                emissiveIntensity={twilight ? 0.72 : 0}
                                roughness={0.08}
                              />
                            </mesh>
                            {/* Dark bronze twin vertical structural mullions */}
                            {[-portalW * 0.18, portalW * 0.18].map((dx, mi) => (
                              <Box key={mi} p={[bx + dx, fy + H / 2, front - 0.3]} s={[0.14, H - 0.24, 0.16]} c={bronze} r={0.45} m={0.45} />
                            ))}
                            {/* Planter greenery + glass balustrade along front balcony ledge */}
                            <Box p={[bx, fy + 0.3, front - 0.78]} s={[portalW - 0.36, 0.2, 0.2]} c={green} r={0.94} />
                            <mesh position={[bx, fy + 0.65, front - 0.85]}>
                              <boxGeometry args={[portalW - 0.32, 0.82, 0.04]} />
                              <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.06} clearcoat={1} />
                            </mesh>
                          </group>
                        );
                      })}

                      {/* Recessed Balcony Bridge Bays between the 3 Stepped Portals */}
                      {Array.from({ length: bayCount - 1 }, (__, gi) => {
                        const gx = fp.x + (gi + 1) * portalW + gi * gapW + gapW / 2;
                        const maxBridgeFloor =
                          gi === 0
                            ? parkingFloors - 1 + Math.max(1, Math.floor(residentialCount * 0.65))
                            : parkingFloors - 1 + Math.max(2, Math.floor(residentialCount * 0.85));
                        if (f > maxBridgeFloor) return null;
                        return (
                          <group key={gi}>
                            <Box p={[gx, fy + 0.1, front - 0.32]} s={[gapW + 0.1, 0.18, 0.72]} c={crispWhite} r={0.5} />
                            <Box p={[gx, fy + H / 2, front - 0.04]} s={[gapW, H - 0.22, 0.12]} c={walnut} r={0.65} />
                            <Box p={[gx, fy + 0.3, front - 0.56]} s={[gapW - 0.12, 0.2, 0.18]} c={green} r={0.94} />
                          </group>
                        );
                      })}
                    </group>
                  );
                })}

                {/* Open Landscaped Retail Sidewalk Apron */}
                <Box p={[0.14, 0.32, land.length / 2]} s={[wallT, 0.64, land.length]} c="#b8b6af" r={0.88} />
                <Box p={[land.width - 0.14, 0.32, land.length / 2]} s={[wallT, 0.64, land.length]} c="#b8b6af" r={0.88} />
              </group>
            );
          })()}
        </group>
      )}

      {/* =====================================================================
          Shared Site Driveway, Perimeter Landscaping & Warm Twilight Lamps
         ===================================================================== */}
      {styleId !== "classic_pavilion_carport" && styleId !== "tropical_sloped_carport" && !isAptStyle && (
        <group>
          <Box p={[0.12, wallH / 2, land.length / 2]} s={[wallT, wallH, land.length]} c={finishes.wall} r={0.88} />
          <Box p={[0.12, wallH + 0.04, land.length / 2]} s={[wallT + 0.08, 0.07, land.length]} c={capColor} r={0.75} />
          <Box p={[land.width - 0.12, wallH / 2, land.length / 2]} s={[wallT, wallH, land.length]} c={finishes.wall} r={0.88} />
          <Box p={[land.width - 0.12, wallH + 0.04, land.length / 2]} s={[wallT + 0.08, 0.07, land.length]} c={capColor} r={0.75} />
          <Box p={[land.width / 2, wallH / 2, land.length - 0.12]} s={[land.width, wallH, wallT]} c={finishes.wall} r={0.88} />
          <Box p={[land.width / 2, wallH + 0.04, land.length - 0.12]} s={[land.width, 0.07, wallT + 0.08]} c={capColor} r={0.75} />
        </group>
      )}

      <Box p={[driveGateX, -0.025, Math.max(0.8, front / 2)]} s={[driveGateW, 0.05, Math.max(0.8, front)]} c={pavingColor} r={0.92} />

      {/* Tropical Perimeter Trees & Street Lamps */}
      {[
        [1.05, 1.1],
        ...(land.width >= 10 && fp.x + fp.w + 1.5 <= land.width - 0.8 ? [[land.width - 1.05, land.length - 1.2]] : []),
      ]
        .filter(([tx, tz]) => {
          const hitsFp = tx >= fp.x - 1.0 && tx <= fp.x + fp.w + 1.0 && tz >= fp.y - 1.0 && tz <= fp.y + fp.h + 1.0;
          const hitsDrive = Math.abs(tx - driveGateX) <= driveGateW / 2 + 0.9 && tz <= front + 0.6;
          return !hitsFp && !hitsDrive;
        })
        .map(([tx, tz], idx) => (
          <group key={idx} position={[tx, 0, tz]} rotation-y={idx * 1.15}>
            <mesh position={[0, 1.0, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.16, 1.9, 8]} />
              <meshStandardMaterial color="#5c4033" roughness={0.88} />
            </mesh>
            <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
              <dodecahedronGeometry args={[0.78, 1]} />
              <meshStandardMaterial color={hedgeColor} roughness={0.92} />
            </mesh>
            <mesh position={[0.42, 2.15, -0.18]} castShadow receiveShadow>
              <dodecahedronGeometry args={[0.52, 1]} />
              <meshStandardMaterial color="#3d6b35" roughness={0.92} />
            </mesh>
          </group>
        ))}

      {[1.2, land.width - 1.2].map((x) => (
        <group key={x} position={[x, 0, -1.15]}>
          <Box p={[0, 1.9, 0]} s={[0.1, 3.8, 0.1]} c={metalColor} r={0.35} m={0.8} />
          <Box p={[0, 3.8, 0.14]} s={[0.1, 0.08, 0.32]} c={metalColor} r={0.35} m={0.8} />
          <mesh position={[0, 3.74, 0.25]}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial color="#fff3cf" emissive="#ffd88a" emissiveIntensity={lampGlow} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
