import { RoomEngine, RoomError } from './rooms.js';

export class CloudRoomService {
  constructor(store, { now = () => Date.now() } = {}) { this.store = store; this.now = now; }
  online(snapshot) { return { ...snapshot, transport: 'polling', network: 'online' }; }
  code(value) {
    if (typeof value !== 'string' || !/^[A-Z2-9]{6}$/i.test(value)) throw new RoomError('Enter a six-character room code.');
    return value.toUpperCase();
  }
  async create(name) {
    await this.store.cleanup(this.now());
    if (await this.store.countRooms() >= 100) throw new RoomError('The server has reached its room limit. Try again later.', 503);
    for (let attempt = 0; attempt < 4; attempt++) {
      const engine = new RoomEngine({ now: this.now });
      const result = engine.create(name);
      if (await this.store.insert(engine.get(result.code))) return { ...result, snapshot: this.online(result.snapshot) };
    }
    throw new RoomError('Could not create a room. Try again.', 503);
  }
  async withRoom(rawCode, token, operation) {
    const code = this.code(rawCode);
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await this.store.get(code);
      if (!row) throw new RoomError('Room not found. Check the code with your host.', 404);
      const room = structuredClone(row.payload);
      if (this.now() - room.updatedAt > 12 * 60 * 60 * 1000) { await this.store.remove(code, row.revision); throw new RoomError('This room has expired. Start a new room.', 404); }
      const engine = new RoomEngine({ now: this.now }); engine.rooms.set(code, room);
      const member = token === null ? null : engine.authenticate(code, token).member;
      const presenceDue = member && this.now() - member.lastSeen >= 15_000;
      if (member) engine.touch(code, member.id);
      engine.maintenance();
      let result; let problem;
      try { result = operation(engine, room, member); } catch (error) { if (!(error instanceof RoomError)) throw error; problem = error; }
      const mutated = room.revision !== row.revision;
      if (presenceDue && !mutated) room.revision++;
      if ((mutated || presenceDue) && !await this.store.replace(room, row.revision)) continue;
      if (problem) throw problem;
      if (result?.snapshot) return { ...result, snapshot: this.online(engine.snapshot(room, result.playerId)) };
      return this.online(engine.snapshot(room, member.id));
    }
    throw new RoomError('Your room is busy syncing. Please try that action again.', 409);
  }
  async join(code, name) { return this.withRoom(code, null, (engine) => engine.join(this.code(code), name)); }
  async read(code, token) { return this.withRoom(code, token, () => null); }
  async action(code, token, action) { return this.withRoom(code, token, (engine) => engine.action(this.code(code), token, action)); }
}
