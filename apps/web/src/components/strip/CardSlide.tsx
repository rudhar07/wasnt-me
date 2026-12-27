'use client';

import type { PlayerId } from '@wasnt-me/engine';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { CardBack } from '../moments/CardBack';
import { SLIDE_MS, type Spot, slideKeyframes, slidePath } from './handover';

/** The centre of a player's mugshot in `stage`'s coordinates, or null if their chip isn't there. */
function spotOf(stage: HTMLElement, list: HTMLElement, id: PlayerId): Spot | null {
  const chip = list.querySelector<HTMLElement>(`[data-player="${CSS.escape(id)}"] .mugshot`);
  if (!chip) return null;
  const box = stage.getBoundingClientRect();
  const r = chip.getBoundingClientRect();
  return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
}

/**
 * A face-down card sliding along the players strip from whoever showed it to whoever asked, so the
 * whole table sees the hand-over (never what it was: the asker gets that in its own moment). Laid
 * over the strip, outside the scroller, so it isn't clipped; an end scrolled out of sight is
 * pinned to that edge. Measured once as it starts. Decoration only: no taps, nothing waits on it.
 * Not shown at all with fewer animations (the strip leaves it out).
 */
export function CardSlide({ stage, list, from, to, onDone }: { stage: RefObject<HTMLElement | null>; list: RefObject<HTMLElement | null>; from: PlayerId; to: PlayerId; onDone: () => void }) {
  const card = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useLayoutEffect(() => {
    const el = card.current;
    const box = stage.current;
    const strip = list.current;
    const a = box && strip ? spotOf(box, strip, from) : null;
    const b = box && strip ? spotOf(box, strip, to) : null;
    const path = a && b && box ? slidePath(a, b, box.clientWidth) : null;
    if (!el || !path || typeof el.animate !== 'function') {
      done.current();
      return;
    }
    const anim = el.animate(slideKeyframes(path), { duration: SLIDE_MS, fill: 'both' });
    anim.onfinish = () => done.current();
    return () => anim.cancel();
  }, [stage, list, from, to]);
  return (
    <span ref={card} aria-hidden data-testid="card-slide" className="pointer-events-none absolute top-0 left-0 z-30 size-0 opacity-0">
      <span className="absolute top-0 left-0" style={{ transform: 'translate(-50%, -50%) scale(0.34)' }}>
        <CardBack className="h-[84px] w-[60px]" />
      </span>
    </span>
  );
}
