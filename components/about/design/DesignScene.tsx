import { Fragment, type SVGAttributes } from "react";
import { laptopBase, waveform } from "./laptop";
import { LAYERS } from "./mountain";
import { buildScene, type Variant } from "./scene";

/** Draws the finished picture as plain markup, so it needs no JavaScript. The browser then moves these same elements. */
export function DesignScene({ variant: v }: { variant: Variant }) {
  const parts: Record<string, Record<string, string | number>> = {};
  // The finished mountain is less than half size, so fewer points look the same and keep the HTML smaller.
  buildScene(v, 0.6)((part, attribute, value) => { if (attribute !== "after") (parts[part] ??= {})[attribute.replace(/-./g, c => c[1].toUpperCase())] = value; }, 1, 1, 1);
  const part = (name: string) => { const { text, ...attributes } = parts[name] ?? {}; return { "data-part": name, ...(text === undefined ? null : { children: text }), ...attributes } as SVGAttributes<SVGElement>; };
  const { radius: R, laptop: l } = v, base = laptopBase(v), id = `design-${v.name}`, label = R * 0.31, track = label * 0.68, shine = R * 0.97;
  const wedge = (angle: number) => `M0 0L${[angle, angle + 0.34].map(a => `${(Math.cos(a) * shine).toFixed(1)} ${(Math.sin(a) * shine).toFixed(1)}`).join(`A${shine} ${shine} 0 0 1 `)}Z`;
  const { length, pivot } = v.arm;
  return <svg className={`design-scene design-scene--${v.name}`} viewBox={`0 0 ${v.width} ${v.height}`} data-variant={v.name}>
    <g {...part("laptop")}>
      <g transform={`translate(${v.cx} ${v.hinge})`}>
        <ellipse className="design-shadow" cy={l.depth + l.lip} rx={l.width / 2 + l.flare * 1.3} ry={l.lip * 1.85} />
        <path className="stone-dark" d={base.edge} /><path className="stone-lit" d={base.top} />
        <path className="laptop-keys" d={base.keys} /><path className="laptop-pad" d={base.pad} />
        <path className="laptop-shell" strokeWidth={l.round} {...part("shell")} /><path className="laptop-screen" {...part("screen")} />
        <g {...part("desktop")}>
          {[0, 1, 2].map(i => <circle className="laptop-dot" key={i} cx={base.left + l.dot + i * l.dot * 3.6} cy={base.head - l.dot} r={l.dot} />)}
          <text className="laptop-tab" x={base.left + l.dot * 13} y={base.head}>design-idea.ts</text>
          {v.code.map((line, i) => <text className="laptop-code" key={line} x={base.left} y={base.head + l.codeTop + i * l.codeGap} {...part(`typed-${i}`)} />)}
          <g {...part("player")}>
            <circle className="laptop-vinyl" r={l.disc} /><circle className="groove" r={l.disc * 0.72} />
            <circle className="laptop-label" r={l.disc * 0.36} /><circle className="laptop-screen" cx={l.disc * 0.2} r={l.disc * 0.09} />
          </g>
          <path className="laptop-bars" strokeWidth={l.barGap / 2} opacity="0.25" d={waveform(v, l.bars)} /><path className="laptop-bars" strokeWidth={l.barGap / 2} {...part("bars")} />
        </g>
      </g>
    </g>
    <g {...part("world")}>
      <ellipse className="design-shadow" {...part("shadow")} />
      {/* Lowest ring first, so nearer rings cover what is behind them. */}
      {Array.from({ length: LAYERS }, (_, i) => <Fragment key={i}>
        <path className="stone-mid" {...part(`lit-${i}`)} /><path className="stone-dark" {...part(`dark-${i}`)} />
        <path className="vinyl" {...part(`vinyl-${i}`)} /><path className={`rock${i > LAYERS - 5 ? " rock--snow" : ""}`} {...part(`rock-${i}`)} />
        <path className="groove" {...part(`groove-${i}`)} /><path className="route" {...part(`route-${i}`)} /><g data-part={`ring-${i}`} />
      </Fragment>)}
      <g {...part("rock-code")}>{v.code.map((line, i) => <Fragment key={line}>
        <path id={`${id}-code-${i}`} fill="none" {...part(`code-path-${i}`)} />
        <text className="rock-code" {...part(`code-${i}`)}><textPath href={`#${id}-code-${i}`} startOffset="36%" textAnchor="middle">{line.trim()}</textPath></text>
      </Fragment>)}</g>
      <g className="record-sheen" {...part("sheen")}><path d={wedge(-0.62)} /><path d={wedge(Math.PI - 0.62)} /></g>
      <g className="record-label" {...part("label")}>
        <circle r={label} /><circle className="record-hole" r={R * 0.022} />
        <path id={`${id}-label`} fill="none" d={`M${-track} 0A${track} ${track} 0 1 1 ${track} 0A${track} ${track} 0 1 1 ${-track} 0`} />
        <text><textPath href={`#${id}-label`}>{v.labelText}</textPath></text>
      </g>
      <g {...part("arm")}>
        <path className="tonearm-rod" d={`M0 0V${length - 22}L-9 ${length}`} /><path className="tonearm-head" d={`M-3 ${length - 15}L-15 ${length - 7}L-20 ${length + 11}L-8 ${length + 13}Z`} />
        <circle className="tonearm-base" r={pivot} /><circle className="record-hole" r={pivot / 3} />
      </g>
      <g {...part("summit")}><g {...part("flag")}>
        <path className="flag-cloth" d="M0 -37.5C5 -40.5 10 -34.5 17 -37.5L15.6 -32L17 -26.5C10 -23.5 5 -29.5 0 -26.5Z" {...part("cloth")} /><path className="flag-pole" d="M0 0V-39" />
      </g></g>
      <circle className="needle" r={v.needle} {...part("needle")} />
    </g>
  </svg>;
}
