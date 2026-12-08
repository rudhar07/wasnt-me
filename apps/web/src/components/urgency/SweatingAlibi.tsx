'use client';

import { motion } from 'motion/react';
import { Alibi, type AlibiMood } from '../Mascot';

/**
 * The little Alibi in the top bar. In the last few seconds of your clock it trembles
 * and drips sweat; otherwise it just sits there with its mood.
 */
export function SweatingAlibi({ size, mood, sweating }: { size: number; mood: AlibiMood; sweating: boolean }) {
  return (
    <span className="relative inline-flex" aria-hidden>
      <motion.span
        className="inline-flex"
        animate={sweating ? { x: [0, -1, 1, -1, 1, 0], rotate: [0, -3, 3, -2, 2, 0] } : { x: 0, rotate: 0 }}
        transition={sweating ? { duration: 0.4, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }}
      >
        <Alibi size={size} mood={mood} title={null} />
      </motion.span>
      {sweating &&
        [0, 0.55].map((delay, i) => (
          <motion.span
            key={i}
            className="pointer-events-none absolute top-0.5 size-1.5 rounded-full rounded-tl-none bg-sky-300"
            style={{ left: i ? '78%' : '12%', rotate: 45 }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: [0, 4, 14], opacity: [0, 1, 0] }}
            transition={{ duration: 1.1, delay, repeat: Infinity, repeatDelay: 0.2, ease: 'easeIn' }}
          />
        ))}
    </span>
  );
}
