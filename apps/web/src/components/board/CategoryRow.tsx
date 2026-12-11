'use client';

import type { CardId, Category } from '@wasnt-me/engine';
import { BoardCard } from './BoardCard';
import { LeftCount } from './LeftCount';
import { SolvedBadge } from './SolvedBadge';
import { useSolvedHop } from './useSolvedHop';
import { leftIn } from './SuspectMeter';

/** One category on the board (Who, How, Where, When): its heading and its grid of cards. */
export function CategoryRow({
  cat,
  picked,
  ruledOut,
  hand,
  faceUp,
  hops,
  wave,
  index,
  onPick,
}: {
  cat: Category;
  /** The card picked in this category for the theory, if any. */
  picked: CardId | undefined;
  ruledOut: Set<string>;
  hand: Set<string>;
  faceUp: Set<string>;
  hops: number;
  /** Goes up each time the theory gets a pick in every category (sets off the wave). */
  wave: number;
  /** Its place on the board, top row first (staggers the opening cascade). */
  index: number;
  onPick: (card: CardId) => void;
}) {
  const left = leftIn(cat, ruledOut);
  // Counts each time this row gets narrowed to a single card, to set off its celebration.
  const cheer = useSolvedHop(left === 1);
  const pickedCard = picked ? cat.cards.find((card) => card.id === picked) : undefined;
  return (
    <fieldset>
      <legend className="panel-title mb-2 short:mb-1.5">
        {cat.label}
        <LeftCount left={left} />
        <SolvedBadge on={left === 1} />
        {pickedCard && <span className="ml-2 text-accent normal-case">· {pickedCard.short}</span>}
      </legend>
      <div className={`grid gap-2 ${cat.cards.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6'}`}>
        {cat.cards.map((card, i) => {
          const out = ruledOut.has(card.id);
          const tag = hand.has(card.id) ? '🖐 yours' : faceUp.has(card.id) ? '👁 face-up' : null;
          return (
            <BoardCard
              key={card.id}
              card={card}
              label={`${cat.label}: ${card.name}${tag ? ` (${tag.slice(3)})` : ''}${out ? ', ruled out in your notebook' : ''}`}
              tag={tag}
              selected={picked === card.id}
              out={out}
              last={left === 1}
              hops={hops}
              order={index * 2 + i}
              cheer={cheer}
              wave={wave}
              waveIndex={index}
              onPick={() => onPick(card.id)}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
