// Guided notebook: for first games, the notebook writes in everything that follows from what you
// have seen, with a short reason on the row, so a new player can watch how the deduction works.
// Built only from this player's own view (via the engine's solver), so it never knows more than
// they could have worked out themselves.
import {
  absorb,
  activeCategories,
  allAnswers,
  consistentAnswers,
  findCard,
  gameCase,
  holds,
  initialKnowledge,
  type CardId,
  type PlayerId,
  type PlayerView,
} from '@wasnt-me/engine';
import { ANSWER_COL, cellKey, type Marks } from './notebook';

export interface Guide {
  marks: Marks;
  /** Why a row reads the way it does, by card (only for what the guide worked out itself). */
  why: Record<CardId, string>;
}

const nameIn = (game: PlayerView, id: PlayerId) => game.players.find((p) => p.id === id)?.name ?? 'Someone';

/** "Asha", "Asha and Ben", "Asha, Ben and 2 more". */
function names(list: string[]): string {
  if (list.length <= 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list[0]}, ${list[1]} and ${list.length - 2} more`;
}

export function guidedNotebook(game: PlayerView): Guide {
  const marks: Marks = {};
  const why: Record<CardId, string> = {};
  const me = game.me;
  if (!me) return { marks, why };
  const c = gameCase(game);
  const cats = activeCategories(c, game.settings).filter((cat) => game.categories.includes(cat.id));
  const allCards = cats.flatMap((cat) => cat.cards.map((k) => k.id));
  const players = game.players.map((p) => p.id);
  const others = players.filter((p) => p !== me.id);

  const k = initialKnowledge(game);
  // Leaker mode: any "couldn't disprove" may be a lie, so (unless you are the Leaker) passes prove nothing.
  const distrust = k.distrustCantDisprove;
  // Walk the log once, keeping the turn of each pass and each card shown to someone else.
  const passes: Array<{ player: PlayerId; cards: CardId[]; turn: number }> = [];
  const showed: Array<{ player: PlayerId; cards: CardId[]; turn: number }> = [];
  let theory: CardId[] = [];
  for (const entry of game.log) {
    const e = entry.event;
    if (e.type === 'theory') theory = Object.values(e.theory);
    if (e.type === 'couldNotDisprove' && e.player !== me.id && !distrust) passes.push({ player: e.player, cards: theory, turn: entry.turn });
    if (e.type === 'disproved' && e.by !== me.id && e.to !== me.id) showed.push({ player: e.by, cards: theory, turn: entry.turn });
    absorb(k, entry);
  }

  // Who holds what: you, the table (face-up), or another player.
  const holder = new Map<CardId, PlayerId | 'table'>();
  for (const id of me.hand) holder.set(id, me.id);
  for (const id of game.faceUp) holder.set(id, 'table');
  for (const p of others) for (const id of k.has[p] ?? []) holder.set(id, p);
  const notHeld = new Map<PlayerId, Set<CardId>>(players.map((p) => [p, new Set(k.hasNone[p] ?? [])]));
  // You know your own hand: you hold nothing else.
  for (const id of allCards) if (!me.hand.includes(id)) notHeld.get(me.id)!.add(id);

  // What could still be the answer, from everything you know (tips, logs, passes, wrong accusations).
  const possible = consistentAnswers(k, undefined, c);
  const canBe = new Map(cats.map((cat) => [cat.id, new Set(possible.map((s) => s[cat.id]!))]));
  const catOf = new Map(cats.flatMap((cat) => cat.cards.map((card) => [card.id, cat.id] as const)));
  const answerOut = (id: CardId) => !canBe.get(catOf.get(id)!)?.has(id);
  const answerIn = (id: CardId) => {
    const set = canBe.get(catOf.get(id)!);
    return !!set && set.size === 1 && set.has(id);
  };

  // Work out more holders until nothing changes:
  // - a player showed a card for a theory and every other card in it is accounted for: it's that one;
  // - a card that isn't the answer and that every other player can't hold: the last player has it;
  // - a player whose whole hand is known holds nothing else.
  const handFull = (p: PlayerId) => [...holder.values()].filter((h) => h === p).length >= (game.players.find((x) => x.id === p)?.handCount ?? 0);
  for (let changed = true, guard = 0; changed && guard < 50; guard++) {
    changed = false;
    for (const p of others) {
      if (!handFull(p)) continue;
      for (const id of allCards) {
        if (holder.get(id) === p || notHeld.get(p)!.has(id)) continue;
        notHeld.get(p)!.add(id);
        changed = true;
      }
    }
    for (const s of showed) {
      if (s.cards.some((id) => holder.get(id) === s.player)) continue;
      const fits = s.cards.filter((id) => !holder.has(id) && !notHeld.get(s.player)!.has(id) && !answerIn(id));
      if (fits.length !== 1) continue;
      holder.set(fits[0]!, s.player);
      why[fits[0]!] = `${nameIn(game, s.player)} has it: showed a card on turn ${s.turn}, the rest are ruled out`;
      changed = true;
    }
    for (const id of allCards) {
      if (holder.has(id) || !answerOut(id)) continue;
      const could = others.filter((p) => !notHeld.get(p)!.has(id));
      if (could.length !== 1) continue;
      holder.set(id, could[0]!);
      why[id] = `${nameIn(game, could[0]!)} has it: nobody else can`;
      changed = true;
    }
  }

  // Cheap checks for why a card can't be the answer, so the reason names the clue that did it.
  const byTips = allAnswers(c, game.categories).filter((s) => k.clues.every((cl) => holds(cl, s, c)));
  const tipsAllow = new Set(byTips.flatMap((s) => Object.values(s)));
  const byLogs = byTips.filter((s) => k.facts.every((f) => findCard(c, s[f.category] ?? '')?.attrs[f.attr] === f.value));
  const logsAllow = new Set(byLogs.flatMap((s) => Object.values(s)));

  for (const id of allCards) {
    const h = holder.get(id);
    if (h !== undefined) {
      // Somebody (or the table) has it: it's not the answer, and nobody else holds it.
      for (const p of players) marks[cellKey(id, p)] = h === p ? 'check' : 'x';
      marks[cellKey(id, ANSWER_COL)] = 'x';
      continue;
    }
    for (const p of players) if (notHeld.get(p)!.has(id)) marks[cellKey(id, p)] = 'x';
    if (answerIn(id)) {
      for (const p of players) marks[cellKey(id, p)] = 'x';
      marks[cellKey(id, ANSWER_COL)] = 'check';
      why[id] = 'The answer: nothing else fits';
      continue;
    }
    if (answerOut(id)) {
      marks[cellKey(id, ANSWER_COL)] = 'x';
      why[id] = !tipsAllow.has(id)
        ? 'Your tip rules it out'
        : !logsAllow.has(id)
          ? 'Your log result rules it out'
          : 'Can’t fit what you know';
      continue;
    }
    const passed = passes.filter((ps) => ps.cards.includes(id));
    if (passed.length) {
      const who = [...new Set(passed.map((ps) => nameIn(game, ps.player)))];
      why[id] = `${names(who)} couldn’t show it (turn ${passed.map((ps) => ps.turn).filter((t, i, a) => a.indexOf(t) === i).join(', ')})`;
    }
  }
  return { marks, why };
}
