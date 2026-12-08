'use client';

import { AnimatePresence, motion } from 'motion/react';

export type ScreenKey = 'splash' | 'gone' | 'profile' | 'lobby' | 'game';

/**
 * Fades between the room's screens. mode="wait" lets the old screen finish leaving before the
 * new one mounts, so two interactive screens are never on the page at once, and the leaving
 * one stops taking taps straight away.
 */
export function ScreenTransition({ screen, children }: { screen: ScreenKey; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={screen}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, pointerEvents: 'none' }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
