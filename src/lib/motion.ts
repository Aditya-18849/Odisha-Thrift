// Timeline helpers: every animated value is a pure function of elapsed time.
// Adapted from lemo-opuscar core/lib.js (MIT, (c) 2026 Lemomo / LemoLab, github.com/lemomo-ai/lemo-opuscar).

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before a, 1 after b, linear in between */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** smoothstep */
export const ss = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
/** ease in-out cubic */
export const eio = (t: number) => {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
/** ease out cubic */
export const eo = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
