# Game rules (first slice)

These rules describe what the engine does today. If the engine and this page disagree, that is a bug in one of them: please open an issue.

## Goal

Be the first to reach **Level 10**. Levels 1 to 9 can be gained by beating monsters, Lucky Day Level Up cards, or buying a level (6 gold). **Level 10 can only be won by beating a monster.** Nobody is ever eliminated.

## Modes

- **Standard Dungeon**: first to Level 10.
- **Quick Crawl**: first to Level 7, and every combat win gives one extra level. About 45 turns instead of 80 in bot games.

## Setup

2 to 6 players, everyone at Level 1 with no race, no class and 0 gold. Each player is dealt 3 Door cards and 2 Treasure cards. Hand limit is 5 (Dwarves hold 6).

## Decks

- **Door deck**: monsters, curses, race cards, class cards.
- **Treasure deck**: items, action cards, gold. Gold is banked the moment it is drawn.

## A turn

1. **Open the door.** Draw a Door card. A *monster* starts a fight. A *curse* hits you straight away. A *race* or *class* goes to your hand.
2. **Look for trouble** (only if you did not fight): play a monster from your hand and fight it.
3. **Loot the room** (only if you did not fight): draw a second Door card into your hand.
4. **Charity.** If you hold more than the hand limit, give the extra cards to the lowest-level other player. If you are the lowest, discard them. Then end your turn.

Before the fight, and again after it, you may **equip** items, **change race or class**, and **buy a level** (6 gold, never to Level 10). You cannot change gear during a fight.

## Combat

**Strength** is shown as a sum of lines: your level, race, class, each item, active effects, and any cards played. Both sides' sums are on screen the whole time.

1. The monster is revealed. Its traits apply immediately.
2. **Fight stage.** The hero (and a helper) may play boost cards. Other players may **offer help**: they ask for 0 up to all of the fight's treasure as a price. The hero accepts or declines. One helper per fight. A helper adds their full strength; the hero takes the levels; the helper takes the treasure they asked for.
3. The hero says **Ready**. This opens the **response window**: everyone, in turn, may play cards (curses on the hero, extra monsters from their hand, monster boosts, boosts for the hero) or pass. Any play reopens the window for everybody else. When everyone has passed in a row, the fight resolves.
4. **The hero must be strictly stronger. Ties go to the dungeon.**
5. **Win:** gain the monster's levels, draw its treasure (minus the helper's cut).
6. **Lose:** the hero must **flee**. Roll a d6. You need `5` plus the monsters' escape penalties, minus your escape bonuses (race, class, items, cards). A 1 always fails and a 6 always works. Some monsters charge gold to flee, win or lose. If you are caught, every monster's **Bad Stuff** happens to you. You never drop below Level 1.

## Cards

- **Items** go in slots: one weapon set (two hands: a one-handed weapon uses one, a two-hander uses both), one armor, one head, one feet, two trinkets. Equipping into a full slot swaps the old item back to your hand. Some races cannot use items with certain tags (see below).
- **Curses** are played from your hand on another player at any time. Timed and persistent curses wear off after the stated number of the victim's own turns, or sooner if cleansed.
- **Action cards** change a fight (`combat`), an escape roll (`flee`), your curses (`cleanse`), another player's hand (`steal`) or your level (`level`).

## Races and classes

| Race | Rules |
| --- | --- |
| Human | +1 to escape rolls |
| Dwarf | +1 per metal item (max 2), hand limit 6 |
| Orc | +2 strength, -1 escape, cannot use magic items |
| Goblin | +2 escape, cannot use big items |
| Fairy | +2 escape, +1 per magic item (max 2), cannot touch metal |

| Class | Rules |
| --- | --- |
| Warrior | +2 while wielding any weapon |
| Wizard | +1 per magic item (max 3) |
| Thief | +3 to escape rolls |
| Cleric | +3 against undead |
| Bard | +1 strength, and a helper adds +1 more |

## Resolution order

Everything is resolved by `apply(state, action)` in [`engine/game.ts`](../engine/game.ts), one action at a time, in the order played. There is no hidden stack: a card takes effect when it is played. The response window is the only place where order matters between players, and it is strictly turn-ordered by seat.
