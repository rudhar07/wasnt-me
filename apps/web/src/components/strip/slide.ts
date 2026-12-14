'use client';

import { type RefObject, useLayoutEffect, useRef } from 'react';

/*
 * How the players strip moves when something changes: chips slide along when a neighbour grows or
 * shrinks, and the one-of-a-kind markers (the turn's pool of light, the baton, the interrogation
 * lamp) travel from the chip they were on to the chip they're on now.
 *
 * It's the old FLIP trick done once per change, as compositor animations (Web Animations on
 * translate/transform), instead of motion's layout tracking, which measured the strip and redrew
 * every layout element on the page on every frame of every slide.
 *
 * Each chip is marked `data-chip="<id>"` (a direct child of the list) and each marker
 * `data-travel="<kind>"`. Positions are layout boxes (offsetLeft/Top), so the strip's own sideways
 * scroll and the chips' tilt and scale don't count as movement.
 */

type Box = { x: number; y: number; w: number; h: number };

/** A spring as a CSS easing: how long it takes to settle, and its curve as a linear() easing. */
export type SpringCurve = { duration: number; easing: string };

/**
 * Samples a spring (mass 1) going from 0 to 1 and returns it as a `linear()` easing with the time
 * it takes to settle, so a plain Web Animation can overshoot and wobble back like motion's springs.
 */
export function springCurve(stiffness: number, damping: number): SpringCurve {
  const dt = 1 / 1000;
  let x = 0;
  let v = 0;
  const xs: number[] = [0];
  let t = 0;
  // Settled once it's been within a hair of the end, barely moving, for a moment.
  let calm = 0;
  while (t < 3 && calm < 0.03) {
    const a = -stiffness * (x - 1) - damping * v;
    v += a * dt;
    x += v * dt;
    t += dt;
    xs.push(x);
    calm = Math.abs(x - 1) < 0.002 && Math.abs(v) < 0.05 ? calm + dt : 0;
  }
  const duration = Math.round(t * 1000);
  // ~60 points is plenty smooth for a curve this short.
  const step = Math.max(1, Math.floor(xs.length / 60));
  const points: string[] = [];
  for (let i = 0; i < xs.length; i += step) points.push(String(Math.round(xs[i]! * 1000) / 1000));
  points[points.length - 1] = '1';
  return { duration, easing: `linear(${points.join(', ')})` };
}

/** A gentle overshoot for browsers without linear() easings (before Safari 17.2). */
const FALLBACK_EASING = 'cubic-bezier(0.34, 1.4, 0.64, 1)';

let linearOk: boolean | null = null;
function easingFor(curve: SpringCurve): string {
  linearOk ??= typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', 'linear(0, 1)');
  return linearOk ? curve.easing : FALLBACK_EASING;
}

/** The chips' own slide: loose, so a chip overshoots and wobbles back (as their grow spring does). */
const CHIP = springCurve(520, 11);
/** The springs the markers had as motion layout animations. */
const TRAVEL: Record<string, SpringCurve> = {
  pill: springCurve(420, 32),
  baton: springCurve(300, 16),
  lamp: springCurve(260, 24),
};

/** Where `el` sits in the list's content, ignoring transforms and the list's scroll. */
function boxIn(el: HTMLElement, list: HTMLElement): Box {
  let x = 0;
  let y = 0;
  for (let n: HTMLElement | null = el; n && n !== list; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

const SLIDE = 'strip-slide';

/** Stops `el`'s running slide and returns how far off its resting place it was drawn when stopped. */
function stopSlide(el: HTMLElement, prop: 'translate' | 'transform'): { dx: number; dy: number } {
  const running = el.getAnimations().filter((a) => a.id === SLIDE);
  if (!running.length) return { dx: 0, dy: 0 };
  let dx = 0;
  let dy = 0;
  const cs = getComputedStyle(el);
  if (prop === 'translate') {
    const [x = '0', y = '0'] = cs.translate === 'none' ? [] : cs.translate.split(' ');
    dx = parseFloat(x) || 0;
    dy = parseFloat(y) || 0;
  } else if (cs.transform !== 'none') {
    const m = new DOMMatrixReadOnly(cs.transform);
    dx = m.m41;
    dy = m.m42;
  }
  for (const a of running) a.cancel();
  return { dx, dy };
}

/**
 * After each change to `key` (what can move a chip or a marker), slides whatever moved from where
 * it was drawn to where it now sits. Nothing moves with fewer animations, or on the first render.
 */
export function useStripMotion(list: RefObject<HTMLElement | null>, key: string, fewer: boolean) {
  const last = useRef<{ chips: Map<string, Box>; markers: Map<string, Box> } | null>(null);
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const chipEls = [...ul.querySelectorAll<HTMLElement>(':scope > [data-chip]')];
    const markerEls = [...ul.querySelectorAll<HTMLElement>('[data-travel]')];
    const chips = new Map(chipEls.map((el) => [el.dataset.chip!, boxIn(el, ul)]));
    const markers = new Map(markerEls.map((el) => [el.dataset.travel!, boxIn(el, ul)]));
    const prev = last.current;
    last.current = { chips, markers };
    if (!prev || fewer || typeof Element.prototype.animate !== 'function') return;

    // Each chip's head start, so a marker riding in a sliding chip isn't counted twice.
    const shift = new Map<HTMLElement, { dx: number; dy: number }>();
    for (const el of chipEls) {
      const was = prev.chips.get(el.dataset.chip!);
      const now = chips.get(el.dataset.chip!)!;
      const drawn = stopSlide(el, 'translate');
      if (!was) continue;
      const dx = was.x - now.x + drawn.dx;
      const dy = was.y - now.y + drawn.dy;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      shift.set(el, { dx, dy });
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: CHIP.duration, easing: easingFor(CHIP), id: SLIDE });
    }

    for (const el of markerEls) {
      const kind = el.dataset.travel!;
      const was = prev.markers.get(kind);
      const now = markers.get(kind)!;
      const drawn = stopSlide(el, 'transform');
      const curve = TRAVEL[kind] ?? TRAVEL.pill!;
      if (!was) {
        // The lamp comes on where it is; the others appear with their chip's own animation.
        if (kind === 'lamp') el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
        continue;
      }
      const chip = shift.get(el.closest<HTMLElement>('[data-chip]')!) ?? { dx: 0, dy: 0 };
      const dx = was.x - now.x - chip.dx + drawn.dx;
      const dy = was.y - now.y - chip.dy + drawn.dy;
      const sx = now.w ? was.w / now.w : 1;
      const sy = now.h ? was.h / now.h : 1;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transform: 'none' }], {
        duration: curve.duration,
        easing: easingFor(curve),
        id: SLIDE,
      });
    }
  }, [list, key, fewer]);
}
