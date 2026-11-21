import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { RoomStore } from './store.js';
import { createGameServer } from './http.js';

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const port = Number(option('--port', process.env.PORT || 3000));
const host = option('--host', process.env.KHAOTIC_HOST || '0.0.0.0');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535.');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const store = new RoomStore(process.env.KHAOTIC_DATA_FILE || resolve(root, '.data/rooms.sqlite'));
const app = createGameServer({ directory: resolve(root, 'dist'), store, allowedOrigins: (process.env.KHAOTIC_ALLOWED_ORIGINS || '').split(',').filter(Boolean) });
app.server.on('error', (error) => { console.error(`KHAOTIC could not start: ${error.message}`); store.close(); process.exitCode = 1; });
app.server.listen(port, host, () => {
  console.log(`KHAOTIC multiplayer: http://localhost:${port}`);
  for (const addresses of Object.values(networkInterfaces())) for (const address of addresses || []) if (address.family === 'IPv4' && !address.internal) console.log(`Same-network players: http://${address.address}:${port}`);
  console.log('Keep this server running while your group plays.');
});
let stopping = false;
const stop = async () => { if (stopping) return; stopping = true; await app.shutdown(); store.close(); };
process.once('SIGINT', stop); process.once('SIGTERM', stop);
