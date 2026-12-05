// Regenerates docs/CARD_CATALOG.md from engine/cards.ts. Run: npm run catalog
import { writeFileSync } from 'node:fs';
import { ACTIONS, CLASSES, COPIES_BY_RARITY, CURSES, EVENTS, GOLD, GOLD_COPIES, ITEMS, MONSTERS, RACES } from '../engine/cards.ts';

const row = (...c: (string | number)[]) => `| ${c.join(' | ')} |`;
const out: string[] = ['# Card catalogue', '', '_Generated from `engine/cards.ts` by `npm run catalog`. Do not edit by hand: edit the data and regenerate._', ''];

out.push('## Targets', '', 'The master prompt asks for at least 60 monsters, 100 treasure cards, 50 curses, 30 events, 40 action cards, 10 races and 8 classes. Anything below the target is open for contributions. See CONTRIBUTING.md.', '');
out.push(row('Type', 'In the game', 'Target'), row('---', '---', '---'));
out.push(row('Monsters', MONSTERS.length, 60), row('Treasure (items)', ITEMS.length, 100), row('Treasure (action cards)', ACTIONS.length, 40), row('Curses', CURSES.length, 50), row('Events', EVENTS.length, 30), row('Races', Object.keys(RACES).length, 10), row('Classes', Object.keys(CLASSES).length, 8), '');
out.push(`Copies in the deck by rarity: ${Object.entries(COPIES_BY_RARITY).map(([r, n]) => `${r} ×${n}`).join(', ')}. Gold ×${GOLD_COPIES}. Races and classes ×1.`, '');

out.push('## Monsters', '', row('Name', 'Lv', 'Levels', 'Treasure', 'Rarity', 'Rules'), row('---', '---', '---', '---', '---', '---'));
for (const m of [...MONSTERS].sort((a, b) => a.level - b.level)) out.push(row(m.name, m.level, m.rewardLevels, m.rewardTreasures, m.rarity, m.text));
out.push('', '## Events', '', row('Name', 'Rarity', 'Rules'), row('---', '---', '---'));
for (const e of EVENTS) out.push(row(e.name, e.rarity, e.text));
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
