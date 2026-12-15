import { describe, expect, it } from "vitest";
import { projectWireframe } from "./wireframe-mesh";

describe("projectWireframe", () => {
  it("emits depth-sorted architectural segments framed inside viewport", () => {
    const segments = projectWireframe(0.45, -0.2);
    expect(segments.length).toBeGreaterThan(40);

    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      expect(Number.isFinite(s.x1)).toBe(true);
      expect(Number.isFinite(s.y1)).toBe(true);
      expect(Number.isFinite(s.x2)).toBe(true);
      expect(Number.isFinite(s.y2)).toBe(true);
      expect(s.x1).toBeGreaterThan(20);
      expect(s.x1).toBeLessThan(540);
      expect(s.y1).toBeGreaterThan(15);
      expect(s.y1).toBeLessThan(405);
      expect(s.alpha).toBeGreaterThan(0);
      expect(s.alpha).toBeLessThanOrEqual(1);
      if (i > 0) {
        expect(s.depth).toBeGreaterThanOrEqual(segments[i - 1].depth);
      }
    }
  });

  it("responds smoothly to camera yaw rotation", () => {
    const front = projectWireframe(0, -0.2);
    const rotated = projectWireframe(Math.PI / 3, -0.2);

    const deltaX = front.reduce((sum, seg, i) => sum + Math.abs(seg.x1 - rotated[i].x1), 0);
    expect(deltaX).toBeGreaterThan(200);
  });
});
