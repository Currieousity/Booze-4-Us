import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createGameServer } from '../server/http.js';

test('three independent HTTP clients receive real room events, private submissions, votes and shared scores', { timeout: 20_000 }, async () => {
  const app = createGameServer({ directory: resolve('dist') });
  app.server.listen(0, '127.0.0.1'); await once(app.server, 'listening');
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const controllers = []; const clients = [];
  async function api(path, data, token) {
    const response = await fetch(base + path, { method: data ? 'POST' : 'GET', headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(4000) });
    return { status: response.status, body: await response.json() };
  }
  async function watch(client) {
    const controller = new AbortController(); controllers.push(controller);
    const response = await fetch(`${base}/api/rooms/${client.code}/events`, { headers: { Authorization: `Bearer ${client.token}` }, signal: controller.signal });
    assert.equal(response.status, 200);
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
    return async (condition = () => true) => {
      for (;;) {
        let end;
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const event = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          const data = event.split('\n').find((line) => line.startsWith('data: '));
          if (data) { const value = JSON.parse(data.slice(6)); if (condition(value)) return value; }
        }
        const value = await reader.read(); assert.ok(!value.done); buffer += decoder.decode(value.value, { stream: true });
      }
    };
  }
  const action = (client, data) => api(`/api/rooms/${client.code}/actions`, data, client.token);
  try {
    assert.equal((await api('/api/health')).body.multiplayer, true);
    clients.push((await api('/api/rooms', { name: 'Brandon' })).body);
    clients.push((await api(`/api/rooms/${clients[0].code}/join`, { name: 'Ava' })).body);
    clients.push((await api(`/api/rooms/${clients[0].code}/join`, { name: 'Max' })).body);
    const events = await Promise.all(clients.map(watch));
    for (let index = 0; index < clients.length; index++) { const initial = await events[index](); assert.equal(initial.selfId, clients[index].playerId); assert.equal(initial.players.length, 3); }
    for (const client of clients) await action(client, { type: 'ready', ready: true });
    assert.equal((await action(clients[1], { type: 'start' })).status, 403);
    assert.equal((await action(clients[0], { type: 'start' })).status, 200);
    for (const event of events) assert.equal((await event((state) => state.stage === 'writing')).stage, 'writing');
    const secret = 'Private phone submission, not a sample fixture.';
    await action(clients[0], { type: 'draft', gameId: 'never-have-i-ever', data: { fields: { statement: secret } } });
    const own = await api(`/api/rooms/${clients[0].code}`, null, clients[0].token);
    const other = await api(`/api/rooms/${clients[1].code}`, null, clients[1].token);
    assert.ok(JSON.stringify(own.body).includes(secret)); assert.ok(!JSON.stringify(other.body).includes(secret));
    await action(clients[0], { type: 'end-writing' });
    let active;
    for (const event of events) active = await event((state) => state.stage === 'playing');
    for (const client of clients.slice(1)) assert.equal((await action(client, { type: 'vote', ballotId: active.ballot.id, choice: 'have' })).status, 200);
    await action(clients[0], { type: 'next', ballotId: active.ballot.id });
    for (const event of events) {
      const finished = await event((state) => state.stage === 'finished');
      assert.deepEqual(finished.players.map((player) => player.score), [2, 1, 1]);
    }
    const adjustment = { type: 'score', playerId: clients[2].playerId, delta: 3, actionId: randomUUID() };
    await action(clients[0], adjustment); await action(clients[0], adjustment);
    for (const event of events) assert.equal((await event((state) => state.players[2].score === 4)).players[2].score, 4);
    assert.equal((await api(`/api/rooms/${clients[0].code}`)).status, 401);
    const deniedOrigin = await fetch(`${base}/api/rooms`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://unrelated.example' }, body: JSON.stringify({ name: 'Intruder' }) });
    assert.equal(deniedOrigin.status, 403);
    assert.equal((await fetch(`${base}/server/store.js`)).status, 404);
    assert.equal((await fetch(`${base}/.data/rooms.sqlite`)).status, 404);
    assert.ok((await fetch(base)).headers.get('content-security-policy').includes("script-src 'self'"));
  } finally { for (const controller of controllers) controller.abort(); await app.shutdown(); }
});
