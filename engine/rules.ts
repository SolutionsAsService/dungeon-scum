// Pure calculations: combat strength, escape numbers, equipment legality. No state changes here.
import { RACES } from './cards.ts';
import type { GameState, ItemCard, MonsterCard, Player, RaceId, Combat } from './types.ts';
import { HAND_LIMIT } from './types.ts';

export interface Line { label: string; value: number }
export interface Breakdown { total: number; lines: Line[] }

/** The race a player is currently treated as (a chicken has none). */
export function effectiveRace(p: Player): RaceId | null {
  return p.curses.some((c) => c.effect.type === 'chicken') ? null : p.race;
}

export function handLimit(p: Player): number {
  const r = effectiveRace(p);
  return HAND_LIMIT + (r ? RACES[r].handBonus : 0);
}

/** Null when the player may wear the item, otherwise the reason they cannot. */
export function canEquip(p: Player, item: ItemCard): string | null {
  const r = effectiveRace(p);
  if (r) for (const tag of RACES[r].forbids) if (item.tags.includes(tag)) return `${RACES[r].name}s cannot use ${tag} items`;
  return null;
}

/** Which equipped items must be swapped out to make room for `item`. */
export function itemsToSwap(p: Player, item: ItemCard): ItemCard[] {
  const same = p.equipped.filter((i) => i.slot === item.slot);
  if (item.slot === 'trinket') return same.length >= 2 ? [same[0]] : [];
  if (item.slot === 'weapon') {
    const out: ItemCard[] = [];
    let hands = same.reduce((n, i) => n + i.hands, 0);
    const queue = [...same];
    while (hands + item.hands > 2 && queue.length) {
      const o = queue.shift()!;
      out.push(o);
      hands -= o.hands;
    }
    return out;
  }
  return same;
}

function isMetalWearer(p: Player): boolean { return p.equipped.some((i) => i.tags.includes('metal')); }
function spooned(p: Player): boolean { return p.curses.some((c) => c.effect.type === 'weaponSpoon'); }
function itemValue(p: Player, i: ItemCard): number { return i.slot === 'weapon' && spooned(p) ? 0 : i.bonus; }

/** One hero's own strength, with a line per source so the UI can show the sum. */
export function heroStrength(p: Player, monsters: MonsterCard[], inspiredByBard = false): Breakdown {
  const lines: Line[] = [{ label: `Level ${p.level}`, value: p.level }];
  const race = effectiveRace(p);
  if (race === 'orc') lines.push({ label: 'Orc', value: 2 });
  if (race === 'elf') lines.push({ label: 'Elf: graceful', value: 1 });
  if (race === 'halfling') lines.push({ label: 'Halfling: small', value: -1 });
  if (race === 'undead') lines.push({ label: 'Undead', value: 1 });
  if (race === 'dragonkin') lines.push({ label: 'Dragonkin', value: 2 });
  if (race === 'kobold' && p.equipped.length >= 3) lines.push({ label: 'Kobold: well equipped', value: 2 });
  if (race === 'dwarf') {
    const n = Math.min(2, p.equipped.filter((i) => i.tags.includes('metal')).length);
    if (n) lines.push({ label: 'Dwarf: metal', value: n });
  }
  if (race === 'fairy') {
    const n = Math.min(2, p.equipped.filter((i) => i.tags.includes('magic')).length);
    if (n) lines.push({ label: 'Fairy: magic', value: n });
  }
  const sorted = [...p.equipped].sort((a, b) => itemValue(p, b) - itemValue(p, a));
  const disabled = monsters.some((m) => m.traits.some((t) => t.type === 'disableItem')) ? sorted[0] : undefined;
  for (const i of p.equipped) {
    if (i === disabled) { lines.push({ label: `${i.name} (disabled)`, value: 0 }); continue; }
    const v = itemValue(p, i);
    if (v) lines.push({ label: i.name, value: v });
    else if (i.slot === 'weapon' && spooned(p)) lines.push({ label: `${i.name} (spoon)`, value: 0 });
  }
  if (p.cls === 'warrior' && p.equipped.some((i) => i.slot === 'weapon')) lines.push({ label: 'Warrior: armed', value: 2 });
  if (p.cls === 'wizard') {
    const n = Math.min(3, p.equipped.filter((i) => i.tags.includes('magic')).length);
    if (n) lines.push({ label: 'Wizard: magic', value: n });
  }
  if (p.cls === 'cleric' && monsters.some((m) => m.tags.includes('undead'))) lines.push({ label: 'Cleric vs undead', value: 3 });
  if (p.cls === 'bard') lines.push({ label: 'Bard', value: 1 });
  if (p.cls === 'paladin') {
    const n = Math.min(2, p.equipped.filter((i) => i.slot === 'armor' || i.slot === 'head').length);
    if (n) lines.push({ label: 'Paladin: armored', value: n });
    if (monsters.some((m) => m.tags.includes('undead'))) lines.push({ label: 'Paladin vs undead', value: 2 });
  }
  if (p.cls === 'alchemist') {
    const n = Math.min(2, p.hand.filter((c) => c.kind === 'action').length);
    if (n) lines.push({ label: 'Alchemist: potions', value: n });
  }
  if (p.cls === 'necromancer') {
    if (monsters.some((m) => m.tags.includes('undead'))) lines.push({ label: 'Necromancer vs undead', value: 2 });
    const n = Math.min(3, p.curses.length);
    if (n) lines.push({ label: 'Necromancer: feeds on misery', value: n });
  }
  if (inspiredByBard) lines.push({ label: 'Bard inspires', value: 1 });
  for (const c of p.curses) {
    if (c.effect.type === 'combatPenalty') lines.push({ label: c.name, value: -c.effect.n });
    if (c.effect.type === 'itching') lines.push({ label: 'Itching', value: -1 });
    if (c.effect.type === 'chicken') lines.push({ label: 'Chicken', value: -1 });
  }
  return { total: lines.reduce((n, l) => n + l.value, 0), lines };
}

export function combatants(state: GameState, c: Combat): Player[] {
  const out = [state.players[state.active]];
  if (c.helper) out.push(state.players.find((p) => p.id === c.helper!.id)!);
  return out;
}

export function heroSide(state: GameState, c: Combat): Breakdown {
  const hero = state.players[state.active];
  const lines: Line[] = [...heroStrength(hero, c.monsters).lines];
  if (c.helper) {
    const h = state.players.find((p) => p.id === c.helper!.id)!;
    lines.push(...heroStrength(h, c.monsters, hero.cls === 'bard').lines.map((l) => ({ label: `${h.name}: ${l.label}`, value: l.value })));
  }
  const r = state.rule?.rule;
  if (r && (r.kind === 'metalPenalty' || r.kind === 'magicPenalty')) {
    const tag = r.kind === 'metalPenalty' ? 'metal' : 'magic';
    for (const p of combatants(state, c)) if (p.equipped.some((i) => i.tags.includes(tag))) lines.push({ label: `${state.rule!.name}: ${p.name}`, value: -r.n });
  }
  if (c.heroBonus) lines.push({ label: 'Cards played', value: c.heroBonus });
  return { total: lines.reduce((n, l) => n + l.value, 0), lines };
}

export function monsterSide(state: GameState, c: Combat): Breakdown {
  const hero = state.players[state.active];
  const crew = combatants(state, c);
  const lines: Line[] = [];
  for (const m of c.monsters) {
    lines.push({ label: m.name, value: m.level });
    for (const t of m.traits) {
      if (t.type === 'vsMetal' && crew.some(isMetalWearer)) lines.push({ label: `${m.name}: metal`, value: t.n });
      if (t.type === 'vsRace' && crew.some((p) => effectiveRace(p) === t.race)) lines.push({ label: `${m.name}: vs ${RACES[t.race].name}`, value: t.n });
      if (t.type === 'vsClass' && hero.cls === t.cls) lines.push({ label: `${m.name}: vs class`, value: t.n });
      if (t.type === 'vsMagic' && crew.some((p) => p.equipped.some((i) => i.tags.includes('magic')))) lines.push({ label: `${m.name}: magic`, value: t.n });
      if (t.type === 'vsNoWeapon' && !hero.equipped.some((i) => i.slot === 'weapon')) lines.push({ label: `${m.name}: unarmed`, value: t.n });
      if (t.type === 'vsLevelAtLeast' && hero.level >= t.level) lines.push({ label: `${m.name}: picks on the strong`, value: t.n });
      if (t.type === 'perItem' && hero.equipped.length) lines.push({ label: `${m.name}: depreciation`, value: t.n * hero.equipped.length });
    }
  }
  if (state.rule?.rule.kind === 'monsterPlus') lines.push({ label: state.rule.name, value: state.rule.rule.n });
  if (c.monsterBonus) lines.push({ label: 'Cards played', value: c.monsterBonus });
  return { total: lines.reduce((n, l) => n + l.value, 0), lines };
}

/** Heroes win only by being strictly stronger: ties go to the dungeon. */
export function heroWins(state: GameState, c: Combat): boolean {
  return heroSide(state, c).total > monsterSide(state, c).total;
}

export function escapeBonus(p: Player): number {
  const r = effectiveRace(p);
  let n = r ? RACES[r].flee : 0;
  if (p.cls === 'thief') n += 3;
  for (const i of p.equipped) n += i.fleeBonus;
  if (p.curses.some((c) => c.effect.type === 'itching')) n -= 1;
  return n;
}

/** The d6 result needed to escape, clamped so a 1 always fails and a 6 always works. */
export function escapeTarget(state: GameState, c: Combat): number {
  const hero = state.players[state.active];
  let need = 5;
  for (const m of c.monsters) for (const t of m.traits) if (t.type === 'fleePenalty') need += t.n;
  for (const cu of hero.curses) if (cu.effect.type === 'fleePenalty') need += cu.effect.n;
  if (state.rule?.rule.kind === 'fleeBonus') need -= state.rule.rule.n;
  need -= escapeBonus(hero) + c.fleeMod;
  return Math.max(2, Math.min(6, need));
}

export function fleeTax(c: Combat): number {
  let g = 0;
  for (const m of c.monsters) for (const t of m.traits) if (t.type === 'fleeTax') g += t.gold;
  return g;
}

/** Charity goes to the lowest-level other player, or to the discard pile when you are the lowest. */
export function charityRecipient(state: GameState, p: Player): Player | null {
  const others = state.players.filter((q) => q.id !== p.id);
  const lowest = others.reduce((a, b) => (b.level < a.level ? b : a));
  return lowest.level < p.level ? lowest : null;
}
