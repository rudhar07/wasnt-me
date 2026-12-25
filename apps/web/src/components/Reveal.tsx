'use client';

import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { findCard, gameCase, revealSentence, selectionText, type PlayerView, type Selection } from '@wasnt-me/engine';
import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { hindsightLine, nameOf } from '@/lib/events';
import type { TrackedType } from '@/lib/optimistic';
import { playIfOn, useSoundSetting } from '@/lib/sound';
import { FeedbackButton } from './Feedback';
import { Ink, type InkName } from './icons/Ink';
import { Scoreboard } from './Scoreboard';
import { gainsOf } from './score/gains';
import { useAfter } from './score/useAfter';
import { Beckon } from './reveal/Beckon';
import { CaseRecap } from './reveal/CaseRecap';
import { BounceTitle } from './reveal/BounceTitle';
import { Confetti } from './reveal/Confetti';
import { Envelope } from './reveal/Envelope';
import { Hero, type HeroOutcome } from './reveal/Hero';
import { SkipHint } from './reveal/SkipHint';
import { SlideIn } from './reveal/SlideIn';
import { Stamp } from './reveal/Stamp';
import { StatCards } from './reveal/StatCards';
import { StreakStamp } from './reveal/StreakStamp';
import { winStreak } from './reveal/streak';
import { loadCases } from './score/memory';
import { DEAL_AT, DEAL_GAP, FLIP_TIME, revealTimeline, useRevealSequence } from './reveal/useRevealSequence';
import { CardBack } from './moments/CardBack';
import { passText, showText, tableRecords, unansweredWin } from './reveal/evidence';
import { AvatarBadge, isTopDialog, trapTab, useCountdown } from './ui';
import { artFor, CardThumb } from './evidence/EvidenceArt';
import { hasPortrait, SuspectPortrait } from './suspects/SuspectPortrait';
import { CaseReplay } from './replay/CaseReplay';
import { replayReady } from '@/lib/replay';
import { ReactButton } from './reactions/ReactButton';
import { ReactionAnnouncer } from './reactions/ReactionAnnouncer';
import { ReactionFeed } from './reactions/ReactionFeed';

export function Reveal({
  code,
  game,
  room,
  send,
  sending = [],
  onClose,
  clockOffset,
}: {
  code: string;
  game: PlayerView;
  room: RoomView;
  send: (m: ClientMessage) => void;
  /** Moves sent that the server hasn't settled yet (from useRoom). */
  sending?: TrackedType[];
  onClose: () => void;
  clockOffset: number;
}) {
  const c = gameCase(game);
  const answer = game.answer ?? {};
  const result = game.result;
  const meId = game.me?.id ?? null;
  const host = room.members.find((m) => m.isHost);
  const headline =
    result?.reason === 'solved'
      ? c.reveal.headline
      : result?.reason === 'cold'
        ? 'The case went cold.'
        : 'Not enough people left to investigate.';
  const winnerLine =
    result?.reason === 'solved'
      ? result.winner === meId
        ? 'You cracked the case.'
        : `${nameOf(game, result.winner)} cracked the case.`
      : result?.reason === 'cold'
        ? 'Everyone ran out of accusations. Nobody wins this one.'
        : 'The game ended early.';
  const winnerIcon: InkName = result?.reason === 'solved' ? 'trophy' : result?.reason === 'cold' ? 'cold' : 'emptyRoom';
  const winner = result?.reason === 'solved' ? game.players.find((p) => p.id === result.winner) : undefined;
  // The sealed case file opens, the answer cards come out, then the rest of the report slides in.
  const { reached, instant, replay } = useRevealSequence(game.gameId, game.categories.length);
  // Once skipped, everything jumps straight to where it ends up.
  const snap = instant ? { duration: 0 } : undefined;
  const settled = reached('done');
  const [soundOn] = useSoundSetting();
  // "How it was solved": the step-through of the whole case, once every secret is out.
  const [replayOpen, setReplayOpen] = useState(false);
  const canReplay = replayReady(game);
  // Spectators and games nobody won get a shrug; only a player who lost it slumps.
  const outcome: HeroOutcome = result?.winner && result.winner === meId ? 'win' : result?.reason === 'solved' && meId ? 'lose' : 'shrug';
  // The big bouncy shout over the headline.
  // "So close!" only when Hindsight agrees you were close: you could have proven it before the
  // end. A player who never had enough to be sure (or used up every accusation, or whose Hindsight
  // isn't in yet) was simply beaten to it; the shout must not contradict the line under it.
  const iWasOut = !!game.players.find((p) => p.id === meId)?.lockedOut;
  const myHindsight = room.hindsight?.find((h) => h.player === meId);
  const wasClose = !iWasOut && myHindsight?.solvableTurn != null;
  const shout =
    outcome === 'win'
      ? 'Case closed!'
      : outcome === 'lose'
        ? wasClose
          ? 'So close!'
          : 'Beaten to it'
        : result?.reason === 'solved'
          ? 'Case closed!'
          : result?.reason === 'cold'
            ? 'Cold case'
            : 'Case dropped';
  // This game's points by reason, so the scoreboard can float a chip for each one.
  const gains = useMemo(() => gainsOf(game), [game]);
  const played = useMemo(() => ({ winner: result?.winner ?? null }), [result?.winner]);
  // …and starts once its panel has slid into view (straight away if the opening was skipped).
  const scoresGo = useAfter(settled, instant ? 0 : 450);
  const wrong = game.log.flatMap((l) => (l.event.type === 'accused' && !l.event.correct ? [l.event] : []));
  // How the winner got there, in one typed line under their name: the turn it fell, the theories it took.
  const solvedOn = winner ? game.log.find((l) => l.event.type === 'accused' && l.event.correct)?.turn : undefined;
  // A game that ends early because a theory went unanswered says why, in a line, instead of
  // just "Solved it on turn 2".
  const knew = winner ? unansweredWin(game) : null;
  // Back-to-back cases for the same winner in this room (from what this tab saw end, read once:
  // the scoreboard notes this case into it as the report opens).
  const [pastCases] = useState(() => loadCases(code));
  const streak = winner ? winStreak(pastCases, room.gamesPlayed, winner.id, room.scoreboard.find((e) => e.id === winner.id)?.wins ?? 0) : 0;
  const route = winner && knew ? knewLine(nameOf(game, winner.id), knew, winner.id === meId) : winner && solvedOn ? routeLine(game, winner.id, solvedOn, winner.id === meId) : null;

  // The opening's own sounds: each answer card turning over, then the verdict stamp hitting the
  // paper. Once, as it opens; a skip (or a replay, or Fewer animations) plays none of them.
  const flips = revealTimeline(game.categories.length);
  useEffect(() => {
    if (instant) return;
    const t = [...flips.flips.map((at) => at + FLIP_TIME * 0.5), flips.verdict + 0.12].map((at, i, all) =>
      window.setTimeout(() => playIfOn(i === all.length - 1 ? 'stamp' : 'flip'), at * 1000),
    );
    return () => t.forEach((id) => window.clearTimeout(id));
  }, [instant]);

  // The sealed file opens over the answer cards, below Alibi and the headlines. On a short screen
  // (a phone turned sideways, a small phone) that is below the fold: the whole opening would play
  // out of sight behind "Tap to skip". Bring the file up into view as it starts.
  const fileRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (instant) return;
    // A frame later: the dialog taking focus as it opens would cut a smooth scroll short.
    const id = window.requestAnimationFrame(() => fileRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    return () => window.cancelAnimationFrame(id);
    // Once, as the reveal opens; a replay or a skip has nothing to watch.
  }, []);

  // It's a full-screen dialog: take focus when it opens and keep Tab inside it.
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // While the opening plays, a key press only skips it (see useRevealSequence).
  const settledRef = useRef(settled);
  settledRef.current = settled;
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    if (!box.contains(document.activeElement)) box.focus();
    const onKey = (e: KeyboardEvent) => {
      // A dialog opened on top (e.g. feedback) handles its own Tab and Escape.
      if (!isTopDialog(box)) return;
      if (e.key === 'Tab') trapTab(e, box);
      // Escape does what View board does, like every other dialog in the game.
      else if (e.key === 'Escape' && settledRef.current) closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Casting the vote that closes it (or having voted when the last one comes in) swaps the vote
  // buttons for the result, and focus would fall out to the page: send it on to what's next.
  const voteOpen = !!game.vote?.open;
  const wasOpen = useRef(voteOpen);
  const nextRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const closed = wasOpen.current && !voteOpen;
    wasOpen.current = voteOpen;
    if (!closed) return;
    const at = document.activeElement;
    if (at && at !== document.body && ref.current?.contains(at)) return;
    nextRef.current?.focus();
  }, [voteOpen]);

  return (
    <div ref={ref} tabIndex={-1} className="desk fixed inset-0 z-50 overflow-x-hidden overflow-y-auto bg-bg outline-none" role="dialog" aria-modal="true" aria-labelledby="reveal-title" data-testid="reveal">
      {/* Only for the one who cracked it (or a spectator watching it get cracked), never over a loss.
          Once per game, like the rest of the reveal: coming back to it (reload, View board) doesn't rain it again. */}
      {(outcome === 'win' || (result?.reason === 'solved' && !meId)) && reached('verdict') && !replay && <Confetti />}
      <SkipHint show={!settled} />
      {/* The mugshot strip is under this report: reactions show in a corner of it instead. */}
      <ReactionFeed players={game.players} meId={meId} />
      {/* Inside the dialog: a screen reader no longer hears the page's announcer behind it. */}
      <ReactionAnnouncer players={game.players} meId={meId ?? undefined} dialog />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 lg:max-w-5xl lg:px-8 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="flex justify-end gap-2">
          {/* The table can still react over the verdict (the server takes them until the rematch). */}
          {game.me && !game.me.left && (
            <ReactButton onReact={(reaction) => send({ type: 'react', reaction })} className="btn-ghost min-w-11 shrink-0 px-3 text-xs" testId="report-react-button" />
          )}
          <FeedbackButton room={code} className="btn-ghost min-w-11 shrink-0 px-3 text-xs" label={<Ink name="megaphone" size={18} weight="bold" />} />
          <button className="btn-ghost shrink-0 px-3 text-xs" onClick={onClose}>
            View board
          </button>
        </div>
        {/* Alibi takes centre stage: sweats while the file opens, then reacts when the verdict lands. */}
        <div className="-mt-3 flex flex-col items-center text-center">
          <Hero outcome={outcome} landed={reached('verdict')} instant={instant} />
          <p className="mt-3 font-mono text-[11px] tracking-[0.2em] break-words text-accent-text uppercase">
            {c.reveal.reportTitle} · {code}-{room.gamesPlayed}
          </p>
          <BounceTitle
            text={shout}
            show={reached('verdict')}
            replay={replay}
            instant={instant}
            className={`mt-2 text-5xl leading-none sm:text-6xl ${outcome === 'win' ? 'text-accent-text' : outcome === 'lose' ? 'text-ink' : result?.reason === 'solved' ? 'text-accent-text' : 'text-pen'}`}
          />
          {/* The headline gives the answer away, so it waits for the verdict. */}
          <motion.h1
            id="reveal-title"
            className="mt-1 font-display text-2xl leading-tight tracking-wide uppercase sm:text-3xl"
            initial={replay ? false : { opacity: 0, y: 24, scale: 0.8 }}
            animate={reached('verdict') ? { opacity: 1, y: 0, scale: 1 } : undefined}
            transition={snap ?? { type: 'spring', stiffness: 420, damping: 16, delay: 0.1 }}
          >
            {headline}
          </motion.h1>
          {/* The winner's line, with a "CASE CLOSED ×3" stamp on its corner for a winning streak. */}
          <div className="relative mt-3 max-w-full">
            <motion.p
              className={`flex max-w-full -rotate-1 items-center gap-2 bg-panel px-4 py-2 font-mono text-sm shadow-[0_3px_8px_rgb(28_26_23/0.25)] ${
                result?.reason === 'solved' ? 'text-ink' : 'text-muted'
              }`}
              data-testid="winner-line"
              initial={replay ? false : { opacity: 0, y: 24, scale: 0.8 }}
              animate={reached('verdict') ? { opacity: 1, y: 0, scale: 1 } : undefined}
              transition={snap ?? { type: 'spring', stiffness: 420, damping: 16, delay: 0.25 }}
            >
              {winner && <AvatarBadge avatar={winner.avatar} size="sm" />}
              <span className="min-w-0">
                <Ink name={winnerIcon} className="mr-1.5" />
                {winnerLine}
                {streak >= 2 && <span className="sr-only"> That’s {streak} cases in a row.</span>}
              </span>
            </motion.p>
            <StreakStamp count={streak} show={reached('verdict')} instant={instant} soundOn={soundOn} />
          </div>
          {route && (
            <motion.p
              className="mt-2 font-hand text-lg leading-tight text-pen"
              data-testid="winner-route"
              initial={replay ? false : { opacity: 0, y: 12 }}
              animate={reached('verdict') ? { opacity: 1, y: 0 } : undefined}
              transition={snap ?? { duration: 0.3, delay: 0.45 }}
            >
              {route}
            </motion.p>
          )}
        </div>

        {/* The whole table jolts when the stamp comes down. */}
        <motion.div
          ref={fileRef}
          className="relative mx-auto w-full max-w-2xl"
          animate={reached('verdict') ? { x: [0, -16, 14, -10, 6, -3, 0], y: [0, 10, -4, 3, -1, 0, 0], scale: [1, 0.97, 1.01, 1, 1, 1, 1] } : undefined}
          transition={snap ?? { delay: 0.12, duration: 0.5, ease: 'easeOut' }}
        >
          <Envelope show={!reached('dealing')} open={reached('opening')} instant={instant} />
          <Stamp verdict={result?.reason === 'solved' ? 'solved' : result?.reason === 'cold' ? 'cold' : 'dropped'} show={reached('verdict')} settled={settled} instant={instant} />
          <div className={`grid gap-3 ${game.categories.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
            {game.categories.map((catId, i) => {
              const card = answer[catId] ? findCard(c, answer[catId]!) : undefined;
              const label = c.categories.find((k) => k.id === catId)?.label;
              return (
                <motion.div
                  key={catId}
                  className="relative"
                  // Flung out of the file face-down: from low down, small and spinning, landing with a big bounce.
                  initial={replay ? false : { rotate: i % 2 ? 18 : -18, scale: 0.3, y: 110, opacity: 0 }}
                  animate={reached('dealing') ? { rotate: 0, scale: 1, y: 0, opacity: 1 } : undefined}
                  transition={snap ?? { type: 'spring', stiffness: 300, damping: 11, delay: i * DEAL_GAP, opacity: { duration: 0.12, delay: i * DEAL_GAP } }}
                  data-testid={`reveal-${catId}`}
                >
                  {/* …then turned face-up, one after another, each swelling toward you as it goes over. */}
                  <motion.div
                    className="relative h-full [transform-style:preserve-3d]"
                    style={{ transformPerspective: 700 }}
                    initial={replay ? false : { rotateY: 180 }}
                    animate={reached('dealing') ? { rotateY: 0, scale: [1, 1.14, 1] } : undefined}
                    transition={
                      snap ?? {
                        rotateY: { delay: flips.flips[i]! - DEAL_AT, duration: FLIP_TIME, ease: [0.3, 0.7, 0.2, 1] },
                        scale: { delay: flips.flips[i]! - DEAL_AT, duration: FLIP_TIME, times: [0, 0.45, 1], ease: 'easeOut' },
                      }
                    }
                  >
                    <div className="polaroid flex h-full flex-col items-center gap-2 rounded-sm bg-panel p-4 text-center shadow-[0_4px_10px_rgb(28_26_23/0.3)] [backface-visibility:hidden]">
                      <span className="font-mono text-[10px] tracking-widest text-muted uppercase">{label}</span>
                      {card && artFor(catId) === 'polaroid' && hasPortrait(card.id) ? (
                        // The culprit's mugshot reacts to the verdict: caught when the case is cracked,
                        // grinning when they got away with it.
                        <span aria-hidden className="block size-16 overflow-hidden rounded-sm shadow-[inset_0_0_0_1px_rgb(28_26_23/0.16)]">
                          <SuspectPortrait
                            cardId={card.id}
                            mood={!reached('verdict') ? 'neutral' : result?.reason === 'solved' ? 'caught' : 'celebrating'}
                            className="block size-full"
                          />
                        </span>
                      ) : (
                        card && <CardThumb card={card} kind={artFor(catId)} className="size-16" />
                      )}
                      {/* A bracketed part ("(1 PM)") stays on one line: no "Lunch (1" over "PM)". */}
                      <span className="font-hand text-xl leading-tight">{card?.name.replace(/\([^)]*\)/g, (m) => m.replace(/ /g, '\u00a0'))}</span>
                    </div>
                    {/* The back it comes out of the file showing. Never there on a replay (it starts face-up). */}
                    {!replay && <CardBack className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" />}
                  </motion.div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Leaker mode: the vote is the one thing left to do, and the rematch and the points wait on
            it, so it sits right under the answer, not below the whole report. */}
        {game.leakerMode && game.vote && (
          <SlideIn show={settled} instant={replay} className="mx-auto mt-3 w-full max-w-2xl">
            <LeakerVote game={game} room={room} send={send} clockOffset={clockOffset} />
          </SlideIn>
        )}

        {/* The game in numbers: cards that pop in one by one and count up. */}
        {settled && (
          <div className="mx-auto w-full max-w-2xl">
            <StatCards game={game} replay={replay} soundOn={soundOn} />
          </div>
        )}

        {/* How it was solved: every theory round the table, every card shown, and where the answer
            was all along. Waits for the Leaker vote: until then the cards that would give the Leaker away stay hidden. */}
        {settled && (
          <SlideIn show={settled} instant={replay} className="mx-auto w-full max-w-2xl">
            <button
              className="btn-ghost w-full py-3 text-sm disabled:opacity-60"
              onClick={() => setReplayOpen(true)}
              disabled={!canReplay}
              data-testid="open-replay"
            >
              <Ink name="files" size={20} />
              {canReplay ? 'How it was solved · step through the case' : 'Case replay opens after the Leaker vote'}
            </button>
            {canReplay && <CaseReplay open={replayOpen} onClose={() => setReplayOpen(false)} game={game} hindsight={room.hindsight} />}
          </SlideIn>
        )}

        {/* The rest of the report: on a laptop, what happened on the left and the scores with
            Rematch beside it, so the payoff is up without scrolling past the whole story. */}
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <SlideIn show={settled} instant={replay}>
              <section className="folder relative rounded-sm p-4 font-mono text-sm shadow-[0_6px_14px_rgb(28_26_23/0.3)]">
                <p className="text-[11px] tracking-widest text-ink/70 uppercase">{c.reveal.reportTitle} · status: closed</p>
                <p className="mt-2 font-sans text-base leading-snug font-semibold" data-testid="root-cause">
                  <span className="font-bold text-accent-text">{c.reveal.causeLabel}:</span> {revealSentence(c, answer)}
                </p>
                {wrong.length > 0 && (
                  <div className="mt-3 text-xs text-ink/75">
                    <p className="font-bold">Contributing factors (wrong accusations):</p>
                    <ul className="mt-1 list-inside list-disc">
                      {wrong.slice(-5).map((w, i) => (
                        <li key={i}>
                          {nameOf(game, w.player, meId)}: {game.categories.map((k) => findCard(c, w.accusation[k]!)?.short).join(' · ')}
                        </li>
                      ))}
                    </ul>
                    {wrong.length > 5 && <p className="mt-1">…and {wrong.length - 5} more.</p>}
                  </div>
                )}
                <p className="mt-3 text-xs text-ink/75">{c.reveal.footnote}</p>
              </section>
            </SlideIn>

            {/* The story of the case as you saw it: the theory that came closest, and every card that changed hands with you. */}
            <SlideIn show={settled} instant={replay} delay={0.05}>
              <CaseRecap game={game} />
            </SlideIn>

            <SlideIn show={settled} instant={replay} delay={0.2}>
              <section className="paper torn rotate-[0.4deg] p-4" data-testid="hindsight">
                <h2 className="mb-3 font-display text-lg tracking-wide uppercase">Hindsight · when could you have known?</h2>
                {room.hindsight ? (
                  <ul className="flex flex-col gap-2 font-hand text-lg leading-snug text-pen">
                    {room.hindsight.map((h) => {
                      const line = hindsightLine(game, h);
                      return (
                        <li key={h.player} className="flex gap-2">
                          <Ink name={line.icon} size={20} className="mt-0.5" />
                          <span>{line.text}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="animate-pulse font-mono text-xs text-muted">
                    {game.vote?.open ? 'Hindsight appears once the Leaker vote closes…' : 'Replaying everyone’s notes…'}
                  </p>
                )}
              </section>
            </SlideIn>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <SlideIn show={settled} instant={replay} delay={0.3}>
              {/* While the Leaker vote is open this game's points aren't in yet: the sheet tallies
                  the win now and says "pending" where the points go, and they roll in once it closes. */}
              <Scoreboard room={room} start={scoresGo} pending={voteOpen} gains={gains} played={played} />
            </SlideIn>

            <SlideIn show={settled} instant={replay} className="pb-4" delay={0.4}>
              {room.you?.isHost ? (
                <Beckon show={settled} replay={replay} active={!game.vote?.open}>
                  <button
                    ref={(el) => {
                      nextRef.current = el;
                    }}
                    // While the vote is open it's a dashed placeholder, not the red stamp: the thing
                    // to press now is a vote, up under the answer.
                    className={game.vote?.open ? 'btn w-full border border-dashed border-line py-4 text-sm text-muted disabled:opacity-100' : 'btn-primary w-full py-4 text-lg'}
                    disabled={!!game.vote?.open}
                    // Pressed until the lobby arrives, so a second tap can't send it twice.
                    aria-disabled={sending.includes('rematch') || undefined}
                    aria-busy={sending.includes('rematch') || undefined}
                    onClick={() => !sending.includes('rematch') && send({ type: 'rematch' })}
                    data-testid="rematch"
                  >
                    <Ink name={game.vote?.open ? 'vote' : 'rematch'} size={20} className="mr-2" />
                    {game.vote?.open ? 'Rematch opens after the Leaker vote' : 'Rematch'}
                  </button>
                </Beckon>
              ) : (
                <p
                  ref={(el) => {
                    nextRef.current = el;
                  }}
                  tabIndex={-1}
                  className="text-center font-mono text-sm text-muted outline-none"
                >
                  Waiting for {host?.name ?? 'the host'} to start a rematch…
                </p>
              )}
            </SlideIn>
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Nobody could disprove Beep’s theory on turn 2, so Beep knew." */
function knewLine(name: string, { theoryTurn, accusedTurn }: { theoryTurn: number; accusedTurn: number }, mine: boolean): string {
  const line = mine
    ? `Nobody could disprove your theory on turn ${theoryTurn}, so you knew.`
    : `Nobody could disprove ${name}’s theory on turn ${theoryTurn}, so ${name} knew.`;
  return accusedTurn === theoryTurn ? line : `${line} Solved on turn ${accusedTurn}.`;
}

/** "Solved on turn 9, after 3 theories and 1 wrong accusation." */
function routeLine(game: PlayerView, winnerId: string, turn: number, mine: boolean): string {
  let theories = 0;
  let misses = 0;
  for (const { event: e } of game.log) {
    if (e.type === 'theory' && e.player === winnerId) theories += 1;
    if (e.type === 'accused' && e.player === winnerId && !e.correct) misses += 1;
  }
  const parts = [`${theories === 0 ? 'no' : theories} theor${theories === 1 ? 'y' : 'ies'}`];
  if (misses > 0) parts.push(`${misses} wrong accusation${misses === 1 ? '' : 's'}`);
  return `${mine ? 'You solved' : 'Solved'} it on turn ${turn}, after ${parts.join(' and ')}.`;
}

function LeakerVote({ game, room, send, clockOffset }: { game: PlayerView; room: RoomView; send: (m: ClientMessage) => void; clockOffset: number }) {
  const vote = game.vote!;
  const meId = game.me?.id ?? null;
  const secs = useCountdown(vote.open ? vote.deadline : null, clockOffset);
  const c = gameCase(game);
  // Whoever left the room while the vote was open isn't waited for (nor marked as left, so their
  // hand stays hidden): count them only if they voted before going, or "3/4 voted" closes at 3.
  const records = useMemo(() => tableRecords(game), [game]);
  // Left during the vote and came back (`gone`): still not waited for, so not counted either.
  const eligible = game.players.filter(
    (p) => !p.left && (vote.voted.includes(p.id) || (!vote.gone?.includes(p.id) && room.members.some((m) => m.id === p.id))),
  );

  if (vote.open) {
    // Left during the vote and came back: no longer waited for, so there's no vote to cast.
    const canVote = !!game.me && !game.me.left && !vote.gone?.includes(game.me.id);
    return (
      <section className="paper p-4 shadow-[inset_0_4px_0_var(--color-warn)]" data-testid="leaker-vote">
        {/* Says plainly that the game isn't quite over: this vote comes before points and the rematch. */}
        <p className="mb-1 font-mono text-[11px] tracking-widest text-ink/75 uppercase">
          {canVote ? 'Last step · vote before the rematch' : 'Last step · the table votes'}
        </p>
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="panel-title text-warn">
            <Ink name="vote" className="mr-1.5" />
            Who was the Leaker?
          </h2>
          {/* The clock is what makes people hurry: a chip they can't miss, red in the last 10s. */}
          <span
            className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
              (secs ?? 0) <= 10 ? 'border-bad/60 bg-bad/10 text-bad' : 'border-warn/50 bg-warn/10 text-warn'
            }`}
          >
            <Ink name="alarm" className="mr-1" />
            {secs ?? 0}s
          </span>
        </div>
        <p className="mb-3 text-sm text-muted">
          {/* Only for someone who has a vote to cast: a spectator or a leaver scores nothing here. */}
          {canVote && <>{game.me?.isLeaker ? 'You were. Vote for someone else to blend in.' : 'Right guess: +1.'} </>}
          <span className="whitespace-nowrap font-mono text-xs">
            {vote.voted.length}/{eligible.length} voted
          </span>
        </p>
        {canVote ? (
          <>
            {/* The line-up: each suspect's public record as an answerer, so the vote is a deduction. */}
            <p className="mb-3 text-xs text-muted">What the table saw when theories came round. A Leaker’s lie looks just like a “couldn’t disprove”.</p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="The line-up">
              {/* Not anyone who left mid-game: had the Leaker left, there'd be no vote. */}
              {game.players
                .filter((p) => p.id !== meId && !p.left)
                .map((p, i) => {
                  const r = records.get(p.id);
                  const lines = [...passText(r?.passes ?? []), showText(r?.showed ?? 0)].filter((l): l is string => !!l);
                  const picked = vote.mine === p.id;
                  return (
                    <li key={p.id} className={i % 2 ? 'rotate-[1.2deg]' : '-rotate-[1.2deg]'}>
                      <button
                        data-testid={`vote-${p.name}`}
                        aria-pressed={picked}
                        onClick={() => send({ type: 'vote', playerId: p.id })}
                        className={`polaroid press relative flex h-full min-h-12 w-full flex-col items-center gap-1.5 rounded-sm bg-panel px-2 pt-3 pb-3 text-center shadow-[0_4px_10px_rgb(28_26_23/0.3)] ${
                          picked ? 'ring-[3px] ring-accent-text' : ''
                        }`}
                      >
                        <AvatarBadge avatar={p.avatar} />
                        <span className="max-w-full truncate px-[0.2em] font-hand text-xl leading-tight">{p.name}</span>
                        <span className="flex flex-col font-mono text-xs leading-snug text-muted [&>*:nth-child(2)]:mb-0.5" data-testid="suspect-record">
                          {lines.length > 0 ? lines.map((l) => <span key={l}>{l}</span>) : <span>Never had to answer</span>}
                        </span>
                        {picked && (
                          <span className="absolute -top-2 -right-2 rotate-[8deg] rounded-sm border-2 border-accent-text bg-panel px-1.5 py-0.5 font-mono text-xs font-bold tracking-wider text-accent-text uppercase">
                            Your pick
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted">{game.me ? 'You left the game, so you don’t vote.' : 'Spectators don’t vote.'} Results in a moment…</p>
        )}
      </section>
    );
  }

  // Voting closed: reveal the Leaker, their lies, the votes and the points.
  const leaker = game.leaker;
  let theory: Selection | null = null;
  let theorist: string | null = null;
  const lies: Array<{ turn: number; theorist: string | null; theory: Selection | null }> = [];
  for (const entry of game.log) {
    const e = entry.event;
    if (e.type === 'theory') {
      theory = e.theory;
      theorist = e.player;
    }
    if (e.type === 'couldNotDisprove' && e.lie) lies.push({ turn: entry.turn, theorist, theory });
  }
  return (
    <section className="paper p-4 shadow-[inset_0_4px_0_var(--color-warn)]" data-testid="leaker-result">
      <h2 className="panel-title mb-2 text-warn">
        <Ink name="secret" className="mr-1.5" />
        The Leaker
      </h2>
      <p className="text-lg font-bold" data-testid="leaker-name">
        {leaker ? `${nameOf(game, leaker, meId)} ${leaker === meId ? 'were' : 'was'} the Leaker.` : 'Nobody leaked.'}
      </p>
      <ul className="mt-2 flex flex-col gap-1 text-sm text-muted">
        {lies.length === 0 && <li>{leaker === meId ? 'You' : 'They'} never actually lied. Sneaky in a different way.</li>}
        {lies.map((l, i) => (
          <li key={i}>
            <Ink name="lie" className="mr-1" />
            Turn {l.turn}: claimed {leaker === meId ? 'you' : 'they'} couldn’t disprove{' '}
            {l.theorist === meId ? 'your' : `${nameOf(game, l.theorist, meId)}’s`} theory
            {l.theory ? ` (${selectionText(c, game.categories, l.theory)})` : ''}. {leaker === meId ? 'You' : 'They'} could.
          </li>
        ))}
      </ul>
      {vote.votes && Object.keys(vote.votes).length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-sm">
          {Object.entries(vote.votes).map(([voter, suspect]) => (
            <li key={voter}>
              <span className={suspect === leaker ? 'text-ok' : 'text-bad'}>{suspect === leaker ? '✓' : '✗'}</span> {nameOf(game, voter, meId)} voted for {suspect === meId ? 'you' : nameOf(game, suspect, meId)}
            </li>
          ))}
        </ul>
      )}
      {game.scores && (
        <p className="mt-3 font-mono text-xs text-muted">
          Points this game:{' '}
          {game.players
            .filter((p) => (game.scores?.[p.id] ?? 0) > 0)
            .map((p) => `${nameOf(game, p.id, meId)} +${game.scores![p.id]}`)
            .join(' · ') || 'nobody scored'}
        </p>
      )}
    </section>
  );
}
