// In-world chat clues: true statements about the answer, dealt privately at setup.
import { activeCategories, findCard } from './case';
import { shuffle } from './rng';
import type { Case, CardId, CardRef, Category, CategoryId, Clue, ClueLogic, ClueType, GameState, Rng, Selection } from './types';

export const CLUE_TYPES: readonly ClueType[] = ['ATTRIBUTE', 'DOUBLE_NO', 'PAIR_NOT', 'IF_THEN'];
/** A clue must rule out between 15% and 45% of the answers its player can't already rule out. */
export const CLUE_BAND = { min: 0.15, max: 0.45 } as const;

export function cluesPerPlayer(playerCount: number): number {
  return playerCount === 3 ? 2 : 1;
}

/** Pure truth test of a clue against a possible answer. */
export function holds(clue: ClueLogic, answer: Selection, c: Case): boolean {
  switch (clue.type) {
    case 'ATTRIBUTE': {
      const id = answer[clue.category];
      const card = id ? findCard(c, id) : undefined;
      return !!card && card.attrs[clue.attr] === clue.value;
    }
    case 'DOUBLE_NO': {
      const id = answer[clue.category];
      return id !== clue.cards[0] && id !== clue.cards[1];
    }
    case 'PAIR_NOT':
      return !(answer[clue.a.category] === clue.a.card && answer[clue.b.category] === clue.b.card);
    case 'IF_THEN':
      return answer[clue.a.category] !== clue.a.card || answer[clue.b.category] === clue.b.card;
  }
}

/** Every combination of one card per category. */
export function allAnswers(c: Case, categories: readonly CategoryId[]): Selection[] {
  let out: Selection[] = [{}];
  for (const catId of categories) {
    const cat = c.categories.find((k) => k.id === catId);
    if (!cat) continue;
    const next: Selection[] = [];
    for (const partial of out) for (const card of cat.cards) next.push({ ...partial, [catId]: card.id });
    out = next;
  }
  return out;
}

/** Share of `pool` that the clue rules out (0–1). */
export function ruledOutShare(clue: ClueLogic, pool: readonly Selection[], c: Case): number {
  if (pool.length === 0) return 0;
  let out = 0;
  for (const s of pool) if (!holds(clue, s, c)) out++;
  return out / pool.length;
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

function form(c: Case, ref: CardRef, which: 'is' | 'isNot'): string {
  const cat = c.categories.find((k) => k.id === ref.category);
  const card = findCard(c, ref.card);
  if (!cat || !card) return '…';
  return cat.clueForms[which].replace('{ref}', card.ref).replace('{phrase}', card.phrase);
}

/** "if it was the Intern, it wasn't on the Rooftop." (without the sender) */
export function clueText(c: Case, clue: ClueLogic): string {
  switch (clue.type) {
    case 'ATTRIBUTE': {
      const attr = c.categories.find((k) => k.id === clue.category)?.attributes.find((a) => a.id === clue.attr);
      return attr ? (clue.value ? attr.clue.yes : attr.clue.no) : '…';
    }
    case 'DOUBLE_NO': {
      const [x, y] = clue.cards;
      return `${form(c, { category: clue.category, card: x }, 'isNot')}, and ${form(c, { category: clue.category, card: y }, 'isNot')}.`;
    }
    case 'PAIR_NOT':
      return `if ${form(c, clue.a, 'is')}, ${form(c, clue.b, 'isNot')}.`;
    case 'IF_THEN':
      return `if ${form(c, clue.a, 'is')}, ${form(c, clue.b, 'is')}.`;
  }
}

/** Card ids a clue mentions (for leak checks). */
export function clueCards(clue: ClueLogic): CardId[] {
  switch (clue.type) {
    case 'ATTRIBUTE':
      return [];
    case 'DOUBLE_NO':
      return [...clue.cards];
    default:
      return [clue.a.card, clue.b.card];
  }
}

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

/** All TRUE clues of one type that only mention cards outside `exclude`. */
export function candidateClues(
  c: Case,
  cats: readonly Category[],
  answer: Selection,
  exclude: ReadonlySet<CardId>,
  type: ClueType,
): ClueLogic[] {
  const out: ClueLogic[] = [];
  const usable = (cat: Category) => cat.cards.filter((k) => !exclude.has(k.id));
  switch (type) {
    case 'ATTRIBUTE':
      for (const cat of cats) {
        const card = findCard(c, answer[cat.id]!);
        if (!card) continue;
        for (const a of cat.attributes) out.push({ type, category: cat.id, attr: a.id, value: card.attrs[a.id] === true });
      }
      break;
    case 'DOUBLE_NO':
      for (const cat of cats) {
        const cards = usable(cat).filter((k) => k.id !== answer[cat.id]);
        for (let i = 0; i < cards.length; i++)
          for (let j = i + 1; j < cards.length; j++) out.push({ type, category: cat.id, cards: [cards[i]!.id, cards[j]!.id] });
      }
      break;
    case 'PAIR_NOT':
    case 'IF_THEN':
      for (const x of cats)
        for (const y of cats) {
          if (x.id === y.id) continue;
          // PAIR_NOT is symmetric: only emit each category pair once, in case order.
          if (type === 'PAIR_NOT' && cats.indexOf(x) > cats.indexOf(y)) continue;
          for (const a of usable(x))
            for (const b of usable(y)) {
              const clue: ClueLogic = { type, a: { category: x.id, card: a.id }, b: { category: y.id, card: b.id } };
              if (holds(clue, answer, c)) out.push(clue);
            }
        }
      break;
  }
  return out;
}

/**
 * Deal clues to every player (mutates `state.players[].clues`).
 * For each player: candidates use cards they don't hold (and that aren't face-up), each clue is true,
 * rules out 15–45% of the answers that player can't already rule out, and the player's clues together
 * never narrow it down to a single answer. Players get different clue types where possible.
 */
export function dealClues(state: GameState, c: Case, rng: Rng): void {
  const cats = activeCategories(c, state.settings);
  const everything = allAnswers(c, state.categories);
  const perPlayer = cluesPerPlayer(state.players.length);
  const typeUse = new Map<ClueType, number>(CLUE_TYPES.map((t) => [t, 0]));
  const senders = shuffle([...c.clueSenders], rng);
  let senderIdx = 0;

  for (const p of state.players) {
    const exclude = new Set<CardId>([...p.hand, ...state.faceUp]);
    const pool = everything.filter((s) => Object.values(s).every((id) => !exclude.has(id)));
    let remaining = pool;
    const usedTypes = new Set<ClueType>();
    p.clues = [];

    for (let k = 0; k < perPlayer; k++) {
      // Least-used types first (across the table), random tie-break.
      const order = shuffle(
        CLUE_TYPES.filter((t) => !usedTypes.has(t)),
        rng,
      ).sort((a, b) => typeUse.get(a)! - typeUse.get(b)!);

      let chosen: ClueLogic | null = null;
      let fallback: { clue: ClueLogic; distance: number } | null = null;
      for (const type of order) {
        const good: ClueLogic[] = [];
        for (const clue of candidateClues(c, cats, state.answer, exclude, type)) {
          const share = ruledOutShare(clue, pool, c);
          const left = remaining.filter((s) => holds(clue, s, c)).length;
          if (left < 2 || left === remaining.length) continue; // never pins it down; must add something
          if (share >= CLUE_BAND.min && share <= CLUE_BAND.max) good.push(clue);
          else {
            const distance = share < CLUE_BAND.min ? CLUE_BAND.min - share : share - CLUE_BAND.max;
            if (!fallback || distance < fallback.distance) fallback = { clue, distance };
          }
        }
        if (good.length) {
          chosen = good[rng.int(good.length)]!;
          break;
        }
      }
      const picked = chosen ?? fallback?.clue ?? null;
      if (!picked) continue;
      usedTypes.add(picked.type);
      typeUse.set(picked.type, typeUse.get(picked.type)! + 1);
      const sender = senders[senderIdx++ % senders.length] ?? '@ops-bot';
      p.clues.push({ ...picked, sender } as Clue);
      remaining = remaining.filter((s) => holds(picked, s, c));
    }
  }
}
