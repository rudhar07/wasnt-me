'use client';

import { AnimatePresence, motion } from 'motion/react';

export type ScreenKey = 'splash' | 'gone' | 'profile' | 'lobby' | 'game';

/**
 * Fades between the room's screens. mode="wait" lets the old screen finish leaving before the
 * new one mounts, so two interactive screens are never on the page at once, and the leaving
 * one stops taking taps straight away.
 */
/**
 * Lobby and game have bars pinned to the bottom of the viewport: a transform on their wrapper
 * would pin those bars to the wrapper instead, so those two only fade. The rest slide up a touch.
 */
const SLIDES: Record<ScreenKey, boolean> = { splash: true, gone: true, profile: true, lobby: false, game: false };

export function ScreenTransition({ screen, children }: { screen: ScreenKey; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={screen}
        initial={SLIDES[screen] ? { opacity: 0, y: 14 } : { opacity: 0 }}
        animate={SLIDES[screen] ? { opacity: 1, y: 0 } : { opacity: 1 }}
        exit={SLIDES[screen] ? { opacity: 0, y: -10, pointerEvents: 'none' } : { opacity: 0, pointerEvents: 'none' }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
