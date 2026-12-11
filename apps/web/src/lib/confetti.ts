'use client';

// Celebrations drawn on one shared full-screen canvas (canvas-confetti), instead of a pile of DOM
// nodes. Everything here is a no-op on the server and with "Fewer animations".
import confetti from 'canvas-confetti';
import { prefersFewerAnimations } from './motionPref';

export const CONFETTI_COLORS = ['#ff5a36', '#3ddc97', '#ffb020', '#7dd3fc'];

/** Never more than this many pieces in the air at once, across every effect. */
const BUDGET = 150;
/** Roughly how long a piece lives (canvas-confetti's default 200 ticks at 60 fps), in ms. */
const LIFE = 3400;

let fire: confetti.CreateTypes | null = null;
let emoji: confetti.Shape[] | null = null;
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

function emojiShapes(): confetti.Shape[] {
  if (!emoji) emoji = ['🃏', '🔎', '🎉'].map((text) => confetti.shapeFromText({ text, scalar: 2 }));
  return emoji;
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

/** The big win: a cannon from each bottom corner, then a scatter of case emoji. */
export function celebrate(): void {
  if (typeof window === 'undefined' || prefersFewerAnimations()) return;
  const base = { colors: CONFETTI_COLORS, particleCount: 55, spread: 55, startVelocity: 55 };
  shoot({ ...base, angle: 60, origin: { x: 0, y: 1 } });
  shoot({ ...base, angle: 120, origin: { x: 1, y: 1 } });
  later(350, () => {
    if (prefersFewerAnimations()) return;
    shoot({ shapes: emojiShapes(), scalar: 2, particleCount: 16, spread: 160, startVelocity: 35, origin: { y: 0.3 } });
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
