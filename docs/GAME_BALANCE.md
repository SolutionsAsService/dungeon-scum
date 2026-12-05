# Game balance

Measured with `npm run simulate`. Bots play full games against each other; numbers will move whenever cards change, so re-run before and after your PR.

## First slice (300 games, 4 players: Greedy Goblin, Backstabber, Honorable Knight, Greedy Goblin)

| Seat | Bot | Wins |
| --- | --- | --- |
| p1 | Greedy Goblin | 49% |
| p2 | Backstabber | 19% |
| p3 | Honorable Knight | 10% |
| p4 | Greedy Goblin | 22% |

Average length: about 96 turns in total (roughly 24 rounds), which is too long. Other player counts, 150 games each: 2 players about 55 turns, 3 players about 65 turns.

## Known problems (good first balance tasks)

- **First seat wins about half the games** at 4 players. Ideas: the last seat draws an extra treasure, or the first player skips looting on turn 1.
- **Greedy wins most, Honorable Knight least.** Helping for a small price is too weak, and demanding the whole treasure is too strong. Helpers' prices may need a sliding scale or a cap.
- **Games are long.** Monsters give 1 level at the low end and too few tiers of reward; levels 6 to 9 feel like a plateau. Consider more 2-level monsters, or a Quick Crawl mode that ends at Level 7.
- **Bots rarely win by out-fighting anyone.** Most of their levels come from beating weak monsters. Stronger bots need better item and risk evaluation.
- **Only 18 monsters, 2 copies each.** The same dozen fights repeat. More cards is the best balance tool.

## Rules of thumb for new cards

- A monster of level L should be beatable by a typical level-L hero with 2 or 3 items. Trait bonuses are worth about +2 to +3.
- Rarity means *special mechanics*, not bigger numbers.
- Every curse should have a way out: it expires, or a Bless Your Bits cleanses it.
- A card that lets someone reach Level 10 without a fight is not allowed.
