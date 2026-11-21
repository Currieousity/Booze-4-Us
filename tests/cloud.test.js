import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { CloudRoomService } from '../server/cloud-service.js';
import { CloudRoomStore } from '../server/cloud-store.js';
import { createCloudHandler } from '../server/cloud-handler.js';
import { cloudSchemaSQL } from '../server/cloud-schema.js';

class AtomicStore {
  constructor() { this.rows = new Map(); this.limits = new Map(); this.conflicts = 0; }
  async get(code) { const row = this.rows.get(code); await new Promise((resolve) => setTimeout(resolve, 1)); return row ? structuredClone(row) : null; }
  async insert(room) { if (this.rows.has(room.code)) return false; this.rows.set(room.code, { revision: room.revision, payload: structuredClone(room) }); return true; }
  async replace(room, previous) { if (this.rows.get(room.code)?.revision !== previous) { this.conflicts++; return false; } this.rows.set(room.code, { revision: room.revision, payload: structuredClone(room) }); return true; }
  async remove(code, revision) { if (this.rows.get(code)?.revision === revision) this.rows.delete(code); }
  async cleanup() {}
  async countRooms() { return this.rows.size; }
  async hitLimit(key, bucket) { const id = `${key}:${bucket}`; const value = (this.limits.get(id) || 0) + 1; this.limits.set(id, value); return value; }
}

test('separate hosted instances preserve concurrent joins, ready state, votes, and idempotent scoring', async () => {
  const store = new AtomicStore(); const service = () => new CloudRoomService(store);
  const host = await service().create('Brandon');
  const guests = await Promise.all(['Ava', 'Max', 'Zoe'].map((name) => service().join(host.code, name)));
  assert.ok(store.conflicts > 0, 'Test must exercise compare-and-swap retries');
  await Promise.all(guests.map((guest) => service().action(host.code, guest.token, { type: 'ready', ready: true })));
  assert.ok((await service().read(host.code, host.token)).players.every((player) => player.ready));
  await service().action(host.code, host.token, { type: 'start' });
  await service().action(host.code, host.token, { type: 'draft', gameId: 'never-have-i-ever', data: { fields: { statement: 'the actual shared submission' } } });
  assert.ok(!JSON.stringify(await service().read(host.code, guests[0].token)).includes('the actual shared submission'));
  const playing = await service().action(host.code, host.token, { type: 'end-writing' });
  assert.equal(playing.transport, 'polling');
  await Promise.all(guests.map((guest) => service().action(host.code, guest.token, { type: 'vote', ballotId: playing.ballot.id, choice: 'have' })));
  const finished = await service().action(host.code, host.token, { type: 'next', ballotId: playing.ballot.id });
  assert.deepEqual(finished.players.map((player) => player.score), [3, 1, 1, 1]);
  const award = { type: 'score', playerId: guests[0].playerId, delta: 2, actionId: randomUUID() };
  await Promise.all([service().action(host.code, host.token, award), service().action(host.code, host.token, award)]);
  assert.equal((await service().read(host.code, host.token)).players.find((player) => player.id === guests[0].playerId).score, 3);
  await assert.rejects(service().read(host.code, undefined), (error) => error.status === 401);
});

test('hosted deadlines and player presence survive a new function instance on every request', async () => {
  let now = 1000; const store = new AtomicStore(); const service = () => new CloudRoomService(store, { now: () => now });
  const host = await service().create('Brandon'); const guests = await Promise.all(['Ava', 'Max'].map((name) => service().join(host.code, name)));
  for (const guest of guests) await service().action(host.code, guest.token, { type: 'ready', ready: true });
  const start = await service().action(host.code, host.token, { type: 'start' });
  await service().action(host.code, host.token, { type: 'draft', gameId: 'confessions', data: { fields: { confession: 'From a real player' } } });
  now += 30_000;
  const pause = await service().action(host.code, host.token, { type: 'clock' }); assert.equal(pause.pausedMs, 90_000);
  now += 10_000; assert.equal((await service().read(host.code, host.token)).pausedMs, 90_000);
  await service().action(host.code, host.token, { type: 'clock' });
  now += 90_001;
  const expired = await service().read(host.code, host.token); assert.equal(expired.stage, 'playing');
  assert.notEqual(expired.deadline, start.deadline); assert.equal((await service().read(host.code, host.token)).ballot.id, expired.ballot.id);
});

test('Vercel HTTP routing works across cold handlers with no in-memory room ownership', { timeout: 10_000 }, async () => {
  const store = new AtomicStore();
  const server = http.createServer((request, response) => createCloudHandler({ store, storeKey: 'unit-test-only' })(request, response));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (route, data, token) => {
    const response = await fetch(`${base}/api/game?route=${route}`, { method: data ? 'POST' : 'GET', headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: data ? JSON.stringify(data) : undefined });
    return { status: response.status, body: await response.json() };
  };
  try {
    assert.equal((await api('health')).body.network, 'online');
    const host = (await api('rooms', { name: 'Brandon' })).body;
    const guest = (await api(`rooms/${host.code}/join`, { name: 'Ava' })).body;
    assert.equal((await api(`rooms/${host.code}`, null, guest.token)).body.players.length, 2);
    assert.equal((await api(`rooms/${host.code}`)).status, 401);
    assert.equal((await api(`rooms/${host.code}/actions`, { type: 'start' }, guest.token)).status, 403);
    assert.equal((await api(`rooms/${host.code}/events`, null, guest.token)).status, 405);
    for (let i = 0; i < 4; i++) await api('rooms', { name: 'Other' });
    assert.equal((await api('rooms', { name: 'Limited' })).status, 429);
  } finally { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
});

test('REST persistence sends credentials only as server headers and uses revision-checked updates', async () => {
  const calls = [];
  const store = new CloudRoomStore({ url: 'https://example.supabase.co', publishableKey: 'unit-publishable', storeKey: 'unit-server-key', fetcher: async (url, options) => { calls.push({ url, options }); return new Response(JSON.stringify([{ code: 'ABC234' }]), { status: 200 }); } });
  await store.replace({ code: 'ABC234', revision: 8, updatedAt: 1000 }, 7);
  assert.ok(calls[0].url.includes('revision=eq.7'));
  assert.equal(calls[0].options.headers['x-khaotic-store-key'], 'unit-server-key');
  assert.ok(!calls[0].options.body.includes('unit-server-key'));
  assert.ok(!calls[0].url.includes('unit-server-key'));
});

test('cloud schema enables RLS, hashes the extra server credential and uses invoker functions', () => {
  const sql = cloudSchemaSQL('a'.repeat(64));
  assert.equal((sql.match(/enable row level security/g) || []).length, 2);
  assert.ok(sql.includes("current_setting('request.headers', true)"));
  assert.ok(sql.includes('sha256(')); assert.ok(sql.includes('security invoker')); assert.ok(!sql.includes('security definer'));
  assert.throws(() => cloudSchemaSQL('not-a-hash'));
});
