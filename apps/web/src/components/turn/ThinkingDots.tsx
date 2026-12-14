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
 * their turn. Absolutely positioned so it never nudges the chip's size. The dots blink in CSS
 * (keyframes below), so a long think costs the page nothing per frame. With fewer animations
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
      {!fewer && <style href="wm-thinking-dots" precedence="default">{CSS}</style>}
      {[0, 1, 2].map((i) => (
        <span key={i} className={`block size-1 rounded-full bg-ink ${fewer ? '' : 'wm-thinking-dot'}`} style={fewer ? undefined : { animationDelay: `${i * 0.15}s` }} />
      ))}
    </motion.span>
  );
}

const CSS = `
.wm-thinking-dot { animation: wm-thinking-dot 0.9s ease-in-out infinite backwards; }
@keyframes wm-thinking-dot {
  0%, 100% { translate: 0 0; opacity: 0.4; }
  50% { translate: 0 -2px; opacity: 1; }
}
`;
