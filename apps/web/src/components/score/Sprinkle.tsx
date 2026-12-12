'use client';

import { motion, useReducedMotion } from 'motion/react';
import { REORDER_AFTER } from './useTally';
import { Ink, type InkName } from '../icons/Ink';

// Ink shapes in the one warm accent, not a box of coloured emoji.
const BITS: InkName[] = ['sparkle', 'star', 'sparkle', 'crown', 'star', 'sparkle', 'trophy', 'star', 'sparkle', 'star', 'sparkle', 'crown', 'star', 'sparkle', 'trophy', 'star', 'sparkle', 'star'];

/**
 * A big pop of confetti over the scoreboard when you win a case or take the lead, timed for the
 * moment your row settles. Decorative and brief; reduced motion skips it.
 */
export function Sprinkle() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 top-10 flex justify-center overflow-x-clip select-none">
      {BITS.map((bit, i) => {
        // Fan out across the top, a little up then down.
        const angle = (i / (BITS.length - 1)) * Math.PI - Math.PI;
        const x = Math.cos(angle) * (90 + (i % 3) * 40);
        const y = Math.sin(angle) * (60 + (i % 2) * 40);
        return (
          <motion.span
            key={i}
            className="absolute text-warn"
            initial={{ x: 0, y: 0, scale: 0.3, opacity: 0, rotate: 0 }}
            animate={{ x, y: [0, y, y + 90], scale: [0.3, 1.4, 1], opacity: [0, 1, 1, 0], rotate: (i % 2 ? 1 : -1) * 220 }}
            transition={{ duration: 1.2, delay: REORDER_AFTER + 0.1 + (i % 5) * 0.04, ease: 'easeOut' }}
          >
            <Ink name={bit} size={24} weight={i % 2 ? 'fill' : 'bold'} />
          </motion.span>
        );
      })}
    </span>
  );
}
