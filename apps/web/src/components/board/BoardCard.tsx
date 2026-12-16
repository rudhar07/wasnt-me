'use client';

import type { Card } from '@wasnt-me/engine';
import { Check } from '@/components/icons/Phosphor';
import { AnimatePresence, motion, useAnimate } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { CardPicture, EvidenceArt, longName, MineSticky, Pin, TableTag, tiltFor, type ArtKind } from '../evidence/EvidenceArt';
import { CardZoom, useLongPress } from './CardZoom';
import { Confetti, Poof, Sparkles } from './Burst';
import { Hop } from './Hop';
import { LastCardGlow } from './LastCardGlow';
import { linkCard, unlinkCard, useLinked } from './linked';
import { StrikeName } from './StrikeName';
import rings from './rings.module.css';

/** One piece of evidence pinned to the board: a toggle button drawn as its card's evidence art. */
export function BoardCard({
  card,
  label,
  category,
  kind,
  exhibit,
  mark,
  digit,
  selected,
  answer = false,
  out,
  last,
  hops,
  order,
  cheer,
  wave,
  waveIndex,
  onPick,
  onCrossOut,
  readOnly = false,
}: {
  card: Card;
  /** The button's accessible name. */
  label: string;
  /** Its row's name (Who, How, ...), shown over the close-up. */
  category: string;
  /** How it's drawn (polaroid, evidence bag, ...), from its category. */
  kind: ArtKind;
  /** Its exhibit letter in its category (A, B, ...). */
  exhibit: string;
  /** In your hand (a MINE sticky note) or face up for everyone (an ON THE TABLE tag). */
  mark: 'mine' | 'table' | null;
  /** The number key that picks it, while its row is the keyboard's current one. */
  digit?: number;
  selected: boolean;
  /** The case is closed and this is what it really was: an ANSWER stamp goes on it. */
  answer?: boolean;
  /** Ruled out in the notebook. */
  out: boolean;
  /** The last card standing in its category. */
  last: boolean;
  /** Board-wide hop counter (the notes just pointed at one answer). */
  hops: number;
  /** Where it comes in the board's opening cascade (0 first). */
  order: number;
  /** Goes up each time this card's category is narrowed down to one card. */
  cheer: number;
  /** Goes up each time the theory gets a pick in every category. */
  wave: number;
  /** This card's place in that wave (its row, top first). */
  waveIndex: number;
  /** `tapped`: by mouse or touch (not Enter or Space on a focused card). */
  onPick: (tapped: boolean) => void;
  /** Right-click: cross the card out in the notebook (or bring it back). */
  onCrossOut?: () => void;
  /** Watching, not seated: nothing to pick, so it's not drawn or announced as a toggle (close-up and cross-out still work). */
  readOnly?: boolean;
}) {
  const fewer = useFewerAnimations();
  const dim = out && !selected;
  const [scope, animate] = useAnimate<HTMLDivElement>();
  // Each jump throws a fresh ring of sparkles.
  const [burst, setBurst] = useState(0);
  // Each time it's newly ruled out (not when it already was on arrival), a puff of smoke.
  const [prevOut, setPrevOut] = useState(out);
  const [poofs, setPoofs] = useState(0);
  if (out !== prevOut) {
    setPrevOut(out);
    if (out) setPoofs((p) => p + 1);
  }

  // Picked: the card leaps up, overshoots and lands a little bigger than the rest.
  const jump = () => {
    setBurst((b) => b + 1);
    animate(
      scope.current,
      { y: [0, -12, 0, 0], scale: [1, 1.16, 0.98, 1.05], rotate: [0, -4, 1, 0] },
      { duration: 0.5, times: [0, 0.3, 0.65, 1], ease: 'easeOut' },
    );
  };

  const wasSelected = useRef(selected);
  useEffect(() => {
    if (selected === wasSelected.current) return;
    wasSelected.current = selected;
    if (selected) jump();
    // Swapped out for another card in its category: it drops back to size with a little wobble.
    else
      animate(
        scope.current,
        { y: [0, 3, 0, 0, 0], scale: [1.05, 0.9, 1.03, 0.99, 1], rotate: [0, -6, 5, -2, 0] },
        { duration: 0.5, ease: 'easeOut' },
      );
  }, [selected]);

  // Its category was just narrowed down to this card: a big double bounce and a confetti pop.
  const [confetti, setConfetti] = useState(0);
  const [prevCheer, setPrevCheer] = useState(cheer);
  if (cheer !== prevCheer) {
    setPrevCheer(cheer);
    if (cheer > prevCheer && last && !out) setConfetti((c) => c + 1);
  }
  useEffect(() => {
    if (confetti === 0) return;
    const rest = wasSelected.current ? 1.05 : 1;
    animate(
      scope.current,
      { y: [0, -20, 0, -7, 0], scale: [rest, 1.22, 0.94, 1.08, rest], rotate: [0, -8, 6, -2, 0] },
      { duration: 0.8, times: [0, 0.25, 0.5, 0.72, 1], ease: 'easeOut', delay: 0.1 },
    );
  }, [confetti]);

  // A pick in every category: the picked cards hop one after another down the board, a wave.
  const firstWave = useRef(wave);
  useEffect(() => {
    if (wave === firstWave.current || !wasSelected.current) return;
    // Waits with a timer rather than an animation delay: a delayed animation would take over
    // the values straight away and cut short the jump of the card that was just tapped.
    const t = window.setTimeout(
      () =>
        // Unpicked while it waited (say, "clear"): stay put, or it would land at the picked size.
        wasSelected.current &&
        animate(
          scope.current,
          { y: [0, -14, 0], scale: [1.05, 1.16, 1.05], rotate: [0, 4, 0] },
          { duration: 0.38, ease: 'easeOut' },
        ),
      450 + waveIndex * 100,
    );
    return () => window.clearTimeout(t);
  }, [wave]);

  // Already picked when it first appears: just sit at the picked size.
  useEffect(() => {
    if (selected) animate(scope.current, { scale: 1.05 }, { duration: 0 });
  }, []);

  const tilt = tiltFor(card.id);
  const long = longName(card);
  // Hold a card (about half a second) for a close-up of it.
  const press = useLongPress();
  // Its notebook row pointed at: it lifts as if pointed at here, so the eye finds it on the board.
  const fromNotes = useLinked(card.id) === 'notebook';
  // Gone (a new game, a category switched off) while pointed at: let go of it.
  useEffect(() => () => unlinkCard(card.id), [card.id]);
  return (
    // Bounces up into place the first time it scrolls into view (so a board opened on another
    // tab still gets its entrance when you switch to it), in a quick cascade with the others.
    <motion.div
      className="flex"
      initial={fewer ? false : { opacity: 0, y: 28, scale: 0.4 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0 }}
      transition={{ type: 'spring', stiffness: 520, damping: 13, delay: Math.min(order, 16) * 0.04 }}
    >
      <div ref={scope} className={`relative flex w-full ${selected ? 'z-[1]' : ''}`}>
        <button
          data-testid={`board-${card.id}`}
          aria-pressed={readOnly ? undefined : selected}
          aria-label={label}
          data-linked={fromNotes ? '' : undefined}
          {...press.handlers}
          // Pointed at with a mouse or pen, or reached with the keyboard: its notebook row lights up.
          // Not a finger: a tap is a pick, and on a phone the notebook is on another tab anyway.
          onPointerEnter={(e) => {
            if (e.pointerType !== 'touch') linkCard(card.id, 'board');
          }}
          onPointerLeave={(e) => {
            press.handlers.onPointerLeave();
            if (e.pointerType !== 'touch' && !e.currentTarget.matches(':focus-visible')) unlinkCard(card.id);
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(':focus-visible')) linkCard(card.id, 'board');
          }}
          onBlur={() => unlinkCard(card.id)}
          onContextMenu={(e) => {
            // A long press on a phone also fires this: that one is the close-up, not a cross-out.
            const touch = (e.nativeEvent as PointerEvent).pointerType === 'touch' || press.open;
            press.handlers.onContextMenu(e);
            if (!onCrossOut || touch || e.defaultPrevented) return;
            e.preventDefault();
            onCrossOut();
          }}
          onClick={(e) => {
            // A long press opened the close-up: the click that follows its release isn't a pick.
            if (press.consumeClick() || readOnly) return;
            // Tapping the card that's already picked un-picks it (the row's pick is a toggle).
            onPick(e.detail > 0);
          }}
          // Pinned evidence: picked lifts it off the cork (bigger shadow) on a red pin. Pointed at
          // (or reached with Tab), it lifts a little too, as if about to be unpinned.
          className={`group/card @container/card relative flex min-h-11 w-full touch-manipulation flex-col items-stretch pt-1 text-center transition-[translate,filter] duration-200 select-none [-webkit-touch-callout:none] ${
            readOnly
              ? 'cursor-default'
              : selected
              ? 'press -translate-y-1 drop-shadow-[0_10px_8px_rgb(0_0_0/0.45)]'
              : 'press hover:-translate-y-1 hover:drop-shadow-[0_7px_6px_rgb(0_0_0/0.4)] focus-visible:-translate-y-1 focus-visible:drop-shadow-[0_7px_6px_rgb(0_0_0/0.4)] data-linked:-translate-y-1 data-linked:drop-shadow-[0_7px_6px_rgb(0_0_0/0.4)]'
          }`}
        >
          <LastCardGlow on={last && !out && !selected} />
          {/* Ruled out: the evidence gets squashed flat, tips over, then stays small and a little crooked
              with its picture greyed (EvidenceArt's dim). Its name and any MINE tag stay full strength,
              so they still read at 4.5:1. Brought back, it springs upright with some overshoot. */}
          <motion.span
            className="relative flex w-full flex-col items-stretch"
            initial={false}
            animate={
              dim
                ? { opacity: [1, 0.85, 1], scaleX: [1, 1.2, 0.9, 0.94], scaleY: [1, 0.6, 0.98, 0.94], rotate: [tilt, -10, -1, tilt - 3] }
                : { opacity: 1, scaleX: 1, scaleY: 1, rotate: selected ? tilt / 3 : tilt }
            }
            transition={dim ? { duration: 0.5, ease: 'easeOut' } : { type: 'spring', stiffness: 500, damping: 12 }}
          >
            {/* Pointed at (or reached with Tab, or its notebook row pointed at): the pin glows. */}
            <Pin
              red={selected}
              className={`transition-[filter] duration-200 @[10rem]/card:size-4 @[16rem]/card:size-5 ${readOnly || selected ? '' : PIN_GLOW}`}
            />
            <EvidenceArt
              kind={kind}
              exhibit={exhibit}
              card={card}
              dim={out}
              // Its notebook row pointed at: a cream outline round the paper as well as the lift.
              // Ruled out: faded into the cork (duller and darker, lying flat with no shadow).
              className={`transition-[filter,box-shadow] duration-200 ${fromNotes ? 'outline-2 outline-offset-2 outline-cream' : ''} ${dim ? 'brightness-[0.82] saturate-[0.4]' : ''}`}
              style={selected ? { boxShadow: PICKED_FRAME } : dim ? { boxShadow: FLAT } : undefined}
              face={
                <Hop count={hops} active={!out} className="block size-full">
                  <motion.span
                    className="block size-full"
                    initial={false}
                    animate={selected ? { scale: [1, 1.15, 1], rotate: [0, -6, 0] } : { scale: 1, rotate: 0 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                  >
                    <CardPicture card={card} kind={kind} dim={out} />
                  </motion.span>
                </Hop>
              }
              caption={
                long === card.short ? (
                  <StrikeName name={card.short} struck={out} />
                ) : (
                  // A big card (10rem and up) has the room for the card's full name.
                  <>
                    <span className="@[10rem]/face:hidden">
                      <StrikeName name={card.short} struck={out} />
                    </span>
                    <span className="hidden @[10rem]/face:inline">
                      <StrikeName name={long} struck={out} />
                    </span>
                  </>
                )
              }
            />
            {mark === 'mine' ? <MineSticky /> : mark === 'table' ? <TableTag /> : null}
            {answer && (
              // A rubber stamp thumped across the picture: this is what it really was. Kept to the
              // picture's box (as the cross is), low down, so it never covers the card's name: on a
              // landscape print (short screens) a fixed spot down the card landed right on the label.
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[4] flex aspect-square items-end justify-center pb-[10%] short:aspect-[2/1] short:pb-[4%] lg:[@media(max-height:900px)]:aspect-[4/3] lg:[@media(max-height:900px)]:pb-[4%]">
                <motion.span
                  className="paper-scope rounded-sm border-2 border-accent bg-paper/90 px-1 py-0.5 font-mono text-[10px] leading-none font-black tracking-[0.15em] text-accent uppercase shadow-[1px_2px_3px_rgb(0_0_0/0.35)] @[10rem]/card:border-[3px] @[10rem]/card:px-2 @[10rem]/card:py-1 @[10rem]/card:text-sm @[16rem]/card:text-lg"
                  initial={fewer ? false : { opacity: 0, scale: 2.4, rotate: -24 }}
                  animate={{ opacity: 1, scale: 1, rotate: -8 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 18, delay: 0.2 }}
                >
                  Answer
                </motion.span>
              </span>
            )}
            {/* A big red marker cross scrawled over ruled-out evidence: over its picture, sized
                to it, so the struck-out name underneath stays readable on a small card. */}
            <AnimatePresence initial={false}>
              {out && (
                <motion.span
                  key="x"
                  aria-hidden
                  className="@container pointer-events-none absolute inset-x-0 top-0 z-[2] flex aspect-square items-center justify-center short:aspect-[2/1] lg:[@media(max-height:900px)]:aspect-[4/3]"
                  initial={fewer ? { opacity: 0 } : { opacity: 0, scale: 1.8, rotate: -25 }}
                  animate={{ opacity: 1, scale: 1, rotate: -6 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                >
                  <span className="font-hand text-[58cqi] font-bold leading-none text-accent-text/85 short:text-[30cqi]">✗</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.span>
          {selected && (
            <>
              {/* The red string, running off the red pin. */}
              <motion.span
                aria-hidden
                className="pointer-events-none absolute top-1 left-1/2 z-[1] h-7 w-0.5 origin-bottom -translate-y-full rotate-[28deg] bg-accent shadow-[0_1px_1px_rgb(0_0_0/0.3)]"
                initial={fewer ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.25, ease: 'easeOut', delay: 0.1 }}
              />
              {/* An inked tick stamped on the corner. */}
              <motion.span
                // Stamps on from nothing, overshooting to well past full size before it settles.
                initial={{ scale: 0, rotate: -90 }}
                animate={{ scale: 1, rotate: -8 }}
                transition={{ type: 'spring', stiffness: 600, damping: 9, delay: 0.12 }}
                className="paper-scope absolute -bottom-1 -left-1 z-[3] flex size-6 @[10rem]/card:size-8 @[16rem]/card:size-10 items-center justify-center rounded-full border-2 border-accent bg-paper text-accent shadow-[1px_2px_3px_rgb(0_0_0/0.35)]"
                aria-hidden
              >
                <Check size="58%" weight="bold" />
              </motion.span>
            </>
          )}
        </button>
        {/* While picked, a red ring keeps pulsing out from the card's edge (scale and fade only, in CSS). */}
        {selected && !fewer && (
          <span aria-hidden className={`pointer-events-none absolute inset-0 top-1 rounded-sm ring-2 ring-accent-text/70 ${rings.pick}`} />
        )}
        {/* Its number key, on a little keycap (drawn only: the button's name stays the card's). */}
        {digit !== undefined && (
          <span
            aria-hidden
            data-digit={digit}
            className="pointer-events-none absolute top-0 -left-1 z-[4] grid size-5 place-items-center rounded-sm border border-cream bg-panel font-ui text-xs leading-none font-bold text-cream shadow-[0_2px_0_rgb(0_0_0/0.5)]"
          >
            {digit}
          </span>
        )}
        {burst > 0 && <Sparkles key={burst} />}
        {poofs > 0 && <Poof key={`poof-${poofs}`} />}
        {confetti > 0 && <Confetti key={`confetti-${confetti}`} />}
      </div>
      <CardZoom open={press.open} onClose={press.close} card={card} kind={kind} exhibit={exhibit} category={category} out={out} />
    </motion.div>
  );
}

/** Picked for my theory: a red frame round the paper, edged in cream so it reads on the cork too. */
const PICKED_FRAME = '0 0 0 3px var(--color-red), 0 0 0 4.5px var(--color-cream), var(--shadow-paper)';
/** Ruled out: pressed flat to the cork. */
const FLAT = '0 1px 1px rgb(0 0 0 / 0.35)';
/** A soft cream glow round the pin of the card pointed at. */
const PIN_GLOW =
  'group-hover/card:drop-shadow-[0_0_5px_var(--color-cream)] group-focus-visible/card:drop-shadow-[0_0_5px_var(--color-cream)] group-data-linked/card:drop-shadow-[0_0_5px_var(--color-cream)]';
