import { describe, expect, it } from 'vitest';
import {
  absorb,
  applyAction,
  createGame,
  DISPROVE_SECONDS,
  gameCase,
  initialKnowledge,
  isConsistent,
  AUTO_SHOW_JITTER_MS,
  AUTO_SHOW_MIN_MS,
  LEAKER_LIE_MS,
  LEAKER_LIES,
  LEAKER_PASS_MAX_MS,
  leakerPassDelay,
  POINTS,
  seededRng,
  SYSTEM,
  VOTE_SECONDS,
  viewFor,
  availableActions,
  activeCategories,
  botAction,
  type GameState,
} from '../src/index';
import { act, expectError, makePlayers, newGame, riggedFour, settings, skipPasses } from './helpers';

const ANSWER = { who: 'intern', how: 'force_push', where: 'server_room' };

/** riggedFour with Leaker mode on and p3 as the Leaker. */
function leakerFour(): GameState {
  const s = riggedFour({ leakerMode: true });
  s.leaker = 'p3';
  s.leaksLeft = LEAKER_LIES;
  return s;
}

describe('Leaker mode setup', () => {
  it('needs 4+ players and picks one secret Leaker', () => {
    expect(newGame(3, { leakerMode: true }).leaker).toBeNull();
    expect(newGame(3, { leakerMode: true }).settings.leakerMode).toBe(false);
    expect(newGame(4, { leakerMode: false }).leaker).toBeNull();
    const leakers = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const g = createGame(settings({ leakerMode: true }), makePlayers(5), seededRng(seed), 0);
      expect(g.leaksLeft).toBe(LEAKER_LIES);
      leakers.add(g.leaker!);
      for (const p of g.players) {
        const v = viewFor(g, p.id);
        expect(v.leaker).toBeNull();
        expect(v.me!.isLeaker).toBe(p.id === g.leaker);
        expect(v.me!.leaksLeft).toBe(p.id === g.leaker ? LEAKER_LIES : 0);
        expect(v.leakerMode).toBe(true);
      }
      expect(viewFor(g, null).leaker).toBeNull();
    }
    expect(leakers.size).toBe(5);
  });
});

describe('lying', () => {
  it('only the Leaker, only when they must disprove, and it looks like an honest "can\'t"', () => {
    let s = leakerFour();
    // p2 holds nothing named, p3 (Leaker) holds pm and rooftop: a real choice of card, or a lie.
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'rooftop' } }, 1000);
    // p2 can't disprove, but in Leaker mode that still shows as a public "deciding" step,
    // the same as the Leaker's, so a lie can't be told apart by its shape.
    expect(s.pending).toMatchObject({ disprover: 'p2', validCards: [] });
    const passView = viewFor(s, 'p1').pending;
    expect(availableActions(viewFor(s, 'p2')).disprove).toBe(false);
    s = skipPasses(s);
    expect(s.pending).toMatchObject({ disprover: 'p3', auto: false, canLie: true });
    expect(s.pending!.deadline).toBe(s.pending!.startedAt + DISPROVE_SECONDS * 1000);
    expect(Object.keys(viewFor(s, 'p1').pending!)).toEqual(Object.keys(passView!));
    // Others see the nominal 30 s window for both, never the short real deadline of a pass.
    expect(passView!.deadline).toBe(1000 + DISPROVE_SECONDS * 1000);
    expect(viewFor(s, 'p1').pending!.deadline).toBe(s.pending!.startedAt + DISPROVE_SECONDS * 1000);
    expect(viewFor(s, 'p3').pending).toMatchObject({ canLie: true, auto: false });
    expect(availableActions(viewFor(s, 'p3')).lie).toBe(true);
    for (const v of ['p1', 'p2', 'p4', null]) expect(viewFor(s, v).pending?.canLie).toBeNull();
    expectError(s, 'p1', { type: 'lie' }, 'NOT_ALLOWED');

    // Pretending is only possible inside the window an honest pass could take.
    const { startedAt, passAt, lieUntil } = s.pending!;
    expect(lieUntil).toBe(startedAt + LEAKER_LIE_MS);
    expect(LEAKER_LIE_MS).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
    expectError(s, 'p3', { type: 'lie' }, 'NOT_ALLOWED', lieUntil! + 1);
    // A quick lie stays private until the moment drawn for an honest pass.
    s = act(s, 'p3', { type: 'lie' }, startedAt);
    expect(s.leaksLeft).toBe(1);
    expect(s.pending).toMatchObject({ disprover: 'p3', lied: true, deadline: passAt });
    expect(s.log.some((e) => e.event.type === 'couldNotDisprove' && e.event.player === 'p3')).toBe(false);
    expect(availableActions(viewFor(s, 'p3')).disprove).toBe(false);
    expect(viewFor(s, 'p1').pending).toEqual(viewFor(skipPasses(act(leakerFour(), 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'rooftop' } }, 1000)), 'p1').pending);
    s = skipPasses(s);
    // p4 holds chai, so p4 now has to show it.
    expect(s.pending?.disprover).toBe('p4');
    const lieEntry = s.log.find((e) => e.event.type === 'couldNotDisprove' && e.event.player === 'p3')!;
    expect(lieEntry.event).toEqual({ type: 'couldNotDisprove', player: 'p3', lie: true });
    // Everyone else sees exactly what an honest "couldn't disprove" looks like.
    const honest = s.log.find((e) => e.event.type === 'couldNotDisprove' && e.event.player === 'p2')!;
    for (const v of ['p1', 'p2', 'p4', null]) {
      const seen = viewFor(s, v).log.find((e) => e.seq === lieEntry.seq)!.event;
      expect(seen).toEqual({ type: 'couldNotDisprove', player: 'p3' });
      expect(Object.keys(seen)).toEqual(Object.keys(viewFor(s, v).log.find((e) => e.seq === honest.seq)!.event));
    }
    expect(viewFor(s, 'p3').log.find((e) => e.seq === lieEntry.seq)!.event).toMatchObject({ lie: true });
  });

  it('a lie can end with nobody disproving, and the Leaker only gets two', () => {
    let s = leakerFour();
    s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
    s = skipPasses(act(s, 'p3', { type: 'lie' }));
    expect(s.phase).toBe('POST_THEORY');
    expect(s.lastTheory?.disprover).toBeNull();
    s = act(s, 'p1', { type: 'endTurn' });
    s = skipPasses(act(s, 'p2', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
    s = skipPasses(act(s, 'p3', { type: 'lie' }));
    expect(s.leaksLeft).toBe(0);
    s = act(s, 'p2', { type: 'endTurn' });
    while (s.turn.playerId !== 'p4') s = act(s, SYSTEM, { type: 'skipTurn' });
    s = skipPasses(act(s, 'p4', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
    // p1, p2 have nothing; p3 must now show pm (and it's automatic again).
    expect(s.pending).toMatchObject({ disprover: 'p3', canLie: false, auto: true });
    expectError(s, 'p3', { type: 'lie' }, 'NOT_ALLOWED');
  });

  it('a Leaker with one matching card is shown automatically like anyone else, so the timing never gives them away', () => {
    // p1 names two of their own cards: whoever shows must hold exactly one match.
    const theory = { who: 'founder', how: 'rm_rf', where: 'rooftop' };
    let s = skipPasses(act(leakerFour(), 'p1', { type: 'makeTheory', theory }, 0));
    expect(s.pending).toMatchObject({ disprover: 'p3', validCards: ['rooftop'], canLie: true, auto: true });
    const leakerDeadline = s.pending!.deadline - s.pending!.startedAt;
    expect(leakerDeadline).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
    expect(s.pending!.lieUntil).toBeLessThanOrEqual(s.pending!.deadline);
    expect(viewFor(s, 'p3').pending).toMatchObject({ auto: true, canLie: true });
    s = act(s, SYSTEM, { type: 'timeout' }, s.pending!.deadline);
    // Not a "ran out of time" pick: an honest single match never shows that either.
    expect(s.log.at(-1)!.event).toEqual({ type: 'disproved', by: 'p3', to: 'p1', card: 'rooftop' });

    // An honest player with one match is shown in the same window.
    const honest = leakerFour();
    honest.leaker = 'p2';
    const h = skipPasses(act(honest, 'p1', { type: 'makeTheory', theory }, 0));
    expect(h.pending).toMatchObject({ disprover: 'p3', auto: true, canLie: false });
    expect(h.pending!.deadline - h.pending!.startedAt).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
  });

  it('a Leaker with one matching card gets a fair window to decide, and the card still goes at a time an honest show could take', () => {
    const theory = { who: 'founder', how: 'rm_rf', where: 'rooftop' };
    const undecided: number[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed);
      let s = act(leakerFour(), 'p1', { type: 'makeTheory', theory }, 0, rng);
      // p2 has nothing: let that pass go public (with this seed's draws, so p3's time varies too).
      s = act(s, SYSTEM, { type: 'timeout' }, s.pending!.deadline, rng);
      const p = s.pending!;
      expect(p).toMatchObject({ disprover: 'p3', validCards: ['rooftop'], canLie: true, auto: true });
      // At least 15 s to read the theory and choose (the old window could be under 2 s).
      expect(LEAKER_LIE_MS).toBeGreaterThanOrEqual(15_000);
      expect(p.lieUntil! - p.startedAt).toBe(LEAKER_LIE_MS);
      expect(viewFor(s, 'p3').pending!.lieUntil).toBe(p.lieUntil);
      // Left alone, the card is shown only after the window, and never later than an honest show.
      expect(p.deadline).toBeGreaterThanOrEqual(p.lieUntil!);
      expect(p.deadline - p.startedAt).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
      undecided.push(p.deadline - p.startedAt);
      // Everyone else still sees the same nominal 30 s clock.
      for (const v of ['p1', 'p2', 'p4', null]) expect(viewFor(s, v).pending!.deadline).toBe(p.startedAt + DISPROVE_SECONDS * 1000);

      // A lie at the last moment is still allowed and goes public when the drawn pass would, or
      // at once if that's already gone (an honest pass can take that long too). One a moment
      // later is refused.
      expectError(s, 'p3', { type: 'lie' }, 'NOT_ALLOWED', p.lieUntil! + 1);
      let late = act(s, 'p3', { type: 'lie' }, p.lieUntil!);
      if (p.passAt! > p.lieUntil!) {
        expect(late.pending).toMatchObject({ disprover: 'p3', lied: true, deadline: p.passAt });
        late = act(late, SYSTEM, { type: 'timeout' }, p.passAt!);
      }
      expect(late.pending?.disprover).toBe('p4');
      expect(late.log.at(-1)!.event).toEqual({ type: 'couldNotDisprove', player: 'p3', lie: true });
      // A quick lie still waits for the drawn pass time.
      const quick = act(s, 'p3', { type: 'lie' }, p.startedAt + 500);
      expect(quick.pending).toMatchObject({ lied: true, deadline: Math.max(p.startedAt + 500, p.passAt!) });
      // Showing the card is up to them at any time, like anyone with one match.
      expect(act(s, 'p3', { type: 'disprove', card: 'rooftop' }, p.startedAt + 9000).lastTheory).toMatchObject({ disprover: 'p3', card: 'rooftop' });
      // Running out the window shows the card as an automatic show, never a "ran out of time" pick.
      const shown = act(s, SYSTEM, { type: 'timeout' }, p.deadline);
      expect(shown.log.at(-1)!.event).toEqual({ type: 'disproved', by: 'p3', to: 'p1', card: 'rooftop' });
    }
    // The undecided show time isn't on the dot (which would give the Leaker away), it's spread out.
    expect(new Set(undecided).size).toBeGreaterThan(20);

    // With no lies left there's nothing to decide: one card is shown as quickly as anyone's.
    const spent = leakerFour();
    spent.leaksLeft = 0;
    const q = skipPasses(act(spent, 'p1', { type: 'makeTheory', theory }, 0));
    expect(q.pending).toMatchObject({ disprover: 'p3', canLie: false, auto: true });
    expect(q.pending!.lieUntil).toBeUndefined();
  });

  it('honest passes and single-card shows stay quick, with a tail long enough to hide a slow lie', () => {
    const rng = seededRng(5);
    const draws = Array.from({ length: 4000 }, () => leakerPassDelay({ now: 0, rng }));
    const sorted = [...draws].sort((a, b) => a - b);
    expect(sorted[0]).toBeGreaterThanOrEqual(AUTO_SHOW_MIN_MS);
    expect(sorted.at(-1)).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
    // Most are over in a few seconds...
    expect(sorted[Math.floor(draws.length / 2)]).toBeLessThan(3200);
    expect(draws.reduce((a, b) => a + b, 0) / draws.length).toBeLessThan(5600);
    // ...but plenty run as long as a Leaker who reads the theory before pretending.
    expect(draws.filter((d) => d >= 12_000).length / draws.length).toBeGreaterThan(0.1);
    expect(draws.filter((d) => d >= LEAKER_LIE_MS).length / draws.length).toBeGreaterThan(0.05);
    // The draw that starts after the lie window ends the way those long honest ones do.
    const late = Array.from({ length: 500 }, () => leakerPassDelay({ now: 0, rng }, LEAKER_LIE_MS));
    expect(Math.min(...late)).toBeGreaterThanOrEqual(LEAKER_LIE_MS);
    expect(Math.max(...late)).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
    const tail = draws.filter((d) => d >= LEAKER_LIE_MS);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(Math.abs(mean(late) - mean(tail))).toBeLessThan(600);

    // Without Leaker mode nothing changes: one matching card shows in 1.5–4 s.
    for (let seed = 1; seed <= 20; seed++) {
      const s = act(riggedFour(), 'p1', { type: 'makeTheory', theory: { who: 'founder', how: 'rm_rf', where: 'rooftop' } }, 0, seededRng(seed));
      expect(s.pending).toMatchObject({ disprover: 'p3', auto: true, canLie: false });
      expect(s.pending!.deadline).toBeGreaterThanOrEqual(AUTO_SHOW_MIN_MS);
      expect(s.pending!.deadline).toBeLessThanOrEqual(AUTO_SHOW_MIN_MS + AUTO_SHOW_JITTER_MS);
    }
  });

  it('a Leaker who leaves before their lie lands shows a real card instead of outing themselves', () => {
    let s = leakerFour();
    s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'server_room' } }, 0));
    s = act(s, 'p3', { type: 'lie' }, s.pending!.startedAt);
    expect(s.pending?.lied).toBe(true);
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p3' }, s.pending!.startedAt + 1);
    // Their hand (with pm) is now face-up: a "couldn't disprove" from them would give the lie away.
    expect(s.log.some((e) => e.event.type === 'couldNotDisprove' && e.event.player === 'p3')).toBe(false);
    expect(s.lastTheory).toMatchObject({ disprover: 'p3', card: 'pm' });
    expect(s.leaksLeft).toBe(LEAKER_LIES);
  });

  it('timing out as the Leaker shows a real card', () => {
    let s = leakerFour();
    s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'server_room' } }, 0));
    s = act(s, SYSTEM, { type: 'timeout' }, s.pending!.deadline);
    expect(s.lastTheory).toMatchObject({ disprover: 'p3', card: 'pm' });
    expect(s.leaksLeft).toBe(LEAKER_LIES);
  });
});

describe('the vote and scoring', () => {
  function endSolvedBy(s: GameState, who: string): GameState {
    while (s.turn.playerId !== who) s = act(s, SYSTEM, { type: 'skipTurn' });
    return act(s, who, { type: 'accuse', accusation: ANSWER }, 10_000);
  }

  it('opens after the reveal, keeps the Leaker secret until everyone has voted, then scores', () => {
    let s = leakerFour();
    s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
    s = skipPasses(act(s, 'p3', { type: 'lie' }));
    s = act(s, 'p1', { type: 'endTurn' });
    s = endSolvedBy(s, 'p2');
    expect(s.phase).toBe('GAME_OVER');
    expect(s.vote).toEqual({ open: true, deadline: 10_000 + VOTE_SECONDS * 1000, votes: {} });
    expect(s.scores).toBeNull();
    const v = viewFor(s, 'p1');
    expect(v.answer).toEqual(ANSWER); // the answer is revealed right away...
    expect(v.leaker).toBeNull(); // ...the Leaker isn't
    expect(v.log.some((e) => e.event.type === 'couldNotDisprove' && 'lie' in e.event)).toBe(false);
    expect(availableActions(v).vote).toBe(true);

    expectError(s, 'p1', { type: 'vote', playerId: 'p1' }, 'INVALID_SELECTION');
    expectError(s, 'p1', { type: 'endTurn' }, 'GAME_OVER');
    s = act(s, 'p1', { type: 'vote', playerId: 'p3' });
    s = act(s, 'p2', { type: 'vote', playerId: 'p4' });
    expect(viewFor(s, 'p4').vote).toMatchObject({ open: true, voted: ['p1', 'p2'], mine: null, votes: null });
    expect(viewFor(s, 'p1').vote?.mine).toBe('p3');
    s = act(s, 'p3', { type: 'vote', playerId: 'p1' });
    s = act(s, 'p4', { type: 'vote', playerId: 'p2' });

    expect(s.vote?.open).toBe(false);
    // p2 solved (+3). Only p1 found the Leaker (+1). 1 of 3 right → the table was fooled → Leaker +2.
    expect(s.scores).toEqual({ p1: POINTS.rightVote, p2: POINTS.solved, p3: POINTS.leakerFooledTable, p4: 0 });
    const after = viewFor(s, 'p4');
    expect(after.leaker).toBe('p3');
    expect(after.vote?.votes).toEqual({ p1: 'p3', p2: 'p4', p3: 'p1', p4: 'p2' });
    expect(after.log.find((e) => e.event.type === 'couldNotDisprove' && e.event.player === 'p3')!.event).toMatchObject({ lie: true });
    expect(after.log.at(-1)!.event.type).toBe('voteClosed');
  });

  it('never vote for someone who left: a vote only opens when the Leaker stayed', () => {
    let s = leakerFour();
    s = endSolvedBy(s, 'p2');
    expect(s.vote?.open).toBe(true);
    for (const level of ['easy', 'sharp'] as const) {
      for (let seed = 0; seed < 40; seed++) {
        const v = viewFor(s, 'p1');
        v.players = v.players.map((p) => (p.id === 'p4' ? { ...p, left: true } : p));
        expect(botAction(v, level, seededRng(seed))).not.toEqual({ type: 'vote', playerId: 'p4' });
      }
    }
  });

  it('a table that catches the Leaker denies them the bonus; the vote also closes on a timer', () => {
    let s = endSolvedBy(leakerFour(), 'p1');
    s = act(s, 'p1', { type: 'vote', playerId: 'p3' });
    s = act(s, 'p2', { type: 'vote', playerId: 'p3' });
    expectError(s, SYSTEM, { type: 'timeout' }, 'NOT_DUE', 10_000 + VOTE_SECONDS * 1000 - 1);
    s = act(s, SYSTEM, { type: 'timeout' }, 10_000 + VOTE_SECONDS * 1000);
    expect(s.scores).toEqual({ p1: POINTS.solved + POINTS.rightVote, p2: POINTS.rightVote, p3: 0, p4: 0 });
    expectError(s, 'p4', { type: 'vote', playerId: 'p3' }, 'GAME_OVER');
  });

  it('someone leaving during the vote is no longer waited for, and their hand stays hidden', () => {
    let s = endSolvedBy(leakerFour(), 'p1');
    s = act(s, 'p1', { type: 'vote', playerId: 'p3' });
    s = act(s, 'p2', { type: 'vote', playerId: 'p3' });
    s = act(s, 'p3', { type: 'vote', playerId: 'p1' });
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p4' }, 11_000);
    expect(s.vote?.open).toBe(false);
    expect(s.scores).toEqual({ p1: POINTS.solved + POINTS.rightVote, p2: POINTS.rightVote, p3: 0, p4: 0 });
    expectError(s, SYSTEM, { type: 'playerLeft', playerId: 'p4' }, 'GAME_OVER');

    // Leaving before everyone else has voted: still open, nothing about their cards comes out.
    let t = endSolvedBy(leakerFour(), 'p1');
    t = act(t, SYSTEM, { type: 'playerLeft', playerId: 'p3' }, 11_000);
    expect(t.vote?.open).toBe(true);
    expect(viewFor(t, 'p1').players[2]!.revealedHand).toBeNull();
    expect(t.log.some((e) => e.event.type === 'playerLeft')).toBe(false);
    expectError(t, SYSTEM, { type: 'playerLeft', playerId: 'p3' }, 'NOT_ALLOWED');
    expectError(t, 'p3', { type: 'vote', playerId: 'p1' }, 'NOT_A_PLAYER');
    // So a page they come back to doesn't offer them a vote that can only fail.
    expect(availableActions(viewFor(t, 'p3')).vote).toBe(false);
    expect(availableActions(viewFor(t, 'p1')).vote).toBe(true);
    t = act(t, 'p1', { type: 'vote', playerId: 'p3' });
    t = act(t, 'p2', { type: 'vote', playerId: 'p3' });
    t = act(t, 'p4', { type: 'vote', playerId: 'p3' });
    expect(t.vote?.open).toBe(false);
  });

  it('a Leaker who left mid-game is out in the open (their hand went face-up), so no vote is held', () => {
    let s = leakerFour();
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p3' }, 5_000);
    s = endSolvedBy(s, 'p1');
    expect(s.phase).toBe('GAME_OVER');
    expect(s.vote?.open).toBe(false);
    expect(s.scores).toEqual({ p1: POINTS.solved, p2: 0, p3: 0, p4: 0 });
    expect(viewFor(s, 'p2').leaker).toBe('p3');
    expect(availableActions(viewFor(s, 'p2')).vote).toBe(false);
  });

  it('without Leaker mode the score is just +3 for solving', () => {
    const s = endSolvedBy(riggedFour(), 'p2');
    expect(s.vote).toBeNull();
    expect(s.scores).toEqual({ p1: 0, p2: POINTS.solved, p3: 0, p4: 0 });
  });
});

describe('solver with possible lies', () => {
  it('never rules out the true answer, for anyone, when the Leaker lies at random', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = seededRng(seed);
      let s = createGame(settings({ leakerMode: true }), makePlayers(4 + (seed % 3)), rng, 0);
      const c = gameCase(s);
      const cats = activeCategories(c, s.settings);
      for (let step = 0; step < 150 && s.phase !== 'GAME_OVER'; step++) {
        const actor = s.phase === 'AWAITING_DISPROVE' ? s.pending!.disprover : s.turn.playerId;
        let action;
        if (s.phase === 'AWAITING_DISPROVE' && (s.pending!.validCards.length === 0 || s.pending!.lied)) {
          s = act(s, SYSTEM, { type: 'timeout' }, s.pending!.deadline);
          continue;
        }
        if (s.phase === 'AWAITING_DISPROVE') {
          action = s.pending!.canLie && rng.int(2) ? { type: 'lie' as const } : { type: 'disprove' as const, card: s.pending!.validCards[0]! };
        } else if (s.phase === 'POST_THEORY') action = { type: 'endTurn' as const };
        else action = { type: 'makeTheory' as const, theory: Object.fromEntries(cats.map((k) => [k.id, k.cards[rng.int(k.cards.length)]!.id])) };
        const r = applyAction(s, actor, action, { now: step, rng });
        if ('error' in r) throw new Error(r.error.message);
        s = r.state;
      }
      for (const p of s.players) {
        const view = viewFor(s, p.id);
        const k = initialKnowledge(view);
        for (const entry of view.log) {
          absorb(k, entry);
          expect(isConsistent(k, s.answer, c), `seed ${seed} ${p.id}`).toBe(true);
        }
      }
    }
  });
});
