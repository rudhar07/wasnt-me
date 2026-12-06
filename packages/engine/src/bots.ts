// Computer players. A bot decides ONLY from its own PlayerView, exactly like a human client.
//  - easy: only uses cards shown to it directly (its hand, face-up cards, cards shown to it).
//  - sharp: uses the full consistency solver, picks the theory (or log question) expected to rule
//    out the most answers, and accuses when exactly one answer remains.
import { activeCategories, categoryOfCard, getCase } from './case';
import { allAnswers } from './clues';
import { absorb, consistentAnswers, initialKnowledge } from './solver';
import type { Action, BotLevel, Case, CardId, PlayerId, PlayerView, Rng, Selection } from './types';
import { availableActions } from './view';

/** Chance that a Leaker bot pretends it can't disprove when it's allowed to. */
const LIE_CHANCE: Record<BotLevel, number> = { easy: 30, sharp: 45 };

/** The action this bot wants to take right now, or null if it has nothing to do. */
export function botAction(view: PlayerView, level: BotLevel, rng: Rng): Action | null {
  const me = view.me;
  if (!me || me.left) return null;
  const can = availableActions(view);
  if (can.disprove) return botDisprove(view, level, rng);
  if (can.vote) return view.vote?.mine ? null : { type: 'vote', playerId: botVote(view, level, rng) };
  if (!can.makeTheory && !can.endTurn && !can.accuse) return null;

  const c = getCase(view.caseId);
  let candidates = level === 'sharp' ? sharpCandidates(view) : easyCandidates(view, c);
  if (candidates.length === 0) candidates = easyCandidates(view, c); // never stall
  if (can.accuse && candidates.length === 1) return { type: 'accuse', accusation: candidates[0]! };
  if (can.endTurn) return { type: 'endTurn' };
  if (!can.makeTheory) return null;
  if (level === 'easy') return { type: 'makeTheory', theory: randomTheory(candidates, view.categories, rng) };
  return sharpTurn(view, c, candidates, can.runLogs, rng);
}

// ---------------------------------------------------------------------------
// What could the answer be?
// ---------------------------------------------------------------------------

/** Cards this player has seen with their own eyes. */
function seenCards(view: PlayerView): Set<CardId> {
  const seen = new Set<CardId>([...(view.me?.hand ?? []), ...view.faceUp]);
  for (const p of view.players) for (const id of p.revealedHand ?? []) seen.add(id);
  for (const { event: e } of view.log) {
    if (e.type === 'disproved' && e.to === view.me?.id && e.card) seen.add(e.card);
    if (e.type === 'playerLeft') e.cards.forEach((id) => seen.add(id));
  }
  return seen;
}

export function easyCandidates(view: PlayerView, c: Case = getCase(view.caseId)): Selection[] {
  const seen = seenCards(view);
  return allAnswers(c, view.categories).filter((s) => Object.values(s).every((id) => !seen.has(id)));
}

export function sharpCandidates(view: PlayerView): Selection[] {
  const k = initialKnowledge(view);
  for (const entry of view.log) absorb(k, entry);
  return consistentAnswers(k);
}

// ---------------------------------------------------------------------------
// Choosing a theory / log question
// ---------------------------------------------------------------------------

function randomTheory(candidates: Selection[], cats: string[], rng: Rng): Selection {
  // A random card per category from the still-possible ones.
  const out: Selection = {};
  for (const cat of cats) {
    const options = [...new Set(candidates.map((s) => s[cat]!))];
    out[cat] = options[rng.int(options.length)]!;
  }
  return out;
}

function sharpTurn(view: PlayerView, c: Case, candidates: Selection[], canRunLogs: boolean, rng: Rng): Action {
  const n = candidates.length;
  const mine = new Set([...(view.me?.hand ?? []), ...view.faceUp]);
  const count = new Map<CardId, number>();
  for (const s of candidates) for (const id of Object.values(s)) count.set(id, (count.get(id) ?? 0) + 1);

  // Theory cards worth naming: anything still possible, plus my own cards (a safe "bluff" slot).
  const options: Record<string, CardId[]> = {};
  for (const cat of view.categories) {
    const possible = new Set(candidates.map((s) => s[cat]!));
    const own = (view.me?.hand ?? []).filter((id) => categoryOfCard(c, id) === cat);
    options[cat] = [...new Set([...possible, ...own])];
  }

  // In Leaker mode a non-Leaker's solver ignores "nobody could disprove" (it may be a lie),
  // so that outcome teaches this bot nothing and must not make a theory look useful.
  const trustNobody = !(view.leakerMode && !view.me?.isLeaker);

  // A repeated theory gets the same answers as last time, so don't waste a turn on it
  // (unless every option has been tried).
  const tried = new Set(
    view.log.flatMap((l) => (l.event.type === 'theory' && l.event.player === view.me?.id ? [theoryKey(l.event.theory, view.categories)] : [])),
  );
  const fresh = (t: Selection) => !tried.has(theoryKey(t, view.categories));
  const all = [...product(view.categories, options)];
  const pool = all.some(fresh) ? all.filter(fresh) : all;

  let best: { theory: Selection; score: number }[] = [];
  for (const theory of pool) {
    const named = Object.values(theory).filter((id) => !mine.has(id));
    let total = 0;
    for (const s of candidates) {
      // Cards of the theory someone else must hold if `s` were the answer.
      const held = named.filter((id) => !Object.values(s).includes(id));
      if (held.length) {
        // Someone shows one of them: every answer containing it is ruled out.
        total += held.reduce((a, id) => a + (count.get(id) ?? 0), 0) / held.length;
      } else if (trustNobody) {
        // Nobody can disprove: everything not containing all the named cards is ruled out.
        total += candidates.filter((t) => !named.every((id) => Object.values(t).includes(id))).length;
      }
    }
    const score = total / n;
    if (!best.length || score > best[0]!.score + 1e-9) best = [{ theory, score }];
    else if (Math.abs(score - best[0]!.score) <= 1e-9) best.push({ theory, score });
  }
  const pick = best[rng.int(best.length)]!;

  if (canRunLogs) {
    let bestLog: { category: string; attr: string; score: number } | null = null;
    for (const cat of activeCategories(c, view.settings)) {
      for (const a of cat.attributes) {
        const yes = candidates.filter((s) => c.categories.find((k) => k.id === cat.id)!.cards.find((x) => x.id === s[cat.id])?.attrs[a.id]).length;
        const score = (2 * yes * (n - yes)) / n; // expected answers ruled out by a yes/no answer
        if (!bestLog || score > bestLog.score) bestLog = { category: cat.id, attr: a.id, score };
      }
    }
    if (bestLog && bestLog.score > pick.score) return { type: 'runLogs', category: bestLog.category, attr: bestLog.attr };
  }
  return { type: 'makeTheory', theory: pick.theory };
}

function* product(cats: string[], options: Record<string, CardId[]>, i = 0, acc: Selection = {}): Generator<Selection> {
  if (i === cats.length) {
    yield { ...acc };
    return;
  }
  for (const id of options[cats[i]!] ?? []) {
    acc[cats[i]!] = id;
    yield* product(cats, options, i + 1, acc);
  }
}

// ---------------------------------------------------------------------------
// Disproving and voting
// ---------------------------------------------------------------------------

function botDisprove(view: PlayerView, level: BotLevel, rng: Rng): Action {
  const p = view.pending!;
  const valid = p.validCards ?? [];
  if (p.canLie && rng.int(100) < LIE_CHANCE[level]) return { type: 'lie' };
  if (level === 'sharp') {
    // Prefer a card this theorist has already seen from me: it tells them nothing new.
    const alreadyShown = new Set(
      view.log.flatMap(({ event: e }) => (e.type === 'disproved' && e.by === view.me?.id && e.to === p.theorist && e.card ? [e.card] : [])),
    );
    const repeat = valid.filter((id) => alreadyShown.has(id));
    if (repeat.length) return { type: 'disprove', card: repeat[rng.int(repeat.length)]! };
  }
  return { type: 'disprove', card: valid[rng.int(valid.length)]! };
}

function botVote(view: PlayerView, level: BotLevel, rng: Rng): PlayerId {
  const me = view.me!.id;
  const others = view.players.filter((p) => p.id !== me).map((p) => p.id);
  if (level === 'easy' || view.me!.isLeaker) return others[rng.int(others.length)]!;

  // Sharp: catch anyone who claimed they couldn't disprove a theory naming a card I later saw in their hand.
  const known = new Map<PlayerId, Set<CardId>>(others.map((id) => [id, new Set()]));
  let theory: Selection | null = null;
  const claims: Array<{ player: PlayerId; cards: CardId[] }> = [];
  for (const { event: e } of view.log) {
    if (e.type === 'theory') theory = e.theory;
    if (e.type === 'couldNotDisprove' && e.player !== me && theory) claims.push({ player: e.player, cards: Object.values(theory) });
    if (e.type === 'disproved' && e.to === me && e.card) known.get(e.by)?.add(e.card);
    if (e.type === 'playerLeft') e.cards.forEach((id) => known.get(e.player)?.add(id));
  }
  const caught = others.filter((id) => claims.some((cl) => cl.player === id && cl.cards.some((card) => known.get(id)?.has(card))));
  if (caught.length) return caught[rng.int(caught.length)]!;

  // Otherwise: whoever claimed "can't" the most.
  const tally = new Map(others.map((id) => [id, claims.filter((cl) => cl.player === id).length]));
  const max = Math.max(...tally.values());
  const top = others.filter((id) => tally.get(id) === max);
  return top[rng.int(top.length)]!;
}

function theoryKey(t: Selection, cats: string[]): string {
  return cats.map((c) => t[c]).join('|');
}
