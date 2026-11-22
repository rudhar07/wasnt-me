# Wasn't Me 🤷

*Someone did it. Everyone says it wasn't them.*

An online party game for 3–6 players about working out whodunit. Open the site, create a room,
share the 4-letter code, and play on your phones. No sign-in.

**Status: Phase 3 (all phases in `PROMPT.md` built).** Rooms, lobby, reconnecting, theories and
disproving, the detective notebook, accusations with PIPs, the reveal and rematches, plus:

- **Private tips**: at the start, each player gets 1 true clue (2 in 3-player games) as an in-world
  chat message, e.g. *"@cleaning-crew: if it was the Intern, it wasn't on the Rooftop."*
- **Run the logs**: twice per game, spend your turn on a private yes/no question about the answer.
- **Hindsight**: the reveal screen shows when each player could first have known the answer
  (*"Arjun could have solved it on turn 7 and accused on turn 12."*).
- **Sound and animations**: synthesized sound effects (muted by default, 🔇 in the top bar), card
  flips, a "your turn" banner, a shake on wrong accusations, and confetti for a win.

- **Bots** 🤖: the host can fill empty seats with Easy bots (only use cards they've been shown) or
  Sharp bots (full deduction), so 1–2 friends can still play. Bots pause like a human before moving.
- **Leaker mode** (4+ players): one secret player may falsely claim they can't disprove, twice.
  After the reveal everyone votes on who it was. Points: solve +3, right vote +1, a Leaker who
  fools most of the table +2.
- **Three cases**: *Postmortem* (startup outage), *Who Ate My Maggi?* (hostel), *The Stolen Proof*
  (maths department).

---

## Quick start

Requirements: **Node 22+** (tested on Node 26) and **pnpm 11** (`corepack enable` gives you the
pinned version).

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts two processes:

| What | URL | Notes |
|---|---|---|
| Web app (Next.js) | http://localhost:3000 | Landing page, lobby and game |
| Room server (Cloudflare Worker + Durable Objects via `wrangler dev`) | http://localhost:8787 | Runs locally with Miniflare; no Cloudflare account needed |

Open http://localhost:3000, press **Create room**, then open the room link in two more browser
windows. Each window needs its **own identity**, so use separate browser profiles, an incognito window
or other devices. Tabs in the same profile count as the same player.

### Playing on phones (same Wi-Fi)

Both dev servers listen on all interfaces. Find your computer's LAN IP (e.g. `192.168.1.20`)
and open `http://192.168.1.20:3000` on each phone. The web app automatically talks to the room
server on the same host at port 8787. If Next.js warns about a blocked dev origin, add your IP
pattern to `allowedDevOrigins` in `apps/web/next.config.ts`.

---

## Scripts (run from the repo root)

| Script | What it does |
|---|---|
| `pnpm dev` | Room server (`:8787`) + web app (`:3000`) with live reload |
| `pnpm test` | Engine + server unit tests (Vitest), including the property-based leak test |
| `pnpm test:e2e` | Playwright end-to-end tests: 3 browsers play a full game; 1 human + 3 bots play Leaker mode (~2 min total, bots think like humans). Reuses running dev servers or starts them |
| `pnpm typecheck` | `tsc` in every package (TypeScript strict everywhere) |
| `pnpm build` | Production build of the web app |

The first time you run the e2e test, install the browser:
`pnpm --filter @wasnt-me/web exec playwright install chromium`.

---

## How it's built

```
wasnt-me/
  packages/engine/          pure TypeScript game logic (no network, no UI)
    cases/*.ts              case data (cards, attributes, copy). Cases are data, not code
    src/game.ts             createGame, applyAction (the full state machine), timers
    src/clues.ts            clue types, holds(), clue copy and the clue generator
    src/bots.ts             Easy and Sharp bots (decide only from their own view)
    src/solver/             consistency solver (what could the answer be, given what I know?) + Hindsight
    src/view.ts             viewFor(): the ONLY game data ever sent to a client; availableActions()
    test/                   rules, dealing, timeouts, clues, solver (vs brute force), bots, Leaker, leak test (fast-check)
  apps/server/              realtime room server
    src/room.ts             RoomCore: lobby, identity, seats, reconnects, host handover, timers,
                            rate limiting. Transport-agnostic (fed events + time, emits messages)
    src/index.ts            Cloudflare Worker + one Durable Object per room code (partyserver)
    src/protocol.ts         wire messages + validators (shared with the web app)
  apps/web/                 Next.js (App Router) + Tailwind frontend
    src/lib/                socket hook (partysocket), notebook storage, log text
    src/components/         landing, lobby, game screen, modals, reveal
    e2e/                    Playwright test
```

**The server has the final say.** Clients send intents (`makeTheory`, `disprove`, `accuse`, …).
The room runs `applyAction` from the engine and then sends every connection its own `viewFor`
snapshot (full snapshot each time, no diffs). The answer, other players' hands, cards shown to
someone else and pending-disprove details never leave the server. The leak test in
`packages/engine/test/leak.test.ts` plays hundreds of random games and checks every view at every
step, both by scanning for card ids and by tainting every secret with a sentinel value.

**Rooms.** `POST /api/rooms` picks a free 4-letter code (no I, L or O; profanity-filtered) and claims
that room's Durable Object. Browsers connect to `ws(s)://<server>/parties/room/<CODE>`.
Room state lives in memory and is also snapshotted to the object's storage after every change, so a
game survives the object being evicted (e.g. every phone's screen locks at once). All timers (turn,
disprove, reconnect grace, host handover, 30-minute expiry) are Durable Object alarms.

**Identity.** Each browser gets a random secret token in `localStorage`. The server maps it to a
separate public player id, so nobody can impersonate another player from what they can see.

### Adding a case

1. Copy one of `packages/engine/cases/*.ts` to a new file and change the data: categories (with
   their `clueForms`), cards (name, short name, `phrase`, `ref`, attributes), attribute questions and
   clue copy, the reveal copy (template, headline, report title, label, footnote), the chat channel
   and clue senders.
2. Add it to the list in `packages/engine/cases/index.ts`.
3. `pnpm test` runs `validateCase` against every registered case.

No engine, server or UI code changes are needed. The lobby's case picker lists every registered case.

---

## Deployment (not done yet: ask before deploying)

Nothing has been deployed. When you're ready:

**Room server → Cloudflare Workers + Durable Objects**

```bash
cd apps/server
npx wrangler login
pnpm run deploy            # = wrangler deploy
```

This gives you `https://wasnt-me-server.<your-subdomain>.workers.dev`. The Durable Object uses the
SQLite storage backend (`new_sqlite_classes` in `wrangler.jsonc`), which Cloudflare offers on the free
Workers plan (check current limits). Optionally lock the server to your site's origin:
`npx wrangler secret put ALLOWED_ORIGINS` (or add it under `vars`), e.g. `https://wasntme.example`.

**Web app → any Next.js host** (e.g. Vercel, or Cloudflare via OpenNext)

Set one environment variable and deploy `apps/web`:

```
NEXT_PUBLIC_SERVER_URL=https://wasnt-me-server.<your-subdomain>.workers.dev
```

See `apps/web/.env.example`. In dev this isn't needed: the app uses `<page host>:8787`.

---

## Troubleshooting

- **"Can't reach the game server"**: the room server isn't running, or `NEXT_PUBLIC_SERVER_URL` is wrong.
- **`pnpm install` complains about build scripts**: `pnpm-workspace.yaml` already allows `esbuild`,
  `workerd` and `sharp` to run their install scripts. Re-run `pnpm install`.
- **Old rooms after restarting**: `wrangler dev` keeps local Durable Object data in
  `apps/server/.wrangler/`. Delete that folder to start clean.

See `DECISIONS.md` for how ambiguous rules were interpreted.
