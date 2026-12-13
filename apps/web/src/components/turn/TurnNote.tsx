'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { Timer } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { AvatarBadge } from '../ui';
import { RollingNumber } from '../urgency/RollingNumber';
import { WaitingDots, withoutEllipsis } from '../urgency/WaitingDots';
import { turnStatus } from './turnStatus';
import { useTurnClock } from './useTurnClock';

/**
 * The one thing a player must never have to hunt for: whose turn it is and, when it's mine,
 * exactly what to do now. On my move it's a paper note pinned to the desk with my clock on it;
 * otherwise a calm line with the face of whoever the table is waiting on.
 * `picked`/`rows` count the board rows picked so far, for the "pick one per row" step.
 */
export function TurnNote({
  game,
  clockOffset,
  picked,
  rows,
  className = '',
  onHeight,
}: {
  game: PlayerView;
  clockOffset: number;
  picked: number;
  rows: number;
  className?: string;
  /** Hears the note's height in px as it changes (0 once it's gone), for layouts that must clear it. */
  onHeight?: (px: number) => void;
}) {
  const ref = useNoteHeight(onHeight);
  const fewer = useFewerAnimations();
  const t = turnStatus(game);
  const secs = useTurnClock(t.mine ? t.deadline : null, clockOffset);
  const holder = t.holderId && !t.mine ? game.players.find((p) => p.id === t.holderId) : undefined;
  const pickStep = t.myTurn && game.phase === 'TURN';
  const ready = pickStep && picked >= rows;

  if (t.mine) {
    const urgent = secs !== null && secs <= 10;
    const hurry = secs !== null && t.total > 0 && (secs / t.total < 0.35 || secs <= 15);
    const line = ready ? (t.status.endsWith('accuse') ? 'File your theory — or accuse' : 'File your theory') : t.status;
    // Laptops and sideways phones give the note one line: while picking, it just says to pick
    // (Make theory and Accuse sit right under the board, and the full line stays for screen readers).
    const brief = pickStep && !ready ? 'Pick one card per row' : null;
    // A card to show: on a sideways phone the Show … a card button right under the note says it,
    // clock and all, so the note doesn't repeat it and gives that line back.
    const showing = !t.myTurn;
    return (
      <motion.div
        // A fresh note is pinned for each step of my turn: it drops onto the desk and settles.
        key={`${game.turn.number}:${game.phase}`}
        ref={ref}
        data-testid="turn-status"
        initial={fewer ? false : { y: -14, rotate: -4, opacity: 0 }}
        animate={{ y: 0, rotate: -0.6, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 16, opacity: { duration: 0.12 } }}
        className={`paper-slip relative flex items-center gap-3 px-3 pt-2.5 pb-2 short:py-1 lg:py-1.5 ${className}`}
      >
        {/* The red pushpin holding it down. */}
        <span
          aria-hidden
          className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-accent shadow-[0_2px_2px_rgb(0_0_0/0.45),inset_-1px_-1px_0_rgb(0_0_0/0.25)]"
        />
        {/* A sideways phone or a laptop has no height to spare: the heading sits beside the line, not above it. */}
        <div className="min-w-0 flex-1 short:flex short:items-baseline short:gap-2 lg:flex lg:items-baseline lg:gap-3">
          <p className="font-display text-xl leading-none tracking-wider text-accent-text uppercase short:shrink-0 short:text-base lg:shrink-0">Your move</p>
          <p className={`mt-1 font-ui text-base leading-snug font-semibold text-ink short:mt-0 short:text-sm short:leading-tight lg:mt-0 lg:leading-tight ${showing ? 'short:sr-only' : ''}`}>
            {brief === null ? (
              line
            ) : (
              <>
                <span className="short:sr-only lg:sr-only">{line}</span>
                <span aria-hidden className="hidden short:inline lg:inline">
                  {brief}
                </span>
              </>
            )}
            {pickStep && !ready && (
              <>
                {' '}
                <span className="whitespace-nowrap text-muted">
                  (
                  {/* The count bumps up each time another row is filled. */}
                  <motion.span
                    key={picked}
                    className="inline-block font-bold text-accent-text"
                    initial={picked && !fewer ? { scale: 2.2, y: -5, rotate: -15 } : false}
                    animate={{ scale: 1, y: 0, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 600, damping: 11 }}
                  >
                    {picked}
                  </motion.span>
                  /{rows})
                </span>
              </>
            )}
          </p>
        </div>
        {secs !== null && (
          // My clock, right on the note: what to do and how long I have, in one glance.
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border-2 px-2 py-1 font-ui text-base font-bold tabular-nums short:h-7 short:py-0 short:text-sm lg:h-8 lg:py-0 ${showing ? 'short:hidden' : ''} ${urgent ? 'border-bad bg-bad/15 text-bad' : hurry ? 'border-warn text-warn' : 'border-ink/70 text-ink'}`}
            role="timer"
            aria-label={`${secs} seconds left`}
          >
            <Timer aria-hidden weight="bold" className="size-4" />
            <RollingNumber value={secs} roll={urgent} />s
          </span>
        )}
      </motion.div>
    );
  }

  const bare = withoutEllipsis(t.status);
  return (
    <div ref={ref} data-testid="turn-status" className={`flex min-h-11 items-center gap-2.5 rounded-sm bg-panel/80 px-3 py-1.5 short:min-h-9 short:py-1 ${className}`}>
      {holder && <AvatarBadge avatar={holder.avatar} size="sm" />}
      <motion.p
        key={t.status}
        initial={fewer ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="min-w-0 font-ui text-base leading-snug text-ink/90 short:text-sm"
      >
        {bare === null ? (
          t.status
        ) : (
          <>
            {bare}
            <WaitingDots />
          </>
        )}
      </motion.p>
    </div>
  );
}

/** A callback ref that reports the note's height as it changes; the note swaps elements between steps. */
function useNoteHeight(onHeight?: (px: number) => void) {
  const report = useRef(onHeight);
  report.current = onHeight;
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(
    () => () => {
      observer.current?.disconnect();
      report.current?.(0);
    },
    [],
  );
  return useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!el || typeof ResizeObserver === 'undefined') return;
    observer.current = new ResizeObserver(() => report.current?.(el.offsetHeight));
    observer.current.observe(el);
  }, []);
}
