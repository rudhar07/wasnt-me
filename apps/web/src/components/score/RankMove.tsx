'use client';

import { motion, useReducedMotion } from 'motion/react';
import { REORDER_AFTER } from './useTally';

/** "▲2" / "▼1" beside your rank after the rows re-sort: how many places you just moved. */
export function RankMove({ by }: { by: number }) {
  const reduce = useReducedMotion();
  if (!by) return null;
  const up = by > 0;
  const n = Math.abs(by);
  return (
    <motion.span
      className={`inline-block shrink-0 font-mono text-xs font-black tabular-nums ${up ? 'text-ok' : 'text-bad'}`}
      // Shoots in from the way you moved and overshoots, big, before settling.
      initial={reduce ? false : { opacity: 0, y: up ? 24 : -24, scale: 0.3 }}
      animate={{ opacity: 1, y: 0, scale: [0.3, 1.8, 1] }}
      transition={{ type: 'spring', stiffness: 460, damping: 12, delay: REORDER_AFTER + 0.15, scale: { duration: 0.5, times: [0, 0.5, 1], delay: REORDER_AFTER + 0.15 } }}
    >
      <span aria-hidden>
        {up ? '▲' : '▼'}
        {n}
      </span>
      <span className="sr-only">
        {up ? 'up' : 'down'} {n} place{n === 1 ? '' : 's'}
      </span>
    </motion.span>
  );
}
