'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

/**
 * Makes its content hop once each time `count` goes up (all hops on the board share the count,
 * so they jump together). Moves only this inner span, never the card button around it.
 */
export function Hop({ count, active, className = 'inline-block', children }: { count: number; active: boolean; className?: string; children: React.ReactNode }) {
  return (
    <HopOnce key={count} play={count > 0 && active} className={className}>
      {children}
    </HopOnce>
  );
}

function HopOnce({ play, className, children }: { play: boolean; className: string; children: React.ReactNode }) {
  // Decided once when the hop starts, so a card coming back later doesn't hop on its own.
  const [hop] = useState(play);
  return (
    <motion.span
      className={className}
      initial={{ y: 0, scale: 1 }}
      // A big bouncy double hop with a wiggle, like the whole board cheering.
      animate={hop ? { y: [0, -16, 0, -5, 0], scale: [1, 1.28, 0.94, 1.06, 1], rotate: [0, -10, 8, -3, 0] } : { y: 0, scale: 1, rotate: 0 }}
      transition={{ duration: 0.65, ease: 'easeOut', times: [0, 0.3, 0.55, 0.78, 1] }}
    >
      {children}
    </motion.span>
  );
}
