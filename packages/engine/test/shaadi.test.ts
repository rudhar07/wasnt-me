import { describe, expect, it } from 'vitest';
import { allAnswers, clueText, fullCase, getCase, spareCards, holds, revealSentence, validateCase, type Case, type ClueType } from '../src/index';
import { newGame } from './helpers';

const c = getCase('shaadi');

/** The case with its spare "Even deal" cards in (the When one between the Sangeet and the Pheras). */
const full = fullCase('shaadi');
const withExtras = (_k: Case): Case => full;

describe('Shaadi Scandal', () => {
  it('passes the case validator, with and without its spare cards', () => {
    expect(validateCase(c)).toEqual([]);
    expect(validateCase(withExtras(c))).toEqual([]);
  });

  it('has the same shape as the other cases: 6/6/6 cards, an optional ordered When of 4, four traits a row', () => {
    expect(c.categories.map((k) => [k.id, k.cards.length, k.attributes.length, k.optional])).toEqual([
      ['who', 6, 4, false],
      ['how', 6, 4, false],
      ['where', 6, 4, false],
      ['when', 4, 4, true],
    ]);
    expect(c.categories.find((k) => k.id === 'when')!.ordered).toBe(true);
    expect(c.clueSenders).toHaveLength(9);
    for (const s of c.clueSenders) {
      const voice = c.senderVoices![s]!;
      expect(voice.open.length).toBeGreaterThanOrEqual(3);
      // A tip's body starts lower-case, so an opener runs into it (", ", ": ", a "[clip] " tag or mid-sentence), never ends a sentence.
      for (const o of voice.open) expect(o === '' || /([,:\]]|[a-z]) $/.test(o), `${s} "${o}"`).toBe(true);
      for (const x of voice.close) expect(x === '' || x.startsWith(' '), `${s} "${x}"`).toBe(true);
    }
  });

  it('has one spare card per category, flagged, with every trait, and no id shared with another card', () => {
    const ids = new Set(c.categories.flatMap((k) => k.cards.map((x) => x.id)));
    expect(spareCards(c)).toHaveLength(c.categories.length);
    expect(full.categories.find((k) => k.id === 'when')!.cards.map((x) => x.id)).toEqual(['haldi', 'sangeet', 'varmala', 'pheras', 'vidaai']);
    for (const cat of c.categories) {
      const extra = full.categories.find((k) => k.id === cat.id)!.cards.find((x) => x.extra)!;
      expect(extra.extra).toBe(true);
      expect(ids.has(extra.id)).toBe(false);
      for (const a of cat.attributes) expect(typeof extra.attrs[a.id]).toBe('boolean');
    }
  });

  it('asks a different question with every trait, spare cards in or out', () => {
    for (const k of [c, withExtras(c)]) {
      for (const cat of k.categories) {
        const seen = new Set<string>();
        for (const a of cat.attributes) {
          const split = cat.cards.map((x) => (x.attrs[a.id] ? '1' : '0')).join('');
          const mirror = split.replace(/./g, (b) => (b === '1' ? '0' : '1'));
          expect(seen.has(split) || seen.has(mirror), `${cat.id}.${a.id}`).toBe(false);
          seen.add(split);
        }
      }
    }
  });

  it('every dealt tip is true for the answer across many seeds, and every tip kind turns up', () => {
    const kinds = new Set<ClueType>();
    for (let n = 3; n <= 6; n++)
      for (const includeOptional of [true, false])
        for (let seed = 1; seed <= 40; seed++) {
          const g = newGame(n, { caseId: 'shaadi', includeOptional }, seed);
          expect(allAnswers(c, g.categories).length).toBe(includeOptional ? 6 * 6 * 6 * 4 : 6 * 6 * 6);
          for (const p of g.players)
            for (const clue of p.clues) {
              kinds.add(clue.type);
              expect(holds(clue, g.answer, c)).toBe(true);
              const text = clueText(c, clue);
              expect(text).not.toMatch(/[{}…]/);
            }
        }
    // (DOUBLE_NO strikes off more than the tip band allows, so it's only ever a fallback.)
    expect([...kinds].sort()).toEqual(expect.arrayContaining(['ATTRIBUTE', 'EITHER', 'IF_THEN', 'ONE_OF', 'PAIR_NOT', 'TIME_ORDER']));
  });

  it('reads the reveal as one sentence', () => {
    expect(revealSentence(c, { who: 'horse', how: 'sparkler', where: 'buffet', when: 'pheras' })).toBe(
      'The Baraat Horse set the cake alight with a sparkler at the Buffet Counter during the Pheras.',
    );
    expect(revealSentence(c, { who: 'chachi', how: 'sat_on', where: 'bride_room' })).toBe("Chachi sat on the cake by mistake in the Bride's Room.");
  });
});
