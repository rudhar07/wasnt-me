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
      transition={{ duration: 0.34, times: [0, 0.38, 0.62, 1], ease: 'easeInOut' }}
      onAnimationComplete={onDone}
    >
      <span className="-rotate-6 rounded border-4 border-[#8a1c1c] px-4 py-1 font-mono text-2xl font-black tracking-widest text-[#8a1c1c] uppercase">
        {label}
      </span>
    </motion.div>
  );
}
