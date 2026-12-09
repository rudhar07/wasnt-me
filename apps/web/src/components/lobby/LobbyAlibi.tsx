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
 * Alibi keeps you company in the lobby: hops on the spot, waves, and every few seconds says
 * something in a speech bubble. Purely decorative (the bubble is hidden from screen readers,
 * since the page already says how many players are needed). With fewer animations it just
 * stands there and the bubble stays put.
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
    <div aria-hidden className="pointer-events-none mt-4 flex h-14 items-end gap-1">
      {/* The hop: up, a squash on landing, then a pause before the next one. */}
      <motion.span
        className="inline-flex shrink-0 origin-bottom"
        animate={fewer ? { y: 0, scaleY: 1, scaleX: 1 } : { y: [0, -14, 0, 0, 0], scaleY: [1, 1.08, 0.8, 1.06, 1], scaleX: [1, 0.94, 1.15, 0.97, 1] }}
        transition={fewer ? { duration: 0 } : { duration: 0.7, times: [0, 0.35, 0.6, 0.8, 1], repeat: Infinity, repeatDelay: 1.6, ease: 'easeOut' }}
      >
        <Alibi size={48} mood={mood} animated title={null} />
      </motion.span>
      {/* The wave: the hand rocks from the wrist, then rests a moment. */}
      <motion.span
        className="mb-6 -ml-2 inline-block shrink-0 origin-[70%_80%] text-xl leading-none"
        animate={fewer ? { rotate: 0 } : { rotate: [0, 26, -12, 26, -12, 0, 0] }}
        transition={fewer ? { duration: 0 } : { duration: 1.6, times: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], repeat: Infinity, repeatDelay: 0.8, ease: 'easeInOut' }}
      >
        👋
      </motion.span>
      <span className="relative mb-6 min-w-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          {show && (
            <motion.span
              key={line}
              className="relative inline-block max-w-full origin-bottom-left rounded-xl rounded-bl-sm border border-line bg-panel-2 px-3 py-1.5 text-xs font-semibold text-ink shadow-[0_4px_0_0_var(--color-line)]"
              initial={{ opacity: 0, scale: 0.3, y: 10, rotate: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 520, damping: 13 } }}
              exit={{ opacity: 0, scale: 0.6, y: -6, transition: { duration: 0.15, ease: 'easeIn' } }}
            >
              {line}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}
