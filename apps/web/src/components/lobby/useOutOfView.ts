'use client';

import { useEffect, useState } from 'react';

/**
 * Watches an element (set through the returned callback ref) and says whether it has scrolled
 * out of view. False while there's nothing to watch, so whatever depends on it starts hidden.
 */
export function useOutOfView<T extends Element>(threshold = 0.15): [ref: (el: T | null) => void, out: boolean] {
  const [el, setEl] = useState<T | null>(null);
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOut(!e!.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [el, threshold]);
  return [setEl, !!el && out];
}
