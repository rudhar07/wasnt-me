'use client';

import { motion, useReducedMotion } from 'motion/react';

/**
 * A one-shot ring that bursts out from the centre of its (relative) parent. Decorative only:
 * no pointer events, hidden from screen readers, and skipped for reduced motion.
 */
export function Burst({ delay = 0, color = 'var(--color-accent)' }: { delay?: number; color?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <motion.span
        className="absolute size-28 rounded-full border-4"
        style={{ borderColor: color }}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 1.9], opacity: [0.9, 0] }}
        transition={{ duration: 0.5, ease: 'easeOut', delay }}
      />
    </span>
  );
}
