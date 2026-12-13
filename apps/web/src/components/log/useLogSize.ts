'use client';

import { useCallback, useEffect, useState } from 'react';

const KEY = 'wm:logH';
/** Shortest the desktop incident log gets: its title plus about three lines. */
export const LOG_MIN = 96;

/** Folded to one line on a short laptop window: the title, the newest line, and the 44px Expand button. */
export const STRIP_H = 52;

/**
 * Tallest it gets: the board above always keeps room for the pinned turn note, its header and a
 * whole row of cards (they end about 580px down the window, counting the log's own gap).
 */
export function logMax(): number {
  if (typeof window === 'undefined') return 600;
  return Math.max(LOG_MIN, window.innerHeight - 580);
}

/**
 * What Expand opens it to: as tall as it gets, but no more than 40% of the window. On a big screen
 * (2560x1440) opening it all the way took over half the board column and cut the board to its
 * first row of cards; dragging the handle still goes all the way.
 */
export function logExpanded(): number {
  if (typeof window === 'undefined') return 320;
  return Math.max(LOG_MIN, Math.min(logMax(), Math.round(window.innerHeight * 0.4)));
}

/** The layout's own height for it (Game.tsx's --log-h defaults: less on short windows). */
export function logDefault(): number {
  if (typeof window === 'undefined') return 200;
  return window.innerHeight <= 900 ? 132 : 200;
}

const clamp = (v: number) => Math.min(logMax(), Math.max(LOG_MIN, Math.round(v)));

/**
 * The desktop incident log's height in px, or null for the layout's default. Remembered per
 * browser (best effort: storage may be blocked). The height handed back always fits the
 * window as it is now: a size saved on a taller window (or before the window got shorter)
 * comes back cut to the room there is, while the saved size is kept for when there's room again.
 */
export function useLogSize(): [number | null, (h: number | null, save?: boolean) => void] {
  const [height, setHeight] = useState<number | null>(null);
  // Re-render when the window's height changes, so the fit above follows it.
  const [, setViewH] = useState(0);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(KEY));
      if (v > 0) setHeight(Math.max(LOG_MIN, Math.round(v)));
    } catch {
      // Storage blocked: start from the default.
    }
    const onResize = () => setViewH(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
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
  return [height === null ? null : clamp(height), set];
}
