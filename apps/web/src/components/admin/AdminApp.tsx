'use client';

import { findCase } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { serverConfig } from '@/lib/config';
import { Alibi } from '../Mascot';
import { Ink, type InkName } from '../icons/Ink';
import { copyText, errorReport, feedbackReport, type ErrorReportRow, type FeedbackReportRow } from './report';

const KEY = 'wm:admin';

interface Summary {
  totals: Record<string, number | null>;
  perDay: Array<{ date: string; started: number; finished: number }>;
  byCase: Array<{ key: string; n: number }>;
  byPlayers: Array<{ key: number; n: number }>;
  byReason: Array<{ key: string; n: number }>;
  durations: { avgMs: number | null; avgTurns: number | null };
  openErrors: { n: number; hits: number };
  newFeedback: number;
  rating: { avg: number | null; n: number };
  /** Since midnight in the admin's own timezone (UTC on a server that ignores ?tz=). Missing from a server that predates it. */
  today?: {
    since: number;
    rooms: number;
    started: number;
    finished: number;
    abandoned: number;
    errors: { seen: number; fresh: number; open: number };
    feedback: number;
  };
  /** Visits, players and invites. Missing from a server that predates them. */
  growth?: Growth;
}

interface FunnelCounts {
  visits: number;
  rooms: number;
  started: number;
  finished: number;
}

interface Growth {
  funnel: { d7: FunnelCounts; d30: FunnelCounts };
  playersPerDay: Array<{ date: string; players: number; fresh: number }>;
  weeklyActive: { thisWeek: number; lastWeek: number };
  retention: { cohort: number; returned: number; rate: number | null };
  humansPerRoom: number | null;
  invites: { joined: number; rooms: number; perRoom: number | null };
  byVia: Array<{ key: string; n: number }>;
  sources: Array<{ key: string; n: number }>;
  totalPlayers: number;
}
type ErrorRow = ErrorReportRow;
type FeedbackRow = FeedbackReportRow;

type Tab = 'overview' | 'bugs' | 'feedback';

const OFFLINE = 'Can’t reach the server. Check your connection, then Refresh.';

function useAdminApi(password: string | null, onUnauthorized: () => void) {
  return useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      let res: Response;
      try {
        res = await fetch(`${serverConfig().httpOrigin}/api/admin/${path}`, {
          ...init,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${password ?? ''}`, ...init?.headers },
        });
      } catch {
        // fetch() only rejects when no answer came at all; its own message ("Failed to fetch",
        // Safari's "Load failed") means nothing to whoever is reading the dashboard.
        throw new Error(OFFLINE);
      }
      if (res.status === 401) {
        onUnauthorized();
        throw new Error('Wrong password.');
      }
      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      return data;
    },
    [password, onUnauthorized],
  );
}

export function AdminApp() {
  const [password, setPassword] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  // Why the dashboard sent us back to sign in (the saved password stopped working).
  const [notice, setNotice] = useState('');
  useEffect(() => {
    try {
      setPassword(sessionStorage.getItem(KEY));
    } catch {
      setPassword(null);
    }
    setReady(true);
  }, []);
  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // ignore
    }
    setPassword(null);
  }, []);
  const rejected = useCallback(() => {
    setNotice('That password no longer works. Sign in again.');
    logout();
  }, [logout]);

  if (!ready) return null;
  if (!password) {
    return (
      <Login
        notice={notice}
        onLogin={(p) => {
          setNotice('');
          try {
            sessionStorage.setItem(KEY, p);
          } catch {
            // memory only
          }
          setPassword(p);
        }}
      />
    );
  }
  return <Dashboard password={password} onLogout={logout} onRejected={rejected} />;
}

function Login({ notice, onLogin }: { notice: string; onLogin: (p: string) => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${serverConfig().httpOrigin}/api/admin/summary`, { headers: { Authorization: `Bearer ${value}` } });
      if (res.ok) onLogin(value);
      else setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'Could not sign in.');
    } catch {
      setError('Can’t reach the server.');
    }
    setBusy(false);
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-5 px-4">
      <Alibi size={96} title={null} />
      <h1 className="text-xl font-bold">Wasn’t Me · Admin</h1>
      <form onSubmit={submit} className="panel flex w-full flex-col gap-3 p-4">
        <label className="flex flex-col gap-1.5">
          <span className="panel-title">Admin password</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="min-h-11 rounded-lg border border-line bg-panel-2 px-3 text-base"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-bad">
            <Ink name="warning" className="mr-1" />
          {error}
          </p>
        )}
        <button className="btn-primary" disabled={!value || busy}>
          {busy ? 'Checking…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

function Dashboard({ password, onLogout, onRejected }: { password: string; onLogout: () => void; onRejected: () => void }) {
  const api = useAdminApi(password, onRejected);
  const [tab, setTab] = useState<Tab>('overview');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  // Bumped by Refresh and the auto-refresh so the open list reloads along with the badges.
  const [tick, setTick] = useState(0);

  const refresh = useCallback(async () => {
    try {
      setSummary(await api<Summary>(`summary?tz=${new Date().getTimezoneOffset()}`));
      setUpdatedAt(new Date());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load.');
    }
  }, [api]);

  useEffect(() => {
    void refresh();
    const t = window.setInterval(() => {
      setTick((n) => n + 1);
      void refresh();
    }, 60_000);
    return () => window.clearInterval(t);
  }, [refresh]);

  const tabs: Array<[Tab, InkName, string, number | null]> = [
    ['overview', 'chart', 'Overview', null],
    ['bugs', 'bug', 'Bugs', summary?.openErrors.n ?? null],
    ['feedback', 'megaphone', 'Feedback', summary?.newFeedback ?? null],
  ];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 font-ui" data-testid="admin">
      <header className="flex flex-wrap items-center gap-3">
        <Alibi size={40} title={null} />
        <h1 className="text-xl font-bold">Wasn’t Me · Admin</h1>
        <span className="font-mono text-xs text-muted">{updatedAt ? `updated ${updatedAt.toLocaleTimeString()}` : 'loading…'}</span>
        <div className="ml-auto flex gap-2">
          <button className="btn-ghost min-h-11 px-3 text-xs" onClick={() => {
              setTick((n) => n + 1);
              void refresh();
            }}
          >
            ↻ Refresh
          </button>
          <button className="btn-ghost min-h-11 px-3 text-xs" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>
      {error && (
        <p role="alert" className="rounded-lg border border-bad/60 bg-bad/10 p-3 text-sm text-bad">
          <Ink name="warning" className="mr-1" />
          {error}
        </p>
      )}
      {/* The row scrolls sideways on a phone, which cuts off anything drawn outside it: the tabs'
          focus ring sits just inside each tab instead. */}
      <nav className="flex gap-1 overflow-x-auto border-b border-line sm:gap-2" aria-label="Admin sections">
        {tabs.map(([t, icon, label, badge]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            aria-current={tab === t ? 'page' : undefined}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-2 text-sm font-semibold whitespace-nowrap -outline-offset-4! sm:px-3 ${
              tab === t ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Ink name={icon} />
            {label}
            {badge ? <span className="rounded-full bg-accent px-1.5 font-mono text-[10px] text-accent-ink">{badge}</span> : null}
          </button>
        ))}
      </nav>
      {tab === 'overview' && (summary ? <Overview s={summary} onOpen={setTab} /> : <p className="text-muted">Loading…</p>)}
      {tab === 'bugs' && <Bugs api={api} reloadKey={tick} onChange={refresh} />}
      {tab === 'feedback' && <Feedback api={api} reloadKey={tick} onChange={refresh} />}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

function pct(a: number | null | undefined, b: number | null | undefined): string {
  return b ? `${Math.round(((a ?? 0) / b) * 100)}%` : '–';
}

/** Today at a glance: how the tables went, and what is waiting for you. The last two open their tab. */
function Today({ s, onOpen }: { s: Summary; onOpen: (t: Tab) => void }) {
  const d = s.today;
  if (!d) return null;
  const midnight = new Date(d.since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const card = 'panel flex min-h-24 flex-col p-3 text-left';
  return (
    <section aria-labelledby="today" className="flex flex-col gap-2">
      <h2 id="today" className="panel-title">
        Today <span className="normal-case tracking-normal">· since {midnight}</span>
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="admin-today">
        <div className={card}>
          <div className="panel-title">Rooms opened</div>
          <div className="mt-1 text-2xl font-black tabular-nums">{d.rooms}</div>
          <div className="text-xs text-muted">{d.started} {d.started === 1 ? 'game' : 'games'} started</div>
        </div>
        <div className={card}>
          <div className="panel-title">Games ended</div>
          <div className="mt-1 text-2xl font-black tabular-nums">
            {d.finished}
            <span className="text-sm font-semibold text-muted"> finished</span>
          </div>
          <div className={`text-xs ${d.abandoned > d.finished ? 'text-warn' : 'text-muted'}`}>{d.abandoned} abandoned</div>
        </div>
        <button type="button" className={`${card} border-line hover:border-accent`} onClick={() => onOpen('bugs')}>
          <span className="panel-title">Errors today</span>
          <span className={`mt-1 text-2xl font-black tabular-nums ${d.errors.open ? 'text-bad' : 'text-ok'}`}>{d.errors.seen}</span>
          <span className="text-xs text-muted">
            {d.errors.seen === 0 ? 'All quiet' : `${d.errors.fresh} new · ${d.errors.open} still open`}
          </span>
        </button>
        <button type="button" className={`${card} border-line hover:border-accent`} onClick={() => onOpen('feedback')}>
          <span className="panel-title">Unread feedback</span>
          <span className={`mt-1 text-2xl font-black tabular-nums ${s.newFeedback ? 'text-warn' : 'text-ok'}`}>{s.newFeedback}</span>
          <span className="text-xs text-muted">{d.feedback} came in today</span>
        </button>
      </div>
    </section>
  );
}

function Overview({ s, onOpen }: { s: Summary; onOpen: (t: Tab) => void }) {
  const t = s.totals;
  const started = t.started ?? 0;
  const avgMs = s.durations.avgMs;
  const avgGame = avgMs === null || avgMs === undefined ? '–' : avgMs < 60_000 ? `${Math.round(avgMs / 1000)} s` : `${Math.round(avgMs / 60_000)} min`;
  const tiles: Array<[string, string, string?]> = [
    ['Rooms created', String(t.rooms ?? 0), `${t.rooms24h ?? 0} in the last 24 h`],
    ['Games started', String(started), `${t.started24h ?? 0} in the last 24 h · ${t.started7d ?? 0} this week`],
    ['Games finished', String(t.finished ?? 0), `${pct(t.finished, started)} completion${t.abandoned ? ` · ${t.abandoned} abandoned` : ''}`],
    ['Avg game', avgGame, s.durations.avgTurns ? `${Math.round(s.durations.avgTurns)} turns` : undefined],
    ['With bots', pct(t.withBots, started), `bots won ${t.botWins ?? 0} games`],
    ['Leaker mode', pct(t.withLeaker, started), `When included in ${pct(t.withWhen, started)}`],
    ['Open bugs', String(s.openErrors.n), `${s.openErrors.hits} occurrences`],
    ['Feedback', s.rating.avg ? `${s.rating.avg.toFixed(1)} ★` : '–', `${s.newFeedback} new · ${s.rating.n} ratings`],
  ];
  return (
    <div className="flex flex-col gap-4">
      <Today s={s} onOpen={onOpen} />
      {s.growth && <GrowthSection g={s.growth} />}
      <section className="flex flex-col gap-2" aria-label="All time">
        {s.today && <h2 className="panel-title">All time</h2>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map(([label, value, sub]) => (
            <div key={label} className="panel p-3">
              <div className="panel-title">{label}</div>
              <div className="mt-1 text-2xl font-black tabular-nums">{value}</div>
              {sub && <div className="text-xs text-muted">{sub}</div>}
            </div>
          ))}
        </div>
      </section>
      <GamesPerDay days={s.perDay} />
      <div className="grid gap-4 md:grid-cols-3">
        <Breakdown title="Cases played" rows={s.byCase.map((r) => [findCase(r.key)?.title ?? r.key, r.n])} />
        <Breakdown title="Table size" rows={s.byPlayers.map((r) => [`${r.key} players`, r.n])} />
        <Breakdown
          title="How games ended"
          rows={s.byReason.map((r) => [{ solved: 'Solved', cold: 'Went cold', abandoned: 'Abandoned' }[r.key] ?? r.key, r.n])}
        />
      </div>
    </div>
  );
}

/** A chart too wide for a phone opens at its right end: today, not two weeks ago. */
function showNewest(el: HTMLDivElement | null) {
  if (el) el.scrollLeft = el.scrollWidth;
}

/** Single-series bar chart: games started per day (hover shows finished too). */
function GamesPerDay({ days }: { days: Summary['perDay'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.started));
  const W = 700;
  const H = 180;
  const pad = { l: 28, r: 8, t: 12, b: 24 };
  const bw = (W - pad.l - pad.r) / days.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const h = hover !== null ? days[hover] : null;
  return (
    <section className="panel p-4" aria-labelledby="gpd">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="gpd" className="panel-title">
          Games started per day · last 14 days
        </h2>
        <span className="font-mono text-xs text-muted" aria-live="polite">
          {h ? `${h.date}: ${h.started} started · ${h.finished} finished` : 'tap or hover a bar'}
        </span>
      </div>
      {/* A minimum width keeps the labels readable on phones; the chart scrolls sideways instead. */}
      <div ref={showNewest} className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[560px]" role="img" aria-label="Games started per day, last 14 days">
          {[...new Set([0, Math.round(max / 2), max])].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth="1" />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--color-muted)">
                {v}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = pad.l + i * bw + 1;
            const top = y(d.started);
            return (
              <g
                key={d.date}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(i)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
                onClick={() => setHover(hover === i ? null : i)}
              >
                <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
                {d.started > 0 && (
                  <path
                    d={`M${x} ${H - pad.b} V${top + 4} Q${x} ${top} ${x + 4} ${top} H${x + bw - 6} Q${x + bw - 2} ${top} ${x + bw - 2} ${top + 4} V${H - pad.b} Z`}
                    fill="var(--color-accent)"
                    opacity={hover === null || hover === i ? 1 : 0.45}
                  />
                )}
                {i % 2 === 0 && (
                  <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--color-muted)">
                    {d.date.slice(5)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {/* The numbers for a screen reader. Hidden by a wrapper: a table ignores the 1px height of
          sr-only, so on its own it hung below the page and left empty space to scroll into. */}
      <div className="sr-only">
        <table>
          <caption>Games per day</caption>
          <thead>
            <tr>
              <th>Date</th>
              <th>Started</th>
              <th>Finished</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td>{d.date}</td>
                <td>{d.started}</td>
                <td>{d.finished}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Breakdown({ title, rows, empty = 'No games yet.' }: { title: string; rows: Array<[string, number]>; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="panel p-4">
      <h2 className="panel-title mb-3">{title}</h2>
      {rows.length === 0 && <p className="text-sm text-muted">{empty}</p>}
      <ul className="flex flex-col gap-2">
        {rows.map(([label, n]) => (
          <li key={label} className="text-sm">
            <div className="flex justify-between">
              <span>{label}</span>
              <span className="font-mono tabular-nums">{n}</span>
            </div>
            <div className="mt-1 h-2 rounded-sm bg-panel-2">
              <div className="h-2 rounded-sm bg-accent" style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Growth: is it working?
// ---------------------------------------------------------------------------

const ARRIVAL_LABELS: Record<string, string> = {
  created: 'Made the room',
  invite_link: 'Invite link',
  code: 'Typed the code',
  rematch: 'Rematch',
  unknown: 'Couldn’t tell',
};

function oneDecimal(v: number | null): string {
  return v === null ? '–' : v.toFixed(1);
}

function GrowthSection({ g }: { g: Growth }) {
  const r = g.retention;
  const tiles: Array<[string, string, string]> = [
    ['Weekly players', String(g.weeklyActive.thisWeek), `${g.weeklyActive.lastWeek} the week before · ${g.totalPlayers} all time`],
    [
      'Came back',
      r.rate === null ? '–' : `${Math.round(r.rate * 100)}%`,
      r.cohort ? `${r.returned} of ${r.cohort} played again a week or more later` : 'Needs players first seen 8–30 days ago',
    ],
    ['People per room', oneDecimal(g.humansPerRoom), 'Humans who joined, last 30 days'],
    ['Invite joins per room', oneDecimal(g.invites.perRoom), `${g.invites.joined} came by link · ${g.invites.rooms} ${g.invites.rooms === 1 ? 'room' : 'rooms'}, 30 days`],
  ];
  return (
    <section className="flex flex-col gap-3" aria-labelledby="growth" data-testid="admin-growth">
      <h2 id="growth" className="panel-title">
        Growth <span className="normal-case tracking-normal">· players counted per device, anonymously</span>
      </h2>
      <Funnel f={g.funnel} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="panel p-3">
            <div className="panel-title">{label}</div>
            <div className="mt-1 text-2xl font-black tabular-nums">{value}</div>
            <div className="text-xs text-muted">{sub}</div>
          </div>
        ))}
      </div>
      <PlayersPerDay days={g.playersPerDay} />
      <div className="grid gap-4 md:grid-cols-2">
        <Breakdown title="Top traffic sources · 30 days" rows={g.sources.map((x) => [x.key, x.n])} empty="No visits yet." />
        <Breakdown title="How players arrived · 30 days" rows={g.byVia.map((x) => [ARRIVAL_LABELS[x.key] ?? x.key, x.n])} empty="No players yet." />
      </div>
    </section>
  );
}

/** Visits → rooms → rooms that started a game → rooms that finished one, each step against the one before it. */
function Funnel({ f }: { f: Growth['funnel'] }) {
  const [range, setRange] = useState<'d7' | 'd30'>('d7');
  const c = f[range];
  const steps: Array<[string, number]> = [
    ['Visits', c.visits],
    ['Rooms created', c.rooms],
    ['Rooms that started a game', c.started],
    ['Rooms that finished a game', c.finished],
  ];
  const max = Math.max(1, ...steps.map((x) => x[1]));
  return (
    <section className="panel p-4" aria-labelledby="funnel" data-testid="admin-funnel">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 id="funnel" className="panel-title">
          Funnel
        </h3>
        <div className="flex gap-1" role="group" aria-label="Period">
          {(
            [
              ['d7', 'Last 7 days'],
              ['d30', 'Last 30 days'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={range === k}
              onClick={() => setRange(k)}
              className={`min-h-11 rounded-lg border px-3 text-xs font-semibold ${range === k ? 'border-accent text-ink' : 'border-line text-muted hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ol className="flex flex-col gap-2.5">
        {steps.map(([label, n], i) => {
          const prev = i > 0 ? steps[i - 1]! : null;
          return (
            <li key={label} className="text-sm">
              <div className="flex flex-wrap justify-between gap-x-3">
                <span>{label}</span>
                <span className="font-mono tabular-nums">
                  {n}
                  {prev && <span className="text-muted"> · {pct(n, prev[1])} of {prev[0].toLowerCase()}</span>}
                </span>
              </div>
              <div className="mt-1 h-3 rounded-sm bg-panel-2">
                <div className="h-3 rounded-sm bg-accent" style={{ width: `${(n / max) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Players per day: each bar is everyone who joined a room that day, its pale top the new devices. */
function PlayersPerDay({ days }: { days: Growth['playersPerDay'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.players));
  const W = 700;
  const H = 180;
  const pad = { l: 28, r: 8, t: 12, b: 24 };
  const bw = (W - pad.l - pad.r) / days.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const h = hover !== null ? days[hover] : null;
  return (
    <section className="panel p-4" aria-labelledby="ppd">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id="ppd" className="panel-title">
          Players per day · last 14 days
        </h3>
        <span className="font-mono text-xs text-muted" aria-live="polite">
          {h ? `${h.date}: ${h.players} players · ${h.fresh} new` : 'tap or hover a bar'}
        </span>
      </div>
      <div className="mb-2 flex gap-4 text-xs text-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm bg-accent" /> Returning
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm bg-paper" /> New
        </span>
      </div>
      <div ref={showNewest} className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[560px]" role="img" aria-label="Unique and new players per day, last 14 days">
          {[...new Set([0, Math.round(max / 2), max])].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth="1" />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--color-muted)">
                {v}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = pad.l + i * bw + 1;
            const top = y(d.players);
            const split = y(d.players - d.fresh);
            const dim = hover === null || hover === i ? 1 : 0.45;
            return (
              <g
                key={d.date}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(i)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
                onClick={() => setHover(hover === i ? null : i)}
              >
                <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
                {d.players > d.fresh && (
                  <rect x={x} y={split} width={bw - 3} height={H - pad.b - split} fill="var(--color-accent)" opacity={dim} />
                )}
                {d.fresh > 0 && <rect x={x} y={top} width={bw - 3} height={split - top} fill="var(--color-paper)" opacity={dim} />}
                {i % 2 === 0 && (
                  <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--color-muted)">
                    {d.date.slice(5)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="sr-only">
        <table>
          <caption>Players per day</caption>
          <thead>
            <tr>
              <th>Date</th>
              <th>Players</th>
              <th>New</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td>{d.date}</td>
                <td>{d.players}</td>
                <td>{d.fresh}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Bugs & feedback
// ---------------------------------------------------------------------------

type Api = ReturnType<typeof useAdminApi>;

function ago(ms: number): string {
  const s = Math.round((Date.now() - ms) / 1000);
  // Times are the server's: with this computer's clock running behind, a fresh one is "in the future".
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

/**
 * Loading and updating one admin list. Only the newest load lands (switching filters fast
 * can't leave the old filter's rows on screen), failures are shown rather than passed off as
 * an empty list, and a change shows at once: the row is updated in place (or leaves a filter
 * it no longer fits) before the server answers, and is put back if the save fails.
 */
interface Page<T> {
  items: T[];
  /** Older rows are waiting (left out by a server that doesn't page). */
  more?: boolean;
  /** Cursor for the next page of older rows. */
  next?: string | null;
}

/** Puts `row` where it belongs in `list`: replaced in place, inserted at `at`, or taken out if it doesn't fit. */
function place<T extends { id: number }>(list: T[], row: T, fits: (r: T) => boolean, at: number): T[] {
  const i = list.findIndex((r) => r.id === row.id);
  if (!fits(row)) return i < 0 ? list : list.filter((r) => r.id !== row.id);
  if (i >= 0) return list.map((r) => (r.id === row.id ? row : r));
  const copy = [...list];
  copy.splice(Math.max(0, Math.min(at, copy.length)), 0, row);
  return copy;
}

function useList<T extends { id: number }>(api: Api, path: string, fits: (r: T) => boolean) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<ReadonlySet<number>>(new Set());
  // Where the next page of older rows starts; null when there's none (or the server doesn't page).
  const [next, setNext] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const seq = useRef(0);
  // Changes still on their way to the server: a load that lands meanwhile shows them too.
  const pending = useRef(new Map<number, T>());
  const fitsRef = useRef(fits);
  fitsRef.current = fits;
  // How many rows are on screen, so the auto-refresh can bring back the older pages
  // already opened with Show older instead of dropping back to the newest page.
  const shown = useRef(0);
  const shownFor = useRef(path);
  useEffect(() => {
    shown.current = items?.length ?? 0;
  }, [items]);
  const load = useCallback(
    async (keepShown = false) => {
      const n = ++seq.current;
      const want = keepShown && shownFor.current === path ? shown.current : 0;
      try {
        let page = await api<Page<T>>(path);
        let all = page.items;
        while (all.length < want && page.more && page.next) {
          page = await api<Page<T>>(`${path}&before=${encodeURIComponent(page.next)}`);
          if (n !== seq.current) return;
          all = [...all, ...page.items];
        }
        if (n !== seq.current) return;
        shownFor.current = path;
        const mine = pending.current;
        setItems(mine.size ? all.map((r) => mine.get(r.id) ?? r).filter((r) => fitsRef.current(r)) : all);
        setNext(page.more && page.next ? page.next : null);
        setError('');
      } catch (e) {
        if (n === seq.current) setError(e instanceof Error ? e.message : 'Failed to load.');
      }
    },
    [api, path],
  );
  const loadMore = async () => {
    // `next` is still the old filter's cursor until the new filter's first page lands: paging from
    // it would add the wrong rows and skip the ones in between.
    if (!next || shownFor.current !== path) return;
    const n = seq.current;
    setLoadingMore(true);
    try {
      const page = await api<Page<T>>(`${path}&before=${encodeURIComponent(next)}`);
      if (n !== seq.current) return; // the list was reloaded or refiltered meanwhile
      setItems((have) => {
        const known = new Set((have ?? []).map((r) => r.id));
        // A row that moved out of this filter since the first page can't come back in twice.
        return [...(have ?? []), ...page.items.filter((r) => !known.has(r.id))];
      });
      setNext(page.more && page.next ? page.next : null);
    } catch (e) {
      if (n === seq.current) setError(e instanceof Error ? e.message : 'Failed to load.');
    } finally {
      setLoadingMore(false);
    }
  };
  /**
   * Shows `to` in place of `from` straight away, then saves it with `send`. If the save fails,
   * `from` goes back where it was (or at `at`, for a row that had already left the list).
   * Resolves to whether it saved.
   */
  const change = async (from: T, to: T, send: () => Promise<unknown>, at?: number): Promise<boolean> => {
    const was = items?.findIndex((r) => r.id === from.id) ?? -1;
    const where = was >= 0 ? was : (at ?? 0);
    pending.current.set(from.id, to);
    setBusy((b) => new Set(b).add(from.id));
    setItems((have) => have && place(have, to, fitsRef.current, where));
    try {
      await send();
      return true;
    } catch (e) {
      setItems((have) => have && place(have, from, fitsRef.current, where));
      setError(`That didn’t save: ${e instanceof Error ? e.message : 'try again.'}`);
      return false;
    } finally {
      pending.current.delete(from.id);
      setBusy((b) => {
        const left = new Set(b);
        left.delete(from.id);
        return left;
      });
    }
  };
  /** Deletes a row for good: it leaves the list at once and comes back if the delete fails. */
  const remove = async (row: T, send: () => Promise<unknown>): Promise<boolean> => {
    const at = items?.findIndex((r) => r.id === row.id) ?? 0;
    setBusy((b) => new Set(b).add(row.id));
    setItems((have) => have && have.filter((r) => r.id !== row.id));
    try {
      await send();
      return true;
    } catch (e) {
      setItems((have) => have && [...have.slice(0, at), row, ...have.slice(at)]);
      setError(`That didn’t delete: ${e instanceof Error ? e.message : 'try again.'}`);
      return false;
    } finally {
      setBusy((b) => {
        const left = new Set(b);
        left.delete(row.id);
        return left;
      });
    }
  };
  return { items, load, error, busy, change, remove, more: { next, loadingMore, loadMore } };
}

/** Delete, in two taps (there's no undo): a request to delete someone's data, or junk. */
function DeleteButton({ disabled, onDelete }: { disabled: boolean; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 4000);
    return () => window.clearTimeout(t);
  }, [sure]);
  return (
    <button
      type="button"
      className={`btn-ghost min-h-11 px-3 text-xs ${sure ? 'border-bad text-bad' : 'text-muted'}`}
      disabled={disabled}
      onClick={() => (sure ? onDelete() : setSure(true))}
    >
      {sure ? 'Delete for good?' : 'Delete'}
    </button>
  );
}

/** A row that just left the list because of a change: what happened, and a way back. */
interface Moved<T> {
  from: T;
  to: T;
  /** Where it was, so Undo puts it back in the same place. */
  at: number;
  label: string;
}

/** Pinned to the bottom of the screen, so it's seen even deep down a long list; it clears itself. */
function MovedNote<T>({ moved, busy, onUndo, onDone }: { moved: Moved<T> | null; busy: boolean; onUndo: (m: Moved<T>) => void; onDone: () => void }) {
  useEffect(() => {
    if (!moved) return;
    const t = window.setTimeout(onDone, 8000);
    return () => window.clearTimeout(t);
  }, [moved, onDone]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {moved && (
        <p className="panel pointer-events-auto flex items-center gap-3 py-1 pr-1 pl-3 text-sm shadow-lg">
          <Ink name="check" className="text-ok" />
          {moved.label}
          <button type="button" className="btn-ghost min-h-11 px-3 text-xs" disabled={busy} onClick={() => onUndo(moved)}>
            Undo
          </button>
        </p>
      )}
    </div>
  );
}

function ListError({ error }: { error: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg border border-bad/60 bg-bad/10 p-3 text-sm text-bad">
      <Ink name="warning" className="mr-1" />
          {error}
    </p>
  );
}

/** An empty list: Alibi with nothing on his desk, and what that means for this filter. */
function Empty({ text }: { text: string }) {
  return (
    <div className="panel flex items-center gap-3 p-4" data-testid="admin-empty">
      <Alibi size={48} mood="shrug" title={null} />
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}

/** A page of the list, newest first. */
const LIST_CAP = 200;

/**
 * Under the list: a button for the next page of older rows. A server that doesn't page yet
 * sends no cursor, so a full page then says it was cut off instead.
 */
function MoreRows({ n, more }: { n: number | undefined; more: { next: string | null; loadingMore: boolean; loadMore: () => Promise<void> } }) {
  if (more.next) {
    return (
      <button type="button" className="btn-ghost self-center" disabled={more.loadingMore} onClick={() => void more.loadMore()} data-testid="admin-more">
        {more.loadingMore ? 'Loading…' : `Show older (${n ?? 0} shown)`}
      </button>
    );
  }
  if (!n || n < LIST_CAP) return null;
  return (
    <p className="rounded-lg border border-warn/60 bg-warn/10 p-3 text-sm text-warn" data-testid="admin-cutoff">
      Showing the newest {LIST_CAP} only. Any older ones aren’t listed here.
    </p>
  );
}

function Filter<T extends string>({
  value,
  options,
  onChange,
  label = 'Show',
}: {
  value: T;
  options: Array<[T, string]>;
  onChange: (v: T) => void;
  label?: string;
}) {
  // A radio group is one Tab stop: arrow keys move between the choices (and pick them).
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    const at = options.findIndex(([v]) => v === value);
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : step ? (at + step + options.length) % options.length : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(options[to]![0]);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit overflow-hidden rounded-lg border border-line" onKeyDown={onKeyDown}>
      {options.map(([v, label]) => (
        <button
          key={v}
          role="radio"
          aria-checked={v === value}
          tabIndex={v === value ? 0 : -1}
          onClick={() => onChange(v)}
          className={`min-h-11 px-3 font-mono text-xs font-semibold ${v === value ? 'bg-accent text-accent-ink' : 'bg-panel-2 text-muted'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Copies a row's details as plain text; says so on the button for a moment. */
function CopyButton({ text }: { text: () => string }) {
  const [done, setDone] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(null), 2000);
    return () => window.clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className="btn-ghost min-h-11 min-w-20 px-3 text-xs"
      title="Copy the details as text, to paste into an issue or a note"
      onClick={async () => setDone((await copyText(text())) ? 'copied' : 'failed')}
    >
      <span aria-live="polite">{done === 'copied' ? 'Copied' : done === 'failed' ? 'Couldn’t copy' : 'Copy'}</span>
    </button>
  );
}

/** A search box for a list. Gives the text once typing pauses, so each key doesn't fetch. */
function SearchBox({ label, onSearch }: { label: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => onSearch(text.trim()), 300);
    return () => window.clearTimeout(t);
  }, [text, onSearch]);
  return (
    <label className="relative flex min-w-[12rem] flex-1 items-center">
      <Ink name="search" className="pointer-events-none absolute left-3 text-muted" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setText('')}
        placeholder={label}
        aria-label={label}
        maxLength={100}
        className="min-h-11 w-full rounded-lg border border-line bg-panel-2 pr-2 pl-9 text-sm"
      />
    </label>
  );
}

/** `?q=` and `?category=` for a list request, when set. */
function query(q: string, category = 'all'): string {
  return `${q ? `&q=${encodeURIComponent(q)}` : ''}${category !== 'all' ? `&category=${category}` : ''}`;
}

function Bugs({ api, reloadKey, onChange }: { api: Api; reloadKey: number; onChange: () => void }) {
  const [status, setStatus] = useState<'open' | 'resolved' | 'all'>('open');
  const [open, setOpen] = useState<number | null>(null);
  const [moved, setMoved] = useState<Moved<ErrorRow> | null>(null);
  const fits = (r: ErrorRow) => status === 'all' || (status === 'resolved') === Boolean(r.resolved);
  const [q, setQ] = useState('');
  const { items, load, error, busy, change, remove, more } = useList<ErrorRow>(api, `errors?status=${status}${query(q)}`, fits);
  useEffect(() => {
    // The minute's auto-refresh keeps the older pages you opened; a new filter starts over.
    void load(true);
  }, [load, reloadKey]);
  const clearMoved = useCallback(() => setMoved(null), []);
  useEffect(clearMoved, [status, q, clearMoved]);

  const save = async (from: ErrorRow, to: ErrorRow, at?: number) => {
    const ok = await change(from, to, () => api(`errors/${from.id}`, { method: 'PATCH', body: JSON.stringify({ resolved: Boolean(to.resolved) }) }), at);
    if (ok) onChange();
    return ok;
  };
  const toggle = async (row: ErrorRow) => {
    const at = items?.findIndex((r) => r.id === row.id) ?? 0;
    const to = { ...row, resolved: row.resolved ? 0 : 1 };
    setMoved(null);
    if ((await save(row, to)) && !fits(to)) setMoved({ from: row, to, at, label: to.resolved ? 'Marked resolved.' : 'Reopened.' });
  };

  return (
    <section className="flex flex-col gap-3" data-testid="admin-bugs">
      <div className="flex flex-wrap items-center gap-2">
        <Filter value={status} onChange={setStatus} options={[['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']]} />
        <SearchBox label="Search bugs" onSearch={setQ} />
      </div>
      <ListError error={error} />
      <MovedNote moved={moved} busy={moved ? busy.has(moved.to.id) : false} onDone={clearMoved} onUndo={(m) => {
          setMoved(null);
          void save(m.to, m.from, m.at);
        }}
      />
      {items === null && !error && <p className="text-muted">Loading…</p>}
      {items?.length === 0 && !error && q && <Empty text={`No bugs match “${q}” here.`} />}
      {items?.length === 0 && !error && !q && (
        <Empty text={{ open: 'No open bugs. Nothing is broken that we know of.', resolved: 'No resolved bugs yet.', all: 'No bugs reported yet.' }[status]} />
      )}
      <ul className="flex flex-col gap-2">
        {items?.map((e) => (
          <li key={e.id} className="panel p-3">
            <div className="flex flex-wrap items-start gap-2">
              <span className={`chip ${e.source === 'server' ? 'border-warn/60 text-warn' : 'border-line text-muted'}`}>{e.source}</span>
              <span className="chip border-line text-muted">{e.kind}</span>
              <span className="chip border-bad/60 font-bold text-bad">×{e.count}</span>
              <span className="ml-auto font-mono text-[11px] text-muted">
                first {ago(e.first_seen)} · last {ago(e.last_seen)}
              </span>
            </div>
            <p className="mt-2 font-mono text-sm break-words">{e.message}</p>
            <div className="mt-1 font-mono text-[11px] text-muted">
              {[e.path && `path ${e.path}`, e.room && `room ${e.room}`].filter(Boolean).join(' · ')}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className="btn-ghost min-h-11 px-3 text-xs" disabled={busy.has(e.id)} onClick={() => void toggle(e)}>
                {e.resolved ? '↺ Reopen' : '✓ Mark resolved'}
              </button>
              {(e.stack || e.ua) && (
                <button className="btn-ghost min-h-11 px-3 text-xs" onClick={() => setOpen(open === e.id ? null : e.id)} aria-expanded={open === e.id}>
                  {open === e.id ? 'Hide details' : 'Details'}
                </button>
              )}
              <CopyButton text={() => errorReport(e)} />
              <DeleteButton disabled={busy.has(e.id)} onDelete={() => void remove(e, () => api(`errors/${e.id}`, { method: 'DELETE' })).then((ok) => ok && onChange())} />
            </div>
            {open === e.id && (
              <pre className="mt-2 max-h-64 overflow-auto rounded-sm bg-black/40 p-2 font-mono text-[11px] whitespace-pre-wrap text-muted">
                {e.stack}
                {e.ua ? `\n\n${e.ua}` : ''}
              </pre>
            )}
          </li>
        ))}
      </ul>
      <MoreRows n={items?.length} more={more} />
    </section>
  );
}

const CATEGORY_LABEL: Record<string, [InkName, string]> = {
  bug: ['bug', 'Bug'],
  idea: ['idea', 'Idea'],
  other: ['chat', 'Other'],
  // A player reported from the room chat: the message names them and carries the last lines.
  report: ['siren', 'Chat report'],
};

function Feedback({ api, reloadKey, onChange }: { api: Api; reloadKey: number; onChange: () => void }) {
  const [status, setStatus] = useState<'new' | 'read' | 'done' | 'all'>('new');
  const [moved, setMoved] = useState<Moved<FeedbackRow> | null>(null);
  const [category, setCategory] = useState<'all' | 'bug' | 'idea' | 'other' | 'report'>('all');
  const [q, setQ] = useState('');
  const fits = (r: FeedbackRow) => status === 'all' || r.status === status;
  const { items, load, error, busy, change, remove, more } = useList<FeedbackRow>(api, `feedback?status=${status}${query(q, category)}`, fits);
  useEffect(() => {
    // The minute's auto-refresh keeps the older pages you opened; a new filter starts over.
    void load(true);
  }, [load, reloadKey]);
  const clearMoved = useCallback(() => setMoved(null), []);
  useEffect(clearMoved, [status, category, q, clearMoved]);

  const save = async (from: FeedbackRow, body: { status?: string; note?: string }, at?: number) => {
    const to = { ...from, ...body };
    const ok = await change(from, to, () => api(`feedback/${from.id}`, { method: 'PATCH', body: JSON.stringify(body) }), at);
    if (ok) onChange();
    return ok;
  };
  const patch = async (row: FeedbackRow, body: { status?: string; note?: string }) => {
    const at = items?.findIndex((r) => r.id === row.id) ?? 0;
    setMoved(null);
    const to = { ...row, ...body };
    if ((await save(row, body)) && !fits(to)) setMoved({ from: row, to, at, label: `Marked ${to.status}.` });
  };

  return (
    <section className="flex flex-col gap-3" data-testid="admin-feedback">
      <div className="flex flex-wrap items-center gap-2">
        <Filter value={status} onChange={setStatus} options={[['new', 'New'], ['read', 'Read'], ['done', 'Done'], ['all', 'All']]} />
        <Filter
          label="Kind"
          value={category}
          onChange={setCategory}
          options={[['all', 'Any kind'], ['bug', 'Bugs'], ['idea', 'Ideas'], ['other', 'Other'], ['report', 'Chat reports']]}
        />
        <SearchBox label="Search feedback" onSearch={setQ} />
      </div>
      <ListError error={error} />
      <MovedNote moved={moved} busy={moved ? busy.has(moved.to.id) : false} onDone={clearMoved} onUndo={(m) => {
          setMoved(null);
          void save(m.to, { status: m.from.status }, m.at);
        }}
      />
      {items === null && !error && <p className="text-muted">Loading…</p>}
      {items?.length === 0 && !error && (q || category !== 'all') && <Empty text="Nothing here matches that. Try another filter or search." />}
      {items?.length === 0 && !error && !q && category === 'all' && (
        <Empty
          text={
            {
              new: 'No new feedback. You’re all caught up.',
              read: 'Nothing marked read.',
              done: 'Nothing marked done yet.',
              all: 'No feedback yet.',
            }[status]
          }
        />
      )}
      <ul className="flex flex-col gap-2">
        {items?.map((f) => (
          <FeedbackItem
            key={f.id}
            f={f}
            busy={busy.has(f.id)}
            onPatch={(b) => void patch(f, b)}
            onDelete={() => void remove(f, () => api(`feedback/${f.id}`, { method: 'DELETE' })).then((ok) => ok && onChange())}
          />
        ))}
      </ul>
      <MoreRows n={items?.length} more={more} />
    </section>
  );
}

function FeedbackItem({ f, busy, onPatch, onDelete }: { f: FeedbackRow; busy: boolean; onPatch: (b: { status?: string; note?: string }) => void; onDelete: () => void }) {
  const [note, setNote] = useState(f.note ?? '');
  return (
    <li className="panel min-w-0 p-3" data-testid="admin-feedback-item">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${f.category === 'report' ? 'border-bad/70 text-bad' : 'border-line'}`}>
          {CATEGORY_LABEL[f.category] ? (
            <>
              <Ink name={CATEGORY_LABEL[f.category]![0]} size={12} /> {CATEGORY_LABEL[f.category]![1]}
            </>
          ) : (
            f.category
          )}
        </span>
        {f.rating && (
          // A plain span's aria-label is ignored: without the role a screen reader spells out each star.
          <span role="img" className="chip border-warn/60 text-warn" aria-label={`Rated ${f.rating} out of 5`}>
            {'★'.repeat(f.rating)}
          </span>
        )}
        <span className="chip border-line text-muted">{f.status}</span>
        <span className="ml-auto font-mono text-[11px] text-muted">
          {ago(f.created_at)}
          {f.room ? ` · room ${f.room}` : ''}
          {f.path ? ` · ${f.path}` : ''}
        </span>
      </div>
      <p className="mt-2 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{f.message}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {(['new', 'read', 'done'] as const)
          .filter((s) => s !== f.status)
          .map((s) => (
            // An unsaved note goes along: the row usually leaves this filter, and the box with it.
            <button key={s} className="btn-ghost min-h-11 px-3 text-xs" disabled={busy} onClick={() => onPatch(note === (f.note ?? '') ? { status: s } : { status: s, note })}>
              Mark {s}
            </button>
          ))}
        <CopyButton text={() => feedbackReport(f)} />
        <DeleteButton disabled={busy} onDelete={onDelete} />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Private note"
          // The placeholder vanishes once there's a note, and isn't a name screen readers can rely on.
          aria-label="Private note"
          maxLength={1000}
          className="min-h-11 min-w-[12rem] flex-1 rounded-lg border border-line bg-panel-2 px-2 text-sm"
        />
        <button className="btn-ghost min-h-11 px-3 text-xs" disabled={busy || note === (f.note ?? '')} onClick={() => onPatch({ note })}>
          Save note
        </button>

      </div>
    </li>
  );
}
