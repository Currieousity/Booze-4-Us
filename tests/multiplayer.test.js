import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { RoomEngine, RoomError } from '../server/rooms.js';
import { RoomStore } from '../server/store.js';
import { GAMES } from '../dist/fixtures.js';
import { hydrateLiveDrafts, liveModel } from '../dist/live-views.js';
import { renderGame } from '../dist/components.js';

function party(count = 4, engine = new RoomEngine()) {
  const members = [engine.create('Brandon')];
  for (const name of ['Ava', 'Max', 'Zoe', 'Taylor', 'Sam', 'Riley'].slice(0, count - 1)) members.push(engine.join(members[0].code, name));
  for (const member of members) engine.action(member.code, member.token, { type: 'ready', ready: true });
  return { engine, members, host: members[0], room: engine.get(members[0].code) };
}
function start(group) { group.engine.action(group.host.code, group.host.token, { type: 'start' }); }
function draft(group, member, game, overrides = {}) {
  const data = { fields: Object.fromEntries((game.writing.fields || []).map((field) => [field.key, field.value || `${member.playerId} question`])), order: group.members.map((entry) => entry.playerId), ratings: Object.fromEntries(group.members.map((entry) => [entry.playerId, 60])), ...overrides };
  return group.engine.action(member.code, member.token, { type: 'draft', gameId: game.id, data });
}
const status = (group, member) => group.engine.snapshot(group.room, member.playerId);
const fails = (fn, code) => assert.throws(fn, (error) => error instanceof RoomError && error.status === code);

test('real rooms require ready participants and only the host starts or adjusts scores', () => {
  const group = party();
  fails(() => group.engine.action(group.host.code, group.members[1].token, { type: 'start' }), 403);
  start(group);
  assert.equal(group.room.stage, 'writing');
  assert.ok(group.room.deadline - group.engine.now() >= 119_990 && group.room.deadline - group.engine.now() <= 120_000);
  fails(() => group.engine.action(group.host.code, group.members[1].token, { type: 'score', playerId: group.host.playerId, delta: 1, actionId: randomUUID() }), 403);
  fails(() => group.engine.join(group.host.code, 'Latecomer'), 409);
});

test('tokens authorize one room and private writing never appears in another player’s snapshot', () => {
  const group = party(); start(group);
  const secret = 'This actual confession must stay private until play.';
  draft(group, group.host, GAMES[0], { fields: { confession: secret } });
  assert.ok(JSON.stringify(status(group, group.host)).includes(secret));
  assert.ok(!JSON.stringify(status(group, group.members[1])).includes(secret));
  const other = group.engine.create('Other host');
  fails(() => group.engine.authenticate(group.host.code, other.token), 401);
  fails(() => group.engine.authenticate(group.host.code, undefined), 401);
  assert.ok(!JSON.stringify(status(group, group.host)).includes('tokenHash'));
});

test('all ten real game definitions compile from submissions, with no fixture-author leaks', () => {
  const group = party(); start(group);
  for (const member of group.members) for (const game of GAMES) draft(group, member, game);
  for (const member of group.members) group.engine.action(member.code, member.token, { type: 'writing-done' });
  assert.equal(group.room.stage, 'playing');
  assert.equal(new Set(group.room.queue.map((ballot) => ballot.gameId)).size, 10);
  for (let index = 0; index < group.room.queue.length; index++) {
    group.room.ballotIndex = index;
    for (const member of group.members) {
      const snapshot = status(group, member);
      const model = liveModel(snapshot, hydrateLiveDrafts(snapshot), 0, null, 42);
      const html = renderGame(model.state, model.game);
      assert.ok(!html.includes('undefined'), snapshot.ballot.gameId);
      assert.ok(!JSON.stringify(snapshot).includes('correctId'));
      assert.ok(!JSON.stringify(snapshot).includes('isLie'));
      assert.ok(!JSON.stringify(snapshot).includes('tokenHash'));
      if (snapshot.ballot.gameId === 'confessions') assert.equal(snapshot.ballot.authorName, undefined);
      if (['what-is-the-question', 'finish-the-punchline', 'boast-and-roast', 'on-a-scale-of-100'].includes(snapshot.ballot.gameId)) {
        const forbidden = group.room.queue[index].options.filter((option) => option.authorId === member.playerId).map((option) => option.id);
        assert.ok(snapshot.ballot.options.every((option) => !forbidden.includes(option.id)));
      }
    }
  }
});

test('self-votes are rejected, duplicate votes are idempotent and stale ballots cannot be overwritten', () => {
  const group = party(); start(group);
  for (const member of group.members) draft(group, member, GAMES[0]);
  group.engine.action(group.host.code, group.host.token, { type: 'end-writing' });
  const ballot = group.room.queue[0]; const author = group.members.find((member) => member.playerId === ballot.authorId);
  const voter = group.members.find((member) => member.playerId !== ballot.authorId);
  fails(() => group.engine.action(author.code, author.token, { type: 'vote', ballotId: ballot.id, choice: voter.playerId }), 403);
  fails(() => group.engine.action(voter.code, voter.token, { type: 'vote', ballotId: ballot.id, choice: voter.playerId }), 400);
  const action = { type: 'vote', ballotId: ballot.id, choice: author.playerId };
  group.engine.action(voter.code, voter.token, action);
  group.engine.action(voter.code, voter.token, action);
  assert.equal(Object.keys(ballot.votes).length, 1);
  const another = group.members.find((member) => ![author.playerId, voter.playerId].includes(member.playerId));
  fails(() => group.engine.action(voter.code, voter.token, { ...action, choice: another.playerId }), 409);
  group.engine.action(group.host.code, group.host.token, { type: 'next', ballotId: ballot.id });
  fails(() => group.engine.action(voter.code, voter.token, action), 409);
});

test('one server writing deadline survives every submission and the host can pause and resume it', () => {
  let time = 1_000_000;
  const group = party(3, new RoomEngine({ now: () => time })); start(group);
  const deadline = group.room.deadline;
  for (const game of GAMES) draft(group, group.host, game);
  assert.equal(group.room.deadline, deadline);
  time += 30_000;
  group.engine.action(group.host.code, group.host.token, { type: 'clock' });
  assert.equal(group.room.pausedMs, 90_000);
  time += 500_000; group.engine.maintenance();
  assert.equal(group.room.stage, 'writing');
  group.engine.action(group.host.code, group.host.token, { type: 'clock' });
  assert.equal(group.room.deadline, time + 90_000);
  time += 90_000; group.engine.maintenance();
  assert.equal(group.room.stage, 'playing');
});

test('expired ballots reject new votes even when a zero clock is paused', () => {
  let time = 1_000;
  const group = party(3, new RoomEngine({ now: () => time })); start(group);
  draft(group, group.host, GAMES[4]);
  group.engine.action(group.host.code, group.host.token, { type: 'end-writing' });
  time += 42_001;
  group.engine.action(group.host.code, group.host.token, { type: 'clock' });
  const voter = group.members[1];
  fails(() => group.engine.action(voter.code, voter.token, { type: 'vote', ballotId: group.room.queue[0].id, choice: 'have' }), 409);
});

test('explicit Never Have I Ever points and host adjustments are shared and cannot double-apply', () => {
  const group = party(3); start(group); draft(group, group.host, GAMES[4]);
  group.engine.action(group.host.code, group.host.token, { type: 'end-writing' });
  const ballotId = group.room.queue[0].id;
  group.engine.action(group.host.code, group.members[1].token, { type: 'vote', ballotId, choice: 'have' });
  group.engine.action(group.host.code, group.members[2].token, { type: 'vote', ballotId, choice: 'never' });
  group.engine.action(group.host.code, group.host.token, { type: 'next', ballotId });
  assert.deepEqual(group.room.members.map((member) => member.score), [1, 1, 0]);
  const action = { type: 'score', playerId: group.members[2].playerId, delta: 2, actionId: randomUUID() };
  group.engine.action(group.host.code, group.host.token, action); group.engine.action(group.host.code, group.host.token, action);
  assert.equal(status(group, group.members[1]).players[2].score, 2);
});

test('SQLite persistence restores rooms, clocks and original player sessions', () => {
  const store = new RoomStore(':memory:');
  try {
    const group = party(3, new RoomEngine({ store })); start(group);
    draft(group, group.host, GAMES[0]);
    const restored = new RoomEngine({ store });
    const { room, member } = restored.authenticate(group.host.code, group.host.token);
    assert.equal(member.id, group.host.playerId);
    assert.equal(room.stage, 'writing');
    assert.equal(room.deadline, group.room.deadline);
    assert.equal(restored.snapshot(room, member.id).ownDrafts.confessions.fields.confession, GAMES[0].writing.fields[0].value);
  } finally { store.close(); }
});

test('an offline host transfers to a connected player without deleting any submissions', () => {
  let time = 1_000;
  const group = party(3, new RoomEngine({ now: () => time }));
  time += 61_000; group.engine.touch(group.host.code, group.members[1].playerId); group.engine.maintenance();
  assert.equal(group.room.hostId, group.members[1].playerId);
  fails(() => group.engine.action(group.host.code, group.host.token, { type: 'start' }), 403);
  assert.equal(group.room.members.length, 3);
});

test('Placement Punishment remains outside the ten games and its private response survives reconnection', () => {
  const group = party(3); start(group);
  group.engine.action(group.host.code, group.host.token, { type: 'end-writing' });
  assert.equal(group.room.stage, 'finished');
  group.engine.action(group.host.code, group.host.token, { type: 'punishment-start' });
  group.engine.action(group.host.code, group.host.token, { type: 'punishment', value: 'Read my last text aloud' });
  assert.equal(status(group, group.host).ownPunishment, 'Read my last text aloud');
  assert.equal(status(group, group.members[1]).ownPunishment, '');
  assert.equal(status(group, group.members[1]).punishmentCount, 1);
  assert.equal(group.room.queue.length, 0);
  assert.equal(group.room.deadline, null);
});
