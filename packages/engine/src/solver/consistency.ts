// Is a possible answer consistent with everything a player knows?
// It is if SOME deal of the unknown cards to the other players (with the right hand sizes)
// satisfies every constraint. Backtracking over "holds at least one of" clauses (most
// constrained first), then a capacity matching for the remaining cards.
import { findCard, getCase, activeCategories } from '../case';
import { allAnswers, holds } from '../clues';
import type { Case, CardId, PlayerId, Selection } from '../types';
import type { Knowledge } from './knowledge';

export function isConsistent(k: Knowledge, answer: Selection, c: Case = getCase(k.caseId)): boolean {
  const ans = k.categories.map((cat) => answer[cat]);
  if (ans.some((id) => id === undefined)) return false;
  const ansSet = new Set(ans as CardId[]);

  // Facts about the answer itself.
  const mine = new Set([...k.myHand, ...k.faceUp]);
  for (const id of ansSet) if (mine.has(id)) return false;
  for (const p of k.players) for (const id of k.has[p] ?? []) if (ansSet.has(id)) return false;
  for (const wrong of k.notAnswers) if (k.categories.every((cat) => wrong[cat] === answer[cat])) return false;
  for (const clue of k.clues) if (!holds(clue, answer, c)) return false;
  for (const f of k.facts) {
    const card = findCard(c, answer[f.category] ?? '');
    if (!card || card.attrs[f.attr] !== f.value) return false;
  }

  // Can the unknown cards be dealt to the others?
  const unknown = new Set<CardId>();
  for (const cat of activeCategories(c, { includeOptional: true })) {
    if (!k.categories.includes(cat.id)) continue;
    for (const card of cat.cards) if (!mine.has(card.id) && !ansSet.has(card.id)) unknown.add(card.id);
  }
  const others = k.players.filter((p) => p !== k.me);
  return dealExists(k, others, unknown);
}

export function consistentAnswers(k: Knowledge, pool?: readonly Selection[], c: Case = getCase(k.caseId)): Selection[] {
  return (pool ?? allAnswers(c, k.categories)).filter((s) => isConsistent(k, s, c));
}

function dealExists(k: Knowledge, others: PlayerId[], cards: Set<CardId>): boolean {
  const cap = new Map<PlayerId, number>();
  const forbidden = new Map<PlayerId, Set<CardId>>();
  const owner = new Map<CardId, PlayerId>();
  let capacity = 0;
  for (const p of others) {
    cap.set(p, k.handSize[p] ?? 0);
    capacity += k.handSize[p] ?? 0;
    forbidden.set(p, new Set(k.hasNone[p] ?? []));
  }
  if (capacity !== cards.size) return false;

  // Cards we know someone holds.
  for (const p of others) {
    for (const id of k.has[p] ?? []) {
      if (!cards.has(id) || forbidden.get(p)!.has(id)) return false;
      const prev = owner.get(id);
      if (prev && prev !== p) return false;
      if (prev) continue;
      owner.set(id, p);
      cap.set(p, cap.get(p)! - 1);
      if (cap.get(p)! < 0) return false;
    }
  }

  const clauses = k.hasOneOf
    .filter((cl) => cl.player !== k.me)
    .map((cl) => ({ player: cl.player, cards: cl.cards.filter((id) => cards.has(id)) }));

  const options = (cl: { player: PlayerId; cards: CardId[] }): CardId[] | 'done' => {
    if (cl.cards.some((id) => owner.get(id) === cl.player)) return 'done';
    if ((cap.get(cl.player) ?? 0) <= 0) return [];
    return cl.cards.filter((id) => !owner.has(id) && !forbidden.get(cl.player)?.has(id));
  };

  const search = (): boolean => {
    // Most constrained open clause first.
    let best: { player: PlayerId; opts: CardId[] } | null = null;
    for (const cl of clauses) {
      const o = options(cl);
      if (o === 'done') continue;
      if (o.length === 0) return false;
      if (!best || o.length < best.opts.length) best = { player: cl.player, opts: o };
    }
    if (!best) return fillRest(others, cards, owner, cap, forbidden);
    for (const id of best.opts) {
      owner.set(id, best.player);
      cap.set(best.player, cap.get(best.player)! - 1);
      if (search()) return true;
      owner.delete(id);
      cap.set(best.player, cap.get(best.player)! + 1);
    }
    return false;
  };
  return search();
}

/** Capacity-constrained bipartite matching of the still-unassigned cards to players. */
function fillRest(
  others: PlayerId[],
  cards: Set<CardId>,
  owner: Map<CardId, PlayerId>,
  cap: Map<PlayerId, number>,
  forbidden: Map<PlayerId, Set<CardId>>,
): boolean {
  const rest = [...cards].filter((id) => !owner.has(id));
  const holding = new Map<PlayerId, CardId[]>(others.map((p) => [p, []]));
  const allowed = (id: CardId) => others.filter((p) => (cap.get(p) ?? 0) > 0 && !forbidden.get(p)!.has(id));

  const place = (id: CardId, seen: Set<PlayerId>): boolean => {
    for (const p of allowed(id)) {
      if (seen.has(p)) continue;
      seen.add(p);
      const held = holding.get(p)!;
      if (held.length < cap.get(p)!) {
        held.push(id);
        return true;
      }
      for (let i = 0; i < held.length; i++) {
        if (place(held[i]!, seen)) {
          held[i] = id;
          return true;
        }
      }
    }
    return false;
  };
  for (const id of rest) if (!place(id, new Set())) return false;
  return true;
}
