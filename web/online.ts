// Browser side of online play: one WebSocket, a seat token in localStorage for reconnecting.
import type { GameView } from '../engine/game.ts';

export interface SeatInfo { name: string; bot: boolean; ready: boolean; online: boolean; host: boolean; id: string | null }
export interface RoomInfo { code: string; host: string; winLevel: number; public: boolean; started: boolean; deadline: number | null; msLeft: number | null; seat: number; seats: SeatInfo[]; spectators: number; you: string | null; isHost: boolean; spectating: boolean }
export interface PublicRoom { code: string; players: number; max: number; started: boolean; winLevel: number }
export interface MatchRecord { code: string; winner: string; names: string[]; turns: number; winLevel: number }

export class Session {
  view: GameView | null = null;
  room: RoomInfo | null = null;
  rooms: PublicRoom[] = [];
  history: MatchRecord[] = [];
  status: 'connecting' | 'online' | 'offline' = 'connecting';
  error = '';
  ws: WebSocket | null = null;
  onChange: () => void;
  onLeft: () => void;
  name: string;
  private retry = 0;
  private dead = false;

  constructor(name: string, onChange: () => void, onLeft: () => void) { this.name = name; this.onChange = onChange; this.onLeft = onLeft; this.open(); }

  private open(): void {
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => { this.retry = 0; this.send({ t: 'hello', name: this.name, token: localStorage.getItem('dungeon-scum-token') ?? undefined }); };
    ws.onmessage = (e) => this.handle(JSON.parse(String(e.data)));
    ws.onclose = () => {
      if (this.dead) return;
      this.status = 'offline'; this.onChange();
      setTimeout(() => this.open(), Math.min(8000, 500 * 2 ** this.retry++)); // reconnect with the same token: the seat is waiting
    };
  }

  private handle(m: any): void {
    switch (m.t) {
      case 'welcome': localStorage.setItem('dungeon-scum-token', m.token); this.status = 'online'; this.error = ''; break;
      case 'room': this.room = m.room; this.room!.deadline = m.room.msLeft === null ? null : Date.now() + m.room.msLeft; if (!m.room.started) this.view = null; break;
      case 'view': this.view = m.view; break;
      case 'rooms': this.rooms = m.rooms; break;
      case 'history': this.history = m.history; break;
      case 'refused': case 'error': this.error = m.error; break;
      case 'left': this.room = null; this.view = null; this.onLeft(); return;
    }
    this.onChange();
  }

  send(m: object): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  close(): void { this.dead = true; this.ws?.close(); }
}
