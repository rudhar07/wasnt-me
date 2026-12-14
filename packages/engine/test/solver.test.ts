import { describe, expect, it } from 'vitest';
import {
  absorb,
  activeCategories,
  allAnswers,
  applyAction,
  consistentAnswers,
  gameCase,
  hindsightFor,
  initialKnowledge,
  isConsistent,
  seededRng,
  shuffle,
  SYSTEM,
  viewFor,
  type Case,
  type CardId,
  type GameState,
  type Knowledge,
  type Selection,
} from '../src/index';
import { act, newGame, riggedFour } from './helpers';

// ---------------------------------------------------------------------------
// A tiny case so we can brute-force every possible deal.
// ---------------------------------------------------------------------------
const mini: Case = {
  id: 'mini',
  title: 'Mini',
  story: '',
  reveal: { template: '{a} {b} {c}.', headline: '', reportTitle: '', causeLabel: '', footnote: '' },
  chatChannel: '#x',
  clueSenders: ['@x'],
  categories: (['a', 'b', 'c'] as const).map((cat) => ({
    id: cat,
    label: cat,
    optional: false,
    attributes: [{ id: 'odd', question: '?', clue: { yes: 'y', no: 'n' } }],
    clueForms: { is: 'is {ref}', isNot: 'not {ref}' },
    cards: [1, 2, 3].map((i) => ({
      id: `${cat}${i}`,
      name: `${cat}${i}`,
      short: `${cat}${i}`,
      emoji: '•',
      phrase: `${cat}${i}`,
      ref: `${cat}${i}`,
      attrs: { odd: i % 2 === 1 },
    })),
  })),
};
const CATS = ['a', 'b', 'c'];
const PLAYERS = ['me', 'p', 'q'];

/** All ways to give `cards` to p and q with 2 cards each. */
function deals(cards: CardId[]): Array<Record<string, CardId[]>> {
  const out: Array<Record<string, CardId[]>> = [];
  const n = cards.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const p = cards.filter((_, i) => mask & (1 << i));
    if (p.length !== 2) continue;
    out.push({ p, q: cards.filter((_, i) => !(mask & (1 << i))) });
  }
  return out;
}

function bruteForce(k: Knowledge): Selection[] {
  return allAnswers(mini, CATS).filter((ans) => {
    const ansCards = Object.values(ans);
    if (ansCards.some((x) => k.myHand.includes(x))) return false;
    if (k.notAnswers.some((w) => CATS.every((c) => w[c] === ans[c]))) return false;
    for (const f of k.facts) {
      const card = mini.categories.find((cc) => cc.id === f.category)!.cards.find((x) => x.id === ans[f.category])!;
      if (card.attrs[f.attr] !== f.value) return false;
    }
    const all = mini.categories.flatMap((cc) => cc.cards.map((x) => x.id));
    const unknown = all.filter((x) => !k.myHand.includes(x) && !ansCards.includes(x));
    return deals(unknown).some((d) => {
      for (const pl of ['p', 'q']) {
        if ((k.has[pl] ?? []).some((x) => !d[pl]!.includes(x))) return false;
        if ((k.hasNone[pl] ?? []).some((x) => d[pl]!.includes(x))) return false;
      }
      return k.hasOneOf.every((cl) => cl.cards.some((x) => d[cl.player]!.includes(x)));
    });
  });
}

describe('consistency solver', () => {
  it('matches brute force on hundreds of random small scenarios', () => {
    const rng = seededRng(2024);
    const all = mini.categories.flatMap((cc) => cc.cards.map((x) => x.id));
    for (let trial = 0; trial < 300; trial++) {
      // A true world: answer + a deal of 2 cards to each of me, p, q.
      const answer: Selection = Object.fromEntries(CATS.map((c) => [c, `${c}${1 + rng.int(3)}`]));
      const rest = shuffle(all.filter((x) => !Object.values(answer).includes(x)), rng);
      const hands: Record<string, CardId[]> = { me: rest.slice(0, 2), p: rest.slice(2, 4), q: rest.slice(4, 6) };
      const k: Knowledge = {
        caseId: 'mini',
        categories: CATS,
        me: 'me',
        myHand: hands.me!,
        faceUp: [],
        players: PLAYERS,
        handSize: { me: 2, p: 2, q: 2 },
        has: { me: [], p: [], q: [] },
        hasNone: { me: [], p: [], q: [] },
        hasOneOf: [],
        notAnswers: [],
        clues: [],
        facts: [],
        theory: null,
        distrustCantDisprove: false,
      };
      // Random TRUE constraints.
      for (let i = 0; i < 1 + rng.int(5); i++) {
        const pl = rng.int(2) ? 'p' : 'q';
        const roll = rng.int(4);
        const card = all[rng.int(all.length)]!;
        if (roll === 0 && hands[pl]!.includes(card)) k.has[pl]!.push(card);
        else if (roll === 1 && !hands[pl]!.includes(card)) k.hasNone[pl]!.push(card);
        else if (roll === 2) {
          const three = shuffle([...all], rng).slice(0, 3);
          if (three.some((x) => hands[pl]!.includes(x))) k.hasOneOf.push({ player: pl, cards: three });
        } else {
          const wrong = Object.fromEntries(CATS.map((c) => [c, `${c}${1 + rng.int(3)}`]));
          if (CATS.some((c) => wrong[c] !== answer[c])) k.notAnswers.push(wrong);
        }
      }
      if (rng.int(3) === 0) k.facts.push({ category: 'b', attr: 'odd', value: ['b1', 'b3'].includes(answer.b!) });

      const expected = bruteForce(k).map((s) => JSON.stringify(s)).sort();
      const actual = consistentAnswers(k, undefined, mini).map((s) => JSON.stringify(s)).sort();
      expect(actual).toEqual(expected);
      expect(isConsistent(k, answer, mini)).toBe(true);
    }
  });

  it('never rules out the true answer for anyone, at any point of a real game', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = seededRng(seed);
      let s: GameState = newGame(3 + (seed % 4), { includeOptional: seed % 2 === 0, evenDeal: seed % 3 === 0 }, seed);
      const c = gameCase(s);
      const cats = activeCategories(c, s.settings);
      for (let step = 0; step < 120 && s.phase !== 'GAME_OVER'; step++) {
        let r;
        const actor = s.turn.playerId;
        if (s.phase === 'AWAITING_DISPROVE') {
          const p = s.pending!;
          r = applyAction(s, p.disprover, { type: 'disprove', card: p.validCards[rng.int(p.validCards.length)]! }, { now: 0, rng });
        } else if (s.phase === 'POST_THEORY') r = applyAction(s, actor, { type: 'endTurn' }, { now: 0, rng });
        else if (rng.int(10) === 0 && s.players.find((p) => p.id === actor)!.logsUsed < 2) {
          const cat = cats[rng.int(cats.length)]!;
          r = applyAction(s, actor, { type: 'runLogs', category: cat.id, attr: cat.attributes[0]!.id }, { now: 0, rng });
        } else if (rng.int(12) === 0) {
          r = applyAction(s, actor, { type: 'accuse', accusation: Object.fromEntries(cats.map((k) => [k.id, k.cards[rng.int(k.cards.length)]!.id])) }, { now: 0, rng });
        } else {
          r = applyAction(s, actor, { type: 'makeTheory', theory: Object.fromEntries(cats.map((k) => [k.id, k.cards[rng.int(k.cards.length)]!.id])) }, { now: 0, rng });
        }
        if ('error' in r) throw new Error(r.error.message);
        s = r.state;
      }
      for (const p of s.players) {
        const view = viewFor(s, p.id);
        const k = initialKnowledge(view);
        expect(isConsistent(k, s.answer, c)).toBe(true);
        for (const entry of view.log) {
          if (entry.event.type === 'gameOver' || (entry.event.type === 'accused' && entry.event.correct)) break;
          if (absorb(k, entry)) expect(isConsistent(k, s.answer, c), `seed ${seed} player ${p.id} seq ${entry.seq}`).toBe(true);
        }
      }
    }
  });
});

describe('hindsight', () => {
  /** p1 makes theories that force specific cards to be shown; everyone else passes. */
  function scripted(): GameState {
    let s = riggedFour({ turnSeconds: 0 });
    const theories: Selection[] = [
      { who: 'tenx', how: 'force_push', where: 'server_room' }, // p2 shows tenx
      { who: 'intern', how: 'friday_deploy', where: 'server_room' }, // p2 shows friday_deploy
      { who: 'intern', how: 'force_push', where: 'pingpong' }, // p2 shows pingpong
      { who: 'pm', how: 'force_push', where: 'server_room' }, // p3 shows pm
      { who: 'intern', how: 'unpaid_bill', where: 'server_room' }, // p3 shows unpaid_bill
      { who: 'intern', how: 'force_push', where: 'rooftop' }, // p3 shows rooftop
      { who: 'designer', how: 'force_push', where: 'server_room' }, // p4 shows designer
      { who: 'intern', how: 'chai', where: 'server_room' }, // p4 shows chai
      // Now p4's 3rd card is the Server Room or the Boardroom, so 2 answers remain...
      { who: 'intern', how: 'force_push', where: 'boardroom' }, // ...until p4 shows the Boardroom
    ];
    for (const theory of theories) {
      while (s.turn.playerId !== 'p1') s = act(s, SYSTEM, { type: 'skipTurn' });
      s = act(s, 'p1', { type: 'makeTheory', theory });
      if (s.phase === 'AWAITING_DISPROVE') s = act(s, SYSTEM, { type: 'timeout' }, s.pending!.deadline);
      s = act(s, 'p1', { type: 'endTurn' });
    }
    return s;
  }

  it('starts from what your hand and the face-up cards allow and narrows with every card shown', () => {
    const s0 = riggedFour();
    const k0 = initialKnowledge(viewFor(s0, 'p1'));
    expect(consistentAnswers(k0)).toHaveLength(4 * 4 * 4);

    const s = scripted();
    const k = initialKnowledge(viewFor(s, 'p1'));
    const counts: number[] = [];
    for (const entry of viewFor(s, 'p1').log) if (absorb(k, entry)) counts.push(consistentAnswers(k).length);
    expect(counts[0]).toBe(48); // tenx is ruled out
    for (let i = 1; i < counts.length; i++) expect(counts[i]!).toBeLessThanOrEqual(counts[i - 1]!);
    expect(counts.at(-2)).toBe(2);
    expect(consistentAnswers(k)).toEqual([{ who: 'intern', how: 'force_push', where: 'server_room' }]);
  });

  it('finds the first solvable turn and compares it with the accusation', () => {
    let s = scripted();
    const h = hindsightFor(s, 'p1');
    expect(h.solvableTurn).not.toBeNull();
    expect(h.firstChanceTurn).toBe(h.solvableTurn); // it became solvable on p1's own turn
    expect(h.accusedTurn).toBeNull();

    while (s.turn.playerId !== 'p1') s = act(s, SYSTEM, { type: 'skipTurn' });
    s = act(s, 'p1', { type: 'accuse', accusation: { who: 'intern', how: 'force_push', where: 'server_room' } });
    const after = hindsightFor(s, 'p1');
    expect(after.solvableTurn).toBe(h.solvableTurn);
    expect(after.accusedTurn).toBe(s.turn.number);
    expect(after.accusedTurn!).toBeGreaterThan(after.firstChanceTurn!);

    // Others only saw "p2 showed p1 a card": they never get to one answer.
    const p3 = hindsightFor(s, 'p3');
    expect(p3.solvableTurn).toBeNull();
    expect(p3.remainingAtEnd).toBeGreaterThan(1);
  });

  it('uses your logs answers and clues', () => {
    let s = riggedFour({ turnSeconds: 0 });
    s.players[0]!.clues = [{ type: 'DOUBLE_NO', category: 'who', cards: ['pm', 'designer'], sender: '@x' }];
    const k = initialKnowledge(viewFor(s, 'p1'));
    expect(consistentAnswers(k)).toHaveLength(2 * 4 * 4);
    s = act(s, 'p1', { type: 'runLogs', category: 'who', attr: 'senior' }); // intern → not senior
    const k2 = initialKnowledge(viewFor(s, 'p1'));
    for (const e of viewFor(s, 'p1').log) absorb(k2, e);
    // who ∈ {intern, tenx} minus senior ones → intern only.
    expect(new Set(consistentAnswers(k2).map((x) => x.who))).toEqual(new Set(['intern']));
    // Another player gets nothing from p1's logs run.
    const k3 = initialKnowledge(viewFor(s, 'p2'));
    for (const e of viewFor(s, 'p2').log) expect(absorb(k3, e)).toBe(false);
  });
});
