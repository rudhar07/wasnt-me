'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

const RAYS = 14;

/** Wedge-shaped rays from the centre of a 200×200 box, every other one left empty. */
const wedges = Array.from({ length: RAYS }, (_, i) => {
  const a = (i / RAYS) * Math.PI * 2;
  const b = ((i + 0.5) / RAYS) * Math.PI * 2;
  return `M100 100 L${100 + Math.cos(a) * 100} ${100 + Math.sin(a) * 100} L${100 + Math.cos(b) * 100} ${100 + Math.sin(b) * 100} Z`;
});

const FADE = 'radial-gradient(closest-side, black 35%, transparent)';

/**
 * Golden rays that burst out behind the winner and keep slowly turning, like a prize under a
 * spotlight. Decorative only. With fewer animations it just sits still.
 */
export function Sunburst({ instant = false }: { instant?: boolean }) {
  const still = useFewerAnimations();
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/2 -mt-32 -ml-32 size-64"
      initial={instant ? false : { scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={instant ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 12, delay: 0.05 }}
      style={{ maskImage: FADE, WebkitMaskImage: FADE }}
    >
      <motion.svg
        viewBox="0 0 200 200"
        className="size-full"
        animate={still ? undefined : { rotate: 360 }}
        transition={{ duration: 14, ease: 'linear', repeat: Infinity }}
      >
        {wedges.map((d, i) => (
          <path key={i} d={d} fill={i % 2 ? 'var(--color-warn)' : 'var(--color-accent)'} opacity={0.32} />
        ))}
        <circle cx="100" cy="100" r="34" fill="var(--color-warn)" opacity={0.25} />
      </motion.svg>
    </motion.div>
  );
}
