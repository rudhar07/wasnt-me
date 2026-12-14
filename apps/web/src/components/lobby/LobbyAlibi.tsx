'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from '../Mascot';

/** How long a line stays up, and the gap before the next one. */
const SAY_MS = 3400;
const QUIET_MS = 2600;

function linesFor(need: number, isHost: boolean): string[] {
  if (need > 0) return ['Aur log bulao!', 'Send the link to your crew!', need === 1 ? 'One more and we roll!' : `${need} more and we roll!`];
  if (isHost) return ['Ready when you are', 'Hit start, boss!', 'Prod won’t debug itself'];
  return ['Ready when you are', 'Psst… nudge the host', 'Detectives, assemble!'];
}

/**
 * Alibi peeks over the case folder and every few seconds sticks up a new note. Purely decorative (the note is hidden from screen readers,
 * since the page already says how many players are needed). With fewer animations it just
 * stands there and the note stays put.
 */
export function LobbyAlibi({ need, isHost }: { need: number; isHost: boolean }) {
  const fewer = useFewerAnimations();
  const lines = linesFor(need, isHost);
  const mood = need > 0 ? 'shrug' : 'smug';
  const [n, setN] = useState(0);
  const [talking, setTalking] = useState(true);
  // A new situation (enough players, or one short again): say the first line for it straight away.
  const situation = `${need > 0}:${isHost}`;
  const [seen, setSeen] = useState(situation);
  if (seen !== situation) {
    setSeen(situation);
    setN(0);
    setTalking(true);
  }
  useEffect(() => {
    if (fewer) return;
    const t = window.setTimeout(
      () => {
        if (talking) setTalking(false);
        else {
          setN((k) => k + 1);
          setTalking(true);
        }
      },
      talking ? SAY_MS : QUIET_MS,
    );
    return () => window.clearTimeout(t);
  }, [talking, fewer]);
  const line = lines[n % lines.length]!;
  const show = fewer || talking;

  return (
    <div aria-hidden className="pointer-events-none flex items-end gap-1 xl:flex-col-reverse xl:items-start xl:gap-2">
      {/* A sticky note stuck to the folder, rewritten every few seconds. */}
      <span className="relative mb-14 min-w-0 xl:mb-0 xl:ml-9">
        <AnimatePresence mode="wait" initial={false}>
          {show && (
            <motion.span
              key={line}
              className="sticky-note inline-block max-w-40 bg-sticky xl:max-w-28 px-2.5 py-1.5 font-hand text-lg leading-tight text-ink shadow-[1px_3px_6px_rgb(60_40_20/0.3)]"
              style={{ rotate: '-4deg' }}
              initial={{ opacity: 0, y: 6, rotate: -10 }}
              animate={{ opacity: 1, y: 0, rotate: -4, transition: { duration: 0.2, ease: 'easeOut' } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              {line}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {/* Peeking over the folder's edge, bobbing up for a look now and then. */}
      <motion.span
        className="inline-flex shrink-0 origin-bottom"
        animate={fewer ? { y: 0 } : { y: [0, -10, -10, 0, 0] }}
        transition={fewer ? { duration: 0 } : { duration: 2.2, times: [0, 0.15, 0.6, 0.75, 1], repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
      >
        <Alibi size={96} mood={mood} animated title={null} />
      </motion.span>
    </div>
  );
}
