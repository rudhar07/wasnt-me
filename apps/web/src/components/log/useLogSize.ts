'use client';

import { useCallback, useEffect, useState } from 'react';

const KEY = 'wm:logH';
/** Shortest the desktop incident log gets: its title plus about three lines. */
export const LOG_MIN = 96;

/** Tallest it gets: the board above always keeps room for its header and a row of cards. */
export function logMax(): number {
  if (typeof window === 'undefined') return 600;
  return Math.max(LOG_MIN, window.innerHeight - 440);
}

const clamp = (v: number) => Math.min(logMax(), Math.max(LOG_MIN, Math.round(v)));

/**
 * The desktop incident log's height in px, or null for the layout's default. Remembered per
 * browser (best effort: storage may be blocked).
 */
export function useLogSize(): [number | null, (h: number | null, save?: boolean) => void] {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(KEY));
      if (v > 0) setHeight(clamp(v));
    } catch {
      // Storage blocked: start from the default.
    }
  }, []);
  const set = useCallback((h: number | null, save = true) => {
    const v = h === null ? null : clamp(h);
    setHeight(v);
    if (!save) return;
    try {
      if (v === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(v));
    } catch {
      // Not remembered, but it still works for this visit.
    }
  }, []);
  return [height, set];
}
