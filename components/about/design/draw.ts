// Shared helpers for the Design Idea drawing. Nothing here touches the DOM, so
// the server and the browser build the same picture.
export type XY = [number, number];
/** Receives one attribute of one named part. "text" sets its text, and "after" moves it to just after another part. */
export type Put = (part: string, attribute: string, value: string | number) => void;

export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smoothstepped position of p between a and b. */
export const span = (p: number, a: number, b: number) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
/** One decimal place is finer than a pixel, and it keeps the HTML small. */
export const f1 = (n: number) => String(Math.round(n * 10) / 10);

/** Relative lines, in tenths of a unit, so rounding never adds up along the path. */
export function poly(points: readonly XY[], close = true) {
  let x = 0, y = 0, d = "";
  points.forEach((point, i) => {
    const nx = Math.round(point[0] * 10), ny = Math.round(point[1] * 10), dy = (ny - y) / 10;
    d += `${i ? i === 1 ? "l" : " " : "M"}${(nx - x) / 10}${dy < 0 ? "" : " "}${dy}`;
    x = nx; y = ny;
  });
  return close ? `${d}z` : d;
}
export const shown = (opacity: number) => opacity > 0.004 ? "inline" : "none";
