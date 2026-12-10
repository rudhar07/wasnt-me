'use client';

import { useEffect, useState } from 'react';

/**
 * How high the phone action bar (fixed to the bottom) currently stands, in px, or null when
 * there's none on screen (wide layouts hide it). Follows it as its content grows and shrinks.
 */
export function useBottomBarHeight(): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    let observed: HTMLElement | null = null;
    const ro = new ResizeObserver(() => measure());
    function find(): HTMLElement | null {
      const bar = document.querySelector<HTMLElement>('[data-phone-action-bar]');
      return bar && bar.getBoundingClientRect().height > 0 ? bar : null;
    }
    function measure() {
      const bar = find();
      if (bar !== observed) {
        if (observed) ro.unobserve(observed);
        if (bar) ro.observe(bar);
        observed = bar;
      }
      setHeight(bar ? Math.round(window.innerHeight - bar.getBoundingClientRect().top) : null);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
      ro.disconnect();
    };
  }, []);
  return height;
}
