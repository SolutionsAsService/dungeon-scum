// EVENTS: one line per card. Add yours at the end of the list, then run `npm test && npm run catalog`.
import { event } from '../make.ts';
import type { EventCard } from '../types.ts';
import type { Def } from '../make.ts';

export const EVENTS: Def<EventCard>[] = [
  event('dungeon-flood', 'Dungeon Flood', { type: 'rule', rule: { kind: 'metalPenalty', n: 2 } }, 'This turn, each hero in a fight wearing metal gets -2 strength.', 'Fish. So many fish. Also rust.'),
  event('magnetic-storm', 'Magnetic Storm', { type: 'rule', rule: { kind: 'metalPenalty', n: 3 } }, 'This turn, each hero in a fight wearing metal gets -3 strength.', 'Your forks are leaving. Your sword is leaving.'),
  event('anti-magic-zone', 'Anti-Magic Zone', { type: 'rule', rule: { kind: 'magicPenalty', n: 2 } }, 'This turn, each hero in a fight wearing magic items gets -2 strength.', 'Please turn off spells during the performance.'),
  event('wand-recall', 'Wand Recall Notice', { type: 'rule', rule: { kind: 'magicPenalty', n: 1 } }, 'This turn, each hero in a fight wearing magic items gets -1 strength.', 'Some wands may spontaneously flower. Do not use near ferrets.'),
  event('double-treasure', 'Double Treasure Weekend', { type: 'rule', rule: { kind: 'treasureDouble' } }, 'This turn, every monster\'s treasure is doubled.', 'Two for one! Two for none, if you lose.'),
  event('black-friday', 'Magical Black Friday', { type: 'rule', rule: { kind: 'treasureDouble' } }, 'This turn, every monster\'s treasure is doubled.', 'Stampede! Fight over the last sword. Fight over the first sword.'),
  event('goblin-rebellion', 'Goblin Rebellion', { type: 'rule', rule: { kind: 'monsterPlus', n: 2 } }, 'This turn, every monster gets +2 strength.', 'Everything is on fire. The goblins are delighted.'),
  event('dragon-migration', 'Dragon Migration', { type: 'rule', rule: { kind: 'monsterPlus', n: 3 } }, 'This turn, every monster gets +3 strength.', 'Honk, honk. Roar. That is how dragons say hello.'),
  event('full-moon', 'Full Moon', { type: 'rule', rule: { kind: 'monsterPlus', n: 1 } }, 'This turn, every monster gets +1 strength.', 'Everyone is a little bit werewolf tonight.'),
  event('monster-strike', 'Monster Union Strike', { type: 'rule', rule: { kind: 'monsterPlus', n: -2 } }, 'This turn, every monster gets -2 strength.', 'Picket lines. Pickled monsters. Perfect for adventurers.'),
  event('happy-hour', 'Tavern Happy Hour', { type: 'rule', rule: { kind: 'fleeBonus', n: 2 } }, 'This turn, escape rolls get +2.', 'Two-for-one drinks. Two-for-one escapes.'),
  event('floor-lava', 'The Floor Is Lava', { type: 'rule', rule: { kind: 'fleeBonus', n: -2 } }, 'This turn, escape rolls need 2 more.', 'It is not actually lava. It is jam. But it is lava now.'),
  event('slippery-floors', 'Slippery Floors', { type: 'rule', rule: { kind: 'fleeBonus', n: 1 } }, 'This turn, escape rolls get +1.', 'Caution. Wet. Excellent for fleeing.'),
  event('everyone-busy', 'Everyone Is Busy', { type: 'rule', rule: { kind: 'noHelp' } }, 'This turn, nobody may offer help in a fight.', 'Sorry, I have a thing. And a different thing.'),
  event('lone-wolf', 'Lone Wolf Night', { type: 'rule', rule: { kind: 'noHelp' } }, 'This turn, nobody may offer help in a fight.', 'Every hero for themselves. Awoo.'),
  event('wizard-money', 'Everyone Owes The Wizard Money', { type: 'gold', who: 'all', n: -3 }, 'Everyone loses 3 gold.', 'Not that the wizard is counting. The wizard is counting.'),
  event('couch-coins', 'Coins Between The Couch Cushions', { type: 'gold', who: 'all', n: 2 }, 'Everyone gains 2 gold.', 'Everyone found something. Everyone feels lucky.'),
  event('tax-season', 'Dungeon Tax Season', { type: 'gold', who: 'all', n: -2 }, 'Everyone loses 2 gold.', 'Forms. Forms. More forms. Pay up.'),
  event('bake-sale', 'Charity Bake Sale', { type: 'gold', who: 'all', n: 1 }, 'Everyone gains 1 gold.', 'The cookies are suspiciously heavy.'),
  event('lottery', 'Lottery Winner', { type: 'gold', who: 'lowest', n: 5 }, 'The lowest-level player gains 5 gold.', 'Somebody had to win. It was the person who needed it.'),
  event('robin-hood', 'Robin Hood Day', { type: 'gold', who: 'highest', n: -4 }, 'The highest-level player loses 4 gold.', 'Taking from the rich. Giving to the rest. Bows were involved.'),
  event('treasure-rain', 'Treasure Rain', { type: 'draw', who: 'all', n: 1 }, 'Everyone draws 1 treasure card(s).', 'It is not raining men. It is raining loot.'),
  event('free-samples', 'Free Sample Day', { type: 'draw', who: 'active', n: 2 }, 'The active player draws 2 treasure card(s).', 'Take two. Take three. Do not take the one that moves.'),
  event('charity-drive', 'Charity Drive', { type: 'draw', who: 'lowest', n: 2 }, 'The lowest-level player draws 2 treasure card(s).', 'Everyone chipped in. Everyone felt great. Nobody chipped in.'),
  event('mystery-gift', 'Mysterious Gift', { type: 'draw', who: 'active', n: 1 }, 'The active player draws 1 treasure card(s).', 'From a secret admirer. Probably a trap. Probably a sock.'),
  event('participation-trophy', 'Participation Trophy', { type: 'level', who: 'lowest', n: 1 }, 'The lowest-level player gains 1 level.', 'You tried. That is enough. That is a level.'),
  event('humbling', 'Humbling Experience', { type: 'level', who: 'highest', n: -1 }, 'The highest-level player loses 1 level.', 'Pride comes before a fall. Sometimes into a pit.'),
  event('inspiring-poster', 'Inspirational Poster', { type: 'level', who: 'active', n: 1 }, 'The active player gains 1 level.', 'Hang in there! The poster hangs. You too.'),
  event('cleaning-day', 'Cleaning Day', { type: 'discard', who: 'all', n: 1 }, 'Everyone discards 1 random card(s).', 'The dungeon master tidied up. Mostly your stuff.'),
  event('lint-inspection', 'Pocket Lint Inspection', { type: 'discard', who: 'active', n: 1 }, 'The active player discards 1 random card(s).', 'Nothing to declare. Except your hand.'),
  event('curse-pandemic', 'Curse Pandemic', { type: 'curse', who: 'all', effect: { type: 'combatPenalty', n: 1, turns: 1 } }, 'Everyone gets -1 strength for their next turn.', 'Somebody sneezed. Somebody always sneezes.'),
];
