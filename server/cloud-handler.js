import { createHash } from 'node:crypto';
import { RoomError } from './rooms.js';
import { CloudRoomService } from './cloud-service.js';

export function createCloudHandler({ store, storeKey, now = () => Date.now() }) {
  const service = new CloudRoomService(store, { now });
  async function limit(request, kind, max) {
    const ip = String(request.headers['x-forwarded-for'] || request.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    const key = `${kind}:${createHash('sha256').update(`${storeKey}:${ip}`).digest('hex')}`;
    if (await store.hitLimit(key, Math.floor(now() / 60_000)) > max) throw new RoomError('Too many requests. Wait a minute and try again.', 429);
  }
  return async function handler(request, response) {
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('CDN-Cache-Control', 'no-store'); response.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status, body) => { response.statusCode = status; response.end(JSON.stringify(body)); };
    try {
      const url = new URL(request.url, 'https://localhost');
      const routed = url.searchParams.get('route'); const path = routed === null ? url.pathname : `/api/${routed}`;
      const origin = request.headers.origin;
      if (origin) {
        let valid = false;
        try { const parsed = new URL(origin); valid = ['http:', 'https:'].includes(parsed.protocol) && parsed.host === request.headers.host; } catch { /* Invalid origins are rejected. */ }
        if (!valid) throw new RoomError('Open this game from its own address.', 403);
      }
      if (path === '/api/health' && request.method === 'GET') return send(200, { ok: true, multiplayer: true, version: 2, transport: 'polling', network: 'online' });
      let body;
      if (request.method === 'POST') {
        if (!request.headers['content-type']?.startsWith('application/json')) throw new RoomError('Use a JSON request.', 415);
        if (request.body !== undefined) {
          const serialized = typeof request.body === 'string' ? request.body : JSON.stringify(request.body);
          if (Buffer.byteLength(serialized) > 32_768) throw new RoomError('This submission is too large.', 413);
          try { body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body; } catch { throw new RoomError('Invalid JSON.'); }
        } else {
          const chunks = []; let size = 0;
          for await (const chunk of request) { size += chunk.length; if (size > 32_768) throw new RoomError('This submission is too large.', 413); chunks.push(chunk); }
          try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new RoomError('Invalid JSON.'); }
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RoomError('Send a JSON object.');
      }
      if (path === '/api/rooms' && request.method === 'POST') { await limit(request, 'create', 5); return send(201, await service.create(body.name)); }
      const join = path.match(/^\/api\/rooms\/([A-Z2-9]{6})\/join$/i);
      if (join && request.method === 'POST') { await limit(request, 'join', 30); return send(201, await service.join(join[1], body.name)); }
      const match = path.match(/^\/api\/rooms\/([A-Z2-9]{6})(?:\/(actions|events))?$/i);
      if (!match) throw new RoomError('API route not found.', 404);
      const token = request.headers.authorization?.replace(/^Bearer /, '');
      if (request.method === 'GET' && !match[2]) return send(200, await service.read(match[1], token));
      if (request.method === 'GET' && match[2] === 'events') throw new RoomError('Use the room snapshot endpoint for hosted updates.', 405);
      if (request.method === 'POST' && match[2] === 'actions') return send(200, await service.action(match[1], token, body));
      throw new RoomError('Method not allowed.', 405);
    } catch (error) { send(error instanceof RoomError ? error.status : 500, { error: error instanceof RoomError ? error.message : 'The server could not complete this request.' }); }
  };
}
