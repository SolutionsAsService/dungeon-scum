// Guards for card contributors: a bad card should fail here with a clear message, not deep inside a game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, CURSES, EVENTS, GOLD, ITEMS, MONSTERS, RACE_CARDS, CLASS_CARDS, buildDoorDeck, buildTreasureDeck } from '../engine/cards.ts';

const all = [...MONSTERS, ...CURSES, ...EVENTS, ...ITEMS, ...ACTIONS, ...GOLD, ...RACE_CARDS, ...CLASS_CARDS];

test('card ids are unique, kebab-case, and every card has a name, rules text and flavor', () => {
  const ids = all.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate card id');
  for (const c of all) {
    assert.match(c.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `bad id ${c.id}`);
    assert.ok(c.name.length > 2 && c.text.length > 0 && c.flavor.length > 0, `${c.id} is missing name, text or flavor`);
  }
});

test('numbers are sane', () => {
  for (const m of MONSTERS) {
    assert.ok(m.level >= 1 && m.level <= 20, m.id);
    assert.ok(m.rewardLevels >= 1 && m.rewardTreasures >= 1, `${m.id} must reward something`);
  }
  for (const i of ITEMS) assert.ok(i.bonus >= 0 && i.bonus <= 5 && i.fleeBonus >= 0 && i.fleeBonus <= 4, i.id);
});

test('both decks are big enough to deal a 6-player game and reshuffle', () => {
  assert.ok(buildDoorDeck().length >= 60);
  assert.ok(buildTreasureDeck().length >= 35);
});

test('there is a way to win: a monster that can lift a level-9 player to 10 exists', () => {
  assert.ok(MONSTERS.some((m) => m.rewardLevels >= 1));
});
