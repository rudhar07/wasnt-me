// Computer players. A bot decides ONLY from its own PlayerView, exactly like a human client.
//  - easy: plays like a casual player. It crosses off cards it has seen (now and then a shown card
//    only sinks in a couple of turns later), reads its own clue if it's a simple one, notices when
//    nobody could disprove its theory, now and then runs the logs, and with two answers left sometimes
//    goes with a hunch (a wrong guess costs it a PIP, like anyone else). It never accuses before a
//    full round has gone by.
//  - sharp: plays like a good player with a notebook. It reasons with the full consistency solver
//    but doesn't catch every hint from other players' exchanges, picks one of the theories that
//    should rule out about the most answers (or a log question, when one clearly beats them),
//    accuses once one answer is left, and with two left takes a calculated guess when someone
//    else looks close to solving it.
import { activeCategories, categoryOfCard, gameCase } from './case';
import { allAnswers, holds } from './clues';
import { AUTO_SHOW_JITTER_MS, AUTO_SHOW_MIN_MS, leakerPassDelay } from './game';
import { absorb, consistentAnswers, initialKnowledge } from './solver';
import type { Action, BotLevel, Case, CardId, ClueLogic, PlayerId, PlayerView, Rng, Selection } from './types';
import { availableActions } from './view';

/** Chance that a Leaker bot pretends it can't disprove when it's allowed to. */
const LIE_CHANCE: Record<BotLevel, number> = { easy: 30, sharp: 45 };
/** Easy: chance that a card shown to it isn't noted until it has had this many more turns. */
const EASY_SLIP = { chance: 0.25, turns: 2 } as const;
/** Easy: chance, each turn with exactly two answers left (and no wrong guess yet), of a hunch. */
const EASY_HUNCH = 0.3;
/** Easy: chance, each turn while lots is still open, of running the logs. */
const EASY_LOGS = { chance: 0.15, minAnswers: 20 } as const;
/**
 * Everyone: theories are the heart of the game (and what a new player learns from watching), so a
 * bot never runs the logs on its first turn, only now and then on its second, never twice in a
 * row, and never right after the previous player ran them.
 */
const LOGS_ON_SECOND_TURN = 0.2;
/** Sharp: a log question has to beat the best theory by this much to be worth the turn. */
const SHARP_LOG_EDGE = 1.25;
/** Sharp: chance of missing what an exchange between two other players proves. */
const SHARP_MISS = { disproved: 0.3, couldNot: 0.2 } as const;
/** Sharp: theories scoring at least this share of the best one are all fair picks. */
const SHARP_NEAR_BEST = 0.85;
/** Sharp: chance of a calculated guess between the last two answers when someone else looks close. */
const SHARP_GAMBLE = 0.5;
/** Clue kinds an easy bot can't be bothered to work through. */
const EASY_SKIPS_CLUE: ReadonlySet<ClueLogic['type']> = new Set(['PAIR_NOT', 'IF_THEN', 'EITHER']);

/** The action this bot wants to take right now, or null if it has nothing to do. */
export function botAction(view: PlayerView, level: BotLevel, rng: Rng): Action | null {
  const me = view.me;
  if (!me || me.left) return null;
  const can = availableActions(view);
  if (can.disprove) return botDisprove(view, level, rng);
  if (can.vote) return view.vote?.mine ? null : { type: 'vote', playerId: botVote(view, level, rng) };
  if (!can.makeTheory && !can.endTurn && !can.accuse) return null;

  const c = gameCase(view);
  const logsOk = can.runLogs && logsFitNow(view);
  let candidates = level === 'sharp' ? sharpCandidates(view, true) : easyCandidates(view, c);
  if (candidates.length === 0) candidates = allAnswers(c, view.categories); // never stall
  // An easy bot lets a full round go by (everyone, itself included, has had a turn before this
  // one) before it accuses, even when it's sure, so a first game against easy bots can't be
  // over before the newcomer has had a proper go.
  const mayAccuse = can.accuse && (level !== 'easy' || everyoneHasPlayed(view));
  if (mayAccuse && candidates.length === 1) return { type: 'accuse', accusation: candidates[0]! };
  if (level === 'easy' && mayAccuse && candidates.length === 2 && noWrongGuessYet(view) && !candidates.some((a) => namesShownCard(view, a)) && chance(view, `hunch:${view.turn.number}`) < EASY_HUNCH) {
    return { type: 'accuse', accusation: candidates[rng.int(2)]! };
  }
  if (level === 'sharp' && mayAccuse && candidates.length === 2 && noWrongGuessYet(view) && someoneLooksClose(view) && chance(view, `gamble:${view.turn.number}`) < SHARP_GAMBLE) {
    return { type: 'accuse', accusation: candidates[rng.int(2)]! };
  }
  if (can.endTurn) return { type: 'endTurn' };
  if (!can.makeTheory) return null;
  if (level === 'easy') {
    if (logsOk && candidates.length >= EASY_LOGS.minAnswers && chance(view, `logs:${view.turn.number}`) < EASY_LOGS.chance) {
      const cats = activeCategories(c, view.settings).filter((k) => k.attributes.length);
      const cat = cats[rng.int(cats.length)];
      if (cat) return { type: 'runLogs', category: cat.id, attr: cat.attributes[rng.int(cat.attributes.length)]!.id };
    }
    // Even a casual player doesn't ask something it has asked before (the same people would answer
    // the same way), and never twice in a row, as long as there's anything else left to ask.
    const asked = ownTheories(view);
    const last = asked.at(-1);
    const askedBefore = new Set(asked);
    let theory = randomTheory(candidates, view.categories, rng);
    for (let tries = 0; tries < 12 && askedBefore.has(theoryKey(theory, view.categories)); tries++) {
      const other = randomTheory(candidates, view.categories, rng);
      if (theoryKey(other, view.categories) !== last) theory = other;
    }
    return { type: 'makeTheory', theory };
  }
  return sharpTurn(view, c, candidates, logsOk, rng);
}

/** Whether running the logs this turn would look natural (see LOGS_ON_SECOND_TURN). */
function logsFitNow(view: PlayerView): boolean {
  const me = view.me?.id;
  const myTurns = view.log.filter((l) => l.event.type === 'turnStarted' && l.event.player === me).length;
  if (myTurns <= 1) return false;
  if (myTurns === 2 && chance(view, `logs-early:${view.turn.number}`) >= LOGS_ON_SECOND_TURN) return false;
  // The last move anyone made, and my own last move: neither may be a log run.
  const moves = view.log.filter((l) => l.event.type === 'theory' || l.event.type === 'ranLogs');
  if (moves.at(-1)?.event.type === 'ranLogs') return false;
  const myLast = moves.findLast((l) => 'player' in l.event && l.event.player === me);
  return myLast?.event.type !== 'ranLogs';
}

/**
 * A full round has gone by before this turn: every player still in the game (and allowed to
 * accuse), this one included, had a turn before the current one.
 */
export function everyoneHasPlayed(view: PlayerView): boolean {
  const started = new Set<PlayerId>();
  for (const l of view.log) if (l.event.type === 'turnStarted' && l.event.turn < view.turn.number) started.add(l.event.player);
  return view.players.every((p) => p.left || p.lockedOut || started.has(p.id));
}

/**
 * It names a card this bot has been shown. One that hasn't sunk in yet (EASY_SLIP) is an honest
 * slip in a theory, but accusing with it, in front of whoever showed it, is one nobody would make.
 */
function namesShownCard(view: PlayerView, s: Selection): boolean {
  const cards = new Set(Object.values(s));
  return view.log.some(({ event: e }) => e.type === 'disproved' && e.to === view.me?.id && !!e.card && cards.has(e.card));
}

/** The theories this bot has made so far, oldest first (as `theoryKey`s). */
function ownTheories(view: PlayerView): string[] {
  return view.log.flatMap(({ event: e }) => (e.type === 'theory' && e.player === view.me?.id ? [theoryKey(e.theory, view.categories)] : []));
}

function noWrongGuessYet(view: PlayerView): boolean {
  return view.players.find((p) => p.id === view.me?.id)?.wrongAccusations === 0;
}

/**
 * A steady coin for this bot at this game moment: the same view always gives the same answer, so
 * a bot asked twice about one decision never changes its mind (and the game's rng isn't touched).
 */
function chance(view: PlayerView, salt: string): number {
  const key = `${view.gameId}|${view.me?.id}|${salt}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 0x1_0000_0000;
}

// ---------------------------------------------------------------------------
// What could the answer be?
// ---------------------------------------------------------------------------

/** What a casual player has worked out: the answers its notes still allow. */
export function easyCandidates(view: PlayerView, c: Case = gameCase(view)): Selection[] {
  const me = view.me?.id;
  const seen = new Set<CardId>([...(view.me?.hand ?? []), ...view.faceUp]);
  for (const p of view.players) for (const id of p.revealedHand ?? []) seen.add(id);
  // Nobody could disprove my theory: its cards I don't hold must be the answer (unless someone may be lying).
  const trust = !(view.leakerMode && !view.me?.isLeaker);
  const fixed: Selection = {};
  const facts: Array<{ category: string; attr: string; value: boolean }> = [];
  const myTurns = view.log.filter((l) => l.event.type === 'turnStarted' && l.event.player === me).map((l) => l.seq);
  // Accusations that turned out wrong, its own or anyone's: the whole table saw those.
  const wrong = new Set<string>();
  let theory: Selection | null = null;
  for (const { seq, event: e } of view.log) {
    if (e.type === 'accused' && !e.correct) wrong.add(theoryKey(e.accusation, view.categories));
    if (e.type === 'theory') theory = e.player === me ? e.theory : null;
    if (e.type === 'playerLeft') e.cards.forEach((id) => seen.add(id));
    if (e.type === 'disproved' && e.to === me && e.card) {
      const slipped = chance(view, `slip:${seq}`) < EASY_SLIP.chance && myTurns.filter((t) => t > seq).length < EASY_SLIP.turns;
      if (!slipped) seen.add(e.card);
    }
    if (e.type === 'nobodyDisproved' && e.player === me && theory && trust) {
      for (const cat of view.categories) if (!seen.has(theory[cat]!)) fixed[cat] = theory[cat]!;
    }
    if (e.type === 'ranLogs' && e.player === me && e.category && e.attr && e.answer !== undefined) {
      facts.push({ category: e.category, attr: e.attr, value: e.answer });
    }
  }
  const clues = (view.me?.clues ?? []).filter((k) => !EASY_SKIPS_CLUE.has(k.type));
  return allAnswers(c, view.categories).filter(
    (s) =>
      view.categories.every((cat) => !seen.has(s[cat]!) && (fixed[cat] === undefined || fixed[cat] === s[cat])) &&
      !wrong.has(theoryKey(s, view.categories)) &&
      clues.every((k) => holds(k, s, c)) &&
      facts.every((f) => c.categories.find((k) => k.id === f.category)?.cards.find((x) => x.id === s[f.category])?.attrs[f.attr] === f.value),
  );
}

/**
 * Every answer this player's view still allows (the full solver). With `human`, the way a sharp
 * bot sees it: now and then it misses what an exchange between two other players proved.
 */
export function sharpCandidates(view: PlayerView, human = false): Selection[] {
  const k = initialKnowledge(view);
  const me = view.me?.id;
  let theorist: PlayerId | null = null;
  for (const entry of view.log) {
    const e = entry.event;
    if (e.type === 'theory') theorist = e.player;
    if (human && theorist !== me) {
      if (e.type === 'disproved' && e.to !== me && e.by !== me && chance(view, `miss:${entry.seq}`) < SHARP_MISS.disproved) continue;
      if (e.type === 'couldNotDisprove' && e.player !== me && chance(view, `miss:${entry.seq}`) < SHARP_MISS.couldNot) continue;
    }
    absorb(k, entry);
  }
  return consistentAnswers(k);
}

/**
 * Public signs that another player is about to solve it: since my last turn nobody could
 * disprove someone's theory (outside Leaker mode, where that may be a lie), or the game is
 * dragging on.
 */
function someoneLooksClose(view: PlayerView): boolean {
  const me = view.me?.id;
  const active = view.players.filter((p) => !p.left && !p.lockedOut).length;
  if (view.turn.number > 6 * Math.max(1, active)) return true;
  if (view.leakerMode) return false;
  const since = view.log.findLast((l) => l.event.type === 'turnStarted' && l.event.player === me && l.turn < view.turn.number)?.seq ?? -1;
  return view.log.some((l) => l.seq > since && l.event.type === 'nobodyDisproved' && l.event.player !== me);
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
  const tried = new Set(ownTheories(view));
  const fresh = (t: Selection) => !tried.has(theoryKey(t, view.categories));
  const all = [...product(view.categories, options)];
  const pool = all.some(fresh) ? all.filter(fresh) : all;

  let best: { theory: Selection; score: number }[] = [];
  const scored: { theory: Selection; score: number }[] = [];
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
    scored.push({ theory, score });
    if (!best.length || score > best[0]!.score + 1e-9) best = [{ theory, score }];
    else if (Math.abs(score - best[0]!.score) <= 1e-9) best.push({ theory, score });
  }
  // A good player doesn't always find the very best question: any close one will do.
  const top = best[0]!.score;
  const near = scored.filter((x) => x.score >= top * SHARP_NEAR_BEST - 1e-9);
  const pick = near[rng.int(near.length)]!;

  if (canRunLogs) {
    let bestLog: { category: string; attr: string; score: number } | null = null;
    for (const cat of activeCategories(c, view.settings)) {
      for (const a of cat.attributes) {
        const yes = candidates.filter((s) => c.categories.find((k) => k.id === cat.id)!.cards.find((x) => x.id === s[cat.id])?.attrs[a.id]).length;
        const score = (2 * yes * (n - yes)) / n; // expected answers ruled out by a yes/no answer
        if (!bestLog || score > bestLog.score) bestLog = { category: cat.id, attr: a.id, score };
      }
    }
    if (bestLog && bestLog.score > top * SHARP_LOG_EDGE) return { type: 'runLogs', category: bestLog.category, attr: bestLog.attr };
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
  // Not anyone who left: had the Leaker left, there'd be no vote.
  const stayed = view.players.filter((p) => p.id !== me && !p.left).map((p) => p.id);
  const others = stayed.length ? stayed : view.players.filter((p) => p.id !== me).map((p) => p.id);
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

// ---------------------------------------------------------------------------
// Thinking time
// ---------------------------------------------------------------------------

/** Base thinking time per move, in ms: [min, max] before the difficulty extras. */
const THINK: Record<Action['type'], [number, number]> = {
  makeTheory: [1900, 3200],
  runLogs: [2400, 3800],
  accuse: [3200, 4400],
  endTurn: [800, 1500],
  disprove: [1000, 2000],
  lie: [1000, 2000],
  vote: [1500, 3000],
  // Never a bot's own move, but keep the table complete.
  timeout: [1000, 2000],
  skipTurn: [1000, 2000],
  playerLeft: [1000, 2000],
};
/**
 * No bot move ever lands faster or slower than this (before the room's time scale), except a
 * disprove, which takes what an automatic show would (see botThinkMs).
 */
export const BOT_THINK_MS = { min: 800, max: 8000 } as const;

/**
 * How long a person would take over this move, in ms: quick for an obvious one, longer when
 * there's news to take in or a lot riding on it. Never instant, never a drag.
 */
export function botThinkMs(view: PlayerView, level: BotLevel, action: Action, rng: Rng): number {
  const [lo, hi] = THINK[action.type];
  let ms = lo + rng.int(hi - lo + 1);
  const me = view.me?.id;
  const lastOwnTurn = view.log.findLast((l) => l.event.type === 'turnStarted' && l.event.player === me && l.turn < view.turn.number);
  // What happened since my last turn that I'd want to read before deciding.
  const news = view.log.filter(
    (l) => l.seq > (lastOwnTurn?.seq ?? -1) && ['disproved', 'couldNotDisprove', 'nobodyDisproved', 'accused', 'playerLeft'].includes(l.event.type),
  ).length;
  switch (action.type) {
    case 'makeTheory':
    case 'runLogs': {
      if (!lastOwnTurn) ms += 900; // first turn: reading the hand and clue
      ms += Math.min(news, 6) * (level === 'sharp' ? 220 : 140);
      break;
    }
    case 'accuse': {
      // Checking the notes once more; a guess between two takes a deep breath.
      const sure = (level === 'sharp' ? sharpCandidates(view, true) : easyCandidates(view)).length === 1;
      ms += sure ? 600 : 2200;
      break;
    }
    case 'endTurn': {
      // A card was just shown to me: note it down.
      if (view.lastTheory && view.lastTheory.theorist === me && view.lastTheory.card) ms += 700;
      break;
    }
    case 'disprove':
      // Drawn exactly like a single card's automatic show (in Leaker mode, like a pass), whatever
      // the bot holds: a quick show would otherwise tell the table it had just the one card, a slow
      // one that it had several.
      return view.leakerMode ? leakerPassDelay({ now: 0, rng, timeScale: 1 }) : AUTO_SHOW_MIN_MS + rng.int(AUTO_SHOW_JITTER_MS + 1);
    case 'vote':
      ms += view.players.length * 250;
      break;
    default:
      break;
  }
  // (The shortest turn timer is 30 s, so the cap keeps every move well inside it.)
  return Math.round(Math.max(BOT_THINK_MS.min, Math.min(ms, BOT_THINK_MS.max)));
}
