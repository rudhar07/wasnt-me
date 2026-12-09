'use client';

import { AnimatePresence, motion } from 'motion/react';

export type ScreenKey = 'splash' | 'gone' | 'profile' | 'lobby' | 'game';

/**
 * Lobby and game have bars pinned to the bottom of the viewport: a transform on their wrapper
 * would pin those bars to the wrapper instead, so those two only fade. The rest bounce up from below.
 */
const SLIDES: Record<ScreenKey, boolean> = { splash: true, gone: true, profile: true, lobby: false, game: false };

/**
 * Moves between the room's screens. mode="wait" lets the old screen finish leaving before the
 * new one mounts, so two interactive screens are never on the page at once, and the leaving
 * one stops taking taps straight away.
 */
export function ScreenTransition({ screen, children }: { screen: ScreenKey; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={screen}
        initial={SLIDES[screen] ? { opacity: 0, y: 56, scale: 0.9 } : { opacity: 0 }}
        animate={SLIDES[screen] ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1 }}
        exit={
          SLIDES[screen]
            ? { opacity: 0, y: -28, scale: 0.94, pointerEvents: 'none', transition: { duration: 0.14, ease: 'easeIn' } }
            : { opacity: 0, pointerEvents: 'none', transition: { duration: 0.14, ease: 'easeIn' } }
        }
        // Sliding screens bounce up into place with an overshoot; the rest just fade.
        transition={
          SLIDES[screen]
            ? { type: 'spring', bounce: 0.45, duration: 0.55, opacity: { duration: 0.18 } }
            : { duration: 0.22, ease: 'easeOut' }
        }
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
