import { clamp, f1, lerp, poly, shown, span, type Put, type XY } from "./draw";
import type { Variant } from "./scene";

// A record seen from above tilts away from the viewer while its rings lift, one
// over the next, into a contour mountain. The groove becomes the route,
// and the dot that traced it follows it to the summit.
export const LAYERS = 13;
/** The record lies flat and only turns until `change` reaches this value. */
export const FLAT = 0.2;
const ROUTE_STEPS = 30, ROUTE_START = Math.PI * 0.84, ROUTE_SWEEP = -Math.PI * 1.25;

export function buildMountain(v: Variant, detail: number) {
  const { radius: R, cx } = v, steps = Math.round(v.steps * detail), routeSteps = Math.round(ROUTE_STEPS * detail);
  const ringRadius = (i: number) => R * (1 - i / LAYERS) ** 0.92;
  // A circle while it is a record, a ridge once it is a mountain.
  const shape = (i: number, angle: number, m: number) => 1 + m * (0.15 * Math.sin(2 * angle + 0.5 + i * 0.1) + 0.085 * Math.sin(3 * angle + 2.1 - i * 0.16) + 0.045 * Math.sin(5 * angle + i * 0.5));
  const pivot: XY = [cx + R * v.first * v.arm.x, v.top - R * v.first * 0.86];
  let wasFlat = false;

  return (put: Put, p: number) => {
    const tip = span(p, FLAT, 0.84), m = span(p, 0.3, 0.9), tilt = tip * 1.1, cos = Math.cos(tilt), sin = Math.sin(tilt);
    const spin = 3.4 * (1 - (1 - p) ** 2), cy = lerp(v.top, v.bottom, tip), size = lerp(v.first, v.grow, tip), turn = (spin - 3.4) * (1 - m);
    const lift = (i: number) => v.rise * (i / LAYERS) ** 1.12 * span(p, 0.26 + i * 0.022, 0.66 + i * 0.027);
    const point = (i: number, radius: number, angle: number, z: number): XY => {
      const r = radius * shape(i, angle - turn, m) * size;
      return [cx + Math.cos(angle) * r + m * i * R * 0.018, cy + (Math.sin(angle) * r - m * i * R * 0.012) * cos - z * sin];
    };
    const travel = clamp((p - 0.1) / 0.88) ** 1.25 * LAYERS, flat = p <= FLAT, rings = !(flat && wasFlat);
    wasFlat = flat;
    let needle: XY = [0, 0], behind = -1;

    if (rings) {
      put("shadow", "cx", f1(cx + 16 * tip)); put("shadow", "cy", f1(cy + 12));
      put("shadow", "rx", f1(R * size * 1.06)); put("shadow", "ry", f1(R * size * Math.max(0.3, cos) * 1.06));
    }
    for (let i = 0; i < LAYERS; i++) {
      const z = lift(i), below = i ? lift(i - 1) : 0, r = ringRadius(i), next = i < LAYERS - 1 ? ringRadius(i + 1) : r * 0.1;
      const ring = (radius: number) => Array.from({ length: steps }, (_, k) => point(i, radius, k / steps * Math.PI * 2, z));
      if (rings) {
        const points = ring(r), d = poly(points), vinyl = shown(1 - m), rock = shown(m);
        // Each surface is drawn only while some of it shows.
        put(`vinyl-${i}`, "display", vinyl); put(`groove-${i}`, "display", vinyl); put(`rock-${i}`, "display", rock);
        if (vinyl !== "none") { put(`vinyl-${i}`, "d", d); put(`groove-${i}`, "d", poly(ring(lerp(r, next, 0.5)))); put(`groove-${i}`, "opacity", f2(1 - m)); }
        if (rock !== "none") { put(`rock-${i}`, "d", d); put(`rock-${i}`, "fill-opacity", f2(m)); put(`rock-${i}`, "stroke-opacity", f2(0.85 * m)); }

        const drop = (z - below) * sin, walls = drop > 0.05 ? "inline" : "none";
        put(`lit-${i}`, "display", walls); put(`dark-${i}`, "display", walls);
        if (walls !== "none") {
          // The near half of this ring, joined to itself one step lower.
          let left = 0, right = 0;
          points.forEach((q, k) => { if (q[0] < points[left][0]) left = k; if (q[0] > points[right][0]) right = k; });
          const near: XY[] = [];
          for (let k = right; ; k = (k + 1) % steps) { near.push(points[k]); if (k === left) break; }
          const lower = ([x, y]: XY): XY => [x, y + drop], wall = (part: XY[]) => poly([...part, ...part.map(lower).reverse()]), cut = Math.round(near.length * 0.36);
          put(`dark-${i}`, "d", wall(near.slice(0, cut + 1))); put(`lit-${i}`, "d", wall(near.slice(cut)));
          if (i && i <= v.code.length) put(`code-path-${i - 1}`, "d", poly(near.map(lower).reverse(), false));
        }
      }
      if (i && i <= v.code.length) { const code = span(p, 0.5 + i * 0.06, 0.6 + i * 0.06); put(`code-${i - 1}`, "display", shown(code)); put(`code-${i - 1}`, "opacity", f2(code)); }

      // This ring's share of the groove, drawn as far as the needle has come.
      const share = clamp(travel - i), from = ROUTE_START + ROUTE_SWEEP * i;
      put(`route-${i}`, "display", shown(share));
      if (share <= 0) continue;
      const along = (t: number) => point(i, lerp(r * lerp(1, 0.95, m), next * lerp(1, 1.05, m), t), from + ROUTE_SWEEP * t, z);
      const route = i ? [point(i - 1, r * 1.05, from, below)] : [];
      for (let k = 0; k / routeSteps < share; k++) route.push(along(k / routeSteps));
      needle = along(share); behind = Math.sin(from + ROUTE_SWEEP * share) < -0.1 ? i : -1;
      put(`route-${i}`, "d", poly([...route, needle], false));
    }
    put("needle", "opacity", f2(span(p, 0.1, 0.16)));
    // Around the back, the rings above are drawn over the dot. In front, nothing is.
    put("needle", "after", behind >= 0 && tip > 0.3 ? `ring-${behind}` : "");
    put("needle", "cx", f1(needle[0])); put("needle", "cy", f1(needle[1]));
    const top = point(LAYERS - 1, 0, 0, lift(LAYERS - 1));
    put("summit", "transform", `translate(${f1(top[0] + 9 * v.flag)} ${f1(top[1] + 1)}) scale(${v.flag})`);

    const face = 1 - span(p, 0.24, 0.44), squash = `translate(${f1(cx)} ${f1(cy)}) scale(${f3(size)} ${f3(size * cos)})`;
    put("label", "display", shown(face)); put("sheen", "display", shown(face));
    if (face > 0) {
      put("label", "opacity", f2(face)); put("label", "transform", `${squash} rotate(${f1(spin * 57.3)})`);
      put("sheen", "opacity", f2(face)); put("sheen", "transform", squash);
    }
    const arm = 1 - span(p, 0.28, 0.44);
    put("arm", "display", shown(arm));
    if (arm > 0) { put("arm", "opacity", f2(arm)); put("arm", "transform", `translate(${f1(pivot[0])} ${f1(pivot[1])}) rotate(${f1(24 + p * 14 - span(p, 0.14, 0.38) * 46)}) scale(${v.first})`); }
  };
}
/** The pole goes in at the summit, then the cloth opens. */
export function plantFlag(put: Put, plant: number) {
  const down = span(plant, 0, 0.55);
  put("flag", "display", shown(down));
  if (down > 0) { put("flag", "opacity", f2(clamp(down * 3))); put("flag", "transform", `translate(0 ${f1((down - 1) * 9)})`); put("cloth", "transform", `scale(${f2(span(plant, 0.4, 1))} 1)`); }
}
const f2 = (n: number) => String(Math.round(n * 100) / 100);
const f3 = (n: number) => String(Math.round(n * 1000) / 1000);
