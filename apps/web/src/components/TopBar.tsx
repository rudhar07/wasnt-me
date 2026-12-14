'use client';

import { gameCase, type PlayerView } from '@wasnt-me/engine';
import { Alarm, ChatCircleDots, Infinity as InfinityIcon, Question, SpeakerHigh, SpeakerSlash, Stop } from '@/components/icons/Phosphor';
import { motion, useAnimate } from 'motion/react';
import { useEffect } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { FeedbackButton } from './Feedback';
import { HowToPlayButton } from './HowToPlay';
import { useTurnClock } from './turn/useTurnClock';
import { AlarmClock } from './urgency/AlarmClock';
import { RollingNumber } from './urgency/RollingNumber';
import { SweatingAlibi } from './urgency/SweatingAlibi';
import { TimerBar } from './urgency/TimerBar';
import { TimeUpFlash } from './urgency/TimeUpFlash';
import { turnStatus } from './turn/turnStatus';
import { AvatarGlyph, avatarTint } from './avatar/AvatarGlyph';
import { ReactButton } from './reactions/ReactButton';
import type { ReactionId } from '@wasnt-me/server/protocol';

export function TopBar({
  code,
  game,
  clockOffset,
  soundOn,
  onToggleSound,
  onReact,
}: {
  code: string;
  game: PlayerView;
  clockOffset: number;
  soundOn: boolean;
  onToggleSound: () => void;
  /** Send a quick reaction; missing for anyone without a seat at the table (spectators, leavers). */
  onReact?: (r: ReactionId) => void;
}) {
  const fewer = useFewerAnimations();
  const theCase = gameCase(game);
  const caseTitle = theCase.title;
  // This game's groups (no When if the host left it out), so the rules' "In short" matches the board.
  const groups = game.categories.map((id) => theCase.categories.find((k) => k.id === id)?.label ?? id);

  // What to do now is spelled out on the pinned turn note (TurnNote); this bar keeps the clock.
  const { deadline, total, mine, holderId } = turnStatus(game);
  // The face beside the clock is whoever that clock is running for: during a disprove that's the
  // player picking a card, not the one whose turn it is (my own face counting down read as my
  // clock running out while I was only waiting on theirs).
  const holder = game.players.find((p) => p.id === holderId);
  const secs = useTurnClock(deadline, clockOffset);
  const pct = deadline !== null && secs !== null && total > 0 ? Math.min(100, (secs / total) * 100) : 100;
  const urgent = secs !== null && secs <= 10;
  // The chip turns amber with the bar, before it goes red. On short clocks (30 s) pct < 35
  // only starts at 10 s, the same moment it goes red, so always give amber the 5 s before that.
  const hurry = secs !== null && (pct < 35 || secs <= 15);
  // Alibi only sweats over my own clock: my turn, or a card I have to show. Not while I'm
  // passing (none of the cards, or I've just lied in Leaker mode): there's nothing to do.
  const myClock = mine;
  const myClockPanic = myClock && urgent;
  // My own running clock is shown on the turn note (and the disprove sheet): no chip here then.
  const ownClock = myClock && secs !== null;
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
        <Alarm aria-hidden weight="bold" className="mr-1 inline size-4 align-[-2px]" />
        {game.phase === 'AWAITING_DISPROVE' ? 'Show a card' : 'Your turn'}: {secs}s left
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
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
          {holder && (
            <motion.span
              key={holder.id}
              // Whoever's up next spins in and pops, overshooting before it settles.
              initial={fewer ? false : { scale: 0, rotate: -120 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 10 }}
              // Whose clock this is (the turn note spells it out). Phones have the players strip for it.
              className={`hidden size-7 shrink-0 items-center justify-center rounded-full text-sm sm:inline-flex ${mine ? 'animate-pulse-ring [animation-iteration-count:3]' : ''}`}
              style={{ background: `${avatarTint(holder.avatar.color)}33`, boxShadow: `inset 0 0 0 2px ${avatarTint(holder.avatar.color)}`, color: avatarTint(holder.avatar.color) }}
              aria-hidden
            >
              <AvatarGlyph emoji={holder.avatar.emoji} glyph={holder.avatar.glyph} className="size-4" />
            </motion.span>
          )}
          {/* On my own clock the turn note (or the disprove sheet) counts down, and so does my
              chip's ring in the players strip: one clock is enough. The bar keeps its line. */}
          {!ownClock && (
            <span
              ref={chip}
              className={`watch relative inline-flex min-h-8 min-w-12 shrink-0 items-center justify-center rounded-full border-[3px] px-2 py-0.5 font-mono text-sm font-bold tabular-nums shadow-[inset_0_0_0_2px_var(--color-panel),0_2px_3px_rgb(28_26_23/0.3)] transition-colors duration-500 before:absolute before:-top-[7px] before:left-1/2 before:h-[5px] before:w-2 before:-translate-x-1/2 before:rounded-t-sm before:bg-current ${urgent ? 'border-bad bg-bad/15 text-bad' : hurry ? 'border-warn bg-warn/10 text-warn' : 'border-ink bg-panel-2 text-ink'}`}
              // A named timer, so it reads as "42 seconds left" (a plain span's label is ignored and
              // the rolling digits came out as "4 2 s"). Timers aren't live: no spoken tick.
              role="timer"
              aria-label={secs === null ? 'No timer' : `${secs} seconds left`}
            >
              {secs === null ? (
                game.phase === 'GAME_OVER' ? (
                  <Stop aria-hidden weight="fill" className="size-4" />
                ) : (
                  <InfinityIcon aria-hidden weight="bold" className="size-5" />
                )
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
          )}
          {onReact && (
            <ReactButton
              onReact={onReact}
              className="-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-md bg-ink/[0.06] text-lg text-ink ring-1 ring-ink/25 ring-inset hover:bg-panel-2 aria-expanded:bg-panel-2"
            />
          )}
          {/* The rules cover this bar too, and get read mid-turn: same clock inside them. */}
          <HowToPlayButton
            className="-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-md bg-ink/[0.06] text-lg text-ink ring-1 ring-ink/25 ring-inset hover:bg-panel-2"
            label={<Question aria-hidden weight="bold" className="size-6" />}
            notice={clockNotice('rules-clock')}
            groups={groups}
          />
          <FeedbackButton
            room={code}
            className="-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-md bg-ink/[0.06] text-lg text-ink ring-1 ring-ink/25 ring-inset hover:bg-panel-2"
            label={<ChatCircleDots aria-hidden weight="bold" className="size-6" />}
            // The form covers this bar: keep my own clock in view inside it, or the turn runs out unseen.
            notice={clockNotice('feedback-clock')}
          />
          <button
            className="-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-md bg-ink/[0.06] text-lg text-ink ring-1 ring-ink/25 ring-inset hover:bg-panel-2"
            onClick={onToggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Sound on. Tap to mute.' : 'Sound off. Tap to turn on.'}
            title={soundOn ? 'Mute' : 'Sound on'}
          >
            {soundOn ? <SpeakerHigh aria-hidden weight="bold" className="size-6" /> : <SpeakerSlash aria-hidden weight="bold" className="size-6" />}
          </button>
        </div>
      </div>
      <TimerBar pct={pct} secs={secs} />
    </header>
  );
}
