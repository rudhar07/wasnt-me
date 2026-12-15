import { createGame, DEFAULT_SETTINGS, gameCase, seededRng, viewFor, type GameEvent, type LogEntry } from '@wasnt-me/engine';
import { describe as group, expect, it } from 'vitest';
import { describe } from '@/lib/events';
import { feedbackFrom } from './feedback';

group('feedbackFrom', () => {
  it('only makes sheets for moments the incident log already reads out', () => {
    const ids = ['p1', 'p2', 'p3'];
    const s = createGame(
      { ...DEFAULT_SETTINGS, turnSeconds: 0 },
      ids.map((id) => ({ id, name: `N${id}`, avatar: { emoji: '', color: '#FF5A36' } })),
      seededRng(3),
      1000,
    );
    const game = viewFor(s, 'p1');
    const c = gameCase(game);
    const card = game.me!.hand[0]!;
    const cat = c.categories[0]!;
    const accusation = Object.fromEntries(game.categories.map((k) => [k, c.categories.find((x) => x.id === k)!.cards[0]!.id]));
    const events: GameEvent[] = [
      { type: 'disproved', by: 'p2', to: 'p1', card },
      { type: 'disproved', by: 'p1', to: 'p2', card },
      { type: 'disproved', by: 'p1', to: 'p2', card, timedOut: true },
      { type: 'nobodyDisproved', player: 'p1' },
      { type: 'accused', player: 'p1', accusation, correct: false },
      { type: 'pip', player: 'p1', turns: 1 },
      { type: 'ranLogs', player: 'p1', category: cat.id, attr: cat.attributes[0]!.id, answer: true },
      { type: 'turnSkipped', player: 'p1', reason: 'timeout' },
      { type: 'turnEnded', player: 'p1', reason: 'timeout' },
      { type: 'turnSkipped', player: 'p1', reason: 'pip', pipLeft: 1 },
      { type: 'turnSkipped', player: 'p1', reason: 'pip', pipLeft: 0 },
      { type: 'couldNotDisprove', player: 'p1', lie: true },
    ];
    const entries: LogEntry[] = events.map((event, i) => ({ seq: 1000 + i, turn: 1, event }));
    const items = feedbackFrom(game, entries);
    // Every kind of sheet showed up (the accusation's "Oops" and the PIP line it pairs with count once).
    expect(items.length).toBe(events.length - 1);
    for (const item of items) {
      const line = describe(game, entries.find((e) => e.seq === item.seq)!);
      // Said by the log (or the phone's stand-in for it): the sheet needn't say it again.
      expect(line, item.headline).not.toBeNull();
      expect(line!.icon).not.toBe('turn');
    }
  });
});
