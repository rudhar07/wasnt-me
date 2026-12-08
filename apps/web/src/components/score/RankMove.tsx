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
      className={`shrink-0 font-mono text-[11px] font-bold tabular-nums ${up ? 'text-ok' : 'text-bad'}`}
      initial={reduce ? false : { opacity: 0, y: up ? 6 : -6, scale: 0.6 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 18, delay: REORDER_AFTER + 0.15 }}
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
