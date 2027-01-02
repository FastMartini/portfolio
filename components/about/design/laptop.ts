import { clamp, f1, lerp, poly, shown, span, type Put, type XY } from "./draw";
import type { Variant } from "./scene";

// A laptop cut from the same stone opens behind the finished mountain, which
// shrinks onto its screen beside the code that made it.
const at = ({ laptop: l }: Variant, u: number, v: number): XY => [(u - 0.5) * lerp(l.width, l.width + l.flare * 2, v), v * l.depth];
const quad = (v: Variant, u0: number, v0: number, u1: number, v1: number) => poly([at(v, u0, v0), at(v, u1, v0), at(v, u1, v1), at(v, u0, v1)]);

/** The parts that never change, in laptop coordinates with the hinge at 0, 0. */
export function laptopBase(v: Variant) {
  const { laptop: l } = v, [right, front] = at(v, 1, 1);
  const keys = Array.from({ length: 4 * 14 }, (_, i) => { const row = 0.1 + Math.floor(i / 14) * 0.135, column = 0.09 + i % 14 * 0.0588; return quad(v, column, row, column + 0.05, row + 0.105); });
  const left = -l.width / 2 + l.frame + l.inset, head = -l.height + l.frame + l.head, foot = -l.frame - l.disc * 1.8;
  return { top: quad(v, 0, 0, 1, 1), edge: poly([[-right, front], [right, front], [right - 6, front + l.lip], [6 - right, front + l.lip]]), keys: keys.join(""), pad: quad(v, 0.37, 0.7, 0.63, 0.95), left, head, foot };
}
/** The first `count` bars of the waveform beside the small record. */
export function waveform(v: Variant, count: number) {
  const { laptop: l } = v, { left, foot } = laptopBase(v), x = left + l.disc * 2.75;
  return Array.from({ length: count }, (_, i) => {
    const tall = l.barHeight * (0.3 + 0.7 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37 + 0.4)));
    return `M${f1(x + i * l.barGap)} ${f1(foot - tall / 2)}v${f1(tall)}`;
  }).join("");
}

export function buildLaptop(v: Variant) {
  const { laptop: l, cx, hinge, radius: R } = v, { left, foot } = laptopBase(v);
  // The lid turns on the back edge of the base. Flat, it covers the keys exactly.
  // Upright, it is the screen. `r` is the distance from the hinge, 0 to 1.
  const turn = (angle: number, x: number, r: number): XY => [x * (1 + (l.flare * 2 / l.width) * Math.cos(angle) * r), -l.height * r * Math.sin(angle) + l.depth * r * Math.cos(angle)];
  const panel = (angle: number, inset: number) => { const x = l.width / 2 - inset, r = inset / l.height; return poly([turn(angle, -x, r), turn(angle, x, r), turn(angle, x, 1 - r), turn(angle, -x, 1 - r)]); };
  // The middle of the finished mountain, and where it comes to rest in the right half of the screen.
  const from: XY = [cx + R * 0.22, v.bottom - R * 0.47], to: XY = [cx + l.width * 0.225, hinge - l.height * 0.49];
  let lastOpen = -1, lastBars = -1;

  return (put: Put, p: number) => {
    const here = span(p, 0, 0.16), open = span(p, 0.2, 0.72), shrink = span(p, 0.1, 0.66), lit = span(p, 0.66, 0.76);
    put("rock-code", "opacity", f1(1 - span(p, 0, 0.14)));
    put("laptop", "display", shown(here)); put("laptop", "opacity", String(Math.round(here * 100) / 100));
    put("world", "transform", `translate(${f1(lerp(from[0], to[0], shrink))} ${f1(lerp(from[1], to[1], shrink))}) scale(${Math.round(lerp(1, l.mountain, shrink) * 1e4) / 1e4}) translate(${f1(-from[0])} ${f1(-from[1])})`);
    if (open !== lastOpen) {
      const angle = open * Math.PI / 2;
      put("shell", "d", panel(angle, l.round / 2)); put("screen", "d", panel(angle, l.frame));
      // Until the lid tips past the eye line, only its back is visible.
      put("screen", "display", Math.tan(Math.min(angle, 1.5)) > l.depth / l.height ? "inline" : "none");
      lastOpen = open;
    }
    put("desktop", "display", shown(lit)); put("desktop", "opacity", String(Math.round(lit * 100) / 100));
    v.code.forEach((line, i) => put(`typed-${i}`, "text", line.slice(0, Math.round(line.length * clamp((p - 0.74 - i * 0.055) / 0.07)))));
    put("player", "transform", `translate(${f1(left + l.disc)} ${f1(foot)}) rotate(${f1(p * 400)})`);
    const bars = Math.round(clamp((p - 0.76) / 0.22) * l.bars);
    if (bars !== lastBars) { put("bars", "d", waveform(v, bars)); lastBars = bars; }
  };
}
