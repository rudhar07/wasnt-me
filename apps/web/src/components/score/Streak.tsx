'use client';

import { motion } from 'motion/react';
import { useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '../icons/Ink';

/**
 * "(flame) ×3", stamped in red ink beside a player who has won the last few cases running. Shows
 * from two wins on. When it has just grown it bounces in, a beat after the points land.
 */
export function Streak({ count, grew = false }: { count: number; grew?: boolean }) {
  const reduce = useFewerAnimations();
  if (count < 2) return null;
  return (
    <motion.span
      // A grown streak bursts in, oversized and tilted, then snaps into place.
      initial={grew && !reduce ? { scale: 2.4, opacity: 0, y: -18, rotate: -20 } : false}
      animate={{ scale: 1, opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 480, damping: 10, delay: 0.5, opacity: { duration: 0.1, delay: 0.5 } }}
      // A small rubber-stamped tag, a little crooked, like the verdict stamps.
      className="inline-flex shrink-0 -rotate-3 items-center gap-0.5 rounded-sm border-[1.5px] border-accent px-1 py-px font-mono text-[11px] font-black whitespace-nowrap text-accent-text"
      title={`${count} wins in a row`}
      data-testid="streak"
    >
      {/* The flame flickers: a quick lean and swell, then a rest. */}
      <motion.span
        aria-hidden
        className="inline-block origin-bottom"
        animate={reduce ? undefined : { scale: [1, 1.35, 0.9, 1.15, 1], rotate: [0, -12, 8, -4, 0] }}
        transition={{ duration: 0.55, repeat: Infinity, repeatDelay: 0.7, ease: 'easeInOut' }}
      >
        <Ink name="fire" size={13} />
      </motion.span>
      <span aria-hidden>×{count}</span>
      <span className="sr-only">{count} wins in a row</span>
    </motion.span>
  );
}

/** A quiet "streak ended" that drifts in where the flame was and fades away again. */
export function StreakEnded() {
  const reduce = useFewerAnimations();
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
      <Ink name="fire" size={12} className="mr-0.5" />
      streak ended
    </motion.span>
  );
}
