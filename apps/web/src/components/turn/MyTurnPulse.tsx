'use client';

import { motion } from 'motion/react';

/**
 * A one-shot "it's you!" flourish over your own chip: a ring that swells out of the border.
 * Mount it with a fresh key each time your turn starts. Purely decorative and click-through.
 */
export function MyTurnPulse() {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-lg"
      initial={{ boxShadow: '0 0 0 0px rgb(255 90 54 / 0.85)', opacity: 1 }}
      animate={{ boxShadow: ['0 0 0 0px rgb(255 90 54 / 0.85)', '0 0 0 7px rgb(255 90 54 / 0)', '0 0 0 0px rgb(255 90 54 / 0.6)', '0 0 0 6px rgb(255 90 54 / 0)'] }}
      transition={{ duration: 1.1, ease: 'easeOut', times: [0, 0.45, 0.5, 1] }}
    />
  );
}
