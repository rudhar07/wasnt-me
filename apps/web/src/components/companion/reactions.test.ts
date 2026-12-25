import { activeCategories, getCase, type LogEntry, type PlayerView } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { reactionTo } from './useCompanion';

const c = getCase('postmortem');
const cat = activeCategories(c, { includeOptional: true })[0]!;
const ids = cat.cards.map((k) => k.id);

function game(log: LogEntry[], hand: string[] = []): PlayerView {
  const players = ['me', 'b', 'c'].map((id, seat) => ({ id, name: id === 'b' ? 'Bina' : id, seat, left: false, revealedHand: null }));
  return {
    caseId: 'postmortem',
    settings: { includeOptional: true },
    me: { id: 'me', hand },
    faceUp: [],
    players,
    log,
  } as unknown as PlayerView;
}

const entry = (event: LogEntry['event']): LogEntry => ({ seq: 9, turn: 2, event });

describe('reactionTo', () => {
  it('slumps hard at my own wrong accusation', () => {
    const r = reactionTo(game([]), entry({ type: 'accused', player: 'me', accusation: {}, correct: false }), 'me');
    expect(r).toMatchObject({ situation: 'wrong', mood: 'slump', move: 'slump' });
  });

  it('winces at someone else’s wrong accusation, by name, as chatter', () => {
    const r = reactionTo(game([]), entry({ type: 'accused', player: 'b', accusation: {}, correct: false }), 'me');
    expect(r).toMatchObject({ situation: 'othersWrong', name: 'Bina', mood: 'nervous', move: 'wince', chatter: true });
  });

  it('fist-pumps when a card shown to me leaves its row with two cards in play', () => {
    const shown = ids.at(-3)!;
    const e = entry({ type: 'disproved', by: 'b', to: 'me', card: shown });
    const r = reactionTo(game([e], ids.slice(0, -3)), e, 'me');
    expect(r).toMatchObject({ situation: 'bigClue', mood: 'fistpump', move: 'pump' });
  });

  it('counts my own crossed-out notes too', () => {
    const shown = ids.at(-3)!;
    const e = entry({ type: 'disproved', by: 'b', to: 'me', card: shown });
    const r = reactionTo(game([e]), e, 'me', new Set(ids.slice(0, -3)));
    expect(r?.situation).toBe('bigClue');
  });

  it('keeps the usual clue spin for a small step', () => {
    const e = entry({ type: 'disproved', by: 'b', to: 'me', card: ids[0]! });
    expect(reactionTo(game([e]), e, 'me')).toMatchObject({ situation: 'clue', mood: 'triumph' });
  });

  it('never reacts to a card shown to someone else', () => {
    const e = entry({ type: 'disproved', by: 'b', to: 'c', card: ids.at(-3)! });
    expect(reactionTo(game([e], ids.slice(0, -3)), e, 'me')).toBeNull();
  });
});
