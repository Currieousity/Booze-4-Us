import { accessSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
for (const path of ['dist/index.html', 'dist/app.js', 'dist/multiplayer.js', 'dist/live-views.js', 'api/game.js', 'server/cloud-store.js', 'server/cloud-service.js', 'server/cloud-handler.js', 'dist/assets/khaotic-wordmark.png', 'dist/assets/khaotic-badge-logo.png']) accessSync(path);
execFileSync(process.execPath, ['scripts/check.mjs'], { stdio: 'inherit' });
const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
if (config.outputDirectory !== 'dist' || !config.rewrites.some((rule) => rule.source === '/api/:path*')) throw new Error('Vercel needs both static assets and the room API.');
console.log('Vercel build ready: static screens + stateless room API; no local database required.');
