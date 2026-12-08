'use client';

import { motion } from 'motion/react';
import { RollingNumber } from './RollingNumber';

/**
 * "· N left" beside a category name. The number rolls on change; landing on one gives the
 * whole thing a small green pop, and running out turns it red.
 */
export function LeftCount({ left }: { left: number }) {
  return (
    <>
      <motion.span
        className={`ml-2 inline-block origin-left tracking-normal normal-case transition-colors duration-300 ${left === 1 ? 'text-ok' : left === 0 ? 'text-bad' : ''}`}
        aria-hidden
        initial={false}
        animate={left === 1 ? { scale: [1, 1.18, 1] } : { scale: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        · <RollingNumber value={left} /> left
      </motion.span>
      <span className="sr-only">, {left} left</span>
    </>
  );
}
