'use client';

import type { RoomView } from '@wasnt-me/server/protocol';
import { LayoutGroup, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { CountUp } from './score/CountUp';
import { Crown, leaderOf } from './score/Crown';
import { loadCases, noteCase, type CaseRecord } from './score/memory';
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
  pending = false,
}: {
  room: RoomView;
  /** Hold the totals where this tab last saw them until this turns true (e.g. after the reveal's opening). */
  start?: boolean;
  /** Points each player won in the game just finished, by reason. */
  gains?: Gains;
  /** The game just finished (already in the room's totals), so a first look can start from before it. */
  played?: JustPlayed;
  /**
   * This game's points aren't in yet (the Leaker vote is still open): each row says "pending" where
   * its points go, while the rest (wins, streaks, places) tallies as usual. The points roll in on
   * their own once it turns false.
   */
  pending?: boolean;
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
  // Who cracked each case this tab saw end, so a run of rematches reads as a story, not just totals.
  const cases = useCaseHistory(room, played);
  return (
    <section className="paper relative -rotate-[0.3deg] p-4 font-ui" data-testid="scoreboard">
      {/* You won this case (or just went top): a burst of confetti as your row arrives, every time. */}
      {burst && meId && (burst.tookLead === meId || burst.won.includes(meId)) && <Sprinkle key={burst.key} />}
      <h2 className="mb-3 border-b-2 border-accent/50 pb-1 font-display text-lg tracking-wide uppercase">
        Room scoreboard · {room.gamesPlayed} case{room.gamesPlayed === 1 ? '' : 's'}
      </h2>
      {pending && (
        <p className="-mt-1 mb-3 font-mono text-xs text-muted" data-testid="points-pending">
          This case’s points land when the Leaker vote closes.
        </p>
      )}
      {cases.length >= 2 && <CaseHistory cases={cases} meId={meId} />}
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
                  {pending ? (
                    <span className="my-0.5 rounded-sm border border-dashed border-line px-1.5 py-px text-[11px] tracking-widest text-muted uppercase">
                      <span className="sr-only">points </span>pending
                    </span>
                  ) : (
                    <span className="relative text-base font-bold">
                      <PointChips key={burst?.key} chips={chips} />
                      {/* The chip rises first, then the total catches up. */}
                      {/* …and gives a big bounce, in the scoring green, when it lands. */}
                      <Pop beat={burst?.key} on={!!chips} delay={0.75}>
                        <CountUp value={row.points} from={fresh ? 0 : row.points} delay={chips ? 0.25 : 0} duration={0.6} />
                      </Pop>{' '}
                      <span className="text-xs font-normal text-muted">pts</span>
                    </span>
                  )}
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

/** The cases this tab has seen end in the room, noting the one just played (from the reveal). */
function useCaseHistory(room: RoomView, played: JustPlayed | undefined): CaseRecord[] {
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const winner = played?.winner ?? null;
  const name = winner ? (room.scoreboard.find((e) => e.id === winner)?.name ?? null) : null;
  const games = room.gamesPlayed;
  useEffect(() => {
    // A room's count only goes up; anything above it is from an older room with the same code.
    const list = played && games > 0 ? noteCase(room.code, { n: games, winner, name }) : loadCases(room.code);
    setCases(list.filter((r) => r.n <= games));
    // `played` is a fresh object each reveal render; what matters is the game and its winner.
  }, [room.code, games, !!played, winner, name]);
  return cases;
}

/** One stamped tab per case: its number and who cracked it (you, in red; an unsolved one, greyed). */
function CaseHistory({ cases, meId }: { cases: CaseRecord[]; meId: string | null }) {
  const shown = cases.slice(-8);
  return (
    <div className="-mt-1 mb-3 flex flex-wrap items-center gap-1.5" data-testid="case-history">
      <span className="font-mono text-[10px] tracking-widest text-muted uppercase">Cases</span>
      <ol className="contents" aria-label="Who cracked each case">
        {cases.length > shown.length && <li className="font-mono text-[11px] text-muted">…</li>}
        {shown.map((r) => {
          const mine = !!meId && r.winner === meId;
          return (
            <li
              key={r.n}
              className={`inline-flex max-w-[9rem] items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[11px] leading-tight ${
                mine ? 'border-accent-text text-accent-text' : r.winner ? 'border-line text-ink' : 'border-dashed border-line text-muted'
              }`}
            >
              <span className="shrink-0 opacity-70">#{r.n}</span>
              <span className="min-w-0 truncate">{mine ? 'You' : r.winner ? (r.name ?? 'Someone') : 'Unsolved'}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
