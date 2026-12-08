'use client';

import type { Avatar } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useEffect, useRef, useState } from 'react';

/**
 * Six seats round the table. Each one fills with a player's colour as they join,
 * with a marker at the minimum so you can see at a glance how close the room is to a game.
 */
export function SeatMeter({
  seats,
  min,
  leakerMin,
  players,
}: {
  seats: number;
  min: number;
  /** Shown when Leaker mode is on: the seat count it needs. */
  leakerMin?: number;
  players: ReadonlyArray<{ id: string; avatar: Avatar }>;
}) {
  const reached = players.length >= min;
  const [cheer, setCheer] = useState(0);
  const wasReached = useRef(reached);
  useEffect(() => {
    // Only cheer when the room crosses the line, not when you open a lobby that's already there.
    if (reached && !wasReached.current) setCheer((n) => n + 1);
    wasReached.current = reached;
  }, [reached]);
  useEffect(() => {
    if (!cheer) return;
    const t = window.setTimeout(() => setCheer(0), 1400);
    return () => window.clearTimeout(t);
  }, [cheer]);

  return (
    <div aria-hidden className="relative mb-5 flex items-center gap-1.5">
      {Array.from({ length: seats }, (_, i) => {
        const p = players[i];
        return (
          <Fragment key={i}>
            {i === min && <Marker label={`${min} min`} lit={reached} />}
            <AnimatePresence initial={false}>
              {leakerMin !== undefined && i === leakerMin && (
                <motion.span
                  key="leaker"
                  className="flex"
                  initial={{ opacity: 0, scaleY: 0 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  exit={{ opacity: 0, scaleY: 0 }}
                  transition={{ type: 'spring', stiffness: 600, damping: 20 }}
                >
                  <Marker label={`🕵️ ${leakerMin}+`} lit={players.length >= leakerMin} />
                </motion.span>
              )}
            </AnimatePresence>
            <motion.span
              className="relative h-3 flex-1 rounded-full bg-panel-2 shadow-[inset_0_0_0_1px_var(--color-line)]"
              initial={false}
              animate={cheer && i < min ? { y: [0, -5, 0] } : { y: 0 }}
              transition={{ duration: 0.36, delay: i * 0.06, ease: 'easeOut' }}
            >
              <AnimatePresence initial={false}>
                {p && (
                  <motion.span
                    key={p.id}
                    className="absolute inset-0 rounded-full"
                    style={{ background: p.avatar.color }}
                    initial={{ scaleX: 0.2, scaleY: 1.8, opacity: 0 }}
                    animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
                    exit={{ scaleX: 0.2, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                  />
                )}
              </AnimatePresence>
            </motion.span>
          </Fragment>
        );
      })}
      <AnimatePresence>
        {cheer > 0 && (
          <motion.span
            key={cheer}
            className="pointer-events-none absolute -top-7 rounded-md bg-ok px-2 py-0.5 font-mono text-[11px] font-bold whitespace-nowrap text-bg"
            style={{ left: `${(min / seats) * 100}%` }}
            initial={{ opacity: 0, x: '-50%', y: 6, scale: 0.6 }}
            animate={{ opacity: 1, x: '-50%', y: 0, scale: 1 }}
            exit={{ opacity: 0, x: '-50%', y: -4 }}
            transition={{ type: 'spring', stiffness: 600, damping: 18 }}
          >
            🎉 Enough to play!
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function Marker({ label, lit }: { label: string; lit: boolean }) {
  return (
    <span className={`relative h-5 w-0.5 shrink-0 rounded-full transition-colors ${lit ? 'bg-ok' : 'bg-muted'}`}>
      <span
        className={`absolute top-full left-1/2 mt-0.5 -translate-x-1/2 font-mono text-[9px] whitespace-nowrap uppercase transition-colors ${
          lit ? 'text-ok' : 'text-muted'
        }`}
      >
        {label}
      </span>
    </span>
  );
}
