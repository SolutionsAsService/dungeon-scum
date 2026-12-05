// Regenerates docs/CARD_CATALOG.md from engine/cards.ts. Run: npm run catalog
import { writeFileSync } from 'node:fs';
import { ACTIONS, CLASSES, COPIES, CURSES, GOLD, ITEMS, MONSTERS, RACES } from '../engine/cards.ts';

const row = (...c: (string | number)[]) => `| ${c.join(' | ')} |`;
const out: string[] = ['# Card catalogue', '', '_Generated from `engine/cards.ts` by `npm run catalog`. Do not edit by hand: edit the data and regenerate._', ''];

out.push('## Targets', '', 'The first playable milestone in the master prompt asks for 30 monsters, 50 treasures, 20 curses, 5 races, 5 classes and 15 action cards. The slice is a long way short on purpose: **filling this list is the main community job.** See CONTRIBUTING.md.', '');
out.push(row('Type', 'In the game', 'Milestone target'), row('---', '---', '---'));
out.push(row('Monsters', MONSTERS.length, 30), row('Treasure (items)', ITEMS.length, 50), row('Treasure (action cards)', ACTIONS.length, 15), row('Curses', CURSES.length, 20), row('Races', Object.keys(RACES).length, 5), row('Classes', Object.keys(CLASSES).length, 5), '');
out.push(`Copies in the deck: monsters ×${COPIES.monster}, curses ×${COPIES.curse}, races ×${COPIES.race}, classes ×${COPIES.class}, items ×${COPIES.item}, actions ×${COPIES.action}, gold ×${COPIES.gold}.`, '');

out.push('## Monsters', '', row('Name', 'Lv', 'Levels', 'Treasure', 'Rarity', 'Rules'), row('---', '---', '---', '---', '---', '---'));
for (const m of [...MONSTERS].sort((a, b) => a.level - b.level)) out.push(row(m.name, m.level, m.rewardLevels, m.rewardTreasures, m.rarity, m.text));
out.push('', '## Items', '', row('Name', 'Slot', 'Bonus', 'Rarity', 'Rules'), row('---', '---', '---', '---', '---'));
for (const i of ITEMS) out.push(row(i.name, i.slot, `+${i.bonus}`, i.rarity, i.text));
out.push('', '## Action cards', '', row('Name', 'Rarity', 'Rules'), row('---', '---', '---'));
for (const a of ACTIONS) out.push(row(a.name, a.rarity, a.text));
out.push('', '## Gold', '', row('Name', 'Rules'), row('---', '---'));
for (const g of GOLD) out.push(row(g.name, g.text));
out.push('', '## Curses', '', row('Name', 'Rules'), row('---', '---'));
for (const c of CURSES) out.push(row(c.name, c.text));
out.push('', '## Races', '', row('Race', 'Rules'), row('---', '---'));
for (const r of Object.values(RACES)) out.push(row(r.name, r.text));
out.push('', '## Classes', '', row('Class', 'Rules'), row('---', '---'));
for (const c of Object.values(CLASSES)) out.push(row(c.name, c.text));
writeFileSync(new URL('../docs/CARD_CATALOG.md', import.meta.url), out.join('\n') + '\n');
console.log('docs/CARD_CATALOG.md written');
