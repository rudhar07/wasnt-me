'use client';

import { MAX_PLAYERS, MIN_PLAYERS, type Case, type Settings } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { HowToPlayButton } from '../HowToPlay';
import { GameInfoChips, StepDot } from '../tags';
import { CaseCover } from './CaseCover';
import { caseSteps, caseTagline } from './caseBlurb';
import { StartButton } from './StartButton';
import { TypingDots } from './TypingDots';
import { WaitBubble } from './WaitBubble';

/**
 * What the Start area says under the button: why you can't start yet, or who's in. `here` counts
 * players who are connected (and bots); the `away` ones sit the game out, as the server deals
 * them no cards.
 */
export function startStatus(here: number, away = 0): string {
  if (here < MIN_PLAYERS) {
    return away > 0
      ? `${away} away: needs ${MIN_PLAYERS}+ players here to start`
      : `Needs ${MIN_PLAYERS}+ players: invite friends or add a bot`;
  }
  return away > 0 ? `${here} ready · ${away} away sits out` : `${here} ready · ${MIN_PLAYERS}–${MAX_PLAYERS} players`;
}

/**
 * The top of the lobby: the picked case as a cover sticker with its title, tagline and three
 * steps, and on the right (below on phones) the host's big Start button, or, for everyone else,
 * Alibi telling you to wait for the host. A hard coral shadow sits under the whole card.
 */
export function LobbyHero({
  c,
  settings,
  isHost,
  hostName,
  spectating,
  players,
  away = 0,
  ready,
  startLabel,
  onStart,
  startRef,
  children,
}: {
  c: Case;
  settings: Pick<Settings, 'includeOptional'>;
  isHost: boolean;
  hostName: string;
  spectating: boolean;
  /** Players who are here (connected, or bots). */
  players: number;
  /** Seated players who are away and would sit the game out. */
  away?: number;
  ready: boolean;
  startLabel: string;
  onStart: () => void;
  /** The Start area, watched so a floating Start pill can show up once it scrolls away. */
  startRef?: React.Ref<HTMLDivElement>;
  /** Extra bits under the Start button (e.g. a note that bots were added). */
  children?: React.ReactNode;
}) {
  const fewer = useFewerAnimations();
  const steps = caseSteps(c, settings);
  return (
    <section
      aria-label="Picked case"
      className="relative grid gap-5 rounded-2xl border-2 border-accent/60 p-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:p-6 md:grid-cols-[minmax(0,1fr)_17rem]"
      style={{
        background: 'radial-gradient(90% 120% at 0% 0%, rgb(255 90 54 / 0.16), transparent 60%), var(--color-panel)',
        boxShadow: '6px 7px 0 color-mix(in oklab, var(--color-accent) 55%, #000)',
      }}
    >
      <div className="min-w-0">
        {/* Picking a different case flips the file over to the new one. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={c.id}
            className="min-w-0"
            style={{ transformPerspective: 900 }}
            initial={fewer ? { opacity: 0 } : { rotateY: -90, opacity: 0.4 }}
            animate={{ rotateY: 0, opacity: 1, transition: { duration: fewer ? 0.12 : 0.22, ease: 'easeOut' } }}
            exit={fewer ? { opacity: 0, transition: { duration: 0.1 } } : { rotateY: 90, opacity: 0.4, transition: { duration: 0.16, ease: 'easeIn' } }}
          >
            <div className="flex items-center gap-3 min-[380px]:gap-4">
              <CaseCover c={c} className="w-20 shrink-0 min-[380px]:w-28 sm:w-36" />
              <div className="min-w-0">
                <p className="marker text-lg leading-none [overflow-wrap:anywhere] sm:text-xl">{isHost ? 'you picked' : `${hostName} picked`}</p>
                {/* Smaller on the narrowest phones so a long one-word title never splits mid-word. */}
                <h1 className="mt-1 text-xl leading-[1.05] font-black tracking-tight min-[380px]:text-2xl sm:text-3xl">{c.title}</h1>
                <p className="mt-1 text-sm leading-snug text-muted">{caseTagline(c)}</p>
              </div>
            </div>
            <GameInfoChips className="mt-4" />
            <ol className="mt-4 flex flex-col gap-2 text-sm">
              {steps.map((line, i) => (
                <motion.li
                  key={i}
                  className="flex items-start gap-3 leading-6"
                  initial={fewer ? false : { opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: 0.1 + i * 0.07, ease: 'easeOut' }}
                >
                  <StepDot n={i + 1} />
                  {line}
                </motion.li>
              ))}
            </ol>
          </motion.div>
        </AnimatePresence>
        {/* Outside the flip: it remounts with each case, and would shut the rules on anyone
            reading them when the host picks another. */}
        <HowToPlayButton className="btn-ghost mt-4 w-full text-sm sm:w-auto" label="📖 How to play" />
      </div>

      <div className="flex min-w-0 flex-col justify-end gap-2">
        {isHost ? (
          <div ref={startRef} className="flex flex-col gap-2">
            <StartButton ready={ready} label={startLabel} onStart={onStart} />
            <p className={`text-center text-xs font-semibold ${ready ? 'text-ok' : 'text-muted'}`}>{startStatus(players, away)}</p>
          </div>
        ) : (
          <>
            <WaitBubble host={hostName} />
            <p className="rounded-lg bg-panel-2/70 px-3 py-2 text-center font-mono text-sm font-semibold text-ink">
              {spectating ? '👀 Spectating. ' : ''}Waiting for {hostName} to start
              <TypingDots />
            </p>
          </>
        )}
        {children}
      </div>
    </section>
  );
}
