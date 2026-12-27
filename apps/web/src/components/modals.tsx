'use client';

import { activeCategories, availableActions, categoryOfCard, findCard, gameCase, PIP_TURNS, selectionText, type PlayerView, type Selection } from '@wasnt-me/engine';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { chatTime, clueMessage, logQuestions, senderIcon, type LogQuestion, type LogResult } from '@/lib/clues';
import { nameOf } from '@/lib/events';
import { useFewerAnimations } from '@/lib/motionPref';
import { refuse } from '@/lib/refuse';
import { playIfOn } from '@/lib/sound';
import { HoldStamp } from './gestures/HoldStamp';
import { Burst } from './moments/Burst';
import { DevelopingPolaroid } from './moments/DevelopingPolaroid';
import { FLIP_AT, FlipReveal, LANDED_AT } from './moments/FlipReveal';
import { FlyAway } from './moments/FlyAway';
import { NobodyMoment } from './moments/NobodyMoment';
import { TypedLine } from './moments/TypedLine';
import { CardFace, Modal, useCountdown } from './ui';
import { Ink } from './icons/Ink';
import { CardIcon } from '@/lib/cardIcons';
import { artFor, CardThumb } from './evidence/EvidenceArt';

/**
 * On a phone a long sheet scrolls, so its primary action (or its countdown) stays pinned to the
 * bottom edge instead of waiting below the fold; on wider screens it sits where it is. It reaches
 * over the sheet's side and bottom padding (-mx-4, and the bottom inset as a negative offset and
 * margin) so nothing scrolls past underneath it, in the sheet's own grainy paper.
 */
const PINNED_FOOT =
  'max-sm:sticky max-sm:z-10 max-sm:-mx-4 max-sm:bg-panel max-sm:[background-image:var(--grain)] max-sm:px-4 max-sm:pt-2 max-sm:bottom-[calc(-1*max(1rem,env(safe-area-inset-bottom)))] max-sm:-mb-[max(1rem,env(safe-area-inset-bottom))] max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:shadow-[0_-12px_12px_-10px_rgb(0_0_0/0.6)]';

/**
 * PINNED_FOOT on every screen, for a sheet long enough to scroll on a laptop too (the 16 log
 * questions at 1366x768): Run stays in view instead of below the fold. On wider screens the sheet's
 * padding is 1.25rem, so it reaches over that.
 */
const PINNED_FOOT_ALWAYS = `${PINNED_FOOT} sm:sticky sm:z-10 sm:-mx-5 sm:bg-panel sm:[background-image:var(--grain)] sm:px-5 sm:pt-3 sm:-bottom-5 sm:-mb-5 sm:pb-5 sm:shadow-[0_-12px_12px_-10px_rgb(0_0_0/0.6)]`;

export function DisproveModal({
  open,
  game,
  clockOffset,
  onPick,
  onLie,
  onHide,
}: {
  open: boolean;
  game: PlayerView;
  clockOffset: number;
  /** Return false when the message couldn't be sent, so the pick stays open. */
  onPick: (card: string) => boolean;
  onLie: () => boolean;
  onHide: () => void;
}) {
  const p = game.pending;
  const secs = useCountdown(open && p ? p.deadline : null, clockOffset);
  // Pretending is possible for the first 15s (honest passes in Leaker mode can take that long too).
  const lieSecs = useCountdown(open && p?.canLie ? (p.lieUntil ?? null) : null, clockOffset);
  const [sent, setSent] = useState<string | null>(null);
  // A pick closes the sheet straight away (the shown card is on screen before the server
  // answers). It only comes back if the pick didn't take: refused ("Too late to pretend now"),
  // lost with a dropped socket, or never answered. Then it's a fresh pick.
  // Reset while rendering, not in an effect after it: the sheet stays mounted while shut, and an
  // effect let the first frame of the next request show last time's card flying off as "sending…".
  const request = `${open}:${p?.theorist}:${game.turn.number}`;
  const [seenRequest, setSeenRequest] = useState(request);
  if (request !== seenRequest) {
    setSeenRequest(request);
    if (open) setSent(null);
  }
  if (!open || !p || !game.me) return null;
  const c = gameCase(game);
  const valid = new Set(p.validCards ?? []);
  const theorist = nameOf(game, p.theorist);

  return (
    <Modal open title={
        <>
          <Ink name="card" className="mr-1.5" /> Disprove this
        </>
      } labelledBy="disprove-title" onClose={onHide}>
      <div data-testid="disprove-modal" className="flex flex-col gap-3">
        <p className="font-ui rounded-lg border border-line bg-panel-2 p-3 text-sm">
          <span className="text-muted">{theorist}’s theory:</span>{' '}
          <span className="font-semibold">{selectionText(c, game.categories, p.theory)}</span>
        </p>
        {p.auto ? (
          <p className="font-ui text-sm text-warn">Only one of your cards matches, so it’ll be shown automatically.</p>
        ) : (
          <p className="font-ui text-sm text-muted">Pick one card to show {theorist}. Everyone else only sees that you showed a card.</p>
        )}
        {/* The cards you can show come first, so a long hand never pushes them below the fold. */}
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[...game.me.hand].sort((a, b) => Number(valid.has(b)) - Number(valid.has(a))).map((id, i) => {
            const card = findCard(c, id)!;
            const ok = valid.has(id);
            return (
              <motion.li
                key={id}
                initial={{ opacity: 0, y: 8 }}
                // Once a card is picked, the rest of the hand fades back.
                animate={{ opacity: sent && sent !== id ? 0.35 : 1, y: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut', delay: sent ? 0 : Math.min(i, 6) * 0.04 }}
                className="relative"
              >
                {/* A copy of the picked card flies off toward the theorist; the real button stays put. */}
                {sent === id && (
                  <FlyAway>
                    <CardFace card={card} compact />
                  </FlyAway>
                )}
                <button
                  data-testid={`disprove-${id}`}
                  // The picked card stays focusable (aria-disabled) so focus doesn't drop to the page.
                  disabled={!ok || (!!sent && sent !== id)}
                  aria-disabled={sent === id || undefined}
                  onClick={() => {
                    if (sent) return;
                    if (onPick(id)) setSent(id);
                  }}
                  className={`press flex w-full items-center justify-between gap-2 rounded-lg border px-3 text-left ${
                    ok ? 'min-h-14 border-accent bg-accent/10 hover:bg-accent/20' : 'min-h-11 border-line bg-panel-2 opacity-40 sm:min-h-14'
                  } ${sent === id ? 'ring-2 ring-accent' : ''}`}
                >
                  <CardFace card={card} compact />
                  <span
                    className={`shrink-0 font-mono text-[10px] tracking-widest uppercase ${
                      ok ? 'rounded-sm border border-accent-text/70 px-1.5 py-0.5 font-bold text-accent-text' : 'text-muted'
                    }`}
                  >
                    {ok ? (sent === id ? 'sending…' : 'show') : 'not named'}
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ul>
        {p.canLie && (lieSecs === null || lieSecs > 0 || sent === 'lie') && (
          <button
            data-testid="disprove-lie"
            disabled={!!sent && sent !== 'lie'}
            aria-disabled={sent === 'lie' || undefined}
            onClick={() => {
              if (sent) return;
              if (onLie()) setSent('lie');
            }}
            className={`press flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-dashed border-warn/70 bg-warn/10 px-3 text-left text-sm text-warn transition-opacity duration-200 ${
              sent && sent !== 'lie' ? 'opacity-35' : ''
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Ink name="lie" /> Pretend you can’t disprove
            </span>
            <span className="font-mono text-[10px]">
              {game.me.leaksLeft} lie{game.me.leaksLeft === 1 ? '' : 's'} left{lieSecs !== null ? ` · closes in ${lieSecs}s` : ''} · only you see this
            </span>
          </button>
        )}
        {/* The last few seconds glow and pulse so a slow picker notices time running out.
            Not a live region: it ticks every second, which would flood a screen reader. */}
        <p
          className={`${PINNED_FOOT} text-center font-mono text-xs transition-colors ${
            !sent && secs !== null && secs <= 5 ? 'font-bold text-warn motion-safe:animate-pulse' : 'text-muted'
          }`}
        >
          {p.auto ? (
            `Showing in ${secs ?? 0}s…`
          ) : (
            <>
              <Ink name="alarm" className="mr-1" />
              {`${secs ?? 0}s left. If time runs out, a random matching card is shown.`}
            </>
          )}
        </p>
        {/* Spoken once: the text stays the same for the whole last-five-seconds window. */}
        <span className="sr-only" aria-live="polite">
          {!p.auto && !sent && secs !== null && secs <= 5 && secs > 0
            ? 'About 5 seconds left. A random matching card will be shown if you don’t pick.'
            : ''}
        </span>
      </div>
    </Modal>
  );
}

export function ShownModal({ open, game, onClose }: { open: boolean; game: PlayerView; onClose: () => void }) {
  const lt = game.lastTheory;
  if (!open || !lt) return null;
  const c = gameCase(game);
  const card = lt.card ? findCard(c, lt.card) : undefined;
  return (
    <Modal open title={
        <>
          <Ink name={lt.disprover ? 'card' : 'nobody'} className="mr-1.5" />
          {lt.disprover ? `${nameOf(game, lt.disprover)} showed you` : 'Nobody could disprove it'}
        </>
      } labelledBy="shown-title" onClose={onClose}>
      <div className="flex flex-col gap-4" data-testid="shown-modal">
        {card ? (
          // Arrives face-down, then turns over. Its tint is mixed into a solid fill so the ring bursting
          // out behind it stays behind it, instead of showing through across the card name.
          <FlipReveal className="flex items-center justify-center gap-3 rounded-xl border-2 border-accent bg-[color-mix(in_srgb,var(--color-accent)_10%,var(--color-panel))] p-6">
            <motion.span
              className="flex"
              aria-hidden
              initial={{ scale: 0.4, rotate: -15 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 14, delay: FLIP_AT + 0.2 }}
            >
              {/* Shown to you alone: an instant photo that develops in your hands once it's face-up. */}
              <DevelopingPolaroid delay={LANDED_AT}>
                <CardThumb card={card} kind={artFor(categoryOfCard(c, card.id))} className="size-16" />
              </DevelopingPolaroid>
            </motion.span>
            <span id="shown-what" className="text-xl font-bold" data-testid="shown-card">
              {card.name}
            </span>
          </FlipReveal>
        ) : (
          <NobodyMoment cards={game.categories.flatMap((cat) => findCard(c, lt.theory[cat] ?? '') ?? [])}>
            <p id="shown-what" className="text-sm text-muted">
              {game.leakerMode && !game.me?.isLeaker ? (
                <>
                  Nobody said they could disprove {selectionText(c, game.categories, lt.theory)}. The Leaker may be lying, so either it’s the
                  answer, the cards are in your own hand or face-up, or the Leaker is hiding one.
                </>
              ) : (
                <>
                  Nobody else holds any of {selectionText(c, game.categories, lt.theory)}. Either it’s the answer, or the cards are in your own
                  hand or face-up.
                </>
              )}
            </p>
          </NobodyMoment>
        )}
        {card && game.settings.notebookMode !== 'detective' && <p className="font-ui text-xs text-muted">Marked in your notebook.</p>}
        {card && game.settings.notebookMode === 'detective' && <p className="font-ui text-xs text-muted">Detective mode: write it down in your notebook!</p>}
        {/* Focus lands here, so the card (or the nobody note) is read out as its description. */}
        <button className="btn-primary" onClick={onClose} autoFocus aria-describedby="shown-what">
          Got it
        </button>
      </div>
    </Modal>
  );
}

const stepSlide: Variants = {
  enter: (dir: number) => ({ x: 28 * dir, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: { duration: 0.18, ease: 'easeOut' } },
  exit: (dir: number) => ({ x: -28 * dir, opacity: 0, transition: { duration: 0.12, ease: 'easeIn' } }),
};

type AccuseProps = {
  open: boolean;
  game: PlayerView;
  initial: Selection;
  accusationsLeft: number;
  /** Server time minus this device's clock, as the turn deadline is in server time. */
  clockOffset: number;
  onClose: () => void;
  /** Return false when the accusation couldn't be sent (socket down), so the dialog stays open to try again. */
  onConfirm: (s: Selection) => boolean;
  /** Cards the player's notebook has crossed out of the answer (its Answer? column reads ✗). */
  ruledOut?: ReadonlySet<string>;
};

/** What the player already knows rules a card out: they hold it, it's face-up, or their notebook crossed it off. */
type Known = 'yours' | 'faceup' | 'ruledout';

function knownAbout(game: PlayerView, ruledOut: ReadonlySet<string> | undefined, card: string): Known | null {
  if (game.me?.hand.includes(card)) return 'yours';
  if (game.faceUp.includes(card) || game.players.some((p) => p.revealedHand?.includes(card))) return 'faceup';
  if (ruledOut?.has(card)) return 'ruledout';
  return null;
}

const KNOWN_TAG: Record<Known, { text: string; spoken: string }> = {
  yours: { text: 'Yours', spoken: 'yours' },
  faceup: { text: 'Face-up', spoken: 'face-up' },
  ruledout: { text: 'Crossed off', spoken: 'crossed off in your notebook' },
};

/** "A", "A and B", "A, B and C". */
function andList(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** This close to the end of the turn, a stamped accusation goes out at once (with room for a clock a little off the server's). */
const LAST_MOMENT_MS = 2000;

export function AccuseModal(props: AccuseProps) {
  // Mounted fresh on every open: kept mounted, the first frame after reopening showed the last
  // accusation's "This is final." folder (and its Back button took focus) before resetting.
  return props.open ? <AccuseDialog {...props} /> : null;
}

function AccuseDialog({ game, initial, accusationsLeft, clockOffset, onClose, onConfirm, ruledOut }: AccuseProps) {
  const [sel, setSel] = useState<Selection>(initial);
  const [step, setStep] = useState<'pick' | 'confirm'>('pick');
  // The rubber stamp has landed on the folder (a held stamp waits a beat so you see it land). It's
  // final from then on: Escape or ✕ in that beat closed the dialog as if it had been called off,
  // and the accusation went out all the same.
  const [stamped, setStamped] = useState(false);
  // Bumped when an accusation couldn't go out: a fresh stamp (a fired one never fires again).
  const [tries, setTries] = useState(0);
  // The beat between the stamp landing and the accusation going out: called off if the dialog
  // closes first (the turn ran out, or the game ended), so nothing goes out after it.
  const stampTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(stampTimer.current), []);
  const confirm = () => {
    if (onConfirm(sel)) return;
    setStamped(false);
    setTries((n) => n + 1);
  };
  const fewer = useFewerAnimations();
  const c = gameCase(game);
  const cats = activeCategories(c, game.settings);
  const complete = cats.every((cat) => sel[cat.id]);
  const unpicked = cats.filter((cat) => !sel[cat.id]);
  const missing = unpicked.length;
  const missingNames = unpicked.map((cat) => cat.label.toLowerCase()).join(', ');
  // The last accusation never earns a PIP: a wrong one locks you out instead.
  const lastChance = accusationsLeft === 1;
  // This exact combination was already accused and was wrong: it can't be the answer.
  const knownWrong = complete ? wrongAccusation(game, sel) : null;
  // Picked cards the player already knows can't be the answer, by how they know it.
  const knownPicks: Record<Known, string[]> = { yours: [], faceup: [], ruledout: [] };
  for (const cat of cats) {
    const card = cat.cards.find((k) => k.id === sel[cat.id]);
    const known = card && knownAbout(game, ruledOut, card.id);
    if (card && known) knownPicks[known].push(card.name);
  }
  const knownLines = [
    knownPicks.yours.length > 0 && `You hold ${andList(knownPicks.yours)}, so this can’t be the answer.`,
    knownPicks.faceup.length > 0 &&
      `${andList(knownPicks.faceup)} ${knownPicks.faceup.length > 1 ? 'are' : 'is'} face-up on the table, so this can’t be the answer.`,
    knownPicks.ruledout.length > 0 && `Your notebook has ${andList(knownPicks.ruledout)} crossed off.`,
  ].filter((l): l is string => !!l);
  const sticky = '-rotate-1 bg-sticky px-2 py-1 text-center font-hand text-base leading-tight text-ink shadow-[0_2px_3px_rgb(28_26_23/0.25)]';
  const warning = (knownWrong || knownLines.length > 0) && (
    <div className="flex flex-col gap-2">
      {knownLines.length > 0 && (
        <p className={sticky} data-testid="accuse-known">
          <Ink name="warning" className="mr-1" />
          {knownLines.join(' ')}
        </p>
      )}
      {knownWrong && (
        <p className={sticky} data-testid="repeat-accusation">
          <Ink name="warning" className="mr-1" />
          {knownWrong.player === game.me?.id ? 'You' : nameOf(game, knownWrong.player)} accused exactly this on turn {knownWrong.turn}, and
          it was wrong. It can’t be the answer.
        </p>
      )}
    </div>
  );
  // Forward to confirm slides in from the right; back to pick slides in from the left.
  const dir = step === 'confirm' ? 1 : -1;

  return (
    <Modal open title={
        <>
          <Ink name={step === 'pick' ? 'point' : 'warning'} className="mr-1.5" />
          {step === 'pick' ? 'Accuse' : 'This is final.'}
        </>
      } labelledBy="accuse-title" onClose={() => !stamped && onClose()} wide>
      {/* Clip sideways so the slide doesn't flash a horizontal scrollbar; padding keeps focus rings visible. */}
      <div data-testid="accuse-modal" className="-mx-4 overflow-x-clip px-4">
        {/* mode="wait": the old step leaves before the new one mounts, so its autoFocus button takes focus
            and there are never two copies of a button on screen. */}
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          {step === 'pick' ? (
            <motion.div key="pick" custom={dir} variants={stepSlide} initial="enter" animate="center" exit="exit" className="flex flex-col gap-4">
              {/* The stakes before the picking, not only on the last step. */}
              <p className="font-ui -mt-1 text-sm text-muted" data-testid="accuse-stakes">
                Name one of each. Right wins the case;{' '}
                <span className="font-semibold text-bad">{lastChance ? 'wrong and you’re out of accusations' : `wrong puts you on a PIP (Performance Improvement Plan): you skip your next ${PIP_TURNS} turns`}</span>.{' '}
                <span className="whitespace-nowrap">
                  <span className="font-bold text-ink">{accusationsLeft}</span> left.
                </span>
              </p>
              {/* On a laptop the groups sit two by two, so the whole pick fits without scrolling. */}
              <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-x-5">
                {cats.map((cat) => (
                  <fieldset key={cat.id} className="min-w-0">
                    <legend className="panel-title mb-1.5">{cat.label}</legend>
                    <div className="grid grid-cols-3 gap-1.5">
                      {/* Cards still in the running first; the ones you know are out follow, struck and tagged. */}
                      {sortKnownLast(cat.cards, (id) => knownAbout(game, ruledOut, id)).map(({ card, known }) => {
                        const on = sel[cat.id] === card.id;
                        return (
                          <button
                            key={card.id}
                            data-testid={`accuse-${card.id}`}
                            data-known={known ?? undefined}
                            aria-pressed={on}
                            onClick={() => setSel({ ...sel, [cat.id]: card.id })}
                            className={`press flex min-h-11 items-center gap-1 rounded-md px-2 py-1 text-left text-[11px] leading-tight ${
                              known
                                ? // Already out: sunk into the desk, dashed and muted, its icon crossed and its name struck,
                                  // with a tag saying why. Still pickable (a notebook mark can be wrong).
                                  on
                                  ? 'border-2 border-bad bg-bad/10 text-ink'
                                  : 'border border-dashed border-line bg-bg text-muted'
                                : on
                                  ? 'border border-accent bg-accent/15'
                                  : 'border border-line bg-panel-2'
                            }`}
                          >
                            <span className={`relative flex shrink-0 ${known ? 'p-0.5' : ''}`}>
                              <CardIcon cardId={card.id} size={14} className={known ? 'opacity-60' : undefined} />
                              {known && <span aria-hidden className="marker-x" />}
                            </span>
                            <span className="flex min-w-0 flex-col items-start gap-0.5">
                              <span className={known ? 'line-through decoration-accent-text decoration-2' : undefined}>{card.short}</span>
                              {known && (
                                <span className="rounded-sm border border-current px-1 font-mono text-[10px] leading-tight tracking-wide uppercase">
                                  <span className="sr-only">, </span>
                                  <span aria-hidden>{KNOWN_TAG[known].text}</span>
                                  <span className="sr-only">{KNOWN_TAG[known].spoken}</span>
                                </span>
                              )}
                            </span>
                            {on && (
                              <motion.span
                                aria-hidden
                                className="ml-auto flex text-accent-text"
                                initial={{ scale: 0, rotate: -30 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{ type: 'spring', stiffness: 700, damping: 15 }}
                              >
                                {/* A known-out pick gets a warning sign, not a tick: the note below says why. */}
                                {known ? <Ink name="warning" /> : '✓'}
                              </motion.span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
              <div className={`flex flex-col gap-1.5 ${PINNED_FOOT}`}>
                {/* In the pinned foot, so picking a card you know is out shows why at once, even on a
                    phone scrolled up to the Who row. */}
                <div role="status" className="empty:-mb-1.5">
                  {warning}
                </div>
                {/* autoFocus here and on Back: switching steps swaps the buttons, so focus would drop to the page. */}
                {/* A row still empty: greyed out, but a tap shakes it (and the line saying what's missing). */}
                <button
                  className="btn-danger"
                  data-off={!complete || undefined}
                  aria-disabled={!complete}
                  onClick={(e) => {
                    if (complete) return setStep('confirm');
                    refuse(e.currentTarget);
                    refuse(document.getElementById('accuse-left'));
                  }}
                  autoFocus
                  aria-describedby="accuse-left"
                >
                  Next
                </button>
                <p id="accuse-left" className="text-center font-mono text-[11px] text-muted">
                  {complete ? 'Nothing is sent yet: you check it on the next step.' : `Pick ${missing} more: ${missingNames}.`}
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div key="confirm" custom={dir} variants={stepSlide} initial="enter" animate="center" exit="exit" className="mx-auto flex w-full max-w-lg flex-col gap-4">
              {/* The accusation in a manila folder; it gives one nervous shudder as it slides in (the
                  point of no return), and the stamp lands on it. */}
              <motion.div
                className="relative"
                initial={false}
                animate={stamped && !fewer ? { x: [0, -7, 6, -4, 2, 0], y: [0, 3, -2, 1, 0, 0] } : { x: 0, y: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              >
                <motion.p
                  className="folder relative rotate-[-1deg] rounded-sm p-4 pt-5 text-center text-lg font-bold shadow-[0_6px_14px_rgba(0,0,0,0.5)]"
                  initial={{ x: 0, rotate: -1 }}
                  animate={{ x: [0, -3, 3, -2, 1, 0], rotate: [-1, -2, 0, -1.5, -1, -1] }}
                  transition={{ duration: 0.35, ease: 'easeInOut', delay: 0.2 }}
                >
                  {selectionText(c, game.categories, sel)}
                </motion.p>
                <AnimatePresence>
                  {stamped && (
                    <motion.span
                      aria-hidden
                      className="stamp pointer-events-none absolute top-1/2 left-1/2 rounded-sm border-4 border-accent-text bg-transparent px-3 py-1 font-display text-3xl tracking-wider text-accent-text uppercase"
                      style={{ x: '-50%', y: '-50%' }}
                      initial={fewer ? { opacity: 0.85, rotate: -12 } : { opacity: 0, scale: 2.4, rotate: -24 }}
                      animate={{ opacity: 0.85, scale: 1, rotate: -12 }}
                      transition={{ type: 'spring', stiffness: 700, damping: 26 }}
                    >
                      Accused
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
              {warning}
              {/* What happens next, the bad outcome as loud as the good one. */}
              <ul className="font-ui flex flex-col gap-1.5 text-sm" data-testid="accuse-consequences">
                <li className="flex gap-2 rounded-md border border-ok/40 px-2.5 py-1.5">
                  <Ink name="check" className="mt-0.5 shrink-0 text-ok" />
                  <span>
                    <b>Right:</b> you win the case.
                  </span>
                </li>
                <li className="flex gap-2 rounded-md border border-bad/60 bg-bad/10 px-2.5 py-1.5">
                  <Ink name="wrong" className="mt-0.5 shrink-0 text-bad" />
                  <span>
                    <b>Wrong:</b>{' '}
                    {lastChance
                      ? 'everyone sees your accusation and you’re out: no more accusations this case, only disproving.'
                      : `everyone sees your accusation and you’re put on a PIP: you skip ${PIP_TURNS} turns.`}
                  </span>
                </li>
              </ul>
              <p className="font-ui flex items-center justify-center gap-1.5 text-xs text-muted">
                <Ink name="lock" />
                {lastChance ? (
                  <span>
                    This is your <b className="text-ink">last</b> accusation.
                  </span>
                ) : (
                  <span>
                    <b className="text-ink">{accusationsLeft}</b> accusations left, this one included.
                  </span>
                )}
              </p>
              <div className="flex items-center justify-between gap-3">
                <button className="btn-ghost flex-1" onClick={() => setStep('pick')} autoFocus disabled={stamped}>
                  Back
                </button>
                {/* Hold to stamp (mouse, touch, pen, Enter/Space); a plain click sends nothing. The stamp
                    buzzes itself as it starts inking and as it fires. */}
                <HoldStamp
                  key={tries}
                  // A fresh stamp takes the place of the one just pressed: it takes its focus too.
                  autoFocus={tries > 0}
                  label="Accuse"
                  hint="Hold to stamp"
                  testId="confirm-accuse"
                  onFire={(held) => {
                    if (!held) return confirm();
                    setStamped(true);
                    // Heard as it lands: a game-ending accusation goes straight to the reveal, so
                    // this is the only stamp it gets.
                    playIfOn('stamp');
                    // With the turn clock about to run out there's no beat to spare: send it now, or
                    // a stamp that landed in time reaches the server too late to count.
                    const left = game.turn.deadline === null ? Infinity : game.turn.deadline - (Date.now() + clockOffset);
                    if (left < LAST_MOMENT_MS) confirm();
                    else stampTimer.current = window.setTimeout(confirm, fewer ? 250 : 480);
                  }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
}

/** A category's cards with what you know about each, the ones still in the running first (otherwise in board order). */
function sortKnownLast<C extends { id: string }>(cards: readonly C[], know: (id: string) => Known | null): { card: C; known: Known | null }[] {
  const all = cards.map((card) => ({ card, known: know(card.id) }));
  return [...all.filter((x) => !x.known), ...all.filter((x) => x.known)];
}

/** The latest wrong accusation of exactly this combination (anyone's: they're public), if any. */
function wrongAccusation(game: PlayerView, sel: Selection): { player: string; turn: number } | null {
  for (let i = game.log.length - 1; i >= 0; i--) {
    const { event: e, turn } = game.log[i]!;
    if (e.type === 'accused' && !e.correct && game.categories.every((cat) => e.accusation[cat] === sel[cat])) {
      return { player: e.player, turn };
    }
  }
  return null;
}

export function RunLogsModal({
  open,
  game,
  logsLeft,
  onClose,
  onRun,
  ruledOut,
  provenOut,
}: {
  open: boolean;
  game: PlayerView;
  logsLeft: number;
  onClose: () => void;
  onRun: (category: string, attr: string) => void;
  /** Cards the player's notebook has crossed out of the answer, struck in each question's YES list. */
  ruledOut?: ReadonlySet<string>;
  /** Cards the game itself shows aren't the answer (the notebook's own marks, never the player's). */
  provenOut?: ReadonlySet<string>;
}) {
  const [pick, setPick] = useState<LogQuestion | null>(null);
  // Reset while rendering (see DisproveModal): no frame of last time's question picked.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setPick(null);
  }
  if (!open) return null;
  const questions = logQuestions(game);
  const c = gameCase(game);
  // The case file is public: which cards a YES would cover, so the answer means something without
  // knowing each card's hidden traits.
  const catCards = (q: LogQuestion) => c.categories.find((k) => k.id === q.category)?.cards ?? [];
  const yesCards = (q: LogQuestion) => catCards(q).filter((card) => card.attrs[q.attr]);
  const isOut = (id: string) => !!(ruledOut?.has(id) || game.me?.hand.includes(id) || game.faceUp.includes(id));
  const isProven = (id: string) => !!(provenOut?.has(id) || game.me?.hand.includes(id) || game.faceUp.includes(id));
  // A question whose answer the game has already given the player: every YES card out means NO,
  // every other card out means YES. Still selectable, but listed last and labelled as pointless.
  // Only from what's proven, never a mark of the player's own: a wrong cross-out would have it
  // say "You already know: NO" to a question whose real answer is YES.
  const known = (q: LogQuestion): boolean | null => {
    const cards = catCards(q);
    if (cards.every((card) => isProven(card.id))) return null;
    if (cards.filter((card) => card.attrs[q.attr]).every((card) => isProven(card.id))) return false;
    if (cards.filter((card) => !card.attrs[q.attr]).every((card) => isProven(card.id))) return true;
    return null;
  };
  const groups = [...new Set(questions.map((q) => q.category))].map((category) => {
    const qs = questions.filter((q) => q.category === category).map((q) => ({ q, known: known(q) }));
    return { category, label: qs[0]!.q.categoryLabel, questions: [...qs.filter((x) => x.known === null), ...qs.filter((x) => x.known !== null)] };
  });
  return (
    <Modal open title={
        <>
          <Ink name="logs" className="mr-1.5" /> Run the logs
        </>
      } labelledBy="logs-title" onClose={onClose} wide>
      <div className="flex flex-col gap-3" data-testid="logs-modal">
        <p className="font-ui text-sm text-muted">
          Ask the server one yes/no question about what really happened. Only you see the answer.{' '}
          <span className="font-semibold text-ink">It ends your turn.</span>{' '}
          <span className="whitespace-nowrap">
            <span className="font-semibold text-ink">{logsLeft}</span> left this game.
          </span>
        </p>
        {/* One group per category (two side by side on a laptop), so the longer list stays easy to scan. */}
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map((g) => (
            <section key={g.category} aria-labelledby={`logs-cat-${g.category}`} className="flex flex-col gap-1.5">
              <h3 id={`logs-cat-${g.category}`} className="font-mono text-[10px] tracking-widest text-muted uppercase">
                {g.label}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {g.questions.map(({ q, known: answer }) => {
                  const on = pick?.category === q.category && pick.attr === q.attr;
                  return (
                    <li key={`${q.category}.${q.attr}`}>
                      <button
                        data-testid={`logs-q-${q.category}-${q.attr}`}
                        aria-pressed={on}
                        onClick={() => setPick(q)}
                        className={`press flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left font-mono text-xs ${
                          on ? 'border-accent bg-accent/15' : answer !== null ? 'border-dashed border-line bg-panel hover:border-muted' : 'border-line bg-panel-2 hover:border-muted'
                        }`}
                      >
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className={answer !== null && !on ? 'text-muted' : undefined}>{q.question}</span>
                          {answer !== null && (
                            <span className="font-ui text-[11px] font-semibold text-ink" data-testid={`logs-known-${q.category}-${q.attr}`}>
                              You already know: {answer ? 'YES' : 'NO'}
                            </span>
                          )}
                          <span className="font-ui text-[11px] leading-snug text-muted" data-testid={`logs-yes-${q.category}-${q.attr}`}>
                            <span className="font-semibold text-ink">YES</span> ({q.label}) means one of:{' '}
                            {yesCards(q).map((card, i, all) => {
                              const out = isOut(card.id);
                              return (
                                <span key={card.id}>
                                  <span className={out ? 'line-through decoration-accent-text decoration-2' : undefined}>{card.short}</span>
                                  {out && <span className="sr-only"> (ruled out)</span>}
                                  {i < all.length - 1 ? ', ' : ''}
                                </span>
                              );
                            })}
                          </span>
                        </span>
                        {on && (
                          <motion.span
                            aria-hidden
                            className="text-accent-text"
                            initial={{ scale: 0, rotate: -30 }}
                            animate={{ scale: 1, rotate: 0 }}
                            transition={{ type: 'spring', stiffness: 700, damping: 15 }}
                          >
                            ✓
                          </motion.span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        {/* The primary action gets the room: on a phone its label no longer wraps onto two lines. */}
        <div className={`flex flex-col gap-2 ${PINNED_FOOT_ALWAYS}`}>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={onClose}>
              Cancel
            </button>
            <button
              className="btn-primary flex-[2] whitespace-nowrap"
              data-off={!pick || undefined}
              aria-disabled={!pick}
              aria-describedby={pick ? undefined : 'logs-pick-first'}
              data-testid="logs-run"
              onClick={(e) => {
                if (pick) return onRun(pick.category, pick.attr);
                refuse(e.currentTarget);
                refuse(document.getElementById('logs-pick-first'));
              }}
            >
              Run query (ends turn)
            </button>
          </div>
          {!pick && (
            <p id="logs-pick-first" className="-mt-1 text-center font-mono text-[11px] text-muted">
              Pick a question first.
            </p>
          )}
          {pick && known(pick) !== null && (
            <p className="-mt-1 text-center font-mono text-[11px] text-muted" data-testid="logs-known-warning">
              Your hand and the cards you’ve seen already answer this one: it would waste your turn.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}

/** When the logs start typing their answer (seconds after the dialog opens). */
const TYPE_AT = 0.25;

export function LogResultModal({ result, onClose }: { result: LogResult | null; onClose: () => void }) {
  if (!result) return null;
  // Keyed by the query, so a new answer types out afresh.
  return <LogResultSheet key={result.seq} result={result} onClose={onClose} />;
}

function LogResultSheet({ result, onClose }: { result: LogResult; onClose: () => void }) {
  const fewer = useFewerAnimations();
  // The answer types out first; the verdict is stamped once the line is done.
  const [typed, setTyped] = useState(false);
  const stamp = typed && !fewer;
  return (
    <Modal open title={
        <>
          <Ink name="logs" className="mr-1.5" /> Logs say…
        </>
      } labelledBy="logres-title" onClose={onClose}>
      <div className="flex flex-col gap-4 font-mono" data-testid="logs-result">
        <p className="text-sm text-muted">$ query “{result.question}”</p>
        {/* Screen readers get the whole answer at once; the letters typing out are for the eye. */}
        <p id="logres-detail" className="sr-only" aria-live="polite">
          {result.detail}
        </p>
        <TypedLine
          text={`> ${result.detail}`}
          delay={TYPE_AT}
          className="min-h-[2lh] text-[15px] leading-snug text-ink"
          onDone={() => {
            setTyped(true);
            // The bell at the end of the line.
            playIfOn('ding');
          }}
        />
        {/* The page jolts when the stamp lands. Clipped sideways so the big stamp never flashes a scrollbar. */}
        <motion.div
          className="relative overflow-x-clip py-1"
          initial={{ x: 0, y: 0 }}
          animate={stamp ? { x: [0, -4, 4, -2, 1, 0], y: [0, 2, -1, 1, 0, 0] } : { x: 0, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut', delay: STAMP_AFTER + 0.2 }}
        >
          {/* A puff of ink rings out from under the stamp. */}
          {stamp && <Burst delay={STAMP_AFTER + 0.17} color={result.answer ? 'var(--color-ok)' : 'var(--color-bad)'} />}
          {/* Stamped down like a verdict: drops in big from above the page and slams flat, a little crooked.
              In the page (and read out) from the start; it only shows once the line is typed. */}
          <motion.p
            id="logres-answer"
            initial={{ scale: 2.4, rotate: -14, opacity: 0 }}
            animate={typed ? { scale: 1, rotate: -3, opacity: 1 } : { scale: 2.4, rotate: -14, opacity: 0 }}
            transition={fewer ? { duration: 0 } : { duration: 0.2, ease: [0.5, 0, 0.9, 0.6], delay: STAMP_AFTER }}
            className={`mx-auto w-fit rounded-xl border-4 border-double px-8 py-4 text-center text-3xl font-black tracking-widest uppercase ${
              result.answer ? 'border-ok text-ok' : 'border-bad text-bad'
            }`}
          >
            {result.answer ? 'YES' : 'NO'}
            <span aria-hidden> {result.answer ? '✓' : '✗'}</span>
          </motion.p>
        </motion.div>
        <p className="font-ui text-xs text-muted">Saved under “Your log queries” in the Hand tab. Nobody else saw the question or the answer.</p>
        {/* Focus lands here, so the answer is read out with it. */}
        <button className="btn-primary" onClick={onClose} autoFocus aria-describedby="logres-answer logres-detail">
          Got it
        </button>
      </div>
    </Modal>
  );
}

/** A beat between the bell and the stamp coming down (seconds). */
const STAMP_AFTER = 0.12;

export function InboxModal({ open, game, onClose }: { open: boolean; game: PlayerView; onClose: () => void }) {
  // The game can end with the briefing still up (players left): the report takes over, not stale tips on top of it.
  if (!open || game.phase === 'GAME_OVER' || !game.me || (game.me.clues.length === 0 && !game.leakerMode)) return null;
  const n = game.me.clues.length;
  // The briefing can be up while a card is owed (it holds the disprove sheet off while there's
  // time): say who's waiting, so the clock running on them isn't a surprise.
  const asker = availableActions(game).disprove && game.pending ? nameOf(game, game.pending.theorist, game.me.id) : null;
  return (
    <Modal open title={
        <>
          <Ink name={game.me.isLeaker ? 'secret' : 'envelope'} className="mr-1.5" />
          {game.me.isLeaker ? 'Psst. You’re the Leaker.' : `${n} new message${n === 1 ? '' : 's'}`}
        </>
      } labelledBy="inbox-title" onClose={onClose}>
      <div className="flex flex-col gap-3" data-testid="inbox">
        {asker && (
          <p className="font-ui flex items-center gap-2 rounded-lg border-2 border-accent bg-accent/10 px-3 py-2 text-sm font-semibold text-ink" data-testid="inbox-asker">
            <Ink name="card" className="shrink-0" />
            {game.pending?.auto && !game.pending.canLie
              ? `${asker} asked about a card you hold. It’s the only match, so it goes to them by itself.`
              : `${asker} is waiting for you to show a card.`}
          </p>
        )}
        {game.me.isLeaker ? (
          // The secret role is slipped to you like a note: it pops up and gives a sly little tilt.
          <motion.div
            className="font-ui rounded-lg border border-warn/60 bg-warn/10 p-3 text-sm"
            data-testid="leaker-briefing"
            initial={{ opacity: 0, scale: 0.92, rotate: 0 }}
            animate={{ opacity: 1, scale: 1, rotate: [0, -1.5, 1, 0] }}
            transition={{
              default: { type: 'spring', stiffness: 520, damping: 22, delay: 0.1 },
              rotate: { duration: 0.45, ease: 'easeInOut', delay: 0.2 },
            }}
          >
            Twice this game, when you have to show a card, you can <b>pretend you can’t</b>. You can’t show a fake card. After the
            reveal everyone votes on who the Leaker was: fool most of the votes cast for <b>+2</b>.
          </motion.div>
        ) : (
          game.leakerMode && (
            <div className="font-ui rounded-lg border border-line bg-panel-2 p-3 text-sm">
              <Ink name="detective" className="mr-1" />
              <b>Leaker mode is on.</b> Someone at this table may falsely say they can’t disprove (twice). Trust “couldn’t
              disprove” with care. Spot them in the vote after the reveal for <b>+1</b>.
            </div>
          )
        )}
        {n > 0 && (
          <p className="font-ui text-sm text-muted">
            Private tips. They’re true and only you can see them.{' '}
            {(game.settings.tipLevel ?? 'hard') === 'hard' ? 'They talk in riddles: work out which card each one means.' : 'Work out which cards each one rules out.'}
          </p>
        )}
        <ul className={`flex flex-col gap-3 rounded-lg border border-line bg-panel-2/50 p-3 ${n === 0 ? 'hidden' : ''}`}>
          {game.me.clues.map((clue, i) => (
            <motion.li
              key={i}
              className="flex origin-bottom-left gap-2.5"
              // Tips arrive one after another, like chat messages.
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 28, delay: 0.15 + Math.min(i, 5) * 0.12 }}
            >
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-panel text-ink">
                <Ink name={senderIcon(clue.sender)} size={18} weight="bold" />
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xs font-bold text-accent-text">{clue.sender}</span>
                  <span className="font-mono text-[10px] text-muted">{chatTime(i)}</span>
                </div>
                <p className="font-ui text-sm leading-snug">{clueMessage(game.caseId, clue)}</p>
              </div>
            </motion.li>
          ))}
        </ul>
        {/* Tips are for the player to read and mark; only a Guided notebook crosses out what they rule out. */}
        {n > 0 && (
          <p className="font-ui flex gap-1.5 text-xs text-muted" data-testid="inbox-notebook">
            <Ink name="search" className="mt-0.5 shrink-0" />
            <span>
              {game.settings.notebookMode === 'guided' ? (
                <>
                  Your guided <b className="text-ink">Notebook</b> crosses out what they rule out, and says so. They stay under <b className="text-ink">Hand &amp; tips</b>.
                </>
              ) : (
                <>
                  Anything they rule out is yours to cross out in your <b className="text-ink">Notebook</b>. They stay under <b className="text-ink">Hand &amp; tips</b>.
                </>
              )}
            </span>
          </p>
        )}
        <button className="btn-primary" onClick={onClose} autoFocus>
          Noted
        </button>
      </div>
    </Modal>
  );
}
