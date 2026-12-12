'use client';

import { motion, useReducedMotion } from 'motion/react';

/** Gap between one chip and the next when a player scored for more than one reason. */
export const CHIP_GAP = 0.25;

/**
 * Big "+3" / "+1" chips that rise off a row's total and fade, one after another.
 * Purely decorative: the total itself counts up alongside. Reduced motion skips them.
 */
export function PointChips({ chips }: { chips: number[] | undefined }) {
  const reduce = useReducedMotion();
  if (reduce || !chips?.length) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute -top-1 left-0 select-none">
      {chips.map((n, i) => (
        <motion.span
          key={i}
          className="absolute left-0 z-20 rounded-sm bg-ok px-2 py-0.5 font-mono text-base font-black whitespace-nowrap text-panel shadow-[0_3px_6px_rgb(28_26_23/0.3)]"
          // Bursts up big off the total, hangs there a beat, then floats away.
          initial={{ opacity: 0, y: 6, scale: 0.4 }}
          animate={{ opacity: [0, 1, 1, 0], y: [6, -34, -40, -64], scale: [0.4, 1.7, 1.4, 1.1], rotate: [0, -8, 4, 0] }}
          transition={{ duration: 1, delay: i * CHIP_GAP, ease: 'easeOut', times: [0, 0.3, 0.7, 1] }}
        >
          +{n}
        </motion.span>
      ))}
    </span>
  );
}
