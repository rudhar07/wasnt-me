'use client';

import { motion } from 'motion/react';

/** Three dots that hop in turn, for a button that is busy. Decorative only. */
export function LoadingDots({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-flex items-end gap-0.5 ${className}`}>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="inline-block size-1 rounded-full bg-current"
          animate={{ y: [0, -6, 0], scale: [1, 1.3, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.6, repeat: Infinity, ease: 'easeInOut', delay: i * 0.12 }}
        />
      ))}
    </span>
  );
}
