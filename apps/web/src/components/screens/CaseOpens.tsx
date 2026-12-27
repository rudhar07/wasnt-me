'use client';

import { motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { haptic } from '@/lib/haptics';
import { beginCaseOpening, CASE_OPEN_MS, endCaseOpening, markOpened } from '@/lib/caseOpening';

const TOTAL = CASE_OPEN_MS / 1000;
/** When each number is stamped onto the folder, in seconds. */
const STAMPS = [
  { n: '3', at: 0.42 },
  { n: '2', at: 0.78 },
  { n: '1', at: 1.14 },
] as const;
/** The cover swings open after the last stamp, then the whole thing lifts off the board. */
const FLIP_AT = 1.42;

/**
 * As a game starts: a manila case folder slaps down on the desk, 3 · 2 · 1 is stamped across its
 * cover, and the cover flips open onto the case board. A tap or any key skips it. It only covers
 * the board for two seconds of the first turn's 15 second grace, and the hand's deal waits for it
 * (see useCaseOpening) so the cards still land in front of you.
 */
export function CaseOpens({ gameId, title, onDone }: { gameId: string; title: string; onDone: () => void }) {
  const done = useRef(false);
  const finish = useRef(onDone);
  const skip = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    finish.current = onDone;
  });

  // Before the table paints underneath: the hand reads this to hold its deal back.
  useLayoutEffect(() => {
    markOpened(gameId);
    beginCaseOpening(gameId);
    return () => endCaseOpening(gameId);
  }, [gameId]);

  useEffect(() => {
    const end = () => {
      if (done.current) return;
      done.current = true;
      endCaseOpening(gameId);
      finish.current();
    };
    // A safety net in case the animation never reports back (a background tab, say).
    const t = window.setTimeout(end, CASE_OPEN_MS + 400);
    const onKey = () => end();
    window.addEventListener('keydown', onKey);
    const thumps = [window.setTimeout(() => haptic('stamp'), 260), ...STAMPS.map((s) => window.setTimeout(() => haptic('tick'), s.at * 1000 + 90))];
    skip.current = end;
    return () => {
      window.clearTimeout(t);
      thumps.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('keydown', onKey);
    };
  }, [gameId]);

  return (
    <motion.div
      role="presentation"
      data-testid="case-opens"
      className="fixed inset-0 z-[70] flex cursor-pointer items-center justify-center bg-black/55 px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      transition={{ duration: TOTAL, times: [0, 0.05, 0.86, 1], ease: 'linear' }}
      onAnimationComplete={() => skip.current()}
      onPointerDown={() => skip.current()}
    >
      <span className="sr-only">The case is opening. Tap to skip.</span>
      {/* The folder drops from above, slaps flat (a squash on landing) and, once open, lifts towards you. */}
      <motion.div
        aria-hidden
        className="relative h-52 w-[min(21rem,84vw)]"
        style={{ perspective: 900 }}
        initial={{ y: '-70vh', rotate: -16, scale: 1.3 }}
        animate={{
          y: ['-70vh', '0vh', '0vh', '0vh', '0vh', '-2vh'],
          rotate: [-16, -3, -3, -3, -3, 0],
          scale: [1.3, 1, 1, 1, 1, 1.35],
          scaleY: [1, 0.9, 1.03, 1, 1, 1],
        }}
        transition={{ duration: TOTAL, times: [0, 0.13, 0.17, 0.2, 0.8, 1], ease: 'easeOut' }}
      >
        {/* Inside: the case sheet the cover opens onto. */}
        <div className="folder absolute inset-0 flex items-center justify-center p-4">
          <div className="bg-paper w-full -rotate-1 rounded-sm px-4 py-5 text-center text-paper-ink shadow-[0_3px_8px_rgb(0_0_0/0.35)]">
            <p className="font-mono text-[11px] tracking-[0.25em] uppercase opacity-70">Case open</p>
            <p className="mt-1 font-display text-2xl leading-tight tracking-wide uppercase">{title}</p>
          </div>
        </div>
        {/* The cover, hinged on its left edge, with the numbers stamped across it. */}
        <motion.div
          className="folder absolute inset-0 flex origin-left flex-col items-center justify-center gap-3 [backface-visibility:hidden]"
          initial={{ rotateY: 0 }}
          animate={{ rotateY: [0, 0, -172] }}
          transition={{ duration: TOTAL, times: [0, FLIP_AT / TOTAL, (FLIP_AT + 0.34) / TOTAL], ease: 'easeIn' }}
        >
          <span className="folder-tab">Case file</span>
          <span className="max-w-[90%] truncate font-mono text-xs tracking-[0.18em] text-ink uppercase opacity-80">{title}</span>
          <div className="flex items-center gap-2">
            {STAMPS.map((s, i) => (
              <span key={s.n} className="flex items-center gap-2">
                {i > 0 && (
                  <motion.span
                    className="font-display text-2xl text-accent-text"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.7 }}
                    transition={{ delay: s.at, duration: 0.1 }}
                  >
                    ·
                  </motion.span>
                )}
                {/* Each number slams down big, squashes past flat and springs back, slightly askew. */}
                <motion.span
                  className="stamp px-3 py-0 font-display text-5xl text-accent-text sm:px-3 sm:py-0 sm:text-6xl"
                  initial={{ scale: 2.6, opacity: 0, rotate: -20 }}
                  animate={{ scale: [2.6, 0.84, 1.08, 1], opacity: [0, 1, 1, 1], rotate: [-20, (i - 1) * 6 - 2, (i - 1) * 6 - 6, (i - 1) * 6 - 4] }}
                  transition={{ delay: s.at, duration: 0.22, times: [0, 0.45, 0.75, 1], ease: 'easeOut' }}
                >
                  {s.n}
                </motion.span>
              </span>
            ))}
          </div>
        </motion.div>
      </motion.div>
      <motion.p
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] text-center font-mono text-[11px] tracking-[0.2em] text-muted uppercase"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.8 }}
        transition={{ delay: 0.5, duration: 0.3 }}
      >
        Tap to skip
      </motion.p>
    </motion.div>
  );
}
