'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/** Sparkle colours, cycled round the ring: accent, gold, green. */
const SPARKLE = ['text-accent', 'text-warn', 'text-ok'];

/**
 * A one-shot ring of sparkles flying out from the centre of its (relative) parent, like a
 * Duolingo tap. Decorative and pointer-transparent; nothing at all with Fewer animations.
 * Remount it (new `key`) to play it again.
 */
export function Sparkles({ count = 8, reach = 30 }: { count?: number; reach?: number }) {
  const fewer = useFewerAnimations();
  if (fewer) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        // Alternate long and short rays, so it reads as a starburst rather than a circle.
        const r = reach * (i % 2 ? 0.7 : 1);
        return (
          <motion.span
            key={i}
            className={`absolute text-sm leading-none font-bold ${SPARKLE[i % SPARKLE.length]}`}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.5, 0], opacity: [1, 1, 0], rotate: i % 2 ? 90 : -90 }}
            transition={{ duration: 0.55, ease: [0.2, 0.8, 0.3, 1] }}
          >
            ✦
          </motion.span>
        );
      })}
    </span>
  );
}
