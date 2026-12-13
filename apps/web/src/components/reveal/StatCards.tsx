'use client';

import { POINTS, type PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { playIfOn } from '@/lib/sound';
import { Ink, type InkName } from '../icons/Ink';
import { CountUp } from '../score/CountUp';

interface Stat {
  label: string;
  icon: InkName;
  value: number;
  tone: Tone;
  /** Not known yet (this game's points while the Leaker vote is open): shown in words instead of a number. */
  pending?: string;
}

type Tone = 'warn' | 'accent' | 'sky' | 'ok';

/** Each card's border, header band and number colour. */
const TONES: Record<Tone, { border: string; band: string; text: string }> = {
  warn: { border: 'border-warn', band: 'bg-warn', text: 'text-warn' },
  accent: { border: 'border-accent', band: 'bg-accent-text', text: 'text-accent-text' },
  sky: { border: 'border-pen', band: 'bg-pen', text: 'text-pen' },
  ok: { border: 'border-ok', band: 'bg-ok', text: 'text-ok' },
};

/** The numbers worth shouting about from the game just played: yours, or the table's for spectators. */
export function statsOf(game: PlayerView): Stat[] {
  const me = game.me?.id ?? null;
  const events = game.log.map((l) => l.event);
  const turns = game.log.reduce((t, l) => Math.max(t, l.turn), 0);
  const theories = events.filter((e) => e.type === 'theory' && (!me || e.player === me)).length;
  const shown = events.filter((e) => e.type === 'disproved' && (!me || e.to === me)).length;
  const turnStat: Stat = { label: 'Turns', icon: 'alarm', value: turns, tone: 'ok' };
  if (!me) {
    const accusations = events.filter((e) => e.type === 'accused').length;
    return [
      turnStat,
      { label: 'Theories', icon: 'search', value: theories, tone: 'accent' },
      { label: 'Cards shown', icon: 'card', value: shown, tone: 'sky' },
      { label: 'Accusations', icon: 'scales', value: accusations, tone: 'warn' },
    ];
  }
  const points = game.scores?.[me] ?? (game.result?.winner === me ? POINTS.solved : 0);
  // In Leaker mode the points are only settled by the vote: a 0 there read as "you scored nothing".
  const pending = !game.scores && game.vote?.open ? 'after vote' : undefined;
  return [
    { label: 'Points', icon: 'star', value: points, tone: 'warn', pending },
    { label: 'Theories', icon: 'search', value: theories, tone: 'accent' },
    { label: 'Cards seen', icon: 'card', value: shown, tone: 'sky' },
    turnStat,
  ];
}

/** Seconds before the first card pops, and between one card and the next. */
const FIRST = 0.25;
const GAP = 0.3;

/**
 * Duolingo-style stat cards that pop in one after another with a bounce, each number counting up
 * from zero and (with sound on) a ding as it lands. Mount it when the report appears. Already seen
 * (or with fewer animations) it shows the final numbers straight away.
 */
export function StatCards({ game, replay, soundOn }: { game: PlayerView; replay: boolean; soundOn: boolean }) {
  const stats = statsOf(game);
  useEffect(() => {
    if (replay || !soundOn) return;
    const timers = stats.map((_, i) => window.setTimeout(() => playIfOn('shown'), (FIRST + i * GAP + 0.12) * 1000));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // Once, as the cards come in.
  }, []);
  return (
    <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="reveal-stats">
      {stats.map((s, i) => (
        <motion.li
          key={s.label}
          className={`overflow-hidden rounded-sm border-t-4 bg-panel text-center shadow-[0_3px_8px_rgb(28_26_23/0.25)] odd:-rotate-1 even:rotate-1 ${TONES[s.tone].border}`}
          initial={replay ? false : { opacity: 0, scale: 0.3, y: 40, rotate: i % 2 ? 10 : -10 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 13, delay: FIRST + i * GAP, opacity: { duration: 0.12, delay: FIRST + i * GAP } }}
        >
          {/* The rolling digits read out one by one ("2 4"): say the stat once, as words. */}
          <span className="sr-only">
            {s.label}: {s.pending ?? s.value}
          </span>
          <p aria-hidden className={`${TONES[s.tone].band} py-1 font-mono text-[10px] tracking-[0.18em] text-panel uppercase`}>{s.label}</p>
          <p aria-hidden className={`flex items-center justify-center gap-1.5 py-2.5 font-display text-3xl ${TONES[s.tone].text}`}>
            <motion.span
              aria-hidden
              className="inline-flex"
              initial={replay ? false : { scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 10, delay: FIRST + i * GAP + 0.15 }}
            >
              <Ink name={s.icon} size={26} weight="bold" />
            </motion.span>
            {s.pending ? (
              <span className="font-mono text-sm tracking-wide uppercase">{s.pending}</span>
            ) : (
              <CountUp value={s.value} from={replay ? s.value : 0} delay={FIRST + i * GAP + 0.1} duration={0.7} />
            )}
          </p>
        </motion.li>
      ))}
    </ul>
  );
}
