import {
  applyAction,
  clone,
  createGame,
  DEFAULT_SETTINGS,
  findCard,
  getCase,
  LEAKER_LIES,
  PIP_TURNS,
  seededRng,
  SYSTEM,
  viewFor,
  type Action,
  type GameState,
  type HindsightResult,
  type PlayerId,
  type PlayerView,
  type Settings,
} from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { buildReplay, stepText, type ReplayAccusation, type ReplayEnd, type ReplayTheory } from './replay';

// Real games through the real engine, so the replay is tested against the view the server sends.

const ANSWER = { who: 'intern', how: 'force_push', where: 'server_room' };
const HANDS: Record<string, string[]> = {
  p1: ['founder', 'rm_rf', 'pantry'],
  p2: ['tenx', 'friday_deploy', 'pingpong'],
  p3: ['pm', 'unpaid_bill', 'rooftop'],
  p4: ['designer', 'chai', 'boardroom'],
};
const NAMES = ['Arjun', 'Priya', 'Rahul', 'Meera'];

function rigged(over: Partial<Settings> = {}): GameState {
  const players = NAMES.map((name, i) => ({ id: `p${i + 1}`, name, avatar: { emoji: '', color: '#000' } }));
  const s = clone(createGame({ ...DEFAULT_SETTINGS, includeOptional: false, ...over }, players, seededRng(1), 0));
  for (const p of s.players) {
    p.hand = [...HANDS[p.id]!];
    p.clues = [];
  }
  s.answer = { ...ANSWER };
  s.faceUp = ['dog', 'cable', 'nap_pod'];
  s.turn = { playerId: 'p1', number: 1, deadline: null };
  s.phase = 'TURN';
  return s;
}

function act(s: GameState, actor: PlayerId, action: Action, now = 0): GameState {
  const r = applyAction(s, actor, action, { now, rng: seededRng(7) });
  if ('error' in r) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.state;
}

/** Let Leaker-mode pass pauses and sent lies go public. */
function passes(s: GameState): GameState {
  while (s.phase === 'AWAITING_DISPROVE' && s.pending && (s.pending.validCards.length === 0 || s.pending.lied)) {
    s = act(s, SYSTEM, { type: 'timeout' }, s.pending.deadline);
  }
  return s;
}

function toTurnOf(s: GameState, who: PlayerId): GameState {
  while (s.turn.playerId !== who) s = act(s, SYSTEM, { type: 'skipTurn' });
  return s;
}

/** p1's theory (p2 passes, p3 shows pm), p2 runs the logs, p3 accuses wrong, p4 cracks it. */
function playedGame(): GameState {
  let s = rigged();
  s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } });
  s = act(s, 'p3', { type: 'disprove', card: 'pm' });
  s = act(s, 'p1', { type: 'endTurn' });
  s = act(s, 'p2', { type: 'runLogs', category: 'who', attr: 'senior' });
  s = act(s, 'p3', { type: 'accuse', accusation: { who: 'tenx', how: 'force_push', where: 'pantry' } });
  s = toTurnOf(s, 'p4');
  return act(s, 'p4', { type: 'accuse', accusation: ANSWER });
}

describe('buildReplay', () => {
  it('walks a whole game: the deal, each theory round the table, logs, accusations and the verdict', () => {
    const view = viewFor(playedGame(), 'p2');
    const r = buildReplay(view);
    expect(r.ready).toBe(true);
    expect(r.steps.map((s) => s.kind)).toEqual(['open', 'theory', 'logs', 'accusation', 'accusation', 'end']);

    const theory = r.steps[1] as ReplayTheory;
    expect(theory).toMatchObject({ turn: 1, player: 'p1', right: 2, unanswered: false, firstNamed: ['force_push', 'server_room'] });
    expect(theory.answers).toEqual([
      { player: 'p2', did: 'pass' },
      { player: 'p3', did: 'showed', card: 'pm', picked: null },
    ]);
    expect(r.steps[2]).toMatchObject({ kind: 'logs', player: 'p2', category: 'who', attr: 'senior', answer: false });
    expect(r.steps[3]).toMatchObject({ kind: 'accusation', player: 'p3', correct: false, right: 1, penalty: 'pip', firstNamed: [] });
    expect(r.steps[4]).toMatchObject({ kind: 'accusation', player: 'p4', correct: true, firstNamed: ['intern'] });
    const end = r.steps[5] as ReplayEnd;
    expect(end).toMatchObject({ reason: 'solved', winner: 'p4', answer: ANSWER });
    expect(end.named).toEqual([
      { category: 'who', card: 'intern', turn: end.turn, player: 'p4', times: 1 },
      { category: 'how', card: 'force_push', turn: 1, player: 'p1', times: 3 },
      { category: 'where', card: 'server_room', turn: 1, player: 'p1', times: 2 },
    ]);

    // Every hand, the table and the answer, for the summary row.
    expect(r.hands).toEqual(Object.entries(HANDS).map(([player, cards]) => ({ player, cards })));
    expect(r.holders.pm).toEqual({ kind: 'hand', player: 'p3' });
    expect(r.holders.dog).toEqual({ kind: 'table' });
    expect(r.holders.intern).toEqual({ kind: 'answer' });
  });

  it('gives a spectator and a player who left the same full story', () => {
    let s = rigged();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } });
    s = act(s, 'p3', { type: 'disprove', card: 'pm' });
    s = act(s, 'p1', { type: 'endTurn' });
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p2' });
    s = toTurnOf(s, 'p4');
    s = act(s, 'p4', { type: 'accuse', accusation: ANSWER });
    const forSpectator = buildReplay(viewFor(s, null));
    const forLeaver = buildReplay(viewFor(s, 'p2'));
    expect(forSpectator.steps).toEqual(forLeaver.steps);
    expect(forSpectator.steps.map((x) => x.kind)).toEqual(['open', 'theory', 'left', 'accusation', 'end']);
    expect(forSpectator.steps[2]).toMatchObject({ kind: 'left', player: 'p2', cards: HANDS.p2 });
    expect((forSpectator.steps[1] as ReplayTheory).answers[1]).toEqual({ player: 'p3', did: 'showed', card: 'pm', picked: null });
    // A leaver's hand went face-up: the replay says so wherever it places one of their cards.
    const view = viewFor(s, null);
    const theory = { ...(forSpectator.steps[1] as ReplayTheory), theory: { who: 'tenx', how: 'friday_deploy', where: 'pingpong' } };
    const where = stepText(view, theory, null, forSpectator.holders).lines.find((l) => l.startsWith('Where they were'));
    expect(where).toContain(`${cardName('tenx')} in Priya’s hand, face-up once Priya left`);
  });

  it('Leaker mode: not ready while the vote is open; once it closes, the lie and the card they sat on', () => {
    let s = rigged({ leakerMode: true });
    s.leaker = 'p3';
    s.leaksLeft = LEAKER_LIES;
    s = passes(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
    s = passes(act(s, 'p3', { type: 'lie' }));
    s = act(s, 'p1', { type: 'endTurn' });
    s = toTurnOf(s, 'p4');
    s = act(s, 'p4', { type: 'accuse', accusation: ANSWER }, 10_000);

    const during = buildReplay(viewFor(s, 'p1'));
    expect(during.ready).toBe(false);
    expect(during.hands.filter((h) => h.cards).map((h) => h.player)).toEqual(['p1']);

    for (const voter of ['p1', 'p2', 'p3', 'p4']) s = act(s, voter, { type: 'vote', playerId: voter === 'p3' ? 'p1' : 'p3' }, 11_000);
    const after = buildReplay(viewFor(s, 'p1'));
    expect(after.ready).toBe(true);
    const theory = after.steps[1] as ReplayTheory;
    expect(theory.answers).toEqual([
      { player: 'p2', did: 'pass' },
      { player: 'p3', did: 'lie', held: ['pm'] },
      { player: 'p4', did: 'pass' },
    ]);
    expect(theory.unanswered).toBe(true);
    const text = stepText(viewFor(s, 'p1'), theory);
    expect(text.lines).toContain(`Rahul said they couldn’t disprove it. A lie: Rahul was the Leaker. They had ${cardName('pm')}.`);
    expect(text.lines).toContain('Nobody showed a card.');
  });

  it('says a theory was cut short when its theorist left before it went round', () => {
    let s = rigged();
    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } });
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p1' });
    s = toTurnOf(s, 'p4');
    s = act(s, 'p4', { type: 'accuse', accusation: ANSWER });
    const view = viewFor(s, 'p2');
    const r = buildReplay(view);
    expect(r.steps.map((x) => x.kind)).toEqual(['open', 'theory', 'left', 'accusation', 'end']);
    const theory = r.steps[1] as ReplayTheory;
    expect(theory).toMatchObject({ unanswered: false, cut: 'left', answers: [{ player: 'p2', did: 'pass' }] });
    expect(stepText(view, theory).lines).toContain('Arjun left before anyone else answered it.');
    // An answered theory isn't cut short by its theorist leaving later.
    const played = buildReplay(viewFor(playedGame(), 'p2'));
    expect((played.steps[1] as ReplayTheory).cut).toBeNull();
  });

  it('a game where everyone accused wrong ends cold, every accusation and lock-out in order', () => {
    let s = rigged();
    const wrong = { who: 'tenx', how: 'chai', where: 'pantry' };
    for (let i = 0; i < 200 && s.phase !== 'GAME_OVER'; i++) {
      const r = applyAction(s, s.turn.playerId, { type: 'accuse', accusation: wrong }, { now: 0, rng: seededRng(7) });
      s = 'error' in r ? act(s, SYSTEM, { type: 'skipTurn' }) : r.state;
    }
    const r = buildReplay(viewFor(s, 'p1'));
    const accusations = r.steps.filter((x): x is ReplayAccusation => x.kind === 'accusation');
    expect(accusations).toHaveLength(12);
    expect(accusations.filter((a) => a.penalty === 'lockedOut')).toHaveLength(4);
    const end = r.steps.at(-1) as ReplayEnd;
    expect(end).toMatchObject({ kind: 'end', reason: 'cold', winner: null });
    expect(end.named.map((n) => n.turn)).toEqual([null, null, null]);
    expect(stepText(viewFor(s, 'p1'), end).lines).toContain(`Nobody ever named ${cardName('intern')} in a theory or accusation.`);
  });

  it('a view from an older server (no hands, no shown cards) says so instead of guessing', () => {
    const view = viewFor(playedGame(), 'p2');
    const old = clone(view) as PlayerView;
    for (const p of old.players) delete p.finalHand;
    for (const l of old.log) {
      if (l.event.type === 'disproved') delete l.event.card;
      if (l.event.type === 'ranLogs' && l.event.player !== 'p2') delete l.event.category;
    }
    const r = buildReplay(old);
    expect(r.hands.map((h) => h.cards)).toEqual([null, HANDS.p2, null, null]);
    const theory = r.steps[1] as ReplayTheory;
    expect(theory.answers[1]).toEqual({ player: 'p3', did: 'showed', card: null, picked: null });
    expect(stepText(old, theory).lines).toContain('Rahul showed a card.');
    expect(r.holders.pm).toBeUndefined();
  });

  it('marks where each player first had enough to prove it (Hindsight), at the end of that turn', () => {
    const view = viewFor(playedGame(), 'p2');
    const h = (player: string, solvableTurn: number | null): HindsightResult => ({
      player,
      solvableTurn,
      firstChanceTurn: null,
      accusedTurn: null,
      remainingAtEnd: 1,
      left: false,
    });
    const r = buildReplay(view, [h('p1', 1), h('p2', 2), h('p3', null), h('p4', 999)]);
    // Turn 1 ends with the theory; turn 2 with p2's logs; 999 is past everything but the right
    // accusation and the verdict, which teach nobody anything: it lands on the wrong accusation.
    expect(r.steps[1]!.solvable).toEqual(['p1']);
    expect(r.steps[2]!.solvable).toEqual(['p2']);
    expect(r.steps[3]!.solvable).toEqual(['p4']);
    expect(r.steps[4]!.solvable).toEqual([]);
    expect(r.steps[5]!.solvable).toEqual([]);
    expect(stepText(view, r.steps[2]!).lines).toContain('From here, you had enough to prove the answer (Hindsight).');
    expect(stepText(view, r.steps[1]!).lines).toContain('From here, Arjun had enough to prove the answer (Hindsight).');
  });
});

describe('stepText', () => {
  it('reads each step as plain sentences, in the viewer’s own words', () => {
    const view = viewFor(playedGame(), 'p2');
    const r = buildReplay(view);
    const t = stepText(view, r.steps[1]!);
    expect(t.heading).toBe('Turn 1 · Arjun’s theory');
    expect(t.lines[1]).toBe('You couldn’t disprove it.');
    expect(t.lines[2]).toMatch(/^Rahul showed .+\.$/);
    expect(t.lines).toContain('2 of 3 right.');
    expect(stepText(view, r.steps[2]!).lines[0]).toBe('You ran the logs: “Was the culprit senior?” NO.');
    expect(stepText(view, r.steps[3]!).lines[1]).toBe(`Wrong: 1 of 3 right. Had to sit out the next ${PIP_TURNS} turns.`);
    expect(stepText(view, r.steps[0]!).heading).toBe('The deal');
    // With the holders, it says where each named card was all along.
    const where = stepText(view, r.steps[1]!, 'p2', r.holders).lines.find((l) => l.startsWith('Where they were'));
    expect(where).toBe(
      `Where they were: ${cardName('pm')} in Rahul’s hand, ${cardName('force_push')} in the case file (the answer) and ${cardName('server_room')} in the case file (the answer).`,
    );
    expect(stepText(view, r.steps[1]!).lines.some((l) => l.startsWith('Where'))).toBe(false);
    expect(stepText(view, r.steps[5]!).lines[0]).toMatch(/^Meera cracked it on turn \d+\.$/);
  });
});

function cardName(id: string): string {
  return findCard(getCase('postmortem'), id)!.name;
}
