import { randomBytes, randomInt, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { GAMES } from '../dist/fixtures.js';

export class RoomError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const requireThat = (test, message, status = 400) => { if (!test) throw new RoomError(message, status); };
const hash = (value) => createHash('sha256').update(value).digest('hex');
const shuffled = (items) => { const result = [...items]; for (let i = result.length - 1; i > 0; i--) { const j = randomInt(i + 1); [result[i], result[j]] = [result[j], result[i]]; } return result; };
const text = (value, limit = 500) => typeof value === 'string' ? value.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, limit) : '';
const nameText = (value) => text(value, 12).replace(/\s+/g, ' ');
const activeMembers = (room) => room.members.filter((member) => !member.left);
const fieldText = (room, playerId, gameId, key) => text(room.drafts[playerId]?.[gameId]?.fields?.[key]);
const participant = (room, id) => room.members.find((member) => member.id === id);
const uidOption = (authorId, content) => ({ id: randomUUID(), authorId, text: content });

export class RoomEngine {
  constructor({ store = null, now = () => Date.now(), onChange = () => {} } = {}) {
    this.now = now; this.store = store; this.onChange = onChange;
    this.rooms = new Map((store?.all() || []).map((room) => [room.code, room]));
    this.maxRooms = 100;
  }
  changed(room) {
    room.revision++; room.updatedAt = this.now();
    this.store?.save(room); this.onChange(room.code);
  }
  get(code) {
    requireThat(typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code.toUpperCase()), 'Enter a six-character room code.');
    const room = this.rooms.get(code.toUpperCase());
    requireThat(room, 'Room not found. Check the code with your host.', 404);
    return room;
  }
  authenticate(code, token) {
    const room = this.get(code);
    requireThat(typeof token === 'string' && /^[a-f0-9]{64}$/.test(token), 'Your room session is missing. Join again.', 401);
    const digest = Buffer.from(hash(token), 'hex');
    const member = room.members.find((entry) => timingSafeEqual(Buffer.from(entry.tokenHash, 'hex'), digest));
    requireThat(member && !member.left, 'This room session has ended. Join again.', 401);
    return { room, member };
  }
  addMember(room, rawName) {
    const name = nameText(rawName);
    requireThat(name.length > 0, 'Enter your name (up to 12 characters).');
    requireThat(!activeMembers(room).some((entry) => entry.name.toLocaleLowerCase() === name.toLocaleLowerCase()), 'Someone is already using that name in this room.');
    requireThat(activeMembers(room).length < 8, 'This room is full (8 players).', 409);
    const token = randomBytes(32).toString('hex');
    const member = { id: randomUUID(), name, tokenHash: hash(token), ready: false, score: 0, joinedAt: this.now(), lastSeen: this.now(), left: false };
    room.members.push(member); room.drafts[member.id] = {};
    return { member, token };
  }
  create(name) {
    this.maintenance();
    requireThat(this.rooms.size < this.maxRooms, 'The server has reached its room limit. Try again later.', 503);
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code;
    do { code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(''); } while (this.rooms.has(code));
    const room = { code, id: randomUUID(), revision: 0, createdAt: this.now(), updatedAt: this.now(), stage: 'lobby', hostId: null, members: [], drafts: {}, writingDone: [], punishments: {}, queue: [], ballotIndex: 0, deadline: null, pausedMs: null, scoreLog: [], startedIds: [] };
    const { member, token } = this.addMember(room, name);
    member.ready = true; room.hostId = member.id;
    this.rooms.set(code, room); this.changed(room);
    return { code, token, playerId: member.id, snapshot: this.snapshot(room, member.id) };
  }
  join(code, name) {
    const room = this.get(code);
    requireThat(room.stage === 'lobby', 'This game has already started. Reopen your original tab to reconnect.', 409);
    const { member, token } = this.addMember(room, name);
    this.changed(room);
    return { code: room.code, token, playerId: member.id, snapshot: this.snapshot(room, member.id) };
  }
  eligible(room, ballot) {
    const ids = activeMembers(room).filter((member) => room.startedIds.includes(member.id)).map((member) => member.id);
    if (['confessions', 'group-or-dare', 'never-have-i-ever', 'two-truths-and-a-lie'].includes(ballot.gameId)) return ids.filter((id) => id !== ballot.authorId);
    return ids;
  }
  options(room, ballot, viewerId) {
    if (ballot.gameId === 'confessions') return room.startedIds.filter((id) => id !== viewerId).map((id) => ({ id, text: participant(room, id).name }));
    if (['what-is-the-question', 'finish-the-punchline', 'boast-and-roast', 'on-a-scale-of-100'].includes(ballot.gameId)) return ballot.options.filter((option) => option.authorId !== viewerId);
    return ballot.options;
  }
  sanitizedDraft(room, memberId, gameId, data) {
    const game = GAMES.find((entry) => entry.id === gameId);
    requireThat(game, 'Unknown game.');
    requireThat(data && typeof data === 'object' && !Array.isArray(data), 'Invalid submission.');
    const fields = Object.fromEntries((game.writing.fields || []).map((field) => [field.key, text(data.fields?.[field.key])]));
    if (gameId === 'most-likely-to') fields.completion = 'get arrested at a funeral';
    const result = { fields };
    if (game.writing.type === 'ranking') {
      const order = data.order;
      requireThat(Array.isArray(order) && order.length === room.startedIds.length && new Set(order).size === order.length && order.every((id) => room.startedIds.includes(id)), 'Rank each player exactly once.');
      result.order = [...order];
    }
    if (game.writing.type === 'ratings') {
      result.ratings = {};
      for (const id of room.startedIds) {
        const value = data.ratings?.[id];
        requireThat(Number.isInteger(value) && value >= 1 && value <= 100, 'Every rating must be between 1 and 100.');
        result.ratings[id] = value;
      }
    }
    return result;
  }
  completeDraft(gameId, draft) {
    const game = GAMES.find((entry) => entry.id === gameId);
    if (!draft) return false;
    return (game.writing.fields || []).every((field) => text(draft.fields?.[field.key]).length > 0);
  }
  buildQueue(room) {
    const queue = [];
    const ballot = (gameId, extra) => ({ id: randomUUID(), gameId, votes: {}, scored: false, ...extra });
    const writers = (gameId) => room.startedIds.filter((id) => this.completeDraft(gameId, room.drafts[id]?.[gameId]));
    for (const game of GAMES) {
      const ids = writers(game.id);
      if (game.id === 'most-likely-to') {
        if (ids.length) queue.push(ballot(game.id, { kind: 'comparison', question: 'Who is most likely to… get arrested at a funeral?', options: [], orders: Object.fromEntries(ids.map((id) => [id, room.drafts[id][game.id].order])) }));
      } else if (game.id === 'what-is-the-question' || game.id === 'finish-the-punchline') {
        const key = game.id === 'what-is-the-question' ? 'question' : 'punchline';
        if (ids.length >= 2) queue.push(ballot(game.id, { kind: 'vote', question: game.playing.question, options: shuffled(ids.map((id) => uidOption(id, fieldText(room, id, game.id, key)))) }));
      } else if (game.id === 'boast-and-roast') {
        for (const tab of ['boasts', 'roasts']) {
          const key = tab === 'boasts' ? 'boast' : 'roast';
          const targetId = room.startedIds[tab === 'boasts' ? 0 : 1];
          if (ids.length >= 2) queue.push(ballot(game.id, { kind: 'vote', tab, question: `${tab === 'boasts' ? 'Boast about' : 'Roast'} ${participant(room, targetId).name}`, options: shuffled(ids.map((id) => uidOption(id, fieldText(room, id, game.id, key)))) }));
        }
      } else if (game.id === 'on-a-scale-of-100') {
        const targetId = room.startedIds[1];
        const ratings = ids.filter((id) => id !== targetId).map((id, index) => ({ playerId: id, value: room.drafts[id][game.id].ratings[targetId], color: ['blue', 'purple', 'coral'][index % 3] }));
        if (ratings.length) queue.push(ballot(game.id, { kind: 'vote', question: `How chaotic is ${participant(room, targetId).name}?`, targetId, ratings, options: ratings.map((rating) => uidOption(rating.playerId, `${participant(room, rating.playerId).name}’s ${rating.value}`)) }));
      } else {
        for (const id of shuffled(ids)) {
          if (game.id === 'confessions') queue.push(ballot(game.id, { kind: 'vote', authorId: id, question: `“${fieldText(room, id, game.id, 'confession')}”`, options: [] }));
          if (game.id === 'group-or-dare') queue.push(ballot(game.id, { kind: 'vote', authorId: id, question: `${participant(room, id).name} will ${fieldText(room, id, game.id, 'solo')} if ${fieldText(room, id, game.id, 'group')}.`, options: [{ id: 'in', text: 'I’m in (+1)', badge: 'check' }, { id: 'out', text: 'I’m out (0)', badge: 'cross' }] }));
          if (game.id === 'would-you-rather') {
            const partner = ids[(ids.indexOf(id) + 1) % ids.length];
            if (partner !== id) queue.push(ballot(game.id, { kind: 'vote', question: 'Would you rather…', options: [uidOption(id, fieldText(room, id, game.id, 'a')), uidOption(partner, fieldText(room, partner, game.id, 'b'))].map((option, index) => ({ ...option, badge: index ? 'B' : 'A' })) }));
          }
          if (game.id === 'never-have-i-ever') queue.push(ballot(game.id, { kind: 'vote', authorId: id, question: `Never have I ever… ${fieldText(room, id, game.id, 'statement')}.`, options: [{ id: 'have', text: 'I have (+1)', badge: 'check' }, { id: 'never', text: 'Never', badge: 'cross' }] }));
          if (game.id === 'two-truths-and-a-lie') {
            const statements = ['truth1', 'truth2', 'lie'].map((key) => ({ ...uidOption(id, fieldText(room, id, game.id, key)), isLie: key === 'lie' }));
            const options = shuffled(statements).map((option, index) => ({ ...option, badge: String(index + 1) }));
            queue.push(ballot(game.id, { kind: 'vote', authorId: id, question: `${participant(room, id).name}’s three statements`, options, correctId: options.find((option) => option.isLie).id }));
          }
        }
      }
    }
    return queue;
  }
  beginPlaying(room) {
    room.queue = this.buildQueue(room); room.ballotIndex = 0;
    room.stage = room.queue.length ? 'playing' : 'finished';
    room.deadline = room.stage === 'playing' ? this.now() + 42_000 : null; room.pausedMs = null;
  }
  scoreBallot(room, ballot) {
    if (ballot.scored) return;
    ballot.scored = true;
    const award = (id, amount) => { const member = participant(room, id); if (member) member.score += amount; };
    // Only explicit one-point rules are automatic. Undefined formulas stay host-controlled.
    if (ballot.gameId === 'never-have-i-ever') for (const [id, vote] of Object.entries(ballot.votes)) if (vote === 'have') { award(id, 1); award(ballot.authorId, 1); }
    if (ballot.gameId === 'two-truths-and-a-lie') for (const [id, vote] of Object.entries(ballot.votes)) award(vote === ballot.correctId ? id : ballot.authorId, 1);
    if (ballot.gameId === 'group-or-dare') for (const [id, vote] of Object.entries(ballot.votes)) if (vote === 'in') award(id, 1);
    if (ballot.gameId === 'would-you-rather' && Object.keys(ballot.votes).length === this.eligible(room, ballot).length) {
      const counts = ballot.options.map((option) => Object.values(ballot.votes).filter((vote) => vote === option.id).length);
      if (counts[0] !== counts[1]) award(ballot.options[counts[0] < counts[1] ? 0 : 1].authorId, 1);
    }
  }
  action(code, token, action) {
    this.maintenance();
    const { room, member } = this.authenticate(code, token);
    requireThat(action && typeof action === 'object' && !Array.isArray(action), 'Invalid action.');
    const isHost = room.hostId === member.id;
    const host = () => requireThat(isHost, 'Only the host can do that.', 403);
    if (action.type === 'ready') {
      requireThat(room.stage === 'lobby', 'The game has already started.', 409); member.ready = action.ready === true;
    } else if (action.type === 'start') {
      host(); requireThat(room.stage === 'lobby', 'The game has already started.', 409);
      const roster = activeMembers(room);
      requireThat(roster.length >= 3 && roster.every((entry) => entry.ready), 'You need 3–8 ready players to start.');
      room.startedIds = roster.map((entry) => entry.id); room.stage = 'writing'; room.deadline = this.now() + 120_000;
    } else if (action.type === 'draft') {
      requireThat(room.stage === 'writing' && !room.writingDone.includes(member.id), 'Writing is closed for you.', 409);
      room.drafts[member.id][action.gameId] = this.sanitizedDraft(room, member.id, action.gameId, action.data);
    } else if (action.type === 'writing-done') {
      requireThat(room.stage === 'writing', 'Writing has ended.', 409);
      if (!room.writingDone.includes(member.id)) room.writingDone.push(member.id);
      if (activeMembers(room).every((entry) => room.writingDone.includes(entry.id))) this.beginPlaying(room);
    } else if (action.type === 'end-writing') {
      host(); requireThat(room.stage === 'writing', 'Writing has ended.', 409); this.beginPlaying(room);
    } else if (action.type === 'vote') {
      requireThat(room.stage === 'playing', 'There is no active vote.', 409);
      const ballot = room.queue[room.ballotIndex];
      requireThat(action.ballotId === ballot.id, 'This vote has moved on. Your screen is refreshing.', 409);
      requireThat(this.eligible(room, ballot).includes(member.id), 'You can’t vote on your own submission.', 403);
      const choice = ballot.kind === 'comparison' ? 'continue' : action.choice;
      if (Object.hasOwn(ballot.votes, member.id)) {
        requireThat(ballot.votes[member.id] === choice, 'Your vote is already locked.', 409);
        return this.snapshot(room, member.id);
      }
      requireThat(room.pausedMs !== null ? room.pausedMs > 0 : room.deadline > this.now(), 'The voting timer has ended. Wait for the host.', 409);
      requireThat(ballot.kind === 'comparison' || this.options(room, ballot, member.id).some((option) => option.id === choice), 'Choose one of your available options.');
      ballot.votes[member.id] = choice;
    } else if (action.type === 'next') {
      host(); requireThat(room.stage === 'playing', 'There is no active vote.', 409);
      const ballot = room.queue[room.ballotIndex];
      requireThat(action.ballotId === ballot.id, 'This vote has already moved on.', 409);
      this.scoreBallot(room, ballot); room.ballotIndex++;
      if (room.ballotIndex >= room.queue.length) { room.stage = 'finished'; room.deadline = null; }
      else room.deadline = this.now() + 42_000;
      room.pausedMs = null;
    } else if (action.type === 'clock') {
      host(); requireThat(['writing', 'playing'].includes(room.stage), 'There is no active timer.', 409);
      if (room.pausedMs === null) { room.pausedMs = Math.max(0, room.deadline - this.now()); room.deadline = null; }
      else { room.deadline = this.now() + room.pausedMs; room.pausedMs = null; }
    } else if (action.type === 'score') {
      host(); requireThat(room.stage !== 'lobby', 'Start the game before awarding points.', 409);
      requireThat([-3, -2, -1, 1, 2, 3].includes(action.delta), 'Adjust scores by 1–3 points.');
      const target = participant(room, action.playerId); requireThat(target, 'Player not found.');
      requireThat(typeof action.actionId === 'string' && /^[a-f0-9-]{36}$/.test(action.actionId), 'A unique score action is required.');
      if (room.scoreLog.some((entry) => entry.id === action.actionId)) return this.snapshot(room, member.id);
      requireThat(room.scoreLog.length < 2000, 'Score adjustment limit reached.');
      target.score += action.delta; room.scoreLog.push({ id: action.actionId, playerId: target.id, delta: action.delta });
    } else if (action.type === 'punishment-start') {
      host(); requireThat(room.stage === 'finished' && !Object.keys(room.punishments).length, 'Punishments are already underway.', 409); room.stage = 'punishment'; room.deadline = null;
    } else if (action.type === 'punishment') {
      requireThat(room.stage === 'punishment', 'Punishment writing is closed.', 409);
      const value = text(action.value); requireThat(value, 'Write a punishment first.');
      room.punishments[member.id] = value;
      if (activeMembers(room).every((entry) => room.punishments[entry.id])) room.stage = 'finished';
    } else if (action.type === 'leave') {
      member.left = true;
      if (isHost) room.hostId = activeMembers(room)[0]?.id || null;
    } else throw new RoomError('Unknown action.');
    member.lastSeen = this.now(); this.changed(room);
    return this.snapshot(room, member.id);
  }
  touch(code, memberId) {
    const room = this.rooms.get(code); const member = room && participant(room, memberId);
    if (member && !member.left) member.lastSeen = this.now();
  }
  maintenance() {
    for (const [code, room] of this.rooms) {
      if (this.now() - room.updatedAt > 12 * 60 * 60 * 1000) { this.rooms.delete(code); this.store?.remove(code); continue; }
      let changed = false;
      if (room.stage === 'writing' && room.pausedMs === null && room.deadline !== null && room.deadline <= this.now()) { this.beginPlaying(room); changed = true; }
      if (room.stage === 'playing' && room.pausedMs === null && room.deadline <= this.now() && !room.queue[room.ballotIndex].timedOut) { room.queue[room.ballotIndex].timedOut = true; changed = true; }
      const currentHost = participant(room, room.hostId);
      if (currentHost && this.now() - currentHost.lastSeen > 60_000) {
        const replacement = activeMembers(room).find((member) => this.now() - member.lastSeen < 30_000);
        if (replacement && replacement.id !== room.hostId) { room.hostId = replacement.id; changed = true; }
      }
      if (changed) this.changed(room);
    }
  }
  snapshot(room, viewerId) {
    const viewer = participant(room, viewerId);
    const result = {
      code: room.code, revision: room.revision, stage: room.stage, hostId: room.hostId, selfId: viewerId,
      serverNow: this.now(), deadline: room.deadline, pausedMs: room.pausedMs,
      players: (room.stage === 'lobby' ? activeMembers(room) : room.members.filter((member) => room.startedIds.includes(member.id))).map(({ id, name, score, ready, lastSeen, left }) => ({ id, name, score, ready, left, online: !left && this.now() - lastSeen < 35_000 })),
      startedIds: [...room.startedIds], writingDone: [...room.writingDone],
      ownDrafts: structuredClone(room.drafts[viewerId] || {}), ownPunishment: room.punishments[viewerId] || '',
      punishmentCount: Object.keys(room.punishments).length,
      assignments: { boastId: room.startedIds[0] || null, roastId: room.startedIds[1] || null },
      ballot: null, ballotNumber: room.ballotIndex + 1, ballotTotal: room.queue.length,
    };
    if (room.stage === 'playing') {
      const ballot = room.queue[room.ballotIndex];
      const eligible = this.eligible(room, ballot);
      const options = this.options(room, ballot, viewerId).map(({ id, text: content, badge }) => ({ id, text: content, ...(badge ? { badge } : {}) }));
      result.ballot = { id: ballot.id, gameId: ballot.gameId, kind: ballot.kind, question: ballot.question, tab: ballot.tab,
        options, ratings: ballot.ratings, voteCount: Object.keys(ballot.votes).filter((id) => eligible.includes(id)).length,
        eligibleCount: eligible.length, canVote: eligible.includes(viewerId), yourVote: ballot.votes[viewerId] ?? null,
        closed: room.pausedMs !== null ? room.pausedMs <= 0 : room.deadline <= this.now(), round: GAMES.findIndex((game) => game.id === ballot.gameId) + 1,
      };
      if (ballot.authorId && ballot.gameId !== 'confessions') result.ballot.authorName = participant(room, ballot.authorId).name;
      if (ballot.kind === 'comparison') {
        const orders = Object.values(ballot.orders);
        const own = ballot.orders[viewerId] || [];
        result.ballot.results = room.startedIds.map((id) => ({ playerId: id, average: (orders.reduce((sum, order) => sum + order.indexOf(id) + 1, 0) / orders.length).toFixed(1), yourRank: own.includes(id) ? own.indexOf(id) + 1 : null, points: null, highlighted: id === viewerId })).sort((a, b) => Number(a.average) - Number(b.average));
      }
      if (viewerId === room.hostId && ballot.kind !== 'comparison' && (result.ballot.closed || result.ballot.voteCount >= eligible.length)) {
        const candidates = ballot.gameId === 'confessions' ? room.startedIds.map((id) => ({ id, text: participant(room, id).name })) : ballot.options;
        result.ballot.hostTally = candidates.map((option) => ({ text: option.text, votes: Object.values(ballot.votes).filter((vote) => vote === option.id).length, ...(option.authorId ? { authorName: participant(room, option.authorId).name } : {}) }));
        if (ballot.gameId === 'confessions') result.ballot.reveal = `Written by ${participant(room, ballot.authorId).name}`;
        if (ballot.gameId === 'two-truths-and-a-lie') result.ballot.reveal = `The lie: ${ballot.options.find((option) => option.id === ballot.correctId).text}`;
      }
      // Author identities, others’ drafts/votes, true lie, raw queue and tokens never leave this boundary.
    }
    if (!viewer) throw new RoomError('Player not found.', 401);
    return result;
  }
}
