// Bots must play fair: they decide from their own PlayerView only, never from secrets.
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  botAction,
  categoryOfCard,
  clone,
  createGame,
  DEFAULT_SETTINGS,
  getCase,
  seededRng,
  shuffle,
  SYSTEM,
  viewFor,
  type BotLevel,
  type CardId,
  type GameState,
  type PlayerId,
  type PlayerView,
} from '../src/index';

/** Every point in some all-bot games where a bot had a decision to make. */
function decisionPoints(seed: number, leakerMode: boolean): Array<{ s: GameState; id: PlayerId; level: BotLevel }> {
  const rng = seededRng(seed);
  const levels: BotLevel[] = ['sharp', 'easy', 'sharp', 'easy'];
  let s = createGame(
    { ...DEFAULT_SETTINGS, leakerMode, includeOptional: seed % 2 === 0 },
    levels.map((bot, i) => ({ id: `b${i}`, name: `Bot ${i}`, avatar: { emoji: '', color: '#FF5A36' }, bot })),
    rng,
    0,
  );
  const out: Array<{ s: GameState; id: PlayerId; level: BotLevel }> = [];
  for (let step = 0; step < 3000 && !(s.phase === 'GAME_OVER' && !s.vote?.open); step++) {
    if (s.phase === 'AWAITING_DISPROVE' && (s.pending!.validCards.length === 0 || s.pending!.lied)) {
      const r = applyAction(s, SYSTEM, { type: 'timeout' }, { now: s.pending!.deadline, rng });
      if ('error' in r) throw new Error(r.error.message);
      s = r.state;
      continue;
    }
    const id = s.phase === 'AWAITING_DISPROVE' ? s.pending!.disprover : s.phase === 'GAME_OVER' ? s.players.find((p) => !s.vote!.votes[p.id])!.id : s.turn.playerId;
    const level = levels[Number(id.slice(1))]!;
    if (step % 3 === 0) out.push({ s, id, level });
    const action = botAction(viewFor(s, id), level, rng);
    const r = applyAction(s, id, action!, { now: step * 1000, rng });
    if ('error' in r) throw new Error(r.error.message);
    s = r.state;
  }
  return out;
}

/**
 * The same game with everything `id` can't know dealt differently: other players' hands and the
 * answer reshuffled, their clues swapped out, and (if it isn't `id`) the Leaker moved.
 */
function scrambleSecrets(state: GameState, id: PlayerId, seed: number): GameState {
  const s = clone(state);
  const me = s.players.find((p) => p.id === id)!;
  const rng = seededRng(seed);
  const c = getCase(s.caseId);
  const others = s.players.filter((p) => p.id !== id && !p.left);
  const hidden: CardId[] = shuffle([...others.flatMap((p) => p.hand), ...s.categories.map((c) => s.answer[c]!)], rng);
  // Keep the answer one card per category: deal it back from the same categories' hidden cards.
  for (const cat of s.categories) {
    const byCat = hidden.filter((card) => categoryOfCard(c, card) === cat);
    const pick = byCat[rng.int(byCat.length)]!;
    hidden.splice(hidden.indexOf(pick), 1);
    s.answer[cat] = pick;
  }
  for (const p of others) p.hand = hidden.splice(0, p.hand.length);
  for (const p of others) p.clues = [];
  if (s.leaker && s.leaker !== id) s.leaker = others.find((p) => p.id !== s.leaker)?.id ?? s.leaker;
  expect(me.hand).toEqual(state.players.find((p) => p.id === id)!.hand);
  return s;
}

function deepFreeze<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const x of Object.values(v)) deepFreeze(x);
    Object.freeze(v);
  }
  return v;
}

describe('bots only see their own PlayerView', () => {
  it("the view a bot gets holds none of the other players' secrets", () => {
    for (const leakerMode of [false, true]) {
      for (const { s, id } of decisionPoints(3, leakerMode)) {
        const v: PlayerView = viewFor(s, id);
        for (const p of v.players) if (p.id !== id && !p.left) expect(p.revealedHand).toBeNull();
        for (const p of v.players) expect(Object.keys(p)).not.toContain('hand');
        // Only my own clues, and only the log details meant for me.
        const secretFor = s.log.filter((e) => e.secret && !e.secret.for.includes(id));
        for (const e of secretFor) {
          const seen = v.log.find((x) => x.seq === e.seq)!.event as unknown as Record<string, unknown>;
          for (const f of e.secret!.fields) expect(seen[f]).toBeUndefined();
        }
        if (s.phase !== 'GAME_OVER') expect(v.answer).toBeNull();
        if (v.pending && v.pending.disprover !== id) expect(v.pending.validCards).toBeNull();
        if (!v.me!.isLeaker) expect(v.me!.leaksLeft).toBe(0);
      }
    }
  });

  it('decide the same whatever the hidden cards, clues and Leaker are', () => {
    let checked = 0;
    for (const leakerMode of [false, true]) {
      for (let seed = 1; seed <= 3; seed++) {
        for (const { s, id, level } of decisionPoints(seed, leakerMode)) {
          if (s.phase === 'GAME_OVER') continue; // the answer is public by then
          const view = viewFor(s, id);
          const other = scrambleSecrets(s, id, seed * 1000 + checked);
          // The secrets really differ ...
          expect(other).not.toEqual(s);
          // ... but this bot can't tell the two games apart ...
          expect(viewFor(other, id)).toEqual(view);
          // ... so it makes exactly the same move, even from a frozen copy it can't write to.
          const a = botAction(view, level, seededRng(checked));
          const b = botAction(deepFreeze(viewFor(other, id)), level, seededRng(checked));
          expect(b).toEqual(a);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});
