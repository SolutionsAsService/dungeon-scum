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

## Where multiplayer goes

The plan for the next big slice: a Node WebSocket server that holds the `GameState`, accepts `Action` messages tagged with the authenticated seat, runs `apply`, and broadcasts `viewFor(state, seat)` to each connection. Reconnect is then "send the seat its view again". Persistence stores `seed` plus the action list (replayable) or periodic snapshots. See the multiplayer item in CONTRIBUTING.md.
