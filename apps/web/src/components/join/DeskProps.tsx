/**
 * Bits and pieces lying on the desk. Decoration only: hidden from screen readers and never
 * in the way of a tap.
 */

/** A steel paper clip, drawn as one bent wire. */
export function PaperClip({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 64" className={`pointer-events-none ${className}`} fill="none">
      <path
        d="M8 18 V48 a5 5 0 0 0 10 0 V12 a8 8 0 0 0 -16 0 V50 a10 10 0 0 0 20 0 V22"
        stroke="#8D8A84"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The ring a mug left behind: a broken brown circle, darker at the rim. */
export function CoffeeRing({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none block rounded-full ${className}`}
      style={{
        background:
          'radial-gradient(circle, transparent 58%, rgb(122 78 34 / 0.22) 62%, rgb(122 78 34 / 0.08) 66%, transparent 70%)',
        maskImage: 'conic-gradient(#000 0 70%, transparent 74% 80%, #000 86%)',
      }}
    />
  );
}

/** The string tying a tag on, looping off to somewhere outside the picture. */
export function TagString({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 60 40" className={`pointer-events-none ${className}`} fill="none">
      <path d="M58 36 C40 34 30 6 8 14 C2 16 2 22 8 22" stroke="#B9A58A" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/*
 * Clutter for the empty desk round the landing page's case, drawn in the same ink line as the
 * icons: one stroke colour (the surface's muted ink, set by the caller's text colour and kept
 * faint), no fills. Each one is aria-hidden and takes no taps.
 */
const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  vectorEffect: 'non-scaling-stroke',
} as const;

function Prop({ viewBox, className = '', children }: { viewBox: string; className?: string; children: React.ReactNode }) {
  return (
    <svg aria-hidden focusable="false" viewBox={viewBox} className={`pointer-events-none select-none ${className}`}>
      <g {...LINE}>{children}</g>
    </svg>
  );
}

/** Where a mug stood: two broken rings, one a little off the other, and a drip. */
export function InkCoffeeRing({ className }: { className?: string }) {
  return (
    <Prop viewBox="0 0 160 160" className={className}>
      <path d="M80 12 A68 68 0 1 1 22 46" />
      <path d="M134 60 A60 60 0 0 1 84 141" strokeDasharray="34 6 12 8" />
      <path d="M86 20 A62 62 0 0 0 26 92" opacity="0.6" />
      <path d="M150 104 q6 6 2 12 q-5 4 -9 -2" />
    </Prop>
  );
}

/** The corner of a snapshot sticking out from under something: border, picture, a scrap of tape. */
export function PhotoCorner({ className }: { className?: string }) {
  return (
    <Prop viewBox="0 0 200 170" className={className}>
      <path d="M8 8 H192 V162 H8 Z" />
      <path d="M20 20 H180 V124 H20 Z" />
      {/* A horizon and a sun: some long-ago crime scene. */}
      <path d="M20 96 L62 70 L92 88 L130 58 L180 92" />
      <circle cx="150" cy="44" r="10" />
      <path d="M70 -2 l40 18 M66 8 l40 18" opacity="0.7" />
    </Prop>
  );
}

/** A click pen with its clip, lying where it rolled. */
export function Pen({ className }: { className?: string }) {
  return (
    <Prop viewBox="0 0 220 28" className={className}>
      <path d="M6 14 L26 9 H180 a5 5 0 0 1 5 5 a5 5 0 0 1 -5 5 H26 Z" />
      <path d="M26 9 V19 M150 9 V19" />
      <path d="M185 11 H204 a3 3 0 0 1 0 6 H185" />
      <path d="M150 7 H196 V10" />
      <circle cx="6" cy="14" r="1.5" />
    </Prop>
  );
}

/** A desk stapler, shut. */
export function Stapler({ className }: { className?: string }) {
  return (
    <Prop viewBox="0 0 220 70" className={className}>
      {/* Base plate. */}
      <path d="M10 58 H206 a4 4 0 0 1 0 8 H10 a4 4 0 0 1 0 -8 Z" />
      {/* The arm, its rounded nose at the front. */}
      <path d="M14 58 V40 a10 10 0 0 1 10 -10 H176 c18 0 30 10 30 22 V58" />
      <path d="M24 30 V22 a6 6 0 0 1 6 -6 H150 c12 0 20 6 22 14" />
      <circle cx="34" cy="44" r="4" />
      <path d="M150 44 H186" opacity="0.6" />
    </Prop>
  );
}

/** A loose paper clip, the same bent wire as the one on the folder. */
export function LooseClip({ className }: { className?: string }) {
  return (
    <Prop viewBox="0 0 24 64" className={className}>
      <path d="M8 18 V48 a5 5 0 0 0 10 0 V12 a8 8 0 0 0 -16 0 V50 a10 10 0 0 0 20 0 V22" />
    </Prop>
  );
}
