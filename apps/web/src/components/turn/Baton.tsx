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
      className="pointer-events-none absolute -bottom-[5px] left-1/2 z-10 -ml-2.5 h-1.5 w-5"
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
    >
      {/* The landing: a squash and a little bounce once the slide arrives. Kept on an inner
          span so it never fights the layout animation for the transform. */}
      <motion.span
        className="block size-full rounded-full bg-accent shadow-[0_0_8px_2px_rgb(255_90_54/0.6)]"
        initial={{ scaleX: 1, scaleY: 1, y: 0 }}
        animate={
          hop
            ? { scaleX: [1, 0.8, 1], scaleY: [1, 1.2, 1], y: [0, -7, 0] }
            : { scaleX: [1, 1.45, 0.85, 1.08, 1], scaleY: [1, 0.6, 1.25, 0.95, 1], y: [0, 0, -3, 0, 0] }
        }
        transition={hop ? { duration: 0.26, delay: 0.04, ease: 'easeOut' } : { duration: 0.45, delay: 0.22, ease: 'easeOut', times: [0, 0.25, 0.55, 0.8, 1] }}
      />
    </motion.span>
  );
}
