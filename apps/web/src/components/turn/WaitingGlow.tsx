'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * A soft amber breathing glow on the chip everyone is waiting on (the player picking a card to
 * show). Who that is is already public; this only draws the eye. Still for reduced motion.
 */
export function WaitingGlow() {
  const reduced = useFewerAnimations();
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-lg"
      initial={{ opacity: 0 }}
      animate={reduced ? { opacity: 0.6 } : { opacity: [0.25, 0.9, 0.25] }}
      exit={{ opacity: 0 }}
      transition={reduced ? { duration: 0.2 } : { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      style={{ boxShadow: 'inset 0 0 10px 0 rgb(217 160 74 / 0.45), 0 0 6px 0 rgb(217 160 74 / 0.35)' }}
    />
  );
}
