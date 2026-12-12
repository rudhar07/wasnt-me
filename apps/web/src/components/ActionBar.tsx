'use client';

import type { AvailableActions, PlayerView, Selection } from '@wasnt-me/engine';
import type { ClientMessage } from '@wasnt-me/server/protocol';
import { motion } from 'motion/react';
import { useRef } from 'react';
import { nameOf } from '@/lib/events';
import { useFewerAnimations } from '@/lib/motionPref';
import { earlierTheory, outcomeText } from '@/lib/theories';
import { Alibi } from './Mascot';
import { TurnJump } from './turn/TurnJump';
import { AvatarBadge, useCountdown } from './ui';
import { AlarmClock } from './urgency/AlarmClock';
import { CaseFiledStamp } from './urgency/CaseFiledStamp';
import { DoneSparkle } from './urgency/DoneSparkle';
import { IdleHint } from './urgency/IdleHint';
import { ReadyNudge } from './urgency/ReadyNudge';
import { RollingNumber } from './urgency/RollingNumber';
import { TurnClockAlarm } from './urgency/TurnClockAlarm';
import { UrgentGlow } from './urgency/UrgentGlow';
import { WaitingDots, withoutEllipsis } from './urgency/WaitingDots';

type Props = {
  game: PlayerView;
  actions: AvailableActions;
  selection: Selection;
  send: (m: ClientMessage) => boolean | void;
  onAccuse: () => void;
  onRunLogs: () => void;
  onShowDisprove: () => void;
  clockOffset: number;
};

export function ActionBar(props: Props) {
  const { game } = props;
  // My theory is in once my own turn moves past the TURN phase (to a disprove, or straight on).
  const filed = !!game.me && game.turn.playerId === game.me.id && (game.phase === 'AWAITING_DISPROVE' || game.phase === 'POST_THEORY');
  // A key for "my turn just started", so the bar can jump for it.
  const myTurn = !!game.me && game.turn.playerId === game.me.id && game.phase === 'TURN' ? String(game.turn.number) : null;
  return (
    <>
      <TurnJump turn={myTurn}>
        <ActionBarBody {...props} />
      </TurnJump>
      {/* Positioned against the bar's (fixed or sticky) container, over whatever the bar shows. */}
      <CaseFiledStamp filed={filed} />
    </>
  );
}

function ActionBarBody({ game, actions, selection, send, onAccuse, onRunLogs, onShowDisprove, clockOffset }: Props) {
  const me = game.me;
  const meP = me ? game.players.find((p) => p.id === me.id) : undefined;
  // One Make theory / End turn per step: a quick second tap would reach the server after the
  // turn moved on and come back as a red "It's not your turn".
  const sentFor = useRef<string | null>(null);
  const once = (m: ClientMessage) => {
    const step = `${game.turn.number}:${game.phase}:${m.type}`;
    if (sentFor.current === step) return;
    // Dropped (socket down): leave it open for another try.
    if (send(m) !== false) sentFor.current = step;
  };
  const complete = game.categories.every((cat) => selection[cat]);
  const picked = game.categories.filter((cat) => selection[cat]).length;
  const picks = game.categories.map((cat) => selection[cat] ?? '').join('|');
  // Asked this exact theory before? It would get the same answers again.
  const repeat = actions.makeTheory && complete ? earlierTheory(game, selection) : null;
  const secs = useCountdown(actions.disprove ? (game.pending?.deadline ?? null) : null, clockOffset);
  const fewer = useFewerAnimations();
  const urgent = secs !== null && secs <= 10;
  // My own turn clock, for the bar's last-ten-seconds alarm.
  const myTurnClock = !!me && game.turn.playerId === me.id && (game.phase === 'TURN' || game.phase === 'POST_THEORY');
  const turnSecs = useCountdown(myTurnClock ? game.turn.deadline : null, clockOffset);

  if (game.phase === 'GAME_OVER') {
    return (
      <Swap id="over">
        <Note>🏁 Case closed. Check the incident report.</Note>
      </Swap>
    );
  }
  if (!me) {
    return (
      <Swap id="spectate">
        <Note>👀 Spectating · {nameOf(game, game.turn.playerId)}’s turn. You get a seat at the next rematch if one is free.</Note>
      </Swap>
    );
  }
  if (meP?.left) {
    return (
      <Swap id="left">
        <Note>🚪 You left this game. Your cards are face-up.</Note>
      </Swap>
    );
  }

  if (actions.disprove) {
    return (
      <Swap id="disprove">
        {/* The last ten seconds: a red glow throbs behind the button. */}
        <div className="relative flex">
          <UrgentGlow secs={secs} />
          {/* Where focus lands when the auto-opened Disprove dialog is closed (it had no opener). */}
          <button
            data-focus-fallback
            // A fixed name: the ticking seconds would otherwise be read out every second.
            aria-label={`Show ${nameOf(game, game.pending!.theorist)} a card`}
            className={`btn-primary relative w-full ${urgent ? 'outline-2 outline-offset-1 outline-bad' : 'animate-pulse-ring'} ${SQUASH}`}
            onClick={onShowDisprove}
          >
            🃏 Show {nameOf(game, game.pending!.theorist)} a card{' '}
            {secs !== null && (
              // The last ten seconds roll over like the top bar's clock, with a rattling alarm.
              <span className="tabular-nums">
                · {urgent && <AlarmClock secs={secs} />} <RollingNumber value={secs} roll={urgent} />s
              </span>
            )}
          </button>
        </div>
      </Swap>
    );
  }

  if (actions.makeTheory || actions.endTurn || actions.accuse) {
    return (
      <Swap id={actions.makeTheory ? 'theory' : 'after-theory'}>
        <div className="relative flex flex-col gap-2 short:flex-row short:items-center short:gap-3" data-testid="action-bar">
          <TurnClockAlarm secs={turnSecs} />
          {/* The alarm's "⏰ 7s" tag sits on the bar's top edge. With no hint line up there, hold a
              little room for it, or it lands on top of Accuse. */}
          {turnSecs !== null && turnSecs > 0 && turnSecs <= 10 && !(actions.makeTheory && !complete) && <div aria-hidden className="h-3" />}
          {/* Stuck? After a quiet spell on my turn, a one-off reminder of what to do. Any pick restarts the wait. */}
          {actions.makeTheory && <IdleHint key={`${game.turn.number}:${picks}`} text="Pick one card per row, then Make theory" />}
          {actions.makeTheory && !complete && (
            <p className="text-center font-mono text-xs text-muted short:max-w-44 short:shrink-0 short:text-left">
              Pick one card per row on the board (
              {/* The count bumps up each time another row is filled. */}
              <motion.span
                key={picked}
                className="inline-block"
                initial={picked ? { scale: 2.4, y: -6, rotate: -15, color: '#E07A64' } : false}
                animate={{ scale: 1, y: 0, rotate: 0, color: '#A89A7C' }}
                transition={{ type: 'spring', stiffness: 600, damping: 11, color: { duration: 0.8 } }}
              >
                {picked}
              </motion.span>
              /{game.categories.length})
            </p>
          )}
          {repeat && (
            <p className="mx-auto w-fit -rotate-1 bg-sticky px-2 shadow-[0_2px_3px_rgb(28_26_23/0.25)] py-1 text-center font-hand text-base leading-tight text-ink short:mx-0 short:max-w-44 short:shrink-0 short:text-left" data-testid="repeat-theory" role="status">
              ↺ You tried this on turn {repeat.turn}. {outcomeText(game, repeat)}.
            </p>
          )}
          <div className="flex gap-2 short:flex-1">
            {actions.makeTheory && (
              // One hop and glow the moment the last row is picked: "you can go now".
              <ReadyNudge ready={complete} className="flex-1">
                {/* Narrow phones drop "Make" so the label stays on one line; the name stays whole. */}
                <button
                  className={`btn-primary flex-1 font-display tracking-wider whitespace-nowrap uppercase px-3 ${SQUASH}`}
                  disabled={!complete}
                  aria-label="Make theory"
                  onClick={() => once({ type: 'makeTheory', theory: pick(selection, game.categories) })}
                >
                  {/* One flex item, so the button's gap doesn't split the words apart. Once it's
                      ready, the label (never the button itself) breathes in and out. */}
                  <motion.span
                    className="inline-block"
                    initial={false}
                    animate={complete && !fewer ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                    transition={complete && !fewer ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: 0.55 } : { duration: 0.2 }}
                  >
                    🔎 <span className="hidden min-[380px]:inline">Make </span>theory
                  </motion.span>
                </button>
              </ReadyNudge>
            )}
            {actions.makeTheory && (
              <button
                className={`btn-ghost ${TAG} pr-3 ${SQUASH}`}
                disabled={!actions.runLogs}
                onClick={onRunLogs}
                aria-label={`Run the logs (${actions.logsLeft} left)`}
                title="Ask one yes/no question about the answer. Uses your turn."
              >
                🖥️ Logs <span className="font-hand text-base leading-none text-pen">{actions.logsLeft}</span>
              </button>
            )}
            {actions.endTurn && (
              // Theory done: End turn springs up first, with a sparkle that says you can wrap up.
              <HopIn className="flex-1" delay={0.06}>
                <DoneSparkle className="flex-1">
                  <button className={`btn-ghost ${TAG} flex-1 pr-3 ${SQUASH}`} onClick={() => once({ type: 'endTurn' })}>
                    ⏭ End turn
                  </button>
                </DoneSparkle>
              </HopIn>
            )}
            {/* After a theory, Accuse hops in right behind End turn. */}
            <HopIn delay={actions.makeTheory ? null : 0.14}>
              <button className={`btn-danger rotate-1 px-3 ${SQUASH}`} disabled={!actions.accuse} onClick={onAccuse} title={`${actions.accusationsLeft} accusations left`}>
                ☝️ Accuse
              </button>
            </HopIn>
          </div>
        </div>
      </Swap>
    );
  }

  // Not my turn.
  let line = `Waiting for ${nameOf(game, game.turn.playerId)}…`;
  if (game.phase === 'AWAITING_DISPROVE' && game.pending) {
    line =
      game.pending.disprover === me.id
        ? game.pending.lied
          ? '🤫 You pretended you can’t. It goes public in a moment…'
          : '🙅 You have none of those cards. Passing in a moment…'
        : game.pending.theorist === me.id
          ? `Waiting for ${nameOf(game, game.pending.disprover)} to show you a card…`
          : `${nameOf(game, game.pending.disprover)} is showing ${nameOf(game, game.pending.theorist)} a card…`;
  }
  const bare = withoutEllipsis(line);
  // Whoever the table is waiting on: their face sits by the line, so it's clear at a glance.
  const holderId = game.phase === 'AWAITING_DISPROVE' && game.pending ? game.pending.disprover : game.turn.playerId;
  const holder = holderId !== me.id ? game.players.find((p) => p.id === holderId) : undefined;
  return (
    <Swap id={`wait:${line}`}>
      <Note>
        <span className="inline-flex items-center gap-2 align-middle">
          {holder && <AvatarBadge avatar={holder.avatar} size="sm" />}
          <span>
            {/* A trailing "…" becomes hopping dots (screen readers still hear the ellipsis). */}
            {bare === null ? (
              line
            ) : (
              <>
                {bare}
                <WaitingDots />
              </>
            )}
          </span>
        </span>
        {meP && meP.pipTurns > 0 && (
          <span className="mt-1 flex items-center justify-center gap-2 text-bad">
            <Alibi size={32} mood="caught" title={null} />
            📎 You’re on a PIP: {meP.pipTurns} turn{meP.pipTurns > 1 ? 's' : ''} to sit out.
          </span>
        )}
        {meP?.lockedOut && <span className="block text-bad">🔒 You’re out of accusations, but you still disprove.</span>}
      </Note>
    </Swap>
  );
}

/**
 * A big cartoon squash while a bar button is held down: wide and flat, then it springs back
 * through the button's own overshoot easing. Uses `scale`, so it stacks on the press-down shift.
 */
const SQUASH = 'enabled:active:scale-x-[1.08] enabled:active:scale-y-[0.8]';

/** A paper luggage tag: a punched, reinforced hole near its left end. */
const TAG =
  'relative pl-7 before:absolute before:top-1/2 before:left-2.5 before:size-2.5 before:-translate-y-1/2 before:rounded-full before:bg-bg before:shadow-[0_0_0_2px_var(--color-manila),inset_0_1px_1px_rgb(28_26_23/0.4)]';

function pick(sel: Selection, cats: string[]): Selection {
  return Object.fromEntries(cats.map((c) => [c, sel[c]!]));
}

/**
 * Bounces new action-bar content up into place whenever it changes (Make theory → End turn, a new note).
 * Enter-only on purpose: the old buttons unmount at once, so two copies are never on screen.
 */
function Swap({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <motion.div
      key={id}
      initial={{ opacity: 0, y: 22, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 16, opacity: { duration: 0.15 } }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Springs a button up from below, small and tilted, landing with an overshoot after `delay`
 * seconds. A null delay means no entrance: it's simply there. It plays once on mount.
 */
function HopIn({ delay, className = '', children }: { delay: number | null; className?: string; children: React.ReactNode }) {
  return (
    <motion.div
      className={`flex ${className}`}
      initial={delay === null ? false : { y: 28, scale: 0.6, rotate: -6, opacity: 0 }}
      animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 12, delay: delay ?? 0, opacity: { duration: 0.12, delay: delay ?? 0 } }}
    >
      {children}
    </motion.div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p tabIndex={-1} className="py-2 text-center font-mono text-xs leading-relaxed text-ink/80 outline-none" data-testid="action-note">
      {children}
    </p>
  );
}
