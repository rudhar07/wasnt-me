'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { play, type Sfx } from '@/lib/sound';
import { AccusationMoment, accusationBeats } from './AccusationMoment';
import { CASE_FILE_MS, CaseFileMoment } from './CaseFileMoment';
import type { Moment } from './moments';
import { SHOWN_MS, ShownCardMoment } from './ShownCardMoment';
import { useTableMoments } from './useTableMoments';

/** How long a moment stays on screen before the next one may play. */
function lengthOf(m: Moment, game: PlayerView): number {
  if (m.kind === 'theory') return CASE_FILE_MS;
  if (m.kind === 'shown') return SHOWN_MS;
  return accusationBeats(game.phase === 'GAME_OVER', m.cards.length).total * 1000;
}

/** Sound cues for a moment, as [effect, ms from its start]. Timed to the animation beats. */
function cuesOf(m: Moment, game: PlayerView): Array<[Sfx, number]> {
  if (m.kind === 'theory') return [['whoosh', CASE_FILE_MS * 0.6]];
  if (m.kind === 'shown') return [['slide', SHOWN_MS * 0.15]];
  const b = accusationBeats(game.phase === 'GAME_OVER', m.cards.length);
  return [
    ['drumroll', 0],
    ...m.cards.map((_, i): [Sfx, number] => ['slam', (b.roll + i * b.gap + 0.14) * 1000]),
    ['stamp', (b.stamp + 0.12) * 1000],
  ];
}

/**
 * Big table moments everyone sees: theories, shown cards and accusations.
 * Purely decorative: pointer-events-none, under dialogs (z-40), hidden from screen readers
 * (the event log already says what happened).
 */
export function TableMoments({ game, soundOn }: { game: PlayerView; soundOn: boolean }) {
  const { moment, done } = useTableMoments(game);

  const seq = moment?.seq;
  useEffect(() => {
    if (!moment) return;
    const timers = [window.setTimeout(() => done(moment.seq), lengthOf(moment, game))];
    if (soundOn) for (const [sfx, ms] of cuesOf(moment, game)) timers.push(window.setTimeout(() => play(sfx), ms));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // Timed once per moment (keyed on its seq): later game updates mustn't restart the clock.
  }, [seq]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <AnimatePresence>
        {moment && (
          <motion.div
            key={moment.seq}
            className="absolute inset-0 flex items-center justify-center"
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            {moment.kind === 'theory' && <CaseFileMoment game={game} cards={moment.cards} next={moment.next} />}
            {moment.kind === 'shown' && <ShownCardMoment game={game} by={moment.by} to={moment.to} />}
            {moment.kind === 'accused' && <AccusationMoment game={game} cards={moment.cards} outcome={moment.outcome} />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
