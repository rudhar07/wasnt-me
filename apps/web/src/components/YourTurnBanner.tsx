'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from './Mascot';

const WORDS = ['YOUR', 'TURN!'];
const RAYS = 12;

/** The big "your turn" moment: Alibi leaps in, rays spin out, each letter bounces into place. */
export function YourTurnBanner() {
  const fewer = useFewerAnimations();
  let i = 0;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.25 } }}
        className="absolute inset-0 bg-bg/40"
      />
      <motion.div
        initial={{ scale: 0.3, y: 80, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1, transition: { type: 'spring', stiffness: 420, damping: 14 } }}
        exit={{ scale: 0.6, y: -60, opacity: 0, transition: { duration: 0.25, ease: 'easeIn' } }}
        className="relative flex flex-col items-center"
      >
        {!fewer && (
          <motion.svg
            viewBox="-100 -100 200 200"
            className="absolute top-1/2 left-1/2 -z-10 size-[340px] -translate-x-1/2 -translate-y-1/2"
            initial={{ rotate: 0, scale: 0.4, opacity: 0 }}
            animate={{ rotate: 60, scale: 1, opacity: 0.55 }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
          >
            {Array.from({ length: RAYS }, (_, k) => (
              <path
                key={k}
                d="M0 0 L-9 -100 L9 -100 Z"
                fill="var(--color-accent)"
                opacity={k % 2 ? 0.35 : 0.7}
                transform={`rotate(${(360 / RAYS) * k})`}
              />
            ))}
          </motion.svg>
        )}
        <motion.div
          initial={{ y: -120, scaleY: 1 }}
          animate={
            fewer
              ? { y: 0 }
              : { y: [-120, 0, -28, 0, -10, 0], scaleY: [1, 0.78, 1.08, 0.92, 1.03, 1], scaleX: [1, 1.2, 0.94, 1.06, 0.98, 1] }
          }
          transition={{ duration: 1.1, ease: 'easeOut', times: [0, 0.3, 0.5, 0.68, 0.84, 1] }}
          style={{ transformOrigin: '50% 100%' }}
        >
          <Alibi size={120} mood="smug" title={null} className="drop-shadow-[0_10px_30px_rgba(255,90,54,0.45)]" />
        </motion.div>
        <div className="mt-1 flex gap-3 rounded-2xl border-2 border-accent bg-accent px-6 py-3 shadow-[0_6px_0_#b8381b,0_20px_50px_rgba(0,0,0,0.6)]">
          {WORDS.map((w) => (
            <span key={w} className="flex font-mono text-4xl font-black tracking-wider text-accent-ink sm:text-5xl">
              {[...w].map((ch) => {
                const d = 0.15 + i++ * 0.05;
                return (
                  <motion.span
                    key={`${w}${d}`}
                    className="inline-block"
                    initial={fewer ? false : { y: 40, scale: 0.2, opacity: 0 }}
                    animate={{ y: 0, scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 700, damping: 12, delay: d }}
                  >
                    {ch}
                  </motion.span>
                );
              })}
            </span>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
