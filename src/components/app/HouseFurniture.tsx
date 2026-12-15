import type { Finishes, Room } from "@/lib/buildora/types";

interface InteriorMaterialTokens {
  wood: string;
  darkWood: string;
  upholstery: string;
  upholsteryBack: string;
  accentFabric: string;
  rug: string;
  metal: string;
  cabinetBase: string;
  cabinetUpper: string;
  countertop: string;
  lightTint: string;
  glowMultiplier: number;
  hasPendant: boolean;
}

function resolveInteriorTokens(finishes?: Finishes): InteriorMaterialTokens {
  const fStyle = finishes?.furnitureStyle ?? "modern_minimalist";
  const kStyle = finishes?.kitchenCabinet ?? "modern_matte";
  const lStyle = finishes?.lightingDesign ?? "warm_cove";

  let wood = "#9c724d";
  let darkWood = "#5e412c";
  let upholstery = "#dcd5c9";
  let upholsteryBack = "#cfc6b8";
  let accentFabric = "#637b6f";
  let rug = "#ece5d8";
  let metal = "#262b31";

  if (fStyle === "tropical_teak") {
    wood = "#8f5b32";
    darkWood = "#4f2e18";
    upholstery = "#e2d6c0";
    upholsteryBack = "#c8b79d";
    accentFabric = "#4f725d";
    rug = "#d9c8ab";
    metal = "#322b25";
  } else if (fStyle === "contemporary_soft") {
    wood = "#b7936e";
    darkWood = "#7a5e44";
    upholstery = "#f2ede4";
    upholsteryBack = "#e3dbd0";
    accentFabric = "#556878";
    rug = "#e8e2d8";
    metal = "#9b8356";
  }

  let cabinetBase = "#2b3036";
  let cabinetUpper = "#373d44";
  let countertop = "#e8e6e1";

  if (kStyle === "teak_shaker") {
    cabinetBase = "#7d4f2c";
    cabinetUpper = "#935f36";
    countertop = "#26292e";
  } else if (kStyle === "two_tone_gloss") {
    cabinetBase = "#6b4a33";
    cabinetUpper = "#f3f1ec";
    countertop = "#dcd9d2";
  }

  const lightTint = lStyle === "daylight_led" ? "#e6f2ff" : "#ffc470";
  const glowMultiplier = lStyle === "pendant_accent" ? 1.25 : lStyle === "daylight_led" ? 1.05 : 1.15;

  return {
    wood,
    darkWood,
    upholstery,
    upholsteryBack,
    accentFabric,
    rug,
    metal,
    cabinetBase,
    cabinetUpper,
    countertop,
    lightTint,
    glowMultiplier,
    hasPendant: lStyle === "pendant_accent",
  };
}

const WHITE_LINEN = "#f8f6f1";
const FABRIC_CHARCOAL = "#2e3640";
const CHROME = "#d4dce2";
const CERAMIC = "#f5f7f8";
const GRANITE = "#33383e";
const LEAF = "#3d6b35";
const TERRACOTTA = "#9c523b";

function DoubleBed({
  x,
  z,
  scale,
  glow,
  tok,
  showPendants,
}: {
  x: number;
  z: number;
  scale: number;
  glow: number;
  tok: InteriorMaterialTokens;
  showPendants: boolean;
}) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.014, 0.14]} receiveShadow>
        <boxGeometry args={[2.55, 0.02, 2.35]} />
        <meshStandardMaterial color={tok.rug} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.82, 0.16, 2.12]} />
        <meshStandardMaterial color={tok.darkWood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.62, -1.01]} castShadow receiveShadow>
        <boxGeometry args={[2.35, 1.04, 0.1]} />
        <meshStandardMaterial color={FABRIC_CHARCOAL} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.66, -1.065]}>
        <boxGeometry args={[2.3, 0.94, 0.02]} />
        <meshStandardMaterial
          color="#fff3dc"
          emissive={tok.lightTint}
          emissiveIntensity={glow * 0.9}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.31, 0.02]} castShadow receiveShadow>
        <boxGeometry args={[1.68, 0.22, 1.96]} />
        <meshStandardMaterial color={WHITE_LINEN} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.35, 0.28]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.18, 1.38]} />
        <meshStandardMaterial color={tok.upholstery} roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.365, 0.72]} castShadow receiveShadow>
        <boxGeometry args={[1.72, 0.17, 0.46]} />
        <meshStandardMaterial color={tok.accentFabric} roughness={0.94} />
      </mesh>
      {[-0.42, 0.42].map((px) => (
        <group key={px}>
          <mesh position={[px, 0.48, -0.78]} rotation={[-0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.64, 0.12, 0.38]} />
            <meshStandardMaterial color={WHITE_LINEN} roughness={0.85} />
          </mesh>
          <mesh position={[px, 0.46, -0.56]} rotation={[-0.35, 0, 0]} castShadow>
            <boxGeometry args={[0.52, 0.1, 0.26]} />
            <meshStandardMaterial color={tok.accentFabric} roughness={0.88} />
          </mesh>
        </group>
      ))}
      {[-1.18, 1.18].map((nx) => (
        <group key={nx} position={[nx, 0, -0.8]}>
          <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.22, 0.4]} />
            <meshStandardMaterial color={tok.wood} roughness={0.58} />
          </mesh>
          {showPendants && tok.hasPendant ? (
            <>
              <mesh position={[0, 1.85, 0]}>
                <cylinderGeometry args={[0.01, 0.01, 1.4, 8]} />
                <meshStandardMaterial color={tok.metal} roughness={0.35} metalness={0.8} />
              </mesh>
              <mesh position={[0, 1.14, 0]}>
                <sphereGeometry args={[0.11, 16, 12]} />
                <meshStandardMaterial
                  color="#fff5e0"
                  emissive={tok.lightTint}
                  emissiveIntensity={glow * 1.4}
                  roughness={0.22}
                />
              </mesh>
            </>
          ) : (
            <>
              <mesh position={[0, 0.5, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.06, 0.14, 12]} />
                <meshStandardMaterial color={tok.metal} roughness={0.4} metalness={0.65} />
              </mesh>
              <mesh position={[0, 0.64, 0]}>
                <cylinderGeometry args={[0.1, 0.13, 0.2, 16]} />
                <meshStandardMaterial
                  color="#fff3dc"
                  emissive={tok.lightTint}
                  emissiveIntensity={glow * 1.15}
                  roughness={0.35}
                />
              </mesh>
            </>
          )}
        </group>
      ))}
    </group>
  );
}

function LivingSet({
  x,
  z,
  scale,
  glow,
  tok,
  showCeilingDrop,
}: {
  x: number;
  z: number;
  scale: number;
  glow: number;
  tok: InteriorMaterialTokens;
  showCeilingDrop: boolean;
}) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.015, 0.58]} receiveShadow>
        <boxGeometry args={[2.8, 0.02, 2.15]} />
        <meshStandardMaterial color={tok.rug} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.2, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[2.45, 0.3, 0.92]} />
        <meshStandardMaterial color={tok.upholstery} roughness={0.88} />
      </mesh>
      <mesh position={[-0.78, 0.2, 0.45]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.3, 0.85]} />
        <meshStandardMaterial color={tok.upholstery} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.48, -0.52]} castShadow receiveShadow>
        <boxGeometry args={[2.45, 0.42, 0.18]} />
        <meshStandardMaterial color={tok.upholsteryBack} roughness={0.88} />
      </mesh>
      {[-1.14, 1.14].map((ax) => (
        <mesh key={ax} position={[ax, 0.35, -0.15]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 0.3, 0.92]} />
          <meshStandardMaterial color={tok.upholsteryBack} roughness={0.88} />
        </mesh>
      ))}
      {[-0.72, 0, 0.72].map((cx, i) => (
        <mesh key={cx} position={[cx, 0.42, -0.34]} rotation={[-0.18, i === 1 ? 0.06 : -0.06, 0]} castShadow>
          <boxGeometry args={[0.42, 0.32, 0.14]} />
          <meshStandardMaterial color={i === 1 ? tok.accentFabric : FABRIC_CHARCOAL} roughness={0.9} />
        </mesh>
      ))}
      {/* Designer coffee table */}
      <group position={[0.25, 0, 0.82]}>
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.15, 0.05, 0.66]} />
          <meshStandardMaterial color={tok.wood} roughness={0.44} />
        </mesh>
        <mesh position={[0.12, 0.38, 0.04]} castShadow>
          <boxGeometry args={[0.32, 0.03, 0.24]} />
          <meshStandardMaterial color={FABRIC_CHARCOAL} roughness={0.5} />
        </mesh>
        {[
          [-0.48, -0.25],
          [0.48, -0.25],
          [-0.48, 0.25],
          [0.48, 0.25],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.16, lz]} castShadow>
            <boxGeometry args={[0.045, 0.32, 0.045]} />
            <meshStandardMaterial color={tok.metal} roughness={0.35} metalness={0.75} />
          </mesh>
        ))}
      </group>
      {/* Floating TV media credenza + flatscreen with warm architectural halo */}
      <group position={[0.15, 0, 1.55]}>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.95, 0.26, 0.38]} />
          <meshStandardMaterial color={tok.darkWood} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.82, 0.04]} castShadow>
          <boxGeometry args={[1.36, 0.74, 0.04]} />
          <meshStandardMaterial color="#12161c" roughness={0.22} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.82, 0.016]}>
          <boxGeometry args={[1.3, 0.68, 0.012]} />
          <meshStandardMaterial
            color="#ffedd2"
            emissive={tok.lightTint}
            emissiveIntensity={glow * 0.45}
            roughness={0.4}
          />
        </mesh>
      </group>
      {/* Corner standing floor lamp */}
      <group position={[1.35, 0, -0.35]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.16, 0.18, 0.04, 16]} />
          <meshStandardMaterial color={tok.metal} roughness={0.35} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.78, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.022, 1.52, 8]} />
          <meshStandardMaterial color={tok.metal} roughness={0.35} metalness={0.8} />
        </mesh>
        <mesh position={[0, 1.56, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 0.26, 16]} />
          <meshStandardMaterial
            color="#fff3dc"
            emissive={tok.lightTint}
            emissiveIntensity={glow * 1.2}
            roughness={0.3}
          />
        </mesh>
      </group>
      {/* Suspended living pendant cluster in Inside room view when pendant_accent is selected */}
      {showCeilingDrop && tok.hasPendant && (
        <group position={[0.2, 2.05, 0.6]}>
          {[-0.22, 0.04, 0.26].map((px, i) => (
            <group key={px} position={[px, -i * 0.12, (i - 1) * 0.14]}>
              <mesh position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.01, 0.01, 0.75, 8]} />
                <meshStandardMaterial color={tok.metal} roughness={0.35} metalness={0.85} />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.11, 16, 12]} />
                <meshStandardMaterial
                  color="#fff5de"
                  emissive={tok.lightTint}
                  emissiveIntensity={glow * 1.35}
                  roughness={0.2}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

function DiningSet({
  x,
  z,
  scale,
  glow,
  tok,
}: {
  x: number;
  z: number;
  scale: number;
  glow: number;
  tok: InteriorMaterialTokens;
}) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.75, 0.06, 0.98]} />
        <meshStandardMaterial color={tok.wood} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.82, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.11, 0.08, 16]} />
        <meshStandardMaterial color={CERAMIC} roughness={0.25} />
      </mesh>
      {/* Architectural pendant light bar */}
      <mesh position={[0, 1.92, 0]}>
        <boxGeometry args={[1.15, 0.05, 0.07]} />
        <meshStandardMaterial
          color="#fff3dc"
          emissive={tok.lightTint}
          emissiveIntensity={glow * 1.15}
          roughness={0.25}
        />
      </mesh>
      {[
        [-0.74, -0.39],
        [0.74, -0.39],
        [-0.74, 0.39],
        [0.74, 0.39],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.37, lz]} castShadow>
          <boxGeometry args={[0.07, 0.74, 0.07]} />
          <meshStandardMaterial color={tok.darkWood} roughness={0.58} />
        </mesh>
      ))}
      {[
        { px: -0.45, pz: -0.7, ry: 0 },
        { px: 0.45, pz: -0.7, ry: 0 },
        { px: -0.45, pz: 0.7, ry: Math.PI },
        { px: 0.45, pz: 0.7, ry: Math.PI },
      ].map((c, i) => (
        <group key={i} position={[c.px, 0, c.pz]} rotation-y={c.ry}>
          <mesh position={[0, 0.44, 0]} castShadow>
            <boxGeometry args={[0.44, 0.05, 0.44]} />
            <meshStandardMaterial color={tok.upholstery} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.71, -0.19]} castShadow>
            <boxGeometry args={[0.44, 0.5, 0.05]} />
            <meshStandardMaterial color={tok.darkWood} roughness={0.6} />
          </mesh>
          {[
            [-0.17, -0.17],
            [0.17, -0.17],
            [-0.17, 0.17],
            [0.17, 0.17],
          ].map(([lx, lz], j) => (
            <mesh key={j} position={[lx, 0.21, lz]} castShadow>
              <boxGeometry args={[0.04, 0.42, 0.04]} />
              <meshStandardMaterial color={tok.darkWood} roughness={0.6} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function KitchenCounters({
  w,
  scale,
  glow,
  tok,
  showUpperCabinets,
}: {
  w: number;
  scale: number;
  glow: number;
  tok: InteriorMaterialTokens;
  showUpperCabinets: boolean;
}) {
  const counterW = Math.min(2.9 * scale, w - 0.35);
  return (
    <group position={[w / 2, 0, 0.48]} scale={[1, scale, scale]}>
      {/* Base cabinetry reacting to selected KitchenCabinetDesign */}
      <mesh position={[0, 0.43, 0]} castShadow receiveShadow>
        <boxGeometry args={[counterW, 0.86, 0.66]} />
        <meshStandardMaterial color={tok.cabinetBase} roughness={0.46} />
      </mesh>
      {/* Stone/quartz countertop */}
      <mesh position={[0, 0.885, 0]} castShadow receiveShadow>
        <boxGeometry args={[counterW + 0.05, 0.05, 0.7]} />
        <meshStandardMaterial color={tok.countertop} roughness={0.22} metalness={0.14} />
      </mesh>
      {/* Upper wall cabinets & chimney hood visible in Inside room mode */}
      {showUpperCabinets && (
        <group>
          <mesh position={[-counterW * 0.15, 1.88, -0.14]} castShadow receiveShadow>
            <boxGeometry args={[counterW * 0.62, 0.74, 0.36]} />
            <meshStandardMaterial color={tok.cabinetUpper} roughness={0.34} metalness={0.08} />
          </mesh>
          {/* Under-wall-cabinet task LED bar */}
          <mesh position={[-counterW * 0.15, 1.5, -0.1]}>
            <boxGeometry args={[counterW * 0.56, 0.025, 0.04]} />
            <meshStandardMaterial color="#fff5e4" emissive={tok.lightTint} emissiveIntensity={glow * 1.1} />
          </mesh>
        </group>
      )}
      {/* Under-counter LED strip */}
      <mesh position={[0, 0.85, 0.34]}>
        <boxGeometry args={[counterW - 0.08, 0.025, 0.02]} />
        <meshStandardMaterial color="#fff1d6" emissive={tok.lightTint} emissiveIntensity={glow} roughness={0.3} />
      </mesh>
      {/* Tall built-in appliance/fridge tower on right */}
      <mesh position={[counterW / 2 - 0.32, 1.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 2.04, 0.66]} />
        <meshStandardMaterial color="#3c4249" roughness={0.35} metalness={0.55} />
      </mesh>
      {/* Stainless sink basin + high-arc faucet */}
      <group position={[-counterW * 0.26, 0.915, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[0.58, 0.02, 0.42]} />
          <meshStandardMaterial color={CHROME} roughness={0.22} metalness={0.88} />
        </mesh>
        <mesh position={[0, 0.14, -0.18]}>
          <cylinderGeometry args={[0.015, 0.018, 0.26, 8]} />
          <meshStandardMaterial color={CHROME} roughness={0.18} metalness={0.92} />
        </mesh>
      </group>
      {/* 4-zone glass induction cooktop */}
      <group position={[counterW * 0.1, 0.915, 0]}>
        <mesh>
          <boxGeometry args={[0.66, 0.02, 0.48]} />
          <meshStandardMaterial color="#181a1d" roughness={0.2} metalness={0.55} />
        </mesh>
        {[
          [-0.14, -0.1],
          [0.14, -0.1],
          [-0.14, 0.1],
          [0.14, 0.1],
        ].map(([bx, bz], i) => (
          <mesh key={i} position={[bx, 0.015, bz]}>
            <cylinderGeometry args={[0.075, 0.075, 0.01, 14]} />
            <meshStandardMaterial color="#2a2f36" roughness={0.45} metalness={0.45} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function BathFixtures({
  w,
  h,
  scale,
  glow,
  tok,
}: {
  w: number;
  h: number;
  scale: number;
  glow: number;
  tok: InteriorMaterialTokens;
}) {
  return (
    <group>
      <group position={[w * 0.32, 0, 0.38]} scale={scale}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.82, 0.42, 0.46]} />
          <meshStandardMaterial color={tok.wood} roughness={0.58} />
        </mesh>
        <mesh position={[0, 0.71, 0]} castShadow>
          <boxGeometry args={[0.86, 0.04, 0.48]} />
          <meshStandardMaterial color={CERAMIC} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.77, 0.02]}>
          <cylinderGeometry args={[0.19, 0.15, 0.1, 16]} />
          <meshStandardMaterial color={CERAMIC} roughness={0.14} />
        </mesh>
        <mesh position={[0, 1.32, -0.21]}>
          <cylinderGeometry args={[0.32, 0.32, 0.025, 24]} />
          <meshStandardMaterial color="#d8e3ec" roughness={0.08} metalness={0.85} />
        </mesh>
        <mesh position={[0, 1.32, -0.225]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.345, 0.345, 0.02, 24]} />
          <meshStandardMaterial color="#fff3dc" emissive={tok.lightTint} emissiveIntensity={glow * 0.85} roughness={0.3} />
        </mesh>
      </group>
      <group position={[w * 0.72, 0, 0.36]} scale={scale}>
        <mesh position={[0, 0.2, 0.08]} castShadow>
          <cylinderGeometry args={[0.17, 0.14, 0.4, 14]} />
          <meshStandardMaterial color={CERAMIC} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.52, -0.14]} castShadow>
          <boxGeometry args={[0.38, 0.42, 0.18]} />
          <meshStandardMaterial color={CERAMIC} roughness={0.18} />
        </mesh>
      </group>
      <group position={[w * 0.72, 0, Math.max(0.95, h - 0.5)]} scale={scale}>
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[0.92, 0.06, 0.92]} />
          <meshStandardMaterial color={GRANITE} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.88, -0.4]}>
          <cylinderGeometry args={[0.11, 0.11, 0.03, 14]} />
          <meshStandardMaterial color={CHROME} roughness={0.2} metalness={0.9} />
        </mesh>
        <mesh position={[-0.45, 1.0, 0]}>
          <boxGeometry args={[0.02, 1.98, 0.9]} />
          <meshPhysicalMaterial color="#a9d4dd" transparent opacity={0.34} roughness={0.06} metalness={0.12} />
        </mesh>
      </group>
    </group>
  );
}

function StudyDesk({
  x,
  z,
  scale,
  glow,
  tok,
}: {
  x: number;
  z: number;
  scale: number;
  glow: number;
  tok: InteriorMaterialTokens;
}) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.74, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[1.42, 0.05, 0.68]} />
        <meshStandardMaterial color={tok.wood} roughness={0.48} />
      </mesh>
      {[-0.64, 0.64].map((lx) => (
        <mesh key={lx} position={[lx, 0.37, -0.15]} castShadow>
          <boxGeometry args={[0.05, 0.74, 0.62]} />
          <meshStandardMaterial color={tok.metal} roughness={0.4} metalness={0.75} />
        </mesh>
      ))}
      <mesh position={[0, 1.02, -0.3]} castShadow>
        <boxGeometry args={[0.66, 0.38, 0.03]} />
        <meshStandardMaterial color={tok.metal} roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[0.48, 0.92, -0.24]}>
        <cylinderGeometry args={[0.06, 0.09, 0.14, 12]} />
        <meshStandardMaterial color="#fff3dc" emissive={tok.lightTint} emissiveIntensity={glow} roughness={0.3} />
      </mesh>
      <group position={[0, 0, 0.45]}>
        <mesh position={[0, 0.44, 0]} castShadow>
          <boxGeometry args={[0.46, 0.06, 0.46]} />
          <meshStandardMaterial color={FABRIC_CHARCOAL} roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.74, 0.2]} castShadow>
          <boxGeometry args={[0.44, 0.52, 0.06]} />
          <meshStandardMaterial color={FABRIC_CHARCOAL} roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.03, 0.24, 0.42, 10]} />
          <meshStandardMaterial color={tok.metal} roughness={0.4} metalness={0.75} />
        </mesh>
      </group>
    </group>
  );
}

function ArchitecturalStaircase({
  w,
  h,
  glow,
  tok,
}: {
  w: number;
  h: number;
  glow: number;
  tok: InteriorMaterialTokens;
}) {
  const steps = 10;
  const run = Math.max(1.4, h - 0.6);
  const treadW = Math.max(0.85, Math.min(1.3, w - 0.35));
  return (
    <group position={[w / 2, 0, h / 2]}>
      <mesh position={[0, 1.15, 0]} rotation={[Math.atan2(2.3, run), 0, 0]} castShadow>
        <boxGeometry args={[0.14, 0.16, Math.hypot(run, 2.3)]} />
        <meshStandardMaterial color={tok.metal} roughness={0.35} metalness={0.82} />
      </mesh>
      {Array.from({ length: steps }, (_, i) => {
        const y = 0.22 + (i / steps) * 2.15;
        const z = -run / 2 + (i / (steps - 1)) * run;
        return (
          <group key={i} position={[0, y, z]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[treadW, 0.065, run / steps + 0.04]} />
              <meshStandardMaterial color={tok.wood} roughness={0.55} />
            </mesh>
            {i % 2 === 0 && (
              <mesh position={[0, -0.036, 0]}>
                <boxGeometry args={[treadW - 0.14, 0.015, 0.03]} />
                <meshStandardMaterial color="#fff3dc" emissive={tok.lightTint} emissiveIntensity={glow * 0.7} />
              </mesh>
            )}
          </group>
        );
      })}
      <mesh position={[treadW / 2 + 0.03, 1.55, 0]} rotation={[Math.atan2(2.15, run), 0, 0]}>
        <boxGeometry args={[0.03, 0.92, run + 0.25]} />
        <meshPhysicalMaterial color="#b4dbe3" transparent opacity={0.35} roughness={0.06} metalness={0.15} />
      </mesh>
    </group>
  );
}

function PottedPlant({ x, z, scale }: { x: number; z: number; scale: number }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.13, 0.36, 12]} />
        <meshStandardMaterial color={TERRACOTTA} roughness={0.85} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 1.25) * 0.1, 0.48 + (i % 2) * 0.08, Math.sin(i * 1.25) * 0.1]}
          rotation={[0.45, i * 1.25, 0.2]}
          castShadow
        >
          <coneGeometry args={[0.11, 0.38, 6]} />
          <meshStandardMaterial color={LEAF} roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

function ParkedCar({ x, z, scale }: { x: number; z: number; scale: number }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.76, 0.56, 3.9]} />
        <meshStandardMaterial color="#d9dee3" roughness={0.28} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.84, -0.1]} castShadow>
        <boxGeometry args={[1.52, 0.44, 2.05]} />
        <meshPhysicalMaterial color="#232c36" roughness={0.14} metalness={0.35} />
      </mesh>
      {[
        [-0.84, -1.2],
        [0.84, -1.2],
        [-0.84, 1.2],
        [0.84, 1.2],
      ].map(([wx, wz], idx) => (
        <mesh key={idx} position={[wx, 0.26, wz]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.18, 14]} />
          <meshStandardMaterial color="#181a1d" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function LobbyConsole({
  x,
  z,
  scale,
  glow,
  tok,
}: {
  x: number;
  z: number;
  scale: number;
  glow: number;
  tok: InteriorMaterialTokens;
}) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.96, 0.55]} />
        <meshStandardMaterial color={tok.darkWood} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.98, 0]} castShadow>
        <boxGeometry args={[1.72, 0.05, 0.6]} />
        <meshStandardMaterial color={CERAMIC} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[1.35, 0.03, 0.06]} />
        <meshStandardMaterial color="#fff3dc" emissive={tok.lightTint} emissiveIntensity={glow} />
      </mesh>
    </group>
  );
}

export function HouseFurniture({
  room,
  twilight = true,
  finishes,
  view = "cutaway",
}: {
  room: Room;
  twilight?: boolean;
  finishes?: Finishes;
  view?: "cutaway" | "exterior" | "room";
}) {
  const w = room.w;
  const h = room.h;
  const s = Math.min(1, (w - 0.35) / 2.8, (h - 0.35) / 2.8);
  if (s <= 0.2) return null;
  const plantX = Math.max(0.38, w - 0.42);
  const plantZ = Math.max(0.38, h - 0.42);
  const tok = resolveInteriorTokens(finishes);
  const baseGlow = twilight ? 1.5 : 0.42;
  const glow = baseGlow * tok.glowMultiplier;
  const isRoomView = view === "room";

  return (
    <group position={[room.x, 0.16, room.y]}>
      {["bedroom", "master", "guest"].includes(room.type) && (
        <>
          <DoubleBed x={w / 2} z={h / 2} scale={s} glow={glow} tok={tok} showPendants={isRoomView} />
          <PottedPlant x={plantX} z={plantZ} scale={Math.min(1, s * 1.05)} />
        </>
      )}
      {["living", "family"].includes(room.type) && (
        <>
          <LivingSet x={w / 2} z={h * 0.38} scale={s} glow={glow} tok={tok} showCeilingDrop={isRoomView} />
          <PottedPlant x={plantX} z={plantZ} scale={Math.min(1.1, s * 1.1)} />
        </>
      )}
      {room.type === "dining" && <DiningSet x={w / 2} z={h / 2} scale={s} glow={glow} tok={tok} />}
      {room.type === "kitchen" && (
        <KitchenCounters w={w} scale={s} glow={glow} tok={tok} showUpperCabinets={isRoomView} />
      )}
      {["bathroom", "attached_bath"].includes(room.type) && (
        <BathFixtures w={w} h={h} scale={s} glow={glow} tok={tok} />
      )}
      {room.type === "study" && <StudyDesk x={w / 2} z={h * 0.46} scale={s} glow={glow} tok={tok} />}
      {room.type === "staircase" && <ArchitecturalStaircase w={w} h={h} glow={glow} tok={tok} />}
      {room.type === "lobby" && (
        <>
          <LobbyConsole x={w / 2} z={h * 0.35} scale={s} glow={glow} tok={tok} />
          <PottedPlant x={plantX} z={plantZ} scale={Math.min(1.1, s * 1.05)} />
        </>
      )}
      {room.type === "parking" && (
        <ParkedCar
          x={w / 2}
          z={h / 2}
          scale={Math.min(1, (w - 0.4) / 2.2, (h - 0.4) / 4.2)}
        />
      )}
    </group>
  );
}