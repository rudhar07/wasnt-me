# Build "Wasn't Me": a multiplayer deduction game for the browser

You are building **Wasn't Me**, an original online party game about working out whodunit.
Players open a website, create or join a room with a 4-letter code, and play together on
their phones or laptops. There's no sign-in.

**Tagline:** *Someone did it. Everyone says it wasn't them.*

Read this whole document before writing any code. Build in the phases in §12 and **stop after
Phase 1** so the game can be playtested.

---

## 1. Core idea

The server secretly picks one card from each category (Who, How, Where and optionally When).
That set is the answer. All other cards are dealt to the players. On their turn, players make a
**theory**. The next player round the table who holds one of the named cards must privately show
one of them. Each player tracks what they learn in a detective notebook. The first player to
**accuse** correctly wins.

The game is about logic: working out what must be true from incomplete information. Each game
should take **15–20 minutes** for 3–6 players.

### Intellectual property (strict)
This game uses the general hidden-answer deduction mechanic. It must **not** reproduce Cluedo/Clue.
Do not use the names "Cluedo" or "Clue", any of their characters, weapons, rooms, mansion board
layout, card designs or art style anywhere in the code, copy, assets or metadata. Use only the
original content defined below. Also don't copy Slack's branding: in-game "messages" use a
generic chat style of our own.

---

## 2. Case #1: Postmortem

> At 2 AM, the night before demo day, someone took down the startup's production servers.
> Find out **who**, **how**, **where** and **when**.

Cases (themes) are **data**, not code (see §9). Postmortem is the only case for now, but the engine
must make adding "Who Ate My Maggi?" or "The Stolen Proof" later a matter of adding a JSON/TS data file.

### Cards and attributes
Attributes power the "Run the logs" questions (§4.4) and the clue generator (§5).

**Who** (attributes: `technical`, `senior`)
| id | Name | Emoji | technical | senior |
|---|---|---|---|---|
| founder | The Founder | 🧑‍💼 | yes | yes |
| intern | The Intern | 🧑‍🎓 | yes | no |
| tenx | The 10x Engineer | 🧙 | yes | yes |
| pm | The PM | 📋 | no | yes |
| designer | The Designer | 🎨 | no | no |
| dog | The Office Dog | 🐕 | no | no |

**How** (attributes: `keyboard`, `admin`)
| id | Name | Emoji | keyboard | admin |
|---|---|---|---|---|
| rm_rf | `rm -rf /` | 💀 | yes | yes |
| force_push | Force-pushed to main | 🔀 | yes | yes |
| friday_deploy | Friday deploy | 🚀 | yes | no |
| unpaid_bill | Unpaid cloud bill | 💸 | no | yes |
| chai | Spilled chai on the server | ☕ | no | no |
| cable | Tripped over the power cable | 🔌 | no | no |

**Where** (attributes: `upstairs`, `restricted`)
| id | Name | Emoji | upstairs | restricted |
|---|---|---|---|---|
| pantry | Pantry | 🍪 | no | no |
| server_room | Server Room | 🖥️ | no | yes |
| pingpong | Ping-Pong Table | 🏓 | no | no |
| rooftop | Rooftop | 🌆 | yes | yes |
| boardroom | Boardroom | 🪑 | yes | yes |
| nap_pod | Nap Pod | 😴 | yes | no |

**When** (optional category; attributes: `after_hours`, `team_present`)
| id | Name | Emoji | after_hours | team_present |
|---|---|---|---|---|
| standup | During Standup (9:30 AM) | ☀️ | no | yes |
| lunch | Lunch (1 PM) | 🍛 | no | yes |
| rehearsal | Demo Rehearsal (7 PM) | 🎤 | yes | yes |
| deploy_2am | The 2 AM Deploy | 🌙 | yes | no |

---

## 3. Rooms and identity (no accounts)

- **Create room:** generates a 4-letter code from `ABCDEFGHJKMNPQRSTUVWXYZ` (no lookalike letters
  such as O, I or L). Check it against a profanity blocklist and regenerate if it matches. The room URL
  is `/<CODE>` (e.g. `/KXRT`).
- **Join:** type the code on the landing page, or open the link directly.
- **Player identity:** on first visit, generate a random UUID and save it in `localStorage`. The player
  picks a nickname (2–16 chars, trimmed, sanitized, duplicates get a number appended) and an
  avatar (emoji + colour).
- **Reconnect:** if a player refreshes or drops, they get the same seat and hand back when they
  reconnect within 5 minutes.
- **Host:** the room creator. If the host is disconnected for more than 30 s, hosting passes to the
  next connected seated player. The host can kick a player in the lobby.
- **Capacity:** 3–6 seated players. Anyone who joins after the game has started is a **spectator**:
  they see the public log only, never any hand, and they get a seat at the next rematch.
- **Expiry:** rooms are deleted after 30 minutes with no activity.
- **Lobby settings (host only):** case (Postmortem), include When (default on), notebook mode
  (Rookie / Detective, default Rookie), turn timer (30/45/60 s/off, default 45),
  Leaker mode (Phase 3, default off).

---

## 4. Rules (implement exactly)

### 4.1 Setup
1. Use a cryptographically secure RNG on the server. Pick one card per active category as the **answer**.
2. Shuffle the remaining cards and deal them round-robin so every player gets the same number.
   Any leftover cards go **face-up**, visible to everyone (e.g. 18 cards with 4 players gives 4 each and 2 face-up).
3. Each player privately receives their **Slack clue** (Phase 2, §5).
4. The first player is chosen at random, and turns go clockwise in seat order.

### 4.2 Your turn: choose one action
- **Make a theory:** pick one card from each active category.
- **Run the logs** (Phase 2): ask one yes/no attribute question (§4.4).
- **Accuse** (§4.5).

After a theory has been resolved, the active player may **accuse** or **end turn**.
If the turn timer runs out, the turn is skipped.

### 4.3 Disproving a theory
- Go clockwise starting from the player after the one who made the theory. The **first** player holding
  at least one of the named cards must privately show **exactly one** of them.
- The UI shows that player only the valid cards to pick from. If they have only one valid card,
  it is chosen for them. If they don't respond within 30 s, a random valid card is chosen.
- The player who made the theory sees the card. **Everyone else** sees only
  "*Priya showed Arjun a card*". Players who were skipped are also logged ("*Rahul couldn't disprove*"),
  because those are clues too.
- If nobody can disprove it: "*Nobody could disprove it.*"
- Players may name cards from their own hand in a theory (bluffing is allowed).

### 4.4 Run the logs (Phase 2)
Each player can do this **2 times per game**, and it uses up their turn. They pick a question, and the
server answers truthfully and **privately** about the answer:
"Was the culprit technical?", "…senior?", "Did it happen on a keyboard?", "Did it need admin access?",
"Did it happen upstairs?", "Was it in a restricted area?", plus "Was it after hours?" and
"Was the whole team in the office?" when When is enabled. Everyone else sees only
"*Arjun ran the logs.*"

### 4.5 Accusation
- Before confirming, show a modal: "This is final."
- **Correct:** that player wins and the game ends (§4.7).
- **Wrong:** the accused combination is shown to everyone (it's now ruled out). The player is
  **"put on a PIP"** and skips their next 2 turns. They keep disproving theories as normal, and can't
  accuse again until the PIP ends. After **3 wrong accusations** a player can never accuse again
  but stays in the game to disprove theories.
- If every player is locked out, the game ends as "*The case went cold*" and the answer is revealed.

### 4.6 Players leaving
If a seated player is gone for more than 5 minutes mid-game, their hand is turned **face-up for
everyone** (so the case stays solvable) and they're removed from the turn order.
If fewer than 2 players remain, end the game and reveal the answer.

### 4.7 Game over
Reveal screen (§7) → room scoreboard (wins counted across rematches) → **Rematch** button
(same room, new deal, host can change settings).

---

## 5. Slack clues (Phase 2)

At setup, each player privately gets **1 clue** (**2** in 3-player games), written as a chat message
from an in-world sender (`@security-guard`, `@cleaning-crew`, `@ops-bot`, `@cofounder`, …).
Every clue must be **true** about the answer. Clue types:

| Type | Logic | Example copy |
|---|---|---|
| ATTRIBUTE | `answer.where.restricted == false` | "@security-guard: badge logs show nobody entered a restricted area that night." |
| DOUBLE_NO | `answer.who ∉ {A, B}` (same category) | "@cofounder: it wasn't the PM, and it wasn't the Designer." |
| PAIR_NOT | `!(answer.who == A && answer.where == B)` | "@cleaning-crew: if it was the Intern, it wasn't on the Rooftop." |
| IF_THEN | `answer.where != X \|\| answer.when == Y` | "@ops-bot: if it happened in the Server Room, it was during the 2 AM Deploy." |

**How to generate clues:** for each player, list candidate clues from these templates, using cards
**not** in that player's hand. Score each candidate by the share of answers it rules out, among the
answers that player can't already rule out from their own hand and the face-up cards. Keep clues
that rule out **15–45%**, and never a clue that leaves only one possible answer. Where possible,
give different players different clue types. Each clue type has a pure `holds(clue, answer)`
function, which is covered by tests.

Write the copy for each attribute value in the case data file so it reads naturally in the theme.

---

## 6. Detective notebook

- A grid of **cards (rows) × players (columns)** plus an "Answer?" column. Tapping a cell cycles
  through blank → ✗ (doesn't have it) → ✓ (has it) → ? (suspect) → blank.
- **Rookie mode:** automatically marks your own hand, the face-up cards and every card shown to you.
- **Detective mode:** automatically marks only your own hand.
- **Never** fill in conclusions the player hasn't been shown directly. Working those out is the game.
- The notebook lives only in the browser: save it in `localStorage`, keyed by room code + game id,
  so a refresh doesn't erase notes. Rows for ruled-out cards can be collapsed.

---

## 7. Screens and UX

**Mobile-first.** The main use case is a group sitting together, each on their own phone.

1. **Landing page:** the "Wasn't Me" logo (shrugging detective 🤷), the tagline, a **Create room**
   button and a **Join** code input, plus 3 "How to play" bullets. No login, nothing else in the way.
2. **Lobby:** the room code in large type, buttons for copy link, native share (Web Share API) and
   WhatsApp share, a player list with avatars and a host crown, host settings, and **Start**
   (enabled with 3 or more players).
3. **Game screen:**
   - Desktop: your hand and clue(s) on the left; the case board in the middle (one row per category;
     tap one card per row to build a theory), with the action buttons (Make theory / Run the logs
     with uses left / Accuse); the notebook on the right; the event log at the bottom.
     Show whose turn it is and the timer clearly.
   - Mobile: tabs for **Board · Notebook · Log · Hand**, with the action bar pinned to the bottom.
4. **"Disprove this" modal:** shows the theory ("*Arjun's theory: Intern · Force push · Server room · 2 AM*").
   Only valid cards can be tapped. Include a countdown.
5. **Accuse modal**, with a confirmation step and the PIP warning.
6. **Reveal screen:** the hidden cards flip over one at a time, then a fake incident report reading:
   *"**Root cause:** The Intern force-pushed to main from the Server Room during the 2 AM Deploy."*
   Below it, the Hindsight timeline (Phase 2), the scoreboard and **Rematch**.

**Visual style:** a dark "incident dashboard" look with monospace accents, one strong accent
colour and playful copy. Cards are emoji + title in Phase 1 (no illustrations yet).
**Tone:** jokes everywhere, but short. Wrong accusation: "*You've been put on a PIP. Skip 2 turns.*"
Game over: "*Postmortem complete. Blameless? Not quite.*"
Accessibility: colour must never be the only signal, tap targets are 44 px or larger, and it works
from 360 px wide upwards.

---

## 8. Architecture

```
wasnt-me/
  packages/engine/   # pure TypeScript game logic, no network/UI dependencies
  apps/server/       # realtime room server
  apps/web/          # Next.js (App Router) + Tailwind frontend
```
Use a pnpm workspace with TypeScript `strict` everywhere and current stable versions of all dependencies.

### 8.1 Engine (`packages/engine`), the heart of the game
- Plain-data types: `Case`, `Card`, `Settings`, `GameState`, `Action`, `Event`.
- `createGame(settings, players, rng) → GameState`
- `applyAction(state, playerId, action) → { state, events } | { error }`. Pure and deterministic,
  validates **everything** (whose turn it is, game phase, card validity, PIP status, remaining logs
  uses), and covers the whole state machine:
  `LOBBY → TURN → AWAITING_DISPROVE → POST_THEORY → … → GAME_OVER`.
- `viewFor(state, viewerId) → PlayerView`. This is the **only** thing ever sent to a client. It includes
  the viewer's own hand, face-up cards, their own clues, the public log, the private events they're
  entitled to see, and the answer **only once the phase is GAME_OVER**. Spectators get the public view.
- `solver/` (Phase 2): consistency checking for Hindsight and bots (§10).
- The engine knows nothing about how messages are sent, so the server is easy to swap.

### 8.2 Server (`apps/server`)
- **Preferred:** Cloudflare Durable Objects via `partyserver` (server) + `partysocket` (client),
  with **one Durable Object per room code** holding the state in memory.
- **Fallback:** if the Cloudflare setup is blocking progress, use a single Node server with `ws`
  and an in-memory `Map<code, Room>`. Because the engine is transport-agnostic, this swap should be cheap.
- **The server has the final say.** Clients send intents; the server runs `applyAction` and then
  sends each connection **its own** `viewFor` snapshot. Send full snapshots, not diffs (the state is small).
- **Client → server messages:** `join`, `updateSettings`, `kick`, `start`, `makeTheory`, `disprove`,
  `runLogs`, `accuse`, `endTurn`, `vote` (Phase 3), `rematch`.
  **Server → client:** `view`, `error {code, message}`, `toast`.
- Timers (turn timeout, disprove timeout, reconnect grace, room expiry) run on the server.
- Validate and rate-limit every incoming message, and cap message size.

### 8.3 Security rules (non-negotiable)
- No client may ever receive the answer before GAME_OVER, any other player's hand, a card shown to
  someone else, another player's clue, or another player's logs answers.
- Add an automated test for this (§11).

---

## 9. Case data format

A `Case` holds: `id`, `title`, `story`, `categories[]` (each with `id`, `label`, `optional`,
`cards[]`, and `attributes[]` with the yes/no question text and the clue copy for each value),
the reveal-sentence template, and the in-world clue senders. Postmortem lives in
`packages/engine/cases/postmortem.ts`. Adding a case must not require changing engine code.

---

## 10. Solver, Hindsight and bots (Phase 2–3)

**What a player knows:** their own hand, the face-up cards, their own clues, every public event
(who made which theory, who couldn't disprove, who disproved, wrong accusations, hands turned
face-up when players left), the cards shown to them, and their own logs answers.

**Consistency check:** a possible answer **S** is *consistent* for player *p* if there is some way to
deal the unknown cards to the other players (with the correct hand sizes) such that every event in
*p*'s knowledge is satisfied: players who couldn't disprove hold none of the named cards, each
disprover holds at least one of them (or the specific card, if *p* was shown it), and *p*'s clues and
logs answers are true of S. There are at most 6×6×6×4 = 864 possible answers and the deck is small,
so a backtracking search with pruning (most constrained player first) is enough. Run it after the
game, or in a worker, never blocking the room.

**Hindsight (Phase 2):** for each player, find the earliest turn at which exactly 1 possible answer
remained consistent. Show it on the reveal screen:
"*Arjun could have solved it on turn 7 and accused on turn 12.*"
"*Priya solved it the moment it became possible.*"

**Bots (Phase 3):** they fill empty seats so 1–2 friends can still play.
- **Easy bot:** only uses cards shown to it directly.
- **Sharp bot:** uses the full consistency solver, chooses theories that maximise the expected number
  of answers ruled out, and accuses when exactly one possible answer remains.
- Bots are clearly labelled 🤖 and act after a short, human-like delay.

**Leaker mode (Phase 3, 4+ players):** one random player is secretly the Leaker. Twice per game, when
they're required to disprove a theory, they may falsely say they can't. They can't show a fake card.
After the reveal, everyone votes on who the Leaker was.
- **Scoring:** a correct accusation is worth +3; each player who votes for the right person gets +1;
  the Leaker gets +2 if the majority guesses wrong.
- Hindsight shows the lies at the end. The solver must treat Leaker lies as unknown during play.

---

## 11. Testing

- **Engine unit tests (Vitest):**
  - deal sizes and face-up leftovers for 3–6 players, with and without When
  - disprove order and that only valid cards can be chosen
  - timeouts
  - accusation outcomes, PIP, the 3-wrong lockout, the cold case ending
  - a player leaving mid-game
  - rematch
- **Leak test (property-based):** play many random games. At every step, serialize `viewFor` for each
  viewer and assert it contains no card id from another player's hand unless that card is face-up or
  was shown to that viewer, and never the answer before GAME_OVER.
- **Clue tests:** every generated clue `holds` for the answer, falls inside the 15–45% band,
  and never pins down the answer on its own.
- **Solver tests:** small hand-built scenarios with known answers.
- **End-to-end (Playwright):** 3 browser contexts create and join a room and play a scripted game to the
  reveal, then refresh one player mid-game and check they reconnect to the same seat and hand.

---

## 12. Phases

**Phase 1: playable core (stop here and report)**
- rooms, lobby, nicknames and avatars, reconnecting, host handover
- dealing with face-up leftovers; theory → disprove → private reveal; event log
- notebook (Rookie and Detective modes)
- accusation with PIP; reveal screen; rematch with scoreboard
- turn timers; spectators; players leaving
- emoji + text cards; mobile-first UI; engine tests + leak test + one Playwright e2e test
- runs locally with one command (`pnpm dev`), with a README covering setup, scripts and deployment

**Phase 2:** Slack clues, Run the logs, Hindsight replay, animations and sound (muted by default), polish.

**Phase 3:** bots, Leaker mode, more cases ("Who Ate My Maggi?", "The Stolen Proof").

**Not building:** accounts, a database, text chat (the group is talking anyway; emoji reactions at
most), matchmaking with strangers, payments, analytics beyond basic error logging.

---

## 13. Working rules

- **Don't run `git commit` or `git push`.** At the end of each phase, list plain `git add` + `git commit -m "..."`
  commands grouped by feature, covering every changed file, ending with `git push`.
  **No `Co-Authored-By` or any AI attribution in commit messages.**
- Ask before deploying anywhere, buying a domain or adding any paid service.
- Keep the game logic in `packages/engine`. React components must not contain any rules.
- When a rule in this document is ambiguous, choose the simplest reading that keeps the game fair
  and fast, and write the choice down in `DECISIONS.md`.
- **When Phase 1 is done, report:**
  - how to run it
  - test results
  - anything that deviates from this spec
  - known issues
  - the git commands
