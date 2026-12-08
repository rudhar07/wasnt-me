'use client';

import { motion } from 'motion/react';

/**
 * The turn token. Only one is ever rendered, inside whichever chip holds it; the shared
 * layoutId makes it slide from the old chip to the new one when the turn passes.
 * Centred with a negative margin rather than a translate, because motion owns `transform`.
 */
export function Baton() {
  return (
    <motion.span
      layoutId="turn-baton"
      aria-hidden
      className="pointer-events-none absolute -bottom-[5px] left-1/2 z-10 -ml-2.5 h-1.5 w-5 rounded-full bg-accent shadow-[0_0_8px_2px_rgb(255_90_54/0.6)]"
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
    />
  );
}
