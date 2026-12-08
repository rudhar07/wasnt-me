'use client';

import { motion } from 'motion/react';
import { CardBack } from './CardBack';

/**
 * A card that arrives face-down and flips face-up. The face (children) sits in normal flow so
 * the layout never changes size; the back is layered on top of it, turned away.
 */
export function FlipReveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="relative [perspective:900px]">
      <motion.div
        className="relative [transform-style:preserve-3d]"
        initial={{ rotateY: 180 }}
        animate={{ rotateY: 0 }}
        transition={{ duration: 0.4, ease: [0.3, 0.7, 0.2, 1], delay: 0.1 }}
      >
        <div className={`[backface-visibility:hidden] ${className}`}>{children}</div>
        <CardBack className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" />
      </motion.div>
    </div>
  );
}
