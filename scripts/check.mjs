import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
for (const directory of ['dist', 'server', 'api', 'scripts', 'tests']) for (const name of readdirSync(directory)) if (/\.(mjs|js)$/.test(name)) execFileSync(process.execPath, ['--check', join(directory, name)], { stdio: 'inherit' });
console.log('All JavaScript syntax checks passed.');
