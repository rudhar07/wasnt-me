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
    <div aria-hidden className="relative mt-2 mb-5 flex items-center gap-1.5">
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
              className="relative h-5 flex-1 rounded-full bg-panel-2 shadow-[inset_0_2px_0_0_rgb(0_0_0/0.35),inset_0_0_0_1px_var(--color-line)]"
              initial={false}
              animate={cheer && i < min ? { y: [0, -12, 0, -4, 0], scaleY: [1, 1.15, 0.8, 1.05, 1] } : { y: 0, scaleY: 1 }}
              transition={{ duration: 0.55, delay: i * 0.07, ease: 'easeOut' }}
            >
              <AnimatePresence initial={false}>
                {p && (
                  // A fat, glossy fill that springs out from the left and overshoots before settling.
                  <motion.span
                    key={p.id}
                    className="absolute inset-0 origin-left overflow-hidden rounded-full shadow-[inset_0_-3px_0_0_rgb(0_0_0/0.25)]"
                    style={{ background: p.avatar.color }}
                    initial={{ scaleX: 0, scaleY: 1.6, opacity: 0 }}
                    animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
                    exit={{ scaleX: 0, opacity: 0, transition: { duration: 0.2, ease: 'easeIn' } }}
                    transition={{ type: 'spring', stiffness: 320, damping: 9, opacity: { duration: 0.1 } }}
                  >
                    {/* The gloss along the top, like a candy bar. */}
                    <span className="absolute inset-x-1.5 top-1 h-1 rounded-full bg-white/45" />
                    {/* And a shine that sweeps across once as the seat fills. */}
                    <motion.span
                      className="absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                      initial={{ x: '-120%' }}
                      animate={{ x: '260%' }}
                      transition={{ duration: 0.6, delay: 0.25, ease: 'easeInOut' }}
                    />
                  </motion.span>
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
            className="pointer-events-none absolute -top-9 z-10 origin-bottom rounded-lg bg-ok px-2.5 py-1 font-mono text-xs font-black whitespace-nowrap text-bg shadow-[0_3px_0_0_rgb(0_0_0/0.35)]"
            style={{ left: `${(min / seats) * 100}%` }}
            // Bursts up out of the marker, oversized and tilted, then wobbles straight.
            initial={{ opacity: 0, x: '-50%', y: 14, scale: 0.2, rotate: -14 }}
            animate={{ opacity: 1, x: '-50%', y: 0, scale: 1, rotate: [-14, 8, -4, 0] }}
            exit={{ opacity: 0, x: '-50%', y: -10, scale: 0.7 }}
            transition={{ type: 'spring', stiffness: 520, damping: 10, rotate: { duration: 0.5, ease: 'easeOut' } }}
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
    <span className={`relative h-7 w-0.5 shrink-0 rounded-full transition-colors ${lit ? 'bg-ok' : 'bg-muted'}`}>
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
