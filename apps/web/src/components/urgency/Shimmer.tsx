'use client';

import { motion } from 'motion/react';

/**
 * A single bright sweep across its (relative, overflow-hidden) parent, left to right.
 * Mount it (or change its key) to play it again. Never takes clicks.
 */
export function Shimmer({ delay = 0.15, duration = 0.9 }: { delay?: number; duration?: number }) {
  return (
    <motion.span
      className="pointer-events-none absolute inset-y-0 left-0 w-full"
      style={{
        background: 'linear-gradient(100deg, transparent 25%, rgb(207 194 165 / 0.12) 50%, transparent 75%)',
      }}
      initial={{ x: '-110%' }}
      animate={{ x: '110%' }}
      transition={{ delay, duration, ease: 'easeInOut' }}
      aria-hidden
    />
  );
}
