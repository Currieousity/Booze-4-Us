import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomEngine } from '../server/rooms.js';

test('closed ballot results and author reveals are restricted to the host after voting', () => {
  const engine = new RoomEngine();
  const host = engine.create('Brandon');
  const others = ['Ava', 'Max'].map((name) => engine.join(host.code, name));
  for (const member of others) engine.action(host.code, member.token, { type: 'ready', ready: true });
  engine.action(host.code, host.token, { type: 'start' });
  engine.action(host.code, host.token, { type: 'draft', gameId: 'confessions', data: { fields: { confession: 'An actual anonymous confession.' } } });
  engine.action(host.code, host.token, { type: 'end-writing' });
  const room = engine.get(host.code);
  assert.equal(engine.snapshot(room, host.playerId).ballot.reveal, undefined);
  for (const member of others) engine.action(host.code, member.token, { type: 'vote', ballotId: room.queue[0].id, choice: host.playerId });
  const hostView = engine.snapshot(room, host.playerId);
  const playerView = engine.snapshot(room, others[0].playerId);
  assert.equal(hostView.ballot.reveal, 'Written by Brandon');
  assert.equal(hostView.ballot.hostTally.find((row) => row.text === 'Brandon').votes, 2);
  assert.equal(playerView.ballot.reveal, undefined);
  assert.equal(playerView.ballot.hostTally, undefined);
});
