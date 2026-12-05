// The deterministic rules engine. State in, action in, new state out. No I/O, no clock, no Math.random.
// A server runs apply() and never trusts a client for outcomes; the browser slice runs the same function locally.
import { buildDoorDeck, buildTreasureDeck } from './cards.ts';
import { canEquip, charityRecipient, escapeTarget, fleeTax, handLimit, heroWins, itemsToSwap, heroSide, monsterSide } from './rules.ts';
import type { Breakdown } from './rules.ts';
import type { Action, BadStuff, Card, Combat, CurseEffect, GameState, ItemCard, MonsterCard, Player, Result } from './types.ts';
import { MAX_LEVEL } from './types.ts';

export const BUY_COST = 6;

// ---- seeded randomness (mulberry32); the seed lives in the state so replays are exact -----------
function rand(d: GameState): number {
  d.rng = (d.rng + 0x6d2b79f5) >>> 0;
  let t = d.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle<T>(d: GameState, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(d) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const d6 = (d: GameState) => 1 + Math.floor(rand(d) * 6);

function log(d: GameState, msg: string): void {
  d.log.push(msg);
  if (d.log.length > 300) d.log.splice(0, d.log.length - 300);
}

export function createGame(opts: { seed: number; names: string[]; winLevel?: number }): GameState {
  if (opts.names.length < 2 || opts.names.length > 6) throw new Error('2 to 6 players');
  const d: GameState = {
    seed: opts.seed, rng: opts.seed >>> 0, winLevel: opts.winLevel ?? MAX_LEVEL, turnNumber: 1, active: 0, phase: 'door', players: [],
    doorDeck: [], treasureDeck: [], doorDiscard: [], treasureDiscard: [], combat: null, rule: null, combatSerial: 0, winner: null, log: [],
  };
  d.doorDeck = shuffle(d, buildDoorDeck());
  d.treasureDeck = shuffle(d, buildTreasureDeck());
  d.players = opts.names.map((name, i) => ({
    id: `p${i + 1}`, name, level: 1, race: null, cls: null, gold: 0, hand: [], equipped: [], curses: [], raceCard: null, classCard: null,
  }));
  for (const p of d.players) {
    for (let i = 0; i < 3; i++) dealTo(d, p, 'door');
    for (let i = 0; i < 2; i++) { // starting hands hold no gold: coins are a reward, not a head start
      let c = draw(d, 'treasure');
      while (c && c.kind === 'gold') { d.treasureDeck.unshift(c); c = draw(d, 'treasure'); }
      if (c) p.hand.push(c);
    }
  }
  log(d, `${d.players[0].name} opens the dungeon. First to Level ${d.winLevel} by beating a monster wins.`);
  return d;
}

// ---- deck plumbing ---------------------------------------------------------------------------
function draw(d: GameState, deck: 'door' | 'treasure'): Card | null {
  const pile = deck === 'door' ? d.doorDeck : d.treasureDeck;
  const disc = deck === 'door' ? d.doorDiscard : d.treasureDiscard;
  if (!pile.length && disc.length) pile.push(...shuffle(d, disc.splice(0)));
  return pile.pop() ?? null;
}
function discardCard(d: GameState, c: Card): void {
  (c.deck === 'door' ? d.doorDiscard : d.treasureDiscard).push(c);
}
function dealTo(d: GameState, p: Player, deck: 'door' | 'treasure'): Card | null {
  const c = draw(d, deck);
  if (!c) return null;
  if (c.kind === 'gold') { p.gold += c.amount; discardCard(d, c); log(d, `${p.name} finds ${c.amount} gold (${c.name}).`); return c; }
  p.hand.push(c);
  return c;
}
function takeFromHand(p: Player, uid: string): Card | undefined {
  const i = p.hand.findIndex((c) => c.uid === uid);
  return i < 0 ? undefined : p.hand.splice(i, 1)[0];
}
function setLevel(d: GameState, p: Player, level: number, cap: number): void {
  p.level = Math.max(1, Math.min(cap, level));
}

// ---- effects ---------------------------------------------------------------------------------
function applyCurse(d: GameState, target: Player, effect: CurseEffect, name: string): void {
  switch (effect.type) {
    case 'loseLevel': setLevel(d, target, target.level - effect.n, MAX_LEVEL); log(d, `${target.name} loses ${effect.n} level (${name}).`); break;
    case 'loseSlot': {
      const i = target.equipped.findIndex((it) => it.slot === effect.slot);
      if (i >= 0) { const [it] = target.equipped.splice(i, 1); discardCard(d, it); log(d, `${target.name} loses ${it.name} (${name}).`); }
      else log(d, `${name} finds nothing to take from ${target.name}.`);
      break;
    }
    case 'loseGold': { const n = Math.min(target.gold, effect.n); target.gold -= n; log(d, `${target.name} loses ${n} gold (${name}).`); break; }
    case 'discardHand': {
      for (let k = 0; k < effect.n && target.hand.length; k++) discardCard(d, target.hand.splice(Math.floor(rand(d) * target.hand.length), 1)[0]);
      log(d, `${target.name} discards up to ${effect.n} cards (${name}).`);
      break;
    }
    case 'combatPenalty': case 'fleePenalty': target.curses.push({ name, effect, turnsLeft: effect.turns }); log(d, `${target.name} suffers ${name}.`); break;
    case 'weaponSpoon': case 'chicken': case 'itching':
      { // these wear off after 3 of the target's own turns, so nobody is stuck at the bottom forever
        const have = target.curses.find((c) => c.effect.type === effect.type);
        if (have) have.turnsLeft = 3; else target.curses.push({ name, effect, turnsLeft: 3 });
      }
      log(d, `${target.name} suffers ${name}.`);
      break;
  }
}

function pickWho(d: GameState, who: 'all' | 'active' | 'lowest' | 'highest'): Player[] {
  if (who === 'all') return d.players;
  if (who === 'active') return [d.players[d.active]];
  const by = d.players.reduce((a, b) => (who === 'lowest' ? (b.level < a.level ? b : a) : b.level > a.level ? b : a));
  return [by];
}

function applyEvent(d: GameState, card: Extract<Card, { kind: 'event' }>): void {
  const e = card.effect;
  log(d, `EVENT: ${card.name}! ${card.text}`);
  if (e.type === 'rule') { d.rule = { name: card.name, rule: e.rule }; return; }
  for (const p of pickWho(d, e.who)) {
    if (e.type === 'gold') p.gold = Math.max(0, p.gold + e.n);
    else if (e.type === 'draw') for (let i = 0; i < e.n; i++) dealTo(d, p, 'treasure');
    else if (e.type === 'level') setLevel(d, p, Math.min(p.level + e.n, e.n > 0 ? d.winLevel - 1 : d.winLevel), d.winLevel);
    else if (e.type === 'discard') applyCurse(d, p, { type: 'discardHand', n: e.n }, card.name);
    else if (e.type === 'curse') applyCurse(d, p, e.effect, card.name);
  }
}

function applyBadStuff(d: GameState, p: Player, bad: BadStuff, from: string): void {
  switch (bad.type) {
    case 'loseLevels': setLevel(d, p, p.level - bad.n, MAX_LEVEL); log(d, `Bad Stuff from ${from}: ${p.name} loses ${bad.n} level(s).`); break;
    case 'loseGold': { const n = Math.min(p.gold, bad.n); p.gold -= n; log(d, `Bad Stuff from ${from}: ${p.name} loses ${n} gold.`); break; }
    case 'discardHand': applyCurse(d, p, { type: 'discardHand', n: bad.n }, from); break;
    case 'loseItems': {
      const best = [...p.equipped].sort((a, b) => b.bonus - a.bonus).slice(0, bad.n);
      for (const it of best) { p.equipped.splice(p.equipped.indexOf(it), 1); discardCard(d, it); }
      log(d, `Bad Stuff from ${from}: ${p.name} loses ${best.length ? best.map((i) => i.name).join(', ') : 'nothing (no items!)'}.`);
      break;
    }
    case 'strip': for (const it of p.equipped.splice(0)) discardCard(d, it); log(d, `Bad Stuff from ${from}: ${p.name} is stripped of all equipment.`); break;
    case 'curse': applyCurse(d, p, bad.effect, bad.label); break;
  }
}

// ---- combat ----------------------------------------------------------------------------------
function startCombat(d: GameState, m: MonsterCard): void {
  d.combatSerial++;
  d.combat = { serial: d.combatSerial, stage: 'fight', monsters: [m], heroBonus: 0, monsterBonus: 0, fleeMod: 0, helper: null, proposal: null, passed: [], fleeTaxPaid: false };
  d.phase = 'combat';
  log(d, `${d.players[d.active].name} meets ${m.name} (level ${m.level}).`);
}

function endCombat(d: GameState): void {
  for (const m of d.combat!.monsters) discardCard(d, m);
  d.combat = null;
  d.phase = 'charity';
}

function resolveCombat(d: GameState): void {
  const c = d.combat!;
  const hero = d.players[d.active];
  const h = heroSide(d, c).total, m = monsterSide(d, c).total;
  if (heroWins(d, c)) {
    const levels = c.monsters.reduce((n, x) => n + x.rewardLevels, 0) + (d.winLevel < MAX_LEVEL ? 1 : 0); // Quick Crawl: every win is worth an extra level
    const treasures = c.monsters.reduce((n, x) => n + x.rewardTreasures, 0) * (d.rule?.rule.kind === 'treasureDouble' ? 2 : 1);
    log(d, `${hero.name} wins ${h} to ${m}! +${levels} level(s), ${treasures} treasure(s).`);
    setLevel(d, hero, hero.level + levels, d.winLevel);
    let forHero = treasures;
    if (c.helper) {
      const helper = d.players.find((p) => p.id === c.helper!.id)!;
      const cut = Math.min(c.helper.price, treasures);
      for (let i = 0; i < cut; i++) dealTo(d, helper, 'treasure');
      forHero -= cut;
      log(d, `${helper.name} collects ${cut} treasure(s) for helping.`);
    }
    for (let i = 0; i < forHero; i++) dealTo(d, hero, 'treasure');
    endCombat(d);
    if (hero.level >= d.winLevel) { d.phase = 'over'; d.winner = hero.id; log(d, `${hero.name} reaches Level ${d.winLevel} and wins the dungeon!`); }
  } else {
    log(d, `${hero.name} loses ${h} to ${m} and must flee.`);
    c.stage = 'flee';
    c.passed = [];
  }
}

// ---- helpers ---------------------------------------------------------------------------------
const err = (error: string): Result => ({ ok: false, error });

/** Who the engine is waiting on right now. Anyone not listed may still play cards where the rules allow. */
export function awaiting(s: GameState): string[] {
  if (s.phase === 'over') return [];
  if (s.phase === 'combat' && s.combat?.stage === 'response') return s.players.filter((p) => !s.combat!.passed.includes(p.id)).map((p) => p.id);
  return [s.players[s.active].id];
}

export function apply(state: GameState, a: Action): Result {
  if (state.phase === 'over') return err('The game is over');
  const d = structuredClone(state);
  const p = d.players.find((x) => x.id === a.player);
  if (!p) return err('Unknown player');
  const hero = d.players[d.active];
  const isActive = p.id === hero.id;
  const c = d.combat;
  const quiet = d.phase === 'door' || d.phase === 'postDoor' || d.phase === 'charity';
  const reopen = () => { if (c?.stage === 'response') c.passed = [p.id]; };

  switch (a.type) {
    case 'openDoor': {
      if (!isActive || d.phase !== 'door') return err('Only the active player opens the door, at the start of a turn');
      const card = draw(d, 'door');
      d.phase = 'postDoor';
      if (!card) { log(d, 'The door deck is empty.'); break; }
      if (card.kind === 'monster') startCombat(d, card);
      else if (card.kind === 'event') { applyEvent(d, card); discardCard(d, card); }
      else if (card.kind === 'curse') { log(d, `${p.name} opens the door: ${card.name}!`); applyCurse(d, p, card.effect, card.name); discardCard(d, card); }
      else { p.hand.push(card); log(d, `${p.name} opens the door and finds ${card.name}.`); }
      break;
    }
    case 'lookForTrouble': {
      if (!isActive || d.phase !== 'postDoor') return err('You can only look for trouble after a quiet door');
      const card = p.hand.find((x) => x.uid === a.cardId);
      if (!card || card.kind !== 'monster') return err('Pick a monster from your hand');
      takeFromHand(p, card.uid);
      startCombat(d, card);
      break;
    }
    case 'lootRoom': {
      if (!isActive || d.phase !== 'postDoor') return err('You can only loot after a quiet door');
      const got = dealTo(d, p, 'door');
      d.phase = 'charity';
      log(d, `${p.name} loots the room and draws a card${got ? '' : ' (the deck is empty)'}.`);
      break;
    }
    case 'equip': case 'unequip': case 'setIdentity': case 'buyLevel': {
      if (!isActive || !quiet) return err('Change your gear on your own turn, outside combat');
      if (a.type === 'buyLevel') {
        if (p.gold < BUY_COST) return err(`A level costs ${BUY_COST} gold`);
        if (p.level >= d.winLevel - 1) return err('The last level must be won in combat');
        p.gold -= BUY_COST; p.level++; log(d, `${p.name} buys a level for ${BUY_COST} gold.`);
      } else if (a.type === 'unequip') {
        const i = p.equipped.findIndex((x) => x.uid === a.cardId);
        if (i < 0) return err('Not equipped');
        p.hand.push(p.equipped.splice(i, 1)[0]);
      } else if (a.type === 'equip') {
        const card = p.hand.find((x) => x.uid === a.cardId);
        if (!card || card.kind !== 'item') return err('Pick an item from your hand');
        const why = canEquip(p, card);
        if (why) return err(why);
        for (const out of itemsToSwap(p, card)) { p.equipped.splice(p.equipped.indexOf(out), 1); p.hand.push(out); }
        takeFromHand(p, card.uid);
        p.equipped.push(card);
        log(d, `${p.name} equips ${card.name}.`);
      } else {
        const card = p.hand.find((x) => x.uid === a.cardId);
        if (!card || (card.kind !== 'race' && card.kind !== 'class')) return err('Pick a race or class card');
        takeFromHand(p, card.uid);
        if (card.kind === 'race') { if (p.raceCard) discardCard(d, p.raceCard); p.race = card.race; p.raceCard = card; }
        else { if (p.classCard) discardCard(d, p.classCard); p.cls = card.cls; p.classCard = card; }
        log(d, `${p.name} becomes ${card.name}.`);
        // Race change may make worn items illegal: they go back to the hand.
        for (const it of [...p.equipped]) if (canEquip(p, it)) { p.equipped.splice(p.equipped.indexOf(it), 1); p.hand.push(it); log(d, `${p.name} can no longer use ${it.name}.`); }
      }
      break;
    }
    case 'playCurse': {
      const card = p.hand.find((x) => x.uid === a.cardId);
      const target = d.players.find((x) => x.id === a.target);
      if (!card || card.kind !== 'curse') return err('Pick a curse from your hand');
      if (!target || target.id === p.id) return err('Curse somebody else');
      takeFromHand(p, card.uid);
      log(d, `${p.name} plays ${card.name} on ${target.name}.`);
      applyCurse(d, target, card.effect, card.name);
      discardCard(d, card);
      reopen();
      break;
    }
    case 'playAction': {
      const card = p.hand.find((x) => x.uid === a.cardId);
      if (!card || card.kind !== 'action') return err('Pick an action card from your hand');
      const e = card.effect;
      const inFight = d.phase === 'combat' && !!c;
      if (e.type === 'combat') {
        if (!inFight) return err('Only usable in combat');
        if (c!.stage === 'flee') return err('The fight is over: you are fleeing');
        const onHeroSide = c!.helper?.id === p.id || isActive;
        if (e.side === 'hero' && !onHeroSide) return err('Only the hero or their helper can boost the hero');
        if (e.side === 'monster' && onHeroSide) return err('Reinforce the monster from the other side of the table');
        if (e.side === 'hero') c!.heroBonus += e.n; else c!.monsterBonus += e.n;
      } else if (e.type === 'flee') {
        if (!inFight) return err('Only usable in combat');
        if ((e.n > 0) !== isActive) return err(e.n > 0 ? 'Only the fleeing hero can play this' : 'Play this against somebody else');
        c!.fleeMod += e.n;
      } else if (e.type === 'cleanse') {
        p.curses = [];
      } else if (e.type === 'level') {
        if (p.level >= d.winLevel - 1) return err('The last level must be won in combat');
        p.level++;
      } else if (e.type === 'draw') {
        for (let i = 0; i < e.n; i++) dealTo(d, p, 'treasure');
      } else if (e.type === 'goldSteal') {
        const t = d.players.find((x) => x.id === a.target);
        if (!t || t.id === p.id || t.gold < 1) return err('Pick another player who has gold');
        const n = Math.min(e.n, t.gold); t.gold -= n; p.gold += n;
        log(d, `${p.name} takes ${n} gold from ${t.name}.`);
      } else if (e.type === 'steal') {
        const t = d.players.find((x) => x.id === a.target);
        if (!t || t.id === p.id || !t.hand.length) return err('Pick another player who has cards');
        p.hand.push(t.hand.splice(Math.floor(rand(d) * t.hand.length), 1)[0]);
        log(d, `${p.name} steals a card from ${t.name}.`);
      }
      takeFromHand(p, card.uid);
      discardCard(d, card);
      log(d, `${p.name} plays ${card.name}.`);
      reopen();
      break;
    }
    case 'addMonster': {
      const card = p.hand.find((x) => x.uid === a.cardId);
      if (!card || card.kind !== 'monster') return err('Pick a monster from your hand');
      if (d.phase !== 'combat' || !c || c.stage === 'flee') return err('There is no fight to join');
      if (isActive || c.helper?.id === p.id) return err('Sabotage somebody else');
      takeFromHand(p, card.uid);
      c.monsters.push(card);
      log(d, `${p.name} adds ${card.name} to the fight!`);
      reopen();
      break;
    }
    case 'proposeHelp': {
      if (!c || c.stage !== 'fight' || isActive) return err('You can only offer help during the active hero\'s fight');
      if (d.rule?.rule.kind === 'noHelp') return err(`${d.rule.name}: nobody may help this turn`);
      if (c.helper || c.proposal) return err('The fight already has a helper or a pending offer');
      const total = c.monsters.reduce((n, m) => n + m.rewardTreasures, 0);
      if (!Number.isInteger(a.price) || a.price < 0 || a.price > total) return err(`Ask for 0 to ${total} treasures`);
      c.proposal = { id: p.id, price: a.price };
      log(d, `${p.name} offers to help ${hero.name} for ${a.price} treasure(s).`);
      break;
    }
    case 'answerHelp': {
      if (!c || !isActive || !c.proposal) return err('Nothing to answer');
      const who = d.players.find((x) => x.id === c.proposal!.id)!;
      if (a.accept) { c.helper = c.proposal; log(d, `${hero.name} accepts ${who.name}'s help (${c.proposal.price} treasure(s)).`); }
      else log(d, `${hero.name} turns down ${who.name}.`);
      c.proposal = null;
      break;
    }
    case 'ready': {
      if (!c || !isActive || c.stage !== 'fight') return err('Not your fight to start');
      if (c.proposal) return err('Answer the pending offer first');
      c.stage = 'response';
      c.passed = [p.id];
      log(d, `${hero.name} is ready. The table may respond.`);
      break;
    }
    case 'pass': {
      if (!c || c.stage !== 'response' || c.passed.includes(p.id)) return err('Nothing to pass on');
      c.passed.push(p.id);
      if (d.players.every((x) => c.passed.includes(x.id))) resolveCombat(d);
      break;
    }
    case 'rollEscape': {
      if (!c || !isActive || c.stage !== 'flee') return err('You are not fleeing');
      const tax = Math.min(hero.gold, fleeTax(c));
      if (tax) { hero.gold -= tax; log(d, `${hero.name} pays ${tax} gold to flee.`); }
      const need = escapeTarget(d, c), roll = d6(d);
      if (roll >= need) log(d, `${hero.name} rolls ${roll} (needs ${need}) and escapes!`);
      else {
        log(d, `${hero.name} rolls ${roll} (needs ${need}) and is caught.`);
        for (const m of c.monsters) applyBadStuff(d, hero, m.badStuff, m.name);
      }
      endCombat(d);
      break;
    }
    case 'charity': {
      if (!isActive || (d.phase !== 'postDoor' && d.phase !== 'charity')) return err('Charity happens at the end of your turn');
      const excess = p.hand.length - handLimit(p);
      const ids = [...new Set(a.cardIds)];
      if (excess <= 0 || ids.length < 1 || ids.length > excess) return err(`Give away between 1 and ${Math.max(0, excess)} cards`);
      const to = charityRecipient(d, p);
      for (const id of ids) {
        const card = takeFromHand(p, id);
        if (!card) return err('Card not in hand');
        if (to) to.hand.push(card); else discardCard(d, card);
      }
      log(d, to ? `${p.name} gives ${ids.length} card(s) to ${to.name}.` : `${p.name} discards ${ids.length} card(s).`);
      break;
    }
    case 'endTurn': {
      if (!isActive || (d.phase !== 'postDoor' && d.phase !== 'charity')) return err('You cannot end your turn yet');
      if (p.hand.length > handLimit(p)) return err(`Hand limit is ${handLimit(p)}: give away ${p.hand.length - handLimit(p)} card(s)`);
      d.rule = null;
      for (const cu of p.curses) if (cu.turnsLeft !== undefined) cu.turnsLeft--;
      p.curses = p.curses.filter((cu) => cu.turnsLeft === undefined || cu.turnsLeft > 0);
      d.active = (d.active + 1) % d.players.length;
      d.turnNumber++;
      d.phase = 'door';
      log(d, `${d.players[d.active].name}'s turn.`);
      break;
    }
    default: return err('Unknown action');
  }
  return { ok: true, state: d };
}

// ---- what a player is allowed to see ---------------------------------------------------------
export interface PlayerView extends Omit<Player, 'hand'> { hand: Card[]; handCount: number; handLimit: number }
export interface GameView extends Omit<GameState, 'players' | 'doorDeck' | 'treasureDeck' | 'doorDiscard' | 'treasureDiscard' | 'rng' | 'seed'> {
  me: string;
  players: PlayerView[];
  doorDeckCount: number;
  treasureDeckCount: number;
  awaiting: string[];
  /** Strength sums computed by the engine, so a client never has to (it lacks the hidden cards). */
  combatInfo: { hero: Breakdown; monster: Breakdown; escapeTarget: number; fleeTax: number } | null;
}
/** Redacted copy of the state for one seat: opponents' hands, the decks and the RNG stay on the server. */
export function viewFor(s: GameState, playerId: string): GameView {
  const { players, doorDeck, treasureDeck, doorDiscard, treasureDiscard, rng, seed, ...rest } = s;
  return structuredClone({
    ...rest,
    me: playerId,
    doorDeckCount: doorDeck.length + doorDiscard.length,
    treasureDeckCount: treasureDeck.length + treasureDiscard.length,
    awaiting: awaiting(s),
    combatInfo: s.combat ? { hero: heroSide(s, s.combat), monster: monsterSide(s, s.combat), escapeTarget: escapeTarget(s, s.combat), fleeTax: fleeTax(s.combat) } : null,
    players: players.map((p) => ({ ...p, hand: p.id === playerId ? p.hand : [], handCount: p.hand.length, handLimit: handLimit(p) })),
  });
}
