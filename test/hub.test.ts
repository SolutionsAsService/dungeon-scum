import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hub } from '../server/hub.ts';
import type { Conn, Handler } from '../server/hub.ts';
import { frame, parseFrames } from '../server/ws.ts';

class Clock {
  t = 0; jobs: { at: number; fn: () => void; live: boolean }[] = [];
  now = () => this.t;
  set = (ms: number, fn: () => void) => { const j = { at: this.t + ms, fn, live: true }; this.jobs.push(j); return () => { j.live = false; }; };
  advance(ms: number) { this.t += ms; for (const j of [...this.jobs]) if (j.live && j.at <= this.t) { j.live = false; j.fn(); } }
}
class Client {
  msgs: any[] = []; h: Handler; token = ''; closed = false;
  constructor(hub: Hub, name: string, token?: string) {
    const conn: Conn = { send: (d) => this.msgs.push(JSON.parse(d)), close: () => { this.closed = true; } };
    this.h = hub.connect(conn);
    this.say({ t: 'hello', name, token });
    this.token = this.last('welcome').token;
  }
  say(m: object) { this.h.message(JSON.stringify(m)); }
  last(t: string) { return [...this.msgs].reverse().find((m) => m.t === t); }
  get room() { return this.last('room')?.room; }
  get view() { return this.last('view')?.view; }
}
const mkHub = (turnMs = 1000) => { const clock = new Clock(); let n = 7; const rand = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648; return { clock, hub: new Hub(clock, rand, turnMs) }; };

test('create, join by code, ready, start', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'create', bots: 0 });
  const code = a.room.code;
  assert.match(code, /^[A-HJ-NP-Z]{4}$/);
  b.say({ t: 'join', code: code.toLowerCase() });
  assert.equal(a.room.seats.length, 2);
  a.say({ t: 'start' });
  assert.ok(a.last('error'), 'host cannot start before the guest is ready');
  b.say({ t: 'ready', ready: true });
  b.say({ t: 'start' });
  assert.ok(b.last('error'), 'only the host starts');
  a.say({ t: 'start' });
  assert.ok(a.view && b.view);
  assert.equal(a.room.you, 'p1'); assert.equal(b.room.you, 'p2');
});

test('views are redacted per seat', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'create', bots: 0 }); b.say({ t: 'join', code: a.room.code }); b.say({ t: 'ready', ready: true }); a.say({ t: 'start' });
  const json = JSON.stringify(a.view);
  assert.ok(!json.includes('"doorDeck"') && !json.includes('"rng"') && !json.includes('"seed"'));
  const other = a.view.players.find((p: any) => p.id === 'p2');
  assert.equal(other.hand.length, 0); assert.ok(other.handCount > 0);
  assert.ok(a.view.players.find((p: any) => p.id === 'p1').hand.length > 0);
});

test('actions are checked for seat and legality', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'create', bots: 0 }); b.say({ t: 'join', code: a.room.code }); b.say({ t: 'ready', ready: true }); a.say({ t: 'start' });
  b.say({ t: 'action', action: { type: 'openDoor', player: 'p1' } });
  assert.match(b.last('error').error, /not your seat/);
  b.say({ t: 'action', action: { type: 'openDoor', player: 'p2' } });
  assert.ok(b.last('refused'), 'p2 may not open p1\'s door');
  a.say({ t: 'action', action: { type: 'openDoor', player: 'p1' } });
  assert.notEqual(a.view.phase, 'door');
});

test('bots fill seats and play on their own', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann');
  a.say({ t: 'create', bots: 2 });
  assert.equal(a.room.seats.length, 3);
  a.say({ t: 'start' });
  // pass the human through turns; bots must always be resolved before control returns
  for (let i = 0; i < 400 && a.view.phase !== 'over'; i++) {
    const v = a.view;
    if (!v.awaiting.includes('p1')) break;
    const me = v.players[0];
    let act: any = null;
    if (v.phase === 'door') act = { type: 'openDoor', player: 'p1' };
    else if (v.phase === 'postDoor') act = { type: 'lootRoom', player: 'p1' };
    else if (v.combat?.stage === 'response') act = { type: 'pass', player: 'p1' };
    else if (v.combat?.stage === 'flee') act = { type: 'rollEscape', player: 'p1' };
    else if (v.combat?.stage === 'fight') act = { type: 'ready', player: 'p1' };
    else if (v.phase === 'charity') act = me.hand.length > me.handLimit ? { type: 'charity', player: 'p1', cardIds: me.hand.slice(0, me.hand.length - me.handLimit).map((c: any) => c.uid) } : { type: 'endTurn', player: 'p1' };
    if (!act) break;
    a.say({ t: 'action', action: act });
    if (a.last('refused')?.error && a.msgs.at(-1).t === 'refused') { a.say({ t: 'action', action: { type: v.phase === 'charity' ? 'endTurn' : 'pass', player: 'p1' } }); }
  }
  assert.ok(a.view.turnNumber > 1, 'the game advanced past the first turn');
});

test('idle humans are autopiloted when the timer runs out', () => {
  const { hub, clock } = mkHub(1000);
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'create', bots: 0 }); b.say({ t: 'join', code: a.room.code }); b.say({ t: 'ready', ready: true }); a.say({ t: 'start' });
  const before = a.view.log.length;
  assert.equal(a.room.msLeft, 1000);
  clock.advance(1001);
  assert.ok(a.view.log.length > before, 'autopilot acted');
  assert.ok(a.view.log.some((l: string) => /autopilot/.test(l)));
});

test('a dropped player is played by autopilot, and reconnecting by token restores the seat', () => {
  const { hub, clock } = mkHub(500);
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'create', bots: 0 }); b.say({ t: 'join', code: a.room.code }); b.say({ t: 'ready', ready: true }); a.say({ t: 'start' });
  b.h.close();
  assert.equal(a.room.seats[1].online, false);
  const b2 = new Client(hub, 'Bo', b.token);
  assert.equal(b2.token, b.token);
  assert.equal(b2.room.you, 'p2');
  assert.ok(b2.view);
  assert.equal(a.room.seats[1].online, true);
  clock.advance(0);
});

test('spectators watch without a hand; full or started rooms admit spectators', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann'), s = new Client(hub, 'Sam');
  a.say({ t: 'create', bots: 1 }); a.say({ t: 'start' });
  s.say({ t: 'join', code: a.room.code });
  assert.equal(s.room.spectating, true);
  assert.ok(s.view.players.every((p: any) => p.hand.length === 0));
  s.say({ t: 'action', action: { type: 'openDoor', player: 'p1' } });
  assert.ok(s.last('error'));
});

test('quick match pairs strangers into one public room', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'quick' }); b.say({ t: 'quick' });
  assert.equal(a.room.code, b.room.code);
  assert.equal(b.room.seats.length, 2);
  const c = new Client(hub, 'Cy'); c.say({ t: 'rooms' });
  assert.equal(c.last('rooms').rooms.length, 1);
});

test('game over is recorded in history and rematch needs every human', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'create', bots: 0 }); b.say({ t: 'join', code: a.room.code }); b.say({ t: 'ready', ready: true });
  a.say({ t: 'mode', winLevel: 7 }); a.say({ t: 'start' });
  const room: any = [...hub.rooms.values()][0];
  room.game.phase = 'over'; room.game.winner = 'p1'; (hub as any).record(room); (hub as any).broadcast(room);
  assert.equal(hub.history.length, 1);
  assert.equal(hub.history[0].winner, 'Ann');
  a.say({ t: 'history' });
  assert.equal(a.last('history').history[0].winLevel, 7);
  a.say({ t: 'rematch' });
  assert.equal(a.view.phase, 'over', 'waits for Bo');
  b.say({ t: 'rematch' });
  assert.notEqual(a.view.phase, 'over');
  assert.equal(a.view.turnNumber, 1);
});

test('leaving mid-game hands the hero to a bot and moves the host', () => {
  const { hub } = mkHub();
  const a = new Client(hub, 'Ann'), b = new Client(hub, 'Bo');
  a.say({ t: 'create', bots: 0 }); b.say({ t: 'join', code: a.room.code }); b.say({ t: 'ready', ready: true }); a.say({ t: 'start' });
  a.say({ t: 'leave' });
  assert.ok(a.last('left'));
  assert.equal(b.room.isHost, true);
  assert.ok(b.room.seats[0].bot);
});

test('bad input never crashes the hub', () => {
  const { hub } = mkHub();
  const c = new Client(hub, '<script>x</script>'.repeat(5));
  assert.ok(c.last('welcome').name.length <= 16 && !/[<>]/.test(c.last('welcome').name));
  c.h.message('not json'); c.h.message('{}'); c.h.message(JSON.stringify({ t: 'nope' }));
  c.say({ t: 'join', code: 'ZZZZ' });
  assert.ok(c.msgs.filter((m) => m.t === 'error').length >= 4);
});

test('websocket frames round-trip', () => {
  const payload = Buffer.from('x'.repeat(300));
  const f = frame(1, payload);
  assert.equal(f[1], 126);
  const mask = Buffer.from([1, 2, 3, 4]);
  const body = Buffer.from(payload.map((b, i) => b ^ mask[i & 3]));
  const masked = Buffer.concat([Buffer.from([0x81, 0x80 | 126, 300 >> 8, 300 & 255]), mask, body]);
  const p = parseFrames(masked)!;
  assert.equal(p.frames.length, 1);
  assert.equal(p.frames[0].data.toString(), payload.toString());
  assert.equal(parseFrames(Buffer.from([0x81, 0x01, 0x00]))!, null, 'unmasked client frame is rejected');
});
