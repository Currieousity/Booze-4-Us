// Resumable GitHub device authorization for this repository only.
// Pending authorization and tokens stay in .data (0600), excluded from Git,
// source ZIPs, and Vercel uploads. Credentials are never printed.
import { readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stateFile = resolve(root, '.data/github-device-session.json');
// Public GitHub CLI OAuth application ID, verified in cli/cli's authflow/flow.go.
const clientId = '178c6fc778ccc68e1d6a';
const owner = 'Currieousity';
const repository = 'Khaotic-Drinking-Game';
const expectedRepositoryId = 1467049137;
const repositoryPath = `/repos/${owner}/${repository}`;

function load() { try { return JSON.parse(readFileSync(stateFile, 'utf8')); } catch { return null; } }
function save(state) {
  mkdirSync(dirname(stateFile), { recursive: true, mode: 0o700 });
  writeFileSync(stateFile, JSON.stringify(state), { mode: 0o600 }); chmodSync(stateFile, 0o600);
}
async function oauth(path, values) {
  const response = await fetch(`https://github.com${path}`, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(values), signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`GitHub authorization is unavailable (HTTP ${response.status}).`);
  return response.json();
}
async function api(token, path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com${path}`, { method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'Khaotic-deployment-setup', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`GitHub denied ${method} ${path} (HTTP ${response.status}).`);
  return response.json();
}
function prompt(state) { return { status: 'authorization_required', verificationUrl: state.verificationUri, userCode: state.userCode, expiresAt: new Date(state.expiresAt).toISOString() }; }
async function authorize(state) {
  if (!state) throw new Error('Start GitHub authorization first.');
  if (state.accessToken) return state;
  if (Date.now() >= state.expiresAt) throw new Error('The GitHub authorization expired. Start a new authorization.');
  if (state.nextPollAt && Date.now() < state.nextPollAt) { console.log(JSON.stringify(prompt(state))); return null; }
  const result = await oauth('/login/oauth/access_token', { client_id: clientId, device_code: state.deviceCode, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' });
  if (result.error) {
    if (['authorization_pending', 'slow_down'].includes(result.error)) {
      state.interval = result.error === 'slow_down' ? state.interval + 5 : state.interval;
      state.nextPollAt = Date.now() + state.interval * 1000; save(state);
      console.log(JSON.stringify(prompt(state))); return null;
    }
    throw new Error(`GitHub authorization failed: ${result.error}.`);
  }
  if (!result.access_token || !String(result.scope).split(/[ ,]+/).includes('repo')) throw new Error('GitHub repository access was not granted.');
  const user = await api(result.access_token, '/user');
  if (user.login.toLowerCase() !== owner.toLowerCase()) throw new Error(`Authorize the ${owner} account that owns this repository.`);
  state = { accessToken: result.access_token, login: user.login, authorizedAt: Date.now() }; save(state);
  return state;
}
async function checkedRepository(state) {
  const value = await api(state.accessToken, repositoryPath);
  if (value.id !== expectedRepositoryId || value.owner.login.toLowerCase() !== owner.toLowerCase()) throw new Error('Repository identity did not match the authorized target.');
  return value;
}

try {
  const action = process.argv[2] || 'status';
  let state = load();
  if (action === 'begin') {
    if (state?.accessToken) console.log(JSON.stringify({ status: 'authorized', login: state.login }));
    else {
      if (!state || Date.now() >= state.expiresAt) {
        const result = await oauth('/login/device/code', { client_id: clientId, scope: 'repo' });
        if (!result.device_code || !result.user_code || !result.verification_uri) throw new Error('GitHub did not return a device authorization.');
        state = { deviceCode: result.device_code, userCode: result.user_code, verificationUri: result.verification_uri, expiresAt: Date.now() + result.expires_in * 1000, interval: result.interval || 5 }; save(state);
      }
      console.log(JSON.stringify(prompt(state)));
    }
  } else if (['complete', 'make-private', 'push'].includes(action)) {
    state = await authorize(state);
    if (state) {
      if (action === 'complete') console.log(JSON.stringify({ status: 'authorized', login: state.login }));
      else {
        let target = await checkedRepository(state);
        if (action === 'make-private') {
          if (!target.private) target = await api(state.accessToken, repositoryPath, 'PATCH', { private: true });
          if (!target.private) throw new Error('GitHub did not make the repository private.');
          console.log(JSON.stringify({ status: 'private', repository: target.full_name, url: target.html_url }));
        } else {
          if (!target.private) throw new Error('Source upload requires the repository to be private.');
          const expectedRemote = `https://github.com/${owner}/${repository}.git`;
          const actualRemote = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' });
          if (actualRemote.status !== 0 || actualRemote.stdout.trim() !== expectedRemote) throw new Error('The Git remote does not match the private repository.');
          const environment = { ...process.env, GH_TOKEN: state.accessToken }; delete environment.GITHUB_TOKEN;
          const result = spawnSync('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', '-u', 'origin', 'main'], { cwd: root, env: environment, encoding: 'utf8' });
          const output = `${result.stdout || ''}${result.stderr || ''}`.split(state.accessToken).join('[redacted]');
          process.stdout.write(output);
          if (result.status !== 0) process.exitCode = 1;
          else console.log(JSON.stringify({ status: 'pushed', repository: target.full_name, private: true }));
        }
      }
    }
  } else {
    console.log(JSON.stringify(state?.accessToken ? { status: 'authorized', login: state.login } : state ? prompt(state) : { status: 'not_started' }));
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
