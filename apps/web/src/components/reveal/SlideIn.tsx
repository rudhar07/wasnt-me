'use client';

import { motion } from 'motion/react';

/** One block of the report that slides up into place once the big reveal is over. */
export function SlideIn({
  show,
  delay = 0,
  className,
  children,
}: {
  show: boolean;
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      animate={show ? { opacity: 1, y: 0 } : undefined}
      transition={{ type: 'spring', stiffness: 320, damping: 26, delay }}
    >
      {children}
    </motion.div>
  );
}
