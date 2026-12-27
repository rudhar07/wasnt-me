'use client';

import { gameCase, type PlayerView } from '@wasnt-me/engine';
import { Alarm, Megaphone, Infinity as InfinityIcon, Question, SpeakerHigh, SpeakerSlash, Stop } from '@/components/icons/Phosphor';
import { motion, useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { FeedbackButton } from './Feedback';
import { HowToPlayButton } from './HowToPlay';
import { SettingsButton } from './settings/SettingsButton';
import { useTurnClock } from './turn/useTurnClock';
import { AlarmClock } from './urgency/AlarmClock';
import { RollingNumber } from './urgency/RollingNumber';
import { SweatingAlibi } from './urgency/SweatingAlibi';
import { TimerBar } from './urgency/TimerBar';
import { TimeUpFlash } from './urgency/TimeUpFlash';
import { turnStatus } from './turn/turnStatus';
import { AvatarGlyph, avatarTint } from './avatar/AvatarGlyph';
import { ReactButton } from './reactions/ReactButton';
import type { ClientMessage, ReactionId } from '@wasnt-me/server/protocol';
import { ChatButton } from './chat/ChatButton';
import { CaseTape } from './notebook/CaseTape';
import type { CaseProgress } from '@/lib/notebook';

/** The two the table reaches for most (the rules, the sound): framed, so they stand out. */
const MAIN =
  '-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-md bg-ink/[0.06] text-lg text-ink ring-1 ring-ink/25 ring-inset hover:bg-panel-2';
/** Reactions, feedback and settings: the same 44px target, unframed until a pointer is on it. */
const QUIET = '-my-1 flex size-11 shrink-0 short:-my-1.5 items-center justify-center rounded-md text-lg text-ink/80 hover:bg-panel-2 hover:text-ink';

/**
 * A name tag under a top-bar control: shown while a mouse rests on it or the keyboard is on it
 * (not after a tap on a phone, where it would just sit over the players strip). Drawn only: the
 * control already has its accessible name, and saying it twice helps nobody. Hidden while the
 * control's own menu is open (the reactions slip hangs in the same spot).
 */
function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  const fewer = useFewerAnimations();
  return (
    <span className="group/tip relative flex shrink-0">
      {children}
      <span
        aria-hidden
        className={`pointer-events-none absolute top-full right-0 z-50 mt-2 rounded-sm border border-line bg-panel-2 px-2 py-1 font-mono text-xs whitespace-nowrap text-ink opacity-0 shadow-[0_3px_8px_rgb(0_0_0/0.4)] group-hover/tip:opacity-100 group-has-[:focus-visible]/tip:opacity-100 group-has-[[aria-expanded=true]]/tip:hidden ${fewer ? '' : 'transition-opacity duration-150 group-hover/tip:delay-300'}`}
      >
        {label}
      </span>
    </span>
  );
}

export function TopBar({
  code,
  game,
  clockOffset,
  soundOn,
  onToggleSound,
  onReact,
  send,
  youId,
  progress,
}: {
  /** How far my own notes have got; missing for spectators (no notebook). */
  progress?: CaseProgress;
  /** For the room chat. */
  send: (m: ClientMessage) => boolean | void;
  /** Your id in the room (spectators too), to tell your own chat messages apart. */
  youId?: string | null;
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

  // Settings opens the feedback form on a phone, where this bar has no room for its button.
  const feedback = useRef<HTMLSpanElement>(null);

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
      <div className="flex items-center gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] py-2 sm:gap-3 short:py-1">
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
        <span className="hidden font-mono text-xs text-muted sm:inline">
          · turn {game.turn.number}
          {/* The tape under this bar, in figures, where there's room for them. */}
          {progress && progress.total > 0 && (
            <span aria-hidden className="hidden lg:inline">
              {' '}
              · {Math.min(progress.crossed, progress.total)}/{progress.total} out
            </span>
          )}
        </span>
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
            <Tip label={secs === null ? (game.phase === 'GAME_OVER' ? 'Game over' : 'No turn timer') : 'Turn timer'}>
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
            </Tip>
          )}
          {onReact && (
            <Tip label="React">
              <ReactButton onReact={onReact} className={`${QUIET} aria-expanded:bg-panel-2`} />
            </Tip>
          )}
          <Tip label="Room chat">
            <ChatButton code={code} meId={youId} send={send} className={MAIN} />
          </Tip>
          {/* The rules cover this bar too, and get read mid-turn: same clock inside them. */}
          <Tip label="How to play">
            <HowToPlayButton
              className={MAIN}
              label={<Question aria-hidden weight="bold" className="size-6" />}
              notice={clockNotice('rules-clock')}
              groups={groups}
            />
          </Tip>
          {/* An upright phone has no room for this one beside the gear: there it's in Settings, which
              presses it from in there (one form, and one draft, either way). */}
          <span ref={feedback} className="hidden sm:contents">
            <Tip label="Send feedback">
              <FeedbackButton
                room={code}
                className={QUIET}
                label={<Megaphone aria-hidden weight="bold" className="size-6" />}
                // The form covers this bar: keep my own clock in view inside it, or the turn runs out unseen.
                notice={clockNotice('feedback-clock')}
              />
            </Tip>
          </span>
          <Tip label={soundOn ? 'Mute sound' : 'Turn sound on'}>
            <button
              className={MAIN}
              onClick={onToggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? 'Sound on. Tap to mute.' : 'Sound off. Tap to turn on.'}
            >
              {soundOn ? <SpeakerHigh aria-hidden weight="bold" className="size-6" /> : <SpeakerSlash aria-hidden weight="bold" className="size-6" />}
            </button>
          </Tip>
          <Tip label="Settings">
            <SettingsButton
              className={QUIET}
              notice={clockNotice('settings-clock')}
              onFeedback={() => feedback.current?.querySelector('button')?.click()}
            />
          </Tip>
        </div>
      </div>
      {progress && progress.total > 0 && <CaseTape progress={progress} gameId={game.gameId} />}
      <TimerBar pct={pct} secs={secs} />
    </header>
  );
}
