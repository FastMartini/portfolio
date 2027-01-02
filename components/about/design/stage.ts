import { clamp, lerp } from "./draw";
import { FLAT } from "./mountain";
import { buildScene, recordBottom, variants, type VariantName } from "./scene";

/** The record is this far into its change when it starts to tip. */
const SPIN_END = FLAT * 0.8;

// Scroll position in, drawing out. There is no clock: the same scroll position
// always settles on the same picture, in either direction.
export function mountDesignStage(host: HTMLElement) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width: 900px)"), abort = new AbortController(), { signal } = abort;
  const track = host.parentElement!;
  let paint: ((progress: number) => void) | null = null, art: SVGSVGElement, start = 0, end = 0, begin = 0;
  let current = -1, frame = 0, last = 0, visible = false, stale = true;

  function choose() {
    const variant = variants[(narrow.matches ? "narrow" : "wide") satisfies VariantName], scene = buildScene(variant), written = new Map<string, string | number>();
    art = host.querySelector<SVGSVGElement>(`[data-variant="${variant.name}"]`)!;
    const parts = new Map([...art.querySelectorAll<SVGElement>("[data-part]")].map(part => [part.dataset.part!, part]));
    paint = progress => {
      // The record tips at `begin`. Then the mountain rises with the dot circling it, the flag goes in, and the laptop opens.
      const part = (from: number, to: number) => clamp((progress - from) / (to - from)), rest = (share: number) => lerp(begin, 1, share);
      scene((name, attribute, value) => {
        const key = `${name} ${attribute}`;
        if (written.get(key) === value) return;
        written.set(key, value);
        const element = parts.get(name)!;
        if (attribute === "after") { if (value) parts.get(String(value))!.after(element); else parts.get("world")!.append(element); }
        else if (attribute === "text") element.textContent = String(value); else element.setAttribute(attribute, String(value));
      }, progress < begin ? progress / begin * SPIN_END : SPIN_END + (1 - SPIN_END) * part(begin, rest(0.6)), part(rest(0.59), rest(0.7)), part(rest(0.7), rest(0.97)));
      current = progress; host.dataset.progress = progress.toFixed(3);
    };
    current = -1; measure();
  }
  function measure() {
    const variant = variants[narrow.matches ? "narrow" : "wide"], scale = art.getBoundingClientRect().width / variant.width;
    // These are positions of the track's top edge in the viewport. CSS holds the drawing at `top` until the track has passed.
    const top = Number.parseFloat(getComputedStyle(host).top) || 0;
    start = innerHeight * 0.8; end = Math.min(start - 1, top - (track.offsetHeight - host.offsetHeight));
    // Nothing changes shape until the whole record has been in view for a moment.
    begin = clamp((start - innerHeight + recordBottom(variant) * scale + 50) / (start - end), 0.08, 0.4);
    // A phone's address bar resizes the page mid-scroll, so ease to the new position instead of snapping.
    stale = true; kick();
  }
  const target = () => reduce.matches ? 1 : clamp((start - track.getBoundingClientRect().top) / (start - end));
  function tick(now: number) {
    frame = 0;
    const goal = target(), elapsed = Math.min(64, now - (last || now - 16)); last = now;
    // A short ease, like the trail's, so a page jump does not snap.
    let next = current < 0 || reduce.matches || !visible ? goal : current + (goal - current) * (1 - Math.exp(-elapsed / 80));
    if (Math.abs(goal - next) < 0.0008) next = goal;
    if (next !== current || stale) { stale = false; paint!(next); }
    if (next !== goal) kick(); else last = 0;
  }
  function kick() { if (!frame) frame = requestAnimationFrame(tick); }

  const resize = new ResizeObserver(measure), watch = new IntersectionObserver(entries => { visible = entries.at(-1)!.isIntersecting; kick(); });
  choose();
  resize.observe(host); watch.observe(host);
  // Off screen, scrolling does no work and asks for no frames.
  addEventListener("scroll", () => { if (visible) kick(); }, { passive: true, signal });
  addEventListener("resize", measure, { signal });
  narrow.addEventListener("change", choose, { signal }); reduce.addEventListener("change", kick, { signal });
  return () => { abort.abort(); resize.disconnect(); watch.disconnect(); cancelAnimationFrame(frame); };
}
