import { describe, expect, it } from 'vitest';
import { groupProjectExtras } from '../cases/group-project';
import { allAnswers, getCase, holds, revealSentence, validateCase, clueText, type Case } from '../src/index';
import { newGame } from './helpers';

const kase = getCase('group-project');

/** The case with its spare cards dealt in (what an "Even deal" table would play with). */
function withExtras(c: Case): Case {
  return {
    ...c,
    categories: c.categories.map((cat) => ({ ...cat, cards: [...cat.cards, groupProjectExtras[cat.id]!] })),
  };
}

/** Each card's trait answers as a string ("1010"): two cards with the same one can't be told apart by the logs. */
const signature = (attrs: Record<string, boolean>, ids: string[]) => ids.map((a) => (attrs[a] ? '1' : '0')).join('');

describe('The Group Project', () => {
  it('is a valid case with 6 suspects, 6 methods, 6 places and 4 times', () => {
    expect(validateCase(kase)).toEqual([]);
    expect(kase.categories.map((c) => [c.id, c.cards.length, c.attributes.length])).toEqual([
      ['who', 6, 4],
      ['how', 6, 4],
      ['where', 6, 4],
      ['when', 4, 4],
    ]);
    expect(kase.clueSenders).toHaveLength(9);
    for (const s of kase.clueSenders) expect(kase.senderVoices?.[s]?.open.length).toBeGreaterThanOrEqual(4);
  });

  it('the logs can tell every card apart', () => {
    for (const cat of [...kase.categories, ...withExtras(kase).categories]) {
      const ids = cat.attributes.map((a) => a.id);
      const sigs = cat.cards.map((k) => signature(k.attrs, ids));
      expect(new Set(sigs).size).toBe(sigs.length);
    }
  });

  it('reads well when revealed', () => {
    expect(revealSentence(kase, { who: 'backbencher', how: 'drive_bin', where: 'canteen', when: 'viva' })).toBe(
      "The Backbencher moved it to the Drive's bin in the Canteen during the Viva.",
    );
    expect(revealSentence(kase, { who: 'ghoster', how: 'overwrite', where: 'group_chat' })).toBe(
      'The One Who Never Replies saved over it as final_FINAL_v3.pptx in the Group Chat.',
    );
  });

  it('every tip is true for the answer, across many deals', () => {
    for (let n = 3; n <= 6; n++) {
      for (const includeOptional of [true, false]) {
        for (let seed = 1; seed <= 120; seed++) {
          const g = newGame(n, { caseId: kase.id, includeOptional }, seed);
          const everything = allAnswers(kase, g.categories);
          for (const p of g.players) {
            const excluded = new Set([...p.hand, ...g.faceUp]);
            let left = everything.filter((s) => Object.values(s).every((id) => !excluded.has(id)));
            for (const clue of p.clues) {
              expect(holds(clue, g.answer, kase)).toBe(true);
              expect(clueText(kase, clue)).not.toMatch(/[{}…]/);
              left = left.filter((s) => holds(clue, s, kase));
            }
            expect(left.length).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });

  describe('spare cards for an even deal', () => {
    const full = withExtras(kase);

    it('one per category, marked extra, with every trait', () => {
      for (const cat of kase.categories) {
        const extra = groupProjectExtras[cat.id];
        expect(extra?.extra).toBe(true);
        for (const a of cat.attributes) expect(typeof extra!.attrs[a.id]).toBe('boolean');
        expect(cat.cards.some((k) => k.id === extra!.id)).toBe(false);
      }
      expect(Object.keys(groupProjectExtras).sort()).toEqual(kase.categories.map((c) => c.id).sort());
    });

    it('still makes a valid case, with every trait split within one card of even', () => {
      expect(validateCase(full)).toEqual([]);
      for (const cat of full.categories) {
        for (const a of cat.attributes) {
          const yes = cat.cards.filter((k) => k.attrs[a.id]).length;
          expect(Math.abs(yes - cat.cards.length / 2)).toBeLessThanOrEqual(1);
        }
      }
    });

    it('the spare time is the latest, so it can go last in the ordered When row', () => {
      expect(groupProjectExtras.when!.name).toMatch(/11:59 AM/);
      expect(kase.categories.find((c) => c.id === 'when')!.cards.at(-1)!.id).toBe('viva');
    });
  });
});
