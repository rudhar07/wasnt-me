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

## Phase 2/3 placeholders

28. `runLogs` and `vote` messages are accepted by the protocol but answer `NOT_IMPLEMENTED`. The Run
    the logs button and the clues panel are hidden, and Leaker mode shows as a disabled toggle.

## Tooling

29. Current stable versions as of building: Next 16.4, React 19.3, Tailwind 4.3, TypeScript 7.0,
    Vitest 5, Playwright 1.65, wrangler 4.166, partyserver 0.5. `next build` works with TypeScript 7.
30. The Node `ws` fallback server was **not** needed: Durable Objects run locally under `wrangler dev`.
    `RoomCore` is transport-agnostic, so a `ws` adapter would only need to forward connect, message,
    close and alarm events.
31. No ESLint config. Strict `tsc` runs in every package via `pnpm typecheck`.
