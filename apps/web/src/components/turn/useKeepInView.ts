'use client';

import { useFewerAnimations } from '@/lib/motionPref';
import { type RefObject, useEffect, useRef } from 'react';

/**
 * Scrolls a horizontal strip sideways so the element matching `selector` is in view whenever
 * `key` changes. Only the strip's own scrollLeft moves (never the page, never focus), it does
 * nothing when the element is already fully visible, and it jumps instead of gliding for
 * people who prefer reduced motion or on the very first render. If someone has just been
 * swiping or scrolling the strip themselves, it leaves them be rather than yanking it away.
 * The strip must be positioned (e.g. `relative`) so it is its items' offset parent.
 */
export function useKeepInView(list: RefObject<HTMLElement | null>, selector: string, key: unknown) {
  const reduced = useFewerAnimations();
  const first = useRef(true);
  const lastTouched = useRef(0);
  useEffect(() => {
    const strip = list.current;
    if (!strip) return;
    const touched = () => {
      lastTouched.current = Date.now();
    };
    const opts = { passive: true } as const;
    strip.addEventListener('pointerdown', touched, opts);
    strip.addEventListener('wheel', touched, opts);
    strip.addEventListener('touchmove', touched, opts);
    return () => {
      strip.removeEventListener('pointerdown', touched);
      strip.removeEventListener('wheel', touched);
      strip.removeEventListener('touchmove', touched);
    };
  }, [list]);

  useEffect(() => {
    const smooth = !first.current && !reduced;
    first.current = false;
    if (Date.now() - lastTouched.current < 2500) return;
    // Wait a frame so the chips have settled into their new sizes.
    const raf = requestAnimationFrame(() => {
      const strip = list.current;
      const el = strip?.querySelector<HTMLElement>(selector);
      if (!strip || !el || strip.scrollWidth <= strip.clientWidth) return;
      // Layout boxes, not getBoundingClientRect: mid-turn the chips are still sliding and scaling
      // (motion transforms), which would aim the scroll at where they're animating from.
      // offsetLeft is relative to the strip because the strip is the chips' offset parent.
      const left = el.offsetLeft;
      const width = el.offsetWidth;
      const pad = 12;
      if (left >= strip.scrollLeft + pad && left + width <= strip.scrollLeft + strip.clientWidth - pad) return;
      const target = left - (strip.clientWidth - width) / 2;
      const max = strip.scrollWidth - strip.clientWidth;
      strip.scrollTo({ left: Math.max(0, Math.min(max, target)), behavior: smooth ? 'smooth' : 'auto' });
    });
    return () => cancelAnimationFrame(raf);
  }, [list, selector, key, reduced]);
}
