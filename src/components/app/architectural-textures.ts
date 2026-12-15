import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from "three";

function adjustHex(hex: string, delta: number): string {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + delta);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + delta);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + delta);
  return `rgb(${r},${g},${b})`;
}

export function createWoodPlankTexture(baseColour: string, maxAnisotropy = 4): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseColour;
    ctx.fillRect(0, 0, 512, 512);
    const cols = 8;
    const plankW = 512 / cols;
    for (let c = 0; c < cols; c++) {
      const offset = (c % 2) * 128;
      for (let r = -1; r < 3; r++) {
        const y = r * 256 + offset;
        const delta = ((c * 13 + r * 7) % 16) - 8;
        ctx.fillStyle = adjustHex(baseColour, delta);
        ctx.fillRect(c * plankW + 1, y + 1, plankW - 2, 254);

        // Subtle organic wood grain lines
        ctx.strokeStyle = "rgba(38, 22, 10, 0.09)";
        ctx.lineWidth = 1;
        for (let g = 6; g < plankW - 6; g += 8) {
          ctx.beginPath();
          ctx.moveTo(c * plankW + g, y + 2);
          ctx.bezierCurveTo(
            c * plankW + g + 3,
            y + 85,
            c * plankW + g - 3,
            y + 170,
            c * plankW + g,
            y + 252,
          );
          ctx.stroke();
        }
        // Dark plank bevel seam
        ctx.strokeStyle = "rgba(25, 16, 8, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(c * plankW, y, plankW, 256);
      }
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createArchitecturalTileTexture(baseColour: string, maxAnisotropy = 4): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseColour;
    ctx.fillRect(0, 0, 512, 512);
    const grid = 4;
    const step = 512 / grid;
    for (let gx = 0; gx < grid; gx++) {
      for (let gy = 0; gy < grid; gy++) {
        const delta = ((gx * 5 + gy * 11) % 10) - 5;
        ctx.fillStyle = adjustHex(baseColour, delta);
        ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
      }
    }
    // Delicate mineral fleck & veining
    ctx.fillStyle = "rgba(0,0,0,0.04)";
    for (let i = 0; i < 160; i++) {
      const px = (i * 73) % 512;
      const py = (i * 137) % 512;
      ctx.fillRect(px, py, 3, 2);
    }
    // Crisp architectural grout lines
    ctx.strokeStyle = "rgba(30, 35, 42, 0.16)";
    ctx.lineWidth = 2.5;
    for (let n = 0; n <= 512; n += step) {
      ctx.beginPath();
      ctx.moveTo(n, 0);
      ctx.lineTo(n, 512);
      ctx.moveTo(0, n);
      ctx.lineTo(512, n);
      ctx.stroke();
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createPlasterTexture(baseColour: string, maxAnisotropy = 2): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseColour;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.03)";
      ctx.fillRect(x, y, 4, 3);
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createStudioShadowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
    grad.addColorStop(0.55, "rgba(0, 0, 0, 0.34)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new CanvasTexture(canvas);
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  return tex;
}

export function createTwilightSkyTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#050912");
    grad.addColorStop(0.32, "#071020");
    grad.addColorStop(0.47, "#102342");
    grad.addColorStop(0.51, "#18345c");
    grad.addColorStop(0.58, "#0b172c");
    grad.addColorStop(0.75, "#081224");
    grad.addColorStop(1, "#060c18");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function createBrickTexture(baseColour: string, maxAnisotropy = 4): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Mortar bed
    ctx.fillStyle = adjustHex(baseColour, -48);
    ctx.fillRect(0, 0, 512, 512);
    const rows = 16;
    const cols = 6;
    const rowH = 512 / rows;
    const colW = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const delta = ((r * 17 + c * 31) % 34) - 17;
        ctx.fillStyle = adjustHex(baseColour, delta);
        ctx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, 3);
      }
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(1.5, 2.5);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createStoneTexture(baseColour: string, maxAnisotropy = 4): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = adjustHex(baseColour, -35);
    ctx.fillRect(0, 0, 512, 512);
    const rows = 14;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -((r * 23) % 48);
      let idx = 0;
      while (x < 512) {
        const w = 44 + ((r * 19 + idx * 37) % 64);
        const delta = ((r * 29 + idx * 41) % 42) - 21;
        ctx.fillStyle = adjustHex(baseColour, delta);
        ctx.fillRect(x + 2, r * rowH + 2, w - 4, rowH - 4);
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.fillRect(x + 3, r * rowH + 3, w - 6, 3);
        ctx.fillStyle = "rgba(0,0,0,0.12)";
        ctx.fillRect(x + 2, (r + 1) * rowH - 4, w - 4, 2);
        x += w;
        idx++;
      }
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(1.5, 2.2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

