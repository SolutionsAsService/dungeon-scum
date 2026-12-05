// Core data model for DUNGEON SCUM. Pure data, no behaviour, no DOM, no I/O.
// Only erasable TypeScript syntax is used (no enums, no parameter properties) so the files run
// directly under Node's type stripping and can be served to the browser without a build step.

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'cursed';
export type Slot = 'weapon' | 'armor' | 'head' | 'feet' | 'trinket';
export type Tag = 'metal' | 'magic' | 'big' | 'holy' | 'undead' | 'goblinoid' | 'dragon' | 'beast' | 'bureaucrat';
export type RaceId = 'human' | 'elf' | 'dwarf' | 'orc' | 'goblin' | 'halfling' | 'undead' | 'dragonkin' | 'kobold' | 'fairy';
export type ClassId = 'warrior' | 'wizard' | 'thief' | 'cleric' | 'bard' | 'paladin' | 'alchemist' | 'necromancer';

export const MAX_LEVEL = 10;
export const HAND_LIMIT = 5;

/** Extra rules a monster brings to the fight. Add new traits here, then in rules.ts. */
export type MonsterTrait =
  | { type: 'vsMetal'; n: number } //        +n if any combatant wears metal
  | { type: 'vsRace'; race: RaceId; n: number } // +n (or -n) if any combatant is this race
  | { type: 'vsClass'; cls: ClassId; n: number } // +n (or -n) if the hero is this class
  | { type: 'vsMagic'; n: number } //        +n if any combatant wears magic
  | { type: 'vsNoWeapon'; n: number } //    +n if the hero wields no weapon
  | { type: 'vsLevelAtLeast'; level: number; n: number } // +n against heroes of this level or higher (bullies)
  | { type: 'perItem'; n: number } //        +n per item the hero has equipped
  | { type: 'disableItem' } //               the hero's best item counts for nothing
  | { type: 'fleeTax'; gold: number } //     fleeing costs gold, win or lose
  | { type: 'fleePenalty'; n: number }; //   escape roll needs n more

export type CurseEffect =
  | { type: 'loseLevel'; n: number }
  | { type: 'loseSlot'; slot: Slot }
  | { type: 'loseGold'; n: number }
  | { type: 'discardHand'; n: number }
  | { type: 'combatPenalty'; n: number; turns: number } // lasts n of your own turns
  | { type: 'weaponSpoon' } //  weapons give no bonus until cleansed
  | { type: 'chicken' } //      no race bonuses, -1 strength, until cleansed
  | { type: 'fleePenalty'; n: number; turns: number } // escape rolls need n more for n of your turns
  | { type: 'itching' }; //     -1 strength, -1 escape, until cleansed

export type BadStuff =
  | { type: 'loseLevels'; n: number }
  | { type: 'loseItems'; n: number }
  | { type: 'loseGold'; n: number }
  | { type: 'discardHand'; n: number }
  | { type: 'strip' }
  | { type: 'curse'; effect: CurseEffect; label: string };

export type ActionEffect =
  | { type: 'combat'; side: 'hero' | 'monster'; n: number }
  | { type: 'flee'; n: number } //  positive: the fleeing hero plays it. negative: anyone else
  | { type: 'cleanse' } //          remove all your curses
  | { type: 'steal' } //            take a random card from another player's hand
  | { type: 'level' } //            +1 level (cannot reach the win level)
  | { type: 'draw'; n: number } //  draw n treasure cards
  | { type: 'goldSteal'; n: number }; // take up to n gold from another player

interface CardBase {
  uid: string; // unique per physical card
  id: string; //  shared by copies of the same card
  name: string;
  text: string;
  flavor: string;
  rarity: Rarity;
}
export interface MonsterCard extends CardBase {
  kind: 'monster';
  deck: 'door';
  level: number;
  tags: Tag[];
  traits: MonsterTrait[];
  rewardLevels: number;
  rewardTreasures: number;
  badStuff: BadStuff;
}
export interface CurseCard extends CardBase {
  kind: 'curse';
  deck: 'door';
  effect: CurseEffect;
}
export interface RaceCard extends CardBase {
  kind: 'race';
  deck: 'door';
  race: RaceId;
}
export interface ClassCard extends CardBase {
  kind: 'class';
  deck: 'door';
  cls: ClassId;
}
export interface ItemCard extends CardBase {
  kind: 'item';
  deck: 'treasure';
  slot: Slot;
  bonus: number;
  fleeBonus: number;
  hands: number; // weapons only; a hero has two hands
  tags: Tag[];
}
export interface ActionCard extends CardBase {
  kind: 'action';
  deck: 'treasure';
  effect: ActionEffect;
}
export type Who = 'all' | 'active' | 'lowest' | 'highest';
/** A rule that bends the current turn, then expires when that turn ends. */
export type TurnRule =
  | { kind: 'monsterPlus'; n: number }
  | { kind: 'treasureDouble' }
  | { kind: 'fleeBonus'; n: number }
  | { kind: 'noHelp' }
  | { kind: 'metalPenalty'; n: number }
  | { kind: 'magicPenalty'; n: number };
export type EventEffect =
  | { type: 'gold'; who: Who; n: number }
  | { type: 'draw'; who: Who; n: number }
  | { type: 'level'; who: Who; n: number }
  | { type: 'discard'; who: Who; n: number }
  | { type: 'curse'; who: Who; effect: CurseEffect }
  | { type: 'rule'; rule: TurnRule };
export interface EventCard extends CardBase {
  kind: 'event';
  deck: 'door';
  effect: EventEffect;
}
export interface GoldCard extends CardBase {
  kind: 'gold';
  deck: 'treasure';
  amount: number;
}
export type Card = MonsterCard | CurseCard | EventCard | RaceCard | ClassCard | ItemCard | ActionCard | GoldCard;

export interface ActiveCurse {
  name: string;
  effect: CurseEffect; // only the persistent kinds are stored
  turnsLeft?: number;
}

export interface Player {
  id: string;
  name: string;
  level: number;
  race: RaceId | null;
  cls: ClassId | null;
  gold: number;
  hand: Card[];
  equipped: ItemCard[];
  curses: ActiveCurse[];
  raceCard: Card | null;
  classCard: Card | null;
}

export interface Combat {
  serial: number;
  stage: 'fight' | 'response' | 'flee';
  monsters: MonsterCard[];
  heroBonus: number;
  monsterBonus: number;
  fleeMod: number;
  helper: { id: string; price: number } | null;
  proposal: { id: string; price: number } | null;
  passed: string[];
  fleeTaxPaid: boolean;
}

export type Phase = 'door' | 'postDoor' | 'combat' | 'charity' | 'over';

export interface GameState {
  seed: number;
  rng: number;
  winLevel: number; // 10 normally, 7 in Quick Crawl
  turnNumber: number;
  active: number; // index into players
  phase: Phase;
  players: Player[];
  doorDeck: Card[];
  treasureDeck: Card[];
  doorDiscard: Card[];
  treasureDiscard: Card[];
  combat: Combat | null;
  rule: { name: string; rule: TurnRule } | null;
  combatSerial: number;
  winner: string | null;
  log: string[];
}

export type Action =
  | { type: 'openDoor'; player: string }
  | { type: 'lookForTrouble'; player: string; cardId: string }
  | { type: 'lootRoom'; player: string }
  | { type: 'equip'; player: string; cardId: string }
  | { type: 'unequip'; player: string; cardId: string }
  | { type: 'setIdentity'; player: string; cardId: string }
  | { type: 'buyLevel'; player: string }
  | { type: 'playCurse'; player: string; cardId: string; target: string }
  | { type: 'playAction'; player: string; cardId: string; target?: string }
  | { type: 'addMonster'; player: string; cardId: string }
  | { type: 'proposeHelp'; player: string; price: number }
  | { type: 'answerHelp'; player: string; accept: boolean }
  | { type: 'ready'; player: string }
  | { type: 'pass'; player: string }
  | { type: 'rollEscape'; player: string }
  | { type: 'charity'; player: string; cardIds: string[] }
  | { type: 'endTurn'; player: string };

export type Result =
  | { ok: true; state: GameState }
  | { ok: false; error: string };
