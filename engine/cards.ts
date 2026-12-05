// Card catalogue for the first slice. To add a card, add one line to the matching list below.
// Every entry is plain data; rules for traits and effects live in rules.ts / game.ts.
import type { Card, MonsterCard, CurseCard, RaceCard, ClassCard, ItemCard, ActionCard, GoldCard, RaceId, ClassId, Rarity, Tag, MonsterTrait, BadStuff, CurseEffect, Slot, ActionEffect } from './types.ts';

type Def<T> = Omit<T, 'uid'>;

export const RACES: Record<RaceId, { name: string; text: string; flee: number; handBonus: number; forbids: Tag[] }> = {
  human: { name: 'Human', text: 'Adaptable: +1 to escape rolls.', flee: 1, handBonus: 0, forbids: [] },
  dwarf: { name: 'Dwarf', text: '+1 per metal item (max 2). Holds 6 cards.', flee: 0, handBonus: 1, forbids: [] },
  orc: { name: 'Orc', text: '+2 strength, -1 to escape. Cannot use magic items.', flee: -1, handBonus: 0, forbids: ['magic'] },
  goblin: { name: 'Goblin', text: '+2 to escape rolls. Cannot use big items.', flee: 2, handBonus: 0, forbids: ['big'] },
  fairy: { name: 'Fairy', text: '+2 to escape, +1 per magic item (max 2). Cannot touch metal.', flee: 2, handBonus: 0, forbids: ['metal'] },
};

export const CLASSES: Record<ClassId, { name: string; text: string }> = {
  warrior: { name: 'Warrior', text: '+2 strength while wielding any weapon.' },
  wizard: { name: 'Wizard', text: '+1 per magic item (max 3).' },
  thief: { name: 'Thief', text: '+3 to escape rolls.' },
  cleric: { name: 'Cleric', text: '+3 strength against undead.' },
  bard: { name: 'Bard', text: '+1 strength, and every helper adds +1 more.' },
};

function monster(id: string, name: string, level: number, rewardLevels: number, rewardTreasures: number, tags: Tag[], traits: MonsterTrait[], badStuff: BadStuff, text: string, flavor: string, rarity: Rarity = 'common'): Def<MonsterCard> {
  return { kind: 'monster', deck: 'door', id, name, level, rewardLevels, rewardTreasures, tags, traits, badStuff, text, flavor, rarity };
}
function curse(id: string, name: string, effect: CurseEffect, text: string, flavor: string): Def<CurseCard> {
  return { kind: 'curse', deck: 'door', id, name, effect, text, flavor, rarity: 'cursed' };
}
function item(id: string, name: string, slot: Slot, bonus: number, extra: { tags?: Tag[]; flee?: number; hands?: number; rarity?: Rarity }, text: string, flavor: string): Def<ItemCard> {
  return { kind: 'item', deck: 'treasure', id, name, slot, bonus, fleeBonus: extra.flee ?? 0, hands: slot === 'weapon' ? extra.hands ?? 1 : 0, tags: extra.tags ?? [], text, flavor, rarity: extra.rarity ?? 'common' };
}
function action(id: string, name: string, effect: ActionEffect, text: string, flavor: string, rarity: Rarity = 'common'): Def<ActionCard> {
  return { kind: 'action', deck: 'treasure', id, name, effect, text, flavor, rarity };
}

// ---- Monsters (copies: 2 each in the deck) ----------------------------------------------------
export const MONSTERS: Def<MonsterCard>[] = [
  monster('gelatinous-intern', 'Gelatinous Intern', 1, 1, 1, ['beast'], [], { type: 'loseGold', n: 2 }, 'Bad Stuff: lose 2 gold.', 'Unpaid, unfazed, and unfortunately sticky.'),
  monster('pigeon-pickpocket', 'Pickpocket Pigeon', 2, 1, 1, ['beast'], [{ type: 'fleePenalty', n: 1 }], { type: 'loseItems', n: 1 }, 'Fast: escaping is harder. Bad Stuff: loses you an item.', 'It already has your wallet. It is judging your shoes.'),
  monster('haunted-pantry', 'Mildly Haunted Pantry', 2, 1, 1, ['undead'], [], { type: 'loseLevels', n: 1 }, 'Undead. Bad Stuff: lose a level.', 'The jam is cursed. The jam knows what you did.'),
  monster('accountant', 'The Accountant', 3, 1, 1, ['bureaucrat'], [{ type: 'perItem', n: 1 }], { type: 'loseGold', n: 3 }, '+1 strength per item you have equipped. Bad Stuff: lose 3 gold.', 'Every time you use an item, it calculates the depreciation.', 'uncommon'),
  monster('dire-hamster', 'Dire Hamster', 3, 1, 1, ['beast'], [{ type: 'vsRace', race: 'fairy', n: 3 }], { type: 'loseLevels', n: 1 }, '+3 against Fairies. Bad Stuff: lose a level.', 'Fairies are the only thing it has ever wanted.'),
  monster('hungry-door', 'The Hungry Door', 3, 1, 1, ['beast'], [], { type: 'curse', effect: { type: 'itching' }, label: 'Splinters. Everywhere.' }, 'Bad Stuff: Permanent Itching.', 'It was just a door. Then it opened its mouth.'),
  monster('tax-collector', 'The Tax Collector', 4, 1, 2, ['bureaucrat'], [{ type: 'fleeTax', gold: 1 }], { type: 'loseGold', n: 4 }, 'Fleeing costs 1 gold. Bad Stuff: lose 4 gold.', 'Steals one gold from everybody who runs. Everybody runs.', 'uncommon'),
  monster('goblin-adjuster', 'Goblin Insurance Adjuster', 4, 1, 1, ['goblinoid'], [{ type: 'vsRace', race: 'goblin', n: -3 }, { type: 'fleeTax', gold: 2 }], { type: 'loseItems', n: 1 }, '-3 against Goblins. Fleeing costs 2 gold.', 'Your claim has been denied. Your item has been "assessed".'),
  monster('troll-sommelier', 'Cave Troll Sommelier', 5, 1, 2, ['beast'], [{ type: 'vsClass', cls: 'bard', n: -2 }], { type: 'loseItems', n: 1 }, '-2 against Bards (he loves music). Bad Stuff: loses you an item.', 'Notes of damp, regret, and a very recent adventurer.'),
  monster('angry-mimic', 'The Angry Mimic', 5, 1, 2, ['beast'], [{ type: 'disableItem' }], { type: 'loseItems', n: 1 }, 'Your best item counts for nothing. Bad Stuff: loses you an item.', 'It was a treasure chest. Now it is a landlord with teeth.', 'uncommon'),
  monster('undead-landlord', 'The Undead Landlord', 6, 1, 2, ['undead', 'bureaucrat'], [{ type: 'fleeTax', gold: 3 }], { type: 'loseGold', n: 6 }, 'Undead. Fleeing costs 3 gold (rent).', 'Dead since the last lease. Never missed a payment.', 'rare'),
  monster('rust-golem', 'Rust Golem', 6, 1, 2, ['metal' as Tag], [{ type: 'vsMetal', n: 2 }], { type: 'loseItems', n: 2 }, '+2 if any combatant wears metal. Bad Stuff: lose 2 items.', 'It does not hate you. It hates your armor, specifically.'),
  monster('karen-banshee', 'Karen the Banshee', 7, 1, 2, ['undead'], [{ type: 'fleePenalty', n: 1 }], { type: 'loseLevels', n: 1 }, 'Undead. Escaping is harder. Bad Stuff: lose a level.', 'She would like to speak to the dungeon master.', 'uncommon'),
  monster('lich-manager', 'Lich Mid-Manager', 8, 2, 3, ['undead'], [{ type: 'disableItem' }], { type: 'loseItems', n: 3 }, 'Undead. Your best item counts for nothing.', 'Circling back on your mortality.', 'rare'),
  monster('sewer-dragon', 'Sewer Dragon', 8, 2, 3, ['dragon'], [{ type: 'vsMetal', n: 3 }], { type: 'loseLevels', n: 2 }, '+3 if any combatant wears metal. Bad Stuff: lose 2 levels.', 'Hoards what falls through the grates. Mostly hats.', 'epic'),
  monster('wyrm-inconvenience', 'Wyrm of Mild Inconvenience', 9, 2, 3, ['dragon'], [{ type: 'vsMetal', n: 2 }, { type: 'fleePenalty', n: 1 }], { type: 'loseLevels', n: 2 }, '+2 vs metal. Escaping is harder.', 'Not dangerous, merely everywhere.', 'epic'),
  monster('goblin-king', 'The Goblin King', 10, 2, 4, ['goblinoid'], [{ type: 'vsRace', race: 'goblin', n: -4 }], { type: 'strip' }, '-4 against Goblins (they know the secret handshake). Bad Stuff: lose all equipment.', 'Crown of spoons. Court of regrets.', 'legendary'),
  monster('ancient-bureaucrat', 'The Ancient Bureaucrat', 12, 3, 4, ['bureaucrat', 'undead'], [{ type: 'fleePenalty', n: 2 }], { type: 'discardHand', n: 3 }, 'Undead. Escaping is much harder. Bad Stuff: discard 3 cards.', 'Please take a number. The numbers ran out in 1204.', 'legendary'),
  monster('soggy-skeleton', 'Soggy Skeleton Mascot', 2, 1, 1, ['undead'], [], { type: 'loseGold', n: 2 }, 'Undead. Bad Stuff: lose 2 gold.', 'Rattles enthusiastically. Leaks, too.'),
  monster('sentient-sandwich', 'The Sentient Sandwich', 2, 1, 1, ['beast'], [{ type: 'vsClass', cls: 'thief', n: 2 }], { type: 'loseItems', n: 1 }, '+2 against Thieves (they eat lunches). Bad Stuff: loses you an item.', 'Mustard. Menace. A little bit of lettuce.'),
  monster('heckler-bats', 'Heckler Bat Swarm', 3, 1, 1, ['beast'], [{ type: 'vsClass', cls: 'bard', n: 3 }], { type: 'loseLevels', n: 1 }, '+3 against Bards. Bad Stuff: lose a level.', 'Boo! Also: bats.'),
  monster('kobold-rep', 'Kobold Union Rep', 3, 1, 1, ['goblinoid'], [{ type: 'fleeTax', gold: 1 }], { type: 'loseItems', n: 1 }, 'Fleeing costs 1 gold (union dues).', 'Has a clipboard and a tiny, furious hat.'),
  monster('cursed-vending', 'Cursed Vending Machine', 4, 1, 2, ['metal' as Tag], [{ type: 'vsMetal', n: 2 }], { type: 'curse', effect: { type: 'chicken' }, label: 'Dispensed one (1) chicken costume' }, '+2 if any combatant wears metal. Bad Stuff: Misidentified As A Chicken.', 'It ate your coin. It will not give it back. It is sorry.'),
  monster('hoa-gargoyle', 'Gargoyle HOA President', 5, 1, 2, ['bureaucrat'], [{ type: 'fleeTax', gold: 2 }], { type: 'loseGold', n: 5 }, 'Fleeing costs 2 gold (fines). Bad Stuff: lose 5 gold.', 'Your armor is an unapproved colour.', 'uncommon'),
  monster('haunted-tax-form', 'Haunted Tax Form 1040-Boo', 5, 1, 2, ['undead', 'bureaucrat'], [{ type: 'perItem', n: 1 }], { type: 'loseGold', n: 3 }, 'Undead. +1 per item you have equipped.', 'Please itemise your regrets.', 'uncommon'),
  monster('ogre-karaoke', 'Ogre Karaoke Host', 6, 1, 2, ['beast'], [{ type: 'fleePenalty', n: 1 }], { type: 'discardHand', n: 2 }, 'Escaping is harder. Bad Stuff: discard 2 cards.', 'The next song is yours. It is always the same song.'),
  monster('dragon-trenchcoat', 'Dragon In A Trench Coat', 9, 2, 3, ['dragon'], [{ type: 'fleePenalty', n: 1 }, { type: 'vsMetal', n: 1 }], { type: 'loseLevels', n: 2 }, 'Escaping is harder. +1 vs metal.', 'Three kobolds would have been less obvious.', 'epic'),
];

// ---- Curses (copies: 2 each) ------------------------------------------------------------------
export const CURSES: Def<CurseCard>[] = [
  curse('lose-shoes', 'Lose Your Shoes', { type: 'loseSlot', slot: 'feet' }, 'Target discards their footwear.', 'They were right there a moment ago.'),
  curse('sword-spoon', 'Your Sword Is Now A Spoon', { type: 'weaponSpoon' }, 'Target\'s weapons give no bonus for 3 turns (or until cleansed).', 'It is still good for soup.'),
  curse('tax-audit', 'Sudden Tax Audit', { type: 'loseGold', n: 4 }, 'Target loses up to 4 gold.', 'We just have a few questions about 1,000 goats.'),
  curse('magical-baldness', 'Magical Baldness', { type: 'combatPenalty', n: 2, turns: 2 }, 'Target gets -2 strength for their next 2 turns.', 'Confidence is hair-deep.'),
  curse('armor-upside-down', 'Your Armor Is Upside Down', { type: 'loseSlot', slot: 'armor' }, 'Target discards their body armor.', 'Somehow it was worn that way the whole time.'),
  curse('goblins-remember', 'The Goblins Remember You', { type: 'loseLevel', n: 1 }, 'Target loses a level.', 'They keep a ledger. You are in it. In red.'),
  curse('itching', 'Permanent Itching', { type: 'itching' }, '-1 strength and -1 escape for 3 turns (or until cleansed).', 'Not even the wizards know why.'),
  curse('chicken', 'You Have Been Misidentified As A Chicken', { type: 'chicken' }, 'No race bonuses and -1 strength for 3 turns (or until cleansed).', 'The monsters are now very polite about it.'),
  curse('warranty-void', 'Weapon Warranty Void', { type: 'loseSlot', slot: 'weapon' }, 'Target discards one weapon.', 'Using it as a weapon voided the warranty.'),
  curse('seagull-hat', 'A Seagull Stole Your Hat', { type: 'loseSlot', slot: 'head' }, 'Target discards their headgear.', 'It looks better on the seagull, honestly.'),
  curse('wallet-mimic', 'Your Wallet Is A Mimic', { type: 'loseGold', n: 5 }, 'Target loses up to 5 gold.', 'It was nibbling. You assumed it was purring.'),
  curse('stage-fright', 'Sudden Stage Fright', { type: 'discardHand', n: 2 }, 'Target discards 2 random cards.', 'Everyone is looking at your hand. Everyone.'),
  curse('karaoke-compulsion', 'Compulsory Karaoke', { type: 'combatPenalty', n: 3, turns: 1 }, 'Target gets -3 strength on their next turn.', 'They simply must sing. Right now. In combat.'),
];

// ---- Races and classes (copies: 2 each) -------------------------------------------------------
export const RACE_CARDS: Def<RaceCard>[] = (Object.keys(RACES) as RaceId[]).map((race) => ({
  kind: 'race' as const, deck: 'door' as const, id: `race-${race}`, name: RACES[race].name, race, text: RACES[race].text, flavor: 'Born this way. Mostly.', rarity: 'common' as Rarity,
}));
export const CLASS_CARDS: Def<ClassCard>[] = (Object.keys(CLASSES) as ClassId[]).map((cls) => ({
  kind: 'class' as const, deck: 'door' as const, id: `class-${cls}`, name: CLASSES[cls].name, cls, text: CLASSES[cls].text, flavor: 'Certified by a guild that may not exist.', rarity: 'common' as Rarity,
}));

// ---- Treasure: items (1 copy each) ------------------------------------------------------------
export const ITEMS: Def<ItemCard>[] = [
  item('spoon', 'Suspiciously Magical Spoon', 'weapon', 1, { tags: ['magic'] }, '+1', 'It hums when nobody is eating.'),
  item('rolled-contract', 'Rolled-Up Contract', 'weapon', 1, {}, '+1', 'Terms and conditions apply, mostly to your face.'),
  item('questionable-sword', 'Sword of Questionable Sharpness', 'weapon', 2, { tags: ['metal'] }, '+2', 'Sharp on one side. Which side is a surprise.'),
  item('staff-overqualified', 'Staff of Overqualification', 'weapon', 2, { tags: ['magic'] }, '+2', 'Has a master\'s degree in smiting.', ),
  item('mace-concern', 'Mace of Mild Concern', 'weapon', 3, { tags: ['metal'] }, '+3', 'Hits you with the weight of its disappointment.'),
  item('greatsword-excess', 'Greatsword of Excess', 'weapon', 4, { tags: ['metal', 'big'], hands: 2, rarity: 'rare' }, '+4, two hands. Big, metal.', 'Compensating for something. Everything.'),
  item('pants-prophecy', 'Pants of Unfortunate Prophecy', 'armor', 1, {}, '+1', 'They know how this ends. They are not saying.'),
  item('cloak-hygiene', 'Cloak of Questionable Hygiene', 'armor', 1, { flee: 1 }, '+1, +1 escape', 'Monsters keep their distance. So does everyone.'),
  item('tower-shield', 'Tower Shield of Escapism', 'armor', 2, { tags: ['metal', 'big'], flee: 1 }, '+2, +1 escape. Big, metal.', 'Mostly used to hide behind.'),
  item('breastplate-overcompensation', 'Breastplate of Overcompensation', 'armor', 3, { tags: ['metal'], rarity: 'uncommon' }, '+3. Metal.', 'Has its own echo.'),
  item('tinfoil-hat', 'Tinfoil Hat', 'head', 1, { tags: ['metal'] }, '+1. Metal.', 'They cannot read your thoughts. You cannot either.'),
  item('helmet-invisibility', 'Helmet of Mild Invisibility', 'head', 1, { tags: ['magic'], flee: 1 }, '+1, +1 escape. Magic.', 'Only your forehead vanishes. It helps more than you would think.'),
  item('crown-taxes', 'The Crown of Unpaid Taxes', 'head', 3, { tags: ['magic'], rarity: 'epic' }, '+3. Magic.', 'Heavy is the head that owes the crown.'),
  item('sandals-regret', 'Sandals of Regret', 'feet', 1, {}, '+1', 'They flip with feeling.'),
  item('boots-walking', 'Boots of Excessive Walking', 'feet', 1, { flee: 2 }, '+1, +2 escape', 'They cannot stop. They are so sorry.', ),
  item('steel-slippers', 'Steel-Toed Slippers', 'feet', 2, { tags: ['metal'] }, '+2. Metal.', 'Cozy and lethal.'),
  item('ring-authority', 'Ring of Dubious Authority', 'trinket', 2, { tags: ['magic'], rarity: 'uncommon' }, '+2. Magic.', 'Please, call me "Your Eminence". Please.'),
  item('breadstick', 'The Infinite Breadstick', 'trinket', 1, { rarity: 'rare', flee: 1 }, '+1, +1 escape', 'It is always the same breadstick. It is always nearly gone.'),
  item('goblin-policy', 'Goblin Insurance Policy', 'trinket', 0, { flee: 3, rarity: 'uncommon' }, '+3 escape', 'Covers fire, theft, and acts of Goblin.'),
  item('rabbit-foot', 'Lucky Rabbit\'s Foot', 'trinket', 1, { flee: 1 }, '+1, +1 escape', 'Lucky for you. Less so for the rabbit.'),
  item('frying-pan', 'Frying Pan of Destiny', 'weapon', 2, { tags: ['metal'] }, '+2. Metal.', 'Destiny sizzles.'),
  item('baguette', 'Baguette of Justice', 'weapon', 1, { flee: 1 }, '+1, +1 escape', 'Crusty. Righteous. Stale since Tuesday.'),
  item('novelty-scissors', 'Giant Novelty Scissors', 'weapon', 3, { tags: ['metal', 'big'], hands: 2 }, '+3, two hands. Big, metal.', 'Cuts ribbons and, occasionally, destiny.'),
  item('bathrobe', 'Bathrobe of Authority', 'armor', 1, { tags: ['magic'] }, '+1. Magic.', 'Nobody argues with a man in a robe.'),
  item('chainmail-onesie', 'Suspicious Chainmail Onesie', 'armor', 2, { tags: ['metal'] }, '+2. Metal.', 'Zips up the back. Jingles.'),
  item('colander', 'Colander Helm', 'head', 1, { tags: ['metal'], flee: 1 }, '+1, +1 escape. Metal.', 'Drains spaghetti and sorrow.'),
  item('wizard-hat', 'Wizard Hat Of Questionable Size', 'head', 2, { tags: ['magic'], rarity: 'uncommon' }, '+2. Magic.', 'Covers your eyes and most of your problems.'),
  item('traffic-cone', 'Traffic Cone of Valor', 'head', 1, { flee: 1 }, '+1, +1 escape', 'Warns monsters: caution, adventurer.'),
  item('roller-skates', 'Roller Skates of Regret', 'feet', 1, { flee: 2 }, '+1, +2 escape', 'Excellent for leaving. Terrible for stopping.'),
  item('pet-rock', 'Pet Rock Named Dwayne', 'trinket', 1, { rarity: 'uncommon' }, '+1', 'Dwayne believes in you. Dwayne cannot move.'),
  item('coupon-book', 'Cursed Coupon Book', 'trinket', 1, { flee: 1 }, '+1, +1 escape', '10% off your next death.'),
];

// ---- Treasure: actions (2 copies each) --------------------------------------------------------
export const ACTIONS: Def<ActionCard>[] = [
  action('liquid-courage', 'Potion of Liquid Courage', { type: 'combat', side: 'hero', n: 3 }, 'Combat: +3 for the hero.', 'Tastes like a very brave mistake.'),
  action('mild-bravery', 'Potion of Mild Bravery', { type: 'combat', side: 'hero', n: 2 }, 'Combat: +2 for the hero.', 'Wears off in about nine minutes.'),
  action('staffing-agency', 'Dungeon Staffing Agency', { type: 'combat', side: 'monster', n: 3 }, 'Combat: +3 for the monster.', 'They send a friend. Plus an invoice.'),
  action('late-mob', 'Fashionably Late Mob', { type: 'combat', side: 'monster', n: 2 }, 'Combat: +2 for the monster.', 'They arrive with snacks and strong opinions.'),
  action('smoke-bomb', 'Smoke Bomb', { type: 'flee', n: 3 }, 'Escape: +3 when you flee.', 'Smells like victory. Mostly smoke.'),
  action('banana-peel', 'Banana Peel', { type: 'flee', n: -3 }, 'Escape: -3 to the fleeing hero.', 'The dungeon has a surprisingly large banana lobby.'),
  action('bless-bits', 'Bless Your Bits', { type: 'cleanse' }, 'Remove all your curses.', 'A very specific kind of blessing.'),
  action('sticky-fingers', 'Sticky Fingers', { type: 'steal' }, 'Take a random card from another player\'s hand.', 'It was loose. You were curious.', 'uncommon'),
  action('lucky-level', 'Lucky Day Level Up', { type: 'level' }, 'Gain a level (never reaches 10).', 'Somebody counted wrong in your favor.', 'rare'),
  action('whoopee-cushion', 'Whoopee Cushion', { type: 'flee', n: -2 }, 'Escape: -2 to the fleeing hero.', 'The sound of failure, but funnier.'),
  action('pep-talk', 'Pep Talk', { type: 'combat', side: 'hero', n: 1 }, 'Combat: +1 for the hero.', 'You can do it! Probably. Maybe. Go!'),
  action('angry-mob', 'Angry Mob With Pitchforks', { type: 'combat', side: 'monster', n: 4 }, 'Combat: +4 for the monster.', 'They are not here for the monster.', 'uncommon'),
];

export const GOLD: Def<GoldCard>[] = [
  { kind: 'gold', deck: 'treasure', id: 'gold-3', name: 'Pile of Coins', amount: 3, text: 'Gain 3 gold when drawn.', flavor: 'Mostly accurate coins.', rarity: 'common' },
  { kind: 'gold', deck: 'treasure', id: 'gold-5', name: 'Lost Coin Purse', amount: 5, text: 'Gain 5 gold when drawn.', flavor: 'Whoever lost it should have kept a closer eye on the goblins.', rarity: 'uncommon' },
];

export const COPIES = { monster: 2, curse: 2, race: 2, class: 2, item: 1, action: 2, gold: 3 } as const;

function expand<T extends { id: string }>(defs: Def<T & { uid: string }>[], copies: number): Card[] {
  const out: Card[] = [];
  for (const d of defs) for (let i = 0; i < copies; i++) out.push({ ...(d as object), uid: `${d.id}#${i + 1}` } as Card);
  return out;
}

export function buildDoorDeck(): Card[] {
  return [...expand(MONSTERS as any, COPIES.monster), ...expand(CURSES as any, COPIES.curse), ...expand(RACE_CARDS as any, COPIES.race), ...expand(CLASS_CARDS as any, COPIES.class)];
}
export function buildTreasureDeck(): Card[] {
  return [...expand(ITEMS as any, COPIES.item), ...expand(ACTIONS as any, COPIES.action), ...expand(GOLD as any, COPIES.gold)];
}
