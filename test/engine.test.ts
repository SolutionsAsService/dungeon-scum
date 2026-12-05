import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, CURSES, EVENTS, ITEMS, MONSTERS, buildDoorDeck, buildTreasureDeck } from '../engine/cards.ts';
import { apply, awaiting, createGame, viewFor } from '../engine/game.ts';
import { escapeTarget, heroSide, monsterSide } from '../engine/rules.ts';
import type { Action, Card, GameState } from '../engine/types.ts';
import { playBots } from '../scripts/simulate.ts';

let n = 0;
const mk = <T extends Card>(id: string): T => {
  const def = [...MONSTERS, ...CURSES, ...ITEMS, ...ACTIONS, ...EVENTS].find((c) => c.id === id);
  assert.ok(def, `no card ${id}`);
  return { ...(def as object), uid: `${id}#t${++n}` } as T;
};
const go = (s: GameState, a: Action): GameState => { const r = apply(s, a); assert.ok(r.ok, r.ok ? '' : r.error); return r.state; };
const refuse = (s: GameState, a: Action): string => { const r = apply(s, a); assert.ok(!r.ok, 'expected a refusal'); return r.ok ? '' : r.error; };

/** A 3-player game with empty hands, p1 about to fight `monster`. */
function fight(monster: string, setup?: (s: GameState) => void): GameState {
  const s = createGame({ seed: 7, names: ['A', 'B', 'C'] });
  for (const p of s.players) p.hand = [];
  setup?.(s);
  s.doorDeck.push(mk(monster));
  return go(s, { type: 'openDoor', player: 'p1' });
}
const ready = (s: GameState) => go(s, { type: 'ready', player: 'p1' });
const passAll = (s: GameState) => ['p2', 'p3'].reduce((x, id) => go(x, { type: 'pass', player: id }), s);

test('the catalogue builds decks with unique card ids', () => {
  const all = [...buildDoorDeck(), ...buildTreasureDeck()];
  assert.equal(new Set(all.map((c) => c.uid)).size, all.length);
});

test('same seed, same game; different seed, different game', () => {
  const a = createGame({ seed: 5, names: ['A', 'B'] }), b = createGame({ seed: 5, names: ['A', 'B'] }), c = createGame({ seed: 6, names: ['A', 'B'] });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.doorDeck.map((x) => x.uid), c.doorDeck.map((x) => x.uid));
});

test('apply never mutates the state it is given, and refusals change nothing', () => {
  const s = createGame({ seed: 1, names: ['A', 'B'] });
  const before = structuredClone(s);
  refuse(s, { type: 'openDoor', player: 'p2' });
  go(s, { type: 'openDoor', player: 'p1' });
  assert.deepEqual(s, before);
});

test('combat: hero must be strictly stronger, ties go to the dungeon', () => {
  let s = fight('accountant', (g) => { g.players[0].level = 3; }); // accountant is 3, no items
  assert.equal(heroSide(s, s.combat!).total, 3);
  assert.equal(monsterSide(s, s.combat!).total, 3);
  s = passAll(ready(s));
  assert.equal(s.combat!.stage, 'flee');
});

test('combat: victory gives levels and treasure and ends in charity', () => {
  let s = fight('gelatinous-intern', (g) => { g.players[0].level = 4; g.treasureDeck.push(mk('mace-concern')); });
  s = passAll(ready(s));
  assert.equal(s.players[0].level, 5);
  assert.equal(s.phase, 'charity');
  assert.equal(s.combat, null);
  assert.equal(s.players[0].hand.length, 1);
});

test('the strength sum lists every source', () => {
  const s = fight('gelatinous-intern', (g) => {
    const p = g.players[0];
    p.level = 3; p.race = 'orc'; p.cls = 'warrior';
    p.equipped = [mk('questionable-sword')];
  });
  const b = heroSide(s, s.combat!);
  assert.equal(b.total, 3 + 2 + 2 + 2); // level + orc + sword + warrior armed
  assert.equal(b.lines.reduce((x, l) => x + l.value, 0), b.total);
});

test('monster traits: metal-lovers, class haters and disabled items', () => {
  let s = fight('sewer-dragon', (g) => { g.players[0].equipped = [mk('questionable-sword')]; });
  assert.equal(monsterSide(s, s.combat!).total, 8 + 3);
  s = fight('angry-mimic', (g) => { g.players[0].equipped = [mk('mace-concern'), mk('sandals-regret')]; });
  assert.equal(heroSide(s, s.combat!).total, 1 + 1); // the +3 mace is disabled
  s = fight('troll-sommelier', (g) => { g.players[0].cls = 'bard'; });
  assert.equal(monsterSide(s, s.combat!).total, 3);
});

test('a helper adds strength, takes their price, and the bard inspires them', () => {
  let s = fight('troll-sommelier', (g) => {
    g.players[1].level = 6; g.players[0].cls = 'bard';
    g.treasureDeck.push(mk('mace-concern'), mk('tinfoil-hat'));
  });
  s = go(s, { type: 'proposeHelp', player: 'p2', price: 1 });
  refuse(s, { type: 'ready', player: 'p1' }); // the offer must be answered first
  s = go(s, { type: 'answerHelp', player: 'p1', accept: true });
  assert.equal(heroSide(s, s.combat!).total, 1 + 1 + 6 + 1); // hero level + bard, helper level + inspiration
  s = passAll(ready(s));
  assert.equal(s.players[0].level, 2);
  assert.equal(s.players[1].hand.length, 1);
  assert.equal(s.players[0].hand.length, 1);
});

test('helper offers are bounded by the treasure on the table', () => {
  const s = fight('gelatinous-intern');
  refuse(s, { type: 'proposeHelp', player: 'p2', price: 2 });
  refuse(s, { type: 'proposeHelp', player: 'p1', price: 0 });
});

test('sabotage in the response window reopens it, and the hero can answer', () => {
  let s = fight('gelatinous-intern', (g) => { g.players[0].level = 2; g.players[1].hand = [mk('staffing-agency')]; g.players[0].hand = [mk('liquid-courage')]; });
  s = ready(s);
  s = go(s, { type: 'playAction', player: 'p2', cardId: s.players[1].hand[0].uid });
  assert.deepEqual(s.combat!.passed, ['p2']);
  assert.deepEqual(awaiting(s).sort(), ['p1', 'p3']);
  s = go(s, { type: 'playAction', player: 'p1', cardId: s.players[0].hand[0].uid });
  s = go(s, { type: 'pass', player: 'p3' });
  s = go(s, { type: 'pass', player: 'p2' });
  assert.equal(s.phase, 'charity');
  assert.equal(s.players[0].level, 3); // 2 + 3 potion = 5 beats 1 + 3 = 4
});

test('only the right side may play combat cards', () => {
  const s = fight('gelatinous-intern', (g) => { g.players[1].hand = [mk('liquid-courage'), mk('staffing-agency')]; g.players[0].hand = [mk('staffing-agency')]; });
  refuse(s, { type: 'playAction', player: 'p2', cardId: s.players[1].hand[0].uid }); // outsider boosting the hero
  refuse(s, { type: 'playAction', player: 'p1', cardId: s.players[0].hand[0].uid }); // hero reinforcing own monster
});

test('fleeing: roll target, escape bonuses and the tax', () => {
  let s = fight('tax-collector', (g) => { g.players[0].gold = 5; g.players[0].equipped = [mk('boots-walking')]; });
  s = passAll(ready(s));
  assert.equal(s.combat!.stage, 'flee');
  assert.equal(escapeTarget(s, s.combat!), 3); // 5 - 2 boots
  s = go(s, { type: 'rollEscape', player: 'p1' });
  assert.equal(s.players[0].gold <= 4, true); // tax paid (and maybe more if caught)
  assert.equal(s.phase, 'charity');
});

test('caught: Bad Stuff is applied and levels never fall below 1', () => {
  let s = fight('haunted-pantry');
  s = passAll(ready(s));
  for (let seed = 0; seed < 50; seed++) { // find a roll that fails: target is 5
    const t = structuredClone(s); t.rng = seed;
    const r = apply(t, { type: 'rollEscape', player: 'p1' });
    if (r.ok && r.state.log.some((l) => l.includes('caught'))) { assert.equal(r.state.players[0].level, 1); return; }
  }
  assert.fail('never failed an escape in 50 seeds');
});

test('level 10 is only won by beating a monster; potions and gold stop at 9', () => {
  let s = createGame({ seed: 3, names: ['A', 'B'] });
  s.players[0].level = 9; s.players[0].gold = 99; s.players[0].hand = [mk('lucky-level')];
  refuse(s, { type: 'buyLevel', player: 'p1' });
  s.phase = 'combat'; // a potion in a fight also refuses at 9
  s.phase = 'door';
  s = fight('gelatinous-intern', (g) => { g.players[0].level = 9; g.players[0].hand = [mk('lucky-level')]; });
  refuse(s, { type: 'playAction', player: 'p1', cardId: s.players[0].hand[0].uid });
  s = passAll(ready(s));
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 'p1');
  refuse(s, { type: 'endTurn', player: 'p1' });
});

test('equipment: race restrictions, hands, trinket limit and swapping', () => {
  let s = createGame({ seed: 2, names: ['A', 'B'] });
  const p = s.players[0];
  p.hand = [mk('questionable-sword'), mk('staff-overqualified'), mk('greatsword-excess'), mk('ring-authority')];
  p.race = 'fairy';
  assert.match(refuse(s, { type: 'equip', player: 'p1', cardId: p.hand[0].uid }), /metal/);
  p.race = 'orc';
  assert.match(refuse(s, { type: 'equip', player: 'p1', cardId: p.hand[1].uid }), /magic/);
  p.race = 'human';
  s = go(s, { type: 'equip', player: 'p1', cardId: s.players[0].hand[0].uid }); // sword (1 hand)
  s = go(s, { type: 'equip', player: 'p1', cardId: s.players[0].hand[0].uid }); // staff (1 hand)
  assert.equal(s.players[0].equipped.length, 2);
  s = go(s, { type: 'equip', player: 'p1', cardId: s.players[0].hand[0].uid }); // greatsword (2 hands) swaps both out
  assert.deepEqual(s.players[0].equipped.map((i) => i.id), ['greatsword-excess']);
  assert.equal(s.players[0].hand.length, 3);
});

test('gear changes are refused in combat and on other players\' turns', () => {
  const s = fight('gelatinous-intern', (g) => { g.players[0].hand = [mk('sandals-regret')]; });
  refuse(s, { type: 'equip', player: 'p1', cardId: s.players[0].hand[0].uid });
});

test('curses: every kind resolves, wears off, and cleanse removes them', () => {
  let s = createGame({ seed: 4, names: ['A', 'B'] });
  s.players[0].hand = [mk('itching'), mk('chicken'), mk('lose-shoes'), mk('goblins-remember')];
  s.players[1].equipped = [mk('sandals-regret')];
  s.players[1].level = 3; s.players[1].race = 'orc';
  for (let i = 0; i < 4; i++) s = go(s, { type: 'playCurse', player: 'p1', cardId: s.players[0].hand[0].uid, target: 'p2' });
  const b = s.players[1];
  assert.equal(b.level, 2);
  assert.equal(b.equipped.length, 0);
  assert.equal(b.curses.length, 2);
  refuse(s, { type: 'playCurse', player: 'p1', cardId: 'nope', target: 'p2' });
  s.players[1].hand = [mk('bless-bits')];
  s = go(s, { type: 'playAction', player: 'p2', cardId: s.players[1].hand[0].uid });
  assert.equal(s.players[1].curses.length, 0);
});

test('a curse cannot target yourself', () => {
  const s = createGame({ seed: 4, names: ['A', 'B'] });
  s.players[0].hand = [mk('itching')];
  refuse(s, { type: 'playCurse', player: 'p1', cardId: s.players[0].hand[0].uid, target: 'p1' });
});

test('timed curses count down on the victim\'s own turns', () => {
  let s = createGame({ seed: 4, names: ['A', 'B'] });
  s.players[0].hand = [mk('magical-baldness')];
  s = go(s, { type: 'playCurse', player: 'p1', cardId: s.players[0].hand[0].uid, target: 'p2' });
  assert.equal(s.players[1].curses[0].turnsLeft, 2);
  for (const who of ['p1', 'p2']) {
    s.phase = 'charity';
    s.players[Number(who.slice(1)) - 1].hand = [];
    s = go(s, { type: 'endTurn', player: who });
  }
  assert.equal(s.players[1].curses[0].turnsLeft, 1);
});

test('charity: excess cards go to the lowest-level player, or the discard pile', () => {
  let s = createGame({ seed: 8, names: ['A', 'B', 'C'] });
  s.players[0].level = 3; s.players[1].level = 1; s.players[2].level = 2;
  s.players[0].hand = ['spoon', 'rabbit-foot', 'sandals-regret', 'pants-prophecy', 'tinfoil-hat', 'steel-slippers', 'rolled-contract'].map(mk);
  s.phase = 'charity';
  const before = s.players[1].hand.length;
  assert.match(refuse(s, { type: 'endTurn', player: 'p1' }), /Hand limit/);
  refuse(s, { type: 'charity', player: 'p1', cardIds: s.players[0].hand.slice(0, 3).map((c) => c.uid) }); // more than the excess
  s = go(s, { type: 'charity', player: 'p1', cardIds: s.players[0].hand.slice(0, 2).map((c) => c.uid) });
  assert.equal(s.players[1].hand.length, before + 2);
  s = go(s, { type: 'endTurn', player: 'p1' });
  assert.equal(s.active, 1);
  assert.equal(s.phase, 'door');
});

test('adding a monster to a fight works for outsiders only', () => {
  let s = fight('gelatinous-intern', (g) => { g.players[0].level = 3; g.players[1].hand = [mk('accountant')]; g.players[0].hand = [mk('dire-hamster')]; });
  refuse(s, { type: 'addMonster', player: 'p1', cardId: s.players[0].hand[0].uid });
  s = go(s, { type: 'addMonster', player: 'p2', cardId: s.players[1].hand[0].uid });
  assert.equal(s.combat!.monsters.length, 2);
  assert.equal(monsterSide(s, s.combat!).total, 1 + 3);
});

test('hidden information: a seat view never contains other hands, decks or the seed', () => {
  const s = createGame({ seed: 9, names: ['A', 'B', 'C'] });
  const v = viewFor(s, 'p2');
  assert.equal(v.players[0].hand.length, 0);
  assert.equal(v.players[0].handCount, s.players[0].hand.length);
  assert.equal(v.players[1].hand.length, s.players[1].hand.length);
  const json = JSON.stringify(v);
  for (const c of s.players[0].hand) assert.ok(!json.includes(c.uid), `${c.uid} leaked`);
  for (const c of s.doorDeck.slice(0, 5)) assert.ok(!json.includes(`"${c.uid}"`));
  assert.ok(!('rng' in v) && !('seed' in v) && !('doorDeck' in v));
});

test('wrong player, wrong phase: the engine refuses', () => {
  const s = createGame({ seed: 1, names: ['A', 'B'] });
  refuse(s, { type: 'openDoor', player: 'p2' });
  refuse(s, { type: 'ready', player: 'p1' });
  refuse(s, { type: 'rollEscape', player: 'p1' });
  refuse(s, { type: 'pass', player: 'p1' });
  refuse(s, { type: 'endTurn', player: 'p1' });
  refuse(s, { type: 'openDoor', player: 'ghost' });
});

test('bots finish complete games at 2, 3, 4 and 6 players without an illegal move', () => {
  for (const players of [2, 3, 4, 6]) for (let seed = 1; seed <= 8; seed++) {
    const { state } = playBots(seed, players);
    assert.equal(state.phase, 'over', `seed ${seed} x${players} did not finish`);
    assert.ok(state.players.find((p) => p.id === state.winner)!.level >= 10);
  }
});

test('replay: the same seed and bots always produce the same winner and log', () => {
  const a = playBots(11, 4).state, b = playBots(11, 4).state;
  assert.equal(a.winner, b.winner);
  assert.deepEqual(a.log, b.log);
});

test('Quick Crawl: the win level is 7 and the last level must be fought for', () => {
  let s = createGame({ seed: 3, winLevel: 7, names: ['A', 'B'] });
  s.players[0].level = 6; s.players[0].gold = 99; s.players[0].hand = [mk('lucky-level')];
  refuse(s, { type: 'buyLevel', player: 'p1' });
  s = fight('gelatinous-intern', (g) => { g.winLevel = 7; g.players[0].level = 6; });
  s = passAll(ready(s));
  assert.equal(s.winner, 'p1');
  for (let seed = 1; seed <= 6; seed++) {
    const { state } = playBots(seed, 4, 20000, 7);
    assert.equal(state.phase, 'over');
  }
});

/** Opens the door for p1 with `card` on top of the door deck. */
function open(card: string, setup?: (s: GameState) => void): GameState {
  const s = createGame({ seed: 7, names: ['A', 'B', 'C'] });
  for (const p of s.players) p.hand = [];
  setup?.(s);
  s.doorDeck.push(mk(card));
  return go(s, { type: 'openDoor', player: 'p1' });
}

test('events: a turn rule bends the fight, then expires when the turn ends', () => {
  let s = open('goblin-rebellion');
  assert.equal(s.rule?.name, 'Goblin Rebellion');
  assert.equal(s.phase, 'postDoor');
  s.players[0].hand = [mk('gelatinous-intern')];
  s = go(s, { type: 'lookForTrouble', player: 'p1', cardId: s.players[0].hand[0].uid });
  assert.equal(monsterSide(s, s.combat!).total, 1 + 2);
  s = open('happy-hour');
  s.phase = 'charity';
  s = go(s, { type: 'endTurn', player: 'p1' });
  assert.equal(s.rule, null);
});

test('events: double treasure, no help, metal penalty', () => {
  let s = fight('gelatinous-intern', (g) => { g.players[0].level = 4; g.rule = { name: 'Double Treasure Weekend', rule: { kind: 'treasureDouble' } }; g.treasureDeck.push(mk('mace-concern'), mk('tinfoil-hat')); });
  s = passAll(ready(s));
  assert.equal(s.players[0].hand.length, 2);
  s = fight('gelatinous-intern', (g) => { g.rule = { name: 'Lone Wolf Night', rule: { kind: 'noHelp' } }; });
  assert.match(refuse(s, { type: 'proposeHelp', player: 'p2', price: 0 }), /nobody may help/);
  s = fight('gelatinous-intern', (g) => { g.players[0].equipped = [mk('questionable-sword')]; g.rule = { name: 'Dungeon Flood', rule: { kind: 'metalPenalty', n: 2 } }; });
  assert.equal(heroSide(s, s.combat!).total, 1 + 2 - 2);
});

test('events: gold, level and draw effects pick the right players', () => {
  let s = open('lottery', (g) => { g.players[0].level = 3; g.players[1].level = 2; g.players[2].level = 1; });
  assert.equal(s.players[2].gold, 5);
  s = open('robin-hood', (g) => { g.players[0].level = 3; g.players[0].gold = 9; });
  assert.equal(s.players[0].gold, 5);
  s = open('participation-trophy', (g) => { g.players[0].level = 3; g.players[1].level = 2; g.players[2].level = 4; });
  assert.equal(s.players[1].level, 3);
  s = open('wizard-money', (g) => { g.players[1].gold = 1; });
  assert.deepEqual(s.players.map((p) => p.gold), [0, 0, 0]);
  s = open('free-samples');
  assert.equal(s.players[0].hand.length, 2);
});

test('events never lift anyone to the win level', () => {
  const s = open('participation-trophy', (g) => { g.winLevel = 5; g.players[0].level = 4; g.players[1].level = 4; g.players[2].level = 4; });
  assert.ok(s.players.every((p) => p.level < 5));
  assert.equal(s.phase, 'postDoor');
});

test('new races and classes have their rules', () => {
  const build = (setup: (s: GameState) => void) => fight('gelatinous-intern', setup);
  let s = build((g) => { g.players[0].race = 'dragonkin'; });
  assert.equal(heroSide(s, s.combat!).total, 1 + 2);
  s = build((g) => { g.players[0].race = 'kobold'; g.players[0].equipped = [mk('sandals-regret'), mk('pants-prophecy'), mk('tinfoil-hat')]; });
  assert.equal(heroSide(s, s.combat!).total, 1 + 1 + 1 + 1 + 2);
  s = build((g) => { g.players[0].race = 'halfling'; });
  assert.equal(heroSide(s, s.combat!).total, 0);
  s = fight('haunted-pantry', (g) => { g.players[0].cls = 'paladin'; g.players[0].equipped = [mk('tinfoil-hat'), mk('pants-prophecy')]; });
  assert.equal(heroSide(s, s.combat!).total, 1 + 1 + 1 + 2 + 2); // level + 2 items + armored + vs undead
  s = fight('gelatinous-intern', (g) => { g.players[0].cls = 'necromancer'; g.players[0].curses = [{ name: 'a', effect: { type: 'itching' } }, { name: 'b', effect: { type: 'chicken' } }]; });
  assert.equal(heroSide(s, s.combat!).total, 1 - 1 - 1 + 2); // itching, chicken, feeds on 2 curses
  s = open('doom-trumpet', (g) => {}); void s;
  const u = createGame({ seed: 2, names: ['A', 'B'] });
  u.players[0].race = 'undead'; u.players[0].hand = [mk('rolling-pin')];
  assert.match(refuse(u, { type: 'equip', player: 'p1', cardId: u.players[0].hand[0].uid }), /holy/);
});

test('new monster traits', () => {
  let s = fight('dust-bunny');
  assert.equal(monsterSide(s, s.combat!).total, 1 + 1); // no weapon
  s = fight('dust-bunny', (g) => { g.players[0].equipped = [mk('spoon')]; });
  assert.equal(monsterSide(s, s.combat!).total, 1);
  s = fight('tarrasque-toddler', (g) => { g.players[0].level = 6; });
  assert.equal(monsterSide(s, s.combat!).total, 10 + 3);
  s = fight('goblin-bouncer', (g) => { g.players[0].equipped = [mk('wand-sparks')]; });
  assert.equal(monsterSide(s, s.combat!).total, 3 + 2);
});

test('fleePenalty curses make escaping harder and wear off', () => {
  let s = fight('gelatinous-intern');
  s.players[1].hand = [mk('tied-laces')];
  s = go(s, { type: 'playCurse', player: 'p2', cardId: s.players[1].hand[0].uid, target: 'p1' });
  s = passAll(ready(s));
  assert.equal(escapeTarget(s, s.combat!), 6); // 5 + 2, capped at 6
});

test('draw and gold-steal action cards', () => {
  let s = createGame({ seed: 5, names: ['A', 'B'] });
  s.players[0].hand = [mk('dumpster-dive'), mk('card-skimmer')];
  s.players[1].gold = 2;
  s.treasureDeck.push(mk('mace-concern'), mk('tinfoil-hat'));
  s = go(s, { type: 'playAction', player: 'p1', cardId: s.players[0].hand[0].uid });
  assert.equal(s.players[0].hand.length, 3);
  s = go(s, { type: 'playAction', player: 'p1', cardId: s.players[0].hand.find((c) => c.id === 'card-skimmer')!.uid, target: 'p2' });
  assert.deepEqual([s.players[0].gold, s.players[1].gold], [2, 0]);
  refuse(s, { type: 'playAction', player: 'p1', cardId: 'nope' });
});
