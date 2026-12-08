'use client';

import { motion, useReducedMotion } from 'motion/react';

/**
 * A decorative ghost of a card that lifts off its slot and flies up and away (toward whoever
 * it's being sent to). The real control underneath stays put, so focus and clicks are
 * untouched: this copy has no pointer events and is hidden from screen readers.
 */
export function FlyAway({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 flex items-center rounded-lg border-2 border-accent bg-panel px-3 shadow-lg shadow-accent/30"
      initial={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
      animate={{ y: [0, 6, -140], scale: [1, 1.04, 0.7], rotate: [0, 0, -8], opacity: [1, 1, 0] }}
      transition={{ duration: 0.55, times: [0, 0.2, 1], ease: 'easeIn' }}
    >
      {children}
    </motion.span>
  );
}
