'use client';

import { motion } from 'motion/react';
import { useEffect } from 'react';
import { buzz } from '@/lib/haptics';
import { useFewerAnimations } from '@/lib/motionPref';
import { playIfOn } from '@/lib/sound';

const LINES = ['THE FILE’S ON', 'YOUR DESK'];
/** When the first letter lands, and the gap between letters, in seconds. */
const TYPE_START = 0.2;
const TYPE_STEP = 0.012;

/**
 * The big "your turn" moment: a desk lamp swings down on its cord and clicks on, its pool of
 * light lands on a manila folder, and the headline is typed onto it word by word.
 */
export function YourTurnBanner() {
  const fewer = useFewerAnimations();
  // The ping (and the Android buzz) go off as the banner shows, not when the turn arrives: the
  // banner waits for a table moment or the tips dialog, and the ping used to run ahead of it.
  useEffect(() => {
    playIfOn('yourTurn');
    buzz('yourTurn');
  }, []);
  let i = 0;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center px-4">
      {/* The room dims; the lamp's light is the only bright thing. */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.25 } }}
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_55%,transparent_0%,rgb(14_11_8/0.2)_45%,rgb(14_11_8/0.45)_100%)]"
      />
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1, transition: { type: 'spring', stiffness: 380, damping: 16 } }}
        exit={{ y: -60, opacity: 0, transition: { duration: 0.25, ease: 'easeIn' } }}
        className="relative flex w-full max-w-sm flex-col items-center"
      >
        {/* The lamp swings in on its cord and settles. */}
        <motion.div
          className="relative z-10 flex flex-col items-center"
          style={{ transformOrigin: '50% 0%' }}
          initial={fewer ? false : { rotate: -38 }}
          animate={fewer ? { rotate: 0 } : { rotate: [-38, 22, -12, 6, -2, 0] }}
          transition={{ duration: 0.75, ease: 'easeOut', times: [0, 0.3, 0.52, 0.7, 0.86, 1] }}
        >
          <span className="h-14 w-0.5 bg-ink/80 short:h-4" />
          <svg viewBox="0 0 80 44" className="w-20 drop-shadow-[0_4px_6px_rgb(0_0_0/0.5)]">
            <path d="M14 40 L26 6 Q40 0 54 6 L66 40 Z" fill="#2E4A33" stroke="#1C1A17" strokeWidth="2" />
            <rect x="34" y="0" width="12" height="7" rx="2" fill="#1C1A17" />
            {/* The bulb clicks on a beat after the swing starts. */}
            <motion.ellipse
              cx="40"
              cy="40"
              rx="14"
              ry="4"
              fill="#CFC2A5"
              initial={{ opacity: fewer ? 1 : 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: fewer ? 0 : 0.2, duration: 0.08 }}
            />
          </svg>
          {/* The cone of light. */}
          <motion.span
            className="-mt-1 h-28 w-64 bg-[linear-gradient(to_bottom,rgb(207_194_165/0.28),rgb(207_194_165/0))] [clip-path:polygon(40%_0,60%_0,100%_100%,0_100%)] short:h-10"
            initial={{ opacity: fewer ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: fewer ? 0 : 0.2, duration: 0.15 }}
          />
        </motion.div>
        {/* The folder in the pool of light, with the headline. */}
        <motion.div
          className="relative -mt-10 -rotate-2 short:-mt-4"
          initial={fewer ? false : { scale: 0.7, y: 30, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 15, delay: fewer ? 0 : 0.15 }}
        >
          <span className="absolute -top-4 left-4 h-5 w-24 rounded-t-md bg-manila-dark-2" />
          <div className="relative rounded-sm rounded-tl-none bg-manila-dark-2 px-6 py-4 shadow-[0_18px_40px_rgb(0_0_0/0.55)] sm:px-8">
            {LINES.map((w) => (
              <span key={w} className="block text-center font-display text-4xl leading-[1.05] tracking-wide text-ink uppercase sm:text-5xl short:text-3xl">
                {[...w].map((ch) => {
                  // Typed fast, so the whole headline is on the folder by ~0.5s and the stamp lands
                  // just after: a quick slam that is gone by 1.3s, never a panel over the cards.
                  const d = TYPE_START + i++ * TYPE_STEP;
                  return (
                    <motion.span
                      key={`${w}${d}`}
                      className="inline-block whitespace-pre"
                      initial={fewer ? false : { y: -8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.05, delay: d }}
                    >
                      {ch}
                    </motion.span>
                  );
                })}
              </span>
            ))}
            <motion.span
              className="absolute -right-3 -bottom-3 rotate-[-10deg] rounded-sm border-[3px] border-accent bg-panel px-2 py-0.5 font-mono text-sm font-bold tracking-widest text-accent-text"
              initial={fewer ? false : { scale: 2.4, opacity: 0, rotate: -30 }}
              animate={{ scale: 1, opacity: 1, rotate: -10 }}
              transition={{ type: 'spring', stiffness: 600, damping: 14, delay: fewer ? 0 : 0.5 }}
            >
              YOUR TURN
            </motion.span>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
