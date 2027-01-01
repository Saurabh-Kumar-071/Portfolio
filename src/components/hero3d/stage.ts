/**
 * Seeded deterministic PRNG (mulberry32) so every load produces identical framing.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(edge1 - edge0, 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Checks if WebGL is usable before creating a full Three.js renderer.
 */
export function canCreateWebGLContext(canvas: HTMLCanvasElement): boolean {
  try {
    const gl =
      canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" }) ||
      canvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
    return Boolean(gl);
  } catch {
    return false;
  }
}

export interface AdaptiveDprController {
  ratio: number;
  observeFrame: (ms: number) => boolean;
  reset: () => void;
}

/**
 * Lowers pixel ratio automatically when sustained frame times exceed 22 ms.
 * Never scales back up so resolution cannot oscillate.
 */
export function createAdaptiveDpr(
  maxRatio: number,
  minRatio = 0.75
): AdaptiveDprController {
  let ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
  let slow = 0;
  let seen = 0;

  return {
    get ratio() {
      return ratio;
    },
    observeFrame(ms: number) {
      if (++seen < 36 || ms > 250) return false;
      slow = ms > 22 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 28 && ratio > minRatio) {
        ratio = Math.max(minRatio, ratio * 0.82);
        slow = 0;
        seen = 0;
        return true;
      }
      return false;
    },
    reset() {
      slow = 0;
      seen = 0;
    },
  };
}
