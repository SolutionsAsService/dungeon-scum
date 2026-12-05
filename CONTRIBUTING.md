# Contributing to Dungeon Scum

Dungeon Scum is meant to be **built by its players**. The first slice is playable, and the rest of the game (cards, art, sound, bots, multiplayer) is deliberately left for the community. You do not need to be a programmer: a funny monster idea is a real contribution.

Read [README.md](README.md) first, then play a game with `npm start`. Everything you need to run the project is Node 22.18+; there is nothing to install.

## Where to start

| If you like... | Do this | Skill needed |
| --- | --- | --- |
| Writing jokes | Write monsters, curses, items and action cards ([how](docs/DEVELOPMENT.md#add-a-monster-the-easiest-contribution), [card list](docs/CARD_CATALOG.md)). The milestone needs 12 more monsters, 30 more items, 11 more curses and 6 more action cards. | Edit one file |
| Drawing | Make card art (SVG) in the style below. | SVG or vector art |
| Rules design | Propose and balance mechanics: events, counter cards, secret objectives, Quick Crawl and Chaos modes. | Reading the rules |
| Testing | Play, find confusing or broken moments, open an issue with the seed (shown in the top bar) and what happened. | None |
| Bots | New personalities, or smarter play, in `engine/ai.ts`. Measure with `npm run simulate`. | TypeScript |
| UI | Animations, drag and drop, hover previews, accessibility, mobile layout. | HTML, CSS, TypeScript |
| Sound | Playful card, combat and tavern sounds that are CC0 or your own. | Audio |
| Multiplayer | Rooms, reconnect, timers and spectators exist (`server/`). Next: persistence, accounts, rate limiting, chat, ranked play, a hosted instance. See [ARCHITECTURE](docs/ARCHITECTURE.md#multiplayer). | Node, networking |
| Docs | Keep `docs/` accurate and clear. | Writing |

Big items (persistence, accounts, new modes) should start as an issue so we agree on the approach before you build. Cards, fixes and docs can go straight to a pull request.

## What makes a good Dungeon Scum card

- **Funny first.** The name, the rules text and the flavor line should each make a friend snort. Bureaucracy, small-print and mundane problems in a fantasy dungeon are the house style (the Tax Collector, the Undead Landlord, Sword of Questionable Sharpness).
- **A mechanic, not just a number.** A monster should do something different (a trait, a fleeing tax, a hatred of one class), not only be stronger.
- **Rarity is about special rules**, not bigger numbers.
- **No dead ends.** Every curse expires or can be cleansed. Nobody is eliminated.
- **No instant wins.** Level 10 must be won by beating a monster.
- **Original.** Do not copy cards, names or art from any commercial or existing card game, and do not use trademarks. If a card feels like somebody else's, change it.

Fill in the *Card idea* issue template if you only have the idea; send the code if you have that too.

## Art guide

Art lives in `web/art/<card-id>.svg` and is listed in `web/art/manifest.json`.

- Original work only. By submitting art you confirm you made it (or it is CC0) and that it may be shared under the MIT licence of this repository.
- **No AI-generated art** unless you made substantial original changes and say so in the pull request. The goal is cards with an identifiable personality, not generic fantasy.
- Style: silly Saturday-morning cartoon. Thick ink outlines (`#1b1230`, 3px strokes), flat saturated colour, googly eyes welcome, one readable silhouette per card, a joke in every drawing. Not a poker table, not a serious fantasy painting. Cards already have procedural doodles (`web/art.ts`); hand-made art replaces them per card.
- Size: SVG, 4:3 landscape (`viewBox="0 0 400 300"`), under 50 KB, no embedded fonts or external links, no raster images.

## Making a change

1. Fork the repo and branch from `main`: `git checkout -b card/dire-hamster` or `fix/short-description`.
2. Keep the change focused on one thing and match the style of the surrounding code. The engine uses only *erasable* TypeScript (no `enum`, no parameter properties) so it runs without a build step.
3. Run what you changed:
   ```bash
   npm test                   # must pass
   npm run simulate -- 40 4   # bots must still finish every game
   npm run catalog            # if you touched cards
   npm start                  # and actually play it
   ```
4. Write a clear commit message in the imperative: `Add Cave Troll Sommelier monster`.
5. Open a pull request that says what changed and why, and link the issue it closes. For rules changes, include the before/after from `npm run simulate`.

## Pull request checklist

- [ ] The change does one thing and the description explains it.
- [ ] `npm test` passes, and new rules have a test (every refusal path counts).
- [ ] `docs/GAME_RULES.md` is updated if a rule changed; `npm run catalog` was run if cards changed.
- [ ] New cards have a name, rules text and flavor line, and are original.
- [ ] The engine stays deterministic: no `Math.random`, `Date.now` or I/O in `engine/`.
- [ ] No secrets, API keys or personal data are committed.

## Engine rules of the road

- The engine is the single source of truth. The browser must never decide combat results, draws, rewards or victory.
- `apply()` never mutates its input; refusals return an error message a player can read.
- Anything a seat should not see goes through `viewFor()`.
- Bots may only do what a human could do: they pick an `Action` and the engine validates it.

## Deciding things

Dungeon Scum is community-developed with a maintainer for the final call. Anyone can propose; discuss in an issue; the maintainer merges when it fits the pillars above and keeps the game fun, readable and fair. Disagreements about taste are settled by playing it: bring a seed.

## Conduct

Be kind and constructive. Critique code and cards, not people. A joke at a monster's expense is fine; a joke at a contributor's is not. Harassment of any kind is not tolerated.

## Licence

By contributing, you agree that your contributions (code, cards, text and art) are licensed under the MIT License of this repository (see [LICENSE](LICENSE)).
