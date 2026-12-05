// A small RFC 6455 WebSocket server (text frames only) so the game needs no dependencies.
import { createHash } from 'node:crypto';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import type { Hub } from './hub.ts';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME = 64 * 1024;

export function frame(opcode: number, payload: Buffer): Buffer {
  const n = payload.length;
  const head = n < 126 ? Buffer.from([0x80 | opcode, n]) : n < 65536 ? Buffer.from([0x80 | opcode, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | opcode; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  return Buffer.concat([head, payload]);
}

/** Pulls complete frames out of a growing buffer. Returns null on a protocol violation. */
export function parseFrames(buf: Buffer): { frames: { fin: boolean; opcode: number; data: Buffer }[]; rest: Buffer } | null {
  const frames: { fin: boolean; opcode: number; data: Buffer }[] = [];
  let off = 0;
  while (buf.length - off >= 2) {
    const b0 = buf[off], b1 = buf[off + 1];
    if (!(b1 & 0x80)) return null; // clients must mask
    let len = b1 & 0x7f, p = off + 2;
    if (len === 126) { if (buf.length < p + 2) break; len = buf.readUInt16BE(p); p += 2; }
    else if (len === 127) { if (buf.length < p + 8) break; const big = buf.readBigUInt64BE(p); if (big > BigInt(MAX_FRAME)) return null; len = Number(big); p += 8; }
    if (len > MAX_FRAME) return null;
    if (buf.length < p + 4 + len) break;
    const mask = buf.subarray(p, p + 4);
    const data = Buffer.from(buf.subarray(p + 4, p + 4 + len));
    for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
    frames.push({ fin: !!(b0 & 0x80), opcode: b0 & 0x0f, data });
    off = p + 4 + len;
  }
  return { frames, rest: buf.subarray(off) };
}

export function attach(server: Server, hub: Hub, path = '/ws'): void {
  server.on('upgrade', (req: IncomingMessage, socket: Duplex) => {
    const key = req.headers['sec-websocket-key'];
    if (new URL(req.url ?? '/', 'http://x').pathname !== path || typeof key !== 'string' || req.headers.upgrade?.toLowerCase() !== 'websocket') { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
    const accept = createHash('sha1').update(key + GUID).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    let closed = false;
    const handler = hub.connect({
      send: (d) => { if (!closed) socket.write(frame(1, Buffer.from(d))); },
      close: () => { if (!closed) { closed = true; socket.end(frame(8, Buffer.alloc(0))); } },
    });
    let buf = Buffer.alloc(0), msg: Buffer[] = [];
    const finish = () => { if (!closed) closed = true; handler.close(); };
    socket.on('data', (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      const parsed = parseFrames(buf);
      if (!parsed) { socket.destroy(); return; }
      buf = Buffer.from(parsed.rest);
      for (const f of parsed.frames) {
        if (f.opcode === 8) { socket.end(frame(8, Buffer.alloc(0))); return; }
        if (f.opcode === 9) { socket.write(frame(10, f.data)); continue; }
        if (f.opcode === 10) continue;
        if (f.opcode === 1 || f.opcode === 0) {
          msg.push(f.data);
          if (msg.reduce((n, b) => n + b.length, 0) > MAX_FRAME) { socket.destroy(); return; }
          if (f.fin) { const text = Buffer.concat(msg).toString('utf8'); msg = []; handler.message(text); }
        }
      }
    });
    socket.on('close', finish);
    socket.on('error', finish);
  });
}
