'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Three dots that hop one after another, for "someone else is doing something" lines.
 * Decorative: screen readers get `spoken` (an ellipsis by default) instead. With fewer
 * animations they sit still (reduced motion alone would stop the hop but keep them blinking).
 */
export function WaitingDots({ spoken = '…' }: { spoken?: string }) {
  const fewer = useFewerAnimations();
  return (
    <>
      <span className="inline-flex" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="inline-block"
            animate={fewer ? undefined : { y: [0, -3, 0, 0], opacity: [0.35, 1, 0.35, 0.35] }}
            transition={{ duration: 1.2, times: [0, 0.2, 0.4, 1], delay: i * 0.15, repeat: Infinity, ease: 'easeInOut' }}
          >
            .
          </motion.span>
        ))}
      </span>
      {spoken && <span className="sr-only">{spoken}</span>}
    </>
  );
}

/** Splits a trailing "…" off a line so the dots can stand in for it. */
export function withoutEllipsis(line: string): string | null {
  return line.endsWith('…') ? line.slice(0, -1) : null;
}
