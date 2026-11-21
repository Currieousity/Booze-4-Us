import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { RoomEngine, RoomError } from './rooms.js';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8' };
const sendJSON = (response, status, body) => { response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(JSON.stringify(body)); };
async function jsonBody(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new RoomError('Use a JSON request.', 415);
  const chunks = []; let size = 0;
  for await (const chunk of request) { size += chunk.length; if (size > 32_768) throw new RoomError('This submission is too large.', 413); chunks.push(chunk); }
  let value;
  try { value = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new RoomError('Invalid JSON.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new RoomError('Send a JSON object.');
  return value;
}

export function createGameServer({ directory, store = null, now, allowedOrigins = [] } = {}) {
  const root = resolve(directory);
  const streams = new Map(); const buckets = new Map();
  function emit(client) {
    const room = engine.rooms.get(client.code);
    if (!room || !room.members.some((member) => member.id === client.memberId && !member.left)) { client.response.end(); return; }
    const value = `event: state\ndata: ${JSON.stringify(engine.snapshot(room, client.memberId))}\n\n`;
    if (client.response.writableLength > 512_000) client.response.destroy();
    else client.response.write(value);
  }
  const engine = new RoomEngine({ store, now, onChange: (code) => { for (const client of streams.get(code) || []) emit(client); } });
  function limit(key, max, windowMs = 60_000) {
    const time = Date.now(); const bucket = buckets.get(key);
    if (!bucket || time - bucket.start >= windowMs) { buckets.set(key, { start: time, count: 1 }); return; }
    if (++bucket.count > max) throw new RoomError('Too many requests. Wait a minute and try again.', 429);
  }
  function originAllowed(request) {
    const origin = request.headers.origin;
    if (!origin) return true;
    // HTTP Host must match an explicit Origin, including its port. No wildcard CORS.
    try { const parsed = new URL(origin); return ['http:', 'https:'].includes(parsed.protocol) && (parsed.host === request.headers.host || allowedOrigins.includes(parsed.origin)); } catch { return false; }
  }
  const server = http.createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      let path;
      try { path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); } catch { throw new RoomError('Invalid URL.'); }
      if (path.startsWith('/api/')) {
        if (!originAllowed(request)) throw new RoomError('Open this game from its server address.', 403);
        limit(`api:${request.socket.remoteAddress}`, 600);
        if (path === '/api/health' && request.method === 'GET') return sendJSON(response, 200, { ok: true, multiplayer: true, version: 1 });
        if (path === '/api/rooms' && request.method === 'POST') {
          limit(`create:${request.socket.remoteAddress}`, 5);
          const body = await jsonBody(request); return sendJSON(response, 201, engine.create(body.name));
        }
        const join = path.match(/^\/api\/rooms\/([A-Z2-9]{6})\/join$/i);
        if (join && request.method === 'POST') {
          limit(`join:${request.socket.remoteAddress}`, 30);
          const body = await jsonBody(request); return sendJSON(response, 201, engine.join(join[1], body.name));
        }
        const match = path.match(/^\/api\/rooms\/([A-Z2-9]{6})(?:\/(events|actions))?$/i);
        if (!match) throw new RoomError('API route not found.', 404);
        const token = request.headers.authorization?.replace(/^Bearer /, '');
        const { room, member } = engine.authenticate(match[1], token);
        engine.touch(room.code, member.id);
        if (request.method === 'GET' && match[2] === 'events') {
          const set = streams.get(room.code) || new Set();
          const existing = [...set].filter((client) => client.memberId === member.id);
          if (existing.length >= 3) { existing[0].response.end(); set.delete(existing[0]); }
          if (set.size >= 32) throw new RoomError('Too many open connections for this room.', 429);
          response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
          response.write(': connected\n\n');
          const client = { code: room.code, memberId: member.id, response };
          set.add(client); streams.set(room.code, set); emit(client);
          response.on('close', () => { set.delete(client); if (!set.size) streams.delete(room.code); });
          return;
        }
        if (request.method === 'GET' && !match[2]) { engine.maintenance(); return sendJSON(response, 200, engine.snapshot(room, member.id)); }
        if (request.method === 'POST' && match[2] === 'actions') {
          limit(`member:${member.id}`, 240);
          const action = await jsonBody(request); return sendJSON(response, 200, engine.action(room.code, token, action));
        }
        throw new RoomError('Method not allowed.', 405);
      }
      if (!['GET', 'HEAD'].includes(request.method)) throw new RoomError('Method not allowed.', 405);
      const pathname = path === '/' ? '/index.html' : path;
      const filename = resolve(root, `.${pathname}`);
      if (!filename.startsWith(root + sep) || pathname.split('/').some((part) => part.startsWith('.'))) throw new RoomError('File not found.', 404);
      let info;
      try { info = await stat(filename); } catch { throw new RoomError('File not found.', 404); }
      if (!info.isFile() || !MIME[extname(filename)]) throw new RoomError('File not found.', 404);
      response.writeHead(200, { 'Content-Type': MIME[extname(filename)], 'Content-Length': info.size, 'Cache-Control': extname(filename) === '.html' ? 'no-cache' : 'public, max-age=300' });
      response.end(request.method === 'HEAD' ? undefined : await readFile(filename));
    } catch (error) {
      if (response.headersSent) response.end();
      else sendJSON(response, error instanceof RoomError ? error.status : 500, { error: error instanceof RoomError ? error.message : 'The server could not complete this request.' });
    }
  });
  server.requestTimeout = 15_000; server.headersTimeout = 10_000;
  const maintenance = setInterval(() => engine.maintenance(), 500); maintenance.unref();
  const heartbeat = setInterval(() => {
    for (const clients of streams.values()) for (const client of clients) { engine.touch(client.code, client.memberId); emit(client); }
    for (const [key, bucket] of buckets) if (Date.now() - bucket.start > 120_000) buckets.delete(key);
  }, 15_000); heartbeat.unref();
  server.on('close', () => { clearInterval(maintenance); clearInterval(heartbeat); });
  return { server, engine, shutdown: () => { for (const clients of streams.values()) for (const client of clients) client.response.end(); server.closeAllConnections(); return new Promise((resolveClose) => server.close(resolveClose)); } };
}
