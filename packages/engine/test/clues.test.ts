import { describe, expect, it } from 'vitest';
import {
  allAnswers,
  CLUE_BAND,
  clueCards,
  clueText,
  clueCategories,
  cluesPerPlayer,
  fullCase,
  gameCase,
  getCase,
  holds,
  listCases,
  ruledOutShare,
  type Clue,
  type Category,
  type ClueLogic,
  findCard,
  type ClueType,
  WORK_IT_OUT_TYPES,
} from '../src/index';
import { newGame } from './helpers';

const c = getCase('postmortem');
const ANSWER = { who: 'intern', how: 'force_push', where: 'server_room', when: 'deploy_2am' };

describe('holds()', () => {
  it('ATTRIBUTE', () => {
    expect(holds({ type: 'ATTRIBUTE', category: 'who', attr: 'technical', value: true }, ANSWER, c)).toBe(true);
    expect(holds({ type: 'ATTRIBUTE', category: 'who', attr: 'senior', value: true }, ANSWER, c)).toBe(false);
    expect(holds({ type: 'ATTRIBUTE', category: 'where', attr: 'restricted', value: false }, ANSWER, c)).toBe(false);
    expect(holds({ type: 'ATTRIBUTE', category: 'where', attr: 'restricted', value: false }, { ...ANSWER, where: 'pantry' }, c)).toBe(true);
  });

  it('DOUBLE_NO', () => {
    const clue: ClueLogic = { type: 'DOUBLE_NO', category: 'who', cards: ['pm', 'designer'] };
    expect(holds(clue, ANSWER, c)).toBe(true);
    expect(holds(clue, { ...ANSWER, who: 'pm' }, c)).toBe(false);
    expect(holds(clue, { ...ANSWER, who: 'designer' }, c)).toBe(false);
  });

  it('PAIR_NOT', () => {
    const clue: ClueLogic = { type: 'PAIR_NOT', a: { category: 'who', card: 'intern' }, b: { category: 'where', card: 'rooftop' } };
    expect(holds(clue, ANSWER, c)).toBe(true);
    expect(holds(clue, { ...ANSWER, where: 'rooftop' }, c)).toBe(false);
    expect(holds(clue, { ...ANSWER, who: 'pm', where: 'rooftop' }, c)).toBe(true);
  });

  it('IF_THEN', () => {
    const clue: ClueLogic = { type: 'IF_THEN', a: { category: 'where', card: 'server_room' }, b: { category: 'when', card: 'deploy_2am' } };
    expect(holds(clue, ANSWER, c)).toBe(true);
    expect(holds(clue, { ...ANSWER, when: 'lunch' }, c)).toBe(false);
    expect(holds(clue, { ...ANSWER, where: 'pantry', when: 'lunch' }, c)).toBe(true);
  });

  it('ONE_OF', () => {
    const clue: ClueLogic = { type: 'ONE_OF', category: 'who', cards: ['founder', 'intern', 'dog'] };
    expect(holds(clue, ANSWER, c)).toBe(true);
    expect(holds(clue, { ...ANSWER, who: 'pm' }, c)).toBe(false);
  });

  it('TIME_ORDER', () => {
    const before: ClueLogic = { type: 'TIME_ORDER', category: 'when', card: 'rehearsal', before: true };
    expect(holds(before, { ...ANSWER, when: 'standup' }, c)).toBe(true);
    expect(holds(before, { ...ANSWER, when: 'lunch' }, c)).toBe(true);
    expect(holds(before, { ...ANSWER, when: 'rehearsal' }, c)).toBe(false);
    expect(holds(before, ANSWER, c)).toBe(false);
    const after: ClueLogic = { type: 'TIME_ORDER', category: 'when', card: 'lunch', before: false };
    expect(holds(after, ANSWER, c)).toBe(true);
    expect(holds(after, { ...ANSWER, when: 'lunch' }, c)).toBe(false);
    expect(holds(after, { ...ANSWER, when: 'standup' }, c)).toBe(false);
  });

  it('EITHER', () => {
    // The Intern isn't senior; the Server Room is restricted.
    const clue: ClueLogic = {
      type: 'EITHER',
      a: { category: 'who', attr: 'senior', value: true },
      b: { category: 'where', attr: 'restricted', value: true },
    };
    expect(holds(clue, ANSWER, c)).toBe(true);
    expect(holds(clue, { ...ANSWER, where: 'pantry' }, c)).toBe(false);
    expect(holds(clue, { ...ANSWER, who: 'pm', where: 'pantry' }, c)).toBe(true);
  });
});

describe('clue copy', () => {
  it('reads like the examples in the spec', () => {
    expect(clueText(c, { type: 'ATTRIBUTE', category: 'where', attr: 'restricted', value: false })).toBe(
      'badge logs show nobody entered a restricted area that night.',
    );
    expect(clueText(c, { type: 'DOUBLE_NO', category: 'who', cards: ['pm', 'designer'] })).toBe(
      "it wasn't the PM, and it wasn't the Designer.",
    );
    expect(clueText(c, { type: 'PAIR_NOT', a: { category: 'who', card: 'intern' }, b: { category: 'where', card: 'rooftop' } })).toBe(
      "if it was the Intern, it wasn't on the Rooftop.",
    );
    expect(clueText(c, { type: 'IF_THEN', a: { category: 'where', card: 'server_room' }, b: { category: 'when', card: 'deploy_2am' } })).toBe(
      'if it happened in the Server Room, it was during the 2 AM Deploy.',
    );
    expect(clueText(c, { type: 'DOUBLE_NO', category: 'how', cards: ['rm_rf', 'chai'] })).toBe(
      'nobody ran rm -rf /, and nobody spilled chai on the server.',
    );
  });
});

describe('clue copy for the newer kinds', () => {
  it('reads plainly without a wording pick', () => {
    expect(clueText(c, { type: 'ONE_OF', category: 'who', cards: ['founder', 'pm', 'dog'] })).toBe('it was the Founder, the PM or the Office Dog.');
    expect(clueText(c, { type: 'TIME_ORDER', category: 'when', card: 'rehearsal', before: true })).toBe('it happened before Demo Rehearsal.');
    expect(clueText(c, { type: 'TIME_ORDER', category: 'when', card: 'lunch', before: false })).toBe('it happened after Lunch.');
    expect(
      clueText(c, { type: 'EITHER', a: { category: 'who', attr: 'senior', value: true }, b: { category: 'where', attr: 'restricted', value: false } }),
    ).toBe('either the culprit is senior, or it happened somewhere anyone can walk into. Maybe both.');
  });

  it('an "if" tip never says the two cards come as a pair: the second can be true without the first', () => {
    // True when it was the PM on the Rooftop, so no wording may claim Intern and Rooftop "go together".
    const tip: ClueLogic = { type: 'IF_THEN', a: { category: 'who', card: 'intern' }, b: { category: 'where', card: 'rooftop' } };
    expect(holds(tip, { ...ANSWER, who: 'pm', where: 'rooftop' }, c)).toBe(true);
    for (let v = 0; v < 8; v++) expect(clueText(c, { ...tip, sender: '@nobody', v } as Clue)).not.toMatch(/together|both|pair/);
  });

  it('a dealt tip comes in several wordings, in its sender’s voice, and always ends like a sentence', () => {
    const texts = new Set<string>();
    const tip: Clue = { type: 'DOUBLE_NO', category: 'who', cards: ['pm', 'designer'], sender: '@ops-bot' };
    for (let v = 0; v < 2000; v += 37) {
      const text = clueText(c, { ...tip, v });
      expect(text).toMatch(/[.?!)]$/);
      // A dealt tip describes the cards by their riddles, not by name.
      expect(text).toContain('the one who turns every chat into a Jira ticket');
      expect(text).toContain('the one who can argue about fonts for an hour');
      expect(text).not.toContain('the PM');
      texts.add(text);
    }
    expect(texts.size).toBeGreaterThanOrEqual(8);
    // A tip after an opener that ends a sentence ("Psst. ") starts with a capital, in every case.
    for (const kase of listCases()) {
      for (const sender of kase.clueSenders) {
        for (let v = 0; v < 4000; v += 13) {
          const text = clueText(kase, { ...tip, category: kase.categories[0]!.id, cards: kase.categories[0]!.cards.slice(0, 2).map((k) => k.id) as [string, string], sender, v });
          expect(text).not.toMatch(/[.!?] [a-z]/);
        }
      }
    }
    // An opener that runs on into the tip ("Off the record, ", "Badge log says ") never meets a
    // wording with its own lead-in ("Off the record, for the record, …") or a question.
    const leadIns = /^(one thing's certain|for the record|word on the floor|cross two|two things I|one combo|one thing leads|narrowed it down|not sure which|one of these is true|can't say which|a witness swears)/;
    for (const kase of listCases()) {
      const [x, y] = kase.categories as [(typeof kase.categories)[0], (typeof kase.categories)[0]];
      const tips: ClueLogic[] = [
        { type: 'ATTRIBUTE', category: x.id, attr: x.attributes[0]!.id, value: true },
        { type: 'DOUBLE_NO', category: x.id, cards: [x.cards[0]!.id, x.cards[1]!.id] },
        { type: 'PAIR_NOT', a: { category: x.id, card: x.cards[0]!.id }, b: { category: y.id, card: y.cards[0]!.id } },
        { type: 'IF_THEN', a: { category: x.id, card: x.cards[0]!.id }, b: { category: y.id, card: y.cards[0]!.id } },
        { type: 'ONE_OF', category: x.id, cards: [x.cards[0]!.id, x.cards[1]!.id] },
        { type: 'EITHER', a: { category: x.id, attr: x.attributes[0]!.id, value: true }, b: { category: y.id, attr: y.attributes[0]!.id, value: false } },
      ];
      for (const sender of kase.clueSenders)
        for (const open of kase.senderVoices?.[sender]?.open ?? []) {
          if (!open || /[.!?\]]\s*$/.test(open)) continue;
          for (const logic of tips)
            for (let v = 0; v < 4000; v += 7) {
              const text = clueText(kase, { ...logic, sender, v } as Clue);
              if (!text.startsWith(open)) continue;
              const body = text.slice(open.length);
              expect(body, `${kase.id} ${sender}: ${text}`).not.toMatch(leadIns);
              expect(body, `${kase.id} ${sender}: ${text}`).not.toMatch(/\? Then/);
            }
        }
    }
    // Without a wording pick (older games), a tip reads the plain way.
    expect(clueText(c, tip)).toBe("it wasn't the PM, and it wasn't the Designer.");
  });
});

describe('card riddles', () => {
  for (const kase of listCases()) {
    it(`${kase.id}: every card, spares included, has its own riddle that reads like a name`, () => {
      for (const cat of fullCase(kase.id).categories) {
        const riddles = cat.cards.map((k) => k.riddle ?? '');
        for (const card of cat.cards) {
          const r = card.riddle ?? '';
          expect(r, `${kase.id} ${card.id}`).toMatch(/^\S.{5,}\S$/);
          // A noun phrase that sits mid-sentence and in lists: no commas, no full stop, no tokens.
          expect(r, `${kase.id} ${card.id}`).not.toMatch(/[,.;:!?{}…]$|[,{}…]/);
          // A riddle, not the name in disguise.
          for (const word of [card.short, card.ref.replace(/^the /i, '')]) {
            expect(r.toLowerCase(), `${kase.id} ${card.id}`).not.toContain(word.toLowerCase());
          }
          // Never the plain name of another card in the row either.
          for (const other of cat.cards) if (other !== card) expect(r.toLowerCase()).not.toContain(other.ref.toLowerCase());
        }
        // Each riddle points to exactly one card in its row.
        expect(new Set(riddles).size).toBe(riddles.length);
      }
    });
  }

  it('dealt tips name cards by riddle, in every wording, and still read as sentences; plain logic names them outright', () => {
    for (const kase of listCases()) {
      const full = fullCase(kase.id);
      const [x, y] = full.categories as [Category, Category];
      const when = full.categories.find((k) => k.ordered)!;
      for (const a of x.cards)
        for (const b of [y.cards[0]!, y.cards.at(-1)!]) {
          const tips: ClueLogic[] = [
            { type: 'IF_THEN', a: { category: x.id, card: a.id }, b: { category: y.id, card: b.id } },
            { type: 'PAIR_NOT', a: { category: y.id, card: b.id }, b: { category: x.id, card: a.id } },
            { type: 'DOUBLE_NO', category: x.id, cards: [a.id, x.cards.find((k) => k !== a)!.id] },
            { type: 'TIME_ORDER', category: when.id, card: when.cards[x.cards.indexOf(a) % when.cards.length]!.id, before: x.cards.indexOf(a) % 2 === 0 },
            { type: 'ONE_OF', category: full.categories[2]!.id, cards: [full.categories[2]!.cards[0]!.id, full.categories[2]!.cards[x.cards.indexOf(a)]!.id] },
          ];
          for (const logic of tips) {
            const named = clueCards(logic).map((id) => findCard(full, id)!);
            const plain = clueText(full, logic);
            for (const k of named) expect(plain).not.toContain(k.riddle!);
            for (const sender of kase.clueSenders)
              for (let v = 0; v < 600; v += 61) {
                const text = clueText(full, { ...logic, sender, v } as Clue);
                for (const k of named) expect(text.toLowerCase(), text).toContain(k.riddle!.toLowerCase());
                expect(text, text).not.toMatch(/[{}…]|\s{2}|\s[,.]|\b(the|a|it|was|of) \1\b/);
                expect(text, text).toMatch(/[.?!)]$/);
              }
          }
        }
    }
  });
});

describe('case traits ("Run the logs" questions)', () => {
  for (const kase of listCases()) {
    it(`${kase.id}: every trait splits its category roughly in half, and no two traits ask the same thing`, () => {
      for (const cat of kase.categories) {
        expect(cat.attributes.length).toBeGreaterThanOrEqual(4);
        const seen = new Set<string>();
        for (const a of cat.attributes) {
          const yes = cat.cards.filter((k) => k.attrs[a.id] === true).length;
          // Never none or all; within one card of an even split (4-card When: 1–3 of 4).
          expect(yes).toBeGreaterThan(0);
          expect(yes).toBeLessThan(cat.cards.length);
          expect(Math.abs(yes - cat.cards.length / 2)).toBeLessThanOrEqual(1);
          expect(a.question).toMatch(/\?$/);
          expect(a.label).toBeTruthy();
          // Same split (or its mirror) as another trait = the same question twice.
          const split = cat.cards.map((k) => (k.attrs[a.id] ? '1' : '0')).join('');
          const mirror = split.replace(/./g, (b) => (b === '1' ? '0' : '1'));
          expect(seen.has(split) || seen.has(mirror)).toBe(false);
          seen.add(split);
          // Trait ids never collide with card ids (views are leak-checked by card id).
          expect(fullCase(kase.id).categories.some((k) => k.cards.some((x) => x.id === a.id))).toBe(false);
        }
      }
    });
  }

  it('keeps the original trait ids', () => {
    const ids = (id: string) => getCase(id).categories.flatMap((k) => k.attributes.map((a) => a.id));
    expect(ids('postmortem')).toEqual(expect.arrayContaining(['technical', 'senior', 'keyboard', 'admin', 'upstairs', 'restricted', 'after_hours', 'team_present']));
    expect(ids('maggi')).toEqual(expect.arrayContaining(['night_owl', 'has_key', 'cooked', 'evidence', 'indoors', 'cctv', 'late_night', 'exam_week']));
    expect(ids('stolen-proof')).toEqual(expect.arrayContaining(['staff', 'understands', 'digital', 'trace', 'ground_floor', 'locked', 'daylight', 'crowded']));
  });
});

describe('clue generation, every case', () => {
  it('every tip is true, never gives a whole category away, and every kind turns up', () => {
    const typesSeen = new Map<ClueType, number>();
    const texts = new Set<string>();
    for (const kase of listCases()) {
      for (let n = 3; n <= 6; n++) {
        for (const includeOptional of [true, false]) {
          for (let seed = 1; seed <= 25; seed++) {
            // Every other deal with Even deal on, so spare cards get tips too.
            const g = newGame(n, { caseId: kase.id, includeOptional, evenDeal: seed % 2 === 0 }, seed);
            const played = gameCase(g);
            const everything = allAnswers(played, g.categories);
            for (const p of g.players) {
              expect(p.clues).toHaveLength(cluesPerPlayer(n));
              const excluded = new Set([...p.hand, ...g.faceUp]);
              const pool = everything.filter((s) => Object.values(s).every((id) => !excluded.has(id)));
              const open = (answers: typeof pool, cat: string) => new Set(answers.map((s) => s[cat])).size;
              let left = pool;
              for (const clue of p.clues) {
                typesSeen.set(clue.type, (typesSeen.get(clue.type) ?? 0) + 1);
                expect(holds(clue, g.answer, played)).toBe(true);
                for (const cat of clueCategories(clue)) expect(g.categories).toContain(cat);
                for (const id of clueCards(clue)) expect(p.hand).not.toContain(id);
                expect(kase.clueSenders).toContain(clue.sender);
                const text = clueText(played, clue);
                expect(text).not.toContain('…');
                expect(text).not.toMatch(/[{}]/);
                texts.add(text);
                // On its own, the tip leaves at least two cards open in every category that had two.
                const alone = pool.filter((s) => holds(clue, s, played));
                for (const cat of g.categories) if (open(pool, cat) >= 2) expect(open(alone, cat)).toBeGreaterThanOrEqual(2);
                left = left.filter((s) => holds(clue, s, played));
              }
              // And all of a player's tips together don't either.
              for (const cat of g.categories) if (open(pool, cat) >= 2) expect(open(left, cat)).toBeGreaterThanOrEqual(2);
            }
          }
        }
      }
    }
    // (Two cards struck off one row is more than the band allows, so DOUBLE_NO is only ever a fallback.)
    for (const t of ['ATTRIBUTE', 'PAIR_NOT', 'IF_THEN', 'ONE_OF', 'TIME_ORDER', 'EITHER'] as ClueType[]) {
      expect(typesSeen.get(t) ?? 0).toBeGreaterThan(20);
    }
    // Lots of different wordings across the deals.
    expect(texts.size).toBeGreaterThan(500);
  });

  it('every player gets their tips in every case, with Even deal on or off and the Leaker on, nearly all inside the band', () => {
    let tips = 0;
    let inBand = 0;
    for (const kase of listCases())
      for (let n = 3; n <= 6; n++)
        for (const evenDeal of [true, false])
          for (let seed = 1; seed <= 12; seed++) {
            const g = newGame(n, { caseId: kase.id, includeOptional: seed % 2 === 0, evenDeal, leakerMode: true }, seed);
            const played = gameCase(g);
            const everything = allAnswers(played, g.categories);
            for (const p of g.players) {
              expect(p.clues, `${kase.id} n=${n} even=${evenDeal} seed=${seed} ${p.id}`).toHaveLength(cluesPerPlayer(n));
              const excluded = new Set([...p.hand, ...g.faceUp]);
              const pool = everything.filter((sel) => Object.values(sel).every((id) => !excluded.has(id)));
              for (const clue of p.clues) {
                expect(holds(clue, g.answer, played)).toBe(true);
                const share = ruledOutShare(clue, pool, played);
                tips++;
                if (share >= CLUE_BAND.min - 1e-9 && share <= CLUE_BAND.max + 1e-9) inBand++;
              }
            }
          }
    expect(inBand / tips).toBeGreaterThan(0.9);
  });

  it('hard tips: mostly ones you have to work out; direct cross-offs are a small share', () => {
    const count = new Map<ClueType, number>();
    let total = 0;
    for (const kase of listCases())
      for (let n = 3; n <= 6; n++)
        for (let seed = 1; seed <= 30; seed++) {
          const g = newGame(n, { caseId: kase.id, includeOptional: seed % 2 === 0, evenDeal: seed % 3 !== 0, tipLevel: 'hard' }, seed);
          for (const p of g.players)
            for (const clue of p.clues) {
              count.set(clue.type, (count.get(clue.type) ?? 0) + 1);
              total++;
            }
        }
    const share = (types: readonly ClueType[]) => types.reduce((a, t) => a + (count.get(t) ?? 0), 0) / total;
    expect(share(WORK_IT_OUT_TYPES)).toBeGreaterThan(0.8);
    expect(share(['DOUBLE_NO', 'ONE_OF', 'ATTRIBUTE'])).toBeLessThan(0.2);
    // Still some variety: every work-it-out kind turns up.
    for (const t of WORK_IT_OUT_TYPES) expect(count.get(t) ?? 0).toBeGreaterThan(10);
  });

  it('easy tips: mostly direct cross-offs, named outright, and every one still true and never a giveaway', () => {
    let direct = 0;
    let total = 0;
    for (const kase of listCases())
      for (let n = 3; n <= 6; n++)
        for (let seed = 1; seed <= 15; seed++) {
          const g = newGame(n, { caseId: kase.id, includeOptional: seed % 2 === 0, tipLevel: 'easy' }, seed);
          const c = getCase(g.caseId);
          for (const p of g.players)
            for (const clue of p.clues) {
              total++;
              if (!WORK_IT_OUT_TYPES.includes(clue.type)) direct++;
              expect(clue.plain).toBe(true);
              expect(holds(clue, g.answer, c)).toBe(true);
            }
        }
    expect(direct / total).toBeGreaterThan(0.8);
  });

  it('medium and easy tips name cards outright; hard tips use riddles', () => {
    const riddled = (tipLevel: 'easy' | 'medium' | 'hard') => {
      let withRiddle = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const g = newGame(4, { tipLevel }, seed);
        const c = getCase(g.caseId);
        const riddles = c.categories.flatMap((cat) => cat.cards.map((k) => k.riddle)).filter((r): r is string => !!r);
        for (const p of g.players) for (const clue of p.clues) if (riddles.some((r) => clueText(c, clue).includes(r))) withRiddle++;
      }
      return withRiddle;
    };
    expect(riddled('easy')).toBe(0);
    expect(riddled('medium')).toBe(0);
    expect(riddled('hard')).toBeGreaterThan(0);
  });
});

describe('clue generation', () => {
  it('every clue is true, in the 8–25% band, uses cards the player lacks, and never pins down the answer', () => {
    const typesSeen = new Map<ClueType, number>();
    let games = 0;
    let multiTypeTables = 0;
    for (let n = 3; n <= 6; n++) {
      for (const includeOptional of [true, false]) {
        for (let seed = 1; seed <= 60; seed++) {
          const g = newGame(n, { includeOptional }, seed);
          games++;
          const everything = allAnswers(c, g.categories);
          const types = new Set<ClueType>();
          for (const p of g.players) {
            expect(p.clues).toHaveLength(cluesPerPlayer(n));
            const excluded = new Set([...p.hand, ...g.faceUp]);
            const pool = everything.filter((s) => Object.values(s).every((id) => !excluded.has(id)));
            let left = pool;
            for (const clue of p.clues) {
              types.add(clue.type);
              typesSeen.set(clue.type, (typesSeen.get(clue.type) ?? 0) + 1);
              expect(holds(clue, g.answer, c)).toBe(true);
              const share = ruledOutShare(clue, pool, c);
              expect(share).toBeGreaterThanOrEqual(CLUE_BAND.min);
              expect(share).toBeLessThanOrEqual(CLUE_BAND.max);
              for (const id of clueCards(clue)) expect(p.hand).not.toContain(id);
              expect(c.clueSenders).toContain(clue.sender);
              left = left.filter((s) => holds(clue, s, c));
            }
            // Clues alone (plus hand and face-up cards) never leave just one answer.
            expect(left.length).toBeGreaterThanOrEqual(2);
            if (p.clues.length === 2) expect(p.clues[0]!.type).not.toBe(p.clues[1]!.type);
          }
          if (types.size > 1) multiTypeTables++;
        }
      }
    }
    // Different players get different clue types where possible.
    expect(multiTypeTables / games).toBeGreaterThan(0.9);
    expect(typesSeen.get('ATTRIBUTE')).toBeGreaterThan(0);
    expect(typesSeen.get('IF_THEN')).toBeGreaterThan(0);
  });

  it('the view only ever contains your own clues', () => {
    const g = newGame(4, {}, 3);
    const mine = g.players[0]!.clues;
    expect(mine.length).toBe(1);
    const text = `${mine[0]!.sender}: ${clueText(c, mine[0]!)}`;
    expect(text).toMatch(/^@[\w-]+: .+[.?!)]$/);
  });
});
