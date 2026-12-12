'use client';

import { activeCategories, getCase, type PlayerView } from '@wasnt-me/engine';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { nameOf } from '@/lib/events';
import {
  ANSWER_COL,
  cellKey,
  displayMark,
  MARK_LABEL,
  MARK_SYMBOL,
  loadAutoSeen,
  nextMark,
  rememberNotebookGame,
  saveAutoSeen,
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
  // Pencil dot for blank, a thick red marker ✗, a bold green ✓, pen-blue handwriting for ?.
  '': 'text-muted/60 font-hand',
  x: 'text-accent-text font-marker text-xl [text-shadow:0_0_1px_currentColor,0_0_1px_currentColor]',
  check: 'text-ok font-hand text-2xl font-bold [text-shadow:0_0_1px_currentColor,0_0_1px_currentColor]',
  maybe: 'text-pen font-hand text-2xl',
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

  // A fact that arrives now (a card shown to you, a hand laid open) beats the guess you'd
  // pencilled into that cell before: drop the guess so the cell shows what you were shown,
  // or a "?" in the Answer? column would keep a card in play that you've just seen.
  // What was seen before survives a reload (stored per game), so a card shown while the tab was
  // closed still counts as new when the page comes back.
  const prevAuto = useRef<{ gameId: string; auto: Marks } | null>(null);
  useEffect(() => {
    const prev = prevAuto.current;
    const fresh = !prev || prev.gameId !== game.gameId;
    if (fresh) rememberNotebookGame(game.gameId);
    const before = fresh ? (loadAutoSeen(game.gameId) ?? auto) : prev.auto;
    prevAuto.current = { gameId: game.gameId, auto };
    if (fresh || JSON.stringify(before) !== JSON.stringify(auto)) saveAutoSeen(game.gameId, auto);
    const stale = Object.keys(auto).filter((k) => auto[k] !== before[k] && k in data.marks && data.marks[k] !== auto[k]);
    if (!stale.length) return;
    const marks = { ...data.marks };
    for (const k of stale) delete marks[k];
    onChange({ ...data, marks });
    // Only a change in the automatic marks matters here, not every edit of your own.
  }, [auto]);

  // Marks present when the notebook opens just sit there; only later ones stamp in.
  const headingId = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // The last ✓ the player put in the Answer? column, for its star burst (n re-keys repeats).
  const [burst, setBurst] = useState<{ key: string; n: number } | null>(null);

  // Focus follows the grid: a cell whose row disappears (ruled out while ruled-out rows are
  // hidden, by your tap or by a card shown to you) hands focus to the same column in the
  // nearest row still showing, rather than dropping it to the page.
  const table = useRef<HTMLTableElement>(null);
  const focused = useRef<string | null>(null);
  const order = cats.flatMap((cat) => cat.cards.map((k) => k.id));
  const showing = new Set(order.filter((id) => !(data.hideRuledOut && isOut(id))));
  useEffect(() => {
    const key = focused.current;
    const t = table.current;
    if (!key || !t) return;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    if (cellButton(t, key)) return;
    const [card, col] = splitKey(key);
    const i = order.indexOf(card);
    const near = order.slice(i + 1).find((id) => showing.has(id)) ?? order.slice(0, Math.max(0, i)).reverse().find((id) => showing.has(id));
    const target = near ? cellButton(t, cellKey(near, col)) : null;
    if (target) target.focus();
    else focused.current = null;
  });
  const onFocus = (e: React.FocusEvent) => {
    if (e.target instanceof HTMLElement && e.target.dataset.cell) focused.current = e.target.dataset.cell;
  };
  const onBlur = (e: React.FocusEvent) => {
    const el = e.target;
    if (e.relatedTarget) {
      if (!table.current?.contains(e.relatedTarget)) focused.current = null;
      return;
    }
    // Nowhere new: a real blur if the cell is still there, its row vanishing if not.
    requestAnimationFrame(() => {
      if (el.isConnected && document.activeElement !== el && focused.current === (el as HTMLElement).dataset.cell) focused.current = null;
    });
  };
  // Arrow keys walk the grid (Home/End: first/last cell in the row), so a keyboard user
  // doesn't have to Tab through every cell to reach the one they want.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = table.current;
    const btn = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-cell]') : null;
    if (!t || !btn) return;
    const rows = Array.from(t.querySelectorAll('tbody tr'))
      .map((r) => Array.from(r.querySelectorAll<HTMLElement>('[data-cell]')))
      .filter((r) => r.length > 0);
    const r = rows.findIndex((row) => row.includes(btn));
    if (r < 0) return;
    const c = rows[r]!.indexOf(btn);
    const moves: Record<string, [number, number]> = {
      ArrowUp: [r - 1, c],
      ArrowDown: [r + 1, c],
      ArrowLeft: [r, c - 1],
      ArrowRight: [r, c + 1],
      Home: [r, 0],
      End: [r, rows[r]!.length - 1],
    };
    const to = moves[e.key];
    if (!to) return;
    e.preventDefault();
    rows[to[0]]?.[to[1]]?.focus();
  };

  const cycle = (card: string, col: string) => {
    const key = cellKey(card, col);
    const next = nextMark(mark(card, col));
    if (col === ANSWER_COL && next === 'check') setBurst((b) => ({ key, n: (b?.n ?? 0) + 1 }));
    // Back to blank on a cell with no automatic mark: forget the cell rather than store a blank,
    // or that blank would hide an automatic mark that arrives later (a card shown to you).
    const marks = { ...data.marks };
    if (next === '' && !auto[key]) delete marks[key];
    else marks[key] = next;
    onChange({ ...data, marks });
  };

  return (
    <div className="paper torn notepad relative flex min-h-0 flex-1 -rotate-[0.4deg] flex-col pt-2 short:pt-0" data-testid="notebook">
      <CrackedBanner solved={solved} gameId={game.gameId} />
      <div className="flex items-center justify-between gap-2 border-b-2 border-ink/40 px-3 py-2 short:py-0.5">
        <div className="min-w-0">
          <h2 id={headingId} className="font-display text-lg leading-none tracking-wide text-ink uppercase short:text-sm">
            Detective notebook
          </h2>
          <p className="mt-0.5 font-hand text-[15px] leading-snug text-pen short:hidden">
            {game.settings.notebookMode === 'rookie' ? 'Shown cards mark themselves.' : 'Only your hand marks itself.'}{' '}
            <span className="whitespace-nowrap">
              Tap: <span className="font-marker text-accent-text">✗</span> → <span className="font-bold">✓</span> → <span>?</span> → ·
            </span>
          </p>
        </div>
        <button
          className="btn-ghost min-h-11 shrink-0 px-3 font-mono text-xs"
          // No aria-pressed: the label already flips between Show and Hide, and "Show ruled-out,
          // pressed" would read as the opposite of what's on screen.
          onClick={() => onChange({ ...data, hideRuledOut: !data.hideRuledOut })}
        >
          {/* One flex child, so the button's gap doesn't split the label around the count. */}
          <span className="inline-flex items-center">
            <span aria-hidden className="mr-1">
              {data.hideRuledOut ? '▸' : '▾'}
            </span>
            {data.hideRuledOut ? 'Show ruled-out (' : 'Hide ruled-out ('}
            <RollingNumber value={outCount} />)
          </span>
        </button>
      </div>

      <ProgressBar done={progressDone} total={outMax} solved={solved} />

      {/* On phones the box gets its own height so it scrolls itself and the sticky
          column headers stay in view (on desktop the grid row bounds it). A phone on its side
          has so little height that the page's own chrome takes most of it: there the box fills
          what's left under the sticky tabs and above the action bar once the page is scrolled
          to it, or it showed barely two rows. */}
      <div className="max-h-[calc(100dvh-14rem)] min-h-0 flex-1 overflow-auto short:max-h-[calc(100dvh-11.5rem)] lg:max-h-none">
        <table
          ref={table}
          aria-labelledby={headingId}
          className="w-full border-separate border-spacing-0 text-sm"
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
        >
          <thead className="sticky top-0 z-10 bg-panel font-mono">
            <tr>
              <th scope="col" className="sticky left-0 z-20 min-w-28 border-b-2 border-ink/40 bg-panel p-2 text-left font-mono text-[10px] text-muted uppercase shadow-[inset_-2px_0_0_rgb(224_122_100/0.45)]">
                Card
              </th>
              {cols.map((col) => (
                <th
                  key={col.id}
                  scope="col"
                  title={col.label}
                  className={`min-w-11 border-b-2 border-ink/40 p-1 text-center font-mono text-[10px] leading-tight ${col.me ? 'text-accent-text' : col.id === ANSWER_COL ? 'text-ink' : 'text-muted'} ${col.id === ANSWER_COL ? STICKY_ANSWER_HEAD : ''}`}
                >
                  {/* On a phone on its side, names only: the header row is height the rows need. */}
                  <div aria-hidden className="text-base short:hidden">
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
                    <th colSpan={cols.length + 1} scope="colgroup" className="relative border-b border-ink/30 bg-panel px-2 pt-2 pb-0.5 text-left font-mono text-[10px] tracking-widest text-ink uppercase underline decoration-accent/50 underline-offset-2">
                      <OnceGlow on={left.length === 1} />
                      {/* A full-width cell can't stick, so the label inside it does. */}
                      <span className="sticky left-2 inline-block">
                        {cat.label}
                        <LeftPill left={left.length} />
                        {hidden.length > 0 && <span className="ml-2 font-hand text-[13px] tracking-normal text-pen normal-case no-underline">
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
                            className={`sticky left-0 z-[5] border-b border-ink/20 px-2 py-1 text-left font-normal shadow-[inset_-2px_0_0_rgb(224_122_100/0.45)] transition-[background-color,box-shadow] duration-300 ${lone ? LONE_ROW : 'bg-panel'}`}
                          >
                            {/* The th is sticky (so positioned): the flash sits inside it. */}
                            <OnceGlow on={lone} />
                            {/* Points-style feedback each time this card gets crossed off. */}
                            <PlusOne on={out} />
                            <div className={`flex items-center transition-colors duration-300 ${out ? 'text-muted' : lone ? 'text-ok' : ''}`}>
                              {/* Wraps just the name, so the strike is only as long as the words. */}
                              <Knock on={out} className="relative min-w-0 items-center gap-1.5">
                                <span aria-hidden>{card.emoji}</span>
                                <span className="truncate font-hand text-[17px] leading-none">{card.short}</span>
                                <StrikeLine out={out} />
                              </Knock>
                            </div>
                            {srcText && <div className="font-hand text-[12px] leading-none text-pen/80">{srcText}</div>}
                          </th>
                          {cols.map((col) => {
                            const m = mark(card.id, col.id);
                            return (
                              <td key={col.id} className={`border-b border-ink/20 p-0 text-center ${col.id === ANSWER_COL ? STICKY_ANSWER_CELL : ''}`}>
                                <button
                                  className={`press relative h-11 w-full min-w-11 scroll-mt-14 scroll-ml-28 text-lg ${col.id === ANSWER_COL ? '' : 'scroll-mr-11'} ${MARK_STYLE[m]} hover:bg-sticky/12 ${col.id === ANSWER_COL ? (lone && m !== 'check' ? LONE_ANSWER : 'bg-sticky/15') : ''}`}
                                  data-cell={cellKey(card.id, col.id)}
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
const STICKY_ANSWER_HEAD = 'sticky right-0 z-20 border-l-2 border-l-accent/40 bg-panel';
// Opaque (the column is sticky, so rows scroll under it) green-tinted panel with an edge bar.
const LONE_ROW = 'bg-[color-mix(in_srgb,var(--color-ok)_12%,var(--color-panel))] shadow-[inset_3px_0_0_var(--color-ok)]';
// The lone card's Answer? cell hints "this one?" with a soft green ring until it's ticked.
const LONE_ANSWER = 'bg-ok/10 shadow-[inset_0_0_0_1px_var(--color-ok)]';
const STICKY_ANSWER_CELL = 'sticky right-0 z-[5] border-l-2 border-l-accent/40 bg-panel';

/** The notebook button for one cell, if it's showing. */
function cellButton(table: HTMLTableElement, key: string): HTMLElement | null {
  return Array.from(table.querySelectorAll<HTMLElement>('[data-cell]')).find((b) => b.dataset.cell === key) ?? null;
}

/** cellKey's two halves (card ids never contain "|"). */
function splitKey(key: string): [string, string] {
  const at = key.indexOf('|');
  return [key.slice(0, at), key.slice(at + 1)];
}
