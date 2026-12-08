'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

/**
 * A number that rolls to its new value like an odometer: going down, the old digit drops
 * away and the new one falls in from above; going up, the reverse. Width is fixed by
 * tabular figures, so nothing around it shifts. No roll on first render.
 */
export function RollingNumber({ value, className = '' }: { value: number; className?: string }) {
  // Remember the last value to know which way to roll (adjusting state during render).
  const [prev, setPrev] = useState(value);
  const [dir, setDir] = useState(1);
  if (prev !== value) {
    setDir(value < prev ? 1 : -1);
    setPrev(value);
  }
  return (
    <span className={`relative inline-flex overflow-hidden tabular-nums ${className}`} style={{ height: '1.2em', lineHeight: '1.2em' }}>
      {/* Invisible copy holds the width while the rolling digits are absolutely placed. */}
      <span className="invisible">{value}</span>
      {/* Screen readers (and accessible names) get the settled value, never two mid-roll. */}
      <span className="sr-only">{value}</span>
      <AnimatePresence initial={false} custom={dir}>
        <motion.span
          key={value}
          aria-hidden
          custom={dir}
          className="absolute inset-0 text-center"
          variants={{
            enter: (d: number) => ({ y: `${-100 * d}%`, opacity: 0 }),
            show: { y: '0%', opacity: 1 },
            exit: (d: number) => ({ y: `${100 * d}%`, opacity: 0 }),
          }}
          initial="enter"
          animate="show"
          exit="exit"
          transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
