// Bot strength and pacing numbers. Run with `pnpm --filter @wasnt-me/engine sim` (SIM_GAMES=n to
// change the sample, SIM_EVEN=0 for the uneven deal). Not part of `test`: it plays thousands of games and only prints a report.
import { it } from 'vitest';
import {
  allAnswers,
  applyAction,
  availableActions,
  botAction,
  createGame,
  DEFAULT_SETTINGS,
  easyCandidates,
  gameCase,
  listCases,
  seededRng,
  sharpCandidates,
  viewFor,
  type Action,
  type BotLevel,
  type GameState,
  type PlayerId,
  type PlayerView,
  type Rng,
} from '../src/index';
import * as engine from '../src/index';

// (Older engines had no thinking-time model; the report then skips those lines.)
const botThinkMs = (engine as Record<string, unknown>).botThinkMs as
  | ((view: PlayerView, level: BotLevel, action: Action, rng: Rng) => number)
  | undefined;

// (The engine's tsconfig has no Node or DOM typings.)
declare const process: { env: Record<string, string | undefined> };
declare const console: { log(...args: unknown[]): void };

type Level = BotLevel | 'baseline';
const GAMES = Number(process.env.SIM_GAMES ?? 200);

/**
 * The simple baseline: names random cards (any card, seen or not) and accuses once the cards it
 * has been shown leave one answer. No solver, no logs, no memory of what others disproved.
 */
function baselineAction(view: PlayerView, rng: Rng): Action | null {
  const can = availableActions(view);
  if (can.disprove) return { type: 'disprove', card: view.pending!.validCards![rng.int(view.pending!.validCards!.length)]! };
  if (can.vote) return view.vote?.mine ? null : { type: 'vote', playerId: view.players.filter((p) => p.id !== view.me!.id)[0]!.id };
  const cands = easyCandidates(view);
  if (can.accuse && cands.length === 1) return { type: 'accuse', accusation: cands[0]! };
  if (can.endTurn) return { type: 'endTurn' };
  if (!can.makeTheory) return null;
  const c = gameCase(view);
  const any = allAnswers(c, view.categories);
  return { type: 'makeTheory', theory: any[rng.int(any.length)]! };
}

interface Stats {
  games: number;
  seats: number;
  wins: number;
  accusations: number;
  wrong: number;
  /** Accusations made while the bot's own view still allowed more than one answer. */
  gambles: number;
  /** Own turns between "my view pins the answer" and the accusation. */
  lag: number[];
  /** Own turn number (1st, 2nd, ...) of each correct accusation. */
  solveTurn: number[];
  think: Record<string, number[]>;
  /** Own-turn moves: theories and log runs. */
  theories: number;
  logs: number;
  /** Log runs on the bot's first own turn. */
  logsFirstTurn: number;
  /** Log runs right after the bot's own previous turn was a log run too. */
  logsBackToBack: number;
  /** Accusations made before every seated player had a turn (the game's first round). */
  firstRound: number;
}
const fresh = (): Stats => ({
  games: 0, seats: 0, wins: 0, accusations: 0, wrong: 0, gambles: 0, lag: [], solveTurn: [], think: {},
  theories: 0, logs: 0, logsFirstTurn: 0, logsBackToBack: 0, firstRound: 0,
});

let tableLogsInARow = 0;

function play(levels: Level[], seed: number, stats: Record<Level, Stats>, caseId: string, leakerMode = false) {
  const rng = seededRng(seed);
  let s: GameState = createGame(
    { ...DEFAULT_SETTINGS, caseId, leakerMode, includeOptional: seed % 2 === 0, evenDeal: process.env.SIM_EVEN !== '0' },
    levels.map((l, i) => ({ id: `b${i}`, name: `B${i}`, avatar: { emoji: '', color: '#000' }, bot: l === 'baseline' ? 'easy' : l })),
    rng,
    0,
  );
  const levelOf = (id: PlayerId) => levels[Number(id.slice(1))]!;
  const ownTurns = new Map<PlayerId, number>();
  const certainAt = new Map<PlayerId, number>();
  const seenTurn = new Set<number>();
  const lastMove = new Map<PlayerId, Action['type']>();
  // Table-wide: own-turn moves in the order the log shows them, to count "ran the logs" twice in a row.
  let prevTurnMove: Action['type'] | null = null;
  for (const l of new Set(levels)) stats[l].games++;
  for (const l of levels) stats[l].seats++;
  let now = 0;
  for (let step = 0; step < 5000; step++) {
    if (s.phase === 'GAME_OVER' && !s.vote?.open) break;
    if (s.phase === 'AWAITING_DISPROVE' && (s.pending!.validCards.length === 0 || s.pending!.lied)) {
      now = s.pending!.deadline;
      const r = applyAction(s, '@system', { type: 'timeout' }, { now, rng });
      if ('error' in r) throw new Error(r.error.message);
      s = r.state;
      continue;
    }
    const id = s.phase === 'AWAITING_DISPROVE' ? s.pending!.disprover : s.phase === 'GAME_OVER' ? s.players.find((p) => !s.vote!.votes[p.id])!.id : s.turn.playerId;
    const view = viewFor(s, id);
    const level = levelOf(id);
    if (s.phase === 'TURN' && !seenTurn.has(s.turn.number)) {
      seenTurn.add(s.turn.number);
      ownTurns.set(id, (ownTurns.get(id) ?? 0) + 1);
      if (!certainAt.has(id) && sharpCandidates(view).length === 1) certainAt.set(id, ownTurns.get(id)!);
    }
    const action = level === 'baseline' ? baselineAction(view, rng) : botAction(view, level, rng);
    if (!action) throw new Error(`${level} stalled in ${s.phase}`);
    if (level !== 'baseline' && botThinkMs) {
      const ms = botThinkMs(view, level, action, rng);
      (stats[level].think[action.type] ??= []).push(ms);
      // (A lie is timed by the room to land with the honest pass; it never runs late.)
      if (action.type !== 'lie') now += ms;
    }
    if (level !== 'baseline' && (action.type === 'makeTheory' || action.type === 'runLogs')) {
      const st = stats[level];
      if (action.type === 'makeTheory') st.theories++;
      else {
        st.logs++;
        if (ownTurns.get(id) === 1) st.logsFirstTurn++;
        if (lastMove.get(id) === 'runLogs') st.logsBackToBack++;
      }
      lastMove.set(id, action.type);
    }
    if (action.type === 'makeTheory' || action.type === 'runLogs') {
      if (action.type === 'runLogs' && prevTurnMove === 'runLogs') tableLogsInARow++;
      prevTurnMove = action.type;
    }
    if (action.type === 'accuse') {
      const st = stats[level];
      st.accusations++;
      const sure = sharpCandidates(view).length === 1;
      if (!sure) st.gambles++;
      if (s.turn.number <= levels.length) st.firstRound++;
      if (certainAt.has(id)) st.lag.push(ownTurns.get(id)! - certainAt.get(id)!);
    }
    const r = applyAction(s, id, action, { now, rng });
    if ('error' in r) throw new Error(`${level} illegal ${r.error.code} ${JSON.stringify(action)}`);
    if (action.type === 'accuse') {
      if (r.state.result?.winner === id) stats[level].solveTurn.push(ownTurns.get(id)!);
      else stats[level].wrong++;
    }
    s = r.state;
  }
  if (s.result?.winner) stats[levelOf(s.result.winner)].wins++;
  return { turns: s.turn.number, solved: s.result?.reason === 'solved', players: levels.length, firstRound: s.phase === 'GAME_OVER' && s.turn.number <= levels.length };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;
const q = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : NaN;
};

function table(name: string, lineup: Level[], leakerMode = false) {
  // SIM_ONLY="Sharp vs easy" runs just the tables whose name contains it; SIM_ONLY=<case id>
  // ("shaadi") runs every table on that one case.
  const only = process.env.SIM_ONLY;
  const onlyCase = only ? listCases().find((c) => c.id === only)?.id : undefined;
  if (only && !onlyCase && !name.toLowerCase().includes(only.toLowerCase())) return;
  const stats = { easy: fresh(), sharp: fresh(), baseline: fresh() } as Record<Level, Stats>;
  const turns: number[] = [];
  let unsolved = 0;
  let firstRound = 0;
  tableLogsInARow = 0;
  const cases = onlyCase ? [onlyCase] : listCases().map((c) => c.id);
  for (let g = 0; g < GAMES; g++) {
    // Rotate seats so nobody always goes first.
    const k = g % lineup.length;
    const seats = [...lineup.slice(k), ...lineup.slice(0, k)];
    const r = play(seats, 1000 + g, stats, cases[g % cases.length]!, leakerMode);
    turns.push(r.turns);
    if (!r.solved) unsolved++;
    if (r.firstRound) firstRound++;
  }
  const lines = [`\n== ${name}: [${lineup.join(', ')}]${leakerMode ? ' (Leaker mode)' : ''}, ${GAMES} games ==`];
  lines.push(`  log shows "ran the logs" two moves in a row: ${tableLogsInARow} times (${(tableLogsInARow / GAMES).toFixed(2)} per game)`);
  lines.push(`  game length: mean ${mean(turns).toFixed(1)} turns (median ${q(turns, 0.5)}, p90 ${q(turns, 0.9)}), ~${(mean(turns) / lineup.length).toFixed(1)} rounds; unsolved ${unsolved}; over inside the first round ${firstRound} (${pct(firstRound, GAMES)})`);
  for (const l of ['sharp', 'easy', 'baseline'] as Level[]) {
    const st = stats[l];
    if (!st.seats) continue;
    const perSeat = st.wins / st.seats;
    lines.push(
      `  ${l.padEnd(8)} win ${pct(st.wins, GAMES)} of games (${(perSeat * 100).toFixed(1)}% per seat; fair = ${(100 / lineup.length).toFixed(1)}%)` +
        ` | accusations ${st.accusations}, wrong ${st.wrong}, before certain ${st.gambles}` +
        ` | lag after certain: mean ${mean(st.lag).toFixed(2)} own turns, max ${Math.max(0, ...st.lag)}` +
        ` | solved on own turn: median ${q(st.solveTurn, 0.5)}` +
        ` | accused in the first round ${st.firstRound}`,
    );
    if (l !== 'baseline') {
      lines.push(
        `      moves: theories ${st.theories}, logs ${st.logs} (${pct(st.logs, st.theories + st.logs)} of moves)` +
          ` | logs on own 1st turn ${st.logsFirstTurn} (${pct(st.logsFirstTurn, st.seats)} of seats) | logs right after own logs ${st.logsBackToBack}`,
      );
    }
    for (const [type, ms] of Object.entries(st.think)) {
      lines.push(`      think ${type.padEnd(10)} n=${String(ms.length).padStart(5)}  min ${q(ms, 0)}  p10 ${q(ms, 0.1)}  median ${q(ms, 0.5)}  p90 ${q(ms, 0.9)}  max ${q(ms, 1)} ms`);
    }
  }
  console.log(lines.join('\n'));
}

it('bot simulation report', () => {
  table('Easy vs baseline', ['easy', 'baseline', 'baseline']);
  table('Sharp vs easy', ['sharp', 'easy', 'easy']);
  table('Sharp vs baseline', ['sharp', 'baseline', 'baseline']);
  table('Mixed table', ['sharp', 'easy', 'baseline', 'easy']);
  table('All easy', ['easy', 'easy', 'easy', 'easy']);
  table('All sharp', ['sharp', 'sharp', 'sharp', 'sharp']);
  table('Leaker table', ['sharp', 'easy', 'sharp', 'easy', 'baseline'], true);
});
