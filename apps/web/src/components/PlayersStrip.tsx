import type { PlayerView } from '@wasnt-me/engine';
import type { RoomView } from '@wasnt-me/server/protocol';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { useRef } from 'react';
import { Baton } from './turn/Baton';
import { CountdownRing } from './turn/CountdownRing';
import { MyTurnPulse } from './turn/MyTurnPulse';
import { Pop, useSettled } from './turn/Pop';
import { SkipTag } from './turn/SkipTag';
import { ThinkingDots, useQuietFor } from './turn/ThinkingDots';
import { WaitingGlow } from './turn/WaitingGlow';
import { WaveOut } from './turn/WaveOut';
import { useBatonHolder } from './turn/useBatonHolder';
import { useKeepInView } from './turn/useKeepInView';
import { useSkips } from './turn/useSkips';
import { useFewerAnimations } from '@/lib/motionPref';
import { AvatarBadge } from './ui';

export function PlayersStrip({
  game,
  room,
  clockOffset = 0,
}: {
  game: PlayerView;
  room: RoomView;
  /** Server minus local clock (from useRoom), so the turn ring lines up with the top bar's timer. */
  clockOffset?: number;
}) {
  const meId = game.me?.id;
  const fewer = useFewerAnimations();
  const connected = new Map(room.members.map((m) => [m.id, m.connected]));
  const over = game.phase === 'GAME_OVER';
  const list = useRef<HTMLUListElement>(null);
  // The turn clock pauses (deadline null) while someone else is picking a card to show.
  const turnClock = !over && game.settings.turnSeconds > 0 && game.turn.deadline !== null ? game.turn.deadline : null;
  // Only celebrate turns that start while you're watching, not the one you reload into.
  // The opening turn counts too while the table is brand new (nothing logged past the deal).
  const firstTurn = useRef(game.turn.number === 1 && game.log.length <= 2 ? 0 : game.turn.number);
  const freshTurn = game.turn.number !== firstTurn.current;
  const skips = useSkips(game.log);
  const settled = useSettled();
  // Someone else's turn and nothing has happened for a few seconds: they're thinking.
  const newestSeq = game.log.length ? game.log[game.log.length - 1]!.seq : 0;
  const deciding = game.phase === 'TURN' || game.phase === 'POST_THEORY';
  const quiet = useQuietFor(`${game.turn.playerId}:${game.phase}:${newestSeq}`, 4000);
  const thinking = deciding && quiet && game.turn.playerId !== meId;
  // Wave goodbye only to people who leave while you're watching.
  const leftAtMount = useRef(new Set(game.players.filter((p) => p.left).map((p) => p.id)));
  // Usually the active chip; for a moment after skips, each skipped chip on the way there.
  const baton = useBatonHolder(over ? null : game.turn.playerId, game.log);
  // On a phone only a few chips fit; follow the turn so whoever holds it is on screen.
  useKeepInView(list, '[data-turn-active]', over ? null : game.turn.playerId);
  return (
    <div className="border-b border-line bg-panel/60">
      {/* layoutScroll: scrolling the strip sideways isn't mistaken for chips moving. */}
      {/* Namespaced so the baton's layoutId can't pair up with anything outside the strip. */}
      <LayoutGroup id="players-strip">
        <motion.ul ref={list} layoutScroll className="relative flex gap-2 overflow-x-auto px-3 py-2" aria-label="Players">
          {game.players.map((p) => {
            const active = p.id === game.turn.playerId && !over;
            const disproving = game.pending?.disprover === p.id;
            const online = connected.get(p.id) ?? false;
            const skip = skips.findLast((s) => s.player === p.id);
            return (
              <motion.li
                key={`${p.id}:${p.wrongAccusations}`}
                // The player whose turn it is stands a little taller.
                initial={false}
                // Slide neighbours along when a chip grows or shrinks (e.g. "showing…" appears).
                // "position" so the text inside isn't stretched while it moves.
                layout="position"
                // Someone who left drains to grey rather than just blinking out.
                animate={{ scale: active ? 1.06 : 1, opacity: p.left ? 0.5 : 1, filter: p.left ? 'grayscale(1)' : 'grayscale(0)' }}
                transition={{
                  type: 'spring',
                  stiffness: 500,
                  damping: 26,
                  opacity: { duration: 0.8, ease: 'easeOut' },
                  filter: { duration: 0.8, ease: 'easeOut' },
                }}
                data-testid={`player-${p.name}`}
                data-turn-active={active || undefined}
                className={`relative flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-2 py-1 ${p.wrongAccusations ? 'animate-shake' : ''} ${
                  active ? 'border-accent bg-accent/10' : disproving ? 'border-warn bg-warn/10' : 'border-line bg-panel-2'
                }`}
              >
                {baton.holder === p.id && <Baton hop={baton.hopping} />}
                {active && p.id === meId && freshTurn && <MyTurnPulse key={game.turn.number} />}
                {p.left && !leftAtMount.current.has(p.id) && <WaveOut />}
                <AnimatePresence>{disproving && <WaitingGlow key="waiting" />}</AnimatePresence>
                <AnimatePresence>{skip ? <SkipTag key={skip.key} /> : active && thinking && <ThinkingDots key="thinking" />}</AnimatePresence>
                {/* The badge dims when someone drops off; ease it rather than snapping. */}
                <span className="relative inline-flex shrink-0 *:transition-[opacity,filter] *:duration-500">
                  {active && <TurnRing fewer={fewer} />}
                  {/* When the turn lands on someone, their avatar leaps up, squashes on landing and bounces. */}
                  <motion.span
                    key={active && freshTurn ? `turn${game.turn.number}` : 'still'}
                    className="inline-flex origin-bottom *:transition-[opacity,filter] *:duration-500"
                    initial={active && freshTurn ? { y: 0, scaleX: 1, scaleY: 1, rotate: 0 } : false}
                    animate={active && freshTurn ? TURN_JUMP : { y: 0, scaleX: 1, scaleY: 1, rotate: 0 }}
                    transition={{ duration: 0.75, times: [0, 0.3, 0.52, 0.72, 0.88, 1], ease: 'easeOut' }}
                  >
                    <AvatarBadge avatar={p.avatar} size="sm" dim={p.left || !online} />
                  </motion.span>
                  {active && turnClock !== null && <CountdownRing deadline={turnClock} totalSeconds={game.settings.turnSeconds} clockOffset={clockOffset} />}
                </span>
                <div className="flex flex-col leading-tight">
                  <span className="max-w-24 truncate text-xs font-semibold">
                    {active && <span aria-label="Current turn">▶ </span>}
                    {p.name}
                    {p.id === meId && <span className="text-muted"> (you)</span>}
                    {p.bot && (
                      <span className="text-muted" title={`${p.bot} bot`}>
                        {' '}
                        🤖
                      </span>
                    )}
                  </span>
                  <span className="flex gap-1.5 font-mono text-[10px] text-muted">
                    <span title="Cards in hand">🃏{p.handCount}</span>
                    {/* Others always see "showing…" so an honest pass still looks like a lie to them. */}
                    {disproving && (
                      <span className="text-warn">
                        {p.id === meId && (game.pending?.validCards?.length === 0 || game.pending?.lied) ? 'passing…' : 'showing…'}
                      </span>
                    )}
                    {p.pipTurns > 0 && (
                      <Pop key={`pip${p.pipTurns}`} settled={settled} className="text-bad">
                        📎PIP {p.pipTurns}
                      </Pop>
                    )}
                    {p.lockedOut && (
                      <Pop settled={settled} className="text-bad">
                        🔒out
                      </Pop>
                    )}
                    {p.wrongAccusations > 0 && !p.lockedOut && (
                      <Pop settled={settled} title="Wrong accusations">
                        ❌{p.wrongAccusations}
                      </Pop>
                    )}
                    {p.logsUsed > 0 && (
                      <Pop key={`logs${p.logsUsed}`} settled={settled} title="Times they ran the logs">
                        🖥️{p.logsUsed}
                      </Pop>
                    )}
                    {p.left ? (
                      <Pop settled={settled}>🚪left</Pop>
                    ) : (
                      !online &&
                      !p.bot && (
                        <Pop key="away" settled={settled}>
                          📵away
                        </Pop>
                      )
                    )}
                  </span>
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      </LayoutGroup>
    </div>
  );
}

/** The leap an avatar makes when the turn passes to it: up, squash, a smaller bounce, settle. */
const TURN_JUMP = {
  y: [0, -12, 0, -5, 0, 0],
  scaleX: [1, 0.85, 1.25, 0.95, 1.05, 1],
  scaleY: [1, 1.2, 0.72, 1.08, 0.96, 1],
  rotate: [0, -10, 0, 6, 0, 0],
};

/**
 * A fat ring that keeps pulsing out of whoever's turn it is, so the eye always finds them.
 * Only its shadow animates; with fewer animations it's a steady ring.
 */
function TurnRing({ fewer }: { fewer: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-full"
      initial={{ boxShadow: '0 0 0 0px rgb(255 90 54 / 0.8)' }}
      animate={
        fewer
          ? { boxShadow: '0 0 0 3px rgb(255 90 54 / 0.6)' }
          : { boxShadow: ['0 0 0 0px rgb(255 90 54 / 0.85)', '0 0 0 9px rgb(255 90 54 / 0)', '0 0 0 9px rgb(255 90 54 / 0)'] }
      }
      transition={fewer ? { duration: 0 } : { duration: 1.3, times: [0, 0.7, 1], repeat: Infinity, ease: 'easeOut' }}
    />
  );
}
