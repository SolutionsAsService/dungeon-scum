// Multiplayer hub: rooms, seats, bots, turn timers, reconnection, spectators, rematch, history.
// Transport-free on purpose: a connection is anything with send(string) and close(), and timers are injected,
// so the whole thing is tested with fake connections and a fake clock. server/ws.ts adds real WebSockets.
import { apply, awaiting, createGame, viewFor } from '../engine/game.ts';
import { PERSONALITIES, chooseAction, chooseOffer } from '../engine/ai.ts';
import type { Action, GameState } from '../engine/types.ts';

export interface Conn { send(data: string): void; close(): void }
export interface Timers { set(ms: number, fn: () => void): () => void; now(): number }
export interface Handler { message(raw: string): void; close(): void }

interface Seat { token: string | null; name: string; bot: number | null; ready: boolean; online: boolean }
interface Room {
  code: string; host: string; winLevel: number; isPublic: boolean; seats: Seat[]; spectators: Set<string>;
  game: GameState | null; ids: string[]; seed: number; cancel: (() => void) | null; deadline: number | null; recorded: boolean; offered: number;
}
interface Session { token: string; name: string; conn: Conn | null; room: string | null }
export interface MatchRecord { code: string; winner: string; names: string[]; turns: number; winLevel: number; finishedAt: number }

export const MAX_SEATS = 6, MIN_SEATS = 2, TURN_MS = 45_000, NAME_MAX = 16;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: they read like 1 and 0 over a friend's shoulder

export class Hub {
  sessions = new Map<string, Session>();
  rooms = new Map<string, Room>();
  history: MatchRecord[] = [];
  timers: Timers; rand: () => number; turnMs: number;
  constructor(timers: Timers, rand: () => number = Math.random, turnMs: number = TURN_MS) { this.timers = timers; this.rand = rand; this.turnMs = turnMs; }

  connect(conn: Conn): Handler {
    let tok: string | null = null;
    return {
      message: (raw) => {
        let m: any;
        try { m = JSON.parse(raw); } catch { return this.fail(conn, 'bad json'); }
        if (!m || typeof m.t !== 'string') return this.fail(conn, 'bad message');
        if (m.t === 'hello') { tok = this.hello(conn, m); return; }
        const s = tok && this.sessions.get(tok);
        if (!s || s.conn !== conn) return this.fail(conn, 'say hello first');
        try { this.handle(s, m); } catch (e) { this.fail(conn, (e as Error).message); }
      },
      close: () => {
        const s = tok && this.sessions.get(tok);
        if (!s || s.conn !== conn) return;
        s.conn = null;
        const r = s.room ? this.rooms.get(s.room) : undefined;
        if (r) {
          const seat = r.seats.find((x) => x.token === s.token);
          if (seat) seat.online = false;
          if (!r.game) this.dropFromLobby(r, s);
          else this.pump(r);
          this.broadcast(r);
        }
      },
    };
  }

  // ---- session handling ---------------------------------------------------------------------
  private hello(conn: Conn, m: any): string {
    const name = cleanName(m.name);
    let s = typeof m.token === 'string' ? this.sessions.get(m.token) : undefined;
    if (s) { s.conn?.close(); s.conn = conn; if (m.name) s.name = name; }
    else {
      s = { token: this.mint(), name, conn, room: null };
      this.sessions.set(s.token, s);
    }
    this.send(conn, { t: 'welcome', token: s.token, name: s.name });
    const r = s.room ? this.rooms.get(s.room) : undefined;
    if (r) { const seat = r.seats.find((x) => x.token === s!.token); if (seat) seat.online = true; this.broadcast(r); this.pump(r); }
    else s.room = null;
    return s.token;
  }

  private handle(s: Session, m: any): void {
    const room = s.room ? this.rooms.get(s.room) : undefined;
    switch (m.t) {
      case 'create': {
        if (room) throw new Error('already in a room');
        const r = this.newRoom(s, m.winLevel === 7 ? 7 : 10, !!m.public);
        const bots = Math.max(0, Math.min(MAX_SEATS - 1, Number(m.bots) || 0));
        for (let i = 0; i < bots; i++) this.addBot(r);
        return this.broadcast(r);
      }
      case 'join': {
        if (room) throw new Error('already in a room');
        const r = this.rooms.get(String(m.code ?? '').toUpperCase().trim());
        if (!r) throw new Error('no room with that code');
        return this.enter(r, s);
      }
      case 'quick': {
        if (room) throw new Error('already in a room');
        const open = [...this.rooms.values()].find((r) => r.isPublic && !r.game && r.seats.length < MAX_SEATS && r.seats.some((x) => x.token));
        const r = open ?? this.newRoom(s, 10, true);
        return open ? this.enter(r, s) : this.broadcast(r);
      }
      case 'rooms': return this.send(s.conn!, { t: 'rooms', rooms: this.publicRooms() });
      case 'history': return this.send(s.conn!, { t: 'history', history: this.history.slice(-20).reverse() });
    }
    if (!room) throw new Error('not in a room');
    const seat = room.seats.find((x) => x.token === s.token);
    switch (m.t) {
      case 'leave': return this.leave(room, s);
      case 'ready': if (room.game || !seat) throw new Error('cannot ready now'); seat.ready = !!m.ready; return this.broadcast(room);
      case 'addBot': this.hostOnly(room, s); if (room.game) throw new Error('game already started'); this.addBot(room); return this.broadcast(room);
      case 'removeBot': {
        this.hostOnly(room, s); if (room.game) throw new Error('game already started');
        const i = room.seats.map((x) => x.bot !== null).lastIndexOf(true);
        if (i >= 0) room.seats.splice(i, 1);
        return this.broadcast(room);
      }
      case 'mode': this.hostOnly(room, s); if (room.game) throw new Error('game already started'); room.winLevel = m.winLevel === 7 ? 7 : 10; return this.broadcast(room);
      case 'visibility': this.hostOnly(room, s); room.isPublic = !!m.public; return this.broadcast(room);
      case 'start': this.hostOnly(room, s); return this.startGame(room);
      case 'rematch': {
        if (room.game?.phase !== 'over') throw new Error('the game is not over');
        if (!seat) throw new Error('spectators cannot rematch');
        seat.ready = true;
        if (room.seats.filter((x) => x.token).every((x) => x.ready)) return this.startGame(room, true);
        return this.broadcast(room);
      }
      case 'action': {
        if (!room.game || !seat) throw new Error('you are not playing');
        const id = room.ids[room.seats.indexOf(seat)];
        const a = m.action as Action;
        if (!a || (a as any).player !== id) throw new Error('that is not your seat');
        const r = apply(room.game, a);
        if (!r.ok) return this.send(s.conn!, { t: 'refused', error: r.error });
        room.game = r.state;
        return this.pump(room);
      }
      default: throw new Error(`unknown message ${m.t}`);
    }
  }

  // ---- rooms ------------------------------------------------------------------------------------
  private newRoom(s: Session, winLevel: number, isPublic: boolean): Room {
    let code = '';
    do code = Array.from({ length: 4 }, () => ALPHABET[Math.floor(this.rand() * ALPHABET.length)]).join(''); while (this.rooms.has(code));
    const r: Room = { code, host: s.token, winLevel, isPublic, seats: [], spectators: new Set(), game: null, ids: [], seed: 0, cancel: null, deadline: null, recorded: false, offered: 0 };
    this.rooms.set(code, r);
    this.enter(r, s, true);
    return r;
  }
  private enter(r: Room, s: Session, quiet = false): void {
    s.room = r.code;
    if (!r.game && r.seats.length < MAX_SEATS) r.seats.push({ token: s.token, name: s.name, bot: null, ready: false, online: true });
    else r.spectators.add(s.token); // full or already playing: watch
    if (!quiet) this.broadcast(r);
  }
  private addBot(r: Room): void {
    if (r.seats.length >= MAX_SEATS) throw new Error('the table is full');
    const used = r.seats.filter((x) => x.bot !== null).length;
    const p = PERSONALITIES[used % PERSONALITIES.length];
    r.seats.push({ token: null, name: p.name, bot: used % PERSONALITIES.length, ready: true, online: true });
  }
  private hostOnly(r: Room, s: Session): void { if (r.host !== s.token) throw new Error('only the host can do that'); }
  private leave(r: Room, s: Session): void {
    s.room = null;
    r.spectators.delete(s.token);
    const i = r.seats.findIndex((x) => x.token === s.token);
    if (i >= 0) {
      if (r.game) { r.seats[i].token = null; r.seats[i].bot = i % PERSONALITIES.length; r.seats[i].name += ' (bot)'; } // the bot takes over the hero
      else r.seats.splice(i, 1);
    }
    this.afterDeparture(r);
    if (s.conn) this.send(s.conn, { t: 'left' });
  }
  private dropFromLobby(r: Room, s: Session): void {
    // a dropped connection in a lobby frees the seat after the fact only if they never come back; keep it simple: free it now
    s.room = null;
    const i = r.seats.findIndex((x) => x.token === s.token);
    if (i >= 0) r.seats.splice(i, 1);
    r.spectators.delete(s.token);
    this.afterDeparture(r);
  }
  private afterDeparture(r: Room): void {
    const humans = r.seats.filter((x) => x.token);
    const watchers = [...r.spectators].filter((t) => this.sessions.get(t)?.conn);
    if (!humans.length && !watchers.length) { r.cancel?.(); this.rooms.delete(r.code); return; }
    if (!humans.find((x) => x.token === r.host)) r.host = humans[0]?.token ?? watchers[0];
    this.broadcast(r);
    this.pump(r);
  }
  private publicRooms() {
    return [...this.rooms.values()].filter((r) => r.isPublic).map((r) => ({ code: r.code, players: r.seats.length, max: MAX_SEATS, started: !!r.game, winLevel: r.winLevel }));
  }

  // ---- play -------------------------------------------------------------------------------------
  private startGame(r: Room, rematch = false): void {
    const humans = r.seats.filter((x) => x.token);
    if (!rematch && humans.some((x) => x.token !== r.host && !x.ready)) throw new Error('everyone must be ready');
    if (r.seats.length < MIN_SEATS) throw new Error('need at least 2 seats: add a bot or invite a friend');
    r.cancel?.(); r.cancel = null;
    r.seats = r.seats.filter((x) => x.token || x.bot !== null).map((x) => ({ ...x, name: x.name.replace(/ \(bot\)$/, ''), ready: x.bot !== null }));
    r.seed = Math.floor(this.rand() * 2 ** 31);
    r.game = createGame({ seed: r.seed, winLevel: r.winLevel, names: r.seats.map((x) => x.name) });
    r.ids = r.game.players.map((p) => p.id);
    r.recorded = false; r.offered = 0;
    this.pump(r);
  }

  /** Let bots (and absent humans, via autopilot) act until a connected human is needed, then arm the timer. */
  private pump(r: Room): void {
    r.cancel?.(); r.cancel = null; r.deadline = null;
    const g0 = r.game;
    if (!g0) return;
    for (let guard = 0; guard < 3000 && r.game && r.game.phase !== 'over'; guard++) {
      const g = r.game;
      if (g.combat?.stage === 'fight') this.botOffers(r);
      const wait = awaiting(r.game);
      const acting = wait.find((id) => this.isBotLike(r, id));
      if (!acting) break;
      const seat = r.seats[r.ids.indexOf(acting)];
      const res = apply(r.game, chooseAction(r.game, acting, PERSONALITIES[(seat.bot ?? r.ids.indexOf(acting)) % PERSONALITIES.length]));
      if (!res.ok) { r.game = { ...r.game, log: [...r.game.log, `(a bot tripped: ${res.error})`] }; break; }
      r.game = res.state;
    }
    if (r.game!.phase === 'over' && !r.recorded) this.record(r);
    this.broadcast(r);
    if (r.game!.phase !== 'over' && awaiting(r.game!).length) {
      r.deadline = this.timers.now() + this.turnMs;
      this.broadcast(r);
      r.cancel = this.timers.set(this.turnMs, () => this.autopilot(r));
    }
  }
  private isBotLike(r: Room, id: string): boolean {
    const seat = r.seats[r.ids.indexOf(id)];
    return seat.bot !== null || !seat.online || !seat.token;
  }
  private botOffers(r: Room): void {
    const c = r.game!.combat!;
    if (r.offered === c.serial) return;
    r.offered = c.serial;
    for (const id of r.ids) {
      if (!this.isBotLike(r, id) || id === r.game!.players[r.game!.active].id) continue;
      const seat = r.seats[r.ids.indexOf(id)];
      const o = chooseOffer(r.game!, id, PERSONALITIES[(seat.bot ?? 0) % PERSONALITIES.length]);
      if (o) { const res = apply(r.game!, o); if (res.ok) r.game = res.state; }
    }
  }
  /** Timer ran out: play the idle human's seat with the bot brain so the table never stalls. */
  private autopilot(r: Room): void {
    if (!r.game || r.game.phase === 'over') return;
    for (const id of awaiting(r.game)) {
      const seat = r.seats[r.ids.indexOf(id)];
      const res = apply(r.game, chooseAction(r.game, id, PERSONALITIES[(seat.bot ?? r.ids.indexOf(id)) % PERSONALITIES.length]));
      if (res.ok) { r.game = { ...res.state, log: [...res.state.log, `${seat.name} dozed off; autopilot played for them.`] }; break; }
    }
    this.pump(r);
  }
  private record(r: Room): void {
    r.recorded = true;
    const g = r.game!;
    this.history.push({ code: r.code, winner: g.players.find((p) => p.id === g.winner)?.name ?? '?', names: g.players.map((p) => p.name), turns: g.turnNumber, winLevel: g.winLevel, finishedAt: this.timers.now() });
    if (this.history.length > 200) this.history.shift();
    for (const x of r.seats) if (x.token) x.ready = false;
  }

  // ---- messaging --------------------------------------------------------------------------------
  private broadcast(r: Room): void {
    const lobby = {
      code: r.code, host: r.host, winLevel: r.winLevel, public: r.isPublic, started: !!r.game, msLeft: r.deadline === null ? null : Math.max(0, r.deadline - this.timers.now()),
      seats: r.seats.map((x, i) => ({ name: x.name, bot: x.bot !== null, ready: x.ready, online: x.online, host: x.token === r.host, id: r.ids[i] ?? null })),
      spectators: r.spectators.size,
    };
    const tokens = new Set([...r.seats.map((x) => x.token).filter(Boolean) as string[], ...r.spectators]);
    for (const t of tokens) {
      const s = this.sessions.get(t);
      if (!s?.conn) continue;
      const idx = r.seats.findIndex((x) => x.token === t);
      this.send(s.conn, { t: 'room', room: { ...lobby, you: idx >= 0 ? (r.ids[idx] ?? null) : null, seat: idx, isHost: r.host === t, spectating: idx < 0 } });
      if (r.game) this.send(s.conn, { t: 'view', view: viewFor(r.game, idx >= 0 ? r.ids[idx] : '') });
    }
  }
  private send(c: Conn, m: unknown): void { try { c.send(JSON.stringify(m)); } catch { /* a dead socket is cleaned up by its close event */ } }
  private fail(c: Conn, error: string): void { this.send(c, { t: 'error', error }); }
  private mint(): string { let t = ''; for (let i = 0; i < 24; i++) t += Math.floor(this.rand() * 36).toString(36); return t + this.sessions.size.toString(36); }
}

function cleanName(n: unknown): string {
  const s = String(n ?? '').replace(/[\u0000-\u001f<>&"']/g, '').trim().slice(0, NAME_MAX);
  return s || 'Adventurer';
}
