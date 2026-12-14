import { describe, expect, it } from 'vitest';
import { listCases } from '@wasnt-me/engine';
import { SHAADI_EXTRAS } from '../../../../packages/engine/cases/shaadi';
import { hasPortrait } from '@/components/suspects/SuspectPortrait';
import { cardIcon, FALLBACK_ICON } from './cardIcons';
import { senderIcon } from './clues';

describe('case art', () => {
  it('every card in every case has its own ink icon, and every suspect a portrait', () => {
    for (const c of listCases())
      for (const cat of c.categories)
        for (const card of cat.cards) {
          expect(cardIcon(card.id), `${c.id}/${card.id}`).not.toBe(FALLBACK_ICON);
          if (cat.id === 'who') expect(hasPortrait(card.id), `${c.id}/${card.id}`).toBe(true);
        }
  });

  it("Shaadi Scandal's spare Even-deal cards have their art too", () => {
    for (const [cat, card] of Object.entries(SHAADI_EXTRAS)) {
      expect(cardIcon(card.id)).not.toBe(FALLBACK_ICON);
      if (cat === 'who') expect(hasPortrait(card.id)).toBe(true);
    }
  });

  it('every tip sender in every case has a chat icon', () => {
    for (const c of listCases()) for (const s of c.clueSenders) expect(senderIcon(s), s).not.toBe('chat');
  });
});
