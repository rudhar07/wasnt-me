import { CASES } from '../cases/index';
import type { Card, Case, Category, CategoryId, CardId, Selection, Settings } from './types';

/** Every variant of a case (base, or with some spare cards in play) -> its full data file. */
const fullOf = new WeakMap<Case, Case>();
const variants = new Map<string, Case>();

/** The case with only the spare cards in `extras` in play (every other spare card left out). */
function variant(full: Case, extras: readonly CardId[]): Case {
  const inPlay = full.categories.flatMap((cat) => cat.cards.filter((k) => k.extra && extras.includes(k.id)).map((k) => k.id));
  const key = `${full.id}|${inPlay.join(',')}`;
  let v = variants.get(key);
  if (!v) {
    v = {
      ...full,
      categories: full.categories.map((cat) => ({ ...cat, cards: cat.cards.filter((k) => !k.extra || inPlay.includes(k.id)) })),
    };
    fullOf.set(v, full);
    variants.set(key, v);
  }
  return v;
}

/** The cases as most games play them: spare (Even deal) cards left out. */
const BASE: readonly Case[] = CASES.map((c) => variant(c, []));

export function listCases(): readonly Case[] {
  return BASE;
}

export function findCase(caseId: string): Case | undefined {
  return BASE.find((c) => c.id === caseId);
}

export function getCase(caseId: string): Case {
  const c = findCase(caseId);
  if (!c) throw new Error(`Unknown case: ${caseId}`);
  return c;
}

/** A case's whole data file, spare cards included (for validation and tests). */
export function fullCase(caseId: string): Case {
  const c = getCase(caseId);
  return fullOf.get(c) ?? c;
}

/** The case's spare cards (one per category at most), in case order. */
export function spareCards(c: Case): Card[] {
  return (fullOf.get(c) ?? c).categories.flatMap((cat) => cat.cards.filter((k) => k.extra));
}

/**
 * The case as one game plays it: its base cards plus the spare cards Even deal put in play.
 * Use this (not getCase) for anything that lists a game's cards: board, notebook, dialogs, tips, solver.
 */
export function gameCase(g: { caseId: string; extras?: readonly CardId[] | null }): Case {
  const c = getCase(g.caseId);
  return g.extras?.length ? variant(fullOf.get(c) ?? c, g.extras) : c;
}

export function activeCategories(c: Case, settings: Pick<Settings, 'includeOptional'>): Category[] {
  return c.categories.filter((cat) => !cat.optional || settings.includeOptional);
}

/**
 * How many spare cards Even deal adds for this many players: the fewest (one per category, from
 * categories that have a spare) that make the cards share out with none left over. 0 when the
 * deal is already even, or when no number of spares would make it so.
 */
export function evenDealExtras(c: Case, settings: Pick<Settings, 'includeOptional'>, players: number): number {
  const cats = activeCategories(fullOf.get(c) ?? c, settings);
  const deck = cats.reduce((n, cat) => n + cat.cards.filter((k) => !k.extra).length - 1, 0);
  const spares = cats.filter((cat) => cat.cards.some((k) => k.extra)).length;
  if (players <= 0) return 0;
  for (let k = 0; k <= spares; k++) if ((deck + k) % players === 0) return k;
  return 0;
}

/** Card lookup per case (the solver and the clue dealer ask a lot). Finds spare cards in any variant. */
const cardIndex = new WeakMap<Case, Map<CardId, Card>>();

export function findCard(c: Case, cardId: CardId): Card | undefined {
  const full = fullOf.get(c) ?? c;
  let index = cardIndex.get(full);
  if (!index) {
    index = new Map(full.categories.flatMap((cat) => cat.cards.map((k) => [k.id, k] as const)));
    cardIndex.set(full, index);
  }
  return index.get(cardId);
}

export function categoryOfCard(c: Case, cardId: CardId): CategoryId | undefined {
  return (fullOf.get(c) ?? c).categories.find((cat) => cat.cards.some((k) => k.id === cardId))?.id;
}

/** Index of a card in the case's canonical order (used for stable sorting). */
export function cardOrder(c: Case): Map<CardId, number> {
  const order = new Map<CardId, number>();
  let i = 0;
  for (const cat of (fullOf.get(c) ?? c).categories) for (const card of cat.cards) order.set(card.id, i++);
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
export function validateCase(input: Case): string[] {
  // Checks the whole data file, spare cards included.
  const c = fullOf.get(input) ?? input;
  const problems: string[] = [];
  const seen = new Set<string>();
  if (!c.id || !c.title) problems.push('case needs an id and a title');
  if (c.categories.filter((cat) => !cat.optional).length < 2) problems.push('need at least 2 required categories');
  const catIds = new Set<string>();
  for (const cat of c.categories) {
    if (catIds.has(cat.id)) problems.push(`duplicate category id ${cat.id}`);
    catIds.add(cat.id);
    if (cat.cards.filter((k) => !k.extra).length < 3) problems.push(`category ${cat.id} needs at least 3 cards`);
    if (cat.cards.filter((k) => k.extra).length > 1) problems.push(`category ${cat.id} has more than one spare card`);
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
      // (With and without the spare card.)
      for (const cards of [cat.cards, cat.cards.filter((k) => !k.extra)]) {
        const yes = cards.filter((k) => k.attrs[a.id] === true).length;
        if (yes === 0 || yes === cards.length) problems.push(`attribute ${cat.id}.${a.id} must split the category`);
      }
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
