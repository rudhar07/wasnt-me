'use client';

import { motion, useReducedMotion } from 'motion/react';
import { REORDER_AFTER } from './useTally';

const BITS = ['✨', '🎉', '⭐', '🎊', '👑', '✨', '🎉', '⭐', '🎊', '✨'];

/**
 * A small pop of confetti over the scoreboard when you win a case or take the lead, timed for the
 * moment your row settles. Decorative and short; reduced motion skips it.
 */
export function Sprinkle() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 top-10 flex justify-center select-none">
      {BITS.map((bit, i) => {
        // Fan out across the top, a little up then down.
        const angle = (i / (BITS.length - 1)) * Math.PI - Math.PI;
        const x = Math.cos(angle) * (70 + (i % 3) * 22);
        const y = Math.sin(angle) * (26 + (i % 2) * 14);
        return (
          <motion.span
            key={i}
            className="absolute text-base"
            initial={{ x: 0, y: 0, scale: 0.3, opacity: 0, rotate: 0 }}
            animate={{ x, y: [0, y, y + 34], scale: [0.3, 1.1, 0.9], opacity: [0, 1, 0], rotate: (i % 2 ? 1 : -1) * 70 }}
            transition={{ duration: 0.58, delay: REORDER_AFTER + 0.1 + (i % 4) * 0.03, ease: 'easeOut' }}
          >
            {bit}
          </motion.span>
        );
      })}
    </span>
  );
}
