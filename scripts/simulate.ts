// Plays N full bot-only games and prints stats. Usage: node scripts/simulate.ts [games] [players] [winLevel]
import { apply, awaiting, createGame } from '../engine/game.ts';
import { PERSONALITIES, chooseAction, chooseOffer } from '../engine/ai.ts';
import type { GameState } from '../engine/types.ts';

export function playBots(seed: number, players: number, maxSteps = 20000, winLevel = 10): { state: GameState; steps: number } {
  let s = createGame({ seed, winLevel, names: Array.from({ length: players }, (_, i) => PERSONALITIES[i % PERSONALITIES.length].name) });
  const persona = (id: string) => PERSONALITIES[(Number(id.slice(1)) - 1) % PERSONALITIES.length];
  let offered = 0;
  let steps = 0;
  while (s.phase !== 'over' && steps++ < maxSteps) {
    if (s.combat && s.combat.stage === 'fight' && offered !== s.combat.serial) {
      offered = s.combat.serial;
      for (const p of s.players) {
        const o = chooseOffer(s, p.id, persona(p.id));
        if (o) { const r = apply(s, o); if (r.ok) s = r.state; }
      }
    }
    const who = awaiting(s)[0];
    const r = apply(s, chooseAction(s, who, persona(who)));
    if (!r.ok) throw new Error(`bot ${who} made an illegal move in ${s.phase}: ${r.error}`);
    s = r.state;
  }
  return { state: s, steps };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const games = Number(process.argv[2] ?? 50), players = Number(process.argv[3] ?? 4), win = Number(process.argv[4] ?? 10);
  const wins: Record<string, number> = {};
  let turns = 0, stuck = 0;
  for (let g = 1; g <= games; g++) {
    const { state } = playBots(g, players, 20000, win);
    if (state.phase !== 'over') { stuck++; continue; }
    turns += state.turnNumber;
    const w = state.players.find((p) => p.id === state.winner)!;
    wins[w.name + ' (seat ' + w.id + ')'] = (wins[w.name + ' (seat ' + w.id + ')'] ?? 0) + 1;
  }
  console.log(`${games} games, ${players} players, avg ${(turns / Math.max(1, games - stuck)).toFixed(1)} turns, ${stuck} unfinished`);
  console.log(wins);
}
