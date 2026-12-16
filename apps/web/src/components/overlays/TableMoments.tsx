'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { play, playIfOn, type Sfx } from '@/lib/sound';
import { AccusationMoment, accusationBeats, CARD_FALL, STAMP_FALL } from './AccusationMoment';
import { CASE_FILE_MS, CaseFileMoment } from './CaseFileMoment';
import type { Moment } from './moments';
import { NOBODY_MS, NOBODY_STAMP_AT, NobodyMoment } from './NobodyMoment';
import { SHOWN_MS, ShownCardMoment } from './ShownCardMoment';
import { StaticMoment, staticLength } from './StaticMoment';
import { useTableMoments } from './useTableMoments';

/** How long a moment stays on screen before the next one may play. */
function lengthOf(m: Moment): number {
  if (m.kind === 'theory') return CASE_FILE_MS;
  if (m.kind === 'shown') return SHOWN_MS;
  if (m.kind === 'nobody') return NOBODY_MS;
  return accusationBeats(m.final, m.cards.length).total * 1000;
}

/** Sound cues for a moment, as [effect, ms from its start]. Timed to the animation beats. */
function cuesOf(m: Moment): Array<[Sfx, number]> {
  if (m.kind === 'theory') return [['whoosh', CASE_FILE_MS * 0.68]];
  if (m.kind === 'shown') return [['slide', SHOWN_MS * 0.15]];
  if (m.kind === 'nobody') return [['stamp', NOBODY_MS * NOBODY_STAMP_AT]];
  const b = accusationBeats(m.final, m.cards.length);
  return [
    ['drumroll', 0],
    ...m.cards.map((_, i): [Sfx, number] => ['slam', (b.roll + i * b.gap + CARD_FALL) * 1000]),
    ['stamp', (b.stamp + STAMP_FALL) * 1000],
  ];
}

/**
 * Big table moments everyone sees: theories, shown cards, nobody-had-one and accusations.
 * Purely decorative: pointer-events-none, under dialogs (z-40), hidden from screen readers
 * (the event log already says what happened).
 */
export function TableMoments({ game, soundOn, onPlaying }: { game: PlayerView; soundOn: boolean; onPlaying?: (kind: Moment['kind'] | null) => void }) {
  const { moment, done } = useTableMoments(game);
  // Lets the game hold its own splashes (Your turn, Alibi's chatter) off the moment. The kind too:
  // an accusation brings its own Alibi, so the others clear out for it.
  const playing = moment?.kind ?? null;
  useEffect(() => onPlaying?.(playing), [playing, onPlaying]);
  // Live: follows the Fewer animations setting and the phone setting mid-game.
  const reduced = useFewerAnimations();

  const seq = moment?.seq;
  useEffect(() => {
    if (!moment) return;
    const timers = [window.setTimeout(() => done(moment.seq), reduced ? staticLength(moment) : lengthOf(moment))];
    if (soundOn) {
      // The still version gets just its closing sound, straight away.
      const cues = cuesOf(moment);
      if (reduced) play(cues.at(-1)![0]);
      // Each beat checks the switch again, so muting mid-moment silences the rest of it.
      else for (const [sfx, ms] of cues) timers.push(window.setTimeout(() => playIfOn(sfx), ms));
    }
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
            initial={reduced ? { opacity: 0 } : false}
            animate={{ opacity: 1, transition: { duration: 0.15 } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            {reduced && <StaticMoment game={game} moment={moment} />}
            {!reduced && moment.kind === 'theory' && <CaseFileMoment game={game} cards={moment.cards} next={moment.next} />}
            {!reduced && moment.kind === 'shown' && <ShownCardMoment game={game} by={moment.by} to={moment.to} />}
            {!reduced && moment.kind === 'nobody' && <NobodyMoment game={game} player={moment.player} cards={moment.cards} />}
            {!reduced && moment.kind === 'accused' && <AccusationMoment game={game} player={moment.player} cards={moment.cards} outcome={moment.outcome} turns={moment.turns} quick={moment.final} />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
