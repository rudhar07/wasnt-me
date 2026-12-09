'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * A red glow that throbs behind a button while its clock is in the last ten seconds, beating
 * twice as fast in the last three. Put it first inside a relative wrapper, before the button:
 * only the glow moves, never the button, so it stays still under a pointer. Steady with Fewer
 * animations.
 */
export function UrgentGlow({ secs }: { secs: number | null }) {
  const fewer = useFewerAnimations();
  if (secs === null || secs <= 0 || secs > 10) return null;
  const frantic = secs <= 3;
  return (
    <motion.span
      // Re-keyed so the loop really does speed up for the last three seconds.
      key={frantic ? 'fast' : 'steady'}
      aria-hidden
      className="pointer-events-none absolute -inset-1 rounded-xl bg-bad/60 blur-md"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={fewer ? { opacity: 0.6, scale: 1 } : { opacity: [0.3, 1, 0.3], scale: frantic ? [0.98, 1.14, 0.98] : [0.97, 1.07, 0.97] }}
      transition={fewer ? { duration: 0.2 } : { duration: frantic ? 0.5 : 1, repeat: Infinity, ease: 'easeInOut' }}
    />
  );
}
