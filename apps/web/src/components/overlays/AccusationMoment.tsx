'use client';

import type { CardId, PlayerId, PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { puffFrom } from '@/lib/confetti';
import { nameOf } from '@/lib/events';
import { Alibi } from '../Mascot';
import { Burst, Sparkles } from '../moments/Burst';
import { boardShift } from './anchors';
import { MiniCard } from './MiniCard';
import { Ink } from '../icons/Ink';

export type Outcome = 'closed' | 'pip' | 'out';

export const STAMP: Record<Outcome, { text: string; tone: string; ink: string }> = {
  closed: { text: 'CASE CLOSED', tone: 'border-ok text-ok', ink: 'var(--color-ok)' },
  pip: { text: 'ON A PIP', tone: 'border-accent text-accent-text', ink: 'var(--color-bad)' },
  out: { text: 'OUT', tone: 'border-accent text-accent-text', ink: 'var(--color-bad)' },
};

import { accusationBeats, CARD_FALL, STAMP_FALL, TURN_GAP, TURN_TIME } from './accusationTiming';
export { accusationBeats, CARD_FALL, STAMP_FALL };

/** What the accusation means, in a line: the accuser hears it as "you", everyone else by name. */
export function verdictLine(game: PlayerView, player: PlayerId, outcome: Outcome, turns: number): string {
  const mine = player === game.me?.id;
  const who = nameOf(game, player, game.me?.id ?? null);
  if (outcome === 'closed') return mine ? 'You cracked the case.' : `${who} cracked the case.`;
  if (outcome === 'out') return mine ? 'No more accusations. You still disprove.' : `${who} is out of accusations.`;
  const skip = turns > 1 ? `${turns} turns` : 'a turn';
  return mine ? `You sit out ${skip}.` : `${who} sits out ${skip}.`;
}

/**
 * The table goes dark behind the moment, so it reads as one beat over the board instead of more
 * cards on it. Fades with the moment (its parent fades it out at the end).
 */
function Scrim() {
  return <div aria-hidden className="fixed inset-0 bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.8),rgb(0_0_0/0.62)_70%)]" />;
}

/** The accused cards, bigger than the board's so they hold the middle of the screen. */
// Scaling doesn't make room for itself: the margins do, so the line under them never overlaps.
// Their own size on a sideways phone: bigger, they pushed the verdict off the bottom of the screen.
const ROW = 'relative my-2 flex gap-2 scale-[1.15] min-[400px]:my-3 min-[400px]:scale-125 sm:my-8 sm:scale-150 short:my-1 short:scale-100';

/** Alibi's reaction to a wrong verdict, as he lands in the slip: a deep slump for mine, a quick wince for anyone else's. */
const SLUMP = { y: [0, 6, 4, 4, 0], scaleY: [1, 0.74, 0.82, 0.82, 1], scaleX: [1, 1.18, 1.12, 1.12, 1], rotate: [0, -7, -5, -5, 0] };
const WINCE = { y: [0, 3, 3, 0], scaleY: [1, 0.9, 0.92, 1], scaleX: [1, 1.06, 1.05, 1], x: [0, -2, 2, 0], rotate: [0, -3, 2, 0] };

/**
 * Under the cards once the verdict is in: Alibi reacting (slumped if it was you, wincing for
 * anyone else, cheering a right one) beside what it costs. Mood only: the mascot itself is never
 * changed. `moveAt`: when (s) his body reacts; left out, he holds still (Fewer animations).
 */
function VerdictSlip({ game, player, outcome, turns, moveAt }: { game: PlayerView; player: PlayerId; outcome: Outcome; turns: number; moveAt?: number }) {
  const mine = player === game.me?.id;
  const wrong = outcome !== 'closed';
  const move = wrong && moveAt !== undefined ? (mine ? { keyframes: SLUMP, duration: 1.4 } : { keyframes: WINCE, duration: 0.55 }) : null;
  return (
    <div className="flex max-w-[22rem] -rotate-1 items-center gap-3 bg-panel px-4 py-2 shadow-[0_6px_16px_rgb(0_0_0/0.45)]">
      <motion.div className="shrink-0 origin-bottom" animate={move?.keyframes} transition={move ? { delay: moveAt, duration: move.duration, ease: 'easeOut' } : undefined}>
        <Alibi size={56} mood={wrong ? (mine ? 'slump' : 'nervous') : 'triumph'} title={null} />
      </motion.div>
      <div className="min-w-0 text-left">
        <p className={`font-display text-3xl leading-none tracking-wide uppercase ${wrong ? 'text-accent-text' : 'text-ok'}`}>{wrong ? 'Wrong!' : 'Right!'}</p>
        <p className="mt-1 font-mono text-sm leading-snug text-ink">{verdictLine(game, player, outcome, turns)}</p>
      </div>
    </div>
  );
}

/**
 * The table's shake for the whole moment, as keyframes: a small thump as each card lands, then a
 * big quake when the stamp comes down (a rattle for a wrong verdict, a heavy drop for a right one).
 */
function quake(b: ReturnType<typeof accusationBeats>, cards: number, wrong: boolean) {
  const at: number[] = [0];
  const x: number[] = [0];
  const y: number[] = [0];
  const add = (t: number, dx: number, dy: number) => {
    at.push(Math.min(t / b.total, 1));
    x.push(dx);
    y.push(dy);
  };
  for (let i = 0; i < cards; i++) {
    const hit = b.roll + i * b.gap + CARD_FALL;
    add(hit, 0, 0);
    add(hit + 0.03, i % 2 ? 3 : -3, 6);
    add(hit + 0.08, 0, 0);
  }
  const hit = b.stamp + STAMP_FALL;
  const big = wrong ? [[-22, 10], [18, -6], [-14, 6], [10, -3], [-5, 2]] : [[0, 18], [0, -6], [0, 4], [0, -2], [0, 1]];
  add(hit, 0, 0);
  big.forEach(([dx, dy], k) => add(hit + 0.04 + k * 0.06, dx!, dy!));
  add(Math.min(hit + 0.4, b.total), 0, 0);
  if (at[at.length - 1]! < 1) add(b.total, 0, 0);
  return { x, y, times: at };
}

/**
 * An accusation: a drumroll, the accused cards slam down one by one, the verdict stamp SLAMS over
 * a darkened table, and Alibi says what it costs. A wrong one's cards then turn their backs.
 */
export function AccusationMoment({
  game,
  player,
  cards,
  outcome,
  turns,
  quick,
}: {
  game: PlayerView;
  player: PlayerId;
  cards: CardId[];
  outcome: Outcome;
  turns: number;
  quick: boolean;
}) {
  const beats = accusationBeats(quick, cards.length);
  const { roll, gap, stamp } = beats;
  const verdict = STAMP[outcome];
  const wrong = outcome !== 'closed';
  const shake = quake(beats, cards.length, wrong);
  // The moment the stamp hits the table.
  const hit = stamp + STAMP_FALL;
  const stampRef = useRef<HTMLDivElement>(null);
  const mine = player === game.me?.id;
  // Read once, as it starts. On a wrapper of its own: the overlay inside it has its own shake.
  const [shift] = useState(boardShift);
  // A right accusation: a puff of confetti flies off the stamp as it lands.
  useEffect(() => {
    if (wrong) return;
    const id = window.setTimeout(() => puffFrom(stampRef.current, { count: 20, velocity: 24 }), hit * 1000);
    return () => window.clearTimeout(id);
  }, [wrong, hit]);
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
        <Scrim />
      </motion.div>
      <div style={shift}>
        {/* The whole overlay quakes with each hit. Only this overlay moves, never the page. */}
        <motion.div
          className="flex flex-col items-center gap-10 sm:gap-14 short:gap-4"
          animate={{ x: shake.x, y: shake.y }}
          transition={{ duration: beats.total, times: shake.times, ease: 'easeOut' }}
        >
          {/* Drumroll: who's accusing, trembling in anticipation. */}
          <motion.div
            className="bg-manila px-4 py-1 font-display text-2xl tracking-[0.2em] text-ink uppercase shadow-[0_6px_16px_rgb(0_0_0/0.4)]"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1.1, 1], x: [0, -4, 4, -4, 4, 0] }}
            transition={{ duration: roll + cards.length * gap + 0.25, ease: 'linear' }}
          >
            {/* Alibi gasps as the accusation goes down, before anyone knows how it ends: wide eyes, hat jumping up. */}
            <motion.span
              aria-hidden
              className="-my-4 mr-1 inline-block origin-bottom align-middle"
              initial={{ y: 0, scale: 1 }}
              animate={{ y: [0, -10, 0, -3, 0], scale: [1, 1.15, 0.94, 1.03, 1] }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            >
              <Alibi size={44} mood="gasp" title={null} />
            </motion.span>
            <Ink name="gavel" size={22} weight="bold" className="mr-2" />
            {mine ? 'Your accusation' : `${nameOf(game, player)} accuses`}
          </motion.div>
          <div className={ROW}>
            {cards.map((id, i) => (
              <motion.div
                key={id}
                initial={{ opacity: 0, scale: 3, y: -160, rotate: i % 2 ? 24 : -24 }}
                animate={{ opacity: 1, scale: 1, y: 0, rotate: (i - (cards.length - 1) / 2) * 2 }}
                transition={{ delay: roll + i * gap, duration: CARD_FALL, ease: [0.5, 0, 0.75, 0] }}
              >
                {/* A wrong one: each card turns its back once the stamp is down. */}
                <motion.div
                  className="relative [transform-style:preserve-3d]"
                  style={{ transformPerspective: 600 }}
                  animate={wrong ? { rotateY: 180, y: 6 } : undefined}
                  transition={{ delay: beats.turn + i * TURN_GAP, duration: TURN_TIME, ease: [0.3, 0.7, 0.2, 1] }}
                >
                  <div className="[backface-visibility:hidden]">
                    <MiniCard caseId={game.caseId} extras={game.extras} id={id} />
                  </div>
                  <div aria-hidden className="card-back absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" />
                </motion.div>
              </motion.div>
            ))}
            {/* The verdict, stamped across the cards: a shockwave and a spray of ink as it hits. */}
            <div className="absolute inset-0 z-10 flex items-center justify-center">
              <Burst delay={hit - 0.02} color={verdict.ink} reach={3.4} />
              <Sparkles delay={hit - 0.02} color={verdict.ink} reach={180} />
              <motion.div
                ref={stampRef}
                className={`stamp whitespace-nowrap ${verdict.tone}`}
                initial={{ opacity: 0, scale: 4, rotate: 8 }}
                // Down hard, squashes flat on the table, then a little rebound.
                animate={{ opacity: 1, scale: [4, 1, 1.15, 0.96, 1], rotate: -12 }}
                transition={{
                  delay: stamp,
                  scale: { delay: stamp, duration: STAMP_FALL + 0.24, times: [0, 0.4, 0.6, 0.8, 1], ease: ['easeIn', 'easeOut', 'easeInOut', 'easeOut'] },
                  rotate: { delay: stamp, duration: STAMP_FALL, ease: 'easeIn' },
                  opacity: { delay: stamp, duration: 0.05 },
                }}
              >
                {verdict.text}
              </motion.div>
            </div>
          </div>
          {/* What it costs, popped up just after the stamp. */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 16, delay: hit + 0.12 }}
          >
            <VerdictSlip game={game} player={player} outcome={outcome} turns={turns} moveAt={hit + (quick ? 0.12 : 0.3)} />
          </motion.div>
        </motion.div>
      </div>
    </>
  );
}

/** The same beat held still (Fewer animations): dark table, the cards, the stamp and Alibi's line. No shake. */
export function AccusationStill({ game, player, cards, outcome, turns }: { game: PlayerView; player: PlayerId; cards: CardId[]; outcome: Outcome; turns: number }) {
  const verdict = STAMP[outcome];
  const [shift] = useState(boardShift);
  return (
    <>
      <Scrim />
      <div className="flex flex-col items-center gap-10 sm:gap-14 short:gap-4" style={shift}>
        <div className={ROW}>
          {cards.map((id) => (
            <MiniCard key={id} caseId={game.caseId} extras={game.extras} id={id} />
          ))}
          <div className="absolute inset-0 z-10 flex items-center justify-center">
            <div className={`stamp -rotate-12 whitespace-nowrap ${verdict.tone}`}>{verdict.text}</div>
          </div>
        </div>
        <VerdictSlip game={game} player={player} outcome={outcome} turns={turns} />
      </div>
    </>
  );
}
