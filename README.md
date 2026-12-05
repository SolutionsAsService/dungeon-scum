# DUNGEON SCUM

A funny, chaotic, community-built **multiplayer fantasy dungeon card game** for the browser. Open the door, beat the monster, loot the room, betray your friends. First to **Level 10** wins, and the last level has to be won by beating a monster.

Dungeon Scum is **open source and built in the open**. The game is original (its own cards, rules and world), and anyone can add monsters, curses, items, art, rules, bots or netcode. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Play

Needs Node 22.18 or newer. No install step and no dependencies.

```bash
git clone https://github.com/SolutionsAsService/dungeon-scum
cd dungeon-scum
npm start
```

Open <http://localhost:5173>. **Solo tab:** you sit at a table with 1 to 5 bots (Greedy Goblin, Backstabber, Honorable Knight) and play a full game: doors, combat, equipment, races and classes, temporary alliances, curses, escapes, charity, and victory at Level 10 (or Level 7 in Quick Crawl).

**Online tab:** quick match with strangers, or create a table and send friends the room code or invite link (`?room=ABCD`). Fill empty seats with bots, watch as a spectator, rematch, and rejoin after a dropped connection (your seat token lives in the browser). A 45 second turn timer hands an idle seat to autopilot so the table never stalls. Match history is at `/api/history`, open tables at `/api/rooms`.

```bash
npm test                  # engine, catalog and multiplayer hub tests
npm run simulate -- 100 4 # 100 bot-only games, 4 players
npm run catalog           # regenerate docs/CARD_CATALOG.md
```

## What is in the slice, and what is not

| Done | Not yet (up for grabs) |
| --- | --- |
| Deterministic, seeded rules engine, server-authoritative by design | Accounts and persistent profiles, ranked play, chat and emotes |
| Full turn loop: door, look for trouble, loot, charity | Match history survives restarts, skill-based matchmaking |
| Combat with a shown strength sum, helpers and bribes, sabotage window, escape rolls and Bad Stuff | Events and special encounters, secret objectives, counter cards |
| 67 monsters, 111 items, 54 curses, 42 action cards, 31 events, 10 races, 8 classes (every master-prompt card target met) | The rest of the card list (see [CARD_CATALOG](docs/CARD_CATALOG.md)) |
| Hidden information: each seat only receives `viewFor(state, seat)` | Hand-made card art, music, drag and drop |
| 3 bot personalities that use the same engine rules as a human | 2 more personalities, game modes (Chaos, Custom, Solo) |
| Cartoon table, procedural card doodles, comic reaction bursts, synthesized sound, Quick Crawl mode (Level 7, +1 level per win) |
| 38 tests, a bot simulator, CI | A balance pass (see [GAME_BALANCE](docs/GAME_BALANCE.md)) |

The long-term plan follows [master-prompt.mdx](master-prompt.mdx). Docs: [GAME_RULES](docs/GAME_RULES.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) · [DEVELOPMENT](docs/DEVELOPMENT.md) · [CARD_CATALOG](docs/CARD_CATALOG.md) · [GAME_BALANCE](docs/GAME_BALANCE.md).

## Licence

MIT. See [LICENSE](LICENSE).
