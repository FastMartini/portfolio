import { buildLaptop } from "./laptop";
import { buildMountain, plantFlag } from "./mountain";
import type { Put } from "./draw";

export type VariantName = "wide" | "narrow";
/**
 * Each layout is drawn once at a fixed size and scaled by its viewBox. `top` and `bottom` are the centers of
 * the record and of the mountain's base, and `first` and `grow` scale them. `hinge` is the back of the laptop.
 */
export type Variant = {
  name: VariantName; width: number; height: number; radius: number; cx: number; top: number; bottom: number;
  rise: number; grow: number; first: number; steps: number; recordSpace: number; needle: number; flag: number;
  arm: { x: number; length: number; pivot: number }; labelText: string; code: readonly string[];
  hinge: number; laptop: Laptop;
};
export type Laptop = {
  width: number; height: number; depth: number; flare: number; lip: number; frame: number; round: number;
  inset: number; head: number; codeTop: number; codeGap: number; dot: number; disc: number; bars: number; barGap: number; barHeight: number; mountain: number;
};

export const variants: Record<VariantName, Variant> = {
  wide: {
    name: "wide", width: 746, height: 832, radius: 250, cx: 395, top: 230, bottom: 590, rise: 415, grow: 1.14, first: 0.84, steps: 72, recordSpace: 40, needle: 6, flag: 1.3,
    arm: { x: 1.2, length: 340, pivot: 15 }, labelText: "BLUES · ROCK · FOLK · BLUES · ROCK ·",
    code: ["const peak = record.rings", "  .map((ring, i) => ring", "  .lift(i * step));", "trail.follow(groove);"],
    hinge: 700, laptop: { width: 580, height: 366, depth: 64, flare: 46, lip: 9, frame: 13, round: 14, inset: 20, head: 20, codeTop: 50, codeGap: 28, dot: 3.6, disc: 17, bars: 30, barGap: 5.6, barHeight: 25, mountain: 0.47 },
  },
  // Short lines let the phone's code be twice as large and still fit beside the mountain.
  narrow: {
    name: "narrow", width: 326, height: 432, radius: 130, cx: 153, top: 190, bottom: 311, rise: 211, grow: 1.06, first: 1, steps: 56, recordSpace: 70, needle: 4.5, flag: 0.95,
    arm: { x: 1.06, length: 169, pivot: 9 }, labelText: "BLUES · ROCK · FOLK ·",
    code: ["record.rings", "  .map(lift)", "  .climb();"],
    hinge: 341, laptop: { width: 284, height: 187, depth: 34, flare: 18, lip: 5, frame: 7, round: 8, inset: 8, head: 14, codeTop: 25, codeGap: 20, dot: 2.2, disc: 9, bars: 20, barGap: 4, barHeight: 14, mountain: 0.49 },
  },
};
/** Where the laptop's lid ends up, so the scroll can finish with it just below the header. */
export const lidTop = (v: Variant) => v.hinge - v.laptop.height;
/** The bottom of the record while it is still flat. */
export const recordBottom = (v: Variant) => v.top + v.radius * v.first + v.recordSpace;

/** `detail` scales the number of points per curve. */
export function buildScene(variant: Variant, detail = 1) {
  const mountain = buildMountain(variant, detail), laptop = buildLaptop(variant);
  let last = -1;
  /** `change` takes the record to the mountain, `plant` puts the flag in and `ending` takes the mountain to the laptop. Each runs from 0 to 1. */
  return (put: Put, change: number, plant: number, ending: number) => {
    // The rings are finished before the laptop opens, so the ending only moves groups.
    if (change !== last) { mountain(put, change); last = change; }
    plantFlag(put, plant); laptop(put, ending);
  };
}
