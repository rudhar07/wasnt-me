'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { AlarmClock } from './AlarmClock';
import { RollingNumber } from './RollingNumber';

/**
 * The last ten seconds of my turn, right on the action bar: a red glow pulses around the
 * whole bar and a "7s" alarm tag bounces onto its top corner, rattling and ticking down. Put it
 * inside the bar's relative container. It floats over the bar's edge, so the bar never grows,
 * and takes no clicks. The top bar's timer already reads the time out, so this is visual only.
 */
export function TurnClockAlarm({ secs }: { secs: number | null }) {
  const fewer = useFewerAnimations();
  const on = secs !== null && secs > 0 && secs <= 10;
  const frantic = on && secs <= 3;
  return (
    <AnimatePresence>
      {on && (
        <motion.span
          key="alarm"
          aria-hidden
          className="pointer-events-none absolute -inset-1.5 z-10 rounded-xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
        >
          <motion.span
            // Re-keyed so the loop really does speed up for the last three seconds.
            key={frantic ? 'fast' : 'steady'}
            className="absolute inset-0 rounded-xl"
            style={{ boxShadow: '0 0 0 2px var(--color-bad), 0 0 18px 2px color-mix(in srgb, var(--color-red-light) 60%, transparent), inset 0 0 14px color-mix(in srgb, var(--color-red-light) 35%, transparent)' }}
            animate={fewer ? { opacity: 0.7 } : { opacity: [0.25, 1, 0.25] }}
            transition={fewer ? { duration: 0.2 } : { duration: frantic ? 0.5 : 1, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.span
            className="absolute -top-3 right-2 flex items-center gap-1 rounded-sm border-2 border-bad bg-panel px-2 font-mono text-xs leading-5 font-black text-bad tabular-nums shadow-lg shadow-bad/30"
            initial={{ scale: 0.2, y: 10, rotate: -20 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 11 }}
          >
            <AlarmClock secs={secs} />
            <span>
              <RollingNumber value={secs} />s
            </span>
          </motion.span>
        </motion.span>
      )}
    </AnimatePresence>
  );
}
