'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';

const WAVE_MS = 2600;

/**
 * A big 👋 that pops up beside someone who just walked in, waves hello a few times and then
 * tucks itself away. Decorative only: the row already says who they are.
 */
export function WaveHello({ show }: { show: boolean }) {
  const [on, setOn] = useState(show);
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn(false), WAVE_MS);
    return () => window.clearTimeout(t);
  }, [on]);
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.span
          key="wave"
          aria-hidden
          className="pointer-events-none inline-block shrink-0 text-2xl leading-none"
          initial={{ scale: 0, rotate: -40, y: 6 }}
          animate={{ scale: 1, rotate: 0, y: 0, transition: { type: 'spring', stiffness: 520, damping: 11, delay: 0.35 } }}
          exit={{ scale: 0, opacity: 0, rotate: 30, transition: { duration: 0.2, ease: 'easeIn' } }}
        >
          {/* The hand itself rocks from the wrist, three big swings. */}
          <motion.span
            className="inline-block origin-[70%_80%]"
            animate={{ rotate: [0, 28, -14, 28, -14, 24, 0] }}
            transition={{ duration: 1.4, delay: 0.55, ease: 'easeInOut' }}
          >
            👋
          </motion.span>
        </motion.span>
      )}
    </AnimatePresence>
  );
}
