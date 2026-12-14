import { describe, expect, it } from 'vitest';
import {
  applyAction,
  AUTO_SHOW_JITTER_MS,
  AUTO_SHOW_MIN_MS,
  DISPROVE_SECONDS,
  nextDeadline,
  seededRng,
  SYSTEM,
  viewFor,
  availableActions,
  type GameState,
  type Selection,
} from '../src/index';
import { act, eventsOf, expectError, newGame, rig, riggedFour } from './helpers';

const ANSWER: Selection = { who: 'intern', how: 'force_push', where: 'server_room' };

/** Pass the current turn without doing anything (server-side skip). */
function skip(s: GameState, now = 0): GameState {
  return act(s, SYSTEM, { type: 'skipTurn' }, now);
}

describe('theories and disproving', () => {
  it('asks players clockwise and logs everyone who could not disprove', () => {
    const s0 = riggedFour();
    // p2 holds none of these, p3 holds pm and unpaid_bill → p3 must choose. p4 is never asked.
    const theory = { who: 'pm', how: 'unpaid_bill', where: 'server_room' };
    const s = act(s0, 'p1', { type: 'makeTheory', theory });
    expect(s.phase).toBe('AWAITING_DISPROVE');
    expect(s.pending?.disprover).toBe('p3');
    expect(s.pending?.validCards.sort()).toEqual(['pm', 'unpaid_bill']);
    expect(s.pending?.auto).toBe(false);
    expect(eventsOf(s, s0.seq)).toEqual([
      { type: 'theory', player: 'p1', theory },
      { type: 'couldNotDisprove', player: 'p2' },
    ]);
  });

  it('wraps around the table and skips the theorist', () => {
    let s = rig(riggedFour(), {
      answer: ANSWER,
      hands: riggedFour().players.reduce((acc, p) => ({ ...acc, [p.id]: p.hand }), {}),
      faceUp: ['dog', 'cable', 'nap_pod'],
      turn: 'p3',
    });
    // p4 has none of founder/friday_deploy/server_room; p1 has founder; p2 has friday_deploy but is after p1.
    s = act(s, 'p3', { type: 'makeTheory', theory: { who: 'founder', how: 'friday_deploy', where: 'server_room' } });
    expect(s.pending?.disprover).toBe('p1');
    expect(s.log.filter((e) => e.event.type === 'couldNotDisprove').map((e) => e.event)).toEqual([
      { type: 'couldNotDisprove', player: 'p4' },
    ]);
  });

  it('only accepts a valid card from the right player', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } });
    expectError(s, 'p2', { type: 'disprove', card: 'pm' }, 'NOT_ALLOWED');
    expectError(s, 'p3', { type: 'disprove', card: 'rooftop' }, 'INVALID_CARD'); // in hand but not named
    expectError(s, 'p3', { type: 'disprove', card: 'intern' }, 'INVALID_CARD'); // named but not in hand
    expectError(s, 'p1', { type: 'endTurn' }, 'WRONG_PHASE');
    s = act(s, 'p3', { type: 'disprove', card: 'unpaid_bill' }, 5000);
    expect(s.phase).toBe('POST_THEORY');
    expect(s.lastTheory).toMatchObject({ theorist: 'p1', disprover: 'p3', card: 'unpaid_bill' });
    expect(s.turn.deadline).toBe(5000 + 45_000);
  });

  it('chooses automatically (after a short random pause) when only one card matches', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'server_room' } }, 10_000);
    expect(s.pending?.disprover).toBe('p3');
    expect(s.pending?.validCards).toEqual(['pm']);
    expect(s.pending?.auto).toBe(true);
    const d = s.pending!.deadline;
    expect(d).toBeGreaterThanOrEqual(10_000 + AUTO_SHOW_MIN_MS);
    expect(d).toBeLessThanOrEqual(10_000 + AUTO_SHOW_MIN_MS + AUTO_SHOW_JITTER_MS);
    expectError(s, SYSTEM, { type: 'timeout' }, 'NOT_DUE', d - 1);
    s = act(s, SYSTEM, { type: 'timeout' }, d);
    expect(s.lastTheory?.card).toBe('pm');
    const shown = s.log.at(-1)!.event;
    expect(shown).toEqual({ type: 'disproved', by: 'p3', to: 'p1', card: 'pm' });
  });

  it('logs "nobody could disprove" and allows naming your own cards (bluffing)', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'founder', how: 'rm_rf', where: 'server_room' } });
    expect(s.phase).toBe('POST_THEORY');
    expect(s.lastTheory).toMatchObject({ disprover: null, card: null });
    expect(s.log.at(-1)!.event).toEqual({ type: 'nobodyDisproved', player: 'p1' });
    expect(s.log.filter((e) => e.event.type === 'couldNotDisprove')).toHaveLength(3);
  });

  it('rejects malformed theories', () => {
    const s = riggedFour();
    expectError(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai' } }, 'INVALID_SELECTION');
    expectError(s, 'p1', { type: 'makeTheory', theory: { who: 'chai', how: 'pm', where: 'pantry' } }, 'INVALID_SELECTION');
    expectError(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'pantry', when: 'lunch' } }, 'INVALID_SELECTION');
    expectError(s, 'p1', { type: 'makeTheory', theory: null as unknown as Selection }, 'INVALID_SELECTION');
    expectError(s, 'p2', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'pantry' } }, 'NOT_YOUR_TURN');
    expectError(s, 'nobody', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'pantry' } }, 'NOT_A_PLAYER');
    expectError(s, 'p1', { type: 'bogus' } as never, 'UNKNOWN_ACTION');
  });

  it('end turn passes to the next player', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'founder', how: 'rm_rf', where: 'server_room' } });
    s = act(s, 'p1', { type: 'endTurn' }, 1234);
    expect(s.phase).toBe('TURN');
    expect(s.turn).toEqual({ playerId: 'p2', number: 2, deadline: 1234 + 45_000 });
  });

  it('is pure: never mutates its input and is deterministic', () => {
    const s = riggedFour();
    const before = JSON.stringify(s);
    const a = applyAction(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'pantry' } }, { now: 5, rng: seededRng(3) });
    const b = applyAction(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'pantry' } }, { now: 5, rng: seededRng(3) });
    expect(JSON.stringify(s)).toBe(before);
    expect(a).toEqual(b);
  });
});

describe('timeouts', () => {
  it('skips the turn when the turn timer runs out', () => {
    const s0 = riggedFour();
    expect(nextDeadline(s0)).toBe(45_000);
    expectError(s0, SYSTEM, { type: 'timeout' }, 'NOT_DUE', 44_999);
    expectError(s0, 'p1', { type: 'timeout' }, 'NOT_ALLOWED', 50_000);
    const s = act(s0, SYSTEM, { type: 'timeout' }, 45_000);
    expect(eventsOf(s, s0.seq)).toEqual([
      { type: 'turnSkipped', player: 'p1', reason: 'timeout' },
      { type: 'turnStarted', player: 'p2', turn: 2 },
    ]);
    expect(s.turn.deadline).toBe(90_000);
  });

  it('picks a random valid card when the disprover runs out of time', () => {
    const picks = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      let s = riggedFour();
      s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } }, 0);
      expect(nextDeadline(s)).toBe(DISPROVE_SECONDS * 1000);
      expect(s.turn.deadline).toBeNull(); // turn clock paused
      s = act(s, SYSTEM, { type: 'timeout' }, DISPROVE_SECONDS * 1000, seededRng(seed));
      expect(['pm', 'unpaid_bill']).toContain(s.lastTheory?.card);
      picks.add(s.lastTheory!.card!);
      expect(s.log.at(-1)!.event).toMatchObject({ type: 'disproved', timedOut: true });
      expect(s.phase).toBe('POST_THEORY');
    }
    expect(picks.size).toBe(2);
  });

  it('starts a disprove clock asked for during the opening briefing from the end of it, for everyone alike', () => {
    let s = riggedFour();
    s.briefingUntil = 15_000;
    // p3 holds two of these: a real choice, asked 2 s into the game.
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } }, 2_000);
    expect(s.pending!.deadline).toBe(15_000 + DISPROVE_SECONDS * 1000);
    expect(nextDeadline(s)).toBe(45_000);
    expectError(s, SYSTEM, { type: 'timeout' }, 'NOT_DUE', 2_000 + DISPROVE_SECONDS * 1000);
    // Everyone else sees the same longer clock, whatever the disprover holds.
    for (const v of ['p1', 'p2', 'p4', null]) expect(viewFor(s, v).pending!.deadline).toBe(45_000);
    expect(viewFor(s, 'p3').pending!.deadline).toBe(45_000);
    // A single match still shows itself after the usual short pause; others still see the longer clock.
    let one = riggedFour();
    one.briefingUntil = 15_000;
    one = act(one, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }, 2_000);
    expect(one.pending!.validCards).toEqual(['pm']);
    expect(one.pending!.deadline).toBeLessThanOrEqual(2_000 + AUTO_SHOW_MIN_MS + AUTO_SHOW_JITTER_MS);
    expect(viewFor(one, 'p1').pending!.deadline).toBe(45_000);
  });

  it('gives a disprove asked for after the briefing the plain clock', () => {
    let s = riggedFour();
    s.briefingUntil = 15_000;
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } }, 20_000);
    expect(s.pending!.deadline).toBe(20_000 + DISPROVE_SECONDS * 1000);
    expect(s.pending!.window).toBeUndefined();
    expect(viewFor(s, 'p1').pending!.deadline).toBe(20_000 + DISPROVE_SECONDS * 1000);
  });

  it('ends the turn when the player sits on a resolved theory too long', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'founder', how: 'rm_rf', where: 'server_room' } }, 1000);
    expect(nextDeadline(s)).toBe(46_000);
    s = act(s, SYSTEM, { type: 'timeout' }, 46_000);
    expect(s.turn.playerId).toBe('p2');
    expect(s.log.some((e) => e.event.type === 'turnEnded' && e.event.reason === 'timeout')).toBe(true);
  });

  it('never times out turns when the timer is off (but disproving still does)', () => {
    let s = riggedFour({ turnSeconds: 0 });
    expect(nextDeadline(s)).toBeNull();
    expectError(s, SYSTEM, { type: 'timeout' }, 'NOT_DUE', 10 ** 9);
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } });
    expect(nextDeadline(s)).toBe(30_000);
  });
});

describe('accusations', () => {
  it('a correct accusation wins and reveals the answer', () => {
    let s = riggedFour();
    expect(viewFor(s, 'p2').answer).toBeNull();
    s = act(s, 'p1', { type: 'accuse', accusation: ANSWER });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.result).toEqual({ reason: 'solved', winner: 'p1' });
    expect(viewFor(s, 'p2').answer).toEqual(ANSWER);
    expect(viewFor(s, null).answer).toEqual(ANSWER);
    expectError(s, 'p2', { type: 'endTurn' }, 'GAME_OVER');
  });

  it('can accuse after a theory resolves', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'founder', how: 'rm_rf', where: 'server_room' } });
    s = act(s, 'p1', { type: 'accuse', accusation: ANSWER });
    expect(s.result?.winner).toBe('p1');
  });

  it('a wrong accusation is public, puts you on a PIP and skips your next 2 turns', () => {
    let s = riggedFour();
    const wrong = { who: 'pm', how: 'force_push', where: 'server_room' };
    s = act(s, 'p1', { type: 'accuse', accusation: wrong });
    const p1 = s.players[0]!;
    expect(p1.pipTurns).toBe(2);
    expect(p1.wrongAccusations).toBe(1);
    expect(s.turn.playerId).toBe('p2');
    // Everyone sees the ruled-out combination.
    const pub = viewFor(s, 'p3').log.map((e) => e.event);
    expect(pub).toContainEqual({ type: 'accused', player: 'p1', accusation: wrong, correct: false });

    // Round 1: p2, p3, p4, then p1 is skipped.
    s = skip(skip(skip(s)));
    expect(s.turn.playerId).toBe('p2');
    expect(s.players[0]!.pipTurns).toBe(1);
    // Round 2: skipped again.
    s = skip(skip(skip(s)));
    expect(s.turn.playerId).toBe('p2');
    expect(s.players[0]!.pipTurns).toBe(0);
    // Round 3: p1 plays and may accuse again.
    s = skip(skip(skip(s)));
    expect(s.turn.playerId).toBe('p1');
    const pipSkips = s.log.filter((e) => e.event.type === 'turnSkipped' && e.event.reason === 'pip');
    expect(pipSkips.map((e) => e.event)).toEqual([
      { type: 'turnSkipped', player: 'p1', reason: 'pip', pipLeft: 1 },
      { type: 'turnSkipped', player: 'p1', reason: 'pip', pipLeft: 0 },
    ]);
    s = act(s, 'p1', { type: 'accuse', accusation: ANSWER });
    expect(s.result?.winner).toBe('p1');
  });

  it('players on a PIP still have to disprove', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'accuse', accusation: { who: 'pm', how: 'chai', where: 'pantry' } });
    // p2's theory: p3 and p4 hold none of these, p1 (on a PIP) holds founder.
    s = act(s, 'p2', { type: 'makeTheory', theory: { who: 'founder', how: 'force_push', where: 'server_room' } });
    expect(s.pending?.disprover).toBe('p1');
  });

  it('three wrong accusations lock you out, but you keep disproving', () => {
    let s = riggedFour();
    const wrong = { who: 'pm', how: 'chai', where: 'pantry' };
    for (let i = 0; i < 3; i++) {
      while (s.turn.playerId !== 'p1') s = skip(s);
      s = act(s, 'p1', { type: 'accuse', accusation: wrong });
    }
    const p1 = s.players[0]!;
    expect(p1.wrongAccusations).toBe(3);
    expect(viewFor(s, 'p2').players[0]!.lockedOut).toBe(true);
    expect(s.log.at(-2)!.event).toEqual({ type: 'lockedOut', player: 'p1' });
    // p1 never gets another turn...
    for (let i = 0; i < 12; i++) {
      expect(s.turn.playerId).not.toBe('p1');
      s = skip(s);
    }
    // ...but still disproves.
    while (s.turn.playerId !== 'p4') s = skip(s);
    s = act(s, 'p4', { type: 'makeTheory', theory: { who: 'founder', how: 'force_push', where: 'server_room' } });
    expect(s.pending?.disprover).toBe('p1');
  });

  it('the case goes cold when everyone is locked out', () => {
    let s = riggedFour();
    const wrong = { who: 'pm', how: 'chai', where: 'pantry' };
    let guard = 0;
    while (s.phase !== 'GAME_OVER' && guard++ < 100) {
      s = act(s, s.turn.playerId, { type: 'accuse', accusation: wrong });
    }
    expect(s.result).toEqual({ reason: 'cold', winner: null });
    expect(s.players.every((p) => p.wrongAccusations === 3)).toBe(true);
    expect(viewFor(s, 'p1').answer).toEqual(ANSWER);
  });
});

describe('players leaving', () => {
  it('turns their hand face-up and removes them from the turn order', () => {
    let s = riggedFour();
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p3' });
    expect(s.log.at(-1)!.event).toEqual({ type: 'playerLeft', player: 'p3', cards: ['pm', 'unpaid_bill', 'rooftop'] });
    const v = viewFor(s, 'p1');
    expect(v.players[2]).toMatchObject({ left: true, revealedHand: ['pm', 'unpaid_bill', 'rooftop'] });
    expect(viewFor(s, null).players[2]!.revealedHand).toEqual(['pm', 'unpaid_bill', 'rooftop']);
    // Turn order: p1 → p2 → p4 → p1.
    s = skip(s);
    expect(s.turn.playerId).toBe('p2');
    s = skip(s);
    expect(s.turn.playerId).toBe('p4');
    // They're also skipped when disproving: p4's theory naming pm goes p1 → p2 → (not p3).
    s = act(s, 'p4', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'rooftop' } });
    expect(s.phase).toBe('POST_THEORY');
    expect(s.lastTheory?.disprover).toBeNull();
  });

  it('skips the turn of an active player who leaves', () => {
    let s = riggedFour();
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p1' });
    expect(s.turn.playerId).toBe('p2');
  });

  it('resolves a pending disprove if the disprover leaves', () => {
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } });
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p3' });
    expect(s.phase).toBe('POST_THEORY');
    expect(['pm', 'unpaid_bill']).toContain(s.lastTheory?.card);
    // They left; they didn't run out of time, so the log mustn't say so.
    const shown = s.log.find((e) => e.event.type === 'disproved')!.event;
    expect(shown).toMatchObject({ type: 'disproved', by: 'p3', left: true });
    expect(shown).not.toHaveProperty('timedOut');
  });

  it("doesn't call the active player away right after saying they left", () => {
    const noAway = (s: GameState, since: number) => {
      const evs = eventsOf(s, since);
      expect(evs[0]).toMatchObject({ type: 'playerLeft', player: 'p1' });
      expect(evs.filter((e) => (e.type === 'turnEnded' || e.type === 'turnSkipped') && e.player === 'p1')).toEqual([
        { type: 'turnEnded', player: 'p1', reason: 'left' },
      ]);
      expect(s.turn.playerId).toBe('p2');
    };
    // Mid-disprove (theorist leaves while p3 is deciding).
    let s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } });
    expect(s.phase).toBe('AWAITING_DISPROVE');
    let since = s.seq;
    noAway(act(s, SYSTEM, { type: 'playerLeft', playerId: 'p1' }), since);
    // While choosing what to do (TURN).
    s = riggedFour();
    since = s.seq;
    noAway(act(s, SYSTEM, { type: 'playerLeft', playerId: 'p1' }), since);
    // After their theory was answered (POST_THEORY).
    s = riggedFour();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'tenx', how: 'rm_rf', where: 'pantry' } });
    s = act(s, SYSTEM, { type: 'timeout' }, s.pending!.deadline);
    expect(s.phase).toBe('POST_THEORY');
    since = s.seq;
    noAway(act(s, SYSTEM, { type: 'playerLeft', playerId: 'p1' }), since);
  });

  it('ends the game when fewer than 2 players remain', () => {
    let s = newGame(3, { includeOptional: false });
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p1' });
    expect(s.phase).not.toBe('GAME_OVER');
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p2' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.result).toEqual({ reason: 'abandoned', winner: null });
    expect(viewFor(s, 'p3').answer).not.toBeNull();
  });

  it('only the server can remove players, and only once', () => {
    let s = riggedFour();
    expectError(s, 'p1', { type: 'playerLeft', playerId: 'p2' }, 'NOT_ALLOWED');
    expectError(s, SYSTEM, { type: 'playerLeft', playerId: 'zz' }, 'NOT_A_PLAYER');
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p2' });
    expectError(s, SYSTEM, { type: 'playerLeft', playerId: 'p2' }, 'NOT_ALLOWED');
    // A player who left can't act.
    s = rig(s, { answer: ANSWER, hands: Object.fromEntries(s.players.map((p) => [p.id, p.hand])), faceUp: s.faceUp, turn: 'p2' });
    s.players[1]!.left = true;
    expectError(s, 'p2', { type: 'endTurn' }, 'NOT_A_PLAYER');
  });

  it('removing a player from a finished game is refused cleanly, however it ended', () => {
    const solved = act(riggedFour(), 'p1', { type: 'accuse', accusation: ANSWER });
    let abandoned = riggedFour();
    for (const id of ['p2', 'p3', 'p4']) abandoned = act(abandoned, SYSTEM, { type: 'playerLeft', playerId: id });
    let leakerAbandoned = newGame(4, { leakerMode: true });
    for (const id of ['p1', 'p2', 'p3']) leakerAbandoned = act(leakerAbandoned, SYSTEM, { type: 'playerLeft', playerId: id });
    for (const s of [solved, abandoned, leakerAbandoned]) {
      expect(s.phase).toBe('GAME_OVER');
      expect(s.vote?.open ?? false).toBe(false);
      for (const p of s.players) {
        const r = applyAction(s, SYSTEM, { type: 'playerLeft', playerId: p.id }, { now: 0, rng: seededRng(1) });
        expect('error' in r && r.error.code).toBe('GAME_OVER');
      }
    }
  });
});

describe('run the logs', () => {
  it('answers privately, uses up the turn, and can be done twice per game', () => {
    let s = riggedFour();
    // Answer: intern (technical, not senior) / force_push / server_room (restricted, not upstairs).
    s = act(s, 'p1', { type: 'runLogs', category: 'who', attr: 'technical' });
    const entry = s.log.find((e) => e.event.type === 'ranLogs')!;
    expect(entry.event).toEqual({ type: 'ranLogs', player: 'p1', category: 'who', attr: 'technical', answer: true });
    expect(viewFor(s, 'p1').log.find((e) => e.seq === entry.seq)!.event).toEqual(entry.event);
    expect(viewFor(s, 'p2').log.find((e) => e.seq === entry.seq)!.event).toEqual({ type: 'ranLogs', player: 'p1' });
    expect(viewFor(s, null).log.find((e) => e.seq === entry.seq)!.event).toEqual({ type: 'ranLogs', player: 'p1' });
    expect(s.turn.playerId).toBe('p2');
    expect(viewFor(s, 'p3').players[0]!.logsUsed).toBe(1);

    while (s.turn.playerId !== 'p1') s = skip(s);
    s = act(s, 'p1', { type: 'runLogs', category: 'where', attr: 'upstairs' });
    expect(s.log.filter((e) => e.event.type === 'ranLogs').at(-1)!.event).toMatchObject({ answer: false });
    while (s.turn.playerId !== 'p1') s = skip(s);
    expectError(s, 'p1', { type: 'runLogs', category: 'who', attr: 'senior' }, 'NOT_ALLOWED');
    expect(availableActions(viewFor(s, 'p1'))).toMatchObject({ runLogs: false, logsLeft: 0 });
  });

  it('only on your turn, before a theory, with a real question', () => {
    let s = riggedFour();
    expectError(s, 'p2', { type: 'runLogs', category: 'who', attr: 'technical' }, 'NOT_YOUR_TURN');
    expectError(s, 'p1', { type: 'runLogs', category: 'who', attr: 'keyboard' }, 'INVALID_SELECTION');
    expectError(s, 'p1', { type: 'runLogs', category: 'when', attr: 'after_hours' }, 'INVALID_SELECTION'); // When is off here
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'founder', how: 'rm_rf', where: 'server_room' } });
    expectError(s, 'p1', { type: 'runLogs', category: 'who', attr: 'technical' }, 'WRONG_PHASE');
  });
});
