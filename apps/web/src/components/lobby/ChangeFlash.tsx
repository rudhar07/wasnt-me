'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

const SHOW_MS = 1600;

/**
 * Counts changes to `value` after the first render, and clears back to 0 a moment later,
 * so a row can light up when someone else changes it.
 */
export function useChangeFlash(value: unknown, enabled: boolean): number {
  const [n, setN] = useState(0);
  const prev = useRef(value);
  useEffect(() => {
    if (Object.is(prev.current, value)) return;
    prev.current = value;
    if (enabled) setN((k) => k + 1);
  }, [value, enabled]);
  useEffect(() => {
    if (!n) return;
    const t = window.setTimeout(() => setN(0), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [n]);
  return n;
}

/** Goes inside a `relative isolate` row: a glow behind it plus a little "host changed this" tag. Never catches clicks. */
export function ChangeFlash({ n }: { n: number }) {
  return (
    <>
      {n > 0 && (
        <motion.span
          key={n}
          aria-hidden
          className="pointer-events-none absolute -inset-2 -z-10 rounded-lg bg-warn/15 ring-2 ring-warn/70"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          transition={{ duration: SHOW_MS / 1000, times: [0, 0.1, 0.6, 1] }}
        />
      )}
      <AnimatePresence>
        {n > 0 && (
          <motion.span
            key="tag"
            className="pointer-events-none absolute -top-3 right-0 z-10 rounded bg-warn px-1.5 py-px font-mono text-[9px] font-bold tracking-wide text-bg uppercase"
            // Slaps on like a sticker: tiny and tilted, then oversized, then settled.
            initial={{ opacity: 0, y: 8, scale: 0.2, rotate: -12 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: -6, scale: 0.6 }}
            transition={{ type: 'spring', stiffness: 560, damping: 11, opacity: { duration: 0.1 } }}
          >
            👑 host changed this
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );
}
