import { describe, expect, it } from 'vitest';
import {
  activeCategories,
  categoryOfCard,
  createGame,
  DEFAULT_SETTINGS,
  evenDealExtras,
  fullCase,
  gameCase,
  getCase,
  listCases,
  seededRng,
  spareCards,
  validateCase,
  validateSelection,
  viewFor,
  type GameState,
} from '../src/index';
import { makePlayers, newGame } from './helpers';

describe('spare cards (Even deal)', () => {
  for (const base of listCases()) {
    const full = fullCase(base.id);

    it(`${base.id}: has one spare card per category, left out of the base case`, () => {
      expect(validateCase(full)).toEqual([]);
      for (const cat of full.categories) expect(cat.cards.filter((k) => k.extra)).toHaveLength(1);
      for (const cat of base.categories) expect(cat.cards.some((k) => k.extra)).toBe(false);
      expect(spareCards(base).map((k) => k.id)).toEqual(full.categories.map((cat) => cat.cards.find((k) => k.extra)!.id));
    });

    it(`${base.id}: with its spares in, every trait still splits the row and asks something new`, () => {
      for (const cat of full.categories) {
        const seen = new Set<string>();
        for (const a of cat.attributes) {
          const yes = cat.cards.filter((k) => k.attrs[a.id] === true).length;
          expect(yes).toBeGreaterThan(0);
          expect(yes).toBeLessThan(cat.cards.length);
          // At least two cards either side of a seven-card row, one of a five-card When (a spare can
          // tip a trait the base row already leaned on: Shaadi's sweet tooth 5 of 7, half asleep 1 of 5).
          expect(Math.min(yes, cat.cards.length - yes), `${cat.id}.${a.id}`).toBeGreaterThanOrEqual(cat.cards.length >= 6 ? 2 : 1);
          const split = cat.cards.map((k) => (k.attrs[a.id] ? '1' : '0')).join('');
          const mirror = split.replace(/./g, (b) => (b === '1' ? '0' : '1'));
          expect(seen.has(split) || seen.has(mirror), `${cat.id}.${a.id}`).toBe(false);
          seen.add(split);
        }
        // The spare can be told apart from every other card by the logs questions.
        const spare = cat.cards.find((k) => k.extra)!;
        const spareSig = cat.attributes.map((a) => (spare.attrs[a.id] ? '1' : '0')).join('');
        expect(cat.cards.filter((k) => cat.attributes.map((a) => (k.attrs[a.id] ? '1' : '0')).join('') === spareSig)).toHaveLength(1);
      }
    });

    it(`${base.id}: its spare cards belong to this case only`, () => {
      const others = listCases()
        .filter((k) => k.id !== base.id)
        .flatMap((k) => fullCase(k.id).categories.flatMap((cat) => cat.cards.map((x) => x.id)));
      for (const spare of spareCards(base)) expect(others).not.toContain(spare.id);
    });
  }

  it('gameCase puts exactly the chosen spares in play', () => {
    const base = getCase('postmortem');
    expect(gameCase({ caseId: 'postmortem' })).toBe(base);
    expect(gameCase({ caseId: 'postmortem', extras: [] })).toBe(base);
    const g = gameCase({ caseId: 'postmortem', extras: ['freelancer', 'chai_break'] });
    expect(g.categories.map((cat) => cat.cards.length)).toEqual([7, 6, 6, 5]);
    expect(g.categories[3]!.cards.map((k) => k.id)).toEqual(['standup', 'lunch', 'chai_break', 'rehearsal', 'deploy_2am']);
    // Same variant object every time (callers memoise on it).
    expect(gameCase({ caseId: 'postmortem', extras: ['chai_break', 'freelancer'] })).toBe(g);
  });
});

describe('dealing with Even deal on', () => {
  it('is on by default', () => {
    expect(DEFAULT_SETTINGS.evenDeal).toBe(true);
  });

  // [players, When] -> spare cards needed, hand size
  const table: Array<[number, boolean, number, number]> = [
    [3, false, 0, 5],
    [3, true, 0, 6],
    [4, false, 1, 4],
    [4, true, 2, 5],
    [5, false, 0, 3],
    [5, true, 2, 4],
    [6, false, 3, 3],
    [6, true, 0, 3],
  ];

  for (const kase of listCases()) {
    it.each(table)(`${kase.id}: %i players, When=%s → %i spare cards, %i cards each, none face-up`, (n, includeOptional, spares, handSize) => {
      expect(evenDealExtras(kase, { includeOptional }, n)).toBe(spares);
      const answerSpares = new Set<string>();
      const picked = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const g: GameState = newGame(n, { caseId: kase.id, includeOptional, evenDeal: true }, seed);
        expect(g.faceUp).toEqual([]);
        for (const p of g.players) expect(p.hand).toHaveLength(handSize);
        // The spares: the right number, from different active categories, all real spare cards.
        const extras = g.extras ?? [];
        expect(extras).toHaveLength(spares);
        const cats = extras.map((id) => categoryOfCard(kase, id)!);
        expect(new Set(cats).size).toBe(spares);
        for (const cat of cats) expect(g.categories).toContain(cat);
        for (const id of extras) expect(spareCards(kase).map((k) => k.id)).toContain(id);
        extras.forEach((id) => picked.add(id));
        // Every card in play is dealt, face-up or the answer, exactly once.
        const played = activeCategories(gameCase(g), g.settings).flatMap((cat) => cat.cards.map((k) => k.id));
        const all = [...g.players.flatMap((p) => p.hand), ...Object.values(g.answer)];
        expect(all.sort()).toEqual(played.sort());
        for (const id of Object.values(g.answer)) if (extras.includes(id)) answerSpares.add(id);
        // Public: every seat (and a spectator) is told which spares are in play.
        for (const viewer of [...g.players.map((p) => p.id), null]) expect(viewFor(g, viewer).extras).toEqual(extras);
      }
      if (spares > 0) {
        // Over 40 deals, different spares get picked, and a spare can be the answer.
        expect(picked.size).toBeGreaterThan(1);
        expect(answerSpares.size).toBeGreaterThan(0);
      }
    });
  }

  it('adds nothing and draws the same deal as before when no spares are needed', () => {
    for (const [n, includeOptional] of [[3, false], [5, false], [6, true]] as const) {
      const on = createGame({ ...DEFAULT_SETTINGS, includeOptional, evenDeal: true }, makePlayers(n), seededRng(9), 0);
      const off = createGame({ ...DEFAULT_SETTINGS, includeOptional, evenDeal: false }, makePlayers(n), seededRng(9), 0);
      expect(on.extras).toEqual([]);
      expect(on.players.map((p) => p.hand)).toEqual(off.players.map((p) => p.hand));
      expect(on.answer).toEqual(off.answer);
    }
  });

  it('only accepts the spare cards in play in theories and accusations', () => {
    const g = newGame(4, { includeOptional: false, evenDeal: true }, 3);
    const [spare] = g.extras!;
    const cat = categoryOfCard(getCase(g.caseId), spare!)!;
    const unused = spareCards(getCase(g.caseId)).find((k) => k.id !== spare && categoryOfCard(getCase(g.caseId), k.id) !== cat)!;
    const unusedCat = categoryOfCard(getCase(g.caseId), unused.id)!;
    const theory = { ...g.answer, [cat]: spare! };
    expect(validateSelection(g, theory)).not.toBeNull();
    expect(validateSelection(g, { ...g.answer, [unusedCat]: unused.id })).toBeNull();
  });
});

