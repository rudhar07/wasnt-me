'use client';

import { motion } from 'motion/react';
import { useEffect } from 'react';
import { buzz } from '@/lib/haptics';
import { useFewerAnimations } from '@/lib/motionPref';
import { playIfOn } from '@/lib/sound';

const LINE = 'THE FILE’S ON YOUR DESK';
/** When the first letter lands, and the gap between letters, in seconds. */
const TYPE_START = 0.2;
const TYPE_STEP = 0.012;

/**
 * The "your turn" moment: a desk lamp swings down on its cord at the top of the screen and clicks
 * on over a manila folder tab, and the headline is typed onto it. It hangs over the top bar and
 * the players strip only, never the board, notebook or action bar, and dims nothing: the clock is
 * already running, so everything the player needs stays in plain sight while it plays.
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
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-2">
      <motion.div
        initial={fewer ? { opacity: 0 } : { y: '-110%', opacity: 0 }}
        animate={{ y: 0, opacity: 1, transition: fewer ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 20 } }}
        exit={fewer ? { opacity: 0, transition: { duration: 0.2 } } : { y: '-110%', opacity: 0, transition: { duration: 0.22, ease: 'easeIn' } }}
        className="relative flex items-start"
      >
        {/* The lamp swings in on its cord from the top edge and settles. */}
        <motion.div
          className="relative z-10 -mr-3 flex flex-col items-center"
          style={{ transformOrigin: '50% 0%' }}
          initial={fewer ? false : { rotate: -38 }}
          animate={fewer ? { rotate: 0 } : { rotate: [-38, 22, -12, 6, -2, 0] }}
          transition={{ duration: 0.75, ease: 'easeOut', times: [0, 0.3, 0.52, 0.7, 0.86, 1] }}
        >
          <span className="h-3 w-0.5 bg-ink/80" />
          <svg viewBox="0 0 80 44" className="w-11 drop-shadow-[0_4px_6px_rgb(0_0_0/0.5)]">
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
          {/* A short cone of light, falling on the folder. */}
          <motion.span
            className="-mt-0.5 h-8 w-24 bg-[linear-gradient(to_bottom,rgb(207_194_165/0.3),rgb(207_194_165/0))] [clip-path:polygon(40%_0,60%_0,100%_100%,0_100%)]"
            initial={{ opacity: fewer ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: fewer ? 0 : 0.2, duration: 0.15 }}
          />
        </motion.div>
        {/* The folder under the lamp, with the headline and the turn stamp on it. */}
        <div className="relative mt-3 -rotate-1">
          <span className="absolute -top-2.5 left-3 h-3 w-16 rounded-t-md bg-manila-dark-2" />
          <div className="relative rounded-sm rounded-tl-none bg-manila-dark-2 py-2 pr-4 pl-5 shadow-[0_10px_24px_rgb(0_0_0/0.55)]">
            <span className="block font-display text-2xl leading-none tracking-wide whitespace-nowrap text-ink uppercase max-[359px]:text-xl min-[400px]:text-3xl short:text-xl">
              {[...LINE].map((ch) => {
                // Typed fast, so the whole headline is on the folder by ~0.5s and the stamp lands
                // just after: a quick slam that is gone by 1.3s.
                const d = TYPE_START + i++ * TYPE_STEP;
                return (
                  <motion.span
                    key={d}
                    className="inline-block whitespace-pre"
                    initial={fewer ? false : { y: -6, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.05, delay: d }}
                  >
                    {ch}
                  </motion.span>
                );
              })}
            </span>
            <motion.span
              className="absolute -right-2 -bottom-4 rotate-[-6deg] rounded-sm border-2 border-accent bg-panel px-1.5 font-mono text-xs font-bold tracking-widest text-accent-text"
              initial={fewer ? false : { scale: 2.2, opacity: 0, rotate: -24 }}
              animate={{ scale: 1, opacity: 1, rotate: -6 }}
              transition={{ type: 'spring', stiffness: 600, damping: 14, delay: fewer ? 0 : 0.5 }}
            >
              YOUR TURN
            </motion.span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
