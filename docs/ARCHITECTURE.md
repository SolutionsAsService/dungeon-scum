# Architecture

```
engine/   pure TypeScript rules. No DOM, no I/O, no Math.random, no clock.
  types.ts   data model: cards, players, combat, actions
  cards.ts   the card catalogue (plain data)
  rules.ts   pure calculations: strength sums, escape target, equip legality
  game.ts    createGame(), apply(state, action) -> state, awaiting(), viewFor()
  ai.ts      bot personalities; they test ideas by calling apply() on a copy
web/      browser table (no framework, no build step)
server.mjs  dev server: static files and on-the-fly TypeScript type stripping
scripts/   simulate.ts (bot-only games), gen-catalog.ts
test/      node:test suites
```

## Principles

1. **The engine owns the truth.** `apply(state, action)` validates every action, returns a new state (or a refusal with a reason) and never mutates its input. The client never decides combat outcomes, draws, rewards or victory.
2. **Deterministic.** All randomness comes from a seeded generator stored in the state (`seed`, `rng`). The same seed and the same actions always give the same game. This makes replays, bug reports and fair tests possible.
3. **Hidden information is filtered at the boundary.** `viewFor(state, playerId)` returns what that seat may see: their own hand, everyone else's hand *count*, deck sizes, never the decks or the RNG. The browser UI renders from `viewFor`, so the slice already behaves as it would over a network.
4. **Cards are data.** Monsters, curses and items are plain objects. A new card that reuses an existing trait or effect needs no engine change. A new *kind* of effect is one union member in `types.ts` plus one `case` in `rules.ts` or `game.ts`.
5. **Bots are ordinary clients.** They pick an `Action` and the engine accepts or refuses it like any other.
6. **No build step for the slice.** Node 22.18+ strips types, and `server.mjs` does the same for the browser. Only erasable TypeScript is allowed (no `enum`, no parameter properties, no `namespace`).

## State machine

```
door --openDoor--> postDoor --lootRoom--> charity --endTurn--> door (next player)
  \                   \
   monster             lookForTrouble
      \                 /
       combat: fight --ready--> response --all pass--> win ---------> charity
                                                  \--> lose --> flee --rollEscape--> charity
over (someone reached Level 10 in combat)
```

`awaiting(state)` lists the seats the engine is waiting for. Outside the response window that is only the active player; inside it, everyone who has not passed.

## Multiplayer

```
browser  <--JSON over WebSocket-->  server.mjs  -->  server/ws.ts (RFC 6455 frames)  -->  server/hub.ts  -->  engine
```

- `server/hub.ts` is transport-free. A connection is anything with `send(string)` and `close()`; timers are injected. `test/hub.test.ts` drives it with fake connections and a fake clock.
- The hub holds the `GameState`. A client only ever sends `{t:'action', action}`; the hub checks the action's `player` is the sender's seat, runs `apply`, and sends every connection `viewFor(state, seat)`. Opponents' hands, decks and the RNG never leave the server.
- **Messages in:** `hello{name,token?}`, `create{winLevel,bots,public}`, `join{code}`, `quick`, `rooms`, `history`, `ready`, `addBot`, `removeBot`, `mode`, `visibility`, `start`, `action`, `rematch`, `leave`. **Out:** `welcome{token}`, `room`, `view`, `rooms`, `history`, `refused`, `error`, `left`.
- **Reconnect:** `hello` with the stored token re-attaches the session to its seat and resends room and view.
- **Bots and absent players:** after every action the hub lets bot seats (and seats whose human is offline) act through `engine/ai.ts` until a connected human is needed.
- **Turn timer:** when a human is awaited, a turn timer (45 s) is armed. On expiry autopilot plays that seat once and the log says so.
- **Leaving mid-game** hands that hero to a bot; the host moves to the next human. Empty rooms are deleted.
- **Spectators** join a started or full room, get a view with no hand, and cannot act.
- Match results go into an in-memory history (lost on restart). Persistence, accounts and ranked play are open for contributors: store `seed` plus the action list (replayable), or snapshots.
- Known limits: one process, no rate limiting, no authentication beyond the seat token. Put it behind a reverse proxy that terminates TLS before exposing it.
