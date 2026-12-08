'use client';

import { useReducedMotion } from 'motion/react';
import { type RefObject, useEffect, useRef } from 'react';

/**
 * Scrolls a horizontal strip sideways so the element matching `selector` is in view whenever
 * `key` changes. Only the strip's own scrollLeft moves (never the page, never focus), it does
 * nothing when the element is already fully visible, and it jumps instead of gliding for
 * people who prefer reduced motion or on the very first render.
 */
export function useKeepInView(list: RefObject<HTMLElement | null>, selector: string, key: unknown) {
  const reduced = useReducedMotion();
  const first = useRef(true);
  useEffect(() => {
    const smooth = !first.current && !reduced;
    first.current = false;
    // Wait a frame so the chips have settled into their new sizes.
    const raf = requestAnimationFrame(() => {
      const strip = list.current;
      const el = strip?.querySelector<HTMLElement>(selector);
      if (!strip || !el || strip.scrollWidth <= strip.clientWidth) return;
      const s = strip.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const pad = 12;
      if (r.left >= s.left + pad && r.right <= s.right - pad) return;
      const target = strip.scrollLeft + (r.left - s.left) - (s.width - r.width) / 2;
      const max = strip.scrollWidth - strip.clientWidth;
      strip.scrollTo({ left: Math.max(0, Math.min(max, target)), behavior: smooth ? 'smooth' : 'auto' });
    });
    return () => cancelAnimationFrame(raf);
  }, [list, selector, key, reduced]);
}
