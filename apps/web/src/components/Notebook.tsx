'use client';

import { activeCategories, gameCase, type PlayerView, type Selection } from '@wasnt-me/engine';
import { Target } from '@/components/icons/Phosphor';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { nameOf } from '@/lib/events';
import { buzz } from '@/lib/haptics';
import { useFewerAnimations } from '@/lib/motionPref';
import {
  ANSWER_COL,
  cellKey,
  displayMark,
  MARK_LABEL,
  loadAutoSeen,
  nextMark,
  rememberNotebookGame,
  saveAutoSeen,
  allNarrowed,
  applyMark,
  inkedBy,
  caseProgress,
  crackKey,
  rowsJustCracked,
  rowSource,
  stillInPlay,
  theoryOnTable,
  type Mark,
  type Marks,
  type NotebookData,
} from '@/lib/notebook';
import { FRESH_MS, FreshRow } from './notebook/FreshRow';
import { CrackedBanner } from './notebook/CrackedBanner';
import { CRACK_MS, CrackCircle, StampedLabel } from './notebook/CrackCircle';
import { Knock } from './notebook/Knock';
import { CardIcon } from '@/lib/cardIcons';
import { LeftPill } from './notebook/LeftPill';
import { MarkGlyph } from './notebook/MarkGlyph';
import { MarkMenu } from './notebook/MarkMenu';
import { MarkStamp } from './notebook/MarkStamp';
import { OnceGlow } from './notebook/OnceGlow';
import { PlusOne } from './notebook/PlusOne';
import { ProgressBar } from './notebook/ProgressBar';
import { RollingNumber } from './notebook/RollingNumber';
import { StarBurst } from './notebook/StarBurst';
import { AvatarGlyph, avatarTint } from './avatar/AvatarGlyph';
import { currentLink, linkCard, onLinkChange, unlinkCard } from './board/linked';
import { twinTags } from './PlayersStrip';

export function Notebook({
  game,
  auto,
  data,
  onChange,
  picks,
  follow = NONE,
  followHeld = false,
  onFollowed,
  why,
  guide,
}: {
  game: PlayerView;
  auto: Marks;
  /** Guided mode: why each worked-out row reads as it does. */
  why?: Record<string, string>;
  /** Guided mode: the guide's switch (off = the player marks deductions themselves). */
  guide?: { on: boolean; set: (on: boolean) => void };
  data: NotebookData;
  onChange: (d: NotebookData) => void;
  /** Cards picked on the board for a theory not yet made: their rows light up as you choose. */
  picks?: Partial<Selection>;
  /** Cards with something new in their row (just shown to me, just crossed out on the board): light them up. */
  follow?: readonly string[];
  /** The notebook is out of sight (a phone's other tab, a dialog over it): keep them for when it's back. */
  followHeld?: boolean;
  /** They've been lit up. */
  onFollowed?: () => void;
}) {
  const c = gameCase(game);
  const cats = activeCategories(c, game.settings);
  const meId = game.me?.id ?? null;
  // Look-alike players (the same drawing) get the players strip's short tag on their column too.
  const tags = twinTags(game.players);
  const cols = [
    ...game.players.map((p) => ({ id: p.id, label: p.name, emoji: p.avatar.emoji, glyph: p.avatar.glyph, color: p.avatar.color, tag: tags[p.id], me: p.id === meId })),
    { id: ANSWER_COL, label: 'Answer?', emoji: '', glyph: undefined, color: '', tag: undefined, me: false },
  ];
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
  // Cards ruled out, against the most that can be (everything but the one answer per category).
  const { crossed: progressDone, total: outMax } = caseProgress(cats, data.marks, auto);
  const solved = allNarrowed([...leftByCat.values()].map((l) => l.length));
  // Progress counts each category only up to its own cap, so an extra ✗ in one (a category
  // ruled out entirely, which is a contradiction) can't make up for a card missing in another.
  // The theory being asked about (or just answered): its rows get flagged, so you can see at a
  // glance what you already know about each of its cards.
  const onTable = theoryOnTable(game);
  // The cards being picked on the board right now, so you can check what you know about each
  // before you file the theory.
  // (Not once the game is over: nothing is being built any more.)
  const over = game.phase === 'GAME_OVER';
  const picked = new Set(over ? [] : Object.values(picks ?? {}).filter((id): id is string => !!id));
  // At the reveal the notebook shows the answer against your notes: its rows marked "the answer"
  // (the last card you had left in a category is no longer singled out).
  const answer = new Set(over && game.answer ? Object.values(game.answer) : []);
  const rookie = game.settings.notebookMode !== 'detective';
  const guided = !!guide?.on;
  const cardName = (id: string) => cats.flatMap((cat) => cat.cards).find((k) => k.id === id)?.short ?? id;

  // A fact that arrives now (a card shown to you, a hand laid open) beats the guess you'd
  // pencilled into that cell before: drop the guess so the cell shows what you were shown,
  // or a "?" in the Answer? column would keep a card in play that you've just seen.
  // What was seen before survives a reload (stored per game), so a card shown while the tab was
  // closed still counts as new when the page comes back.
  // Switching Guided notes on or off changes the automatic marks too, but nothing new was learnt:
  // that only moves the baseline, or switching the guide on wiped the player's own marks for good.
  const prevAuto = useRef<{ gameId: string; auto: Marks; guided: boolean } | null>(null);
  useEffect(() => {
    const prev = prevAuto.current;
    const fresh = !prev || prev.gameId !== game.gameId;
    if (fresh) rememberNotebookGame(game.gameId);
    const before = fresh ? (loadAutoSeen(game.gameId) ?? auto) : prev.auto;
    prevAuto.current = { gameId: game.gameId, auto, guided };
    if (fresh || JSON.stringify(before) !== JSON.stringify(auto)) saveAutoSeen(game.gameId, auto);
    if (!fresh && prev.guided !== guided) return;
    const stale = Object.keys(auto).filter((k) => auto[k] !== before[k] && k in data.marks && data.marks[k] !== auto[k]);
    if (!stale.length) return;
    const marks = { ...data.marks };
    for (const k of stale) delete marks[k];
    onChange({ ...data, marks });
    // Only a change in the automatic marks matters here, not every edit of your own.
  }, [auto, guided]);

  // A category just narrowed down to one card: circle it and stamp its heading, once per game per
  // row. Only for a player still in the case, never after it's over, and not when the same change
  // cracks the whole case (the "Looks cracked" banner has that moment).
  const meLockedOut = !!game.players.find((p) => p.id === meId)?.lockedOut;
  const bannerOn = solved && !!meId && !over && !meLockedOut;
  const counts: Record<string, number> = Object.fromEntries([...leftByCat].map(([id, l]) => [id, l.length]));
  const countsSig = JSON.stringify(counts);
  const lastCounts = useRef<{ gameId: string; counts: Record<string, number> } | null>(null);
  // Each row cracking now, with its own run number so a second row cracking mid-moment doesn't
  // cut the first one short. Rows that crack while the notebook is out of sight (a phone's other
  // tab) wait and play when it's opened, if they're still down to one card.
  const hidden = followHeld;
  const [cracking, setCracking] = useState<ReadonlyMap<string, number>>(new Map());
  const crackRun = useRef(0);
  const crackTimers = useRef<number[]>([]);
  const pendingCracks = useRef<{ gameId: string; cats: Set<string> }>({ gameId: game.gameId, cats: new Set() });
  useEffect(() => {
    const prev = lastCounts.current;
    lastCounts.current = { gameId: game.gameId, counts };
    if (pendingCracks.current.gameId !== game.gameId) pendingCracks.current = { gameId: game.gameId, cats: new Set() };
    if (!meId || over || !prev || prev.gameId !== game.gameId) return;
    const cracked = rowsJustCracked(prev.counts, counts, CRACKED, game.gameId, bannerOn);
    cracked.forEach((cat) => pendingCracks.current.cats.add(cat));
  }, [countsSig, game.gameId]);
  useEffect(() => {
    const pending = pendingCracks.current;
    if (hidden || over || !pending.cats.size || pending.gameId !== game.gameId) return;
    const play = [...pending.cats].filter((cat) => counts[cat] === 1 && !CRACKED.has(crackKey(game.gameId, cat)));
    pending.cats.clear();
    if (!play.length) return;
    play.forEach((cat) => CRACKED.add(crackKey(game.gameId, cat)));
    const n = ++crackRun.current;
    setCracking((c) => new Map([...c, ...play.map((cat) => [cat, n] as const)]));
    crackTimers.current.push(
      window.setTimeout(() => setCracking((c) => new Map([...c].filter(([, m]) => m !== n))), CRACK_MS),
    );
  }, [hidden, countsSig, game.gameId, over]);
  useEffect(() => () => crackTimers.current.forEach((t) => window.clearTimeout(t)), []);

  // Marks present when the notebook opens just sit there; only later ones stamp in.
  const headingId = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // The cells the player's own last tap inked (and the mark each got), the only ones that stamp
  // in: not marks the game fills in, nor rows coming back when ruled-out rows are shown again.
  const [inked, setInked] = useState<Readonly<Record<string, Mark>>>({});

  // The last ✓ the player put in the Answer? column, for its star burst (n re-keys repeats).
  const [burst, setBurst] = useState<{ key: string; n: number } | null>(null);

  // Focus follows the grid: a cell whose row disappears (ruled out while ruled-out rows are
  // hidden, by your tap or by a card shown to you) hands focus to the same column in the
  // nearest row still showing, rather than dropping it to the page.
  const table = useRef<HTMLTableElement>(null);
  const focused = useRef<string | null>(null);
  const order = cats.flatMap((cat) => cat.cards.map((k) => k.id));
  const showing = new Set(order.filter((id) => !(data.hideRuledOut && isOut(id))));
  // Rows on screen last time: a row that's just come back (Show ruled-out) shows its marks as they
  // were, rather than stamping every one of them in again.
  const shownBefore = useRef<Set<string> | null>(null);
  useEffect(() => {
    shownBefore.current = showing;
  });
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
  // One Tab stop for the whole grid (a roving tabindex): the cell last focused while it's still
  // showing, else the first cell. Arrows, Home and End move within it; Tab leaves it.
  const [roving, setRoving] = useState<string | null>(null);
  const firstCard = order.find((id) => showing.has(id));
  const rovingOk = !!roving && showing.has(splitKey(roving)[0]) && cols.some((col) => col.id === splitKey(roving)[1]);
  const tabStop = rovingOk ? roving : firstCard && cols[0] ? cellKey(firstCard, cols[0].id) : null;
  const onFocus = (e: React.FocusEvent) => {
    if (e.target instanceof HTMLElement && e.target.dataset.cell) {
      focused.current = e.target.dataset.cell;
      setRoving(e.target.dataset.cell);
      // Reached with the keyboard: its card lights up on the board too.
      if (e.target.matches(':focus-visible')) linkCard(splitKey(e.target.dataset.cell)[0], 'notebook');
    }
  };
  const onBlur = (e: React.FocusEvent) => {
    const el = e.target;
    if (el instanceof HTMLElement && el.dataset.cell) unlinkCard(splitKey(el.dataset.cell)[0]);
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
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = table.current;
    const btn = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-cell]') : null;
    if (!t || !btn) return;
    // A letter puts that mark down straight away: x, c (check), ? or m (maybe), Delete clears.
    const direct = MARK_KEYS[e.key.toLowerCase()];
    if (direct !== undefined) {
      e.preventDefault();
      const [card, col] = splitKey(btn.dataset.cell!);
      setMark(card, col, direct);
      return;
    }
    if (e.shiftKey) return;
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

  const cycle = (card: string, col: string) => setMark(card, col, nextMark(mark(card, col)));
  const setMark = (card: string, col: string, next: Mark) => {
    const key = cellKey(card, col);
    if (next === mark(card, col)) return;
    if (col === ANSWER_COL && next === 'check') setBurst((b) => ({ key, n: (b?.n ?? 0) + 1 }));
    // Ticking who holds a card crosses it out of Answer? too (see applyMark).
    const after = applyMark(data, auto, card, col, next, game.players.map((p) => p.id));
    setInked(inkedBy(data.marks, after.marks, auto, card, col));
    onChange(after);
  };

  // Hold a cell (or right-click it) for every mark at once: no tapping round the cycle on a phone.
  const [menu, setMenu] = useState<{ key: string; anchor: HTMLElement } | null>(null);
  const press = useRef<{ timer: number; x: number; y: number; held: boolean } | null>(null);
  const endPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
  };
  const cellPress = (key: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      endPress();
      press.current = null;
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      const el = e.currentTarget;
      press.current = {
        x: e.clientX,
        y: e.clientY,
        held: false,
        timer: window.setTimeout(() => {
          if (press.current) press.current.held = true;
          buzz(12);
          setMenu({ key, anchor: el });
        }, HOLD_MS),
      };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (p && !p.held && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) endPress();
    },
    onPointerUp: endPress,
    onPointerCancel: endPress,
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setMenu({ key, anchor: e.currentTarget });
    },
  });
  // The tap that ends a hold opened the menu; it doesn't also cycle the cell.
  const tapCell = (card: string, col: string) => {
    if (press.current?.held) {
      press.current = null;
      return;
    }
    press.current = null;
    cycle(card, col);
  };
  // The board and the notes as one instrument: the card pointed at on either side lights up its
  // row here (set straight on the row, so pointing at cards doesn't redraw the whole notebook).
  // Pointed at on the board, a row out of sight scrolls into view once the pointer rests there.
  const scroller = useRef<HTMLDivElement>(null);
  const fewer = useFewerAnimations();
  const fewerRef = useRef(fewer);
  fewerRef.current = fewer;
  // When the box last moved or was touched by the player (not by revealRow).
  const usedAt = useRef(-Infinity);
  const ownScrollUntil = useRef(0);
  /** Brings a row into the notebook's own scroll box. Never scrolls the page, never moves focus. */
  const revealRow = (row: HTMLElement) => {
    const box = scroller.current;
    // Not on screen (a phone's other tab): nothing to scroll.
    if (!box?.clientHeight || !row.isConnected) return;
    const b = box.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    // The column heads stick over the top of the box.
    const top = b.top + (table.current?.tHead?.offsetHeight ?? 0);
    if (r.top >= top && r.bottom <= b.bottom) return;
    // With a row's room either side, so it doesn't land flush against an edge.
    const by = r.top < top ? r.top - top - r.height : r.bottom - b.bottom + r.height;
    ownScrollUntil.current = performance.now() + OWN_SCROLL_MS;
    box.scrollBy({ top: by, behavior: fewerRef.current ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const used = () => {
      usedAt.current = performance.now();
    };
    // Dragging the scrollbar, or a flick still gliding: only the scrolling itself tells.
    // Not a nudge from the browser keeping its place as the page itself changes height: a card shown
    // to me adds a "shown by" line to its row, and that alone counted as the player reading here.
    const size = () => `${box.scrollHeight}:${box.clientHeight}`;
    let was = size();
    const scrolled = () => {
      const now = size();
      const resized = now !== was;
      was = now;
      if (!resized && performance.now() > ownScrollUntil.current) used();
    };
    const opts = { passive: true } as const;
    const acts = ['pointerdown', 'wheel', 'touchmove', 'keydown'] as const;
    acts.forEach((t) => box.addEventListener(t, used, opts));
    box.addEventListener('scroll', scrolled, opts);
    return () => {
      acts.forEach((t) => box.removeEventListener(t, used));
      box.removeEventListener('scroll', scrolled);
    };
  }, []);

  // Something new in a row: light it up, and bring it into view unless the player is busy in here.
  const [fresh, setFresh] = useState<{ cards: ReadonlySet<string>; n: number }>({ cards: new Set(), n: 0 });
  const followedRef = useRef(onFollowed);
  followedRef.current = onFollowed;
  const menuOpen = useRef(false);
  useEffect(() => {
    if (followHeld || !follow.length) return;
    // A beat later: the dialog that was over it is on its way out, the tab just opened is laid out.
    const t = window.setTimeout(() => {
      setFresh((f) => ({ cards: new Set(follow), n: f.n + 1 }));
      const last = follow[follow.length - 1]!;
      const row = table.current?.querySelector<HTMLElement>(`tr[data-testid="nb-row-${CSS.escape(last)}"]`);
      const busy =
        menuOpen.current || performance.now() - usedAt.current < IN_USE_MS || !!scroller.current?.querySelector('[data-cell]:focus-visible');
      if (row && !busy) revealRow(row);
      followedRef.current?.();
    }, 200);
    return () => window.clearTimeout(t);
  }, [follow, followHeld]);
  useEffect(() => {
    if (!fresh.cards.size) return;
    const t = window.setTimeout(() => setFresh((f) => ({ cards: new Set(), n: f.n })), FRESH_MS);
    return () => window.clearTimeout(t);
  }, [fresh]);

  useEffect(() => {
    let lit: HTMLElement | null = null;
    let timer = 0;
    const show = () => {
      window.clearTimeout(timer);
      lit?.removeAttribute('data-linked');
      lit = null;
      const link = currentLink();
      const t = table.current;
      if (!link || !t) return;
      const row = t.querySelector<HTMLElement>(`tr[data-testid="nb-row-${CSS.escape(link.card)}"]`);
      if (!row) return;
      row.setAttribute('data-linked', '');
      lit = row;
      if (link.from === 'board') timer = window.setTimeout(() => revealRow(row), 250);
    };
    show();
    const off = onLinkChange(show);
    return () => {
      off();
      window.clearTimeout(timer);
      lit?.removeAttribute('data-linked');
    };
  }, []);
  // A row pointed at here lights up its card on the board.
  const rowPoint = (card: string) => ({
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') linkCard(card, 'notebook');
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') unlinkCard(card);
    },
  });

  menuOpen.current = !!menu;
  // Its cell went away under it (the row hid once ruled out): the menu is shut, so say so, or the
  // notebook goes on thinking it's in use and stops bringing new rows into view.
  useEffect(() => {
    if (menu && !menu.anchor.isConnected) setMenu(null);
  });
  const menuCell = menu ? splitKey(menu.key) : null;
  const menuCard = menuCell ? cats.flatMap((cat) => cat.cards).find((k) => k.id === menuCell[0]) : null;
  const menuCol = menuCell ? cols.find((col) => col.id === menuCell[1]) : null;

  return (
    <div className="paper torn notepad relative flex min-h-0 flex-1 -rotate-[0.4deg] flex-col pt-2 short:pt-0" data-testid="notebook">
      {/* "Accuse?" means nothing once the case is closed, to a spectator, or to a player with no
          accusations left: notes finished off then stay quiet. */}
      <CrackedBanner solved={solved && !!meId && game.phase !== 'GAME_OVER' && !game.players.find((p) => p.id === meId)?.lockedOut} gameId={game.gameId} />
      {/* Title and button share the top line; the how-to runs the full width under both, so on a
          phone it takes three lines instead of five squeezed beside the button, and the grid
          starts that much higher. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 border-b-2 border-ink/40 px-3 py-2 short:py-0.5">
        <div className="contents">
          <h2 id={headingId} className="font-display text-lg leading-none tracking-wide text-ink uppercase short:text-sm">
            Detective notebook
          </h2>
          <p className="col-span-2 mt-0.5 font-hand text-[15px] leading-snug text-pen short:hidden">
            {guided
              ? 'Guided: everything you can work out marks itself, with the reason under the card. Watch how each theory changes it.'
              : rookie
                ? 'Your hand and cards shown to you mark themselves; the rest is your call.'
                : 'Only your hand marks itself.'}{' '}
            {/* The column new players miss: it's where a card gets ruled out of the answer. */}
            <span className="whitespace-nowrap">
              <span className="sr-only">A cross</span>
              <MarkGlyph mark="x" className={`inline size-4 align-[-2px] ${MARK_TONE.x}`} /> under <b className="font-ui text-[13px] text-accent-text">Answer?</b>
            </span>{' '}
            rules a card out.{' '}
            {/* The drawn marks mean nothing read aloud; say what a tap does instead. */}
            <span className="sr-only">Each tap on a box steps it through: doesn’t have it, has it, suspect, blank. Hold a box for every mark at once, or press X, C, M or Delete on it.</span>
            <span aria-hidden className="inline-flex items-center gap-0.5 whitespace-nowrap align-middle">
              Tap: <MarkGlyph mark="x" className={`size-4 ${MARK_TONE.x}`} /> → <MarkGlyph mark="check" className={`size-4 ${MARK_TONE.check}`} /> →{' '}
              <MarkGlyph mark="maybe" className={`size-4 ${MARK_TONE.maybe}`} /> → · or hold
            </span>
          </p>
        </div>
        <button
          className="btn-ghost col-start-2 row-start-1 min-h-11 shrink-0 px-3 text-[13px]"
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
      {guide && (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-b border-dashed border-ink/30 px-3 py-1 font-ui text-[13px] text-ink">
          <span>
            <b>Guided notes</b>{' '}
            <span className="text-muted">{guide.on ? '· the notebook works things out for you' : '· off: work it out yourself'}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="size-5 shrink-0 cursor-pointer accent-accent"
            checked={guide.on}
            onChange={(e) => guide.set(e.target.checked)}
            data-testid="guide-switch"
          />
        </label>
      )}

      {/* On phones the box gets its own height so it scrolls itself and the sticky
          column headers stay in view (on desktop the grid row bounds it). A phone on its side
          has so little height that the page's own chrome takes most of it: there the box fills
          what's left under the sticky tabs and above the action bar once the page is scrolled
          to it, or it showed barely two rows. Upright, it's sized to the room between the sticky
          tabs and the action bar (--bar-h, set by the game screen) less Alibi's spot above the bar:
          any taller and scrolling the page to the end slid its column headers up under the tabs. */}
      <div ref={scroller} className="max-h-[max(14rem,calc(100dvh-var(--bar-h,9rem)-88px-4.25rem))] min-h-0 flex-1 overflow-auto short:max-h-[calc(100dvh-11.5rem)] lg:max-h-none">
        <table
          ref={table}
          aria-labelledby={headingId}
          // What the player columns and Answer? take on a phone (44px cells plus their rules), so
          // the card column can give up just enough width for the whole table to fit the screen
          // when it can (4 players on a 360px phone), instead of scrolling a few pixels sideways.
          style={{ '--nb-cells': `${(cols.length - 1) * 46 + 50}px` } as React.CSSProperties}
          className="w-full border-separate border-spacing-0 font-ui text-[15px]"
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
        >
          <thead className="sticky top-0 z-10 bg-panel">
            <tr>
              <th scope="col" className={`sticky left-0 z-20 min-w-24 min-[400px]:min-w-28 border-b-2 border-ink/50 bg-panel px-2.5 py-2 text-left align-bottom font-mono short:py-1 text-[11px] font-normal tracking-[0.18em] text-muted uppercase ${MARGIN}`}>
                Card
              </th>
              {cols.map((col) => {
                const answer = col.id === ANSWER_COL;
                return (
                  <th
                    key={col.id}
                    scope="col"
                    title={answer ? 'Answer?: ✗ rules a card out of the answer. The card left in each category is your accusation.' : col.label}
                    className={`min-w-11 border-b-2 border-l border-b-ink/50 border-l-ink/15 bg-panel px-0.5 pt-1.5 sm:min-w-12 sm:px-1 pb-1 text-center align-bottom short:py-1 ${answer ? STICKY_ANSWER_HEAD : ''}`}
                  >
                    <div className="flex flex-col items-center gap-1">
                      {/* On a phone on its side, names only: the header row is height the rows need. */}
                      <span
                        aria-hidden
                        className={`relative grid size-7 place-items-center rounded-full text-[15px] leading-none short:hidden ${answer ? 'text-accent-text' : col.me ? 'bg-ink/10 ring-2 ring-accent-text' : 'bg-ink/10 ring-1 ring-ink/30'}`}
                      >
                        {answer ? <Target weight="bold" className="size-5" /> : <AvatarGlyph emoji={col.emoji} glyph={col.glyph} className="size-4" />}
                        {col.tag && (
                          <span
                            className="absolute -right-2 -bottom-1 rounded-sm border-l-[3px] bg-paper px-0.5 font-mono text-[9px] leading-[11px] font-bold text-paper-ink shadow-[0_1px_1px_rgb(28_26_23/0.35)]"
                            style={{ borderColor: avatarTint(col.color) }}
                          >
                            {col.tag}
                          </span>
                        )}
                      </span>
                      <span
                        className={`block truncate ${answer ? 'text-[11px] tracking-tight sm:text-[12px] sm:tracking-normal' : 'max-w-10 text-[12px] sm:max-w-16'} leading-tight font-bold ${col.me ? 'rounded-sm bg-accent-text px-1.5 text-[#1b1612]' : 'text-ink'}`}
                      >
                        {col.me ? 'you' : col.label}
                      </span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {cats.map((cat) => {
              const hidden = cat.cards.filter((k) => data.hideRuledOut && isOut(k.id));
              const left = leftByCat.get(cat.id) ?? [];
              return (
                <Fragment key={cat.id}>
                  <tr>
                    <th colSpan={cols.length + 1} scope="colgroup" className="relative border-b-2 border-ink/40 bg-panel-2 px-2.5 pt-2 pb-1 text-left font-normal short:py-0.5">
                      <OnceGlow on={left.length === 1} />
                      {/* A full-width cell can't stick, so the label inside it does. */}
                      <span className="sticky left-2.5 inline-flex items-center font-mono text-[13px] tracking-[0.2em] text-ink uppercase">
                        <StampedLabel key={cracking.has(cat.id) ? `crack-${cracking.get(cat.id)}` : 'rest'} on={cracking.has(cat.id)}>
                          {cat.label}
                        </StampedLabel>
                        <LeftPill left={left.length} lone={left.length === 1 ? cat.cards.find((k) => k.id === left[0])?.short : undefined} />
                        {hidden.length > 0 && (
                          <span className="ml-2 font-ui text-[12px] tracking-normal text-muted normal-case">
                            · <RollingNumber value={hidden.length} /> ruled out (hidden)
                          </span>
                        )}
                      </span>
                    </th>
                  </tr>
                  {cat.cards
                    .filter((k) => !(data.hideRuledOut && isOut(k.id)))
                    .map((card, i) => {
                      const src = rowSource(game, card.id);
                      const out = isOut(card.id);
                      // The last card standing in its category gets a quiet green tint.
                      const lone = !over && left.length === 1 && left[0] === card.id;
                      const isAnswer = answer.has(card.id);
                      // Every other line of the page faintly shaded, so the eye can follow a row across.
                      const inTheory = onTable.has(card.id);
                      // Once it's filed, "in the theory" says it: no need to say it twice.
                      const isPick = picked.has(card.id) && !inTheory;
                      // Ruled out: hatched over the plain page (or the theory's wash), so it reads without colour.
                      // (Not over the stripe or the pick's wash: muted text on those would fall under 4.5:1.)
                      const rowBg =
                        lone || isAnswer ? LONE_ROW : out ? `${inTheory ? THEORY_ROW : 'bg-panel'} ${OUT_HATCH}` : isPick ? PICK_ROW : inTheory ? THEORY_ROW : i % 2 ? STRIPE : 'bg-panel';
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
                        <tr key={card.id} data-testid={`nb-row-${card.id}`} {...rowPoint(card.id)}>
                          <th
                            scope="row"
                            className={`sticky left-0 z-[5] max-w-[clamp(6.5rem,calc(100vw-1.75rem-var(--nb-cells)),8.5rem)] border-b sm:max-w-44 border-ink/25 px-2 py-1 min-[400px]:px-2.5 text-left font-normal transition-[background-color,box-shadow] duration-300 ${MARGIN} ${rowBg} ${LINK_BG}`}
                          >
                            {/* Its card pointed at on the board (or this row pointed at): a pen line round the row. */}
                            <span aria-hidden className={`pointer-events-none absolute inset-0 z-[1] hidden ${LINK_EDGE} shadow-[inset_2px_0_0_var(--color-pen)] [tr[data-linked]_&]:block`} />
                            {fresh.cards.has(card.id) && <FreshRow key={`fresh-${fresh.n}`} edge />}
                            {/* The th is sticky (so positioned): the flash sits inside it. */}
                            <OnceGlow on={lone} />
                            {lone && cracking.has(cat.id) && <CrackCircle key={`crack-${cracking.get(cat.id)}`} />}
                            {/* Points-style feedback each time this card gets crossed off. */}
                            <PlusOne on={out} />
                            <div className={`flex items-center transition-colors duration-300 ${out ? 'text-muted' : lone || isAnswer ? 'text-ok' : 'text-ink'}`}>
                              {/* The icon only repeats the name: on a narrow phone it gives its room to the name. */}
                              <CardIcon cardId={card.id} size={18} className="mr-1.5 hidden shrink-0 opacity-80 min-[400px]:block" />
                              <Knock on={out} className="relative min-w-0 items-center">
                                {/* Two lines rather than "10x Eng…" when the column is narrow (4+ players on a
                                    360px phone). The strike is drawn per line, so a wrapped name is struck
                                    through both lines, and only as long as the words. */}
                                <span className={`line-clamp-2 text-[15px] leading-tight break-words ${out ? 'font-normal' : 'font-bold'}`}>
                                  <span
                                    className={`bg-[linear-gradient(var(--color-accent-text),var(--color-accent-text))] bg-[position:0_55%] bg-no-repeat transition-[background-size] [box-decoration-break:clone] [-webkit-box-decoration-break:clone] ${
                                      out ? 'bg-[length:100%_3px] duration-300 ease-out' : 'bg-[length:0%_3px] duration-150'
                                    }`}
                                  >
                                    {card.short}
                                  </span>
                                </span>
                              </Knock>
                            </div>
                            {(lone || isAnswer || isPick || inTheory) && <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${lone || isAnswer ? 'bg-ok' : isPick ? 'bg-pen' : 'bg-accent-text'}`} />}
                            {guided && why?.[card.id] && !srcText && (
                              <div className="mt-0.5 font-ui text-[12px] leading-snug text-pen" data-testid={`nb-why-${card.id}`}>
                                {why[card.id]}
                              </div>
                            )}
                            {(srcText || inTheory || isPick || isAnswer) && (
                              <div className="mt-0.5 text-[12px] leading-none text-pen">
                                {[
                                  srcText,
                                  isPick && (
                                    <span key="pick" className="font-bold text-ink">
                                      your pick
                                    </span>
                                  ),
                                  inTheory && (
                                    // On the last card's lighter wash the red falls under 4.5:1: plain ink there.
                                    <span key="theory" className={`font-bold ${lone || isAnswer ? 'text-ink' : 'text-accent-text'}`}>
                                      in the theory
                                    </span>
                                  ),
                                  isAnswer && (
                                    <span key="answer" className="font-bold text-ok">
                                      the answer
                                    </span>
                                  ),
                                ]
                                  .filter(Boolean)
                                  .map((part, n) => (
                                    <Fragment key={n}>
                                      {n > 0 && ' · '}
                                      {part}
                                    </Fragment>
                                  ))}
                              </div>
                            )}
                          </th>
                          {cols.map((col) => {
                            const key = cellKey(card.id, col.id);
                            const m = mark(card.id, col.id);
                            const answer = col.id === ANSWER_COL;
                            // Filled in by the game (a card you were shown), not by your hand.
                            const isAuto = m !== '' && auto[key] === m;
                            // A worked-out "doesn't hold it" in a player's column: a quiet pencil cross.
                            const quiet = isAuto && m === 'x' && !answer;
                            return (
                              <td key={col.id} className={`border-b border-l border-b-ink/25 border-l-ink/15 p-0 text-center ${answer ? STICKY_ANSWER_CELL : 'relative'} ${rowBg} ${LINK_BG}`}>
                                <span aria-hidden className={`pointer-events-none absolute inset-0 z-[1] hidden ${LINK_EDGE} ${answer ? 'shadow-[inset_-2px_0_0_var(--color-pen)]' : ''} [tr[data-linked]_&]:block`} />
                                {fresh.cards.has(card.id) && <FreshRow key={`fresh-${fresh.n}`} />}
                                <button
                                  // Its focus ring drawn inside the cell: outside, the sticky card column and the cells beside
                                  // it covered its edges.
                                  className={`press relative grid h-12 w-full -outline-offset-4! select-none [-webkit-touch-callout:none] min-w-11 place-items-center sm:min-w-12 scroll-mt-16 scroll-ml-28 short:h-11 ${answer ? '' : 'scroll-mr-12'} ${quiet ? 'text-muted' : MARK_TONE[m]} hover:bg-ink/10 ${answer ? (lone && m !== 'check' ? LONE_ANSWER : 'bg-sticky/10') : ''}`}
                                  data-cell={key}
                                  tabIndex={key === tabStop ? 0 : -1}
                                  onClick={() => tapCell(card.id, col.id)}
                                  {...cellPress(key)}
                                  aria-label={`${card.name}, ${answer ? 'answer' : col.me ? 'you' : col.label}: ${MARK_LABEL[m]}`}
                                >
                                  {/* Keyed by the mark, so a new mark stamps in. */}
                                  <MarkStamp key={m} mark={m} stamp={ready && inked[key] === m && !!shownBefore.current?.has(card.id)}>
                                    <MarkGlyph mark={m} auto={isAuto} quiet={quiet} className="size-8 short:size-7" />
                                  </MarkStamp>
                                  {m === 'check' && burst?.key === key && <StarBurst key={burst.n} onDone={() => setBurst(null)} />}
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
      {menu && menuCell && menuCard && menuCol && menu.anchor.isConnected && (
        <MarkMenu
          anchor={menu.anchor}
          label={`${menuCard.name}, ${menuCol.id === ANSWER_COL ? 'answer' : menuCol.me ? 'you' : menuCol.label}`}
          current={mark(menuCell[0], menuCell[1])}
          onPick={(m) => setMark(menuCell[0], menuCell[1], m)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}

const NONE: readonly string[] = [];
/** Rows that have had their "cracked" moment (crackKey), for as long as the tab is open. */
const CRACKED = new Set<string>();
/** Touched or scrolled this recently (ms), the notebook is in use: it isn't scrolled for the player. */
const IN_USE_MS = 2500;
/** How long a smooth scroll of our own can take (ms): its scroll events aren't the player's. */
const OWN_SCROLL_MS = 800;

/** How long a press on a cell must last to open the mark menu (ms). */
const HOLD_MS = 450;
/** Keys that put a mark straight into the focused cell. */
const MARK_KEYS: Record<string, Mark> = { x: 'x', c: 'check', '?': 'maybe', m: 'maybe', delete: '', backspace: '' };

// Each mark differs by shape (MarkGlyph) and by ink: green tick, red cross, amber question,
// a faint pencil dot for blank.
const MARK_TONE: Record<Mark, string> = {
  '': 'text-ink/35',
  x: 'text-accent-text',
  check: 'text-ok',
  maybe: 'text-warn',
};
// The red margin rule down the right of the card column.
const MARGIN = 'shadow-[inset_-2px_0_0_color-mix(in_srgb,var(--color-accent-text)_70%,transparent)]';
// Alternate rows: opaque (the card and Answer? columns are sticky, rows scroll under them).
const STRIPE = 'bg-[color-mix(in_srgb,var(--color-ink)_8%,var(--color-panel))]';
// The Answer? column stays pinned to the right edge so it's reachable when 5–6 players
// make the table wider than a phone (or the desktop notebook column).
const STICKY_ANSWER_HEAD = 'sticky right-0 z-20 border-l-2 border-l-accent-text/60';
// Opaque green-tinted panel with an edge bar, and clearly lighter than every other row (the green
// alone is lost on a colour-blind eye: it read as just another stripe). Green text on it keeps 4.7:1.
// The edge bar is drawn in the card cell alone (a span, below): as a shadow it landed on every
// cell of the row and knocked out the card column's red margin rule.
const LONE_ROW = 'bg-[color-mix(in_srgb,var(--color-ok)_16%,color-mix(in_srgb,var(--color-ink)_10%,var(--color-panel)))]';
// A ruled-out row: fine diagonal pencil hatching (globals.css), the pattern saying what colour can't.
const OUT_HATCH = 'nb-hatch';
// A card of the theory on the table: a warm red wash (opaque, rows scroll under sticky columns).
const THEORY_ROW = 'bg-[color-mix(in_srgb,var(--color-accent)_16%,var(--color-panel))]';
// A card picked on the board for the theory you're building: a cork-brown wash (opaque too).
const PICK_ROW = 'bg-[color-mix(in_srgb,var(--color-cork)_35%,var(--color-panel))]';
// The row of the card pointed at on the board (or here): a lighter wash, opaque like the rest.
const LINK_BG = '[tr[data-linked]_&]:bg-[color-mix(in_srgb,var(--color-ink)_12%,var(--color-panel))]';
// ...and a pen line along its top and bottom (the card cell adds the left edge, Answer? the right).
const LINK_EDGE = 'border-y-2 border-pen';
// The lone card's Answer? cell hints "this one?" with a soft green ring until it's ticked.
const LONE_ANSWER = 'bg-ok/10 shadow-[inset_0_0_0_2px_var(--color-ok)]';
const STICKY_ANSWER_CELL = 'sticky right-0 z-[5] border-l-2 border-l-accent-text/60';

/** The notebook button for one cell, if it's showing. */
function cellButton(table: HTMLTableElement, key: string): HTMLElement | null {
  return Array.from(table.querySelectorAll<HTMLElement>('[data-cell]')).find((b) => b.dataset.cell === key) ?? null;
}

/** cellKey's two halves (card ids never contain "|"). */
function splitKey(key: string): [string, string] {
  const at = key.indexOf('|');
  return [key.slice(0, at), key.slice(at + 1)];
}
