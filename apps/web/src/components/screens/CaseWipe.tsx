'use client';

import { motion, useReducedMotion } from 'motion/react';

/**
 * A manila "case file" panel that sweeps across the screen while the lobby hands over to the
 * game. Purely decorative: it never takes taps and is skipped when motion is reduced.
 */
export function CaseWipe({ label, reverse = false, onDone }: { label: string; reverse?: boolean; onDone: () => void }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  // Left to right into the game; right to left back to the lobby.
  const off = reverse ? '101%' : '-101%';
  const out = reverse ? '-101%' : '101%';
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-[#d9b36c] shadow-2xl"
      initial={{ x: off }}
      animate={{ x: [off, '0%', '0%', out] }}
      transition={{ duration: 0.46, times: [0, 0.3, 0.72, 1], ease: 'easeInOut' }}
      onAnimationComplete={onDone}
    >
      {/* The stamp slams down as the panel lands: in big, squashes past flat, springs back. */}
      <motion.span
        className="rounded border-4 border-[#8a1c1c] px-4 py-1 font-mono text-2xl font-black tracking-widest text-[#8a1c1c] uppercase"
        initial={{ scale: 2.6, opacity: 0, rotate: -22 }}
        animate={{ scale: [2.6, 0.82, 1.1, 1], opacity: [0, 1, 1, 1], rotate: [-22, -4, -8, -6] }}
        transition={{ duration: 0.24, delay: 0.1, times: [0, 0.45, 0.75, 1], ease: 'easeOut' }}
      >
        {label}
      </motion.span>
    </motion.div>
  );
}
