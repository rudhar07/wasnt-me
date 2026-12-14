'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { RED, withAlpha } from '@/lib/palette';

/**
 * Wraps the big "what next" button: it bounces up into place, then every couple of seconds glows
 * to say "press me", and squishes when pressed. The button inside keeps its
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
      // whileTap makes motion add tabIndex=0 to the wrapper: an extra, unnamed Tab stop.
      tabIndex={-1}
    >
      <motion.div
        // A glow, not a hop: a button that keeps moving makes taps (and test robots) miss.
        animate={
          active && show && !still
            ? { filter: [`drop-shadow(0 0 0 ${withAlpha(RED, 0)})`, `drop-shadow(0 0 10px ${withAlpha(RED, 0.45)})`, `drop-shadow(0 0 0 ${withAlpha(RED, 0)})`] }
            : { filter: `drop-shadow(0 0 0 ${withAlpha(RED, 0)})` }
        }
        transition={active && show && !still ? { duration: 1.4, repeat: Infinity, repeatDelay: 1.5, delay: 2, ease: 'easeInOut' } : { duration: 0.2 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
