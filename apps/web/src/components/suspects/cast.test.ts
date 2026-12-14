import { describe, expect, it } from 'vitest';
import { fullCase, listCases } from '@wasnt-me/engine';
import { cardIcon, FALLBACK_ICON } from '@/lib/cardIcons';
import { GROUP_PROJECT_CAST } from './groupProject';
import { MAGGI_CAST } from './maggi';
import { POSTMORTEM_CAST } from './postmortem';
import { SHAADI_CAST } from './shaadi';
import { STOLEN_PROOF_CAST } from './stolenProof';
import { hasPortrait } from './SuspectPortrait';

const CASTS: Record<string, Record<string, unknown>> = {
  postmortem: POSTMORTEM_CAST,
  maggi: MAGGI_CAST,
  'stolen-proof': STOLEN_PROOF_CAST,
  shaadi: SHAADI_CAST,
  'group-project': GROUP_PROJECT_CAST,
};

describe('each case draws its own suspects', () => {
  it('has a cast for every case', () => {
    expect(Object.keys(CASTS).sort()).toEqual(listCases().map((c) => c.id).sort());
  });

  for (const base of listCases()) {
    const c = fullCase(base.id);
    it(`${c.id}: every suspect (spare included) is drawn in this case's cast and no other`, () => {
      const who = c.categories.find((k) => k.id === 'who')!;
      expect(who.cards.some((k) => k.extra)).toBe(true);
      for (const card of who.cards) {
        expect(hasPortrait(card.id), card.id).toBe(true);
        expect(Object.keys(CASTS[c.id]!), card.id).toContain(card.id);
        for (const [other, cast] of Object.entries(CASTS)) if (other !== c.id) expect(Object.keys(cast), `${card.id} in ${other}`).not.toContain(card.id);
      }
      // And the cast draws nobody from another case.
      expect(Object.keys(CASTS[c.id]!).sort()).toEqual(who.cards.map((k) => k.id).sort());
    });

    it(`${c.id}: every card (spare cards included) has its own ink icon`, () => {
      for (const cat of c.categories) for (const card of cat.cards) expect(cardIcon(card.id), card.id).not.toBe(FALLBACK_ICON);
    });
  }
});
