import { findCard, getCase, type CardId } from '@wasnt-me/engine';

/** A small face-up card (public cards only: theories and accusations). */
export function MiniCard({ caseId, id }: { caseId: string; id: CardId }) {
  const card = findCard(getCase(caseId), id);
  return (
    <div className="flex h-24 w-16 flex-col items-center justify-center gap-1 rounded-lg border-2 border-line bg-panel px-1 text-center shadow-xl sm:h-28 sm:w-20">
      <span className="text-2xl sm:text-3xl">{card?.emoji ?? '?'}</span>
      <span className="line-clamp-2 text-[10px] leading-tight font-semibold text-ink sm:text-xs">{card?.short ?? id}</span>
    </div>
  );
}

/** The back of a card. Takes no card on purpose: it must never be able to say which one. */
export function CardBack() {
  return (
    <div className="card-back flex h-24 w-16 items-center justify-center sm:h-28 sm:w-20">
      <span className="font-mono text-xl font-black text-accent/80">?</span>
    </div>
  );
}
