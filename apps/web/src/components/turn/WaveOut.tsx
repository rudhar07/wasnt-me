'use client';

import { motion } from 'motion/react';
import { Ink } from '@/components/icons/Ink';

/**
 * A one-shot goodbye over a chip whose player just left: a hand that waves twice and floats off.
 * Stays mounted afterwards at zero opacity, so it never replays while the chip is around.
 */
export function WaveOut() {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute top-0 left-4 z-10 text-sm"
      style={{ originX: 0.7, originY: 0.9 }}
      initial={{ opacity: 0, y: 4, rotate: 0 }}
      animate={{ opacity: [0, 1, 1, 1, 0], y: [4, 0, 0, -2, -6], rotate: [0, -18, 14, -14, 0] }}
      transition={{ duration: 1.4, ease: 'easeInOut', times: [0, 0.15, 0.45, 0.7, 1] }}
    >
      <Ink name="wave" />
    </motion.span>
  );
}
