'use client';

import { DISPROVE_SECONDS, getCase, VOTE_SECONDS, type PlayerView } from '@wasnt-me/engine';
import { motion, useAnimate } from 'motion/react';
import { useEffect } from 'react';
import { nameOf } from '@/lib/events';
import { FeedbackButton } from './Feedback';
import { HowToPlayButton } from './HowToPlay';
import { useCountdown } from './ui';
import { AlarmClock } from './urgency/AlarmClock';
import { RollingNumber } from './urgency/RollingNumber';
import { Shimmer } from './urgency/Shimmer';
import { SweatingAlibi } from './urgency/SweatingAlibi';
import { TimerBar } from './urgency/TimerBar';
import { TimeUpFlash } from './urgency/TimeUpFlash';
import { WaitingDots } from './urgency/WaitingDots';

export function TopBar({
  code,
  game,
  clockOffset,
  soundOn,
  onToggleSound,
}: {
  code: string;
  game: PlayerView;
  clockOffset: number;
  soundOn: boolean;
  onToggleSound: () => void;
}) {
  const meId = game.me?.id ?? null;
  const caseTitle = getCase(game.caseId).title;
  const active = game.players.find((p) => p.id === game.turn.playerId);
  const myTurn = !!meId && game.turn.playerId === meId;

  let deadline: number | null = null;
  let total = 0;
  let status = '';
  switch (game.phase) {
    case 'TURN':
      deadline = game.turn.deadline;
      total = game.settings.turnSeconds;
      status = myTurn ? 'Your move: make a theory or accuse' : `${active?.name ?? '…'} is thinking`;
      break;
    case 'AWAITING_DISPROVE': {
      const p = game.pending!;
      deadline = p.deadline;
      total = DISPROVE_SECONDS;
      // validCards is only set for me; empty means a Leaker-mode pass (I hold none of them).
      if (p.disprover === meId && p.lied) status = 'You pretended you can’t. Passing…';
      else if (p.disprover === meId && p.validCards?.length === 0) status = 'You have none of those cards. Passing…';
      else if (p.disprover === meId) status = `Show ${nameOf(game, p.theorist)} a card`;
      else if (p.theorist === meId) status = `${nameOf(game, p.disprover)} is picking a card to show you`;
      else status = `${nameOf(game, p.disprover)} is picking a card for ${nameOf(game, p.theorist)}`;
      break;
    }
    case 'POST_THEORY':
      deadline = game.turn.deadline;
      total = game.settings.turnSeconds;
      status = myTurn ? 'Accuse, or end your turn' : `${active?.name ?? '…'} is deciding`;
      break;
    case 'GAME_OVER':
      if (game.vote?.open) {
        deadline = game.vote.deadline;
        total = VOTE_SECONDS;
        status = '🗳️ Vote: who was the Leaker?';
      } else status = 'Case closed';
      break;
  }
  const secs = useCountdown(deadline, clockOffset);
  const pct = deadline !== null && secs !== null && total > 0 ? Math.min(100, (secs / total) * 100) : 100;
  const urgent = secs !== null && secs <= 10;
  // The chip turns amber with the bar, before it goes red. On short clocks (30 s) pct < 35
  // only starts at 10 s, the same moment it goes red, so always give amber the 5 s before that.
  const hurry = secs !== null && (pct < 35 || secs <= 15);
  // Alibi only sweats over my own clock: my turn, or a card I have to show.
  const myClock = game.phase === 'AWAITING_DISPROVE' ? game.pending?.disprover === meId : myTurn && game.phase !== 'GAME_OVER';
  const myClockPanic = myClock && urgent;
  // The moment my turn begins (not after a theory), the status gets a pop and a shine.
  const turnStart = myTurn && game.phase === 'TURN';
  // Someone else has the clock: hopping dots show the game is still alive.
  const waiting =
    game.phase === 'AWAITING_DISPROVE' ? game.pending?.disprover !== meId : (game.phase === 'TURN' || game.phase === 'POST_THEORY') && !myTurn;
  // Pulse the timer chip on every tick of the last ten seconds.
  const [chip, animateChip] = useAnimate<HTMLSpanElement>();
  useEffect(() => {
    if (urgent && chip.current) animateChip(chip.current, { scale: [1, 1.18, 1] }, { duration: 0.3, ease: 'easeOut' });
  }, [secs, urgent, chip, animateChip]);

  // My own clock, for a dialog that covers this bar.
  const clockNotice = (testId: string) =>
    myClock && secs !== null ? (
      <p
        className={`mb-3 rounded-sm px-3 py-2 text-center font-mono text-sm font-semibold tabular-nums ${urgent ? 'bg-bad/20 text-bad' : hurry ? 'bg-warn/15 text-warn' : 'bg-panel-2'}`}
        data-testid={testId}
      >
        ⏰ {game.phase === 'AWAITING_DISPROVE' ? 'Show a card' : 'Your turn'}: {secs}s left
      </p>
    ) : null;

  return (
    <header className="paper relative z-10 pt-[env(safe-area-inset-top)] shadow-[0_3px_8px_rgb(28_26_23/0.18)]">
      <TimeUpFlash secs={secs} />
      <div className="flex items-center gap-2 px-3 py-2 sm:gap-3 short:py-1">
        <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-muted" title="Room code">
          <span className="hidden sm:inline-flex">
            <SweatingAlibi size={24} mood={myClockPanic ? 'panic' : 'shrug'} sweating={myClockPanic && secs !== null && secs > 0 && secs <= 5} />
          </span>{' '}
          <span className="flex min-w-0 flex-col leading-none">
            {/* Typed on the file's label strip: the case, then the room code like a file number. */}
            <span className="hidden max-w-48 truncate text-[10px] tracking-wider text-muted uppercase md:block">{caseTitle}</span>
            <span className="font-bold tracking-wider text-ink sm:tracking-widest">
              <span className="hidden text-muted sm:inline">FILE № </span>
              {code}
            </span>
          </span>
        </span>
        <span className="hidden font-mono text-xs text-muted sm:inline">· turn {game.turn.number}</span>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2" data-testid="turn-status">
          {active && game.phase !== 'GAME_OVER' && (
            <motion.span
              key={active.id}
              // Whoever's up next spins in and pops, overshooting before it settles.
              initial={{ scale: 0, rotate: -120 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 10 }}
              // Phones already show whose turn it is in the players strip, so the bar keeps room for the status.
              className={`hidden size-7 shrink-0 items-center justify-center rounded-full text-sm sm:inline-flex ${myTurn ? 'animate-pulse-ring' : ''}`}
              style={{ background: `${active.avatar.color}33`, boxShadow: `inset 0 0 0 2px ${active.avatar.color}` }}
              aria-hidden
            >
              {active.avatar.emoji}
            </motion.span>
          )}
          {/* Keyed on the text so each new status bounces up into place. The start of my turn pops instead. */}
          <motion.span
            key={`${myTurn}:${status}`}
            initial={turnStart ? { opacity: 0, scale: 0, rotate: -14 } : { opacity: 0, y: 16, scale: 0.9 }}
            animate={turnStart ? { opacity: 1, y: 0, scale: [0, 1.35, 0.88, 1.12, 1], rotate: [-14, 8, -5, 2, 0] } : { opacity: 1, y: 0, scale: 1 }}
            transition={
              turnStart
                ? // Stamped on: it slams in oversized, wobbles and settles.
                  { duration: 0.65, times: [0, 0.3, 0.55, 0.78, 1], ease: 'easeOut', opacity: { duration: 0.1 } }
                : // A loose spring: the new status springs up past its spot and bounces back down.
                  { type: 'spring', stiffness: 520, damping: 13, opacity: { duration: 0.12 } }
            }
            className={`relative origin-right truncate font-mono text-sm ${myTurn ? '-rotate-2 rounded-sm px-2 py-0.5 font-bold tracking-wider text-accent-text uppercase ring-2 ring-accent' : 'text-ink'}`}
          >
            {turnStart && <Shimmer key={game.turn.number} />}
            {myTurn && game.phase !== 'AWAITING_DISPROVE' ? (
              <>
                {/* The narrowest phones get the short form so it never cuts off. */}
                <span className="min-[360px]:hidden">▶ GO!</span>
                <span className="hidden min-[360px]:inline">▶ YOUR TURN</span>
                <span className="hidden sm:inline"> · {status}</span>
              </>
            ) : (
              <>
                {status}
                {waiting && <WaitingDots spoken="" />}
              </>
            )}
          </motion.span>
          <span
            ref={chip}
            className={`watch relative inline-flex min-h-8 min-w-12 shrink-0 items-center justify-center rounded-full border-[3px] px-2 py-0.5 font-mono text-sm font-bold tabular-nums shadow-[inset_0_0_0_2px_var(--color-panel),0_2px_3px_rgb(28_26_23/0.3)] transition-colors duration-500 before:absolute before:-top-[7px] before:left-1/2 before:h-[5px] before:w-2 before:-translate-x-1/2 before:rounded-t-sm before:bg-current ${urgent ? 'border-bad bg-bad/15 text-bad' : hurry ? 'border-warn bg-warn/10 text-warn' : 'border-ink bg-panel-2 text-ink'}`}
            aria-label={secs === null ? 'No timer' : `${secs} seconds left`}
          >
            {secs === null ? (
              game.phase === 'GAME_OVER' ? '■' : '∞'
            ) : (
              <>
                {urgent && (
                  <>
                    <AlarmClock secs={secs} />{' '}
                  </>
                )}
                {/* The last ten seconds tick over like a flip counter. */}
                <RollingNumber value={secs} roll={urgent} />s
              </>
            )}
          </span>
          {/* The rules cover this bar too, and get read mid-turn: same clock inside them. */}
          <HowToPlayButton
            className="-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-sm text-lg hover:bg-panel-2"
            label="❓"
            notice={clockNotice('rules-clock')}
          />
          <FeedbackButton
            room={code}
            className="-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-sm text-lg hover:bg-panel-2"
            label="💬"
            // The form covers this bar: keep my own clock in view inside it, or the turn runs out unseen.
            notice={clockNotice('feedback-clock')}
          />
          <button
            className="-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-sm text-lg hover:bg-panel-2"
            onClick={onToggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Sound on. Tap to mute.' : 'Sound off. Tap to turn on.'}
            title={soundOn ? 'Mute' : 'Sound on'}
          >
            {soundOn ? '🔊' : '🔇'}
          </button>
        </div>
      </div>
      <TimerBar pct={pct} secs={secs} />
    </header>
  );
}
