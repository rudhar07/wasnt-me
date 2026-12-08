'use client';

import { motion } from 'motion/react';

/**
 * A number that rolls down into place each time it changes, like an old flip counter.
 * Only the new value is on screen; it drops in from above and settles with a tiny bounce.
 */
export function RollingNumber({ value, roll = true }: { value: number; roll?: boolean }) {
  if (!roll) return <>{value}</>;
  return (
    <span className="inline-flex overflow-hidden align-bottom">
      <motion.span
        key={value}
        className="inline-block"
        initial={{ y: '-90%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 700, damping: 22 }}
      >
        {value}
      </motion.span>
    </span>
  );
}
