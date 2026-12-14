'use client';

import { getCase, selectionText, type PlayerView } from '@wasnt-me/engine';
import { CaretDown, Cards } from '@/components/icons/Phosphor';
import { useState } from 'react';
import { nameOf } from '@/lib/events';
import { askingOrder, theoriesIn } from '@/lib/theories';
import { Pin } from '../evidence/EvidenceArt';
import { useShortTable } from './useLowDesk';

/**
 * The theory on the table: an index card pinned to the board, under the case report (or beside
 * it on a wide board).
 *
 * Once it's settled (someone showed a card, or nobody could) it folds to one line where the board
 * is narrow: on a phone, and on a laptop where it stacks under the case report, it otherwise takes
 * the height the cards need, and what it says is in the log and the notebook already. A tap on its
 * caret opens it again. While someone is still being asked it stays open, the chain ticking along,
 * except on a short laptop window (1280x800, 1366x768) or a sideways phone: there the open card
 * pushed the cards below the fold (sideways, all of them), and the turn note and the players strip
 * already say who's being asked.
 */
export function TheoryCard({ game, status }: { game: PlayerView; status: string }) {
  const meId = game.me?.id ?? null;
  const current = (game.pending ?? game.lastTheory)!;
  const c = getCase(game.caseId);
  const settled = !game.pending;
  const short = useShortTable();
  const [open, setOpen] = useState(false);
  const fold = (settled || short) && !open;
  const label = `${nameOf(game, current.theorist, meId)}${current.theorist === meId ? 'r' : "'s"} theory`;
  const theory = selectionText(c, game.categories, current.theory);
  // Folded: a slim strip. Only where the card stacks under the case report; a wide board has it beside.
  // Open, the caret sits by the short label line, so the theory below still runs the card's width.
  const pad = fold ? 'py-0.5 pl-3 pr-11 @[60rem]/cork:px-3 @[60rem]/cork:pt-3.5 @[60rem]/cork:pb-2.5' : 'px-3 pt-3.5 pb-2.5';
  return (
    <div
      className={`index-card ruled relative mx-1 rotate-[0.6deg] bg-panel text-sm shadow-[0_3px_8px_rgb(0_0_0/0.3)] @[60rem]/cork:min-w-0 @[60rem]/cork:flex-[2] ${pad}`}
      data-testid="current-theory"
      data-folded={fold || undefined}
    >
      <Pin red />
      {fold && (
        // One line: whose theory, what it was and how it went, cut off where the card ends.
        <div className="flex min-h-10 items-center gap-2 @[60rem]/cork:hidden">
          <span className="shrink-0 font-mono text-xs tracking-wide text-muted uppercase">{label}</span>
          <span className="min-w-0 truncate">
            <span className="font-hand text-lg leading-tight text-ink">{theory}</span>
            <span className="text-muted"> · {status}</span>
          </span>
        </div>
      )}
      <div className={fold ? 'hidden @[60rem]/cork:block' : undefined}>
        <div className="font-mono text-xs tracking-wide text-muted uppercase">{label}</div>
        <div className="font-hand mt-0.5 text-xl leading-tight text-ink">{theory}</div>
        <div className="mt-1 text-muted">{status}</div>
        <AskingChain game={game} />
      </div>
      {(settled || short) && (
        // The same button folds and unfolds it, so focus stays put.
        <button
          type="button"
          className="press absolute top-0 right-0 flex size-11 items-center justify-center text-muted hover:text-ink @[60rem]/cork:hidden"
          aria-expanded={!fold}
          aria-label={fold ? 'Show the whole theory' : 'Fold the theory away'}
          onClick={() => setOpen((o) => !o)}
        >
          <CaretDown aria-hidden size={16} weight="bold" className={`transition-transform ${fold ? '' : 'rotate-180'}`} />
        </button>
      )}
    </div>
  );
}

/**
 * Who gets asked about the theory on the table, in order, ticked off as each one passes:
 * "Asking: Sam ✓ → Priya … → Leo". Public: only who passed and who is up, never a card.
 */
function AskingChain({ game }: { game: PlayerView }) {
  const meId = game.me?.id ?? null;
  const current = game.pending ?? game.lastTheory;
  const rec = theoriesIn(game).at(-1);
  if (!current || !rec || rec.player !== current.theorist) return null;
  const order = askingOrder(game, rec.player, rec.passed);
  if (!order.length) return null;
  const asking = game.pending?.disprover ?? null;
  const showed = game.pending ? null : (game.lastTheory?.disprover ?? null);
  // Once someone shows a card, nobody after them is asked.
  const cut = showed ? order.indexOf(showed) : -1;
  return (
    <ol className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1 font-mono text-xs" aria-label="Who gets asked, in order" data-testid="asking-chain">
      <li className="text-muted">Asking:</li>
      {order.map((id, i) => {
        const name = nameOf(game, id, meId);
        const passed = rec.passed.includes(id);
        const state = passed ? 'passed' : id === asking ? 'asking' : id === showed ? 'showed' : cut >= 0 && i > cut ? 'skipped' : 'waiting';
        return (
          <li key={id} className="flex items-center gap-1" data-state={state}>
            {/* Red string from one name to the next. */}
            {i > 0 && <span aria-hidden className={`mx-0.5 block h-0.5 w-4 bg-accent/80 ${i % 2 ? 'rotate-[-6deg]' : 'rotate-[5deg]'}`} />}
            <span
              className={`font-hand text-base leading-none ${
                state === 'passed'
                  ? 'text-muted line-through decoration-accent decoration-2'
                  : state === 'asking'
                    ? 'font-bold text-ink'
                    : state === 'showed'
                      ? 'font-bold text-accent-text'
                      : 'text-muted'
              }`}
            >
              {name}
            </span>
            {state === 'passed' && <span role="img" className="text-muted" aria-label="passed">✓</span>}
            {state === 'asking' && <span role="img" className="animate-pulse text-ink" aria-label="being asked">…</span>}
            {state === 'showed' && <span role="img" aria-label="showed a card" className="text-accent-text"><Cards aria-hidden size={16} weight="bold" /></span>}
          </li>
        );
      })}
    </ol>
  );
}
