'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

/**
 * A number that rolls like an odometer when it changes: going down, the new digit drops in
 * from above; going up, it rises from below. Width is reserved so nothing beside it shifts.
 */
export function RollingNumber({ value, className = '' }: { value: number; className?: string }) {
  // Remember which way the last change went (set during render, not in an effect, so the
  // entering and leaving digits agree on the direction in the same frame).
  const [prev, setPrev] = useState(value);
  const [dir, setDir] = useState(0);
  if (value !== prev) {
    setDir(value < prev ? -1 : 1);
    setPrev(value);
  }
  const width = `${Math.max(1, String(value).length)}ch`;
  return (
    <span className={`relative inline-flex overflow-hidden align-bottom tabular-nums ${className}`} style={{ minWidth: width }}>
      <AnimatePresence initial={false} mode="popLayout" custom={dir}>
        <motion.span
          key={value}
          custom={dir}
          variants={{
            enter: (d: number) => ({ y: d < 0 ? '-100%' : '100%', opacity: 0 }),
            center: { y: '0%', opacity: 1 },
            exit: (d: number) => ({ y: d < 0 ? '100%' : '-100%', opacity: 0 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ type: 'spring', stiffness: 520, damping: 34 }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
