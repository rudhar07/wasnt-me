'use client';

import { motion } from 'motion/react';

/**
 * A tiny "skip" sticker that pops onto a chip's corner when that player's turn is passed over.
 * It sits inside the strip's top padding: the strip scrolls sideways, so anything poking out
 * above it would make it scroll vertically too.
 */
export function SkipTag() {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute -top-1.5 right-1 z-10 -rotate-6 rounded-sm border border-bad/60 bg-panel px-1.5 font-mono text-[9px] leading-[14px] font-bold tracking-wider text-bad uppercase"
      initial={{ opacity: 0, scale: 0.4, rotate: -12 }}
      animate={{ opacity: 1, scale: 1, rotate: -6 }}
      exit={{ opacity: 0, scale: 0.6 }}
      transition={{ type: 'spring', stiffness: 600, damping: 18 }}
    >
      skip
    </motion.span>
  );
}
