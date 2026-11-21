// Credentials arrive over hidden stdin, stay in memory, and are never logged.
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { CloudRoomStore } from '../server/cloud-store.js';
import { CloudRoomService } from '../server/cloud-service.js';
const input = createInterface({ input: process.stdin, terminal: false });
console.log('Ready for deployment configuration on hidden stdin.');
for await (const line of input) {
  input.close();
  const config = JSON.parse(line);
  const store = new CloudRoomStore(config); const service = new CloudRoomService(store);
  let roomCode;
  try {
    const untrusted = await fetch(`${config.url}/rest/v1/khaotic_rooms?select=code`, { headers: { apikey: config.publishableKey }, signal: AbortSignal.timeout(8000) });
    assert.equal(untrusted.status, 200); assert.deepEqual(await untrusted.json(), []);
    const forbidden = await fetch(`${config.url}/rest/v1/khaotic_rooms`, { method: 'POST', headers: { apikey: config.publishableKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ code: 'ZZZZZZ', revision: 1, payload: { code: 'ZZZZZZ', revision: 1 }, expires_at: new Date(Date.now() + 60_000).toISOString() }), signal: AbortSignal.timeout(8000) });
    assert.ok([401, 403].includes(forbidden.status));
    const bucketKey = 'test:' + createHash('sha256').update(randomUUID()).digest('hex'); const bucket = Math.floor(Date.now() / 60_000);
    assert.equal(await store.hitLimit(bucketKey, bucket), 1); assert.equal(await store.hitLimit(bucketKey, bucket), 2);
    console.log('Verified RLS: publishable key alone cannot read rooms or insert room data.');
    const host = await service.create('TestHost'); roomCode = host.code;
    const blockedRead = await fetch(`${config.url}/rest/v1/khaotic_rooms?select=payload`, { headers: { apikey: config.publishableKey }, signal: AbortSignal.timeout(8000) });
    assert.equal(blockedRead.status, 200); assert.deepEqual(await blockedRead.json(), []);
    const guests = await Promise.all(['TestAva', 'TestMax'].map((name) => service.join(roomCode, name)));
    const all = [host, ...guests];
    await Promise.all(guests.map((guest) => service.action(roomCode, guest.token, { type: 'ready', ready: true })));
    const started = await service.action(roomCode, host.token, { type: 'start' });
    assert.equal(started.players.length, 3); assert.equal(started.stage, 'writing');
    await service.action(roomCode, host.token, { type: 'draft', gameId: 'never-have-i-ever', data: { fields: { statement: 'a private verification submission' } } });
    const privateCheck = await service.read(roomCode, guests[0].token);
    assert.ok(!JSON.stringify(privateCheck).includes('a private verification submission'));
    const playing = await service.action(roomCode, host.token, { type: 'end-writing' });
    await Promise.all(guests.map((guest, index) => service.action(roomCode, guest.token, { type: 'vote', ballotId: playing.ballot.id, choice: index ? 'never' : 'have' })));
    const finished = await service.action(roomCode, host.token, { type: 'next', ballotId: playing.ballot.id });
    const scores = (snapshot) => all.map((member) => snapshot.players.find((player) => player.id === member.playerId).score);
    assert.deepEqual(scores(finished), [1, 1, 0]);
    const award = { type: 'score', playerId: guests[1].playerId, delta: 2, actionId: randomUUID() };
    await Promise.all([service.action(roomCode, host.token, award), service.action(roomCode, host.token, award)]);
    for (const member of all) assert.deepEqual(scores(await service.read(roomCode, member.token)), [1, 1, 2]);
    const cold = new CloudRoomService(new CloudRoomStore(config));
    assert.equal((await cold.read(roomCode, host.token)).stage, 'finished');
    console.log('Verified three hosted players: concurrent joins/votes, private drafts, shared scores, duplicate protection, and cold-start persistence.');
  } finally {
    if (roomCode) { const row = await store.get(roomCode); if (row) await store.remove(roomCode, row.revision); }
  }
  console.log('Hosted database smoke test passed; temporary test room removed.');
  break;
}
