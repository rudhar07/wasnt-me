import type { LogEntry, PlayerId } from '@wasnt-me/engine';

/*
 * The shown card sliding along the players strip, face down, from whoever showed it to whoever
 * asked. Only public facts go in: who showed (`by`) and who asked (`to`), never the card.
 */

export type Handover = { seq: number; from: PlayerId; to: PlayerId };

/** The card handed over in the log line `seq` (a `disproved` line), or null if it isn't one. */
export function handoverAt(log: LogEntry[], seq: number | undefined): Handover | null {
  if (seq === undefined) return null;
  for (let i = log.length - 1; i >= 0; i--) {
    const l = log[i]!;
    if (l.seq < seq) break;
    if (l.seq === seq) return l.event.type === 'disproved' && l.event.by !== l.event.to ? { seq, from: l.event.by, to: l.event.to } : null;
  }
  return null;
}

/** A chip's mugshot centre (x) and its top edge (y), in the strip box's own coordinates. */
export type Spot = { x: number; y: number };

/** Where the card starts and ends, and whether each end is off the visible strip. */
export type SlidePath = { x0: number; y0: number; x1: number; y1: number; fromOff: boolean; toOff: boolean };

/** How far in from the strip's edges an offscreen end is pinned, so the card stays in sight. */
export const EDGE = 14;

/**
 * The path for a strip `width` px wide. A chip scrolled out of sight pins its end to that edge, so
 * the card comes in from (or leaves by) the side its player is on. Null when both ends are out of
 * sight on the same side: nothing of the slide would be seen.
 */
export function slidePath(from: Spot, to: Spot, width: number): SlidePath | null {
  const pin = (x: number) => Math.min(Math.max(x, EDGE), Math.max(EDGE, width - EDGE));
  const out = (x: number) => (x < EDGE ? -1 : x > width - EDGE ? 1 : 0);
  const a = out(from.x);
  const b = out(to.x);
  if (a !== 0 && a === b) return null;
  return { x0: pin(from.x), y0: from.y, x1: pin(to.x), y1: to.y, fromOff: a !== 0, toOff: b !== 0 };
}

/** How long the slide takes, start to fade. */
export const SLIDE_MS = 780;

/**
 * The slide as Web Animation keyframes: the card lifts off the shower's mugshot, arcs along the
 * strip with a little spin, drops onto the asker's and fades. An end that's off the strip fades
 * there instead of popping out of nothing.
 */
export function slideKeyframes(p: SlidePath): Keyframe[] {
  const dx = p.x1 - p.x0;
  const lift = Math.min(22, 8 + Math.abs(dx) * 0.08);
  const tilt = dx >= 0 ? 1 : -1;
  const at = (t: number, extraY = 0) => `${p.x0 + dx * t}px ${p.y0 + (p.y1 - p.y0) * t + extraY}px`;
  return [
    { offset: 0, translate: at(0), rotate: `${-14 * tilt}deg`, scale: '0.5', opacity: p.fromOff ? 0 : 0.2 },
    { offset: 0.15, translate: at(0, -lift * 0.6), rotate: `${-8 * tilt}deg`, scale: '1', opacity: 1, easing: 'cubic-bezier(0.45, 0, 0.3, 1)' },
    { offset: 0.5, translate: at(0.5, -lift), rotate: `${4 * tilt}deg`, scale: '1.05', opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
    { offset: 0.78, translate: at(1), rotate: `${10 * tilt}deg`, scale: '0.95', opacity: 1 },
    { offset: 0.86, translate: at(1, -3), rotate: `${6 * tilt}deg`, scale: '0.9', opacity: 1 },
    { offset: 1, translate: at(1), rotate: `${6 * tilt}deg`, scale: '0.6', opacity: 0 },
  ];
}
