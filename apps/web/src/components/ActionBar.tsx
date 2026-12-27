'use client';

import type { AvailableActions, PlayerView, Selection } from '@wasnt-me/engine';
import type { ClientMessage } from '@wasnt-me/server/protocol';
import {
  ArrowCounterClockwise,
  Cards,
  DoorOpen,
  Eye,
  FlagCheckered,
  HandPointing,
  Lock,
  MagnifyingGlass,
  Paperclip,
  SkipForward,
  TerminalWindow,
} from '@/components/icons/Phosphor';
import { motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { nameOf } from '@/lib/events';
import { buzz, HAPTICS } from '@/lib/haptics';
import type { TrackedType } from '@/lib/optimistic';
import { refuse } from '@/lib/refuse';
import { playIfOn } from '@/lib/sound';
import { earlierTheory, outcomeText } from '@/lib/theories';
import { Alibi } from './Mascot';
import { TurnJump } from './turn/TurnJump';
import { useTurnClock } from './turn/useTurnClock';
import { AlarmClock } from './urgency/AlarmClock';
import { CaseFiledStamp } from './urgency/CaseFiledStamp';
import { DoneSparkle } from './urgency/DoneSparkle';
import { PickFill } from './urgency/PickFill';
import { ReadyNudge } from './urgency/ReadyNudge';
import { RollingNumber } from './urgency/RollingNumber';
import { TurnClockAlarm } from './urgency/TurnClockAlarm';
import { UrgentGlow } from './urgency/UrgentGlow';

type Props = {
  game: PlayerView;
  actions: AvailableActions;
  selection: Selection;
  send: (m: ClientMessage) => boolean | void;
  onAccuse: () => void;
  onRunLogs: () => void;
  onShowDisprove: () => void;
  clockOffset: number;
  /** Moves sent that the server hasn't settled yet (from useRoom). */
  sending: TrackedType[];
  /** The feedback sheet (with its own Alibi) is up: the PIP note's little Alibi keeps out of sight meanwhile. */
  alibiAway?: boolean;
  /** My notebook is down to one card in every category. */
  notesSolved?: boolean;
};

/** My turn's moves: each one ends the step, so while one is in flight the whole bar waits. */
export const TURN_MOVES: readonly (keyof typeof SENDING)[] = ['makeTheory', 'runLogs', 'endTurn', 'accuse'];

export function ActionBar(props: Props) {
  const { game } = props;
  // My theory is in once my own turn moves past the TURN phase (to a disprove, or straight on).
  const filed = !!game.me && game.turn.playerId === game.me.id && (game.phase === 'AWAITING_DISPROVE' || game.phase === 'POST_THEORY');
  // A key for "my turn just started", so the bar can jump for it.
  const myTurn = !!game.me && game.turn.playerId === game.me.id && game.phase === 'TURN' ? String(game.turn.number) : null;
  const said = useMoveAnnouncement(game, props.sending);
  return (
    <>
      <BarStyles />
      <TurnJump turn={myTurn}>
        <ActionBarBody {...props} />
      </TurnJump>
      {/* "Filing…" on the button is visual only (Make theory keeps its name): say it, and say so
          when a move snaps back without going through. Outside the swap, so it's always there. */}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
      {/* Positioned against the bar's (fixed or sticky) container, over whatever the bar shows. */}
      <CaseFiledStamp filed={filed} />
    </>
  );
}

function ActionBarBody({ game, actions, selection, send, onAccuse, onRunLogs, onShowDisprove, clockOffset, sending, alibiAway = false, notesSolved = false }: Props) {
  const me = game.me;
  const meP = me ? game.players.find((p) => p.id === me.id) : undefined;
  // One move per step: the tapped button stays pressed and the rest of the bar locks until the
  // server moves the turn on (or refuses, and it all unlocks again). A quick second tap would
  // otherwise reach the server after the turn moved on and come back as "It's not your turn".
  const busy = TURN_MOVES.find((t) => sending.includes(t)) ?? null;
  const once = (m: ClientMessage) => {
    if (!busy) send(m);
  };
  // Pressed look (aria-disabled) rather than greyed out: the move is going, not refused.
  const held = busy ? true : undefined;
  const complete = game.categories.every((cat) => selection[cat]);
  const pickedRows = game.categories.filter((cat) => selection[cat]).length;
  const picks = game.categories.map((cat) => selection[cat] ?? '').join('|');
  // Asked this exact theory before? It would get the same answers again.
  const repeat = actions.makeTheory && complete ? earlierTheory(game, selection) : null;
  // Nobody could disprove it last time, so asking again can only get the same silence: Make theory
  // stays usable but goes plain (no red, no glow, no breathing) rather than looking like the move;
  // the picks are left as they were for Accuse.
  const lit = complete && repeat?.outcome.kind !== 'nobody';
  const secs = useTurnClock(actions.disprove ? (game.pending?.deadline ?? null) : null, clockOffset);
  const urgent = secs !== null && secs <= 10;
  // My own turn clock, for the bar's last-ten-seconds alarm.
  const myTurnClock = !!me && game.turn.playerId === me.id && (game.phase === 'TURN' || game.phase === 'POST_THEORY');
  const turnSecs = useTurnClock(myTurnClock ? game.turn.deadline : null, clockOffset);
  // The bar is mounted twice (laptop dock and phone bar, one hidden): ids must be per copy, or a
  // button's description would point at the other copy's text.
  const uid = useId();
  const theoryWhyId = `${uid}-theory-why`;
  const accuseWhyId = `${uid}-accuse-locked-reason`;
  const accuseHintId = `${uid}-accuse-hint`;
  // My notebook is down to one card in every category and I can accuse now: light Accuse up.
  // Only what the notes say (they can be wrong), and only on my turn, when it can be acted on.
  const solvedHint = notesSolved && actions.accuse && !busy;

  if (game.phase === 'GAME_OVER') {
    return (
      <Swap id="over">
        <Note>
          <Icon as={FlagCheckered} />
          Case closed. Check the incident report.
        </Note>
      </Swap>
    );
  }
  if (!me) {
    return (
      <Swap id="spectate">
        <Note>
          <Icon as={Eye} />
          Spectating · {nameOf(game, game.turn.playerId)}’s turn. You get a seat at the next rematch if one is free.</Note>
      </Swap>
    );
  }
  if (meP?.left) {
    return (
      <Swap id="left">
        <Note>
          <Icon as={DoorOpen} />
          You left this game. Your cards are face-up.
        </Note>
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
            className={`btn-primary relative w-full ${urgent ? 'outline-2 outline-offset-1 outline-bad' : 'wm-bar-ring'} ${SQUASH}`}
            onClick={onShowDisprove}
          >
            <Icon as={Cards} />
            Show {nameOf(game, game.pending!.theorist)} a card{' '}
            {secs !== null && (
              // The last ten seconds roll over like the top bar's clock, with a rattling alarm.
              <span className="tabular-nums">
                · {urgent && <AlarmClock secs={secs} />} <RollingNumber value={secs} roll={urgent} /><span className="normal-case">s</span>
              </span>
            )}
          </button>
        </div>
      </Swap>
    );
  }

  const lockedReason = actions.accuse
    ? null
    : meP?.lockedOut || actions.accusationsLeft === 0
      ? 'No accusations left'
      : meP && meP.pipTurns > 0
        ? 'Not while on a PIP'
        : null;

  if (actions.makeTheory || actions.endTurn || actions.accuse) {
    return (
      <Swap id={actions.makeTheory ? 'theory' : 'after-theory'}>
        <div className="@container relative flex flex-col gap-2 short:flex-row short:items-center short:gap-3" data-testid="action-bar">
          <TurnClockAlarm secs={turnSecs} />
          {/* The alarm's "7s" tag sits on the bar's top edge: hold a little room for it, or it
              lands on top of Accuse. (The pinned turn note above says what to pick.) */}
          {turnSecs !== null && turnSecs > 0 && turnSecs <= 10 && <div aria-hidden className="h-3" />}
          {/* Stuck? After a quiet spell on my turn, a one-off reminder of what to do. Any pick restarts the wait. */}
          {repeat && (
            <p className="mx-auto w-fit -rotate-1 bg-sticky px-2 shadow-[0_2px_3px_rgb(28_26_23/0.25)] py-1 text-center font-hand text-base leading-tight text-ink short:mx-0 short:max-w-44 short:shrink-0 short:text-left" data-testid="repeat-theory" role="status">
              <ArrowCounterClockwise aria-hidden weight="bold" className="mr-1 inline size-4 align-[-2px]" />
              You tried this on turn {repeat.turn}. {outcomeText(game, repeat)}.
            </p>
          )}
          {/* The notes point to one answer: a sticky note over the bar says why Accuse is glowing
              (above the buttons, not under Accuse, where it stretched the whole row tall). */}
          {solvedHint && (
            <p id={accuseHintId} data-testid="accuse-hint" className="mx-auto w-fit rotate-1 bg-sticky px-2 py-1 text-center font-hand text-base leading-tight text-ink shadow-[0_2px_3px_rgb(28_26_23/0.25)] short:mx-0 short:max-w-44 short:shrink-0 short:text-left">
              <HandPointing aria-hidden weight="bold" className="mr-1 inline size-4 align-[-2px]" />
              Your notes point to one answer.
            </p>
          )}
          <div className="flex gap-2 short:flex-1">
            {actions.makeTheory && (
              // Fills a step with each row picked; the last one clamps it shut: "you can go now".
              <ReadyNudge ready={lit} onReady={lockIn} className="flex-1">
                {/* "Make theory" on every screen. A narrow bar (a small phone, or the board column of a
                    1024px tablet) drops the magnifier instead, so the label stays on one line and
                    Accuse stays on screen. */}
                {/* Not ready yet it's greyed out but still takes a tap (aria-disabled, not
                    disabled): it shakes "no" beside the count of rows still to pick. */}
                <button
                  className={`${complete && !lit ? 'btn-ghost' : 'btn-primary'} ${complete ? '' : UNFILLED} relative isolate flex-1 whitespace-nowrap px-3 ${SQUASH}`}
                  data-make-theory
                  data-off={!complete || undefined}
                  aria-disabled={!complete || held}
                  aria-busy={busy === 'makeTheory' || undefined}
                  // What's on it ("Make theory 2/4" until every row is picked), so a voice command
                  // naming what's on screen finds it.
                  aria-label={complete ? 'Make theory' : `Make theory ${pickedRows}/${game.categories.length}`}
                  aria-describedby={complete ? undefined : theoryWhyId}
                  onClick={(e) => (complete ? once({ type: 'makeTheory', theory: pick(selection, game.categories) }) : refuse(e.currentTarget))}
                >
                  {(!complete || lit) && <PickFill part={pickedRows / Math.max(1, game.categories.length)} />}
                  {/* One flex item, so the button's gap doesn't split the words apart. Once it's
                      ready, the label (never the button itself) breathes in and out. */}
                  <span className={`inline-block ${lit && !busy ? 'wm-bar-breathe' : ''}`}>
                    <Icon as={MagnifyingGlass} wide />
                    {busy === 'makeTheory' ? (
                      'Filing…'
                    ) : (
                      'Make theory'
                    )}
                  </span>
                  {/* Greyed out until every row has a pick: the count says how far along that is. A
                      narrow bar leaves it to the turn note above ("Pick one card per row (2/4)"), so
                      Accuse stays on screen. */}
                  {!complete && (
                    <span aria-hidden className="ml-0.5 hidden font-hand text-base leading-none tracking-normal normal-case @min-[26rem]:inline">
                      {pickedRows}/{game.categories.length}
                    </span>
                  )}
                  {!complete && (
                    <span id={theoryWhyId} className="sr-only">
                      Pick one card per row first: {pickedRows} of {game.categories.length} picked.
                    </span>
                  )}
                </button>
              </ReadyNudge>
            )}
            {actions.makeTheory && (
              <button
                className={`btn-ghost ${TAG} pr-3 ${SQUASH}`}
                data-off={!actions.runLogs || undefined}
                aria-disabled={!actions.runLogs || held}
                aria-busy={busy === 'runLogs' || undefined}
                onClick={(e) => (!actions.runLogs ? refuse(e.currentTarget) : !busy && onRunLogs())}
                aria-label={`Run the logs (${actions.logsLeft} left)`}
                title={actions.logsLeft ? 'Ask one yes/no question about the answer. Uses your turn.' : 'No log runs left this game.'}
              >
                <Icon as={TerminalWindow} wide />
                Logs <span className="font-hand text-base leading-none text-pen">{actions.logsLeft}</span>
              </button>
            )}
            {actions.endTurn && (
              // Theory done: End turn springs up first, with a sparkle that says you can wrap up.
              <HopIn className="flex-1" delay={0.06}>
                <DoneSparkle className="flex-1">
                  <button
                    className={`btn-ghost ${TAG} flex-1 pr-3 ${SQUASH}`}
                    aria-disabled={held}
                    aria-busy={busy === 'endTurn' || undefined}
                    onClick={() => once({ type: 'endTurn' })}
                  >
                    <Icon as={SkipForward} />
                    {busy === 'endTurn' ? 'Ending…' : 'End turn'}
                  </button>
                </DoneSparkle>
              </HopIn>
            )}
            {/* After a theory, Accuse hops in right behind End turn. */}
            <HopIn delay={actions.makeTheory ? null : 0.14} className="flex-col items-center gap-0.5">
              <button
                className={`btn-danger rotate-1 px-3 ${solvedHint ? 'wm-accuse-glow' : ''} ${SQUASH}`}
                data-off={!actions.accuse || undefined}
                aria-disabled={!actions.accuse || held}
                aria-busy={busy === 'accuse' || undefined}
                onClick={(e) => (!actions.accuse ? refuse(e.currentTarget) : !busy && onAccuse())}
                title={`${actions.accusationsLeft} accusations left`}
                aria-describedby={lockedReason ? accuseWhyId : solvedHint ? accuseHintId : undefined}
              >
                <Icon as={HandPointing} small />
                {busy === 'accuse' ? 'Accusing…' : 'Accuse'}
              </button>
              {/* A greyed-out Accuse says why, right under it. */}
              {lockedReason && (
                <span id={accuseWhyId} className="max-w-24 text-center font-mono text-[11px] leading-tight text-muted">
                  {lockedReason}
                </span>
              )}

            </HopIn>
          </div>
        </div>
      </Swap>
    );
  }

  // Not my turn: the pinned turn note says whose it is and what they're doing; this bar only
  // adds what's true of me while I wait. My own theory waiting on a card is still my turn.
  const theoryOut = game.phase === 'AWAITING_DISPROVE' && game.turn.playerId === me.id;
  return (
    <Swap id={`wait:${meP?.pipTurns ?? 0}:${!!meP?.lockedOut}:${theoryOut}`}>
      {/* With nothing to add, phones (where the turn note sits right above) and short laptops
          (where the turn note takes the bar's line) keep it for screen readers only, so the bar
          stays short; taller wide screens show it at the board's foot. It's where focus goes
          when my buttons go away, so it shows (ringed) for a keyboard user. */}
      <Note className={meP && (meP.pipTurns > 0 || meP.lockedOut) ? '' : 'sr-only focus-visible:not-sr-only lg:[@media(min-height:901px)]:not-sr-only'}>
        {!(meP && meP.pipTurns > 0) &&
          !meP?.lockedOut &&
          (theoryOut ? 'Your theory is out. Note the card that comes back.' : 'Not your move. Keep your notebook up to date.')}
        {meP && meP.pipTurns > 0 && (
          <span className="flex items-center justify-center gap-2 text-bad">
            {/* "Oops! On a PIP" slides up with an Alibi of its own: one of him on screen at a time
                (his room is kept, so the line doesn't jump when he's back). */}
            <Alibi size={32} mood="caught" title={null} className={alibiAway ? 'invisible' : ''} />
            <Paperclip aria-hidden weight="bold" className="size-4 shrink-0" />
            You’re on a PIP: {meP.pipTurns} turn{meP.pipTurns > 1 ? 's' : ''} to sit out.
          </span>
        )}
        {meP?.lockedOut && (
          <span className="flex items-center justify-center gap-1.5 text-bad">
            <Lock aria-hidden weight="bold" className="size-4 shrink-0" />
            You’re out of accusations, but you still disprove.
          </span>
        )}
      </Note>
    </Swap>
  );
}

const SENDING = {
  makeTheory: 'Filing your theory…',
  runLogs: 'Running the logs…',
  endTurn: 'Ending your turn…',
  accuse: 'Accusing…',
};

/**
 * What to tell a screen reader about my own move in flight: that it's going, and, if it's let
 * go of while the turn is still where it was (refused, or no answer in time), that it didn't
 * go through. A move that worked moves the turn on, and the page says what happened next.
 */
function useMoveAnnouncement(game: PlayerView, sending: TrackedType[]): string {
  const busy = TURN_MOVES.find((t) => sending.includes(t)) ?? null;
  const step = `${game.gameId}:${game.turn.number}:${game.phase}`;
  // `sentAt`: the step the move went out on. A move whose result is shown at once (ending the
  // turn) moves the step on before the server answers, so it's compared with this, not the last.
  const was = useRef<{ busy: typeof busy; sentAt: string }>({ busy, sentAt: step });
  const [said, setSaid] = useState('');
  useEffect(() => {
    const prev = was.current;
    if (busy && busy !== prev.busy) {
      was.current = { busy, sentAt: step };
      setSaid(SENDING[busy]);
    } else if (!busy && prev.busy) {
      was.current = { busy, sentAt: step };
      setSaid(step === prev.sentAt ? 'That move didn’t go through. Try again.' : '');
    }
  }, [busy, step]);
  return said;
}

// The bar's looping effects, as CSS keyframes on transform and opacity only, so the compositor
// runs them without the main thread or a repaint every frame. None of them runs with Fewer
// animations or the phone's reduced motion.
const CSS = `
@keyframes wm-bar-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}
/* A card to show: a red ring keeps rippling out of the button. The ring is painted once on
   ::after and only fades, rather than a box-shadow repainted every frame. */
.wm-bar-ring::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-red) 50%, transparent), 0 0 0 9px color-mix(in srgb, var(--color-red) 15%, transparent);
  opacity: 0;
}
/* The notes point to one answer: a steady coral ring round Accuse (all that shows with Fewer
   animations), and on ::after a soft glow painted once whose opacity breathes. */
.wm-accuse-glow { position: relative; }
.wm-accuse-glow::before,
.wm-accuse-glow::after {
  content: '';
  position: absolute;
  inset: -2px;
  border-radius: inherit;
  pointer-events: none;
}
.wm-accuse-glow::before { box-shadow: 0 0 0 2px var(--color-bad); }
.wm-accuse-glow::after {
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-bad) 45%, transparent), 0 0 18px 4px color-mix(in srgb, var(--color-bad) 45%, transparent);
  opacity: 0.5;
}
@keyframes wm-accuse-glow {
  0%, 100% { opacity: 0.15; }
  50% { opacity: 1; }
}
@keyframes wm-bar-ring {
  0% { opacity: 1; }
  100% { opacity: 0; }
}
@media (prefers-reduced-motion: no-preference) {
  html:not([data-motion='reduced']) .wm-bar-breathe { animation: wm-bar-breathe 1.4s ease-in-out 0.55s infinite; }
  html:not([data-motion='reduced']) .wm-bar-ring::after { animation: wm-bar-ring 1.6s ease-out infinite; }
  html:not([data-motion='reduced']) .wm-accuse-glow::after { animation: wm-accuse-glow 1.8s ease-in-out infinite; }
}
`;

/** The bar's stylesheet; React adds it to the page once, however many bars are mounted. */
function BarStyles() {
  return (
    <style href="wm-action-bar" precedence="default">
      {CSS}
    </style>
  );
}

/** A decorative ink-line icon in front of a label, sized to the text. */
function Icon({
  as: C,
  wide = false,
  small = false,
}: {
  as: React.ComponentType<{ className?: string; weight?: 'bold' | 'regular'; 'aria-hidden'?: boolean }>;
  /** Only where there's room: a narrow bar keeps its three buttons on one line. */
  wide?: boolean;
  /** Everywhere but the very narrowest phones (320px), where the label alone just fits. */
  small?: boolean;
}) {
  return (
    <C aria-hidden weight="bold" className={`mr-1.5 size-[1.1em] shrink-0 align-[-0.15em] ${wide ? 'hidden @min-[26rem]:inline' : small ? 'hidden @min-[20rem]:inline' : 'inline'}`} />
  );
}

/**
 * A big cartoon squash while a bar button is held down: wide and flat, then it springs back
 * through the button's own overshoot easing. Uses `scale`, so it stacks on the press-down shift.
 */
const SQUASH = 'not-aria-disabled:active:scale-x-[1.08] not-aria-disabled:active:scale-y-[0.8]';

/**
 * Make theory with rows still to pick: flat charcoal under its rising ink, not see-through like
 * other greyed-out buttons, so its label keeps 4.5:1 however full it is (cream at 80% is 5.3:1
 * on the dark red and over 8:1 on the charcoal).
 */
const UNFILLED = 'bg-panel-2! bg-none! text-cream/80! data-off:opacity-100!';

/** The last row picked: a light tick under the thumb and, with sound on, one typewriter key. */
function lockIn() {
  buzz(HAPTICS.tap);
  playIfOn('clack');
}

/** A paper luggage tag: a punched, reinforced hole near its left end. */
const TAG =
  'relative pl-7 before:absolute before:top-1/2 before:left-2.5 before:size-2.5 before:-translate-y-1/2 before:rounded-full before:bg-bg before:shadow-[0_0_0_2px_var(--color-manila),inset_0_1px_1px_rgb(28_26_23/0.4)]';

/** Just the picks of the rows in play, as a theory is sent. */
export function pick(sel: Selection, cats: string[]): Selection {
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

function Note({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <p tabIndex={-1} className={`${className} py-2 text-center font-mono text-xs leading-relaxed text-ink/80 outline-none`} data-testid="action-note">
      {children}
    </p>
  );
}
