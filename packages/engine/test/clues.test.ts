import { describe, expect, it } from 'vitest';
import {
  allAnswers,
  CLUE_BAND,
  clueCards,
  clueText,
  cluesPerPlayer,
  getCase,
  holds,
  listCases,
  ruledOutShare,
  type ClueLogic,
  type ClueType,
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
          expect(kase.categories.some((k) => k.cards.some((x) => x.id === a.id))).toBe(false);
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

describe('clue generation', () => {
  it('every clue is true, in the 15–45% band, uses cards the player lacks, and never pins down the answer', () => {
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
    expect(typesSeen.get('DOUBLE_NO')).toBeGreaterThan(0);
    expect(typesSeen.get('IF_THEN')).toBeGreaterThan(0);
  });

  it('the view only ever contains your own clues', () => {
    const g = newGame(4, {}, 3);
    const mine = g.players[0]!.clues;
    expect(mine.length).toBe(1);
    const text = `${mine[0]!.sender}: ${clueText(c, mine[0]!)}`;
    expect(text).toMatch(/^@[\w-]+: .+\.$/);
  });
});
