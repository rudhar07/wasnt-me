'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

/**
 * Makes its content hop once each time `count` goes up (all hops on the board share the count,
 * so they jump together). Moves only this inner span, never the card button around it.
 */
export function Hop({ count, active, children }: { count: number; active: boolean; children: React.ReactNode }) {
  return (
    <HopOnce key={count} play={count > 0 && active}>
      {children}
    </HopOnce>
  );
}

function HopOnce({ play, children }: { play: boolean; children: React.ReactNode }) {
  // Decided once when the hop starts, so a card coming back later doesn't hop on its own.
  const [hop] = useState(play);
  return (
    <motion.span
      className="inline-block"
      initial={{ y: 0, scale: 1 }}
      animate={hop ? { y: [0, -7, 0], scale: [1, 1.08, 1] } : { y: 0, scale: 1 }}
      transition={{ duration: 0.34, ease: 'easeOut', times: [0, 0.4, 1] }}
    >
      {children}
    </motion.span>
  );
}
