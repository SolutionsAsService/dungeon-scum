// Constructors for card definitions. Used by the files in engine/catalog/.
import type { ActionCard, ActionEffect, BadStuff, CurseCard, CurseEffect, EventCard, EventEffect, ItemCard, MonsterCard, MonsterTrait, Rarity, Slot, Tag } from './types.ts';

export type Def<T> = Omit<T, 'uid'>;

export function monster(id: string, name: string, level: number, rewardLevels: number, rewardTreasures: number, tags: Tag[], traits: MonsterTrait[], badStuff: BadStuff, text: string, flavor: string, rarity: Rarity = 'common'): Def<MonsterCard> {
  return { kind: 'monster', deck: 'door', id, name, level, rewardLevels, rewardTreasures, tags, traits, badStuff, text, flavor, rarity };
}
export function curse(id: string, name: string, effect: CurseEffect, text: string, flavor: string): Def<CurseCard> {
  return { kind: 'curse', deck: 'door', id, name, effect, text, flavor, rarity: 'cursed' };
}
export function item(id: string, name: string, slot: Slot, bonus: number, extra: { tags?: Tag[]; flee?: number; hands?: number; rarity?: Rarity }, text: string, flavor: string): Def<ItemCard> {
  return { kind: 'item', deck: 'treasure', id, name, slot, bonus, fleeBonus: extra.flee ?? 0, hands: slot === 'weapon' ? extra.hands ?? 1 : 0, tags: extra.tags ?? [], text, flavor, rarity: extra.rarity ?? 'common' };
}
export function action(id: string, name: string, effect: ActionEffect, text: string, flavor: string, rarity: Rarity = 'common'): Def<ActionCard> {
  return { kind: 'action', deck: 'treasure', id, name, effect, text, flavor, rarity };
}
export function event(id: string, name: string, effect: EventEffect, text: string, flavor: string, rarity: Rarity = 'common'): Def<EventCard> {
  return { kind: 'event', deck: 'door', id, name, effect, text, flavor, rarity };
}
