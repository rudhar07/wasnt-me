# Decisions

Where `PROMPT.md` was ambiguous, I chose the simplest reading that keeps the game fair and fast.
Each entry gives the rule as built and, briefly, why.

## Rules

1. **Disproving with a single matching card.** The card is chosen automatically (per spec), but only
   after a random **1.5–4 s** pause. Everyone except the disprover sees the normal 30 s countdown.
   *Why:* an instant reveal would tell the table that the disprover held exactly one of the named cards.

2. **Disprove timeout is always 30 s**, even when the turn timer is off.

3. **Turn timer.** It runs while the active player is choosing an action. It **pauses** while someone
   is disproving. Once the theory is resolved, the active player gets a **fresh full timer** to
   accuse or end the turn. If it runs out, the turn ends. If the timer runs out before any action,
   the turn is skipped.

4. **Absent active player.** If the player whose turn it is has been disconnected for **30 s**
   (counted from the later of the disconnect and the start of the turn), their turn is skipped, even
   with the timer off. *Why:* otherwise an untimed game stalls for up to 5 minutes.

5. **A wrong accusation ends your turn**, and the PIP starts with your next turn.
   The PIP skips your next **2 turns**. Each skip is logged. You can't accuse while on a PIP; this
   follows automatically, since you don't get a turn.

6. **Locked out (3 wrong accusations) = no more turns.** Locked-out players are skipped in the turn
   order but still disprove. "Every player is locked out" (the cold-case ending) means every remaining
   player has 3 wrong accusations; a PIP is temporary and doesn't count.

7. **Bluffing is allowed**: theories may name your own cards. Accusations may too.

8. **Players leaving mid-game (5 min gone).** Their hand is published in the log and on their player
   chip (face-up for everyone). They leave the turn order and the disprove order and are removed from
   the room. If they return, they come back as a spectator and get a seat at the rematch. If they were
   the pending disprover, a random matching card is shown. If they were the active player, their turn
   ends. Fewer than 2 remaining players ends the game ("abandoned"), with no winner and the answer
   revealed.

9. **Hands are never revealed at game over.** Only the answer is. The spec says no client may *ever*
   receive another player's hand. The one exception is players who left, whose hands are face-up by rule.

10. **Wins.** A correct accusation is +1 win on the room scoreboard. The +3/+1/+2 Leaker scoring is Phase 3.

## Rooms

11. **Creating vs joining.** `POST /api/rooms` creates a room. Opening a code that was never
    created shows "Room not found" rather than silently creating it, which catches typos. The first
    person to join a new room becomes host (in practice, the creator).

12. **Rematch** is **host-only** and returns everyone to the **lobby** with the scoreboard kept.
    The host can then change settings and spectators take free seats (in arrival order). The host
    presses Start for the new deal.

13. **Host handover** goes to the next *connected* seated player clockwise after 30 s, or to a
    connected spectator if no seated player is online. The old host doesn't automatically get it back.
    If the host is removed from the room, handover is immediate.

14. **Kick** works in the lobby only. A kicked browser can't rejoin that room.

15. **Lobby departures.** A lobby member who's been disconnected for 5 minutes is removed, which frees
    the seat for a waiting spectator.

16. **Capacity.** 6 seats plus up to 10 spectators (16 members) per room.

17. **Identity.** The `localStorage` UUID is a *secret token*. Other players only ever see a separate
    random public id, so nobody can impersonate anyone from what's on their screen. Two tabs in the
    same browser are the same player.

18. **Nicknames.** Trimmed, invisible/control characters and `<>` stripped, 2–16 characters.
    Duplicates are compared case-insensitively and get " 2", " 3", … (still within 16 characters).
    Names and avatars can only be changed in the lobby.

19. **Expiry.** "Activity" means a connection or a message from a client. After 30 quiet minutes the
    room's storage is deleted and any open sockets are told the room expired.

20. **Persistence.** The room's state is kept in memory, as the spec asks, and **also** snapshotted to
    the Durable Object's own storage after every change. *Why:* if every phone sleeps at once, the
    object can be evicted. The snapshot lets players reconnect within the 5-minute grace period instead
    of losing the game. It's deleted on expiry, so this isn't a database in the spec's sense.

## Notebook

21. **Auto-marks.** In both modes, your own cards get ✓ in your column and ✗ in "Answer?".
    Rookie mode also adds:
    - face-up cards: ✗ in "Answer?"
    - cards of players who left: ✓ in their column and ✗ in "Answer?"
    - cards shown to you: ✓ in the shower's column and ✗ in "Answer?"

    It never fills in deductions such as "couldn't disprove". Your own taps always override auto-marks.
    A row counts as **ruled out** when its "Answer?" cell is ✗, and "Hide ruled-out" collapses those rows.

22. Notebook data is stored in `localStorage` under `wm:notebook:<CODE>:<gameId>`.

## Engine API

23. `applyAction(state, actor, action, ctx)` takes an extra `ctx = { now, rng }`, and `createGame`
    takes `now`. *Why:* time and randomness are injected, so the engine stays pure and deterministic.
    Timeouts and departures are system actions (`timeout`, `skipTurn`, `playerLeft`) applied with the
    `SYSTEM` actor, and the engine rejects them from anyone else.

24. **LOBBY lives in the room.** An engine game starts at `TURN`. The `Phase` type still includes
    `LOBBY` so views can describe the whole lifecycle.

25. **No rules in React.** `availableActions(view)` in the engine decides which buttons are enabled.
    The server re-validates everything anyway.

26. The settings field is called `includeOptional`, not `includeWhen`, so a future case whose
    optional category isn't "When" works without code changes. The lobby labels it from the case data
    ("Include When").

27. **Reveal sentence.** Each card has a `phrase`. Places use natural prepositions ("in the Server
    Room", "on the Rooftop") rather than the spec example's "from the Server Room", so the sentence
    reads well with every How card.

## Phase 2

28. **Clues look like a generic in-world chat** (`#incident-2am`, handles like `@security-guard`), in
    our own style. The word "Slack" never appears in the UI (spec: don't copy Slack's branding).
    The mobile tab is called "Hand & tips", and a "new messages" sheet shows the tips once per game.

29. **Clue generation.** Candidates only mention cards the player doesn't hold and that aren't
    face-up (a clue about a face-up card would be wasted). Each clue rules out 15–45% of the answers
    that player can't already rule out. Together, a player's clues never leave fewer than 2 answers.
    The second clue in a 3-player game must also rule out something new, and must be a different type
    from the first.
    - **Type choice:** the least-used type across the table goes first, with random tie-breaks.
    - **Fallback:** if no candidate is in the band, the closest one is used. This never happened in 480
      test deals.
    - **PAIR_NOT is rare** (~2% of clues): it only rules out one Who×Where-style pair, which is usually
      under 15% of the remaining answers. That's a consequence of the spec's own band.

30. **`holds(clue, answer, caseData)`** takes the case as a third argument, because ATTRIBUTE clues
    look up card attributes there. It's still pure.

31. **Clue copy** comes from the case data. Each category has `clueForms`
    (`is: "it was {ref}"`, `isNot: "it wasn't {ref}"`, …), and each card has a `ref` noun phrase.
    That way all four clue types read naturally, e.g. *"if it happened in the Server Room, it was
    during the 2 AM Deploy."*

32. **Run the logs** is chosen *instead of* a theory, at the start of your turn. It ends your turn
    immediately. The question and the answer are private, and everyone else sees "X ran the logs."
    How many times each player has run the logs is public (it's in the log anyway).

33. **The Rookie notebook doesn't auto-mark from clues or log answers.** Those are deductions, which
    the spec says the notebook must never fill in.

34. **Hindsight** runs on the server after GAME_OVER, one player per deferred step, so it never blocks
    the room. Each player's knowledge is rebuilt from **their own `viewFor`**, so the solver can't use
    anything they didn't know.
    - **Solvable turn:** the global turn number at which exactly one answer first fitted.
    - **"Solved it the moment it became possible":** the correct accusation came on that player's first
      own turn at or after the solvable turn.
    - **Other lines:** an accusation before the answer was provable gets a "bold" line. Players who
      never got to one answer get "never had enough to be sure (N left)".
    - **Leaker lies** (Phase 3) aren't modelled yet.
    - **Cost:** about 60 ms per game on average, 250 ms worst seen (40-turn game, 6 players).

35. **The solver** is checked against brute force: a tiny 9-card case is solved by enumerating every
    possible deal, and the solver must give the same answer set in 300 random scenarios. It's also
    checked for soundness: in real random games, the true answer is never ruled out for anyone.

36. **Sound** is synthesized with the Web Audio API (no files), muted by default, and remembered per
    browser (`wm:sound`). It plays for: your turn, you have to show a card, a card shown to you, a log
    result, your wrong accusation, and win/lose.
    **Animations:** card flips, a "your turn" banner, a shake on a player's chip after a wrong
    accusation, and confetti on a solved case. All respect `prefers-reduced-motion`.

## Phase 3

37. **Bots are room members.**
    - **Lobby:** the host adds them (Easy or Sharp) or removes them. They get 🤖 avatars and names
      like Beep and Boop, and are labelled "easy bot"/"sharp bot".
    - **Never:** a bot never hosts, never disconnects, and never counts as room activity.
    - **Humans gone:** if every human has left a game, it ends ("abandoned") instead of bots playing
      on alone.
    - **Message:** there's a new `addBot` message.

38. **Bots decide only from their own `viewFor`**, exactly like a client, so they can't cheat.
    - **Easy:** uses its hand, face-up cards, cards shown to it and hands of players who left. It
      makes random theories among the still-unseen cards, never runs the logs, and accuses only when
      a single combination remains.
    - **Sharp:** runs the solver and scores every theory by the expected number of answers it would
      rule out. It assumes a disprover shows one of the named cards they hold, uniformly, and it
      handles the "nobody can disprove" case. It runs the logs when a question's expected yes/no split
      beats the best theory, and accuses when exactly one answer remains. When disproving, it prefers
      a card it has already shown that theorist.
    - **Measured:** in tests, no bot ever accused wrongly. One Sharp bot beat two Easy bots in 30/30
      games. Decisions take ≤ ~20 ms.

39. **Bot delays** (human-like, run on server timers): showing a card 1.2–2.8 s, a theory
    2.2–4.8 s, after a theory 0.9–2 s, voting 1.5–4 s.

40. **The Leaker** is picked at random at deal time when Leaker mode is on and there are 4+
    players. With fewer, the setting is quietly ignored, and the lobby says so. Only the Leaker is
    told, privately, at the start.

41. **Lies.**
    - **Limit:** 2 per game, and only when the Leaker actually has to disprove (holds a matching card).
    - **Looks honest:** a lie is the same public event as an honest "couldn't disprove", and others
      see the same 30 s countdown. Then the round carries on to the next player.
    - **No automatic show:** while lies remain, the Leaker always gets a real choice, so a single
      matching card is never shown automatically. Otherwise an instant reveal would give them away.
    - **Timeout:** running out of time shows a real card; it's never an automatic lie.
    - **Same timing:** in Leaker mode a player with none of the cards also gets a public "picking a
      card" step instead of being skipped. Every "couldn't disprove", honest or a lie, goes public at
      a time drawn the same way: 1.5–20 s after they were asked, mostly early (median under 3 s, a
      long tail for cover). A lie sent sooner waits for that time. The Leaker gets 15 s to decide
      whether to pretend; a Leaker with one matching card who doesn't choose has it shown at a time
      drawn the same way between 15 and 20 s, never exactly at 15 s. Bot Leakers decide within the
      window too. Otherwise how long a "can't" took would show who lied.

42. **The vote.**
    - **When:** it opens at game over, for a solved or cold case (not an abandoned one). It closes
      after 60 s, or as soon as every remaining player has voted (bots too; spectators don't vote).
    - **Rules:** you can't vote for yourself, you can change your vote until it closes, and nobody
      sees who voted for whom until then. The Leaker votes too.
    - **Rematch:** waits until the vote has closed.

43. **Scoring.** Solving is +3 in every game. In Leaker mode, each right vote is +1; the Leaker's own
    vote doesn't count. The Leaker gets +2 if fewer than half of the other votes were right; a tie
    gives no bonus. The scoreboard shows points and wins, sorted by points.

44. **Revealing the lies.** After the vote, the log marks the lies and the reveal lists them: turn,
    whose theory, and "they could". It doesn't say which card they held, because hands are never
    revealed.

45. **The solver in Leaker mode.** Unless you are the Leaker, the solver ignores every "couldn't
    disprove" claim, because any of them might be a lie. That's sound (the true answer is never ruled
    out, which is tested with random lies) but a little weaker. Shown cards are always real. Hindsight
    uses the same rule, since nobody knew which claims were lies during play. Hindsight is only sent
    once the vote has closed, because the Leaker's own line (which trusts every claim) would give
    them away.

46. **New cases** are pure data files: `cases/maggi.ts` and `cases/stolen-proof.ts`. Each category's
    attributes are split 3/3 where possible, so clues and log questions stay informative. The report
    title, the label before the reveal sentence, the footnote and the chat channel moved into case
    data too (they were Postmortem text in Phase 2).

47. **The Next.js dev badge is turned off** (`devIndicators: false`) because it covered the action bar
    on phones. Error overlays still show in dev.

## Tooling

## Phase 4: launch-ready

48. **Rate limits** use Workers Rate Limiting bindings, keyed by client IP:
    - 15 new rooms per minute
    - 300 socket connects per minute
    - 30 browser error reports per minute

    Limits are per Cloudflare location and approximate. They're generous on purpose, because a whole
    party often shares one Wi-Fi network (and mobile carriers share IPs). If a binding is missing
    (e.g. an older local setup), nothing is blocked.

49. **Server error logging.** Logs are structured JSON lines on stdout/stderr, which Cloudflare Workers
    Logs collects (observability is on). Every Durable Object handler (connect, message, close, alarm,
    deferred work) is wrapped, so an unexpected error is logged with the room code and the room keeps
    running. There's no third-party error service.

50. **Browser error logging.** Uncaught errors, unhandled promise rejections and React error boundaries
    are POSTed to the room server's `/api/log`.
    - **Limits:** at most 8 reports per page, each field trimmed, and the page path without its query
      string.
    - **Never sent:** names or tokens.
    - **What players see:** friendly error screens at route and root level (they report too).

51. **Phones.** The viewport uses `viewport-fit=cover`. Fixed bars, bottom sheets, toasts and the
    reveal pad themselves with `env(safe-area-inset-*)`, so the iPhone home bar never covers a button.
    Playwright runs every e2e test in WebKit at iPhone 15 size, and all of them pass. Real devices are
    still untested.

52. **Reconnecting.** The socket retries after 0.4 s and backs off to 8 s (partysocket's default waits
    1–5 s at random). It reconnects immediately when the tab becomes visible again or the network comes
    back. An e2e test cuts the socket from the server side and checks it recovers on its own.

53. **CI** (GitHub Actions) runs on pushes to `main` and on pull requests: Node 26, the pnpm version
    pinned in `package.json`, a frozen install, typecheck, unit tests, build, then the Chromium e2e
    tests (Playwright starts the servers itself). Traces are uploaded on failure. The WebKit run stays
    local (`pnpm test:e2e:iphone`) to keep CI fast.

54. **Security headers** on the website: `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY` and a
    restrictive `Permissions-Policy`. There's no CSP yet: Next's inline scripts would need nonces,
    which isn't worth it for v1.

55. **Link previews.** A generated Open Graph image (text and shapes only, so nothing is fetched at
    build time) makes WhatsApp shares look like the game. Room pages are titled "Join room KXRT" and
    marked `noindex`.

56. **Deployment:** the website on Vercel (Root Directory `apps/web`, corepack so pnpm 11 is used) and
    the server on Cloudflare Workers. Once deployed, `ALLOWED_ORIGINS` locks the server to the
    production site, so Vercel preview deployments can't reach it. That's by design.

57. Current stable versions as of building: Next 16.4, React 19.3, Tailwind 4.3, TypeScript 7.0,
    Vitest 5, Playwright 1.65, wrangler 4.166, partyserver 0.5. `next build` works with TypeScript 7.
58. The Node `ws` fallback server was **not** needed: Durable Objects run locally under `wrangler dev`.
    `RoomCore` is transport-agnostic, so a `ws` adapter would only need to forward connect, message,
    close and alarm events.
59. No ESLint config. Strict `tsc` runs in every package via `pnpm typecheck`.

## Admin dashboard

60. **Storage is Cloudflare D1** (`wasnt-me-db`). The spec ruled out "a database" for the game
    itself, and the game still doesn't use one. D1 only holds admin data: grouped errors, feedback
    and usage events. Writes happen in the background (`waitUntil`), so they never slow a game down.

61. **Nothing personal is stored.** No player names, no tokens, and page paths without query
    strings. Feedback keeps the room code (so a report can be matched to a game) and the browser's
    user agent.

62. **Errors are grouped by a fingerprint** of source, kind, message and path. Numbers, long ids and
    room codes are normalised away first, so the same bug in different rooms is one row with a
    count. A resolved bug reopens automatically if it happens again.

63. **Access is one admin password**, stored as a Cloudflare secret (`ADMIN_PASSWORD`) and compared
    in constant time. Failed attempts are rate-limited (10 per minute per IP). The browser keeps it
    for the tab session only (`sessionStorage`). If the secret isn't set, the admin API is off.

64. **Feedback** is rate-limited to 5 per minute per IP and needs at least 3 characters. The rating
    is optional. The button is on the landing page, the lobby, the in-game top bar (💬) and the
    reveal screen.

65. **Stats come from three events:** room created, game started and game over (reason, turns,
    length, whether a bot won). "Games per day" uses rolling 24-hour buckets over the last 14 days.


## Learning aids

66. **Guided notebook** (a third Notebook mode, for first games). Built only from the player's own
    view with the engine's solver, so it never knows more than they could. It marks every card a
    player is known to hold or not hold (passes, cards shown, a showing that only one card can
    explain, a card nobody else can hold, a hand that's fully known) and rules cards in or out of
    Answer? from everything known (tips and log answers included), with a short reason under each
    row. Each player can switch it off from the notebook (remembered per browser), which falls back
    to Rookie. In Leaker mode passes prove nothing, as for the solver.

67. **Ticking who holds a card crosses it out of Answer?** in every mode, unless the player marked
    that Answer? box themselves. Unticking takes the cross back; a cross the player has since set
    by hand stays.

68. **Tip level** (Easy, Medium, Hard), a lobby setting. Hard is the deal as it was (tips to work out,
    cards named by riddles). Medium names cards outright (`plain` on the clue). Easy also leads with
    direct cross-offs and lets a tip rule out 15–40% of answers. Every level keeps the same guards: a
    tip is true, never pins the answer down and never gives a category away. New rooms default to
    Medium; older rooms without the field deal Hard.

69. **Room chat.** Anyone in the room (players and spectators, not bots) can post. Messages are
    cleaned like names (no control characters or angle brackets, whitespace collapsed), at most 280
    characters, 5 at once then one per 1.2 s. The room keeps the last 80 in its snapshot and sends
    them to anyone who joins; new ones go out as their own `chat` message, not in the room view.

70. **Handing over host.** The host can make any other person in the room host (`makeHost`), in the
    lobby or mid-game. Bots can't host.

71. **Fonts.** The typewriter face is Courier Prime (it was Special Elite, whose distressed strokes
    smudged at small sizes) and the handwriting is Kalam (it was Caveat, thin and narrow). The link
    preview image still uses Special Elite. Feedback buttons use a megaphone, since the chat bubble
    is now the room chat's.
