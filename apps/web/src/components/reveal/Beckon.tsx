'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Wraps the big "what next" button: it bounces up into place, then every couple of seconds gives
 * a little hop and swell to say "press me", and squishes when pressed. The button inside keeps its
 * own name, focus and clicks. While `active` is off (e.g. it's disabled) it just sits still.
 */
export function Beckon({ show, replay, active, children }: { show: boolean; replay: boolean; active: boolean; children: React.ReactNode }) {
  const still = useFewerAnimations();
  return (
    <motion.div
      // Never see-through: it's pressable as soon as the report is up, so it only grows into place.
      initial={replay ? false : { scale: 0.5, y: 24 }}
      animate={show ? { scale: 1, y: 0 } : undefined}
      transition={{ type: 'spring', stiffness: 380, damping: 11, delay: replay ? 0 : 0.3 }}
      whileTap={still ? undefined : { scale: 0.94 }}
    >
      <motion.div
        animate={active && show && !still ? { scale: [1, 1.06, 0.98, 1.02, 1], y: [0, -6, 0, -2, 0] } : { scale: 1, y: 0 }}
        transition={active && show && !still ? { duration: 0.7, repeat: Infinity, repeatDelay: 2.2, delay: 2, ease: 'easeOut' } : { duration: 0.2 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
