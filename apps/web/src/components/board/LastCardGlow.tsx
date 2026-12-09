'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * A bright green ring around the last card standing in a category, until you pick it: it
 * breathes, and a second ring keeps rippling out from it like a sonar ping, so the eye goes
 * straight there. Sits over the card's edge, ignores the pointer, and only animates opacity
 * and scale (cheap to run forever). With Fewer animations it's just the steady ring.
 */
export function LastCardGlow({ on }: { on: boolean }) {
  const fewer = useFewerAnimations();
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.span
          key="glow"
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-lg"
          // Snaps in from wide, like a spotlight landing on its mark.
          initial={{ opacity: 0, scale: 1.25 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 14 }}
        >
          <span className="block size-full animate-pulse rounded-lg shadow-[0_0_22px_-2px_var(--color-ok)] ring-2 ring-ok [animation-duration:1.6s]" />
          {!fewer && (
            <motion.span
              className="absolute inset-0 rounded-lg ring-2 ring-ok"
              initial={{ scale: 1, opacity: 0.8 }}
              animate={{ scale: 1.18, opacity: 0 }}
              transition={{ duration: 1.2, ease: 'easeOut', repeat: Infinity, repeatDelay: 0.4 }}
            />
          )}
        </motion.span>
      )}
    </AnimatePresence>
  );
}
