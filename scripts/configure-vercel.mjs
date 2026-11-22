// Accept the backend configuration on hidden stdin; pipe values to the official
// Vercel CLI, never through shell arguments, output, source, or a temporary file.
import { createInterface } from 'node:readline';
import { spawnSync } from 'node:child_process';
const input = createInterface({ input: process.stdin, terminal: false });
console.log('Ready for backend configuration on hidden stdin.');
for await (const line of input) {
  input.close();
  const config = JSON.parse(line);
  const variables = { SUPABASE_URL: config.url, SUPABASE_PUBLISHABLE_KEY: config.publishableKey, KHAOTIC_STORE_KEY: config.storeKey };
  if (Object.values(variables).some((value) => typeof value !== 'string' || !value)) throw new Error('Backend configuration is incomplete.');
  for (const [name, value] of Object.entries(variables)) {
    const result = spawnSync('npx', ['--yes', 'vercel@66.6.0', '--global-config', '.data/vercel-cli', 'env', 'add', name, '--environment', 'production', '--environment', 'preview', '--sensitive', '--yes', '--force'], { input: value, encoding: 'utf8', env: { ...process.env, NODE_USE_ENV_PROXY: '1', VERCEL_TELEMETRY_DISABLED: '1', npm_config_cache: '/tmp/khaotic-npm-cache' } });
    if (result.status !== 0) { console.error(`Could not configure ${name}. Check the linked Vercel project and account permissions.`); process.exitCode = 1; break; }
    console.log(`Configured ${name} as a server-only Vercel secret.`);
  }
  break;
}
