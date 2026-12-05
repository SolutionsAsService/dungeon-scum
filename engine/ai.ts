// Bot players. They only see what `apply` allows and test ideas by running the real engine on a copy,
// so a bot can never do something a human could not. Personalities are three numbers; add yours below.
import { BUY_COST, apply } from './game.ts';
import { canEquip, handLimit, heroSide, heroStrength, itemsToSwap, monsterSide } from './rules.ts';
import type { Action, Card, GameState, Player } from './types.ts';

export interface Personality {
  id: string;
  name: string;
  greed: number; //      0..1 share of the treasure a bot asks for when it helps
  mischief: number; //   0..1 how eagerly it sabotages a winning hero
  courage: number; //    0..1 how risky a monster it picks out of its own hand
}
export const PERSONALITIES: Personality[] = [
  { id: 'greedy-goblin', name: 'The Greedy Goblin', greed: 1, mischief: 0.5, courage: 0.4 },
  { id: 'backstabber', name: 'The Backstabber', greed: 0.5, mischief: 1, courage: 0.5 },
  { id: 'honorable-knight', name: 'The Honorable Knight', greed: 0.2, mischief: 0.15, courage: 0.7 },
];

const ok = (s: GameState, a: Action): GameState | null => { const r = apply(s, a); return r.ok ? r.state : null; };
const me = (s: GameState, id: string): Player => s.players.find((p) => p.id === id)!;

/** Cheap deterministic "dice" so bots stay reproducible without touching the game's RNG. */
function chance(s: GameState, salt: string): number {
  let h = (s.seed ^ (s.turnNumber * 2654435761) ^ ((s.combat?.serial ?? 0) * 40503)) >>> 0;
  for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619) >>> 0;
  return (h % 1000) / 1000;
}

function cardScore(c: Card): number {
  switch (c.kind) {
    case 'item': return 3 + c.bonus + c.fleeBonus * 0.5;
    case 'action': return c.effect.type === 'level' ? 9 : 3;
    case 'curse': return 2.5;
    case 'monster': return 1 + c.level / 4;
    default: return 2;
  }
}

/** Equip / identity / buy moves that strictly improve the bot, or null when there is nothing to do. */
function tidy(s: GameState, p: Player): Action | null {
  for (const c of p.hand) {
    if (c.kind === 'race' && !p.raceCard) return { type: 'setIdentity', player: p.id, cardId: c.uid };
    if (c.kind === 'class' && !p.classCard) return { type: 'setIdentity', player: p.id, cardId: c.uid };
  }
  const items = p.hand.filter((c): c is Extract<Card, { kind: 'item' }> => c.kind === 'item').sort((a, b) => b.bonus - a.bonus);
  for (const it of items) {
    if (canEquip(p, it)) continue;
    const swap = itemsToSwap(p, it);
    const lost = swap.reduce((n, x) => n + x.bonus + x.fleeBonus * 0.5, 0);
    if (it.bonus + it.fleeBonus * 0.5 > lost) return { type: 'equip', player: p.id, cardId: it.uid };
  }
  for (const c of p.hand) {
    if (c.kind !== 'action') continue;
    if (c.effect.type === 'draw') return { type: 'playAction', player: p.id, cardId: c.uid };
    if (c.effect.type === 'cleanse' && p.curses.length) return { type: 'playAction', player: p.id, cardId: c.uid };
    if (c.effect.type === 'goldSteal') {
      const rich = s.players.filter((q) => q.id !== p.id && q.gold >= 2).sort((a, b) => b.gold - a.gold)[0];
      if (rich) return { type: 'playAction', player: p.id, cardId: c.uid, target: rich.id };
    }
    if (c.effect.type === 'steal') {
      const full = s.players.filter((q) => q.id !== p.id && q.hand.length >= 4).sort((a, b) => b.hand.length - a.hand.length)[0];
      if (full) return { type: 'playAction', player: p.id, cardId: c.uid, target: full.id };
    }
  }
  if (p.gold >= BUY_COST && p.level < s.winLevel - 1) return { type: 'buyLevel', player: p.id };
  return null;
}

function bestGive(p: Player, n: number): string[] {
  return [...p.hand].sort((a, b) => cardScore(a) - cardScore(b)).slice(0, n).map((c) => c.uid);
}

/** Try playing hero-side cards until the fight flips in the hero's favour. */
function boostPlan(s: GameState, p: Player): Action[] | null {
  const boosts = p.hand.filter((c) => c.kind === 'action' && ((c.effect.type === 'combat' && c.effect.side === 'hero') || c.effect.type === 'level')).sort((a, b) => cardScore(a) - cardScore(b));
  let cur = s;
  const plan: Action[] = [];
  for (const b of boosts) {
    const a: Action = { type: 'playAction', player: p.id, cardId: b.uid };
    const next = ok(cur, a);
    if (!next) continue;
    plan.push(a);
    cur = next;
    if (cur.combat && heroSide(cur, cur.combat).total > monsterSide(cur, cur.combat).total) return plan;
  }
  return null;
}

/** Cards a bot could play against the current hero to tip the fight; returns the first that flips it. */
function sabotage(s: GameState, p: Player): Action | null {
  const c = s.combat!;
  const hero = s.players[s.active];
  for (const card of p.hand) {
    let a: Action | null = null;
    if (card.kind === 'curse') a = { type: 'playCurse', player: p.id, cardId: card.uid, target: hero.id };
    else if (card.kind === 'monster' && card.level > 0) a = { type: 'addMonster', player: p.id, cardId: card.uid };
    else if (card.kind === 'action' && card.effect.type === 'combat' && card.effect.side === 'monster') a = { type: 'playAction', player: p.id, cardId: card.uid };
    if (!a) continue;
    const next = ok(s, a);
    if (next?.combat && heroSide(next, next.combat).total <= monsterSide(next, next.combat).total) return a;
  }
  void c;
  return null;
}

function threatensVictory(s: GameState): boolean {
  const hero = s.players[s.active];
  const gain = s.combat!.monsters.reduce((n, m) => n + m.rewardLevels, 0) + (s.winLevel < 10 ? 1 : 0);
  return hero.level + gain >= s.winLevel;
}

/** The move a bot makes when the engine is waiting for it. Always returns a legal action. */
export function chooseAction(s: GameState, id: string, persona: Personality): Action {
  const p = me(s, id);
  const hero = s.players[s.active];
  const isActive = hero.id === id;

  if (s.phase === 'combat' && s.combat) {
    const c = s.combat;
    if (c.stage === 'response') {
      if (!isActive) {
        const winning = heroSide(s, c).total > monsterSide(s, c).total;
        if (winning && (threatensVictory(s) || chance(s, id + 'sab') < persona.mischief)) {
          const a = sabotage(s, p);
          if (a) return a;
        }
      } else {
        const plan = boostPlan(s, p);
        if (plan && heroSide(s, c).total <= monsterSide(s, c).total) return plan[0];
      }
      return { type: 'pass', player: id };
    }
    if (c.stage === 'flee') {
      const smoke = p.hand.find((x) => x.kind === 'action' && x.effect.type === 'flee' && x.effect.n > 0);
      if (smoke && ok(s, { type: 'playAction', player: id, cardId: smoke.uid })) return { type: 'playAction', player: id, cardId: smoke.uid };
      return { type: 'rollEscape', player: id };
    }
    // fight stage: answer offers, then top up, then call ready
    if (c.proposal) {
      const withHelp = ok(s, { type: 'answerHelp', player: id, accept: true });
      const helped = withHelp?.combat && heroSide(withHelp, withHelp.combat).total > monsterSide(withHelp, withHelp.combat).total;
      const alone = heroSide(s, c).total > monsterSide(s, c).total;
      return { type: 'answerHelp', player: id, accept: !!helped && !alone };
    }
    if (heroSide(s, c).total <= monsterSide(s, c).total) {
      const plan = boostPlan(s, p);
      if (plan) return plan[0];
    }
    return { type: 'ready', player: id };
  }

  if (!isActive) return { type: 'pass', player: id };
  const t = tidy(s, p);
  if (s.phase === 'door') return t ?? { type: 'openDoor', player: id };
  if (s.phase === 'postDoor') {
    if (t) return t;
    const mine = heroStrength(p, []).total;
    const pick = p.hand
      .filter((c): c is Extract<Card, { kind: 'monster' }> => c.kind === 'monster')
      .filter((m) => m.level + (1 - persona.courage) * 2 < mine)
      .sort((a, b) => b.level - a.level)[0];
    if (pick && p.hand.length >= 1) return { type: 'lookForTrouble', player: id, cardId: pick.uid };
    return { type: 'lootRoom', player: id };
  }
  // charity
  if (t) return t;
  const excess = p.hand.length - handLimit(p);
  if (excess > 0) return { type: 'charity', player: id, cardIds: bestGive(p, excess) };
  return { type: 'endTurn', player: id };
}

/**
 * Optional plays for a bot that is NOT being waited on: offering help at the start of a fight.
 * The driver should call this once per bot per combat serial.
 */
export function chooseOffer(s: GameState, id: string, persona: Personality): Action | null {
  const c = s.combat;
  if (!c || c.stage !== 'fight' || c.helper || c.proposal || s.players[s.active].id === id) return null;
  const hero = s.players[s.active];
  if (heroSide(s, c).total > monsterSide(s, c).total) return null; // the hero is fine alone
  if (threatensVictory(s) && persona.id !== 'honorable-knight') return null;
  const total = c.monsters.reduce((n, m) => n + m.rewardTreasures, 0);
  for (const price of [Math.ceil(total * persona.greed), Math.ceil(total * persona.greed * 0.6), 0].filter((v, i, a) => a.indexOf(v) === i)) {
    const offer = ok(s, { type: 'proposeHelp', player: id, price });
    const acc = offer ? ok(offer, { type: 'answerHelp', player: hero.id, accept: true }) : null;
    if (acc?.combat && heroSide(acc, acc.combat).total > monsterSide(acc, acc.combat).total) return { type: 'proposeHelp', player: id, price };
  }
  return null;
}
