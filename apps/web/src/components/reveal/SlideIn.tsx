'use client';

import { motion } from 'motion/react';

/** One block of the report that slides up into place once the big reveal is over. */
export function SlideIn({ delay = 0, className, children }: { delay?: number; className?: string; children: React.ReactNode }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26, delay }}
    >
      {children}
    </motion.div>
  );
}
