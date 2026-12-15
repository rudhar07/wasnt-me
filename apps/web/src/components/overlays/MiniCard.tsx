import { categoryOfCard, findCard, gameCase, type CardId } from '@wasnt-me/engine';
import { artFor, EvidenceArt, tiltFor } from '../evidence/EvidenceArt';

/** A small face-up card (public cards only: theories and accusations), drawn as its evidence. */
export function MiniCard({ caseId, extras, id }: { caseId: string; /** Spare cards in play (Even deal), for its exhibit letter. */ extras?: CardId[]; id: CardId }) {
  const c = gameCase({ caseId, extras });
  const card = findCard(c, id);
  if (!card)
    return (
      <div className="flex h-24 w-16 items-center justify-center paper-slip font-mono text-xs shadow-xl sm:h-28 sm:w-20">{id}</div>
    );
  const cat = categoryOfCard(c, id);
  const index = c.categories.find((k) => k.id === cat)?.cards.findIndex((k) => k.id === id) ?? -1;
  return (
    <div className="w-16 drop-shadow-[0_8px_10px_rgb(0_0_0/0.4)] sm:w-20">
      <EvidenceArt
        kind={artFor(cat)}
        exhibit={index >= 0 ? String.fromCharCode(65 + index) : undefined}
        card={card}
        caption={<Caption text={card.short} />}
        size="mini"
        fixing="tape"
        style={{ rotate: `${tiltFor(id)}deg` }}
      />
    </div>
  );
}

/** How wide one typed letter is, as a share of its font size (the typewriter face is monospaced). */
const LETTER = 0.6;

/**
 * The card's name, sized so its longest word fits the card on one line: at full size a phone's
 * small card broke it in the middle ("Rehears/al", "Boardroo/m").
 */
function Caption({ text }: { text: string }) {
  const longest = Math.max(...text.split(/[\s-]+/).map((w) => w.length));
  return (
    <span className="block [container-type:inline-size]">
      <span className="block" style={{ fontSize: `min(1em, ${(100 / (longest * LETTER)).toFixed(2)}cqw)` }}>
        {text}
      </span>
    </span>
  );
}

/** The back of a card. Takes no card on purpose: it must never be able to say which one. */
export function CardBack() {
  return (
    <div className="card-back flex h-24 w-16 items-center justify-center sm:h-28 sm:w-20">
      <span className="font-mono text-xl font-black text-accent-text/80">?</span>
    </div>
  );
}
