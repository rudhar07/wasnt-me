'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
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

/**
 * Big table moments everyone sees: theories, shown cards and accusations.
 * Purely decorative: pointer-events-none, under dialogs (z-40), hidden from screen readers
 * (the event log already says what happened).
 */
export function TableMoments({ game }: { game: PlayerView }) {
  const { moment, done } = useTableMoments(game);

  const seq = moment?.seq;
  useEffect(() => {
    if (!moment) return;
    const t = window.setTimeout(() => done(moment.seq), lengthOf(moment, game));
    return () => window.clearTimeout(t);
    // Timed once per moment; later game updates mustn't restart the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
