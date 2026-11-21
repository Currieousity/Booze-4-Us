import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';

export class RoomStore {
  constructor(filename) {
    if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(filename);
    if (filename !== ':memory:') chmodSync(filename, 0o600);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, data TEXT NOT NULL)');
    this.saveStatement = this.db.prepare('INSERT INTO rooms(code, data) VALUES (?, ?) ON CONFLICT(code) DO UPDATE SET data=excluded.data');
  }
  all() { return this.db.prepare('SELECT data FROM rooms').all().map((row) => JSON.parse(row.data)); }
  save(room) { this.saveStatement.run(room.code, JSON.stringify(room)); }
  remove(code) { this.db.prepare('DELETE FROM rooms WHERE code=?').run(code); }
  close() { this.db.close(); }
}
