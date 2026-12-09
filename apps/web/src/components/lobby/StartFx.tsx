'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * A coral glow that breathes behind the Start button once the room is ready, so it begs to be
 * pressed. It sits beside the button (never around it) and only animates its shadow, so the
 * button itself stays perfectly still for taps and tests. With fewer animations it holds a
 * steady glow instead.
 */
export function StartGlow({ on }: { on: boolean }) {
  const fewer = useFewerAnimations();
  if (!on) return null;
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 rounded-lg"
      initial={{ boxShadow: '0 0 0px 0px rgb(255 90 54 / 0.7)' }}
      animate={
        fewer
          ? { boxShadow: '0 0 18px 4px rgb(255 90 54 / 0.4)' }
          : {
              boxShadow: ['0 0 6px 0px rgb(255 90 54 / 0.55)', '0 0 30px 10px rgb(255 90 54 / 0.5)', '0 0 6px 0px rgb(255 90 54 / 0.55)'],
            }
      }
      transition={fewer ? { duration: 0 } : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
    />
  );
}

/**
 * A bright streak that sweeps across the inside of the Start button every couple of seconds.
 * Goes inside a `relative overflow-hidden` button; only this streak moves, never the button.
 */
export function StartShine({ on }: { on: boolean }) {
  const fewer = useFewerAnimations();
  if (!on || fewer) return null;
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 w-1/4 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent"
      initial={{ x: '-150%' }}
      animate={{ x: '450%' }}
      transition={{ duration: 0.9, delay: 0.5, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }}
    />
  );
}
