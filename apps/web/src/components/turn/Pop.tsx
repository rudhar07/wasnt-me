'use client';

import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

/** False on the first render, true after: lets things that were already there skip their entrance. */
export function useSettled(): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(true), []);
  return settled;
}

/**
 * A status badge that pops in when it appears (or, keyed on a count, when the count goes up).
 * Badges already showing when the strip first renders just sit there.
 */
export function Pop({ settled, className, title, children }: { settled: boolean; className?: string; title?: string; children: React.ReactNode }) {
  return (
    <motion.span
      className={className}
      title={title}
      initial={settled ? { scale: 0.3, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 700, damping: 16 }}
    >
      {children}
    </motion.span>
  );
}
