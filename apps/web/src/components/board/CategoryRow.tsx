'use client';

import type { CardId, Category } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { type CSSProperties, type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { playIfOn } from '@/lib/sound';
import { artFor } from '../evidence/EvidenceArt';
import { BoardCard } from './BoardCard';
import { LeftCount } from './LeftCount';
import { SolvedBadge } from './SolvedBadge';
import { useSolvedHop } from './useSolvedHop';
import { leftIn } from './SuspectMeter';
import { flyPick } from './pickFlight';

/** A pick counts as the player's own (so it flies) this soon after their tap or key, ms. */
const FRESH_MS = 600;

/**
 * Columns for a row of n cards before the board picks a layout (phones, tablets): six-card rows go
 * 3 across, 6 once each card would still be wide enough for its label; four-card rows go 4 across
 * from a 360px phone up (2 on the narrowest), and once six fit they sit in the middle four of the
 * six columns, so every card on the board is one size. With Even deal's spare cards a row can hold
 * seven (4 across, 7 once they fit) or five (3 across, then all 5 once they fit, then in the
 * six columns). Once the board has picked a layout (data-fit, a laptop or bigger), the 5- and
 * 7-card rows take its --five / --seven (set with --across and --four by useCardCap).
 */
const COLS: Record<number, string> = {
  4: 'grid-cols-[repeat(2,minmax(0,var(--card-cap,1fr)))] @[16.5rem]:grid-cols-[repeat(4,minmax(0,var(--card-cap,1fr)))] @[33rem]:grid-cols-[repeat(6,minmax(0,var(--card-cap,1fr)))] @[33rem]:[&>:first-child]:col-start-2',
  5: 'grid-cols-[repeat(3,minmax(0,var(--card-cap,1fr)))] @[22rem]:grid-cols-[repeat(5,minmax(0,var(--card-cap,1fr)))] @[33rem]:grid-cols-[repeat(6,minmax(0,var(--card-cap,1fr)))] [[data-fit]_&]:grid-cols-[repeat(var(--five),minmax(0,var(--card-cap)))]!',
  6: 'grid-cols-[repeat(3,minmax(0,var(--card-cap,1fr)))] @[33rem]:grid-cols-[repeat(6,minmax(0,var(--card-cap,1fr)))]',
  7: 'grid-cols-[repeat(3,minmax(0,var(--card-cap,1fr)))] @[16.5rem]:grid-cols-[repeat(4,minmax(0,var(--card-cap,1fr)))] @[33rem]:grid-cols-[repeat(7,minmax(0,var(--card-cap,1fr)))] [[data-fit]_&]:grid-cols-[repeat(var(--seven),minmax(0,var(--card-cap)))]!',
};

/** A row's cards to a line once the board has picked a layout. */
const LINE: Record<number, string> = { 4: 'var(--four)', 5: 'var(--five)', 7: 'var(--seven)' };

/** One category on the board (Who, How, Where, When): its heading and its grid of cards. */
export function CategoryRow({
  cat,
  picked,
  current = false,
  ruledOut,
  hand,
  faceUp,
  answer,
  hops,
  wave,
  index,
  onPick,
  onCrossOut,
  readOnly,
  pickedAt,
}: {
  cat: Category;
  /** The card picked in this category for the theory, if any. */
  picked: CardId | undefined;
  /** The row the number keys pick from (only once they've been used): marked, its cards numbered. */
  current?: boolean;
  ruledOut: Set<string>;
  hand: Set<string>;
  faceUp: Set<string>;
  /** Once the case is closed: the card in this category that it really was. */
  answer?: CardId;
  hops: number;
  /** Goes up each time the theory gets a pick in every category (sets off the wave). */
  wave: number;
  /** Its place on the board, top row first (staggers the opening cascade). */
  index: number;
  onPick: (card: CardId, tapped: boolean) => void;
  onCrossOut?: (card: CardId) => void;
  /** Watching, not seated: the cards can't be picked. */
  readOnly?: boolean;
  /** When the player last picked on the board themselves (performance.now()): only those picks fly. */
  pickedAt?: RefObject<number>;
}) {
  const left = leftIn(cat, ruledOut);
  // Counts each time this row gets narrowed to a single card, to set off its celebration.
  const cheer = useSolvedHop(left === 1);
  const pickedCard = picked ? cat.cards.find((card) => card.id === picked) : undefined;
  const kind = artFor(cat.id);
  const slot = usePickSlot(cat, picked, pickedAt);
  return (
    // --line: its cards to a line once the board has picked a layout (a row alone across the
    // board on a very wide screen narrows to them, so its label sits over its first card).
    <fieldset style={{ '--line': LINE[cat.cards.length] ?? 'var(--across)' } as CSSProperties}>
      {/* The row's divider: its label on a strip of paper pinned to the cork, and a rule running
          on across the row, so the board reads in groups. */}
      <legend className="mb-2 flex w-full items-center gap-2 short:mb-1 lg:[@media(max-height:900px)]:mb-1">
        <span className={`relative ml-1 inline-flex min-w-0 -rotate-1 flex-wrap items-baseline bg-panel px-2 py-1 font-mono text-xs tracking-wider text-ink uppercase shadow-[0_1px_3px_rgb(0_0_0/0.3)] short:py-0.5 lg:[@media(max-height:900px)]:py-0.5 ${current ? 'ring-2 ring-cream' : ''}`} data-current-row={current ? '' : undefined}>
          <span className="font-display text-sm leading-none tracking-[0.12em]">{cat.label}</span>
          <LeftCount left={left} />
          <SolvedBadge on={left === 1} />
          {pickedCard && (
            // The row's slot in the theory. A fresh pick's name flies up into it from the card and
            // lands with a little bounce; until then its room is kept (no jump when it lands).
            <motion.span
              ref={slot.ref}
              key={slot.pops}
              data-pick-slot
              className="font-hand ml-2 inline-block text-sm leading-none text-accent-text normal-case"
              style={slot.waiting ? { opacity: 0 } : undefined}
              initial={slot.pops ? { scale: 1.6, rotate: -8, y: -2 } : false}
              animate={{ scale: 1, rotate: 0, y: 0 }}
              transition={{ type: 'spring', stiffness: 700, damping: 14 }}
            >
              · {pickedCard.short}
            </motion.span>
          )}
        </span>
        <span aria-hidden className={`h-0.5 min-w-3 flex-1 rounded-full shadow-[0_1px_0_rgb(0_0_0/0.25)] ${current ? 'bg-cream' : 'bg-panel/60'}`} />
      </legend>
      {/* Columns follow the room the row actually has (the board is a narrow column on a laptop): see COLS. */}
      <div className="@container">
      {/* --card-cap (set on the board on a laptop or bigger) stops a card growing past what lets
          every row fit the screen's height; the row then centres. Unset, tracks are plain 1fr. */}
      <div ref={slot.gridRef} className={`board-grid ${cat.cards.length === 4 ? 'board-grid-4' : ''} grid justify-center gap-x-2 gap-y-3 @sm:gap-x-2.5 short:gap-y-2 lg:[@media(max-height:900px)]:gap-y-2 ${COLS[cat.cards.length] ?? COLS[6]}`}>
        {cat.cards.map((card, i) => {
          const out = ruledOut.has(card.id);
          const mark = hand.has(card.id) ? 'mine' : faceUp.has(card.id) ? 'table' : null;
          const tag = mark === 'mine' ? 'yours' : mark === 'table' ? 'face-up' : null;
          // The full name in brackets after it, unless it already starts with what's typed on the
          // card: then the name alone ("Haldi (11 AM)", not "Haldi (Haldi (11 AM))").
          const named = card.name === card.short ? card.short : card.name.toLowerCase().startsWith(card.short.toLowerCase()) ? card.name : `${card.short} (${card.name})`;
          return (
            <BoardCard
              key={card.id}
              card={card}
              // Starts with the name typed on the card ("Force push"), so a voice command saying what
              // you see finds it; the full name and the row come after.
              label={`${named}, ${cat.label}${tag ? `, ${tag}` : ''}${out ? ', ruled out in your notebook' : ''}${answer === card.id ? ', the answer' : ''}`}
              category={cat.label}
              kind={kind}
              exhibit={String.fromCharCode(65 + i)}
              mark={mark}
              digit={current && i < 9 ? i + 1 : undefined}
              selected={picked === card.id}
              answer={answer === card.id}
              out={out}
              // Once the case is closed the ANSWER stamp says which it was: no more pointing at a guess.
              last={left === 1 && !answer}
              hops={hops}
              order={index * 2 + i}
              cheer={cheer}
              wave={wave}
              waveIndex={index}
              onPick={(tapped) => onPick(card.id, tapped)}
              onCrossOut={onCrossOut && (() => onCrossOut(card.id))}
              readOnly={readOnly}
            />
          );
        })}
      </div>
      </div>
    </fieldset>
  );
}

/**
 * The row's pick slot: when the player picks a card here (a tap, a number key, Enter on a card),
 * its name flies from the card into the slot, which pops and clicks as it lands. A pick changed
 * mid-flight calls the first one off; taking the pick back off, the clear button, a pick the
 * game tidied away or one restored on load just shows (no flight). With either end out of sight
 * (scrolled off, under the pinned turn note) or fewer animations it just pops in place.
 */
function usePickSlot(cat: Category, picked: CardId | undefined, pickedAt: RefObject<number> | undefined) {
  const fewer = useFewerAnimations();
  const ref = useRef<HTMLSpanElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  // The pick the slot is waiting to show while its flight is on the way.
  const [waitFor, setWaitFor] = useState<CardId | null>(null);
  const [pops, setPops] = useState(0);
  const was = useRef(picked);
  // Before paint, so the new name never shows for a frame before it hides to wait for its flight.
  useLayoutEffect(() => {
    const prev = was.current;
    was.current = picked;
    if (picked === prev) return;
    setWaitFor(null);
    if (!picked) return;
    const fresh = !!pickedAt && performance.now() - pickedAt.current < FRESH_MS;
    if (!fresh) return;
    const land = () => {
      setWaitFor(null);
      if (!fewer) setPops((n) => n + 1);
      playIfOn('tick');
    };
    const card = gridRef.current?.querySelector(`[data-testid="board-${CSS.escape(picked)}"]`);
    const name = cat.cards.find((c) => c.id === picked)?.short ?? '';
    const cancel = !fewer && card && ref.current ? flyPick(card, ref.current, name, land) : null;
    if (!cancel) {
      land();
      return;
    }
    setWaitFor(picked);
    return cancel;
  }, [picked]);
  return { ref, gridRef, pops, waiting: !!picked && waitFor === picked };
}
