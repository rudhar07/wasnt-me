'use client';

import { motion, useReducedMotion } from 'motion/react';

/** Gap between one chip and the next when a player scored for more than one reason. */
export const CHIP_GAP = 0.14;

/**
 * Little "+3" / "+1" chips that rise off a row's total and fade, one after another.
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
          className="absolute left-0 rounded-full bg-ok/20 px-1.5 py-px font-mono text-[11px] font-black whitespace-nowrap text-ok shadow-[inset_0_0_0_1px_var(--color-ok)]"
          initial={{ opacity: 0, y: 6, scale: 0.7 }}
          animate={{ opacity: [0, 1, 1, 0], y: [6, -10, -20, -28], scale: [0.7, 1.15, 1, 1] }}
          transition={{ duration: 0.55, delay: i * CHIP_GAP, ease: 'easeOut', times: [0, 0.3, 0.7, 1] }}
        >
          +{n}
        </motion.span>
      ))}
    </span>
  );
}
