'use client';

import { motion } from 'motion/react';

/** From here down, every tick also punches the number out big. */
const POP_FROM = 3;

/**
 * A number that rolls down into place each time it changes, like an old flip counter.
 * Only the new value is on screen; it drops in from above and settles with a tiny bounce.
 * In the last three seconds each tick also pops the whole number out big and red-hot.
 */
export function RollingNumber({ value, roll = true }: { value: number; roll?: boolean }) {
  if (!roll) return <>{value}</>;
  const pop = value > 0 && value <= POP_FROM;
  return (
    <motion.span
      key={value}
      className="inline-flex origin-center"
      initial={pop ? { scale: 2.1, rotate: value % 2 ? -10 : 10 } : false}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 600, damping: 12 }}
    >
      <span className="inline-flex overflow-hidden align-bottom">
        <motion.span
          className="inline-block"
          initial={{ y: '-90%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 700, damping: 22 }}
        >
          {value}
        </motion.span>
      </span>
    </motion.span>
  );
}
