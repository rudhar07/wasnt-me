import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  listCases,
  activeCategories,
  clone,
  clueCards,
  LOGS_PER_GAME,
  applyAction,
  createGame,
  DISPROVE_SECONDS,
  gameCase,
  nextDeadline,
  secretsRevealed,
  seededRng,
  SYSTEM,
  viewFor,
  type Action,
  type CardId,
  type GameState,
  type PlayerId,
  type Selection,
} from '../src/index';
import { makePlayers, riggedFour, settings, act } from './helpers';

const SENTINEL = '__SECRET';
const SECRET_DEADLINE = 987_654_321_987;

/**
 * Replace everything `viewer` must not know with sentinel values. If any sentinel
 * survives into viewFor(tainted, viewer), the projection leaked a secret.
 */
function taint(state: GameState, viewer: PlayerId | null): GameState {
  const s = clone(state);
  const over = s.phase === 'GAME_OVER';
  const revealed = secretsRevealed(state);
  // Leaker mode: who the Leaker is (and how many lies they have left) is secret until voting closes.
  if (!revealed && s.leaker && s.leaker !== viewer) {
    s.leaker = `${SENTINEL}_LEAKER`;
    s.leaksLeft = SECRET_DEADLINE;
  }
  if (s.vote?.open) {
    for (const voter of Object.keys(s.vote.votes)) if (voter !== viewer) s.vote.votes[voter] = `${SENTINEL}_VOTE`;
  }
  for (const p of s.players) {
    if (p.id !== viewer && !p.left && !revealed) p.hand = p.hand.map((_, i) => `${SENTINEL}_HAND_${p.id}_${i}`);
    // Clues are never public, not even after a player leaves.
    if (p.id !== viewer) {
      p.clues = p.clues.map((_, i) => ({
        type: 'DOUBLE_NO',
        category: `${SENTINEL}_CLUE_${p.id}_${i}`,
        cards: [`${SENTINEL}_CLUE_A`, `${SENTINEL}_CLUE_B`],
        sender: `${SENTINEL}_SENDER`,
      }));
    }
  }
  if (!over) {
    for (const cat of Object.keys(s.answer)) s.answer[cat] = `${SENTINEL}_ANSWER_${cat}`;
  }
  for (const entry of s.log) {
    // Every secret log field goes public once secrets are revealed (for the case replay).
    const entitled = (viewer && entry.secret?.for.includes(viewer)) || revealed;
    if (entry.secret && !entitled) {
      const e = entry.event as unknown as Record<string, unknown>;
      for (const f of entry.secret.fields) e[f] = `${SENTINEL}_LOG_${entry.seq}_${f}`;
    }
  }
  if (s.pending && s.pending.disprover !== viewer) {
    s.pending.validCards = s.pending.validCards.map((_, i) => `${SENTINEL}_VALID_${i}`);
    s.pending.deadline = SECRET_DEADLINE;
  }
  if (s.lastTheory && s.lastTheory.card && viewer !== s.lastTheory.theorist && viewer !== s.lastTheory.disprover) {
    s.lastTheory.card = `${SENTINEL}_SHOWN`;
  }
  return s;
}

/** Card ids `viewer` may legitimately see right now (per §11 of the spec). */
function allowedIds(state: GameState, viewer: PlayerId | null): Set<CardId> {
  const ok = new Set<CardId>(state.faceUp);
  const me = state.players.find((p) => p.id === viewer);
  me?.hand.forEach((c) => ok.add(c));
  me?.clues.forEach((clue) => clueCards(clue).forEach((c) => ok.add(c)));
  const revealed = secretsRevealed(state);
  for (const p of state.players) if (p.left || revealed) p.hand.forEach((c) => ok.add(c));
  for (const { event: e } of state.log) {
    // Publicly named cards: theories and accusations are announced to the table.
    if (e.type === 'theory') Object.values(e.theory).forEach((c) => ok.add(c));
    if (e.type === 'accused') Object.values(e.accusation).forEach((c) => ok.add(c));
    if (e.type === 'disproved' && e.card && ((me && (e.to === me.id || e.by === me.id)) || revealed)) ok.add(e.card);
  }
  if (state.phase === 'GAME_OVER') Object.values(state.answer).forEach((c) => ok.add(c));
  return ok;
}

function checkViews(state: GameState): void {
  const c = gameCase(state);
  const allIds = c.categories.flatMap((cat) => cat.cards.map((k) => k.id));
  const viewers: Array<PlayerId | null> = [...state.players.map((p) => p.id), null, 'spectator-x'];
  for (const viewer of viewers) {
    const view = viewFor(state, viewer);
    // Which spare cards are in play is public (it says nothing about who holds them).
    expect(view.extras).toEqual(state.extras ?? []);
    const json = JSON.stringify({ ...view, extras: undefined });

    // 1. Taint check.
    const tainted = JSON.stringify(viewFor(taint(state, viewer), viewer));
    expect(tainted.includes(SENTINEL), `taint leak to ${viewer}: ${tainted}`).toBe(false);
    expect(tainted.includes(String(SECRET_DEADLINE)), `pending deadline leak to ${viewer}`).toBe(false);

    // 2. Literal card-id scan: no card from another player's hand (or the answer) unless allowed.
    const allowed = allowedIds(state, viewer);
    for (const id of allIds) {
      if (!allowed.has(id)) expect(json.includes(`"${id}"`), `card ${id} leaked to ${viewer}`).toBe(false);
    }

    // 3. Structural checks.
    if (state.phase !== 'GAME_OVER') expect(view.answer).toBeNull();
    expect(json.includes('"secret"')).toBe(false);
    if (state.pending && state.pending.disprover !== viewer) {
      expect(view.pending?.validCards).toBeNull();
      expect(view.pending?.auto).toBeNull();
      expect(view.pending?.canLie).toBeNull();
      // The nominal clock (longer only for a disprove asked for during the opening briefing).
      expect(view.pending?.deadline).toBe(state.pending.startedAt + (state.pending.window ?? DISPROVE_SECONDS * 1000));
    }
    for (const p of view.players) {
      if (p.id !== viewer && !p.left) expect(p.revealedHand).toBeNull();
      if (!p.left && !secretsRevealed(state)) expect(p.finalHand ?? null).toBeNull();
    }
    if (!secretsRevealed(state)) {
      expect(view.leaker).toBeNull();
      expect(view.vote?.votes ?? null).toBeNull();
      if (state.leaker !== viewer) expect(view.me?.leaksLeft ?? 0).toBe(0);
      expect(json.includes('"lie"') && state.leaker !== viewer).toBe(false);
    }
  }
}

/** Drive a random but legal-ish game from a list of choice numbers. */
function randomGame(n: number, includeOptional: boolean, seed: number, choices: number[]): GameState[] {
  const rng = seededRng(seed);
  const caseId = listCases()[seed % listCases().length]!.id;
  let s = createGame(settings({ caseId, includeOptional, turnSeconds: 45, leakerMode: seed % 2 === 0, evenDeal: seed % 3 !== 1 }), makePlayers(n), rng, 0);
  // As the room deals it: an opening briefing, so early disproves get a longer clock.
  if (seed % 4 !== 0) s.briefingUntil = 15_000;
  const states = [s];
  const c = gameCase(s);
  const cats = activeCategories(c, s.settings);
  let now = 0;
  let i = 0;
  const next = (): number => choices[i++ % choices.length]! + i;
  const randomSel = (): Selection => Object.fromEntries(cats.map((cat) => [cat.id, cat.cards[next() % cat.cards.length]!.id]));

  for (let step = 0; step < choices.length && !(s.phase === 'GAME_OVER' && !s.vote?.open); step++) {
    now += 1000 + (next() % 5000);
    const roll = next() % 100;
    let actor: PlayerId = s.turn.playerId;
    let action: Action;
    if (s.phase === 'GAME_OVER') {
      // Leaker vote: random votes, someone leaving mid-vote, sometimes let the timer close it.
      const voters = s.players.filter((p) => !p.left && !s.vote!.votes[p.id] && !s.vote!.gone?.includes(p.id));
      if (roll < 8 && voters.length) {
        actor = SYSTEM;
        action = { type: 'playerLeft', playerId: voters[next() % voters.length]!.id };
      } else if (roll < 85 && voters.length) {
        const voter = voters[next() % voters.length]!;
        const others = s.players.filter((p) => p.id !== voter.id);
        actor = voter.id;
        action = { type: 'vote', playerId: others[next() % others.length]!.id };
      } else {
        actor = SYSTEM;
        now = Math.max(now, nextDeadline(s)!);
        action = { type: 'timeout' };
      }
    } else if (roll < 4) {
      const stillHere = s.players.filter((p) => !p.left);
      actor = SYSTEM;
      action = { type: 'playerLeft', playerId: stillHere[next() % stillHere.length]!.id };
    } else if (s.phase === 'AWAITING_DISPROVE') {
      const p = s.pending!;
      // (The Leaker can only pretend inside the pass window.)
      if (p.canLie && roll < 30 && now <= (p.lieUntil ?? Infinity)) {
        actor = p.disprover;
        action = { type: 'lie' };
      } else if (roll < 70 && p.validCards.length > 0 && !p.lied) {
        actor = p.disprover;
        action = { type: 'disprove', card: p.validCards[next() % p.validCards.length]! };
      } else {
        actor = SYSTEM;
        now = Math.max(now, nextDeadline(s)!);
        action = { type: 'timeout' };
      }
    } else if (s.phase === 'TURN') {
      const me = s.players.find((p) => p.id === actor)!;
      if (roll < 70) action = { type: 'makeTheory', theory: randomSel() };
      else if (roll < 78 && me.logsUsed < LOGS_PER_GAME) {
        const cat = cats[next() % cats.length]!;
        action = { type: 'runLogs', category: cat.id, attr: cat.attributes[next() % cat.attributes.length]!.id };
      } else if (roll < 85) action = { type: 'accuse', accusation: randomSel() };
      else {
        actor = SYSTEM;
        now = Math.max(now, nextDeadline(s)!);
        action = { type: 'timeout' };
      }
    } else {
      // POST_THEORY
      if (roll < 70) action = { type: 'endTurn' };
      else if (roll < 85) action = { type: 'accuse', accusation: randomSel() };
      else {
        actor = SYSTEM;
        action = { type: 'skipTurn' };
      }
    }
    const r = applyAction(s, actor, action, { now, rng });
    if ('error' in r) throw new Error(`random game hit ${r.error.code} for ${JSON.stringify(action)}`);
    s = r.state;
    states.push(s);
  }
  return states;
}

describe('leak test (property-based)', () => {
  it('no view ever contains another hand, a card shown to someone else, or the answer before GAME_OVER', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 6 }),
        fc.boolean(),
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        fc.array(fc.nat({ max: 10_000 }), { minLength: 10, maxLength: 120 }),
        (n, includeOptional, seed, choices) => {
          for (const state of randomGame(n, includeOptional, seed, choices)) checkViews(state);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('the taint check catches a deliberately leaky projection', () => {
    // Sanity check of the harness itself: a shown card is visible to the theorist only.
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } });
    s = act(s, 'p3', { type: 'disprove', card: 'pm' });
    const forP2 = JSON.stringify(viewFor(taint(s, 'p2'), 'p2'));
    expect(forP2.includes(SENTINEL)).toBe(false);
    const leaky = { ...viewFor(s, 'p2'), log: s.log }; // pretend we forgot to redact
    expect(JSON.stringify(leaky).includes('"card":"pm"')).toBe(true);
    expect(viewFor(s, 'p1').lastTheory?.card).toBe('pm');
    expect(viewFor(s, 'p3').lastTheory?.card).toBe('pm');
    expect(viewFor(s, 'p2').lastTheory?.card).toBeNull();
    expect(viewFor(s, null).lastTheory?.card).toBeNull();
  });

  it('an automatic single-card reveal looks identical to a normal one for everyone else', () => {
    const single = act(riggedFour(), 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'server_room' } });
    const multi = act(riggedFour(), 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } });
    for (const viewer of ['p1', 'p2', 'p4', null]) {
      const a = viewFor(single, viewer).pending!;
      const b = viewFor(multi, viewer).pending!;
      expect({ ...a, theory: null }).toEqual({ ...b, theory: null });
    }
    expect(viewFor(single, 'p3').pending?.auto).toBe(true);
  });
});
