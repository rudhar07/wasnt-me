import { describe, expect, it } from 'vitest';
import {
  applyAction,
  botAction,
  botThinkMs,
  AUTO_SHOW_MIN_MS,
  AUTO_SHOW_JITTER_MS,
  LEAKER_PASS_MAX_MS,
  BOT_THINK_MS,
  createGame,
  DEFAULT_SETTINGS,
  easyCandidates,
  sharpCandidates,
  LEAKER_LIES,
  listCases,
  seededRng,
  SYSTEM,
  viewFor,
  categoryOfCard,
  gameCase,
  type GameEvent,
  type PlayerView,
  type BotLevel,
  type GameState,
  type PlayerId,
} from '../src/index';
import { act, riggedFour, skipPasses } from './helpers';

const SLOW_MS = 500;

/**
 * How long one decision takes. One slow wall-clock sample says little on a busy machine (a GC
 * pause, other processes), so a slow one is timed again: a bot that really thinks too long is
 * slow every time, a hiccup isn't.
 */
function thinkTime(first: number, rerun: () => unknown): number {
  let best = first;
  for (let i = 0; i < 3 && best >= SLOW_MS; i++) {
    const t0 = Date.now();
    rerun();
    best = Math.min(best, Date.now() - t0);
  }
  return best;
}

/** Play a whole game where every seat is a bot. */
function botGame(levels: BotLevel[], seed: number, opts: { leakerMode?: boolean; caseId?: string } = {}) {
  const rng = seededRng(seed);
  let s: GameState = createGame(
    { ...DEFAULT_SETTINGS, caseId: opts.caseId ?? 'postmortem', leakerMode: !!opts.leakerMode },
    levels.map((bot, i) => ({ id: `b${i}`, name: `Bot ${i}`, avatar: { emoji: '🤖', color: '#FF5A36' }, bot })),
    rng,
    0,
  );
  // `options`: how many answers the bot's own notes allowed when it accused; `listed`: it named one of them.
  const accusations: Array<{ by: PlayerId; correct: boolean; options: number; listed: boolean }> = [];
  let slowest = 0;
  let lies = 0;
  // Times a bot made exactly the same theory as its previous one.
  let repeats = 0;
  const lastTheory = new Map<PlayerId, string>();
  // Every theory / log run in the order the log shows them, with the mover's own turn count.
  const moves: Array<{ by: PlayerId; type: 'makeTheory' | 'runLogs'; ownTurn: number }> = [];
  const ownTurns = new Map<PlayerId, number>();
  let counted = -1;
  for (let step = 0; step < 3000; step++) {
    if (s.phase === 'GAME_OVER' && !s.vote?.open) break;
    if (s.phase === 'AWAITING_DISPROVE' && (s.pending!.validCards.length === 0 || s.pending!.lied)) {
      // An honest Leaker-mode "can't": nothing for the bot to do, the server's timer moves on.
      s = skipPasses(s);
      continue;
    }
    const id =
      s.phase === 'AWAITING_DISPROVE'
        ? s.pending!.disprover
        : s.phase === 'GAME_OVER'
          ? s.players.find((p) => !s.vote!.votes[p.id])!.id
          : s.turn.playerId;
    const view = viewFor(s, id);
    const level = s.players.find((p) => p.id === id)!.bot!;
    if (s.phase === 'TURN' && counted !== s.turn.number) {
      counted = s.turn.number;
      ownTurns.set(id, (ownTurns.get(id) ?? 0) + 1);
    }
    const t0 = Date.now();
    const action = botAction(view, level, rng);
    slowest = Math.max(slowest, thinkTime(Date.now() - t0, () => botAction(view, level, seededRng(step))));
    if (!action) throw new Error(`bot ${id} stalled in ${s.phase}`);
    if (action.type === 'lie') lies++;
    if (action.type === 'makeTheory' || action.type === 'runLogs') moves.push({ by: id, type: action.type, ownTurn: ownTurns.get(id)! });
    if (action.type === 'makeTheory') {
      const key = JSON.stringify(action.theory);
      if (lastTheory.get(id) === key) repeats++;
      lastTheory.set(id, key);
    }
    const r = applyAction(s, id, action, { now: step * 1000, rng });
    if ('error' in r) throw new Error(`bot ${id} made an illegal move: ${r.error.code} ${JSON.stringify(action)}`);
    if (action.type === 'accuse') {
      const own = level === 'sharp' ? sharpCandidates(view, true) : easyCandidates(view);
      const listed = own.some((o) => JSON.stringify(o) === JSON.stringify(action.accusation));
      accusations.push({ by: id, correct: r.state.result?.winner === id, options: own.length, listed });
    }
    s = r.state;
  }
  return { s, accusations, slowest, lies, repeats, moves };
}

describe('bots', () => {
  it('finish games in every case, never make illegal moves, and only ever guess wrong between two answers', () => {
    for (const c of listCases()) {
      for (let seed = 1; seed <= 6; seed++) {
        const { s, accusations, slowest } = botGame(['sharp', 'easy', 'sharp', 'easy'].slice(0, 3 + (seed % 2)) as BotLevel[], seed, {
          caseId: c.id,
        });
        expect(s.phase).toBe('GAME_OVER');
        expect(s.result?.reason).toBe('solved');
        // Both levels accuse when they're sure (and are then right: their reasoning is sound), or
        // take a guess between the last two answers their notes allow. Never a wild stab.
        for (const a of accusations) {
          expect(a.listed).toBe(true);
          expect(a.options).toBeLessThanOrEqual(2);
          if (a.options === 1) expect(a.correct).toBe(true);
        }
        expect(slowest).toBeLessThan(SLOW_MS);
      }
    }
  });

  it('a sharp bot beats easy bots most of the time, but not every time', () => {
    let sharpWins = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { s } = botGame(['easy', 'sharp', 'easy'], seed);
      if (s.result?.winner === 'b1') sharpWins++;
    }
    // A fair share would be about 7 of 20. Seeded, so the count is fixed; the band leaves room
    // for retuning without the test going flaky.
    expect(sharpWins).toBeGreaterThanOrEqual(11);
    expect(sharpWins).toBeLessThanOrEqual(19);
  });

  it('open with theories and run the logs only now and then: never on their first turn, never twice in a row', () => {
    let theories = 0;
    let logs = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { moves } = botGame(['sharp', 'easy', 'sharp', 'easy'], seed, { caseId: listCases()[seed % listCases().length]!.id });
      moves.forEach((m, i) => {
        if (m.type === 'makeTheory') return theories++;
        logs++;
        expect(m.ownTurn).toBeGreaterThan(1);
        // Not right after the player before, nor after this bot's own last move.
        expect(moves[i - 1]?.type).not.toBe('runLogs');
        expect(moves.slice(0, i).findLast((x) => x.by === m.by)?.type).not.toBe('runLogs');
      });
    }
    expect(logs).toBeGreaterThan(0);
    expect(logs / (logs + theories)).toBeLessThan(0.2);
  });

  it('play Leaker mode: lie sometimes, vote at the end, still never accuse wildly', () => {
    let totalLies = 0;
    let totalRepeats = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { s, accusations, lies, repeats } = botGame(['sharp', 'easy', 'sharp', 'easy', 'sharp'], seed, { leakerMode: true });
      expect(s.vote?.open).toBe(false);
      expect(Object.keys(s.vote!.votes).length).toBe(5);
      expect(s.scores).not.toBeNull();
      for (const a of accusations) expect(a.listed && (a.correct || a.options === 2)).toBe(true);
      expect(lies).toBeLessThanOrEqual(LEAKER_LIES);
      totalLies += lies;
      totalRepeats += repeats;
    }
    expect(totalLies).toBeGreaterThan(0);
    // Sharp bots used to repeat a theory nobody could disprove, learning nothing each time.
    expect(totalRepeats).toBe(0);
  });

  it('an easy bot lets a full round go by before it accuses, even when it is sure; a sharp one does not wait', () => {
    const answer = { who: 'intern', how: 'force_push', where: 'server_room' };
    // p1 and p2 pass; on turn 3 p3 names the answer, which nobody can disprove: now it's sure.
    // (This is how a first solo game used to end on turn 3.)
    let s = riggedFour();
    while (s.turn.playerId !== 'p3') s = act(s, SYSTEM, { type: 'skipTurn' });
    s = act(s, 'p3', { type: 'makeTheory', theory: answer });
    expect(s.phase).toBe('POST_THEORY');
    expect(easyCandidates(viewFor(s, 'p3'))).toEqual([answer]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(botAction(viewFor(s, 'p3'), 'easy', seededRng(seed))).toEqual({ type: 'endTurn' });
      expect(botAction(viewFor(s, 'p3'), 'sharp', seededRng(seed))).toEqual({ type: 'accuse', accusation: answer });
    }
    s = act(s, 'p3', { type: 'endTurn' });
    while (s.turn.playerId !== 'p3') s = act(s, SYSTEM, { type: 'skipTurn' });
    // Its next turn (turn 7): everyone has had a turn since, so it accuses straight away.
    expect(s.turn.number).toBe(7);
    expect(botAction(viewFor(s, 'p3'), 'easy', seededRng(1))).toEqual({ type: 'accuse', accusation: answer });

    // Someone who left before their first turn isn't waited for.
    let t = riggedFour();
    while (t.turn.playerId !== 'p3') t = act(t, SYSTEM, { type: 'skipTurn' });
    t = act(t, SYSTEM, { type: 'playerLeft', playerId: 'p4' });
    t = act(t, 'p3', { type: 'makeTheory', theory: answer });
    expect(botAction(viewFor(t, 'p3'), 'easy', seededRng(1))).toEqual({ type: 'endTurn' });
    t = act(t, 'p3', { type: 'endTurn' });
    while (t.turn.playerId !== 'p3') t = act(t, SYSTEM, { type: 'skipTurn' });
    expect(t.log.some((l) => l.event.type === 'turnStarted' && l.event.player === 'p4')).toBe(false);
    expect(botAction(viewFor(t, 'p3'), 'easy', seededRng(1))).toEqual({ type: 'accuse', accusation: answer });
  });

  it('easy bots only use cards they have seen', () => {
    const s = riggedFour();
    // p1 holds founder, rm_rf, pantry; dog, cable, nap_pod are face-up → 4 × 4 × 4 possibilities.
    expect(easyCandidates(viewFor(s, 'p1'))).toHaveLength(64);
  });

  it('a sharp bot votes for a Leaker it caught lying', () => {
    let s = riggedFour({ leakerMode: true });
    s.leaker = 'p3';
    s.leaksLeft = LEAKER_LIES;
    // p1's theory names pm; p3 (who holds pm) lies and says they can't.
    s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
    s = skipPasses(act(s, 'p3', { type: 'lie' }));
    s = act(s, 'p1', { type: 'endTurn' });
    while (s.turn.playerId !== 'p1') s = act(s, SYSTEM, { type: 'skipTurn' });
    // Later p3 has to show p1 the PM: caught.
    s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } }));
    s = act(s, 'p3', { type: 'disprove', card: 'pm' });
    s = act(s, 'p1', { type: 'accuse', accusation: { who: 'intern', how: 'force_push', where: 'server_room' } });
    for (let seed = 1; seed <= 10; seed++) {
      expect(botAction(viewFor(s, 'p1'), 'sharp', seededRng(seed))).toEqual({ type: 'vote', playerId: 'p3' });
    }
  });

  it('take a human time over each move: longer the more there is to weigh, never instant or a drag', () => {
    const s = riggedFour();
    const view = viewFor(s, 'p1');
    const theory = { type: 'makeTheory', theory: { who: 'pm', how: 'chai', where: 'rooftop' } } as const;
    const times: number[] = [];
    for (let seed = 1; seed <= 200; seed++) {
      for (const level of ['easy', 'sharp'] as const) {
        for (const action of [theory, { type: 'endTurn' } as const, { type: 'accuse', accusation: theory.theory } as const]) {
          times.push(botThinkMs(view, level, action, seededRng(seed)));
        }
      }
    }
    expect(Math.min(...times)).toBeGreaterThanOrEqual(BOT_THINK_MS.min);
    expect(Math.max(...times)).toBeLessThanOrEqual(BOT_THINK_MS.max);
    // Not a fixed beat: the same kind of move takes visibly different times.
    expect(new Set(times).size).toBeGreaterThan(50);

    // Showing a card takes what an automatic show of a single card would, however many it holds:
    // anything else would tell the table whether that was its only one.
    const asked = viewFor(skipPasses(act(s, 'p1', theory)), 'p3');
    const show = { type: 'disprove', card: 'pm' } as const;
    for (let seed = 1; seed <= 50; seed++) {
      const pick = (cards: string[], leakerMode = false) =>
        botThinkMs({ ...asked, leakerMode, pending: { ...asked.pending!, validCards: cards } }, 'sharp', show, seededRng(seed));
      expect(pick(['pm', 'chai', 'rooftop'])).toBe(pick(['pm']));
      expect(pick(['pm'])).toBeGreaterThanOrEqual(AUTO_SHOW_MIN_MS);
      expect(pick(['pm'])).toBeLessThanOrEqual(AUTO_SHOW_MIN_MS + AUTO_SHOW_JITTER_MS);
      expect(pick(['pm', 'chai'], true)).toBe(pick(['pm'], true));
      expect(pick(['pm'], true)).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
    }
    // A first move (reading the hand and clue) takes longer than an obvious "end turn".
    expect(botThinkMs(view, 'easy', theory, seededRng(9))).toBeGreaterThan(botThinkMs(view, 'easy', { type: 'endTurn' }, seededRng(9)));
  });

  it('do nothing when it is not their move', () => {
    const s = riggedFour();
    expect(botAction(viewFor(s, 'p2'), 'sharp', seededRng(1))).toBeNull();
    expect(botAction(viewFor(s, null), 'sharp', seededRng(1))).toBeNull();
  });
});

describe('an easy bot down to two answers', () => {
  /**
   * An easy bot's own view with every card outside two answers (the real one, and the same with
   * `decoy` in its first category) on its notes. The extra log lines are added at the end.
   */
  function twoLeft(gameId: string, turn: number, extra: (other: PlayerId, me: PlayerId, decoy: Record<string, string>) => GameEvent[]): { view: PlayerView; decoy: Record<string, string> } {
    const s = createGame(
      { ...DEFAULT_SETTINGS },
      ['b0', 'b1', 'b2'].map((id) => ({ id, name: id, avatar: { emoji: '🤖', color: '#FF5A36' }, bot: 'easy' as const })),
      seededRng(7),
      0,
    );
    const me = s.players[0]!;
    const other = s.players[1]!;
    const cat = s.categories[0]!;
    const decoyCard = other.hand.find((id) => categoryOfCard(gameCase(s), id) === cat)!;
    const view = viewFor({ ...s, id: gameId, turn: { ...s.turn, playerId: me.id, number: turn } }, me.id);
    view.me!.clues = [];
    let seq = 1000;
    const add = (event: GameEvent) => view.log.push({ seq: ++seq, turn: turn - 1, event });
    for (const p of s.players) add({ type: 'turnStarted', player: p.id, turn: 1 });
    view.faceUp = s.players.slice(1).flatMap((p) => p.hand).filter((id) => id !== decoyCard);
    const decoy = { ...s.answer, [cat]: decoyCard };
    for (const e of extra(other.id, me.id, decoy)) add(e);
    return { view, decoy };
  }

  it('never accuses with a card it has been shown, even one that has not sunk in yet', () => {
    let slips = 0;
    for (let g = 0; g < 400; g++) {
      const { view, decoy } = twoLeft(`g${g}`, 9, (by, to, d) => [{ type: 'disproved', by, to, card: Object.values(d)[0]! }]);
      if (easyCandidates(view).length !== 2) continue;
      slips++;
      for (let seed = 1; seed <= 4; seed++) {
        const a = botAction(view, 'easy', seededRng(seed))!;
        if (a.type === 'accuse') expect(a.accusation).not.toEqual(decoy);
      }
    }
    expect(slips).toBeGreaterThan(20);
  });

  it('still takes a hunch now and then when neither has been shown to it', () => {
    let hunches = 0;
    for (let g = 0; g < 100; g++) if (botAction(twoLeft(`g${g}`, 9, () => []).view, 'easy', seededRng(g + 1))!.type === 'accuse') hunches++;
    expect(hunches).toBeGreaterThan(10);
  });

  it('rules out an answer somebody has already accused with and got wrong', () => {
    const { view, decoy } = twoLeft('g', 9, (by, _, d) => [{ type: 'accused', player: by, accusation: d, correct: false }]);
    const left = easyCandidates(view);
    expect(left).toHaveLength(1);
    expect(left[0]).not.toEqual(decoy);
    expect(botAction(view, 'easy', seededRng(1))).toEqual({ type: 'accuse', accusation: left[0] });
  });

  it('asks something new rather than a theory it made a few turns ago', () => {
    for (let g = 0; g < 60; g++) {
      const { view, decoy } = twoLeft(`g${g}`, 9, (_, me, d) => [
        { type: 'theory', player: me, theory: d },
        { type: 'theory', player: me, theory: { ...d, [Object.keys(d)[1]!]: 'something_else' } },
      ]);
      view.players.find((p) => p.id === view.me!.id)!.wrongAccusations = 1; // no more hunches
      const a = botAction(view, 'easy', seededRng(g + 1))!;
      expect(a.type).toBe('makeTheory');
      if (a.type === 'makeTheory') expect(a.theory).not.toEqual(decoy);
    }
  });
});
