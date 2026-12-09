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
export function Sparkles({ count = 8, reach = 36 }: { count?: number; reach?: number }) {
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
            className={`absolute text-lg leading-none font-bold ${SPARKLE[i % SPARKLE.length]}`}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.5, 0], opacity: [1, 1, 0], rotate: i % 2 ? 90 : -90 }}
            // Fully bright for most of the flight, fading only at the very end.
            transition={{ duration: 0.55, ease: [0.2, 0.8, 0.3, 1], opacity: { duration: 0.55, times: [0, 0.7, 1], ease: 'linear' } }}
          >
            ✦
          </motion.span>
        );
      })}
    </span>
  );
}

const CONFETTI = ['bg-accent', 'bg-warn', 'bg-ok', 'bg-ink'];

/**
 * A mini confetti pop: little paper bits shoot up out of the centre, spin and tumble down as
 * they fade. For a category that's just been narrowed to its last card. Same rules as Sparkles.
 */
export function Confetti({ count = 14, reach = 44 }: { count?: number; reach?: number }) {
  const fewer = useFewerAnimations();
  if (fewer) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      {Array.from({ length: count }, (_, i) => {
        // Fan out across the upper half, then fall back below the start.
        const a = Math.PI + (i / (count - 1)) * Math.PI;
        const r = reach * (0.55 + ((i * 7) % 5) / 10);
        const x = Math.cos(a) * r;
        const peak = Math.sin(a) * r;
        return (
          <motion.span
            key={i}
            className={`absolute h-2 w-1 rounded-[1px] ${CONFETTI[i % CONFETTI.length]}`}
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.6 }}
            animate={{ x: [0, x, x * 1.15], y: [0, peak, peak + 34], rotate: i % 2 ? 360 : -300, opacity: [1, 1, 0], scale: 1 }}
            transition={{ duration: 0.9, ease: 'easeOut', times: [0, 0.4, 1] }}
          />
        );
      })}
    </span>
  );
}

/**
 * A little grey "poof" of smoke puffs drifting out and fading, for a card that's just been
 * ruled out. Same rules as Sparkles: one-shot, decorative, gone with Fewer animations.
 */
export function Poof({ count = 6, reach = 24 }: { count?: number; reach?: number }) {
  const fewer = useFewerAnimations();
  if (fewer) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      {Array.from({ length: count }, (_, i) => {
        // A slightly lopsided ring, drifting upward a touch more, like real smoke.
        const a = (i / count) * Math.PI * 2 + 0.4;
        const r = reach * (i % 2 ? 0.8 : 1);
        return (
          <motion.span
            key={i}
            className={`absolute rounded-full bg-muted/50 ${i % 2 ? 'size-3' : 'size-4'}`}
            initial={{ x: 0, y: 0, scale: 0.3, opacity: 0.9 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r - 8, scale: [0.3, 1.4, 1.8], opacity: [0.9, 0.6, 0] }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        );
      })}
    </span>
  );
}
