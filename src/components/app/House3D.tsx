import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Component, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import {
  ACESFilmicToneMapping,
  BackSide,
  CanvasTexture,
  ExtrudeGeometry,
  MathUtils,
  PMREMGenerator,
  PerspectiveCamera,
  Shape,
  Vector3,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Home,
  Layers,
  MapPin,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HouseFurniture } from "./HouseFurniture";
import { CutawayBalconyRailings, ModernFacade } from "./ModernFacade";
import {
  createArchitecturalTileTexture,
  createBrickTexture,
  createPlasterTexture,
  createStudioShadowTexture,
  createTwilightSkyTexture,
  createWoodPlankTexture,
} from "./architectural-textures";
import { FINISH_TIERS } from "@/lib/buildora/cost";
import { resolveDesignStyle } from "@/lib/buildora/design-styles";
import { computeInsideRoomCamera, roomHotspots, wallEdges, type RoomHotspot, type WallEdge } from "@/lib/buildora/viewer";
import {
  effectiveParkingFloors,
  normalizeFinishLevel,
  type Finishes,
  type Land,
  type Plan,
  type ProjectCategory,
  type Room,
} from "@/lib/buildora/types";
import { fmt } from "@/lib/buildora/units";
import { useT, type MsgKey } from "@/lib/i18n";
import { floorLabel, roomName } from "@/lib/i18n-domain";

type View = "cutaway" | "exterior" | "room";
type LightingMode = "twilight" | "daylight";

const H = 3;
const CUTAWAY_H = 2.18;
const T = 0.18;

const _goalTarget = new Vector3();
const _goalPos = new Vector3();
const _projVec = new Vector3();

function PinProjector({
  hotspots,
  offsetX,
  offsetZ,
  pinRefs,
}: {
  hotspots: RoomHotspot[];
  offsetX: number;
  offsetZ: number;
  pinRefs: MutableRefObject<Record<string, HTMLButtonElement | null>>;
}) {
  const { camera, size } = useThree();

  useFrame(() => {
    for (const pin of hotspots) {
      const el = pinRefs.current[pin.roomId];
      if (!el) continue;
      _projVec.set(pin.x + offsetX, pin.y, pin.z + offsetZ).project(camera);
      if (_projVec.z < -1 || _projVec.z > 1) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        continue;
      }
      const rawX = (_projVec.x * 0.5 + 0.5) * size.width;
      const rawY = (-_projVec.y * 0.5 + 0.5) * size.height;
      const clampedX = Math.max(54, Math.min(size.width - 54, rawX));
      const clampedY = Math.max(22, Math.min(size.height - 58, rawY));
      el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = "1";
      el.style.pointerEvents = "auto";
    }
  });

  return null;
}

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const rt = pmrem.fromScene(roomEnv, 0.04);
    const prevEnv = scene.environment;
    scene.environment = rt.texture;
    return () => {
      scene.environment = prevEnv;
      rt.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

class FurnitureErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {}
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function detectSoftwareGl(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    return /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

function useScenePalette() {
  const [palette, setPalette] = useState<Record<string, string>>({});
  useEffect(() => {
    const read = () => {
      const css = getComputedStyle(document.documentElement);
      setPalette(
        Object.fromEntries(
          ["background", "ground", "road", "slab", "window", "frame", "wood", "tile", "cladding", "stone", "hedge", "paving", "metal"].map((k) => [
            k,
            css.getPropertyValue(`--scene-${k}`).trim(),
          ]),
        ),
      );
    };
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-palette"] });
    return () => obs.disconnect();
  }, []);
  return palette;
}

function FloorMaterial({
  colour,
  tile,
  sharedTexture,
}: {
  colour: string;
  tile: boolean;
  sharedTexture?: CanvasTexture;
}) {
  const { gl } = useThree();
  const ownedTexture = useMemo(() => {
    if (sharedTexture) return null;
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    return tile ? createArchitecturalTileTexture(colour, maxAniso) : createWoodPlankTexture(colour, maxAniso);
  }, [colour, tile, gl, sharedTexture]);
  useEffect(() => () => ownedTexture?.dispose(), [ownedTexture]);
  return (
    <meshStandardMaterial
      map={sharedTexture ?? ownedTexture}
      roughness={tile ? 0.34 : 0.56}
      metalness={tile ? 0.06 : 0.02}
    />
  );
}

function PlasterWallMaterial({
  colour,
  sharedTexture,
}: {
  colour: string;
  sharedTexture?: CanvasTexture;
}) {
  const { gl } = useThree();
  const ownedTexture = useMemo(() => {
    if (sharedTexture) return null;
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    return createPlasterTexture(colour, maxAniso);
  }, [colour, gl, sharedTexture]);
  useEffect(() => () => ownedTexture?.dispose(), [ownedTexture]);
  return <meshStandardMaterial map={sharedTexture ?? ownedTexture} color="#ffffff" roughness={0.84} />;
}

function TwilightSkyDome({ floors }: { floors: number }) {
  const texture = useMemo(() => createTwilightSkyTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  const radius = Math.max(95, floors * H * 4.2);
  return (
    <mesh scale={[radius, radius, radius]}>
      <sphereGeometry args={[1, 48, 32]} />
      <meshBasicMaterial map={texture} side={BackSide} fog={false} />
    </mesh>
  );
}

function StudioGroundShadow({ width, depth }: { width: number; depth: number }) {
  const texture = useMemo(() => createStudioShadowTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, -0.02, 0]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[width * 1.85, depth * 1.85]} />
      <meshBasicMaterial map={texture} transparent opacity={0.68} depthWrite={false} />
    </mesh>
  );
}

/** Architectural wall segment with structural lintel, tall glazed openings, mullions,
 * clean cutaway section caps, and framed interior doors. */
function WallSegment({
  w,
  height,
  colour,
  wallTexture,
  cut,
  showHeaders,
  palette,
  twilight,
  doorWindowDesign = "anodized_aluminum",
}: {
  w: WallEdge;
  height: number;
  colour: string;
  wallTexture?: CanvasTexture;
  cut: boolean;
  showHeaders: boolean;
  palette: Record<string, string>;
  twilight: boolean;
  doorWindowDesign?: Finishes["doorWindowDesign"];
}) {
  const opening = w.length > 1.75;
  const gap = opening ? Math.min(w.exterior ? 1.65 : 0.92, w.length * 0.48) : 0;
  const frameColor =
    doorWindowDesign === "timber_louvre"
      ? "#8a5a32"
      : doorWindowDesign === "upvc_double_glazed"
        ? "#e8ecf0"
        : palette["metal"] || "#22262c";
  const woodColor =
    doorWindowDesign === "timber_louvre"
      ? "#8a5a32"
      : doorWindowDesign === "upvc_double_glazed"
        ? "#d9dde2"
        : palette["wood"] || "#b99a77";
  const stoneColor = palette["stone"] || "#3d4246";
  const glassColor = palette["window"] || "#b4dbe3";

  const piece = (length: number, y: number, h: number, offset = 0, c = colour, thick = T) => (
    <mesh position={[w.x + (w.axis === "x" ? offset : 0), y, w.z + (w.axis === "z" ? offset : 0)]} castShadow receiveShadow>
      <boxGeometry args={[w.axis === "x" ? length : thick, h, w.axis === "z" ? length : thick]} />
      {c === colour ? (
        <PlasterWallMaterial colour={c} sharedTexture={wallTexture} />
      ) : (
        <meshStandardMaterial color={c} roughness={0.82} />
      )}
    </mesh>
  );

  // Crisp dark architectural section-cut top cap on cutaway walls for clear plan readability
  const capStrip = (length: number, offset = 0) =>
    cut ? (
      <mesh position={[w.x + (w.axis === "x" ? offset : 0), height + 0.15, w.z + (w.axis === "z" ? offset : 0)]}>
        <boxGeometry args={[w.axis === "x" ? length : T + 0.015, 0.032, w.axis === "z" ? length : T + 0.015]} />
        <meshStandardMaterial color="#1f293b" roughness={0.45} metalness={0.08} />
      </mesh>
    ) : null;

  if (!opening) {
    return (
      <group>
        {piece(w.length, height / 2 + 0.14, height)}
        {capStrip(w.length)}
      </group>
    );
  }

  const glassTop = Math.min(2.14, height + 0.1);
  const glassBottom = 0.62;
  const glassH = Math.max(0.2, glassTop - glassBottom);
  const glassCenterY = (glassTop + glassBottom) / 2;

  return (
    <group>
      {/* Left & right solid wall piers */}
      {[-1, 1].map((side) => {
        const pierLen = (w.length - gap) / 2;
        const pierOffset = (side * (w.length + gap)) / 4;
        return (
          <group key={side}>
            {piece(pierLen, height / 2 + 0.14, height, pierOffset)}
            {capStrip(pierLen, pierOffset)}
          </group>
        );
      })}

      {/* Exterior tall modern architectural window assembly */}
      {w.exterior && (
        <>
          {piece(gap, 0.38, 0.48)}
          {piece(gap + 0.08, 0.62, 0.05, 0, stoneColor, T + 0.06)}
          {height > 1 && (
            <>
              <mesh position={[w.x, glassCenterY, w.z]}>
                <boxGeometry args={[w.axis === "x" ? gap - 0.06 : 0.035, glassH, w.axis === "z" ? gap - 0.06 : 0.035]} />
                <meshPhysicalMaterial
                  color={twilight && !cut ? "#ffdca8" : glassColor}
                  transparent
                  opacity={twilight && !cut ? 0.5 : 0.32}
                  roughness={0.08}
                  metalness={0.12}
                  clearcoat={1}
                  emissive={twilight && !cut ? "#ffbb66" : "#000000"}
                  emissiveIntensity={twilight && !cut ? 0.85 : 0}
                />
              </mesh>
              {piece(gap, glassBottom + 0.025, 0.05, 0, frameColor, T + 0.02)}
              {piece(gap, glassTop - 0.02, 0.05, 0, frameColor, T + 0.02)}
              {[-gap / 2 + 0.03, 0, gap / 2 - 0.03].map((mullionOffset, idx) => (
                <group key={idx}>{piece(0.045, glassCenterY, glassH, mullionOffset, frameColor, 0.09)}</group>
              ))}
              {showHeaders && height > 2.4 && (
                <>
                  {piece(gap + 0.1, 2.24, 0.11, 0, stoneColor, T + 0.02)}
                  {piece(gap, 2.64, 0.68)}
                </>
              )}
            </>
          )}
        </>
      )}

      {/* Interior doorway assembly */}
      {!w.exterior && height > 1 && (
        <>
          {showHeaders && piece(gap, 2.64, 0.68)}
          {piece(gap + 0.06, Math.min(2.22, height + 0.09), 0.06, 0, woodColor, T + 0.03)}
          {[-gap / 2 + 0.03, gap / 2 - 0.03].map((jambOffset, idx) => (
            <group key={idx}>
              {piece(0.055, Math.min(height, 2.08) / 2 + 0.14, Math.min(height, 2.08), jambOffset, woodColor, T + 0.03)}
            </group>
          ))}
          {!cut && piece(gap - 0.08, 1.18, 2.04, 0, woodColor, 0.05)}
        </>
      )}
    </group>
  );
}

/** Full architectural ceiling treatment + perimeter skirting trim shown in Inside room perspective. */
function InteriorCeilingAndTrim({
  room,
  finishes,
  twilight,
}: {
  room: Room;
  finishes: Finishes;
  twilight: boolean;
}) {
  const ceilingStyle = finishes.ceilingDesign ?? "recessed_cove";
  const lightingStyle = finishes.lightingDesign ?? "warm_cove";
  const lightTint = lightingStyle === "daylight_led" ? "#e6f2ff" : "#ffcb7d";
  const glow = twilight ? 1.45 : 0.65;
  const cx = room.x + room.w / 2;
  const cz = room.y + room.h / 2;
  const rw = Math.max(0.6, room.w - 0.14);
  const rh = Math.max(0.6, room.h - 0.14);
  const ceilY = H - 0.04;
  const trimColor = finishes.furnitureStyle === "tropical_teak" ? "#6d4526" : "#3a3f46";

  const slatCount = ceilingStyle === "timber_slats" ? Math.max(4, Math.min(10, Math.floor(rh / 0.42))) : 0;

  return (
    <group>
      {/* Main architectural ceiling plane */}
      <mesh position={[cx, ceilY, cz]} receiveShadow>
        <boxGeometry args={[rw, 0.08, rh]} />
        <meshStandardMaterial
          color={ceilingStyle === "exposed_concrete" ? "#8b9096" : "#f4f1ea"}
          roughness={ceilingStyle === "exposed_concrete" ? 0.92 : 0.72}
        />
      </mesh>

      {/* Recessed LED cove coffer perimeter */}
      {ceilingStyle === "recessed_cove" && (
        <group position={[cx, H - 0.14, cz]}>
          <mesh>
            <boxGeometry args={[Math.max(0.3, rw - 0.52), 0.08, Math.max(0.3, rh - 0.52)]} />
            <meshStandardMaterial color="#f8f6f0" roughness={0.65} />
          </mesh>
          {/* Continuous glowing linear cove ribbon */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[0, 0.045, (side * Math.max(0.24, rh - 0.48)) / 2]}>
                <boxGeometry args={[Math.max(0.28, rw - 0.48), 0.025, 0.04]} />
                <meshStandardMaterial color="#fff6e6" emissive={lightTint} emissiveIntensity={glow} />
              </mesh>
              <mesh position={[(side * Math.max(0.24, rw - 0.48)) / 2, 0.045, 0]}>
                <boxGeometry args={[0.04, 0.025, Math.max(0.28, rh - 0.48)]} />
                <meshStandardMaterial color="#fff6e6" emissive={lightTint} emissiveIntensity={glow} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Tropical timber slat acoustic ceiling */}
      {ceilingStyle === "timber_slats" && (
        <group position={[cx, H - 0.1, cz]}>
          {Array.from({ length: slatCount }, (_, idx) => {
            const zOff = -rh / 2 + 0.25 + (idx / Math.max(1, slatCount - 1)) * Math.max(0.2, rh - 0.5);
            return (
              <mesh key={idx} position={[0, 0, zOff]} castShadow>
                <boxGeometry args={[rw - 0.22, 0.045, 0.085]} />
                <meshStandardMaterial color="#8c5933" roughness={0.58} />
              </mesh>
            );
          })}
          <mesh position={[0, -0.025, 0]}>
            <boxGeometry args={[rw * 0.55, 0.02, 0.06]} />
            <meshStandardMaterial color="#fff6e6" emissive={lightTint} emissiveIntensity={glow * 0.9} />
          </mesh>
        </group>
      )}

      {/* Exposed concrete dark track rail & directional spotlights */}
      {ceilingStyle === "exposed_concrete" && (
        <group position={[cx, H - 0.11, cz]}>
          <mesh>
            <boxGeometry args={[rw * 0.62, 0.04, 0.06]} />
            <meshStandardMaterial color="#1f2329" roughness={0.4} metalness={0.7} />
          </mesh>
          {[-rw * 0.22, 0, rw * 0.22].map((sx, idx) => (
            <group key={idx} position={[sx, -0.07, 0]}>
              <mesh>
                <cylinderGeometry args={[0.04, 0.045, 0.1, 12]} />
                <meshStandardMaterial color="#1d2126" roughness={0.35} metalness={0.75} />
              </mesh>
              <mesh position={[0, -0.052, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.015, 12]} />
                <meshStandardMaterial color="#fff6e6" emissive={lightTint} emissiveIntensity={glow * 1.2} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Flush gypsum recessed architectural downlight discs */}
      {ceilingStyle === "flat_gypsum" && (
        <group position={[cx, H - 0.085, cz]}>
          {[
            [-rw * 0.24, -rh * 0.24],
            [rw * 0.24, -rh * 0.24],
            [-rw * 0.24, rh * 0.24],
            [rw * 0.24, rh * 0.24],
          ].map(([dx, dz], idx) => (
            <mesh key={idx} position={[dx, 0, dz]}>
              <cylinderGeometry args={[0.07, 0.07, 0.02, 16]} />
              <meshStandardMaterial color="#fff6e6" emissive={lightTint} emissiveIntensity={glow} />
            </mesh>
          ))}
        </group>
      )}

      {/* Subtle architectural baseboard/skirting trim where floor meets interior walls */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[cx, 0.22, cz + (side * (room.h - 0.18)) / 2]}>
            <boxGeometry args={[Math.max(0.2, room.w - 0.18), 0.08, 0.024]} />
            <meshStandardMaterial color={trimColor} roughness={0.55} />
          </mesh>
          <mesh position={[cx + (side * (room.w - 0.18)) / 2, 0.22, cz]}>
            <boxGeometry args={[0.024, 0.08, Math.max(0.2, room.h - 0.18)]} />
            <meshStandardMaterial color={trimColor} roughness={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function StrongRoof({
  fp,
  floors,
  finishes,
  palette,
  twilight,
  category,
}: {
  fp: Plan["footprint"];
  floors: number;
  finishes: Finishes;
  palette: Record<string, string>;
  twilight: boolean;
  category?: ProjectCategory;
}) {
  const styleSpec = resolveDesignStyle(finishes.designStyle, category);
  const styleId = styleSpec.id;
  const roofType = finishes.roofType;
  const roofColor = finishes.roof;
  const cx = fp.x + fp.w / 2;
  const cz = fp.y + fp.h / 2;
  const topY = floors * H;
  const slabColor = palette["slab"] || "#c4c8c4";
  const frameColor = palette["frame"] || "#fcfcfa";
  const stoneColor = palette["stone"] || "#3d4246";
  const woodColor = palette["wood"] || "#b99a77";
  const metalColor = palette["metal"] || "#262b31";
  const glassColor = palette["window"] || "#b4dbe3";
  const lampGlow = twilight ? 1.55 : 0.35;

  const brickTex = useMemo(() => createBrickTexture(styleSpec.palette.accentColor), [styleSpec.palette.accentColor]);
  useEffect(() => () => brickTex.dispose(), [brickTex]);

  // Steep A-frame gable extruded geometry along Z (for charcoal_gable_stone)
  const aFrameWingW = Math.max(2.6, fp.w * 0.54);
  const aFrameWingGeo = useMemo(() => {
    const half = aFrameWingW / 2 + 0.35;
    const peak = Math.max(2.2, Math.min(3.1, aFrameWingW * 0.56));
    const shape = new Shape();
    shape.moveTo(-half, 0);
    shape.lineTo(0, peak);
    shape.lineTo(half, 0);
    shape.lineTo(half - 0.18, 0);
    shape.lineTo(0, peak - 0.22);
    shape.lineTo(-half + 0.18, 0);
    shape.closePath();
    const geom = new ExtrudeGeometry(shape, { depth: fp.h + 0.5, bevelEnabled: false });
    geom.computeVertexNormals();
    return geom;
  }, [aFrameWingW, fp.h]);

  // Solid triangular gable infill + triangular glass dormer for charcoal_gable_stone
  const aFrameFillGeo = useMemo(() => {
    const half = aFrameWingW / 2 + 0.14;
    const peak = Math.max(2.05, Math.min(2.9, aFrameWingW * 0.53));
    const shape = new Shape();
    shape.moveTo(-half, 0);
    shape.lineTo(0, peak);
    shape.lineTo(half, 0);
    shape.closePath();
    const geom = new ExtrudeGeometry(shape, { depth: fp.h, bevelEnabled: false });
    geom.computeVertexNormals();
    return geom;
  }, [aFrameWingW, fp.h]);

  const aFrameGlassGeo = useMemo(() => {
    const half = aFrameWingW * 0.36;
    const peak = Math.max(1.45, Math.min(2.0, aFrameWingW * 0.36));
    const shape = new Shape();
    shape.moveTo(-half, 0.12);
    shape.lineTo(0, peak);
    shape.lineTo(half, 0.12);
    shape.closePath();
    const geom = new ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
    geom.computeVertexNormals();
    return geom;
  }, [aFrameWingW]);

  // Raised central clerestory gable roof geometry (classic_pavilion_carport)
  const turretW = Math.max(2.8, fp.w * 0.54);
  const turretRoofGeo = useMemo(() => {
    const half = turretW / 2 + 0.45;
    const peak = 1.35;
    const shape = new Shape();
    shape.moveTo(-half, 0);
    shape.lineTo(0, peak);
    shape.lineTo(half, 0);
    shape.closePath();
    const geom = new ExtrudeGeometry(shape, { depth: fp.h * 0.58 + 0.65, bevelEnabled: false });
    geom.computeVertexNormals();
    return geom;
  }, [turretW, fp.h]);

  // Classic Pavilion full-width crimson pitched gable roof across main house
  const classicMainRoofGeo = useMemo(() => {
    const half = (fp.w + 1.15) / 2;
    const peak = Math.max(1.65, Math.min(2.3, fp.w * 0.22));
    const shape = new Shape();
    shape.moveTo(-half, 0);
    shape.lineTo(0, peak);
    shape.lineTo(half, 0);
    shape.closePath();
    const geom = new ExtrudeGeometry(shape, { depth: fp.h + 1.15, bevelEnabled: false });
    geom.computeVertexNormals();
    return geom;
  }, [fp.w, fp.h]);

  useEffect(() => () => aFrameWingGeo.dispose(), [aFrameWingGeo]);
  useEffect(() => () => aFrameFillGeo.dispose(), [aFrameFillGeo]);
  useEffect(() => () => aFrameGlassGeo.dispose(), [aFrameGlassGeo]);
  useEffect(() => () => turretRoofGeo.dispose(), [turretRoofGeo]);
  useEffect(() => () => classicMainRoofGeo.dispose(), [classicMainRoofGeo]);

  // Design 1: Urban Brick Terrace rooftop tower + glass terrace + perforated white jaali screen
  if (styleId === "urban_brick_terrace" && roofType === "flat") {
    const pw = fp.w + 0.65;
    const ph = fp.h + 0.65;
    const towerW = Math.min(3.4, fp.w * 0.44);
    const towerX = fp.x + fp.w - towerW / 2 + 0.1;
    const terraceW = Math.max(2.2, fp.w - towerW - 0.15);
    const terraceX = fp.x + terraceW / 2;

    return (
      <group>
        <mesh position={[cx, topY + 0.14, cz]} castShadow receiveShadow>
          <boxGeometry args={[pw, 0.24, ph]} />
          <meshStandardMaterial color={roofColor} roughness={0.85} />
        </mesh>

        {/* Left glass-balustrade roof terrace + potted plants */}
        <mesh position={[terraceX, topY + 0.68, fp.y - 0.15]}>
          <boxGeometry args={[terraceW, 0.88, 0.04]} />
          <meshPhysicalMaterial color={glassColor} transparent opacity={0.35} roughness={0.05} metalness={0.14} clearcoat={1} />
        </mesh>
        <mesh position={[terraceX, topY + 1.13, fp.y - 0.15]} castShadow>
          <boxGeometry args={[terraceW + 0.08, 0.05, 0.07]} />
          <meshStandardMaterial color={metalColor} roughness={0.3} metalness={0.8} />
        </mesh>
        {[-terraceW * 0.25, terraceW * 0.22].map((px, i) => (
          <mesh key={i} position={[terraceX + px, topY + 0.56, fp.y + 0.3]} castShadow>
            <dodecahedronGeometry args={[0.28, 1]} />
            <meshStandardMaterial color="#3c7336" roughness={0.9} />
          </mesh>
        ))}

        {/* Right tall textured red-brick parapet tower framing illuminated white jaali screen */}
        <group position={[towerX, topY + 0.24, fp.y + 0.22]}>
          {/* Left & Right brick piers */}
          <mesh position={[-towerW * 0.34, 1.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[towerW * 0.28, 2.76, 0.34]} />
            <meshStandardMaterial map={brickTex} color="#ffffff" roughness={0.85} />
          </mesh>
          <mesh position={[towerW * 0.18, 1.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[towerW * 0.26, 2.76, 0.34]} />
            <meshStandardMaterial map={brickTex} color="#ffffff" roughness={0.85} />
          </mesh>
          {/* Side grey wall return & overhanging roof visor */}
          <mesh position={[towerW * 0.46, 1.48, 0.5]} castShadow>
            <boxGeometry args={[0.18, 2.95, 1.35]} />
            <meshStandardMaterial color={styleSpec.palette.secondaryColor} roughness={0.78} />
          </mesh>
          <mesh position={[0, 2.86, 0.32]} castShadow>
            <boxGeometry args={[towerW + 0.55, 0.18, 1.65]} />
            <meshStandardMaterial color={roofColor} roughness={0.72} />
          </mesh>
          {/* Warm wall sconce on right brick pier */}
          <mesh position={[towerW * 0.18, 1.55, -0.2]}>
            <boxGeometry args={[0.14, 0.2, 0.06]} />
            <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={lampGlow} />
          </mesh>
          {/* White geometric jaali screen between brick piers */}
          <mesh position={[-towerW * 0.08, 1.35, 0.02]}>
            <boxGeometry args={[towerW * 0.52, 2.45, 0.08]} />
            <meshStandardMaterial color={styleSpec.palette.jaaliColor} roughness={0.55} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} position={[-towerW * 0.08, 0.35 + i * 0.38, -0.02]}>
              <boxGeometry args={[towerW * 0.48, 0.05, 0.04]} />
              <meshStandardMaterial color={roofColor} roughness={0.6} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }

  // Design 2: Tropical Sloped Carport rooftop terrace with black vertical picket railings + stair bulkhead
  if (styleId === "tropical_sloped_carport" && roofType === "flat") {
    const deckW = fp.w * 0.68;
    const deckX = fp.x + fp.w - deckW / 2;
    const railCount = Math.max(8, Math.floor(deckW / 0.28));
    return (
      <group>
        <mesh position={[cx, topY + 0.12, cz]} castShadow receiveShadow>
          <boxGeometry args={[fp.w + 0.35, 0.22, fp.h + 0.35]} />
          <meshStandardMaterial color={frameColor} roughness={0.72} />
        </mesh>
        {/* Black horizontal top & bottom rails (front & right rooftop wrap) */}
        <mesh position={[deckX, topY + 1.18, fp.y - 0.05]} castShadow>
          <boxGeometry args={[deckW, 0.06, 0.06]} />
          <meshStandardMaterial color={styleSpec.palette.jaaliColor} roughness={0.35} metalness={0.85} />
        </mesh>
        <mesh position={[deckX, topY + 0.3, fp.y - 0.05]} castShadow>
          <boxGeometry args={[deckW, 0.05, 0.05]} />
          <meshStandardMaterial color={styleSpec.palette.jaaliColor} roughness={0.35} metalness={0.85} />
        </mesh>
        <mesh position={[fp.x + fp.w + 0.06, topY + 1.18, cz - fp.h * 0.15]} castShadow>
          <boxGeometry args={[0.06, 0.06, fp.h * 0.7]} />
          <meshStandardMaterial color={styleSpec.palette.jaaliColor} roughness={0.35} metalness={0.85} />
        </mesh>
        {/* Vertical black steel pickets */}
        {Array.from({ length: railCount }, (_, i) => (
          <mesh
            key={i}
            position={[deckX - deckW / 2 + 0.08 + (i * (deckW - 0.16)) / Math.max(1, railCount - 1), topY + 0.74, fp.y - 0.05]}
          >
            <boxGeometry args={[0.04, 0.9, 0.04]} />
            <meshStandardMaterial color={styleSpec.palette.jaaliColor} roughness={0.35} metalness={0.85} />
          </mesh>
        ))}
        {/* Roof stairwell bulkhead behind terrace */}
        <mesh position={[fp.x + fp.w * 0.25, topY + 0.95, fp.y + fp.h * 0.6]} castShadow>
          <boxGeometry args={[2.0, 1.65, 2.2]} />
          <meshStandardMaterial color={frameColor} roughness={0.75} />
        </mesh>
      </group>
    );
  }

  // Design 3: Charcoal Gable & Stone steep dark A-frame gable wing + triangular glass dormer + pergola deck
  if (styleId === "charcoal_gable_stone") {
    const rightGableX = fp.x + fp.w - aFrameWingW / 2 + 0.1;
    const leftDeckW = Math.max(2.2, fp.w - aFrameWingW - 0.1);
    const leftDeckX = fp.x + leftDeckW / 2;

    return (
      <group>
        {/* Left wing deck slab only (no overlap into gable wing) */}
        <mesh position={[leftDeckX, topY + 0.1, cz]} castShadow receiveShadow>
          <boxGeometry args={[leftDeckW + 0.2, 0.2, fp.h + 0.35]} />
          <meshStandardMaterial color={styleSpec.palette.secondaryColor} roughness={0.78} />
        </mesh>

        {/* Left wing open steel roof pergola (4 posts, tucked below A-frame peak) */}
        <group position={[leftDeckX, topY + 0.2, fp.y + fp.h * 0.45]}>
          {[
            [-leftDeckW * 0.38, -fp.h * 0.34],
            [leftDeckW * 0.38, -fp.h * 0.34],
            [-leftDeckW * 0.38, fp.h * 0.34],
            [leftDeckW * 0.38, fp.h * 0.34],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 0.85, pz]} castShadow>
              <boxGeometry args={[0.14, 1.7, 0.14]} />
              <meshStandardMaterial color={metalColor} roughness={0.35} metalness={0.8} />
            </mesh>
          ))}
          <mesh position={[0, 0.28, -fp.h * 0.36]} castShadow>
            <boxGeometry args={[leftDeckW * 0.88, 0.32, 0.18]} />
            <meshStandardMaterial color="#3c7336" roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.72, 0]} castShadow>
            <boxGeometry args={[leftDeckW + 0.28, 0.14, fp.h * 0.78]} />
            <meshStandardMaterial color={styleSpec.palette.secondaryColor} roughness={0.65} />
          </mesh>
        </group>

        {/* Right wing steep charcoal A-frame gable shell */}
        <mesh position={[rightGableX, topY + 0.18, fp.y - 0.35]} geometry={aFrameWingGeo} castShadow receiveShadow>
          <meshStandardMaterial color={roofColor} roughness={0.62} metalness={0.25} />
        </mesh>
        {/* Warm teak ceiling lining recessed inside the gable */}
        <mesh position={[rightGableX, topY + 0.18, fp.y - 0.08]} geometry={aFrameFillGeo} castShadow receiveShadow>
          <meshStandardMaterial color={styleSpec.palette.timberColor} roughness={0.72} />
        </mesh>
        {/* Proud glowing triangular glazed gable dormer window set cleanly at front gable face */}
        <mesh position={[rightGableX, topY + 0.22, fp.y - 0.18]} geometry={aFrameGlassGeo}>
          <meshPhysicalMaterial
            color={twilight ? "#ffdca8" : glassColor}
            transparent
            opacity={twilight ? 0.68 : 0.45}
            emissive={twilight ? "#ffbb66" : "#000000"}
            emissiveIntensity={twilight ? 1.1 : 0}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>
        {[-0.45, 0.45].map((mx, i) => (
          <mesh key={i} position={[rightGableX + mx, topY + 0.92, fp.y - 0.19]}>
            <boxGeometry args={[0.06, 1.1, 0.08]} />
            <meshStandardMaterial color={metalColor} roughness={0.4} metalness={0.7} />
          </mesh>
        ))}
      </group>
    );
  }

  // Design 4: Classic Pavilion Carport full crimson terracotta roof + raised central 3-slit clerestory turret
  if (styleId === "classic_pavilion_carport") {
    return (
      <group>
        {/* Crisp white fascia eaves apron flush beneath crimson roof */}
        <mesh position={[cx, topY + 0.16, cz]} castShadow>
          <boxGeometry args={[fp.w + 1.18, 0.16, fp.h + 1.18]} />
          <meshStandardMaterial color="#ffffff" roughness={0.65} />
        </mesh>
        {/* Full-span crimson terracotta primary pitched roof flush to fascia */}
        <mesh position={[cx, topY + 0.22, fp.y - 0.58]} geometry={classicMainRoofGeo} castShadow receiveShadow>
          <meshStandardMaterial color={roofColor} roughness={0.65} />
        </mesh>
        {/* Raised central white clerestory turret with 3 narrow vertical slit windows */}
        <group position={[cx, topY + 1.05, cz - 0.25]}>
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <boxGeometry args={[turretW, 1.44, fp.h * 0.58]} />
            <meshStandardMaterial color="#ffffff" roughness={0.78} />
          </mesh>
          {/* 3 vertical dark mahogany/lit slit windows facing front */}
          {[-turretW * 0.24, 0, turretW * 0.24].map((wx, i) => (
            <mesh key={i} position={[wx, 0.78 + (i === 1 ? 0.16 : 0), -fp.h * 0.29 - 0.03]}>
              <boxGeometry args={[0.2, 0.52, 0.06]} />
              <meshStandardMaterial
                color={styleSpec.palette.timberColor}
                emissive={twilight ? "#ffbb66" : "#000000"}
                emissiveIntensity={twilight ? 0.95 : 0}
              />
            </mesh>
          ))}
          {/* Crimson gable crown on clerestory turret */}
          <mesh position={[0, 1.42, -fp.h * 0.29 - 0.32]} geometry={turretRoofGeo} castShadow receiveShadow>
            <meshStandardMaterial color={roofColor} roughness={0.65} />
          </mesh>
        </group>
      </group>
    );
  }

  // Apartment Design A: Cantilevered dark charcoal fascia + open white slatted rooftop pergola + terrace glass railing
  if (styleId === "apt_curved_terrace") {
    const pw = fp.w + 0.85;
    const ph = fp.h + 0.85;
    const pergolaW = Math.max(2.6, fp.w * 0.52);
    const pergolaX = fp.x + fp.w * 0.42;
    const slatCount = Math.max(7, Math.round(pergolaW / 0.45));
    return (
      <group>
        {/* Main concrete roof slab with crisp white fascia overhang */}
        <mesh position={[cx, topY + 0.12, cz]} castShadow receiveShadow>
          <boxGeometry args={[pw, 0.24, ph]} />
          <meshStandardMaterial color={frameColor} roughness={0.58} />
        </mesh>
        {/* Rooftop terrace frameless glass parapet along front edge */}
        <mesh position={[cx, topY + 0.66, fp.y - 0.35]}>
          <boxGeometry args={[pw - 0.4, 0.92, 0.04]} />
          <meshPhysicalMaterial color={glassColor} transparent opacity={0.34} roughness={0.05} metalness={0.14} clearcoat={1} />
        </mesh>
        <mesh position={[cx, topY + 1.13, fp.y - 0.35]} castShadow>
          <boxGeometry args={[pw - 0.36, 0.05, 0.06]} />
          <meshStandardMaterial color={metalColor} roughness={0.3} metalness={0.85} />
        </mesh>
        {/* Cantilevered Dark Charcoal Perimeter Canopy Fascia Crown rising 2.1m above roof deck */}
        <mesh position={[cx, topY + 2.15, fp.y - 0.42]} castShadow>
          <boxGeometry args={[pw + 0.25, 0.22, 0.38]} />
          <meshStandardMaterial color={roofColor} roughness={0.55} />
        </mesh>
        <mesh position={[fp.x - 0.25, topY + 2.15, cz]} castShadow>
          <boxGeometry args={[0.36, 0.22, ph]} />
          <meshStandardMaterial color={roofColor} roughness={0.55} />
        </mesh>
        <mesh position={[fp.x + fp.w + 0.25, topY + 2.15, cz]} castShadow>
          <boxGeometry args={[0.36, 0.22, ph]} />
          <meshStandardMaterial color={roofColor} roughness={0.55} />
        </mesh>
        {/* White Underside Canopy Frame + Open Horizontal Slatted Pergola Louvers */}
        <mesh position={[pergolaX, topY + 2.02, fp.y + 0.65]} castShadow>
          <boxGeometry args={[pergolaW + 0.4, 0.1, 2.35]} />
          <meshStandardMaterial color={frameColor} roughness={0.52} />
        </mesh>
        {Array.from({ length: slatCount }, (_, i) => {
          const sx = pergolaX - pergolaW / 2 + (i * pergolaW) / Math.max(1, slatCount - 1);
          return (
            <mesh key={i} position={[sx, topY + 2.12, fp.y + 0.55]} castShadow>
              <boxGeometry args={[0.09, 0.16, 2.1]} />
              <meshStandardMaterial color="#e5e4df" roughness={0.55} />
            </mesh>
          );
        })}
        {/* Warm linear LED crown strip lighting */}
        <mesh position={[pergolaX, topY + 1.96, fp.y - 0.2]}>
          <boxGeometry args={[pergolaW * 0.85, 0.04, 0.08]} />
          <meshStandardMaterial color="#fff3dc" emissive="#ffd180" emissiveIntensity={lampGlow} />
        </mesh>
      </group>
    );
  }

  // Apartment Design B: Crisp overhanging white roof cornice + recessed dark charcoal penthouse/stairhead box
  if (styleId === "apt_cantilever_jaali") {
    const pw = fp.w + 0.72;
    const ph = fp.h + 0.72;
    return (
      <group>
        <mesh position={[cx, topY + 0.12, cz]} castShadow receiveShadow>
          <boxGeometry args={[pw, 0.24, ph]} />
          <meshStandardMaterial color={frameColor} roughness={0.52} />
        </mesh>
        <mesh position={[cx, topY + 0.36, cz]} castShadow receiveShadow>
          <boxGeometry args={[fp.w + 0.32, 0.24, fp.h + 0.32]} />
          <meshStandardMaterial color={roofColor} roughness={0.72} />
        </mesh>
        {/* Recessed charcoal rooftop stair/elevator bulkhead & rooftop parapet screen */}
        <mesh position={[cx, topY + 0.88, cz + 0.25]} castShadow receiveShadow>
          <boxGeometry args={[fp.w * 0.66, 0.84, fp.h * 0.58]} />
          <meshStandardMaterial color={roofColor} roughness={0.74} />
        </mesh>
        <mesh position={[cx, topY + 1.34, cz + 0.25]} castShadow>
          <boxGeometry args={[fp.w * 0.7, 0.1, fp.h * 0.62]} />
          <meshStandardMaterial color="#b4b7bd" roughness={0.5} />
        </mesh>
      </group>
    );
  }

  // Apartment Design C: Stepped Emerald-Charcoal Rooftop Penthouse Towers + Ice-White Sky Portal Frames
  if (styleId === "apt_forest_cubic") {
    const emerald = styleSpec.palette.accentColor;
    const iceWhite = styleSpec.palette.jaaliColor;
    const pw = fp.w + 0.65;
    const ph = fp.h + 0.65;
    return (
      <group>
        <mesh position={[cx, topY + 0.12, cz]} castShadow receiveShadow>
          <boxGeometry args={[pw, 0.24, ph]} />
          <meshStandardMaterial color={emerald} roughness={0.75} />
        </mesh>
        {/* Stepped emerald mechanical & stair core towers along skyline */}
        <mesh position={[fp.x + fp.w * 0.28, topY + 0.78, cz + 0.25]} castShadow receiveShadow>
          <boxGeometry args={[fp.w * 0.34, 1.15, fp.h * 0.52]} />
          <meshStandardMaterial color={emerald} roughness={0.78} />
        </mesh>
        <mesh position={[fp.x + fp.w * 0.72, topY + 0.65, cz + 0.1]} castShadow receiveShadow>
          <boxGeometry args={[fp.w * 0.3, 0.92, fp.h * 0.58]} />
          <meshStandardMaterial color={emerald} roughness={0.78} />
        </mesh>
        {/* Open sky-white rooftop pergola frame crown */}
        <mesh position={[fp.x + fp.w * 0.44, topY + 1.32, fp.y - 0.18]} castShadow>
          <boxGeometry args={[fp.w * 0.32, 0.16, 0.85]} />
          <meshStandardMaterial color={iceWhite} roughness={0.52} />
        </mesh>
        <mesh position={[fp.x + fp.w * 0.44 - fp.w * 0.14, topY + 0.78, fp.y - 0.18]} castShadow>
          <boxGeometry args={[0.18, 1.08, 0.85]} />
          <meshStandardMaterial color={iceWhite} roughness={0.52} />
        </mesh>
        <mesh position={[fp.x + fp.w * 0.44 + fp.w * 0.14, topY + 0.78, fp.y - 0.18]} castShadow>
          <boxGeometry args={[0.18, 1.08, 0.85]} />
          <meshStandardMaterial color={iceWhite} roughness={0.52} />
        </mesh>
      </group>
    );
  }

  // Apartment Design D: Stepped White Penthouse Frame + Angled Diagonal Pergola Louver Canopy
  if (styleId === "apt_stepped_pergola") {
    const crispWhite = styleSpec.palette.secondaryColor;
    const gapW = Math.max(0.9, fp.w * 0.1);
    const portalW = (fp.w - gapW * 2) / 3;
    const rightBx = fp.x + 2 * (portalW + gapW) + portalW / 2;
    const louverCount = 6;

    return (
      <group>
        {/* Flat recessed dark terrace deck */}
        <mesh position={[cx, topY + 0.1, cz]} castShadow receiveShadow>
          <boxGeometry args={[fp.w + 0.35, 0.2, fp.h + 0.35]} />
          <meshStandardMaterial color={roofColor} roughness={0.72} />
        </mesh>
        {/* Tallest Right Penthouse Portal Crown Frame rising above slab */}
        <mesh position={[rightBx - portalW / 2 + 0.1, topY + 0.78, fp.y - 0.42]} castShadow>
          <boxGeometry args={[0.22, 1.45, 1.1]} />
          <meshStandardMaterial color={crispWhite} roughness={0.48} />
        </mesh>
        <mesh position={[rightBx + portalW / 2 - 0.1, topY + 1.15, fp.y - 0.42]} castShadow>
          <boxGeometry args={[0.22, 2.2, 1.1]} />
          <meshStandardMaterial color={crispWhite} roughness={0.48} />
        </mesh>
        {/* Diagonal Sloped Pergola Roof Beam + Louvers matching image_357ac7f5.png */}
        <group position={[rightBx, topY + 1.82, fp.y - 0.42]} rotation-z={0.28}>
          <mesh castShadow>
            <boxGeometry args={[portalW + 0.25, 0.18, 1.15]} />
            <meshStandardMaterial color={crispWhite} roughness={0.48} />
          </mesh>
          {Array.from({ length: louverCount }, (_, li) => {
            const lx = -portalW * 0.36 + (li * portalW * 0.72) / Math.max(1, louverCount - 1);
            return (
              <mesh key={li} position={[lx, 0.04, 0.12]} castShadow>
                <boxGeometry args={[0.08, 0.12, 1.05]} />
                <meshStandardMaterial color="#e4e7ec" roughness={0.5} />
              </mesh>
            );
          })}
        </group>
      </group>
    );
  }

  // Fallback standard flat or pitched hip roof
  if (roofType === "flat") {
    const pw = fp.w + 0.65;
    const ph = fp.h + 0.65;
    const paraH = 0.78;
    const paraT = 0.2;
    return (
      <group>
        <mesh position={[cx, topY + 0.14, cz]} castShadow receiveShadow>
          <boxGeometry args={[pw, 0.24, ph]} />
          <meshStandardMaterial color={roofColor} roughness={0.85} />
        </mesh>
        <mesh position={[cx, topY + 0.26 + paraH / 2, cz - ph / 2 + paraT / 2]} castShadow receiveShadow>
          <boxGeometry args={[pw, paraH, paraT]} />
          <meshStandardMaterial color={frameColor} roughness={0.75} />
        </mesh>
        <mesh position={[cx, topY + 0.26 + paraH / 2, cz + ph / 2 - paraT / 2]} castShadow receiveShadow>
          <boxGeometry args={[pw, paraH, paraT]} />
          <meshStandardMaterial color={frameColor} roughness={0.75} />
        </mesh>
        <mesh position={[cx - pw / 2 + paraT / 2, topY + 0.26 + paraH / 2, cz]} castShadow receiveShadow>
          <boxGeometry args={[paraT, paraH, ph]} />
          <meshStandardMaterial color={frameColor} roughness={0.75} />
        </mesh>
        <mesh position={[cx + pw / 2 - paraT / 2, topY + 0.26 + paraH / 2, cz]} castShadow receiveShadow>
          <boxGeometry args={[paraT, paraH, ph]} />
          <meshStandardMaterial color={frameColor} roughness={0.75} />
        </mesh>
      </group>
    );
  }

  const overhang = 1.25;
  const roofH = Math.max(1.85, Math.min(2.8, Math.min(fp.w, fp.h) * 0.24));
  return (
    <group>
      <mesh position={[cx, topY + 0.1, cz]} castShadow receiveShadow>
        <boxGeometry args={[fp.w + 0.35, 0.2, fp.h + 0.35]} />
        <meshStandardMaterial color={slabColor} roughness={0.8} />
      </mesh>
      <mesh position={[cx, topY + 0.22, cz]} castShadow receiveShadow>
        <boxGeometry args={[fp.w + overhang, 0.08, fp.h + overhang]} />
        <meshStandardMaterial color={woodColor} roughness={0.75} />
      </mesh>
      <mesh position={[cx, topY + 0.29, cz]} castShadow>
        <boxGeometry args={[fp.w + overhang + 0.08, 0.12, fp.h + overhang + 0.08]} />
        <meshStandardMaterial color={stoneColor} roughness={0.65} />
      </mesh>
      <mesh
        position={[cx, topY + 0.34 + roofH / 2, cz]}
        rotation-y={Math.PI / 4}
        scale={[(fp.w + overhang) / Math.SQRT2, 1, (fp.h + overhang) / Math.SQRT2]}
        castShadow
        receiveShadow
      >
        <coneGeometry args={[1, roofH, 4]} />
        <meshStandardMaterial color={roofColor} roughness={0.82} />
      </mesh>
    </group>
  );
}

function CameraRig({
  plan,
  view,
  room,
  focusTick,
  reset,
  animate,
  softwareGl,
  ready,
}: {
  plan: Plan;
  view: View;
  room?: Room;
  focusTick: number;
  reset: number;
  animate: boolean;
  softwareGl: boolean;
  ready: () => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const fp = plan.footprint;
  const initializedRef = useRef(false);
  const prevViewRef = useRef<View>(view);
  const transitioningRef = useRef(false);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const cancel = () => {
      transitioningRef.current = false;
    };
    c.addEventListener("start", cancel);
    return () => {
      c.removeEventListener("start", cancel);
    };
  }, []);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const span = Math.max(fp.w, fp.h);
    const aspect = size.width / Math.max(1, size.height);
    const fit = Math.max(1, 1 / aspect);

    const nextFov = view === "room" ? 56 : 40;
    if (camera instanceof PerspectiveCamera && camera.fov !== nextFov) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    if (view === "room" && room) {
      const interiorCam = computeInsideRoomCamera(room, fp);
      _goalTarget.set(...interiorCam.target);
      _goalPos.set(...interiorCam.position);
    } else if (view === "cutaway" && focusTick > 0 && room) {
      const rx = room.x + room.w / 2 - fp.x - fp.w / 2;
      const rz = room.y + room.h / 2 - fp.y - fp.h / 2;
      _goalTarget.set(rx * 0.55, 0.65, rz * 0.55);
      _goalPos.set(rx * 0.55 + span * 0.52 * fit, span * 0.72 * fit, rz * 0.55 - span * 0.62 * fit);
    } else {
      const heightSpan = plan.floors * H * 0.9;
      const frameSpan = view === "exterior" ? Math.max(span, heightSpan) : span;
      _goalTarget.set(0, view === "exterior" ? (plan.floors * H) / 2.15 : 0.2, 0);
      const exteriorScale = view === "exterior" ? 1.48 + Math.min(plan.floors, 6) * 0.08 : 1.18;
      _goalPos.set(
        frameSpan * 0.74 * fit * exteriorScale,
        frameSpan * (view === "exterior" ? 0.5 : 0.98) * fit * exteriorScale,
        frameSpan * 0.92 * fit * exteriorScale * (view === "exterior" ? -1 : 1),
      );
    }

    const switchingToOrFromRoom = prevViewRef.current !== view && (prevViewRef.current === "room" || view === "room");
    prevViewRef.current = view;

    if (!initializedRef.current || switchingToOrFromRoom || camera.position.distanceTo(_goalPos) > 30) {
      initializedRef.current = true;
      c.target.copy(_goalTarget);
      camera.position.copy(_goalPos);
      camera.lookAt(c.target);
      c.update();
      transitioningRef.current = false;
    } else {
      transitioningRef.current = true;
    }
  }, [camera, fp, view, room, focusTick, reset, plan.floors, size.width, size.height]);

  const signalled = useRef(false);
  useFrame((_, delta) => {
    if (!signalled.current) {
      signalled.current = true;
      ready();
    }
    const c = controls.current;
    if (!c || !transitioningRef.current) return;
    const dt = Math.min(delta, 0.05);
    c.target.x = MathUtils.damp(c.target.x, _goalTarget.x, 5.2, dt);
    c.target.y = MathUtils.damp(c.target.y, _goalTarget.y, 5.2, dt);
    c.target.z = MathUtils.damp(c.target.z, _goalTarget.z, 5.2, dt);
    camera.position.x = MathUtils.damp(camera.position.x, _goalPos.x, 5.2, dt);
    camera.position.y = MathUtils.damp(camera.position.y, _goalPos.y, 5.2, dt);
    camera.position.z = MathUtils.damp(camera.position.z, _goalPos.z, 5.2, dt);
    c.update();
    if (camera.position.distanceToSquared(_goalPos) < 0.004 && c.target.distanceToSquared(_goalTarget) < 0.004) {
      camera.position.copy(_goalPos);
      c.target.copy(_goalTarget);
      c.update();
      transitioningRef.current = false;
    }
  });

  const roomOrbitMax = room ? Math.max(4.5, Math.hypot(room.w, room.h) * 0.95) : 12;

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={!softwareGl}
      dampingFactor={0.07}
      autoRotate={!softwareGl && animate && view !== "room"}
      autoRotateSpeed={0.45}
      minDistance={view === "room" ? 0.25 : 4.5}
      maxDistance={view === "room" ? roomOrbitMax : Math.max(90, plan.floors * H * 2.8)}
      maxPolarAngle={view === "room" ? Math.PI / 1.92 : Math.PI / 2.04}
    />
  );
}

function HouseStructure({
  plan,
  land,
  finishes,
  palette,
  walls,
  cut,
  view,
  activeFloor,
  isTwilight,
  category,
  onSelectRoom,
}: {
  plan: Plan;
  land: Land;
  finishes: Finishes;
  palette: Record<string, string>;
  walls: WallEdge[];
  cut: boolean;
  view: View;
  activeFloor: number;
  isTwilight: boolean;
  category?: ProjectCategory;
  onSelectRoom: (id: string) => void;
}) {
  const { gl } = useThree();
  const fp = plan.footprint;
  const maxAniso = gl.capabilities.getMaxAnisotropy();
  const resolvedStyleId = resolveDesignStyle(finishes.designStyle, category).id;
  const parkingFloors = category === "apartment" ? effectiveParkingFloors(plan.floors, plan.parkingFloors) : 1;
  const openGroundFront =
    !cut &&
    (resolvedStyleId === "apt_curved_terrace" ||
      resolvedStyleId === "apt_cantilever_jaali" ||
      resolvedStyleId === "apt_stepped_pergola");

  const woodFloorTex = useMemo(() => createWoodPlankTexture(finishes.floor, maxAniso), [finishes.floor, maxAniso]);
  const tileFloorTex = useMemo(() => createArchitecturalTileTexture(finishes.floor, maxAniso), [finishes.floor, maxAniso]);
  const extWallTex = useMemo(() => createPlasterTexture(finishes.wall, maxAniso), [finishes.wall, maxAniso]);
  const intWallTex = useMemo(
    () => createPlasterTexture(finishes.interiorWall ?? finishes.wall, maxAniso),
    [finishes.interiorWall, finishes.wall, maxAniso],
  );

  useEffect(() => () => woodFloorTex.dispose(), [woodFloorTex]);
  useEffect(() => () => tileFloorTex.dispose(), [tileFloorTex]);
  useEffect(() => () => extWallTex.dispose(), [extWallTex]);
  useEffect(() => () => intWallTex.dispose(), [intWallTex]);

  const corners: [number, number][] = [
    [fp.x + 0.06, fp.y + 0.06],
    [fp.x + fp.w - 0.06, fp.y + 0.06],
    [fp.x + 0.06, fp.y + fp.h - 0.06],
    [fp.x + fp.w - 0.06, fp.y + fp.h - 0.06],
  ];

  const floorsToRender = Array.from({ length: cut ? 1 : plan.floors }, (_, i) => (cut ? activeFloor : i));

  return (
    <group position={[-fp.x - fp.w / 2, 0, -fp.y - fp.h / 2]}>
      {/* Site Ground & Front Road */}
      {!cut && (
        <>
          <mesh position={[land.width / 2, -0.1, land.length / 2]} receiveShadow>
            <boxGeometry args={[land.width, 0.16, land.length]} />
            <meshStandardMaterial color={isTwilight ? "#18231b" : palette["ground"]} roughness={0.95} />
          </mesh>
          <mesh position={[land.width / 2, -0.12, -2.2]} receiveShadow>
            <boxGeometry args={[land.width + 6, 0.1, 4.4]} />
            <meshStandardMaterial color={isTwilight ? "#14181e" : palette["road"]} roughness={0.9} />
          </mesh>
          <mesh position={[fp.x + fp.w / 2, 0.01, fp.y + fp.h / 2]} receiveShadow>
            <boxGeometry args={[fp.w + 0.55, 0.24, fp.h + 0.55]} />
            <meshStandardMaterial color={palette["stone"] || "#3d4246"} roughness={0.88} />
          </mesh>
        </>
      )}

      {/* Storeys */}
      {floorsToRender.map((f) => {
        const showFurnitureOnFloor =
          finishes.furniture !== false && (cut || plan.floors <= 4 || f < 3 || f === plan.floors - 1);
        return (
          <group key={f} position={[0, cut ? 0 : f * H, 0]}>
            {/* Concrete Floor Slab & Section Edge */}
            <mesh position={[fp.x + fp.w / 2, 0.08, fp.y + fp.h / 2]} receiveShadow castShadow={cut}>
              <boxGeometry args={[fp.w + 0.34, 0.16, fp.h + 0.34]} />
              <meshStandardMaterial color={palette["slab"] || "#c4c8c4"} roughness={0.72} />
            </mesh>
            {/* Warm glowing interior ceiling light panels visible behind exterior glass */}
            {!cut && isTwilight && (
              <mesh position={[fp.x + fp.w / 2, H - 0.18, fp.y + fp.h / 2]}>
                <boxGeometry args={[Math.max(1, fp.w - 0.9), 0.04, Math.max(1, fp.h - 0.9)]} />
                <meshStandardMaterial color="#fff3dc" emissive="#ffc470" emissiveIntensity={1.65} />
              </mesh>
            )}
            {/* Corner Structural RCC Columns */}
            {!cut &&
              corners.map(([cx, cz], idx) => (
                <mesh key={idx} position={[cx, H / 2 + 0.08, cz]} castShadow receiveShadow>
                  <boxGeometry args={[0.26, H, 0.26]} />
                  <meshStandardMaterial color={finishes.wall} roughness={0.85} />
                </mesh>
              ))}
            {/* Interior Room Flooring & Realistic Furniture */}
            {plan.rooms
              .filter((r) => r.floor === f)
              .map((r) => {
                const isTile = finishes.floorMaterial === "tile" || ["bathroom", "attached_bath"].includes(r.type);
                return (
                  <group key={r.id}>
                    <mesh
                      position={[r.x + r.w / 2, 0.17, r.y + r.h / 2]}
                      receiveShadow
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRoom(r.id);
                      }}
                    >
                      <boxGeometry args={[Math.max(0.1, r.w - 0.03), 0.04, Math.max(0.1, r.h - 0.03)]} />
                      <FloorMaterial
                        colour={finishes.floor}
                        tile={isTile}
                        sharedTexture={isTile ? tileFloorTex : woodFloorTex}
                      />
                    </mesh>
                    {showFurnitureOnFloor && (
                      <FurnitureErrorBoundary>
                        <Suspense fallback={null}>
                          <HouseFurniture room={r} twilight={isTwilight} finishes={finishes} view={view} />
                        </Suspense>
                      </FurnitureErrorBoundary>
                    )}
                    {view === "room" && <InteriorCeilingAndTrim room={r} finishes={finishes} twilight={isTwilight} />}
                  </group>
                );
              })}
            {/* Cutaway Balconies with Clear Glass Railings */}
            {cut && <CutawayBalconyRailings plan={plan} floor={f} palette={palette} />}
            {/* Architectural Walls & Glazed Windows */}
            {walls
              .filter((w) => {
                if (w.floor !== f) return false;
                if (openGroundFront && f < parkingFloors && w.exterior && w.axis === "x" && Math.abs(w.z - fp.y) < 0.25) {
                  return false;
                }
                return true;
              })
              .map((w, i) => {
                const useExteriorTex = w.exterior && !cut;
                return (
                  <WallSegment
                    key={i}
                    w={w}
                    height={view === "cutaway" ? CUTAWAY_H : H - 0.1}
                    colour={useExteriorTex ? finishes.wall : finishes.interiorWall ?? finishes.wall}
                    wallTexture={useExteriorTex ? extWallTex : intWallTex}
                    cut={cut}
                    showHeaders={view !== "cutaway"}
                    palette={palette}
                    twilight={isTwilight}
                    doorWindowDesign={finishes.doorWindowDesign}
                  />
                );
              })}
          </group>
        );
      })}

      {!cut && <ModernFacade plan={plan} land={land} finishes={finishes} palette={palette} twilight={isTwilight} category={category} />}
      {!cut && <StrongRoof fp={fp} floors={plan.floors} finishes={finishes} palette={palette} twilight={isTwilight} category={category} />}
    </group>
  );
}

export function House3D({
  plan,
  land,
  finishes,
  compact = false,
  category,
}: {
  plan: Plan;
  land: Land;
  finishes: Finishes;
  compact?: boolean;
  category?: ProjectCategory;
}) {
  const { t } = useT();
  const [view, setView] = useState<View>("exterior");
  const [lighting, setLighting] = useState<LightingMode>("twilight");
  const [showPins, setShowPins] = useState(true);
  const [floor, setFloor] = useState(0);
  const [selected, setSelected] = useState("");
  const [focusTick, setFocusTick] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [reset, setReset] = useState(0);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [softwareGl, setSoftwareGl] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setSoftwareGl(detectSoftwareGl());
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(m.matches);
    sync();
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);

  const palette = useScenePalette();
  const fp = plan.footprint;
  const activeFloor = Math.min(floor, plan.floors - 1);
  const rooms = plan.rooms.filter((r) => r.floor === activeFloor);
  const room = rooms.find((r) => r.id === selected) ?? rooms.find((r) => r.type === "living") ?? rooms[0];
  const walls = useMemo(() => wallEdges(plan), [plan]);
  const hotspots = useMemo(
    () => roomHotspots(plan, activeFloor, view === "exterior", H, compact ? 3 : 4),
    [plan, activeFloor, view, compact],
  );
  const cut = view !== "exterior";
  const isTwilight = lighting === "twilight";

  const bgHex = isTwilight ? (cut ? "#070b12" : "#081224") : palette["background"] || "#edf2f0";

  const viewTabs = [
    ["cutaway", Layers, t("view_floorplan")],
    ["exterior", Home, t("view_exterior")],
    ["room", Eye, t("view_room")],
  ] as const;

  const shadowExtent = Math.max(24, plan.floors * 2.4);
  const fogDensity = cut ? 0.015 : Math.min(0.012, 0.36 / Math.max(24, plan.floors * H));

  const parkingFloors = category === "apartment" ? effectiveParkingFloors(plan.floors, plan.parkingFloors) : 1;

  // Primary warm interior point light centers (max 2 lights for crisp shadows & SwiftShader safety)
  const warmLightPositions = useMemo(() => {
    if (view === "room" && room) {
      return [[room.x + room.w / 2, H - 0.42, room.y + room.h / 2]] as [number, number, number][];
    }
    const targetRooms = plan.rooms
      .filter((r) => (cut ? r.floor === activeFloor : r.floor === 0 || r.floor === parkingFloors))
      .filter((r) => ["living", "master", "dining", "bedroom", "family"].includes(r.type));
    const picks = targetRooms.slice(0, 2);
    if (picks.length === 0) {
      return [[fp.x + fp.w / 2, 2.35, fp.y + fp.h / 2]] as [number, number, number][];
    }
    return picks.map((r) => [r.x + r.w / 2, (cut ? 0 : r.floor * H) + 2.2, r.y + r.h / 2] as [number, number, number]);
  }, [plan.rooms, cut, view, room, activeFloor, parkingFloors, fp.x, fp.y, fp.w, fp.h]);

  const activeStyle = resolveDesignStyle(finishes.designStyle, category);
  const finishLevelKey = normalizeFinishLevel(finishes.level);
  const activeTier = FINISH_TIERS[finishLevelKey];
  const interiorLightTint = finishes.lightingDesign === "daylight_led" ? "#eef6ff" : "#ffbe6b";

  const handleSelectHotspot = (roomId: string, hotspotFloor: number) => {
    setFloor(hotspotFloor);
    setSelected(roomId);
    if (view === "exterior") {
      setView("cutaway");
      setFocusTick((prev) => prev + 1);
    } else if (view === "cutaway") {
      setFocusTick((prev) => prev + 1);
    }
  };

  return (
    <section className="min-w-0">
      {!compact && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{t("home_3d")}</h2>
          <p className="text-xs text-muted-foreground">{t("click_window_hint")}</p>
        </div>
      )}
      <div
        className={`relative w-full overflow-hidden rounded-lg border bg-secondary ${
          compact ? "h-[330px] sm:h-[410px]" : "h-[440px] sm:h-[580px] lg:h-[620px]"
        }`}
        data-scene-ready={ready || undefined}
        data-design-style={activeStyle.id}
        data-view={view}
        data-floor={activeFloor}
        data-lighting={lighting}
      >
        {(palette["background"] || isTwilight) && (
          <Canvas
            shadows={!softwareGl}
            dpr={softwareGl ? 1 : [1, 1.5]}
            gl={{
              antialias: !softwareGl,
              powerPreference: "high-performance",
              toneMapping: ACESFilmicToneMapping,
              toneMappingExposure: view === "room" ? 1.24 : isTwilight ? (cut ? 1.18 : 1.08) : 1.06,
            }}
            camera={{ position: [15, 20, 15], fov: 40, far: Math.max(300, plan.floors * H * 6) }}
          >
            <color attach="background" args={[bgHex]} />
            <fogExp2 attach="fog" args={[bgHex, view === "room" ? 0.004 : fogDensity]} />
            {isTwilight && !cut && <TwilightSkyDome floors={plan.floors} />}

            <hemisphereLight
              args={
                isTwilight
                  ? ["#698fc8", "#1d2633", view === "room" ? 0.92 : cut ? 0.72 : 0.42]
                  : ["#dfefff", "#7c7264", view === "room" ? 1.08 : 0.95]
              }
            />
            <directionalLight
              position={isTwilight ? [-12, Math.max(18, plan.floors * 2.5), -10] : [-10, Math.max(20, plan.floors * 2.5), 10]}
              intensity={isTwilight ? (cut ? 1.18 : 0.78) : 2.1}
              color={isTwilight ? "#9ec0ff" : "#fff4e0"}
              castShadow={!softwareGl}
              shadow-mapSize={[1024, 1024]}
              shadow-camera-left={-shadowExtent}
              shadow-camera-right={shadowExtent}
              shadow-camera-top={shadowExtent}
              shadow-camera-bottom={-shadowExtent}
              shadow-bias={-0.0005}
              shadow-normalBias={0.02}
            />
            {(isTwilight || view === "room") &&
              warmLightPositions.map((pos, idx) => (
                <pointLight
                  key={idx}
                  position={[pos[0] - fp.x - fp.w / 2, pos[1], pos[2] - fp.y - fp.h / 2]}
                  color={interiorLightTint}
                  intensity={view === "room" ? 18 : cut ? 14 : 18}
                  distance={view === "room" ? 12 : 15}
                  decay={1.4}
                />
              ))}
            <StudioEnvironment />

            {/* Soft grounded studio shadow plane under floating cutaway diorama */}
            {cut && (
              <>
                <StudioGroundShadow width={fp.w} depth={fp.h} />
                <mesh position={[0, -0.035, 0]} rotation-x={-Math.PI / 2} receiveShadow>
                  <planeGeometry args={[120, 120]} />
                  <meshStandardMaterial color={isTwilight ? "#070b12" : "#dde3e0"} roughness={0.95} />
                </mesh>
              </>
            )}

            <HouseStructure
              plan={plan}
              land={land}
              finishes={finishes}
              palette={palette}
              walls={walls}
              cut={cut}
              view={view}
              activeFloor={activeFloor}
              isTwilight={isTwilight}
              category={category}
              onSelectRoom={setSelected}
            />

            {showPins && view !== "room" && hotspots.length > 0 && (
              <PinProjector
                hotspots={hotspots}
                offsetX={-fp.x - fp.w / 2}
                offsetZ={-fp.y - fp.h / 2}
                pinRefs={pinRefs}
              />
            )}

            <CameraRig
              plan={plan}
              view={view}
              room={room}
              focusTick={focusTick}
              reset={reset}
              animate={animate && !reduced}
              softwareGl={softwareGl}
              ready={() => setReady(true)}
            />
          </Canvas>
        )}

        {showPins && view !== "room" && hotspots.length > 0 && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {hotspots.map((pin) => {
              const isActive = selected === pin.roomId;
              return (
                <button
                  key={pin.roomId}
                  ref={(el) => {
                    pinRefs.current[pin.roomId] = el;
                  }}
                  type="button"
                  style={{ opacity: 0 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectHotspot(pin.roomId, pin.floor);
                  }}
                  className={`absolute left-0 top-0 flex items-center gap-1.5 whitespace-nowrap rounded-lg border font-medium shadow-soft transition-transform hover:scale-105 ${
                    compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-[11px]"
                  } ${
                    isActive
                      ? "border-[#e6be6c] bg-[#0a1220] text-white"
                      : "border-white/25 bg-[#080f1c]/90 text-white/95"
                  }`}
                >
                  <span className={`size-1.5 shrink-0 rounded-full ${isActive ? "bg-[#f0c770]" : "bg-[#43c59e]"}`} />
                  <span>{roomName(t, pin.name)}</span>
                  {!compact && <span className="font-mono text-[10px] text-white/65">{pin.areaSqm} m²</span>}
                </button>
              );
            })}
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-2 bottom-2.5 flex flex-col items-center gap-1.5">
          {dockOpen && (
            <div
              className={`viewer-glass pointer-events-auto flex max-w-full items-center gap-1 rounded-xl border shadow-soft ${
                compact ? "flex-nowrap overflow-x-auto px-1.5 py-1" : "flex-nowrap overflow-x-auto px-1.5 py-1 sm:flex-wrap sm:justify-center sm:gap-1.5 sm:px-2 sm:py-1.5"
              }`}
            >
              <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label={t("view_3d_group")}>
                {viewTabs.map(([v, Icon, label]) => (
                  <Button
                    key={v}
                    size="sm"
                    className={compact ? "h-7 px-2 text-[11px]" : undefined}
                    variant={view === v ? "default" : "ghost"}
                    onClick={() => {
                      setView(v);
                      setFocusTick(0);
                    }}
                  >
                    <Icon className="size-3.5" />
                    {label}
                  </Button>
                ))}
              </div>
              <span className="h-4 w-px shrink-0 bg-border max-sm:hidden" />
              <div className="flex shrink-0 items-center gap-0.5">
                {plan.floors > 5 ? (
                  <select
                    aria-label={t("floors")}
                    value={activeFloor}
                    onChange={(e) => {
                      setFloor(Number(e.target.value));
                      if (view === "exterior") setView("cutaway");
                    }}
                    className={`rounded-md border bg-background px-2 text-xs text-foreground ${compact ? "h-7" : "h-8"}`}
                  >
                    {Array.from({ length: plan.floors }, (_, f) => (
                      <option key={f} value={f}>
                        {floorLabel(t, f, category, parkingFloors)}
                      </option>
                    ))}
                  </select>
                ) : (
                  Array.from({ length: plan.floors }, (_, f) => (
                    <Button
                      key={f}
                      size="sm"
                      className={compact ? "h-7 px-2 text-[11px]" : undefined}
                      variant={activeFloor === f ? "secondary" : "ghost"}
                      onClick={() => {
                        setFloor(f);
                        if (view === "exterior") setView("cutaway");
                      }}
                    >
                      {floorLabel(t, f, category, parkingFloors)}
                    </Button>
                  ))
                )}
              </div>
              {view === "room" && rooms.length > 0 && (
                <>
                  <span className="h-4 w-px shrink-0 bg-border max-sm:hidden" />
                  <select
                    aria-label={t("select_room")}
                    value={room?.id ?? ""}
                    onChange={(e) => setSelected(e.target.value)}
                    className="h-7 rounded-md border bg-background px-2 text-xs text-foreground"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {roomName(t, r.name)}
                      </option>
                    ))}
                  </select>
                </>
              )}
              <span className="h-4 w-px shrink-0 bg-border max-sm:hidden" />
              <div className="flex shrink-0 items-center gap-0.5">
                <Button
                  size={compact ? "icon" : "sm"}
                  className={compact ? "size-7" : undefined}
                  variant={isTwilight ? "secondary" : "ghost"}
                  onClick={() => setLighting(isTwilight ? "daylight" : "twilight")}
                  title={isTwilight ? t("lighting_daylight") : t("lighting_twilight")}
                  aria-label={isTwilight ? t("lighting_daylight") : t("lighting_twilight")}
                >
                  {isTwilight ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
                  {!compact && (
                    <span className="max-sm:hidden">{isTwilight ? t("lighting_twilight") : t("lighting_daylight")}</span>
                  )}
                </Button>
                <Button
                  size={compact ? "icon" : "sm"}
                  className={compact ? "size-7" : undefined}
                  variant={showPins ? "secondary" : "ghost"}
                  onClick={() => setShowPins(!showPins)}
                  aria-pressed={showPins}
                  title={t("labels_show")}
                  aria-label={t("labels_show")}
                >
                  <MapPin className="size-3.5" />
                  {!compact && <span className="max-sm:hidden">{t("labels_show")}</span>}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className={compact ? "size-7" : "size-8"}
                  title={animate ? t("pause_rotation") : t("animate_rotation")}
                  aria-label={animate ? t("pause_rotation") : t("animate_rotation")}
                  disabled={reduced || softwareGl || view === "room"}
                  onClick={() => setAnimate(!animate)}
                >
                  {animate ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className={compact ? "size-7" : "size-8"}
                  title={t("reset_camera")}
                  aria-label={t("reset_camera")}
                  onClick={() => {
                    setFocusTick(0);
                    setReset(reset + 1);
                  }}
                >
                  <RotateCcw className="size-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className={compact ? "size-7" : "size-8"}
                  title={t("dock_hide")}
                  aria-label={t("dock_hide")}
                  onClick={() => setDockOpen(false)}
                >
                  <ChevronDown className="size-3.5" />
                </Button>
              </div>
            </div>
          )}
          {!dockOpen && (
            <Button
              size="sm"
              variant="secondary"
              className="viewer-glass pointer-events-auto border shadow-soft"
              onClick={() => setDockOpen(true)}
            >
              <ChevronUp className="size-3.5" />
              {t("dock_show")}
            </Button>
          )}
        </div>
      </div>

      {!compact && (
        <div
          aria-label={t("spec_3d_active")}
          className="mt-3 grid grid-cols-2 gap-3 rounded-lg border bg-card px-4 py-3 text-xs shadow-soft sm:grid-cols-4"
        >
          <div>
            <div className="text-[11px] text-muted-foreground">{t("spec_storeys")}</div>
            <div className="mt-0.5 font-mono font-semibold text-foreground">
              {plan.floors === 1 ? t("n_floor", { n: plan.floors }) : t("n_floors", { n: plan.floors })} · {plan.floors * H} m
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">{t("roof_style")}</div>
            <div className="mt-0.5 font-medium text-foreground">
              {t(activeStyle.nameKey as MsgKey)} · {finishes.roofType === "flat" ? t("roof_flat") : t("roof_pitched")}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">{t("fin_ceiling")}</div>
            <div className="mt-0.5 font-medium text-foreground">
              {t(`ceil_${finishes.ceilingDesign ?? "recessed_cove"}` as MsgKey)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">{t("spec_interior_pkg")}</div>
            <div className="mt-0.5 font-mono font-semibold text-foreground">
              {t(`level_${finishLevelKey}` as MsgKey)} · LKR {fmt(activeTier.avgPerSqft, 0)}/{t("u_sqft")}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
