import { GAMES } from './fixtures.js';
import { createInitialState, restoreState, reduce, currentGame, formatTime, screensFor, STORAGE_KEY } from './state.js';
import { renderGame, renderPanel } from './components.js';
import { bootMultiplayer } from './multiplayer.js';

function bootPreview() {
const screen = document.querySelector('#game-screen');
const panel = document.querySelector('#preview-panel');
const toggle = document.querySelector('#preview-toggle');
const announcement = document.querySelector('#announcement');
const stage = document.querySelector('.preview-stage');
let storageAvailable = true;
let state;
try { state = restoreState(JSON.parse(localStorage.getItem(STORAGE_KEY))); }
catch { state = createInitialState(); storageAvailable = false; }

const params = new URLSearchParams(location.search);
if (params.has('phase') || params.has('game')) state = reduce(state, { type: 'navigate', phase: params.get('phase') || state.phase, gameId: params.get('game') || state.gameId });
let lastTick = performance.now();

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, runningPhase: null })); }
  catch { storageAvailable = false; }
}

function announce(text) {
  announcement.textContent = '';
  requestAnimationFrame(() => { announcement.textContent = text; });
}

function syncURL() {
  const url = new URL(location.href);
  url.searchParams.set('phase', state.phase);
  url.searchParams.set('game', state.gameId);
  // A downloaded standalone file may have a restricted file:// history API.
  try { history.replaceState(null, '', url); } catch { /* URL state is optional. */ }
}

function setSaveStatus(text) {
  const status = document.querySelector('#save-status');
  if (status) status.textContent = storageAvailable ? text : 'Session only';
}

function render({ focusTitle = false, focusId = null, panelFocus = null } = {}) {
  screen.innerHTML = renderGame(state);
  panel.innerHTML = renderPanel(state);
  document.title = `KHAOTIC · ${currentGame(state).name} · ${state.phase === 'writing' ? 'Writing' : 'Playing'}`;
  document.querySelector('meta[name="theme-color"]').content = state.gameId === 'placement-punishment' ? '#210b38' : state.phase === 'writing' ? '#f5e7d4' : '#fcebda';
  if (!storageAvailable) setSaveStatus('Session only');
  if (focusTitle) document.querySelector('#game-title').focus({ preventScroll: true });
  else if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  else if (panelFocus) panel.querySelector(panelFocus)?.focus({ preventScroll: true });
}

function dispatch(action, renderOptions = {}) {
  state = reduce(state, action);
  persist();
  render(renderOptions);
}

function setPanelOpen(open) {
  panel.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  const mobile = matchMedia('(max-width: 759px)').matches;
  stage.inert = open && mobile;
  if (open && mobile) {
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.querySelector('.panel-close').focus();
  } else {
    panel.removeAttribute('role');
    panel.removeAttribute('aria-modal');
    if (mobile) toggle.focus({ preventScroll: true });
  }
}

toggle.addEventListener('click', () => setPanelOpen(!panel.classList.contains('is-open')));

panel.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.phase) {
    dispatch({ type: 'navigate', phase: button.dataset.phase }, { panelFocus: `[data-phase="${button.dataset.phase}"]` });
    syncURL();
  } else if (button.dataset.game) {
    dispatch({ type: 'navigate', gameId: button.dataset.game }, { panelFocus: `[data-game="${button.dataset.game}"]` });
    syncURL();
    if (matchMedia('(max-width:759px)').matches) { setPanelOpen(false); document.querySelector('#game-title').focus({ preventScroll: true }); }
  } else if (button.dataset.action === 'close-panel') setPanelOpen(false);
  else if (button.dataset.action === 'toggle-clock') {
    lastTick = performance.now();
    dispatch({ type: 'toggle-clock' }, { panelFocus: '[data-action="toggle-clock"]' });
  } else if (button.dataset.action === 'reset-clock') dispatch({ type: 'reset-clock' }, { panelFocus: '[data-action="reset-clock"]' });
  else if (button.dataset.action === 'reset') {
    dispatch({ type: 'reset' }, { panelFocus: '[data-action="reset"]' });
    syncURL();
    announce('Preview reset to the supplied examples.');
  }
});

screen.addEventListener('change', (event) => {
  if (event.target.name !== 'game-choice') return;
  dispatch({ type: 'select', id: event.target.value }, { focusId: event.target.id });
  setSaveStatus('Choice saved');
});

screen.addEventListener('input', (event) => {
  const target = event.target;
  if (target.dataset.field) state = reduce(state, { type: 'field', key: target.dataset.field, value: target.value });
  else if (target.dataset.rating) {
    state = reduce(state, { type: 'rate', id: target.dataset.rating, value: target.value });
    document.getElementById(`value-${target.dataset.rating}`).value = state.ratings[target.dataset.rating];
    target.style.setProperty('--value', `${(Number(target.value) - 1) / 99 * 100}%`);
  } else return;
  persist();
  setSaveStatus('Draft saved');
});

screen.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.dataset.rank) {
    dispatch({ type: 'rank', id: button.dataset.rank, direction: Number(button.dataset.direction) });
    const original = screen.querySelector(`[data-rank="${button.dataset.rank}"][data-direction="${button.dataset.direction}"]`);
    const fallback = screen.querySelector(`[data-rank="${button.dataset.rank}"]:not(:disabled)`);
    (original?.disabled ? fallback : original)?.focus();
    announce(`Ranking updated. ${state.order.map((id) => state.players.find((player) => player.id === id)?.name).join(', ')}.`);
    setSaveStatus('Order saved');
  } else if (button.dataset.tab) dispatch({ type: 'tab', tab: button.dataset.tab }, { focusId: `tab-${button.dataset.tab}` });
  else if (button.dataset.action === 'advance') {
    const previousPhase = state.phase;
    const previousGame = currentGame(state).name;
    dispatch({ type: 'advance' }, { focusTitle: true });
    syncURL();
    announce(`${previousPhase === 'writing' ? 'Response' : 'Choice'} saved locally for ${previousGame}. Showing ${currentGame(state).name}, ${state.phase} preview.`);
  }
});

screen.addEventListener('keydown', (event) => {
  if (!event.target.matches('[role=tab]')) return;
  if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    const tab = event.key === 'Home' ? 'boasts' : event.key === 'End' ? 'roasts' : state.boastTab === 'boasts' ? 'roasts' : 'boasts';
    dispatch({ type: 'tab', tab }, { focusId: `tab-${tab}` });
  }
});

document.addEventListener('keydown', (event) => {
  if (!panel.classList.contains('is-open')) return;
  if (event.key === 'Escape') { event.preventDefault(); setPanelOpen(false); }
  if (event.key === 'Tab' && matchMedia('(max-width:759px)').matches) {
    const focusable = [...panel.querySelectorAll('button:not(:disabled)')];
    const first = focusable[0]; const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});

matchMedia('(max-width:759px)').addEventListener('change', () => setPanelOpen(false));
setInterval(() => {
  const now = performance.now();
  if (!state.runningPhase) { lastTick = now; return; }
  const elapsed = Math.floor((now - lastTick) / 1000);
  if (elapsed < 1) return;
  lastTick += elapsed * 1000;
  state = reduce(state, { type: 'tick', seconds: elapsed });
  persist();
  document.querySelector('#clock-value').textContent = formatTime(state.meta[state.phase].remainingSeconds);
  if (!state.runningPhase) {
    document.querySelector('.timer-pill').classList.remove('is-running');
    const clockButton = panel.querySelector('[data-action="toggle-clock"]');
    clockButton.innerHTML = '<svg class="icon" aria-hidden="true"><use href="./assets/art.svg#play"></use></svg><span id="clock-control-label">Run clock</span>';
    announce('Preview clock reached zero. The screen stays open.');
  }
}, 250);

window.addEventListener('popstate', () => {
  const search = new URLSearchParams(location.search);
  dispatch({ type: 'navigate', phase: search.get('phase') || 'playing', gameId: search.get('game') || GAMES[0].id });
});

render();
syncURL();
}

const standalonePreview = false;
if (standalonePreview || location.protocol === 'file:' || new URLSearchParams(location.search).get('mode') === 'preview') bootPreview();
else bootMultiplayer();
