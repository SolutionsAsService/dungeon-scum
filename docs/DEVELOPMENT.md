# Development

```bash
npm start                    # play at http://localhost:5173
npm test                     # rules and catalogue tests
npm run simulate -- 100 4    # bot-only games: 100 games, 4 players
npm run catalog              # regenerate docs/CARD_CATALOG.md after changing cards
```

Node 22.18 or newer. There is nothing to install.

## Add a monster (the easiest contribution)

Open `engine/cards.ts`, copy a line in `MONSTERS`, change it:

```ts
monster('goblin-adjuster', 'Goblin Insurance Adjuster', 4, /*levels*/ 1, /*treasures*/ 1,
  ['goblinoid'],
  [{ type: 'vsRace', race: 'goblin', n: -3 }, { type: 'fleeTax', gold: 2 }],
  { type: 'loseItems', n: 1 },
  'Rules text shown on the card.', 'Flavor text: be funny.', 'common'),
```

Traits (`MonsterTrait`) and Bad Stuff (`BadStuff`) you can already use are in `engine/types.ts`. Then `npm test && npm run catalog`.

## Add a mechanic

1. Add the union member in `engine/types.ts`.
2. Handle it in `engine/rules.ts` (strength and escape maths) or `engine/game.ts` (state changes).
3. Add a card that uses it in `engine/cards.ts`.
4. Add a test in `test/engine.test.ts` that builds the situation by hand and asserts the outcome.
5. Describe it in `docs/GAME_RULES.md`.

## Add card art

Put an SVG at `web/art/<card-id>.svg` (card ids are in `docs/CARD_CATALOG.md` / `engine/cards.ts`) and list the id in `web/art/manifest.json`. Until it exists a card shows a glyph. Art rules are in CONTRIBUTING.md.

## Add a bot personality

`engine/ai.ts` has `PERSONALITIES`: three numbers (`greed`, `mischief`, `courage`). Add one, run `npm run simulate`, and check the win rates in `docs/GAME_BALANCE.md` do not get worse.

## Tests

Tests build a state by hand (`createGame`, then overwrite hands and equipment) and call `apply`. Every refusal path should have a test, because "the engine says no" is a feature. Bot games in `test/engine.test.ts` double as a fuzzer: if a bot makes an illegal move the suite fails.
