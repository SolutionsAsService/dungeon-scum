// Zero-dependency dev server: serves /web, /engine and strips TypeScript types on the fly.
// Run: node server.mjs   then open http://localhost:5173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { Hub } from './server/hub.ts';
import { attach } from './server/ws.ts';

const root = resolve(import.meta.dirname);
const port = Number(process.env.PORT ?? 5173);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };

const hub = new Hub({ set: (ms, fn) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); }, now: () => Date.now() });
const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/') { res.writeHead(302, { location: '/web/' }).end(); return; }
    if (path === '/api/history') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(hub.history.slice(-50).reverse())); return; }
    if (path === '/api/rooms') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify([...hub.rooms.values()].filter((r) => r.isPublic).map((r) => ({ code: r.code, players: r.seats.length, started: !!r.game })))); return; }
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(join(root, normalize(path)));
    const rel = file.slice(root.length + 1);
    if (!file.startsWith(root) || !/^(web|engine)[\\/]/.test(rel)) { res.writeHead(404).end('not found'); return; }
    let body = await readFile(file);
    const ext = extname(file);
    if (ext === '.ts') body = Buffer.from(stripTypeScriptTypes(body.toString('utf8'), { mode: 'strip' }));
    res.writeHead(200, { 'content-type': mime[ext] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
attach(server, hub);
server.listen(port, () => console.log(`Dungeon Scum on http://localhost:${port}`));
