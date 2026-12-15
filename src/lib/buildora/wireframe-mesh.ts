export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface WireframeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  alpha: number;
  accent: boolean;
}

interface RawEdge {
  a: number;
  b: number;
  accent: boolean;
}

function buildArchitecturalTowerMesh(): { vertices: Vec3[]; edges: RawEdge[] } {
  const vertices: Vec3[] = [];
  const edges: RawEdge[] = [];

  const pushBox = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    floors: number,
    accent = false,
  ) => {
    const hw = w / 2;
    const hd = d / 2;
    const ringIndices: number[][] = [];

    for (let f = 0; f <= floors; f++) {
      const y = cy + (f / floors) * h;
      const base = vertices.length;
      vertices.push(
        { x: cx - hw, y, z: cz - hd },
        { x: cx + hw, y, z: cz - hd },
        { x: cx + hw, y, z: cz + hd },
        { x: cx - hw, y, z: cz + hd },
      );
      ringIndices.push([base, base + 1, base + 2, base + 3]);

      const isTopOrBottom = f === 0 || f === floors;
      const edgeAccent = accent || isTopOrBottom;
      edges.push(
        { a: base, b: base + 1, accent: edgeAccent },
        { a: base + 1, b: base + 2, accent: edgeAccent },
        { a: base + 2, b: base + 3, accent: edgeAccent },
        { a: base + 3, b: base, accent: edgeAccent },
      );
    }

    const bottom = ringIndices[0];
    const top = ringIndices[ringIndices.length - 1];
    for (let c = 0; c < 4; c++) {
      edges.push({ a: bottom[c], b: top[c], accent: true });
    }
  };

  // Site plinth & podium terrace
  pushBox(0, -1.65, 0, 3.6, 0.28, 2.7, 1, false);
  // Courtyard cantilever wing (villa/podium deck)
  pushBox(-0.62, -1.37, 0.25, 2.15, 0.72, 1.85, 2, false);
  // Central architectural apartment tower (7 slab levels)
  pushBox(0.32, -1.37, -0.15, 1.55, 2.65, 1.4, 7, false);
  // Upper penthouse & rooftop canopy overhang
  pushBox(0.24, 1.28, -0.1, 1.82, 0.42, 1.64, 1, true);

  // Structural vertical mullions along facade
  const mullionPositions = [-0.28, 0.08, 0.44, 0.8];
  for (const mx of mullionPositions) {
    const b = vertices.length;
    vertices.push({ x: mx, y: -1.37, z: 0.56 }, { x: mx, y: 1.28, z: 0.56 });
    edges.push({ a: b, b: b + 1, accent: false });
  }

  // Stepped terrace reflection pool perimeter on podium
  pushBox(-0.95, -1.65, 0.78, 1.1, 0.08, 0.65, 1, true);

  return { vertices, edges };
}

const ARCH_MESH = buildArchitecturalTowerMesh();

export function projectWireframe(
  yawRad: number,
  pitchRad: number,
  width = 560,
  height = 420,
  scale = 74,
): WireframeSegment[] {
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);

  const camDist = 6.6;
  const cx = width / 2;
  const cy = height * 0.49;

  const transformed = ARCH_MESH.vertices.map((v) => {
    const x1 = v.x * cosY - v.z * sinY;
    const z1 = v.x * sinY + v.z * cosY;

    const y2 = v.y * cosP - z1 * sinP;
    const z2 = v.y * sinP + z1 * cosP;

    const perspective = camDist / Math.max(1.5, camDist - z2);
    return {
      px: cx + x1 * scale * perspective,
      py: cy - y2 * scale * perspective,
      z: z2,
    };
  });

  const segments: WireframeSegment[] = ARCH_MESH.edges.map((edge) => {
    const p1 = transformed[edge.a];
    const p2 = transformed[edge.b];
    const depth = (p1.z + p2.z) * 0.5;
    const normDepth = Math.max(0, Math.min(1, (depth + 2.5) / 5));
    const alpha = (edge.accent ? 0.42 : 0.16) + normDepth * (edge.accent ? 0.52 : 0.34);

    return {
      x1: Number(p1.px.toFixed(2)),
      y1: Number(p1.py.toFixed(2)),
      x2: Number(p2.px.toFixed(2)),
      y2: Number(p2.py.toFixed(2)),
      depth,
      alpha: Number(Math.min(0.96, alpha).toFixed(3)),
      accent: edge.accent,
    };
  });

  segments.sort((a, b) => a.depth - b.depth);
  return segments;
}
