'use client';

import { motion, useReducedMotion } from 'motion/react';

/** "🔥 3 in a row" for a player who has won the last few games running. Shows from two wins on. */
export function Streak({ count }: { count: number }) {
  const reduce = useReducedMotion();
  if (count < 2) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-warn/15 px-1.5 py-px font-mono text-[11px] font-bold whitespace-nowrap text-warn">
      {/* The flame flickers: a quick lean and swell, then a rest. */}
      <motion.span
        aria-hidden
        className="inline-block origin-bottom"
        animate={reduce ? undefined : { scale: [1, 1.18, 0.95, 1.08, 1], rotate: [0, -6, 4, -2, 0] }}
        transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' }}
      >
        🔥
      </motion.span>
      {count} in a row
    </span>
  );
}
