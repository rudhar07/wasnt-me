'use client';

import { categoryOfCard, findCard, gameCase, type CardId, type PlayerView, type Selection } from '@wasnt-me/engine';
import type { Holder, Replay, ReplayStep, StepText } from '@/lib/replay';
import { artFor, CardThumb } from '../evidence/EvidenceArt';
import { Ink, type InkName } from '../icons/Ink';

const ICON: Record<ReplayStep['kind'], InkName> = {
  open: 'card',
  theory: 'search',
  logs: 'logs',
  accusation: 'gavel',
  left: 'door',
  end: 'solved',
};

/**
 * One step of the case replay as an index card: a typed heading on the red rule, the cards it's
 * about (each tagged with where it was all game), and the story in plain sentences. The pictures
 * are decoration: every fact on them is in the sentences, which are what a screen reader reads.
 */
export function StepCard({ game, replay, step, text }: { game: PlayerView; replay: Replay; step: ReplayStep; text: StepText }) {
  const c = gameCase(game);
  const meId = game.me?.id ?? null;
  const nameOf = (id: string) => (id === meId ? 'You' : (game.players.find((p) => p.id === id)?.name ?? 'Someone'));
  const tag = (h: Holder | undefined): { text: string; answer: boolean } =>
    !h ? { text: '?', answer: false } : h.kind === 'answer' ? { text: 'Answer', answer: true } : h.kind === 'table' ? { text: 'Table', answer: false } : { text: nameOf(h.player), answer: false };

  const row = (ids: Array<{ id: CardId; cat?: string }>) => (
    // Four across on a 360px phone (a When row makes four), not three and one left over.
    <ul aria-hidden className="flex flex-wrap justify-center gap-2 sm:gap-3.5">
      {ids.map(({ id, cat }) => {
        const card = findCard(c, id);
        if (!card) return null;
        const t = tag(replay.holders[id]);
        return (
          <li key={id} className="flex w-16 flex-col items-center gap-1 sm:w-24">
            <span className={`block rounded-sm ${t.answer ? 'ring-[3px] ring-accent' : ''}`}>
              <CardThumb card={card} kind={artFor(cat ?? categoryOfCard(c, id))} className="size-14 sm:size-20" />
            </span>
            <span className="line-clamp-2 max-w-full text-center font-ui text-xs leading-tight font-semibold break-words">{card.short}</span>
            <span
              className={`max-w-full truncate rounded-sm px-1 font-mono text-[10px] tracking-wider uppercase ${
                t.answer ? 'border border-accent text-accent-text' : 'text-muted'
              }`}
            >
              {t.text}
            </span>
          </li>
        );
      })}
    </ul>
  );
  const sel = (s: Selection) => game.categories.flatMap((cat) => (s[cat] ? [{ id: s[cat]!, cat }] : []));

  let cards: React.ReactNode = null;
  let verdict: { text: string; tone: 'ok' | 'bad' | 'warn' } | null = null;
  switch (step.kind) {
    case 'open':
      cards = step.faceUp.length ? row(step.faceUp.map((id) => ({ id }))) : null;
      break;
    case 'theory':
      cards = row(sel(step.theory));
      if (step.answers.some((a) => a.did === 'lie')) verdict = { text: 'Lie', tone: 'warn' };
      else if (step.unanswered) verdict = { text: 'Unanswered', tone: 'ok' };
      break;
    case 'logs':
      if (step.answer !== null) verdict = { text: step.answer ? 'Yes' : 'No', tone: 'ok' };
      break;
    case 'accusation':
      cards = row(sel(step.accusation));
      verdict = step.correct ? { text: 'Right', tone: 'ok' } : { text: 'Wrong', tone: 'bad' };
      break;
    case 'left':
      cards = row(step.cards.map((id) => ({ id })));
      break;
    case 'end':
      cards = row(sel(step.answer));
      verdict = step.reason === 'solved' ? { text: 'Solved', tone: 'ok' } : step.reason === 'cold' ? { text: 'Cold', tone: 'bad' } : { text: 'Dropped', tone: 'bad' };
      break;
  }

  return (
    <article className="index-card relative h-full px-4 pt-0 pb-4 font-ui sm:px-6" data-testid="replay-step" data-kind={step.kind}>
      {/* Sits on the red rule at the top of the card. */}
      {/* Room on the right only for a verdict stamp, as much as it takes (Unanswered is about twice Lie): without one, a 360px phone cut "Turn 1 · Rahul's theory" short. */}
      <h3
        className={`flex h-[1.9rem] min-w-0 items-center gap-2 font-mono text-[13px] tracking-[0.14em] uppercase sm:text-sm ${verdict ? (verdict.text.length > 6 ? 'pr-32' : 'pr-20') : ''}`}
        data-testid="replay-step-heading"
      >
        <Ink name={ICON[step.kind]} className="shrink-0" />
        <span className="truncate">{text.heading}</span>
      </h3>
      {verdict && (
        <span
          aria-hidden
          className={`absolute top-1 right-3 rotate-[6deg] rounded-sm border-2 px-1.5 font-mono text-xs font-bold tracking-widest uppercase ${
            verdict.tone === 'ok' ? 'border-ok text-ok' : verdict.tone === 'warn' ? 'border-warn text-warn' : 'border-bad text-bad'
          }`}
        >
          {verdict.text}
        </span>
      )}
      {cards && <div className="mt-3">{cards}</div>}
      <ul className="mt-3 flex flex-col gap-1.5 text-[15px] leading-snug">
        {text.lines.map((line, i) => {
          const hindsight = line.startsWith('From here,');
          const lie = line.includes('A lie:');
          return (
            <li key={i} className={`flex gap-2 ${hindsight ? 'font-semibold text-accent-text' : ''} ${lie ? 'font-semibold text-warn' : ''}`}>
              {hindsight || lie ? (
                <Ink name={hindsight ? 'lightning' : 'lie'} size={15} className="mt-[3px] shrink-0" />
              ) : (
                <span aria-hidden className="flex h-[1.375em] w-[15px] shrink-0 items-center justify-center">
                  <span className="size-1.5 rounded-full bg-current opacity-50" />
                </span>
              )}
              <span className="min-w-0">{line}</span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
