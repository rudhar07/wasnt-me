'use client';

import type { RoomView } from '@wasnt-me/server/protocol';
import { LayoutGroup, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { CountUp } from './score/CountUp';
import { Crown, leaderOf } from './score/Crown';
import { PointChips } from './score/PointChips';
import { Pop } from './score/Pop';
import { RankMove } from './score/RankMove';
import { Sprinkle } from './score/Sprinkle';
import { Streak, StreakEnded } from './score/Streak';
import { useTally, type Gains, type JustPlayed } from './score/useTally';
import { useAfter } from './score/useAfter';
import { AvatarBadge } from './ui';
import { Ink } from './icons/Ink';

/** Seconds between one row arriving and the next. */
const ROW_GAP = 0.09;

export function Scoreboard({
  room,
  start = true,
  gains,
  played,
}: {
  room: RoomView;
  /** Hold the totals where this tab last saw them until this turns true (e.g. after the reveal's opening). */
  start?: boolean;
  /** Points each player won in the game just finished, by reason. */
  gains?: Gains;
  /** The game just finished (already in the room's totals), so a first look can start from before it. */
  played?: JustPlayed;
}) {
  const meId = room.you?.id ?? null;
  // Totals roll on from what this tab showed last time instead of from zero.
  // The rows whoosh in first; once they've landed the totals start to move.
  const reduce = useFewerAnimations();
  const tallyGo = useAfter(start, reduce ? 0 : ROW_GAP * 1000 * room.scoreboard.length + 350);
  const { rows, view, fresh, burst } = useTally(room, { start: tallyGo, gains, played });
  const leader = leaderOf(rows.map((e) => ({ ...view(e), id: e.id })));
  // Whoever wore the crown before: if it changes hands, it flies over rather than popping on fresh.
  const wasLeader = useRef(leader);
  const crownMoved = !!wasLeader.current && wasLeader.current !== leader;
  useEffect(() => {
    if (leader) wasLeader.current = leader;
  }, [leader]);
  return (
    <section className="paper relative -rotate-[0.3deg] p-4 font-mono" data-testid="scoreboard">
      {/* You won this case (or just went top): a burst of confetti as your row arrives, every time. */}
      {burst && meId && (burst.tookLead === meId || burst.won.includes(meId)) && <Sprinkle key={burst.key} />}
      <h2 className="mb-3 border-b-2 border-accent/50 pb-1 font-display text-lg tracking-wide uppercase">
        Room scoreboard · {room.gamesPlayed} case{room.gamesPlayed === 1 ? '' : 's'}
      </h2>
      <LayoutGroup id="scoreboard">
        <ol className="flex flex-col">
          {rows.map((e, i) => {
            const row = view(e);
            const chips = burst?.chips[e.id];
            const streak = burst?.streaks[e.id];
            return (
              <motion.li
                key={e.id}
                // Rows that climbed pass over the ones they overtake rather than under them.
                // One typed line of a ruled sheet; your own line is run over with a highlighter.
                className={`relative flex min-h-11 items-center gap-3 border-b border-pen/25 px-2 ${(burst?.moved[e.id] ?? 0) > 0 ? 'z-10' : ''} ${
                  e.id === meId ? 'bg-sticky/15' : 'bg-panel'
                }`}
                aria-current={e.id === meId ? 'true' : undefined}
                // Each row whooshes in from the side, one after another, and lands with a bounce.
                initial={{ opacity: 0, x: -80, scale: 0.85 }}
                animate={start ? { opacity: 1, x: 0, scale: 1 } : undefined}
                // When the ranks change, rows slide past each other into their new places.
                layout="position"
                transition={{
                  type: 'spring',
                  stiffness: 380,
                  damping: 15,
                  delay: i * ROW_GAP,
                  opacity: { duration: 0.15, delay: i * ROW_GAP },
                  layout: { type: 'spring', stiffness: 380, damping: 22 },
                }}
              >
                <span className="w-5 font-mono text-xs text-muted">{i + 1}.</span>
                {e.id === meId && <RankMove key={`move-${burst?.key}`} by={burst?.moved[e.id] ?? 0} />}
                <span className="relative shrink-0">
                  <AvatarBadge avatar={e.avatar} size="sm" />
                  {e.id === leader && <Crown moved={crownMoved} />}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {e.name}
                  {e.bot && <span className="ml-1 text-xs text-muted" title="Bot">
                      <Ink name="robot" size={13} />
                    </span>}
                </span>
                {/* A fresh key when it grows, so it bounces in again. */}
                <Streak key={streak === 'grew' ? `streak-${burst?.key}` : 'steady'} count={row.streak} grew={streak === 'grew'} />
                {streak === 'ended' && <StreakEnded key={`ended-${burst?.key}`} />}
                {/* Points lead, big; wins sit quietly under them. */}
                <span className="relative flex shrink-0 flex-col items-end py-1.5 font-mono leading-tight">
                  <span className="relative text-base font-bold">
                    <PointChips key={burst?.key} chips={chips} />
                    {/* The chip rises first, then the total catches up. */}
                    {/* …and gives a big bounce, in the scoring green, when it lands. */}
                    <Pop beat={burst?.key} on={!!chips} delay={0.75}>
                      <CountUp value={row.points} from={fresh ? 0 : row.points} delay={chips ? 0.25 : 0} duration={0.6} />
                    </Pop>{' '}
                    <span className="text-xs font-normal text-muted">pts</span>
                  </span>
                  <span className="text-[10px] text-muted">
                    {row.wins} win{row.wins === 1 ? '' : 's'}
                  </span>
                </span>
              </motion.li>
            );
          })}
        </ol>
      </LayoutGroup>
    </section>
  );
}
