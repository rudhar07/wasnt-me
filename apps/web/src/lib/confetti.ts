'use client';

// Celebrations drawn on one shared full-screen canvas (canvas-confetti), instead of a pile of DOM
// nodes. Everything here is a no-op on the server and with "Fewer animations".
import confetti from 'canvas-confetti';
import { prefersFewerAnimations } from './motionPref';
import { RED, RED_LIGHT } from './palette';

// The desk's own colours: evidence red, its lighter type red, aged paper and lamp amber.
export const CONFETTI_COLORS = [RED, RED_LIGHT, '#cfc2a5', '#d9a04a'];

/** Never more than this many pieces in the air at once, across every effect. */
const BUDGET = 150;
/** Roughly how long a piece lives (canvas-confetti's default 200 ticks at 60 fps), in ms. */
const LIFE = 3400;

let fire: confetti.CreateTypes | null = null;
let live: { n: number; until: number }[] = [];
const timers = new Set<number>();

/** The shared canvas, made the first time something celebrates. */
function cannon(): confetti.CreateTypes | null {
  if (typeof window === 'undefined') return null;
  if (fire) return fire;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.confetti = '';
  // Over the reveal (z-50 and its layers), under any dialog opened on top of it (z-60).
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:58';
  document.body.appendChild(canvas);
  fire = confetti.create(canvas, { resize: true, useWorker: true, disableForReducedMotion: true });
  return fire;
}

/** How many more pieces fit under the budget right now; books them if any. */
function take(want: number): number {
  const now = Date.now();
  live = live.filter((b) => b.until > now);
  const used = live.reduce((s, b) => s + b.n, 0);
  const n = Math.max(0, Math.min(want, BUDGET - used));
  if (n > 0) live.push({ n, until: now + LIFE });
  return n;
}

function shoot(opts: confetti.Options): void {
  const f = cannon();
  const n = take(opts.particleCount ?? 50);
  if (!f || n === 0) return;
  void f({ ...opts, particleCount: n });
}

function later(ms: number, run: () => void): void {
  const id = window.setTimeout(() => {
    timers.delete(id);
    run();
  }, ms);
  timers.add(id);
}

/** An evidence tag (a luggage-tag shape, hole and all), made once in the browser when first needed. */
let tag: confetti.Shape | null = null;
function evidenceTag(): confetti.Shape | null {
  if (!tag && typeof confetti.shapeFromPath === 'function') {
    try {
      tag = confetti.shapeFromPath({ path: 'M6 0 H22 V14 H6 L0 7 Z M5 6 A1.2 1.2 0 1 0 5 8 A1.2 1.2 0 1 0 5 6 Z' });
    } catch {
      // An old browser without Path2D: the paper scraps still fly.
    }
  }
  return tag;
}

/**
 * The big win: a cannon of paper scraps from each bottom corner, a shower of evidence tags out of
 * the middle of the table, then a scatter of gold and green stars.
 */
export function celebrate(): void {
  if (typeof window === 'undefined' || prefersFewerAnimations()) return;
  const base = { colors: CONFETTI_COLORS, particleCount: 50, spread: 55, startVelocity: 55 };
  shoot({ ...base, angle: 60, origin: { x: 0, y: 1 } });
  shoot({ ...base, angle: 120, origin: { x: 1, y: 1 } });
  const t = evidenceTag();
  if (t) {
    later(120, () => {
      if (prefersFewerAnimations()) return;
      // Aged manila and lamp-amber tags, with a few in evidence red.
      shoot({ shapes: [t], colors: ['#cfc2a5', '#d9a04a', RED], scalar: 1.8, particleCount: 18, spread: 120, startVelocity: 38, gravity: 0.8, origin: { y: 0.6 } });
    });
  }
  later(350, () => {
    if (prefersFewerAnimations()) return;
    shoot({ shapes: ['star'], colors: ['#d9a04a', '#7dbe8e'], scalar: 1.6, particleCount: 16, spread: 160, startVelocity: 35, origin: { y: 0.3 } });
  });
}

export type PuffOptions = {
  /** Pieces in the puff; capped at 20. */
  count?: number;
  /** Launch speed: bigger flies further. */
  velocity?: number;
  /** Cone width in degrees (360 for all round). */
  spread?: number;
  colors?: string[];
  /** Piece size, 1 is canvas-confetti's default. */
  scalar?: number;
};

/** A small burst from the middle of an element. */
export function puffFrom(el: Element | null | undefined, opts: PuffOptions = {}): void {
  if (!el || typeof window === 'undefined' || prefersFewerAnimations()) return;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return;
  const { count = 16, velocity = 22, spread = 360, colors = CONFETTI_COLORS, scalar = 0.8 } = opts;
  shoot({
    particleCount: Math.min(20, Math.max(1, count)),
    origin: { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight },
    angle: 90,
    spread,
    startVelocity: velocity,
    decay: 0.88,
    gravity: 0.9,
    ticks: 90,
    colors,
    scalar,
  });
}

/** Clear everything in the air and drop any celebration still waiting to fire. */
export function reset(): void {
  timers.forEach((id) => window.clearTimeout(id));
  timers.clear();
  live = [];
  fire?.reset();
}
