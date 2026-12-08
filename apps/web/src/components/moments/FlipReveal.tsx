'use client';

import { motion } from 'motion/react';
import { Burst, Sparkles } from './Burst';
import { CardBack } from './CardBack';

/** When the flip starts, after the wobble (seconds). */
export const FLIP_AT = 0.32;
/** When the face is fully up (seconds). */
export const LANDED_AT = FLIP_AT + 0.4;

/**
 * A card that arrives face-down and flips face-up. The face (children) sits in normal flow so
 * the layout never changes size; the back is layered on top of it, turned away.
 */
export function FlipReveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    // A quick nervous wobble while face-down, then the flip.
    <motion.div
      className="relative [perspective:900px]"
      initial={{ rotate: 0 }}
      animate={{ rotate: [0, -5, 5, -3, 0] }}
      transition={{ duration: 0.28, ease: 'easeInOut', delay: 0.04 }}
    >
      {/* Behind the card: a ring bursts out as it lands face-up. */}
      <Burst delay={LANDED_AT - 0.12} />
      <motion.div
        className="relative [transform-style:preserve-3d]"
        initial={{ rotateY: 180, scale: 1 }}
        // Swells toward you mid-turn (the whoosh), then settles flat.
        animate={{ rotateY: 0, scale: [1, 1.16, 1] }}
        transition={{
          rotateY: { duration: 0.4, ease: [0.3, 0.7, 0.2, 1], delay: FLIP_AT },
          scale: { duration: 0.4, times: [0, 0.45, 1], ease: 'easeOut', delay: FLIP_AT },
        }}
      >
        <div className={`[backface-visibility:hidden] ${className}`}>{children}</div>
        <CardBack className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" />
      </motion.div>
      {/* In front: a handful of sparks fly off the card as it lands. */}
      <Sparkles delay={LANDED_AT - 0.1} reach={150} />
    </motion.div>
  );
}
