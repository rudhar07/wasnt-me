'use client';

import { motion } from 'motion/react';

/**
 * The turn token. Only one is ever rendered, inside whichever chip holds it; the shared
 * layoutId makes it slide from the old chip to the new one when the turn passes.
 * Centred with a negative margin rather than a translate, because motion owns `transform`.
 * `hop`: it's only passing over this chip (a skipped player), so it bounces up and moves on.
 */
export function Baton({ hop = false }: { hop?: boolean }) {
  return (
    <motion.span
      layoutId="turn-baton"
      aria-hidden
      className="pointer-events-none absolute -bottom-[5px] left-1/2 z-10 -ml-3 h-2 w-6"
      // Springy: it overshoots the new chip a touch and swings back.
      transition={{ type: 'spring', stiffness: 300, damping: 16 }}
    >
      {/* While the slide runs, the token arcs up and over, stretches in the air, then lands
          with a big squash and a bounce. Kept on an inner span so it never fights the layout
          animation for the transform. */}
      <motion.span
        className="block size-full rounded-full bg-accent shadow-[0_0_12px_3px_rgb(200_40_30/0.7)]"
        initial={{ scaleX: 1, scaleY: 1, y: 0 }}
        animate={
          hop
            ? { scaleX: [1, 0.75, 1.3, 1], scaleY: [1, 1.3, 0.7, 1], y: [0, -10, 0, 0] }
            : { scaleX: [1, 0.8, 1.6, 0.85, 1.1, 1], scaleY: [1, 1.35, 0.5, 1.3, 0.92, 1], y: [0, -14, 0, -4, 0, 0] }
        }
        transition={hop ? { duration: 0.28, ease: 'easeOut' } : { duration: 0.7, ease: 'easeOut', times: [0, 0.3, 0.5, 0.68, 0.85, 1] }}
      />
    </motion.span>
  );
}
