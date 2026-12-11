'use client';

import { activeCategories, getCase, type PlayerView } from '@wasnt-me/engine';
import { Fragment, useEffect, useState } from 'react';
import { nameOf } from '@/lib/events';
import {
  ANSWER_COL,
  cellKey,
  displayMark,
  MARK_LABEL,
  MARK_SYMBOL,
  nextMark,
  allNarrowed,
  rowSource,
  stillInPlay,
  type Mark,
  type Marks,
  type NotebookData,
} from '@/lib/notebook';
import { CrackedBanner } from './notebook/CrackedBanner';
import { Knock } from './notebook/Knock';
import { LeftPill } from './notebook/LeftPill';
import { MarkStamp } from './notebook/MarkStamp';
import { OnceGlow } from './notebook/OnceGlow';
import { PlusOne } from './notebook/PlusOne';
import { ProgressBar } from './notebook/ProgressBar';
import { RollingNumber } from './notebook/RollingNumber';
import { StarBurst } from './notebook/StarBurst';
import { StrikeLine } from './notebook/StrikeLine';

const MARK_STYLE: Record<Mark, string> = {
  '': 'text-line',
  x: 'text-muted',
  check: 'text-ok font-bold',
  maybe: 'text-warn font-bold',
};

export function Notebook({
  game,
  auto,
  data,
  onChange,
}: {
  game: PlayerView;
  auto: Marks;
  data: NotebookData;
  onChange: (d: NotebookData) => void;
}) {
  const c = getCase(game.caseId);
  const cats = activeCategories(c, game.settings);
  const meId = game.me?.id ?? null;
  const cols = [...game.players.map((p) => ({ id: p.id, label: p.name, emoji: p.avatar.emoji, me: p.id === meId })), { id: ANSWER_COL, label: 'Answer?', emoji: '🎯', me: false }];
  const mark = (card: string, col: string) => displayMark(data.marks, auto, cellKey(card, col));
  const isOut = (card: string) => mark(card, ANSWER_COL) === 'x';
  const outCount = cats.reduce((n, cat) => n + cat.cards.filter((k) => isOut(k.id)).length, 0);
  const leftByCat = new Map(
    cats.map((cat) => [
      cat.id,
      stillInPlay(
        cat.cards.map((k) => k.id),
        data.marks,
        auto,
      ),
    ]),
  );
  // Most cards that can be ruled out: everything but the one answer per category.
  const outMax = cats.reduce((n, cat) => n + Math.max(0, cat.cards.length - 1), 0);
  const solved = allNarrowed([...leftByCat.values()].map((l) => l.length));
  // Progress counts each category only up to its own cap, so an extra ✗ in one (a category
  // ruled out entirely, which is a contradiction) can't make up for a card missing in another.
  const progressDone = cats.reduce((n, cat) => n + Math.min(cat.cards.filter((k) => isOut(k.id)).length, Math.max(0, cat.cards.length - 1)), 0);

  // Marks present when the notebook opens just sit there; only later ones stamp in.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // The last ✓ the player put in the Answer? column, for its star burst (n re-keys repeats).
  const [burst, setBurst] = useState<{ key: string; n: number } | null>(null);

  const cycle = (card: string, col: string) => {
    const key = cellKey(card, col);
    const next = nextMark(mark(card, col));
    if (col === ANSWER_COL && next === 'check') setBurst((b) => ({ key, n: (b?.n ?? 0) + 1 }));
    // With ruled-out rows hidden, this mark can make the row (and the focused cell) vanish:
    // move focus to the same column in a neighbouring row rather than dropping it to the page.
    const btn = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const tr = btn?.closest('tr');
    if (btn && tr && data.hideRuledOut) {
      const at = Array.from(tr.querySelectorAll('button')).indexOf(btn as HTMLButtonElement);
      const near = [tr.nextElementSibling, tr.previousElementSibling].filter((r): r is Element => !!r);
      requestAnimationFrame(() => {
        if (btn.isConnected) return;
        for (const r of near) {
          if (!r.isConnected) continue;
          const buttons = r.querySelectorAll<HTMLElement>('button');
          const target = buttons[at] ?? buttons[0];
          if (target) return target.focus();
        }
      });
    }
    // Back to blank on a cell with no automatic mark: forget the cell rather than store a blank,
    // or that blank would hide an automatic mark that arrives later (a card shown to you).
    const marks = { ...data.marks };
    if (next === '' && !auto[key]) delete marks[key];
    else marks[key] = next;
    onChange({ ...data, marks });
  };

  return (
    <div className="panel relative flex min-h-0 flex-1 flex-col" data-testid="notebook">
      <CrackedBanner solved={solved} gameId={game.gameId} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3">
        <div>
          <h2 className="panel-title">Detective notebook</h2>
          <p className="mt-0.5 text-[11px] text-muted">
            {game.settings.notebookMode === 'rookie' ? 'Rookie: auto-marks what you’ve been shown.' : 'Detective: only your hand is auto-marked.'} Tap: ✗ → ✓ → ? → blank
          </p>
        </div>
        <button
          className="btn-ghost px-3 text-xs"
          aria-pressed={data.hideRuledOut}
          onClick={() => onChange({ ...data, hideRuledOut: !data.hideRuledOut })}
        >
          {/* One flex child, so the button's gap doesn't split the label around the count. */}
          <span className="inline-flex items-center">
            {data.hideRuledOut ? '▸ Show ruled-out (' : '▾ Hide ruled-out ('}
            <RollingNumber value={outCount} />)
          </span>
        </button>
      </div>

      <ProgressBar done={progressDone} total={outMax} solved={solved} />

      {/* On phones the box gets its own height so it scrolls itself and the sticky
          column headers stay in view (on desktop the grid row bounds it). */}
      <div className="max-h-[calc(100dvh-14rem)] min-h-0 flex-1 overflow-auto lg:max-h-none">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10 bg-panel">
            <tr>
              <th scope="col" className="sticky left-0 z-20 min-w-28 border-b border-line bg-panel p-2 text-left font-mono text-[10px] text-muted uppercase">
                Card
              </th>
              {cols.map((col) => (
                <th
                  key={col.id}
                  scope="col"
                  title={col.label}
                  className={`min-w-11 border-b border-line p-1 text-center font-mono text-[10px] leading-tight ${col.me ? 'text-accent' : col.id === ANSWER_COL ? 'text-ink' : 'text-muted'} ${col.id === ANSWER_COL ? STICKY_ANSWER_HEAD : ''}`}
                >
                  <div aria-hidden className="text-base">
                    {col.emoji}
                  </div>
                  <div className="max-w-12 truncate">{col.me ? 'you' : col.label}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cats.map((cat) => {
              const hidden = cat.cards.filter((k) => data.hideRuledOut && isOut(k.id));
              const left = leftByCat.get(cat.id) ?? [];
              return (
                <Fragment key={cat.id}>
                  <tr>
                    <th colSpan={cols.length + 1} scope="colgroup" className="relative bg-panel-2/60 px-2 py-1 text-left font-mono text-[10px] tracking-widest text-muted uppercase">
                      <OnceGlow on={left.length === 1} />
                      {/* A full-width cell can't stick, so the label inside it does. */}
                      <span className="sticky left-2 inline-block">
                        {cat.label}
                        <LeftPill left={left.length} />
                        {hidden.length > 0 && <span className="ml-2 normal-case">
                            · <RollingNumber value={hidden.length} /> ruled out (hidden)
                          </span>}
                      </span>
                    </th>
                  </tr>
                  {cat.cards
                    .filter((k) => !(data.hideRuledOut && isOut(k.id)))
                    .map((card) => {
                      const src = rowSource(game, card.id);
                      const out = isOut(card.id);
                      // The last card standing in its category gets a quiet green tint.
                      const lone = left.length === 1 && left[0] === card.id;
                      const srcText =
                        src?.kind === 'hand'
                          ? 'yours'
                          : src?.kind === 'faceup'
                            ? 'face-up'
                            : src?.kind === 'shown'
                              ? `shown by ${nameOf(game, src.by)}`
                              : src?.kind === 'left'
                                ? `${nameOf(game, src.by)}’s (left)`
                                : null;
                      return (
                        <tr key={card.id} data-testid={`nb-row-${card.id}`}>
                          <th
                            scope="row"
                            className={`sticky left-0 z-[5] border-b border-line/60 px-2 py-1 text-left font-normal transition-[background-color,box-shadow] duration-300 ${lone ? LONE_ROW : 'bg-panel'}`}
                          >
                            {/* The th is sticky (so positioned): the flash sits inside it. */}
                            <OnceGlow on={lone} />
                            {/* Points-style feedback each time this card gets crossed off. */}
                            <PlusOne on={out} />
                            <div className={`flex items-center transition-colors duration-300 ${out ? 'text-muted' : lone ? 'text-ok' : ''}`}>
                              {/* Wraps just the name, so the strike is only as long as the words. */}
                              <Knock on={out} className="relative min-w-0 items-center gap-1.5">
                                <span aria-hidden>{card.emoji}</span>
                                <span className="truncate text-xs">{card.short}</span>
                                <StrikeLine out={out} />
                              </Knock>
                            </div>
                            {srcText && <div className="font-mono text-[9px] text-muted">{srcText}</div>}
                          </th>
                          {cols.map((col) => {
                            const m = mark(card.id, col.id);
                            return (
                              <td key={col.id} className={`border-b border-line/60 p-0 text-center ${col.id === ANSWER_COL ? STICKY_ANSWER_CELL : ''}`}>
                                <button
                                  className={`press relative size-11 text-lg ${MARK_STYLE[m]} hover:bg-panel-2 ${col.id === ANSWER_COL ? (lone && m !== 'check' ? LONE_ANSWER : 'bg-accent/5') : ''}`}
                                  onClick={() => cycle(card.id, col.id)}
                                  aria-label={`${card.name}, ${col.id === ANSWER_COL ? 'answer' : col.me ? 'you' : col.label}: ${MARK_LABEL[m]}`}
                                >
                                  {/* Keyed by the mark, so a new mark stamps in. */}
                                  <MarkStamp key={m} mark={m} stamp={ready}>
                                    {MARK_SYMBOL[m] || '·'}
                                  </MarkStamp>
                                  {m === 'check' && burst?.key === cellKey(card.id, col.id) && <StarBurst key={burst.n} onDone={() => setBurst(null)} />}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// The Answer? column stays pinned to the right edge so it's reachable when 5–6 players
// make the table wider than a phone (or the desktop notebook column).
const STICKY_ANSWER_HEAD = 'sticky right-0 z-20 border-l border-line bg-panel';
// Opaque (the column is sticky, so rows scroll under it) green-tinted panel with an edge bar.
const LONE_ROW = 'bg-[color-mix(in_srgb,var(--color-ok)_12%,var(--color-panel))] shadow-[inset_3px_0_0_var(--color-ok)]';
// The lone card's Answer? cell hints "this one?" with a soft green ring until it's ticked.
const LONE_ANSWER = 'bg-ok/10 shadow-[inset_0_0_0_1px_var(--color-ok)]';
const STICKY_ANSWER_CELL = 'sticky right-0 z-[5] border-l border-line/60 bg-panel';
