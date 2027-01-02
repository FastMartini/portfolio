import { useId } from "react";

export type Award = {
  // What screen readers announce. The stamp prints the same facts in pieces.
  label: string;
  place: string;
  top: string;
  bottom: string;
  ink: "copper" | "pine";
};

const pine = (x: number, y: number) => `M${x} ${y}l4.5 7h-2.5l3.5 6h-11l3.5-6h-2.5z`;

// An inked stamp, like the ones hikers collect in a trail passport.
export function AwardStamp({ award }: { award: Award }) {
  const id = useId();
  const top = `${id}top`, bottom = `${id}bottom`, worn = `${id}worn`, cut = `${id}cut`;
  return (
    <div className="waypoint-stamp" data-ink={award.ink} role="img" aria-label={award.label}>
      <svg aria-hidden="true" viewBox="0 0 120 120">
        <defs>
          <path id={top} d="M15 60a45 45 0 0 1 90 0" />
          <path id={bottom} d="M8.5 60a51.5 51.5 0 0 0 103 0" />
          {/* Uneven edges and small gaps, as if the ink didn't take everywhere. */}
          <filter id={worn} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" result="paper" />
            <feDisplacementMap in="SourceGraphic" in2="paper" scale="1.3" result="ink" />
            <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="3" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 5.6" />
            <feComposite in="ink" operator="in" />
          </filter>
          <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
            <rect width="120" height="120" fill="#fff" />
            <text className="waypoint-stamp-place" x="60" y="66" textAnchor="middle" fill="#000">{award.place}</text>
          </mask>
        </defs>
        <g filter={`url(#${worn})`} fill="currentColor">
          <circle cx="60" cy="60" r="57.5" fill="none" stroke="currentColor" strokeWidth="3" />
          {/* Two arcs, so the inner ring stops at the band instead of crossing its letters. */}
          <path d="M22.3 46.5a40 40 0 0 1 75.4 0M22.3 74.5a40 40 0 0 0 75.4 0" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <text className="waypoint-stamp-ring"><textPath href={`#${top}`} startOffset="50%" textAnchor="middle">{award.top}</textPath></text>
          <text className="waypoint-stamp-ring"><textPath href={`#${bottom}`} startOffset="50%" textAnchor="middle">{award.bottom}</textPath></text>
          <path d="M31 47 45 35l5 4 11-9 12 10 4-3 12 10z" />
          <path d="M61 31v-7l7 2.5-7 2.5" stroke="currentColor" strokeWidth="1.2" />
          <rect x="5" y="49" width="110" height="23" rx="2" mask={`url(#${cut})`} />
          <path d={[pine(46, 77), pine(60, 79), pine(74, 77)].join("")} />
        </g>
      </svg>
    </div>
  );
}
