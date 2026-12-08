'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';

/**
 * "🔥 3 in a row" for a player who has won the last few games running. Shows from two wins on.
 * When it has just grown it bounces in, a beat after the points land.
 */
export function Streak({ count, grew = false }: { count: number; grew?: boolean }) {
  const reduce = useReducedMotion();
  if (count < 2) return null;
  return (
    <motion.span
      initial={grew && !reduce ? { scale: 0.3, opacity: 0, y: 4 } : false}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 520, damping: 15, delay: 0.35 }}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-warn/15 px-1.5 py-px font-mono text-[11px] font-bold whitespace-nowrap text-warn"
    >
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
    </motion.span>
  );
}

/** A quiet "streak ended" that drifts in where the flame was and fades away again. */
export function StreakEnded() {
  const reduce = useReducedMotion();
  // Once it has faded, give the row its room back.
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <motion.span
      className="shrink-0 font-mono text-[11px] whitespace-nowrap text-muted line-through decoration-warn/60"
      initial={reduce ? false : { opacity: 0, y: -4 }}
      animate={reduce ? { opacity: 1 } : { opacity: [0, 1, 1, 0], y: [-4, 0, 0, 2] }}
      transition={{ duration: 2.4, times: [0, 0.15, 0.8, 1], delay: 0.35, ease: 'easeOut' }}
      onAnimationComplete={() => !reduce && setGone(true)}
    >
      🔥 streak ended
    </motion.span>
  );
}
