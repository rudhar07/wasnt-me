'use client';

import { findCard, getCase, type PlayerId, type PlayerView, type Selection } from '@wasnt-me/engine';
import { useMemo } from 'react';
import { CardIcon } from '@/lib/cardIcons';
import { nameOf } from '@/lib/events';
import { Ink } from '../icons/Ink';
import { recapOf, type RecapShow } from './recap';

/** Most lines one list shows before it says how many more there were. */
const MAX_ROWS = 5;

/**
 * The case file, retold: the theory that came closest, the ones nobody could answer, and every
 * card that changed hands with you. Only what this player was entitled to see all game, plus the
 * answer that's now public.
 */
export function CaseRecap({ game }: { game: PlayerView }) {
  const recap = useMemo(() => recapOf(game), [game]);
  const meId = game.me?.id ?? null;
  const c = getCase(game.caseId);
  const name = (id: PlayerId) => nameOf(game, id, meId);
  const whose = (id: PlayerId) => (id === meId ? 'Your' : `${name(id)}’s`);
  const total = game.categories.length;
  // Only the last two: the latest unanswered theory is usually the one that settled it.
  // (Leaving out the winner's closest theory when it's one of them: it's already listed above them.)
  const best = recap.winnerBest;
  const unanswered = recap.unanswered.filter((u) => !best || u.turn !== best.turn || u.player !== best.player).slice(-2);
  const cracked = recap.winnerBest || unanswered.length > 0 || recap.myBest;
  if (!cracked && recap.shownToMe.length === 0 && recap.shownByMe.length === 0) return null;

  const theoryChips = (theory: Selection) => (
    <span className="mt-1 flex flex-wrap gap-1">
      {game.categories.map((cat) => {
        const id = theory[cat];
        const card = id ? findCard(c, id) : undefined;
        if (!card) return null;
        const right = game.answer?.[cat] === id;
        return (
          <span
            key={cat}
            className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[11px] leading-tight ${
              right ? 'border-ok/60 bg-ok/10 text-ink' : 'border-line text-muted'
            }`}
          >
            <CardIcon cardId={card.id} size={12} />
            {card.short}
            {right && <Ink name="check" size={11} className="text-ok" />}
            {right && <span className="sr-only">(the answer)</span>}
          </span>
        );
      })}
    </span>
  );

  const showList = (rows: RecapShow[], dir: 'from' | 'to') => (
    <ul className="flex flex-col gap-1">
      {rows.slice(0, MAX_ROWS).map((r, i) => {
        const card = findCard(c, r.card);
        return (
          <li key={i} className="flex min-w-0 items-start gap-2 text-sm leading-snug">
            <span className="w-8 shrink-0 pt-px font-mono text-[11px] text-muted">T{r.turn}</span>
            <CardIcon cardId={r.card} size={14} className="mt-0.5 shrink-0" />
            <span className="min-w-0">
              <b className="font-semibold">{card?.short ?? r.card}</b>{' '}
              <span className="text-muted">
                {dir} {name(r.other)}
              </span>
            </span>
          </li>
        );
      })}
      {rows.length > MAX_ROWS && <li className="pl-10 font-mono text-[11px] text-muted">…and {rows.length - MAX_ROWS} more.</li>}
    </ul>
  );

  return (
    <section className="index-card relative rotate-[-0.3deg] px-4 pt-2 pb-4 font-ui" aria-labelledby="case-recap-title" data-testid="case-recap">
      <span aria-hidden className="tape -top-3 left-1/2 h-6 w-20" />
      {/* Sits on the red rule at the top of the card. */}
      <h2 id="case-recap-title" className="flex h-[1.9rem] items-center gap-2 font-mono text-sm tracking-widest uppercase">
        <Ink name="files" />
        Case file recap
      </h2>
      <div className="mt-2 flex flex-col gap-4">
        {cracked && (
          <div>
            <h3 className="panel-title mb-1.5">What cracked it</h3>
            <ul className="flex flex-col gap-2.5 text-sm leading-snug">
              {recap.winnerBest && (
                <li data-testid="recap-winner-best">
                  <Ink name="target" className="mr-1.5 text-accent-text" />
                  {whose(recap.winnerBest.player)} closest theory, turn {recap.winnerBest.turn}:{' '}
                  <b>
                    {recap.winnerBest.right} of {total}
                  </b>{' '}
                  right.
                  {theoryChips(recap.winnerBest.theory)}
                </li>
              )}
              {unanswered.map((u) => (
                <li key={`${u.turn}-${u.player}`}>
                  <Ink name="noDisprove" className="mr-1.5 text-pen" />
                  Turn {u.turn}: nobody could answer {u.player === meId ? 'your' : `${name(u.player)}’s`} theory.
                  {theoryChips(u.theory)}
                </li>
              ))}
              {recap.myBest && (
                <li>
                  <Ink name="search" className="mr-1.5 text-pen" />
                  Your closest theory, turn {recap.myBest.turn}:{' '}
                  <b>
                    {recap.myBest.right} of {total}
                  </b>{' '}
                  right.
                  {theoryChips(recap.myBest.theory)}
                </li>
              )}
            </ul>
          </div>
        )}
        {(recap.shownToMe.length > 0 || recap.shownByMe.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {recap.shownToMe.length > 0 && (
              <div className="min-w-0">
                <h3 className="panel-title mb-1.5">Shown to you · {recap.shownToMe.length}</h3>
                {showList(recap.shownToMe, 'from')}
              </div>
            )}
            {recap.shownByMe.length > 0 && (
              <div className="min-w-0">
                <h3 className="panel-title mb-1.5">You showed · {recap.shownByMe.length}</h3>
                {showList(recap.shownByMe, 'to')}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
