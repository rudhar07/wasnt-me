import { describe, expect, it } from 'vitest';
import { categoryOfCard, fullCase, listCases, spareCards } from '@wasnt-me/engine';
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

  it("every case's spare Even-deal cards have their art too", () => {
    for (const c of listCases())
      for (const card of spareCards(c)) {
        expect(cardIcon(card.id), `${c.id}/${card.id}`).not.toBe(FALLBACK_ICON);
        if (categoryOfCard(c, card.id) === 'who') expect(hasPortrait(card.id), `${c.id}/${card.id}`).toBe(true);
      }
  });

  it('no two cards in one case (spare cards in) share an icon', () => {
    for (const base of listCases()) {
      const c = fullCase(base.id);
      const seen = new Map<unknown, string>();
      for (const cat of c.categories)
        for (const card of cat.cards) {
          const icon = cardIcon(card.id);
          expect(seen.get(icon), `${c.id}/${card.id}`).toBeUndefined();
          seen.set(icon, card.id);
        }
    }
  });

  it('every tip sender in every case has a chat icon', () => {
    for (const c of listCases()) for (const s of c.clueSenders) expect(senderIcon(s), s).not.toBe('chat');
  });
});
