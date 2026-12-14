import { CASES } from '../cases/index';
import type { Card, Case, Category, CategoryId, CardId, Selection, Settings } from './types';

export function listCases(): readonly Case[] {
  return CASES;
}

export function findCase(caseId: string): Case | undefined {
  return CASES.find((c) => c.id === caseId);
}

export function getCase(caseId: string): Case {
  const c = findCase(caseId);
  if (!c) throw new Error(`Unknown case: ${caseId}`);
  return c;
}

export function activeCategories(c: Case, settings: Pick<Settings, 'includeOptional'>): Category[] {
  return c.categories.filter((cat) => !cat.optional || settings.includeOptional);
}

/** Card lookup per case (the solver and the clue dealer ask a lot). */
const cardIndex = new WeakMap<Case, Map<CardId, Card>>();

export function findCard(c: Case, cardId: CardId): Card | undefined {
  let index = cardIndex.get(c);
  if (!index) {
    index = new Map(c.categories.flatMap((cat) => cat.cards.map((k) => [k.id, k] as const)));
    cardIndex.set(c, index);
  }
  return index.get(cardId);
}

export function categoryOfCard(c: Case, cardId: CardId): CategoryId | undefined {
  return c.categories.find((cat) => cat.cards.some((k) => k.id === cardId))?.id;
}

/** Index of a card in the case's canonical order (used for stable sorting). */
export function cardOrder(c: Case): Map<CardId, number> {
  const order = new Map<CardId, number>();
  let i = 0;
  for (const cat of c.categories) for (const card of cat.cards) order.set(card.id, i++);
  return order;
}

export function sortCards(c: Case, cards: readonly CardId[]): CardId[] {
  const order = cardOrder(c);
  return [...cards].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

/** "Intern · Force push · Server room · 2 AM" */
export function selectionText(c: Case, categories: readonly CategoryId[], sel: Selection): string {
  return categories
    .map((catId) => {
      const id = sel[catId];
      return id ? (findCard(c, id)?.short ?? id) : '?';
    })
    .join(' · ');
}

/** "The Intern force-pushed to main in the Server Room during the 2 AM Deploy." */
export function revealSentence(c: Case, answer: Selection): string {
  const text = c.reveal.template.replace(/\{(\w+)\}/g, (_m, catId: string) => {
    const id = answer[catId];
    return id ? (findCard(c, id)?.phrase ?? '') : '';
  });
  return text.replace(/\s+([.,!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

/** Sanity-check a case data file. Returns a list of problems (empty = valid). */
export function validateCase(c: Case): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  if (!c.id || !c.title) problems.push('case needs an id and a title');
  if (c.categories.filter((cat) => !cat.optional).length < 2) problems.push('need at least 2 required categories');
  const catIds = new Set<string>();
  for (const cat of c.categories) {
    if (catIds.has(cat.id)) problems.push(`duplicate category id ${cat.id}`);
    catIds.add(cat.id);
    if (cat.cards.length < 3) problems.push(`category ${cat.id} needs at least 3 cards`);
    const attrIds = cat.attributes.map((a) => a.id);
    for (const card of cat.cards) {
      if (seen.has(card.id)) problems.push(`duplicate card id ${card.id}`);
      seen.add(card.id);
      if (!card.name || !card.short || !card.emoji || !card.phrase || !card.ref) problems.push(`card ${card.id} is missing text`);
      for (const a of attrIds) {
        if (typeof card.attrs[a] !== 'boolean') problems.push(`card ${card.id} is missing attribute ${a}`);
      }
    }
    if (!c.reveal.template.includes(`{${cat.id}}`)) problems.push(`reveal template is missing {${cat.id}}`);
    if (!cat.clueForms?.is || !cat.clueForms?.isNot) problems.push(`category ${cat.id} needs clueForms.is and clueForms.isNot`);
    for (const a of cat.attributes) {
      if (!a.question || !a.clue?.yes || !a.clue?.no) problems.push(`attribute ${cat.id}.${a.id} needs a question and clue copy`);
      if (!a.label || !a.fact?.yes || !a.fact?.no) problems.push(`attribute ${cat.id}.${a.id} needs a label and fact copy`);
      // A log question (or tip) about a trait every card has, or none has, tells nobody anything.
      const yes = cat.cards.filter((k) => k.attrs[a.id] === true).length;
      if (yes === 0 || yes === cat.cards.length) problems.push(`attribute ${cat.id}.${a.id} must split the category`);
    }
    if (cat.clueForms?.oneOf && !cat.clueForms.oneOf.includes('{list}')) problems.push(`category ${cat.id} oneOf form needs {list}`);
  }
  if (c.clueSenders.length === 0) problems.push('case needs at least one clue sender');
  for (const sender of Object.keys(c.senderVoices ?? {})) {
    if (!c.clueSenders.includes(sender)) problems.push(`voice for unknown sender ${sender}`);
  }
  if (!c.chatChannel) problems.push('case needs a chat channel name');
  if (!c.reveal.headline || !c.reveal.reportTitle || !c.reveal.causeLabel || !c.reveal.footnote) problems.push('case needs reveal copy');
  return problems;
}
