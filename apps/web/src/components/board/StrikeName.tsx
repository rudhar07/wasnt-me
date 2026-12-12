'use client';

import { motion } from 'motion/react';

/**
 * A card name with a strike that draws itself across, left to right, when the card is ruled out
 * in red marker (and wipes back off when it isn't). Drawn as a background line so a name that wraps gets a
 * strike on each line.
 */
export function StrikeName({ name, struck }: { name: string; struck: boolean }) {
  return (
    // Sized by its parent (the handwritten caption on the evidence).
    <span className="leading-tight">
      <motion.span
        className="box-decoration-clone bg-no-repeat"
        style={{
          backgroundImage: 'linear-gradient(var(--color-accent), var(--color-accent))',
          backgroundPosition: '0 55%',
        }}
        initial={false}
        animate={{ backgroundSize: struck ? '100% 2px' : '0% 2px' }}
        transition={{ duration: 0.28, ease: [0.3, 0.7, 0.4, 1] }}
      >
        {name}
      </motion.span>
    </span>
  );
}
