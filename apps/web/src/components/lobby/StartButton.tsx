'use client';

import { motion } from 'motion/react';
import { StartGlow, StartShine } from './StartFx';

/**
 * The host's big Start button. A springy pop the moment enough players are in, then a glow
 * that keeps breathing behind it. The wrapper moves only once, so the button keeps its own
 * press-down transform and stays still for taps and tests.
 */
export function StartButton({ ready, label, onStart }: { ready: boolean; label: string; onStart: () => void }) {
  return (
    <motion.div
      className="relative isolate"
      initial={false}
      animate={ready ? { scale: [1, 1.14, 0.94, 1.05, 1], rotate: [0, -2, 1.5, 0, 0] } : { scale: 1, rotate: 0 }}
      transition={{ duration: 0.6, times: [0, 0.3, 0.55, 0.8, 1], ease: 'easeOut' }}
    >
      <StartGlow on={ready} />
      <button className="btn-primary relative w-full overflow-hidden text-base" disabled={!ready} onClick={onStart}>
        <StartShine on={ready} />
        {/* The label bounces up to its new wording as the count changes. */}
        <motion.span
          key={label}
          className="relative inline-block"
          initial={{ y: 22, scale: 0.6, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 480, damping: 12, opacity: { duration: 0.12 } }}
        >
          {label}
        </motion.span>
      </button>
    </motion.div>
  );
}
