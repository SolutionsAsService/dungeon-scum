// Card catalogue hub. The cards themselves live in engine/catalog/ (one file per card type);
// races and classes are defined here because their rules are in rules.ts.
import type { Card, ClassCard, ClassId, GoldCard, RaceCard, RaceId, Rarity, Tag } from './types.ts';
import type { Def } from './make.ts';
import { ACTIONS } from './catalog/actions.ts';
import { CURSES } from './catalog/curses.ts';
import { EVENTS } from './catalog/events.ts';
import { ITEMS } from './catalog/items.ts';
import { MONSTERS } from './catalog/monsters.ts';

export { ACTIONS, CURSES, EVENTS, ITEMS, MONSTERS };

export const RACES: Record<RaceId, { name: string; text: string; flee: number; handBonus: number; forbids: Tag[] }> = {
  human: { name: 'Human', text: 'Adaptable: +1 to escape rolls.', flee: 1, handBonus: 0, forbids: [] },
  elf: { name: 'Elf', text: '+1 strength, +1 to escape. Cannot use big items (too undignified).', flee: 1, handBonus: 0, forbids: ['big'] },
  dwarf: { name: 'Dwarf', text: '+1 per metal item (max 2). Holds 6 cards.', flee: 0, handBonus: 1, forbids: [] },
  orc: { name: 'Orc', text: '+2 strength, -1 to escape. Cannot use magic items.', flee: -1, handBonus: 0, forbids: ['magic'] },
  goblin: { name: 'Goblin', text: '+2 to escape rolls. Cannot use big items.', flee: 2, handBonus: 0, forbids: ['big'] },
  halfling: { name: 'Halfling', text: '+3 to escape, -1 strength. Cannot use big items. Second breakfast is a lifestyle.', flee: 3, handBonus: 0, forbids: ['big'] },
  undead: { name: 'Undead', text: '+1 strength. Holy items burn it.', flee: 0, handBonus: 0, forbids: ['holy'] },
  dragonkin: { name: 'Dragonkin', text: '+2 strength, -2 to escape, holds only 4 cards (tiny claws).', flee: -2, handBonus: -1, forbids: [] },
  kobold: { name: 'Kobold', text: '+2 to escape, +2 strength while wearing 3 or more items. Cannot use big items.', flee: 2, handBonus: 0, forbids: ['big'] },
  fairy: { name: 'Fairy', text: '+2 to escape, +1 per magic item (max 2). Cannot touch metal.', flee: 2, handBonus: 0, forbids: ['metal'] },
};

export const CLASSES: Record<ClassId, { name: string; text: string }> = {
  warrior: { name: 'Warrior', text: '+2 strength while wielding any weapon.' },
  wizard: { name: 'Wizard', text: '+1 per magic item (max 3).' },
  thief: { name: 'Thief', text: '+3 to escape rolls.' },
  cleric: { name: 'Cleric', text: '+3 strength against undead.' },
  bard: { name: 'Bard', text: '+1 strength, and every helper adds +1 more.' },
  paladin: { name: 'Paladin', text: '+1 per armor or headgear item (max 2), +2 against undead.' },
  alchemist: { name: 'Alchemist', text: '+1 per action card in your hand (max 2): potions, mostly.' },
  necromancer: { name: 'Necromancer', text: '+2 against undead, +1 per curse on you (max 3). Feeds on misery.' },
};

export const RACE_CARDS: Def<RaceCard>[] = (Object.keys(RACES) as RaceId[]).map((race) => ({
  kind: 'race' as const, deck: 'door' as const, id: `race-${race}`, name: RACES[race].name, race, text: RACES[race].text, flavor: 'Born this way. Mostly.', rarity: 'common' as Rarity,
}));
export const CLASS_CARDS: Def<ClassCard>[] = (Object.keys(CLASSES) as ClassId[]).map((cls) => ({
  kind: 'class' as const, deck: 'door' as const, id: `class-${cls}`, name: CLASSES[cls].name, cls, text: CLASSES[cls].text, flavor: 'Certified by a guild that may not exist.', rarity: 'common' as Rarity,
}));



export const GOLD: Def<GoldCard>[] = [
  { kind: 'gold', deck: 'treasure', id: 'gold-3', name: 'Pile of Coins', amount: 3, text: 'Gain 3 gold when drawn.', flavor: 'Mostly accurate coins.', rarity: 'common' },
  { kind: 'gold', deck: 'treasure', id: 'gold-5', name: 'Lost Coin Purse', amount: 5, text: 'Gain 5 gold when drawn.', flavor: 'Whoever lost it should have kept a closer eye on the goblins.', rarity: 'uncommon' },
];

/** Copies in the deck by rarity: everyday cards turn up twice, special ones once. */
export const COPIES_BY_RARITY: Record<Rarity, number> = { common: 2, uncommon: 1, rare: 1, epic: 1, legendary: 1, cursed: 1 };
export const GOLD_COPIES = 3;

function expand(defs: Def<Card>[], copies: (d: Def<Card>) => number): Card[] {
  const out: Card[] = [];
  for (const d of defs) for (let i = 0; i < copies(d); i++) out.push({ ...(d as object), uid: `${d.id}#${i + 1}` } as Card);
  return out;
}
const byRarity = (d: Def<Card>) => COPIES_BY_RARITY[d.rarity];

export function buildDoorDeck(): Card[] {
  return [...expand(MONSTERS, byRarity), ...expand(CURSES, byRarity), ...expand(EVENTS, byRarity), ...expand(RACE_CARDS, () => 1), ...expand(CLASS_CARDS, () => 1)];
}
export function buildTreasureDeck(): Card[] {
  return [...expand(ITEMS, byRarity), ...expand(ACTIONS, byRarity), ...expand(GOLD, () => GOLD_COPIES)];
}
