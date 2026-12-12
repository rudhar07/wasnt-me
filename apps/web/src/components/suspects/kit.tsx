// The suspect kit: shared pieces every mugshot is built from, so the whole cast reads as one
// set with Alibi. One blob body with a thick dark-brown outline and a soft top-left light,
// Alibi's eye construction, swappable brows and mouths per mood, a police height-chart
// backdrop, and one "unify" filter (warm grade + paper grain) laid over every portrait.

import type { ReactNode } from 'react';

export type SuspectMood = 'neutral' | 'smug' | 'sweating' | 'caught' | 'celebrating';
export const SUSPECT_MOODS: readonly SuspectMood[] = ['neutral', 'smug', 'sweating', 'caught', 'celebrating'];

/** Outline ink: a dark brown, a touch warmer than the app's ink. */
export const INK = '#24170f';
export const OUT = 2.6;
/** The app's muted red accent. */
export const RED = '#A3322A';
export const RED_LO = '#76211b';
export const PAPER = '#e6dcc4';
export const WHITE = '#fbf6ea';
export const IRIS = '#5a3420';

export type Tone = { hi: string; mid: string; lo: string };
export const tone = (hi: string, mid: string, lo: string): Tone => ({ hi, mid, lo });

/** Ids for one portrait; `n` names the piece. */
export type Ids = (n: string) => string;
export const url = (ids: Ids, n: string) => `url(#${ids(n)})`;

/** Soft top-left light, like Alibi's body. */
export function BodyGradient({ id, t, cx = 0.36, cy = 0.28 }: { id: string; t: Tone; cx?: number; cy?: number }) {
  return (
    <radialGradient id={id} cx={cx} cy={cy} r="0.85">
      <stop offset="0" stopColor={t.hi} />
      <stop offset="0.55" stopColor={t.mid} />
      <stop offset="1" stopColor={t.lo} />
    </radialGradient>
  );
}

/** A filled, outlined shape with the soft light. */
export function Blob({ d, fill, stroke = INK, w = OUT }: { d: string; fill: string; stroke?: string; w?: number }) {
  return <path d={d} fill={fill} stroke={stroke} strokeWidth={w} strokeLinejoin="round" />;
}

/** The little white glint every body gets, top-left. */
export function Glint({ x, y, rx = 8, ry = 4, rot = -28, o = 0.28 }: { x: number; y: number; rx?: number; ry?: number; rot?: number; o?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity={o} transform={`rotate(${rot} ${x} ${y})`} />;
}

/** Alibi's mitten hand, in any colour, with an outline. */
export function Mitten({ x, y, t, rot = 0, thumbLeft = false }: { x: number; y: number; t: Tone; rot?: number; thumbLeft?: boolean }) {
  const tx = thumbLeft ? x - 6.5 : x + 6.5;
  return (
    <g transform={rot ? `rotate(${rot} ${x} ${y})` : undefined}>
      <ellipse cx={tx} cy={y + 2} rx="3.2" ry="4.2" fill={t.mid} stroke={INK} strokeWidth="2" transform={`rotate(${thumbLeft ? -30 : 30} ${tx} ${y + 2})`} />
      <rect x={x - 6.5} y={y - 8.5} width="13" height="16" rx="6.5" fill={t.mid} stroke={INK} strokeWidth="2.2" />
      <path d={`M${x - 2.2} ${y - 7.5} V${y - 3} M${x + 2.2} ${y - 7.5} V${y - 3}`} stroke={t.lo} strokeWidth="1.1" strokeLinecap="round" />
      <ellipse cx={x - 2} cy={y - 3.5} rx="2" ry="3" fill="#fff" opacity=".22" />
    </g>
  );
}

// ---------------------------------------------------------------------------------------------
// Faces

export type EyeKind = 'open' | 'wide' | 'half' | 'tired' | 'side' | 'happy' | 'puppy' | 'shut' | 'sly';
export type BrowKind = 'flat' | 'raised' | 'worried' | 'stern' | 'cocky' | 'high' | 'unimpressed' | 'up' | 'none';
export type MouthKind =
  | 'smile'
  | 'smirk'
  | 'half'
  | 'forced'
  | 'flat'
  | 'frown'
  | 'wobble'
  | 'o'
  | 'grin'
  | 'shh'
  | 'w'
  | 'gasp'
  | 'cheese';
export type Fx = 'sweat' | 'sparkle' | 'bags' | 'blush' | 'shock';

export type Expr = { eyes: EyeKind; brows: BrowKind; mouth: MouthKind; fx?: Fx[]; gaze?: { x: number; y: number } };

/** Moods every suspect shares; a suspect sets its own neutral and may override any of these. */
export const MOOD_DEFAULTS: Record<Exclude<SuspectMood, 'neutral'>, Expr> = {
  smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk', gaze: { x: 2.4, y: 0.6 } },
  sweating: { eyes: 'open', brows: 'worried', mouth: 'wobble', fx: ['sweat'], gaze: { x: -2.6, y: 0.4 } },
  caught: { eyes: 'wide', brows: 'high', mouth: 'gasp', fx: ['shock'] },
  celebrating: { eyes: 'happy', brows: 'up', mouth: 'grin', fx: ['sparkle', 'blush'] },
};

export type FaceGeo = {
  /** Centre between the eyes. */
  x: number;
  y: number;
  /** Half the distance between the eyes. */
  spread?: number;
  /** Eye radius (Alibi's is ~9.5). */
  r?: number;
  /** Where the mouth sits, below the eyes. */
  mouthY?: number;
  mouthX?: number;
  mouthW?: number;
  /** Lid colour (the skin around the eyes). */
  lid: string;
  /** Cheek blush colour; null for none. */
  cheek?: string | null;
  cheekY?: number;
};

const sq = (n: number) => n * n;

/** The top of an ellipse cut off at y = cut: a closed path for an eyelid. */
function lidPath(cx: number, cy: number, rx: number, ry: number, cut: number, tilt = 0) {
  const pad = 0.6;
  const RX = rx + pad;
  const RY = ry + pad;
  const dy = cut - cy;
  const dx = RX * Math.sqrt(Math.max(0, 1 - sq(dy / RY)));
  const large = cut > cy ? 1 : 0;
  return `M${cx - dx} ${cut - tilt} A${RX} ${RY} 0 ${large} 1 ${cx + dx} ${cut + tilt} Z`;
}

function Eye({ cx, cy, r, kind, gaze, lid, far, side }: { cx: number; cy: number; r: number; kind: EyeKind; gaze: { x: number; y: number }; lid: string; far: boolean; side: -1 | 1 }) {
  const k = far ? 0.9 : 1;
  const rx = r * k * (kind === 'wide' ? 1.12 : 1);
  const ry = r * 1.1 * k * (kind === 'wide' ? 1.14 : 1);
  if (kind === 'happy') {
    return <path d={`M${cx - rx} ${cy + 2} Q${cx} ${cy - ry - 1} ${cx + rx} ${cy + 2}`} stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />;
  }
  if (kind === 'shut') {
    return <path d={`M${cx - rx} ${cy - 1} Q${cx} ${cy + ry * 0.7} ${cx + rx} ${cy - 1}`} stroke={INK} strokeWidth="3.4" strokeLinecap="round" fill="none" />;
  }
  const ir = kind === 'wide' ? r * 0.36 : kind === 'puppy' ? r * 0.7 : r * 0.56;
  const g = kind === 'side' ? { x: -r * 0.42, y: 1 } : gaze;
  const px = cx + g.x * k;
  const py = cy + g.y * k + (kind === 'half' || kind === 'tired' || kind === 'side' || kind === 'sly' ? 2 : 0);
  const cut =
    kind === 'half' ? cy - ry * 0.1 : kind === 'tired' ? cy + ry * 0.05 : kind === 'side' ? cy - ry * 0.2 : kind === 'sly' ? cy + ry * 0.15 : null;
  // a lid tilt: smug/sly lids slope down toward the outside; tired lids droop outward
  const tilt = kind === 'half' || kind === 'sly' ? side * 1.4 : kind === 'tired' ? side * 1.2 : 0;
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={WHITE} />
      <circle cx={px} cy={py} r={ir} fill={IRIS} />
      <circle cx={px} cy={py} r={ir * 0.62} fill={INK} />
      <circle cx={px + ir * 0.32} cy={py - ir * 0.36} r={kind === 'puppy' ? 2 : 1.4} fill="#fff" />
      <circle cx={px - ir * 0.3} cy={py + ir * 0.32} r={kind === 'puppy' ? 1.1 : 0.7} fill="#fff" opacity=".85" />
      {cut !== null && (
        <>
          <path d={lidPath(cx, cy, rx, ry, cut, tilt)} fill={lid} />
          <path d={`M${cx - rx - 0.6} ${cut - tilt} L${cx + rx + 0.6} ${cut + tilt}`} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={INK} strokeWidth="1.9" />
    </g>
  );
}

function Brows({ kind, lx, rx, top }: { kind: BrowKind; lx: number; rx: number; top: number }) {
  if (kind === 'none') return null;
  const t = top;
  const L: Record<Exclude<BrowKind, 'none'>, [string, string]> = {
    flat: [`M${lx - 8} ${t + 1} Q${lx} ${t - 2} ${lx + 7} ${t}`, `M${rx - 7} ${t} Q${rx} ${t - 2} ${rx + 8} ${t + 1}`],
    raised: [`M${lx - 8} ${t - 1} Q${lx} ${t - 6} ${lx + 7} ${t - 3}`, `M${rx - 7} ${t - 3} Q${rx} ${t - 6} ${rx + 8} ${t - 1}`],
    worried: [`M${lx - 8} ${t + 1} Q${lx} ${t - 1} ${lx + 7} ${t - 5}`, `M${rx - 7} ${t - 5} Q${rx} ${t - 1} ${rx + 8} ${t + 1}`],
    stern: [`M${lx - 8} ${t - 3} L${lx + 7} ${t + 2}`, `M${rx - 7} ${t + 2} L${rx + 8} ${t - 3}`],
    cocky: [`M${lx - 8} ${t + 1} L${lx + 7} ${t + 2.5}`, `M${rx - 7} ${t - 2} Q${rx} ${t - 8} ${rx + 8} ${t - 3}`],
    high: [`M${lx - 8} ${t - 4} Q${lx} ${t - 10} ${lx + 7} ${t - 6}`, `M${rx - 7} ${t - 6} Q${rx} ${t - 10} ${rx + 8} ${t - 4}`],
    unimpressed: [`M${lx - 8} ${t + 2.5} L${lx + 7} ${t + 3}`, `M${rx - 7} ${t + 1} L${rx + 8} ${t - 1}`],
    up: [`M${lx - 8} ${t - 1} Q${lx} ${t - 7} ${lx + 7} ${t - 2}`, `M${rx - 7} ${t - 2} Q${rx} ${t - 7} ${rx + 8} ${t - 1}`],
  };
  return (
    <>
      {L[kind].map((d) => (
        <path key={d} d={d} stroke={INK} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      ))}
    </>
  );
}

function Mouth({ kind, x, y, w }: { kind: MouthKind; x: number; y: number; w: number }) {
  const h = w / 2;
  const s = { stroke: INK, strokeWidth: 3.2, strokeLinecap: 'round' as const, fill: 'none' };
  switch (kind) {
    case 'smile':
      return <path d={`M${x - h} ${y - 1} Q${x} ${y + 5} ${x + h} ${y - 1}`} {...s} />;
    case 'smirk':
      return <path d={`M${x - h} ${y} Q${x + 1} ${y + 3.5} ${x + h + 1} ${y - 4}`} {...s} />;
    case 'half':
      return <path d={`M${x - h * 0.6} ${y + 1} Q${x + 2} ${y + 2.5} ${x + h} ${y - 2.5}`} {...s} />;
    case 'flat':
      return <path d={`M${x - h * 0.7} ${y + 1} L${x + h * 0.7} ${y}`} {...s} />;
    case 'frown':
      return <path d={`M${x - h * 0.8} ${y + 3} Q${x} ${y - 2.5} ${x + h * 0.8} ${y + 3}`} {...s} />;
    case 'wobble':
      return <path d={`M${x - h} ${y + 1} q${h / 4} -3 ${h / 2} 0 t${h / 2} 0 t${h / 2} 0 t${h / 2} 0`} {...s} strokeWidth={2.8} />;
    case 'shh':
      return <ellipse cx={x} cy={y} rx="2.4" ry="2" fill="none" stroke={INK} strokeWidth="2.6" />;
    case 'w':
      return <path d={`M${x - 6} ${y - 1} Q${x - 3} ${y + 3.5} ${x} ${y} Q${x + 3} ${y + 3.5} ${x + 6} ${y - 1}`} {...s} strokeWidth={2.6} />;
    case 'o':
      return <ellipse cx={x} cy={y + 1} rx="3.4" ry="4" fill={INK} />;
    case 'gasp':
      return (
        <>
          <ellipse cx={x} cy={y + 2} rx="5.4" ry="6.4" fill={INK} />
          <ellipse cx={x} cy={y + 5.6} rx="3" ry="1.8" fill="#c96a5f" />
        </>
      );
    case 'forced':
      return (
        <>
          <path d={`M${x - h} ${y - 2} Q${x} ${y + 8} ${x + h} ${y - 2} Z`} fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d={`M${x - h + 2} ${y - 0.6} Q${x} ${y + 4.4} ${x + h - 2} ${y - 0.6} Z`} fill={WHITE} />
          <path d={`M${x - 3} ${y} V${y + 2.6} M${x + 3} ${y} V${y + 2.6}`} stroke={INK} strokeWidth=".9" />
        </>
      );
    case 'cheese':
      return (
        <>
          <path d={`M${x - h} ${y - 2} Q${x} ${y + 10} ${x + h} ${y - 2} Z`} fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d={`M${x - h + 2} ${y - 0.8} H${x + h - 2}`} stroke={WHITE} strokeWidth="2.2" />
        </>
      );
    case 'grin':
      return (
        <>
          <path d={`M${x - h - 1} ${y - 3} Q${x} ${y + 13} ${x + h + 1} ${y - 3} Z`} fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d={`M${x - h + 1.5} ${y - 1.6} H${x + h - 1.5}`} stroke={WHITE} strokeWidth="2.2" />
          <path d={`M${x - 4.5} ${y + 5} Q${x} ${y + 8} ${x + 4.5} ${y + 5}`} stroke="#c96a5f" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      );
  }
}

export function Drop({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      d={`M${x} ${y} Q${x + 5 * s} ${y + 8.5 * s} ${x} ${y + 12 * s} Q${x - 5 * s} ${y + 8.5 * s} ${x} ${y}Z`}
      fill="#a9cfd8"
      stroke={INK}
      strokeWidth="1.5"
    />
  );
}

export function Star({ x, y, s = 1, fill = '#d9a441' }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      d={`M${x} ${y - 6 * s} L${x + 1.8 * s} ${y - 1.8 * s} L${x + 6 * s} ${y} L${x + 1.8 * s} ${y + 1.8 * s} L${x} ${y + 6 * s} L${x - 1.8 * s} ${y + 1.8 * s} L${x - 6 * s} ${y} L${x - 1.8 * s} ${y - 1.8 * s}Z`}
      fill={fill}
      stroke={INK}
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  );
}

/** The face: eyes, brows, mouth and the mood's effects. 3/4 view: the far (right) eye is a bit smaller. */
export function Face({ geo, expr }: { geo: FaceGeo; expr: Expr }) {
  const sp = geo.spread ?? 11.5;
  const r = geo.r ?? 8.6;
  const lx = geo.x - sp;
  const rx = geo.x + sp;
  const gaze = expr.gaze ?? { x: 1.6, y: 0.6 };
  const top = geo.y - r * 1.1 - 4.5;
  const my = geo.mouthY ?? geo.y + r + 9;
  const mx = geo.mouthX ?? geo.x + 1.5;
  const mw = geo.mouthW ?? 14;
  const fx = expr.fx ?? [];
  const cheekY = geo.cheekY ?? geo.y + r + 3;
  return (
    <g>
      {geo.cheek !== null && (
        <>
          <ellipse cx={lx - 5} cy={cheekY} rx="5" ry="3" fill={geo.cheek ?? '#d0574a'} opacity={fx.includes('blush') ? 0.45 : 0.25} />
          <ellipse cx={rx + 5} cy={cheekY} rx="4.4" ry="2.8" fill={geo.cheek ?? '#d0574a'} opacity={fx.includes('blush') ? 0.45 : 0.25} />
        </>
      )}
      {fx.includes('bags') && (
        <>
          <path d={`M${lx - 6} ${geo.y + r + 1.5} Q${lx} ${geo.y + r + 5} ${lx + 6} ${geo.y + r + 1.5}`} stroke="#5b3b4f" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".7" />
          <path d={`M${rx - 5.5} ${geo.y + r + 1} Q${rx} ${geo.y + r + 4.4} ${rx + 5.5} ${geo.y + r + 1}`} stroke="#5b3b4f" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".7" />
        </>
      )}
      <Eye cx={lx} cy={geo.y} r={r} kind={expr.eyes} gaze={gaze} lid={geo.lid} far={false} side={-1} />
      <Eye cx={rx} cy={geo.y} r={r} kind={expr.eyes} gaze={gaze} lid={geo.lid} far side={1} />
      <Brows kind={expr.brows} lx={lx} rx={rx} top={top} />
      <Mouth kind={expr.mouth} x={mx} y={my} w={mw} />
    </g>
  );
}

/** Mood effects that sit around the head (sweat, sparkles, shock lines). */
export function MoodFx({ fx, head }: { fx: Fx[]; head: { l: number; r: number; top: number; y: number } }) {
  return (
    <g>
      {fx.includes('sweat') && (
        <>
          <Drop x={head.r + 3} y={head.y - 22} s={1.05} />
          <Drop x={head.l - 2} y={head.y - 10} s={0.8} />
        </>
      )}
      {fx.includes('shock') && (
        <g stroke={INK} strokeWidth="2.6" strokeLinecap="round">
          <path d={`M${head.l - 4} ${head.top + 8} l-7 -6`} />
          <path d={`M${head.l - 7} ${head.top + 19} l-9 -1`} />
          <path d={`M${head.r + 4} ${head.top + 8} l7 -6`} />
          <path d={`M${head.r + 7} ${head.top + 19} l9 -1`} />
        </g>
      )}
      {fx.includes('sparkle') && (
        <>
          <Star x={head.l - 5} y={head.top + 6} s={1.1} />
          <Star x={head.r + 6} y={head.top + 16} s={0.8} fill={RED} />
          <Star x={head.r + 2} y={head.top - 3} s={0.55} fill="#efe3c6" />
        </>
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------------------------
// Backdrop and the unify pass

/** Aged-paper polaroid with faint police height-chart lines (no numbers: no text in the art). */
export function Backdrop({ ids }: { ids: Ids }) {
  const lines = [];
  for (let y = 10; y < 120; y += 10) {
    const major = (y / 10) % 2 === 0;
    lines.push(<path key={y} d={`M0 ${y} H120`} stroke="#8e7d5d" strokeWidth={major ? 0.9 : 0.5} opacity={major ? 0.55 : 0.4} />);
    lines.push(<path key={`t${y}`} d={`M0 ${y} H${major ? 10 : 6} M120 ${y} H${major ? 110 : 114}`} stroke="#6f5f43" strokeWidth={major ? 1.3 : 0.9} opacity=".6" />);
  }
  return (
    <g>
      <defs>
        <radialGradient id={ids('bg')} cx="0.38" cy="0.32" r="0.85">
          <stop offset="0" stopColor="#ddd2b8" />
          <stop offset="0.7" stopColor="#cfc2a5" />
          <stop offset="1" stopColor="#b9aa89" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={url(ids, 'bg')} />
      {lines}
    </g>
  );
}

/** Warm grade (slightly desaturated, sepia-leaning) plus a faint paper grain, applied to the whole portrait. */
export function UnifyFilter({ id }: { id: string }) {
  return (
    <filter id={id} x="0" y="0" width="120" height="120" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
      <feColorMatrix in="SourceGraphic" type="saturate" values="0.82" result="s" />
      <feColorMatrix in="s" type="matrix" values="1.02 0 0 0 0.012  0 0.99 0 0 0.004  0 0 0.9 0 0  0 0 0 1 0" result="w" />
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0 0.12  0.55 0 0 0 -0.26" result="g" />
      <feComposite in="g" in2="w" operator="in" result="gi" />
      <feMerge>
        <feMergeNode in="w" />
        <feMergeNode in="gi" />
      </feMerge>
    </filter>
  );
}

/** A suspect drawing: everything a portrait needs to place one character. */
export type Suspect = {
  /** Neutral = the suspect's default expression. */
  neutral: Expr;
  moods?: Partial<Record<Exclude<SuspectMood, 'neutral'>, Partial<Expr>>>;
  /** Draw the character (body, clothes, face via the given `face` node, props). */
  draw: (p: { ids: Ids; mood: SuspectMood; expr: Expr; face: (geo: FaceGeo) => ReactNode }) => ReactNode;
  /** Head box for mood effects. */
  head: { l: number; r: number; top: number; y: number };
};

export function exprFor(s: Suspect, mood: SuspectMood): Expr {
  if (mood === 'neutral') return s.neutral;
  return { ...MOOD_DEFAULTS[mood], ...(s.moods?.[mood] ?? {}) };
}

/** Standard shoulders: clothing worn over the lower body, wider than the body, with a scoop neckline. */
export const SHOULDERS = 'M6 124 C7 108 17 99 33 96 C44 101 76 101 87 96 C103 99 113 108 114 124 Z';

export function Clothes({ d = SHOULDERS, t, id }: { d?: string; t: Tone; id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor={t.hi} />
          <stop offset="0.5" stopColor={t.mid} />
          <stop offset="1" stopColor={t.lo} />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id})`} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
    </>
  );
}
