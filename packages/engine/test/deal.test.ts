import { describe, expect, it } from 'vitest';
import { createGame, cryptoRng, getCase, seededRng, validateCase, revealSentence, listCases } from '../src/index';
import { allActiveCards, makePlayers, newGame, settings } from './helpers';

describe('case data', () => {
  it('every registered case passes validation', () => {
    for (const c of listCases()) expect(validateCase(c)).toEqual([]);
  });

  it('builds the reveal sentence from card phrases', () => {
    const c = getCase('postmortem');
    expect(revealSentence(c, { who: 'intern', how: 'force_push', where: 'server_room', when: 'deploy_2am' })).toBe(
      'The Intern force-pushed to main in the Server Room during the 2 AM Deploy.',
    );
    expect(revealSentence(c, { who: 'dog', how: 'chai', where: 'pantry' })).toBe(
      'The Office Dog spilled chai on the server in the Pantry.',
    );
  });
});

describe('dealing', () => {
  // [players, includeWhen] -> [hand size, face-up]
  const table: Array<[number, boolean, number, number]> = [
    [3, false, 5, 0],
    [3, true, 6, 0],
    [4, false, 3, 3],
    [4, true, 4, 2],
    [5, false, 3, 0],
    [5, true, 3, 3],
    [6, false, 2, 3],
    [6, true, 3, 0],
  ];

  it.each(table)('%i players, When=%s → %i cards each, %i face-up', (n, includeOptional, handSize, faceUp) => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = newGame(n, { includeOptional }, seed);
      expect(g.players).toHaveLength(n);
      for (const p of g.players) expect(p.hand).toHaveLength(handSize);
      expect(g.faceUp).toHaveLength(faceUp);

      // Answer has one card per active category, and every card is accounted for exactly once.
      expect(Object.keys(g.answer).sort()).toEqual([...g.categories].sort());
      const all = [...g.players.flatMap((p) => p.hand), ...g.faceUp, ...Object.values(g.answer)];
      expect(new Set(all).size).toBe(all.length);
      expect(all.sort()).toEqual(allActiveCards(g).sort());
    }
  });

  it('includes the When category only when enabled', () => {
    expect(newGame(4, { includeOptional: true }).categories).toEqual(['who', 'how', 'where', 'when']);
    expect(newGame(4, { includeOptional: false }).categories).toEqual(['who', 'how', 'where']);
  });

  it('starts at TURN with a random first player and a running timer', () => {
    const firsts = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const g = createGame(settings({ turnSeconds: 45 }), makePlayers(4), seededRng(seed), 1000);
      expect(g.phase).toBe('TURN');
      expect(g.turn.number).toBe(1);
      expect(g.turn.deadline).toBe(1000 + 45_000);
      firsts.add(g.turn.playerId);
    }
    expect(firsts.size).toBe(4);
  });

  it('has no timer when the turn timer is off', () => {
    expect(newGame(4, { turnSeconds: 0 }).turn.deadline).toBeNull();
  });

  it('works with the crypto RNG', () => {
    const g = createGame(settings(), makePlayers(5), cryptoRng(), 0);
    expect(g.players.every((p) => p.hand.length === 3)).toBe(true);
  });

  it('rejects too few or too many players', () => {
    expect(() => createGame(settings(), makePlayers(2), seededRng(1))).toThrow();
    expect(() => createGame(settings(), [...makePlayers(6), { id: 'p7', name: 'X', avatar: { emoji: '🦊', color: '#fff' } }], seededRng(1))).toThrow();
  });

  it('a rematch is an independent new deal', () => {
    const a = newGame(4, {}, 1);
    const b = newGame(4, {}, 2);
    expect(a.id).not.toBe(b.id);
    expect(b.log.map((e) => e.event.type)).toEqual(['gameStarted', 'turnStarted']);
    expect(b.players.every((p) => p.wrongAccusations === 0 && p.pipTurns === 0 && !p.left)).toBe(true);
  });
});
