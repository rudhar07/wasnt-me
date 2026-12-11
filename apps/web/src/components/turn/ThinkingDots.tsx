'use client';

import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

/** True once `key` has stayed the same for `ms`. Resets the moment it changes. */
export function useQuietFor(key: unknown, ms: number): boolean {
  const [quiet, setQuiet] = useState<{ key: unknown; quiet: boolean }>({ key, quiet: false });
  useEffect(() => {
    const id = window.setTimeout(() => setQuiet({ key, quiet: true }), ms);
    return () => window.clearTimeout(id);
  }, [key, ms]);
  return quiet.key === key && quiet.quiet;
}

/**
 * A little "…" speech bubble on the corner of a chip, for a player who's been quiet a while on
 * their turn. Absolutely positioned so it never nudges the chip's size. With fewer animations
 * the dots sit still rather than blinking for as long as the player thinks.
 */
export function ThinkingDots() {
  const fewer = useFewerAnimations();
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute -top-1.5 right-1 z-10 flex h-4 items-center gap-[3px] rounded-full rounded-bl-none border border-line bg-panel px-1.5"
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5 }}
      transition={{ type: 'spring', stiffness: 500, damping: 24 }}
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="block size-1 rounded-full bg-ink"
          animate={fewer ? undefined : { y: [0, -2, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
        />
      ))}
    </motion.span>
  );
}
