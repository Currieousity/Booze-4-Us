import { GAMES } from './fixtures.js';
import { formatTime } from './state.js';
import { renderGame } from './components.js';
import { hydrateLiveDrafts, liveModel, renderHome, renderLobby, renderFinished, renderLivePanel } from './live-views.js';

const SESSION_KEY = 'khaotic-room-session-v1';
export async function bootMultiplayer() {
  const screen = document.querySelector('#game-screen');
  const panel = document.querySelector('#preview-panel');
  const toggle = document.querySelector('#preview-toggle');
  const stage = document.querySelector('.preview-stage');
  const announcement = document.querySelector('#announcement');
  document.body.classList.add('multiplayer-app');
  toggle.setAttribute('aria-label', 'Open room and host controls');
  panel.setAttribute('aria-label', 'Room and host controls');
  let snapshot = null; let session = null; let local = null;
  let writingIndex = 0; let choice = null; let renderKey = ''; let clockOffset = 0;
  let homeMode = new URLSearchParams(location.search).has('room') ? 'join' : 'host';
  let connected = false; let busy = false; let controller = null; let saveTimer = null;
  let saveChain = Promise.resolve(); let lastStreamEvent = Date.now(); let destroyed = false;

  function message(text = '') {
    const element = document.querySelector('#live-message');
    if (element) element.textContent = text;
    announcement.textContent = text;
  }
  function remember() { try { if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); else sessionStorage.removeItem(SESSION_KEY); } catch { /* Connection still works without storage; keep this tab open. */ } }
  async function request(path, data, authenticated = false) {
    const response = await fetch(path, { method: data ? 'POST' : 'GET', headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(authenticated ? { Authorization: `Bearer ${session.token}` } : {}) }, body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(12_000), cache: 'no-store' });
    let result;
    try { result = await response.json(); } catch { throw new Error('Start the multiplayer server to host or join. You can still open the screen demo.'); }
    if (!response.ok) { const error = new Error(result.error || 'The request could not be completed.'); error.status = response.status; throw error; }
    return result;
  }
  function remaining() {
    if (!snapshot) return 0;
    if (snapshot.pausedMs !== null) return Math.ceil(snapshot.pausedMs / 1000);
    return snapshot.deadline ? Math.max(0, Math.ceil((snapshot.deadline - (Date.now() - clockOffset)) / 1000)) : 0;
  }
  function panelOpen(open) {
    panel.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open));
    stage.inert = open && matchMedia('(max-width:759px)').matches;
    if (stage.inert) { panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.querySelector('.panel-close')?.focus(); }
    else { panel.removeAttribute('role'); panel.removeAttribute('aria-modal'); }
  }
  function renderSidebar() {
    const focus = document.activeElement;
    const focusAction = focus?.dataset.liveAction;
    const scorePlayer = focus?.dataset.scorePlayer; const delta = focus?.dataset.delta;
    panel.innerHTML = renderLivePanel(snapshot, connected);
    for (const label of screen.querySelectorAll('.connection-label')) label.textContent = connected ? 'Connected' : 'Reconnecting…';
    if (focusAction) panel.querySelector(`[data-live-action="${focusAction}"]`)?.focus({ preventScroll: true });
    if (scorePlayer) panel.querySelector(`[data-score-player="${scorePlayer}"][data-delta="${delta}"]`)?.focus({ preventScroll: true });
  }
  function decorateGame() {
    const shell = screen.querySelector('.khaotic-shell'); shell.classList.add('is-live');
    const footer = screen.querySelector('.game-footer');
    const status = document.createElement('p'); status.className = 'live-round-status'; status.id = 'live-round-status'; footer.prepend(status);
    const error = document.createElement('p'); error.id = 'live-message'; error.className = 'live-message'; error.setAttribute('role', 'alert'); footer.prepend(error);
    const scoreStrip = screen.querySelector('.score-strip');
    if (scoreStrip) { scoreStrip.classList.add('live-score-strip'); scoreStrip.style.setProperty('--score-columns', Math.min(4, snapshot.players.length)); }
    if (snapshot.stage === 'writing' && GAMES[writingIndex].id === 'most-likely-to') { const common = screen.querySelector('[data-field="completion"]'); if (common) common.readOnly = true; }
    if (snapshot.stage === 'playing' && snapshot.ballot.gameId === 'boast-and-roast') for (const tab of screen.querySelectorAll('[data-tab]')) tab.disabled = true;
    if (snapshot.stage === 'punishment') screen.querySelector('.timer-pill').hidden = true;
    updateGameStatus();
  }
  function updateGameStatus() {
    if (!snapshot) return;
    const clock = screen.querySelector('#clock-value'); if (clock) clock.textContent = formatTime(remaining());
    const primary = screen.querySelector('[data-action="advance"]');
    const status = screen.querySelector('#live-round-status');
    if (!primary || !status) return;
    let locked = busy;
    if (snapshot.stage === 'writing') {
      const done = snapshot.writingDone.includes(snapshot.selfId);
      locked ||= done;
      status.textContent = done ? `You’re done. ${snapshot.writingDone.length}/${snapshot.players.length} players finished.` : `Prompt ${writingIndex + 1} of 10 · one shared 2:00 timer`;
      primary.querySelector('span').textContent = done ? 'Waiting for friends…' : 'Done';
      for (const input of screen.querySelectorAll('.game-controls input,.game-controls textarea,.game-controls button')) input.disabled = done || busy;
    } else if (snapshot.stage === 'playing') {
      const ballot = snapshot.ballot;
      const closed = ballot.closed || (snapshot.pausedMs === null && remaining() === 0);
      locked ||= !ballot.canVote || ballot.yourVote !== null || closed || (ballot.kind !== 'comparison' && !choice);
      status.textContent = !ballot.canVote ? 'Your submission. Your friends are voting.' : `${ballot.voteCount}/${ballot.eligibleCount} locked in${closed ? ' · time’s up' : ''}`;
      if (ballot.yourVote !== null) primary.querySelector('span').textContent = 'Locked in';
      else if (!ballot.canVote || closed) primary.querySelector('span').textContent = 'Waiting for host…';
      for (const input of screen.querySelectorAll('[name="game-choice"]')) input.disabled = !ballot.canVote || ballot.yourVote !== null || closed || busy;
    } else if (snapshot.stage === 'punishment') {
      locked ||= Boolean(snapshot.ownPunishment);
      status.textContent = snapshot.ownPunishment ? 'Punishment saved. Waiting for your friends.' : 'Outside the 10 games · no shared timer';
      if (snapshot.ownPunishment) primary.querySelector('span').textContent = 'Waiting for friends…';
      for (const input of screen.querySelectorAll('textarea')) input.disabled = locked;
    }
    primary.disabled = locked;
  }
  function draw({ focusTitle = false } = {}) {
    renderSidebar();
    if (!snapshot) { screen.innerHTML = renderHome(homeMode, new URLSearchParams(location.search).get('room') || ''); document.title = 'KHAOTIC · Play together'; toggle.hidden = true; return; }
    toggle.hidden = false;
    document.title = `KHAOTIC · Room ${snapshot.code}`;
    if (snapshot.stage === 'lobby') screen.innerHTML = renderLobby(snapshot, location.origin);
    else if (snapshot.stage === 'finished') screen.innerHTML = renderFinished(snapshot);
    else {
      const model = liveModel(snapshot, local, writingIndex, choice, remaining());
      screen.innerHTML = renderGame(model.state, model.game); decorateGame();
    }
    screen.querySelector('.session-heading')?.setAttribute('tabindex', '-1');
    if (focusTitle) screen.querySelector('#game-title,.session-heading')?.focus({ preventScroll: true });
  }
  function accept(next) {
    if (snapshot && next.code === snapshot.code && next.revision < snapshot.revision) return;
    const key = `${next.code}:${next.stage}:${next.ballot?.id || ''}`;
    const changed = key !== renderKey;
    const changedRevision = !snapshot || next.revision !== snapshot.revision;
    if (!local || snapshot?.code !== next.code || (snapshot?.stage === 'lobby' && next.stage !== 'lobby')) local = hydrateLiveDrafts(next);
    if (changed) choice = next.ballot?.yourVote || null;
    snapshot = next; clockOffset = Date.now() - next.serverNow; renderKey = key;
    if (changed || (changedRevision && ['lobby', 'finished'].includes(snapshot.stage))) draw({ focusTitle: changed });
    else {
      renderSidebar(); updateGameStatus();
      const values = screen.querySelectorAll('.player-score strong');
      values.forEach((element, index) => { if (snapshot.players[index]) element.textContent = snapshot.players[index].score; });
    }
  }
  async function act(action) {
    const currentSession = session;
    const result = await request(`/api/rooms/${currentSession.code}/actions`, action, true);
    if (session === currentSession) accept(result);
    return result;
  }
  async function perform(task) {
    if (busy) return;
    busy = true; updateGameStatus();
    try { message(); await task(); }
    catch (error) { message(error.message); }
    finally { busy = false; updateGameStatus(); }
  }
  function draftData() {
    const game = GAMES[writingIndex];
    return { type: 'draft', gameId: game.id, data: { fields: { ...local.fields[game.id] }, ...(game.writing.type === 'ranking' ? { order: [...local.order] } : {}), ...(game.writing.type === 'ratings' ? { ratings: { ...local.ratings } } : {}) } };
  }
  function saveDraft() {
    if (snapshot?.stage !== 'writing' || snapshot.writingDone.includes(snapshot.selfId)) return Promise.resolve();
    const action = draftData();
    saveChain = saveChain.catch(() => {}).then(() => act(action));
    return saveChain;
  }
  function queueSave() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveDraft().catch((error) => message(error.message)); }, 650); }
  async function streaming(currentSession) {
    if (snapshot?.transport === 'polling') return polling(currentSession);
    let attempts = 0;
    while (!destroyed && session === currentSession) {
      controller = new AbortController();
      try {
        const response = await fetch(`/api/rooms/${currentSession.code}/events`, { headers: { Authorization: `Bearer ${currentSession.token}` }, signal: controller.signal, cache: 'no-store' });
        if (!response.ok || !response.body) { const error = new Error('Connection interrupted.'); error.status = response.status; throw error; }
        connected = true; attempts = 0; lastStreamEvent = Date.now(); renderSidebar();
        const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          buffer += decoder.decode(value, { stream: true });
          if (buffer.length > 1_000_000) throw new Error('Connection message was too large.');
          let end;
          while ((end = buffer.indexOf('\n\n')) >= 0) {
            const event = buffer.slice(0, end); buffer = buffer.slice(end + 2);
            const data = event.split('\n').find((line) => line.startsWith('data: '));
            if (data) { lastStreamEvent = Date.now(); accept(JSON.parse(data.slice(6))); }
          }
        }
      } catch (error) {
        if (error.status === 401 || error.status === 404) { connected = false; renderSidebar(); message('Your room is no longer available. Leave and join a new room.'); break; }
      }
      if (session !== currentSession || destroyed) break;
      connected = false; renderSidebar();
      await new Promise((resolve) => setTimeout(resolve, Math.min(5000, 500 * 2 ** attempts++)));
    }
  }
  async function polling(currentSession) {
    let attempts = 0;
    while (!destroyed && session === currentSession) {
      try {
        const next = await request(`/api/rooms/${currentSession.code}`, null, true);
        if (destroyed || session !== currentSession) break;
        connected = true; attempts = 0; lastStreamEvent = Date.now(); accept(next);
      } catch (error) {
        if (session !== currentSession || destroyed) break;
        connected = false; renderSidebar();
        if (error.status === 401 || error.status === 404) { message('Your room is no longer available. Leave and join a new room.'); break; }
        attempts++;
      }
      await new Promise((resolve) => setTimeout(resolve, attempts ? Math.min(5000, 500 * 2 ** attempts) : 1500));
    }
  }
  function connect(result) {
    controller?.abort(); session = { code: result.code, token: result.token, playerId: result.playerId }; remember();
    writingIndex = 0; local = null; snapshot = null; renderKey = ''; connected = true;
    const url = new URL(location.href); url.search = ''; url.searchParams.set('room', session.code); history.replaceState(null, '', url);
    accept(result.snapshot); streaming(session);
  }
  async function leave() {
    try { await request(`/api/rooms/${session.code}/actions`, { type: 'leave' }, true); } catch { /* Leaving also works after a server disconnect or expired room. */ }
    session = null; remember(); controller?.abort(); snapshot = null; local = null; renderKey = ''; panelOpen(false);
    history.replaceState(null, '', location.pathname); draw();
  }

  screen.addEventListener('submit', (event) => {
    if (event.target.id !== 'room-form') return;
    event.preventDefault();
    const form = new FormData(event.target); const button = event.target.querySelector('[type=submit]');
    perform(async () => {
      button.disabled = true;
      try { const name = String(form.get('name') || '').trim(); const code = String(form.get('code') || '').trim().toUpperCase(); connect(await request(homeMode === 'host' ? '/api/rooms' : `/api/rooms/${encodeURIComponent(code)}/join`, { name })); }
      finally { button.disabled = false; }
    });
  });
  screen.addEventListener('input', (event) => {
    const input = event.target;
    if (input.id === 'room-code') { input.value = input.value.toUpperCase().replace(/[^A-Z2-9]/g, ''); return; }
    if (!local || !['writing', 'punishment'].includes(snapshot?.stage)) return;
    const gameId = snapshot.stage === 'punishment' ? 'placement-punishment' : GAMES[writingIndex].id;
    if (input.dataset.field) local.fields[gameId][input.dataset.field] = input.value;
    else if (input.dataset.rating) { local.ratings[input.dataset.rating] = Number(input.value); screen.querySelector(`#value-${input.dataset.rating}`).value = input.value; input.style.setProperty('--value', `${(Number(input.value) - 1) / 99 * 100}%`); }
    else return;
    if (snapshot.stage === 'writing') queueSave();
  });
  screen.addEventListener('change', (event) => {
    if (event.target.name !== 'game-choice' || snapshot?.stage !== 'playing') return;
    choice = event.target.value;
    const focusId = event.target.id; draw(); document.getElementById(focusId)?.focus({ preventScroll: true });
  });
  screen.addEventListener('click', (event) => {
    const button = event.target.closest('button'); if (!button || button.disabled) return;
    if (button.dataset.homeMode) { const name = screen.querySelector('#player-name')?.value; homeMode = button.dataset.homeMode; draw(); screen.querySelector('#player-name').value = name || ''; return; }
    if (button.dataset.rank && snapshot.stage === 'writing') {
      const index = local.order.indexOf(button.dataset.rank); const next = index + Number(button.dataset.direction);
      if (index >= 0 && next >= 0 && next < local.order.length) [local.order[index], local.order[next]] = [local.order[next], local.order[index]];
      draw(); screen.querySelector(`[data-rank="${button.dataset.rank}"]:not(:disabled)`)?.focus(); queueSave();
    }
    if (button.dataset.action === 'advance') perform(async () => {
      if (snapshot.stage === 'writing') {
        clearTimeout(saveTimer); await saveDraft();
        if (snapshot.stage !== 'writing') return;
        if (writingIndex === GAMES.length - 1) await act({ type: 'writing-done' });
        else { writingIndex++; session.writingIndex = writingIndex; remember(); draw({ focusTitle: true }); }
      } else if (snapshot.stage === 'playing') await act({ type: 'vote', ballotId: snapshot.ballot.id, choice });
      else if (snapshot.stage === 'punishment') await act({ type: 'punishment', value: local.fields['placement-punishment'].punishment });
    });
    if (button.dataset.liveAction) handleControl(button.dataset.liveAction);
  });
  function handleControl(action) {
    if (action === 'close-panel') { panelOpen(false); toggle.focus(); return; }
    if (action === 'copy-code') { if (navigator.clipboard) navigator.clipboard.writeText(snapshot.code).then(() => message('Room code copied.')).catch(() => message(`Room code: ${snapshot.code}`)); else message(`Room code: ${snapshot.code}`); return; }
    perform(async () => {
      if (action === 'ready') await act({ type: 'ready', ready: !snapshot.players.find((player) => player.id === snapshot.selfId).ready });
      else if (action === 'next') await act({ type: 'next', ballotId: snapshot.ballot.id });
      else if (action === 'leave') await leave();
      else await act({ type: action });
    });
  }
  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button'); if (!button || button.disabled) return;
    if (button.dataset.liveAction) handleControl(button.dataset.liveAction);
    if (button.dataset.scorePlayer) perform(() => {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
      const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      const actionId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      return act({ type: 'score', playerId: button.dataset.scorePlayer, delta: Number(button.dataset.delta), actionId });
    });
  });
  toggle.addEventListener('click', () => panelOpen(!panel.classList.contains('is-open')));
  document.addEventListener('keydown', (event) => {
    if (!panel.classList.contains('is-open')) return;
    if (event.key === 'Escape') { panelOpen(false); toggle.focus(); }
    if (event.key === 'Tab') {
      const elements = [...panel.querySelectorAll('button:not(:disabled),a[href]')];
      if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === elements.at(-1)) { event.preventDefault(); elements[0]?.focus(); }
    }
  });
  matchMedia('(max-width:759px)').addEventListener('change', () => panelOpen(false));
  const interval = setInterval(() => {
    updateGameStatus();
    if (session && connected && Date.now() - lastStreamEvent > 35_000) controller?.abort();
  }, 250);
  window.addEventListener('pagehide', () => { destroyed = true; controller?.abort(); clearInterval(interval); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
  draw();
  try {
    const saved = sessionStorage.getItem(SESSION_KEY); const parsed = saved && JSON.parse(saved);
    if (parsed && /^[A-Z2-9]{6}$/.test(parsed.code) && /^[a-f0-9]{64}$/.test(parsed.token)) {
      session = parsed;
      writingIndex = Number.isInteger(parsed.writingIndex) && parsed.writingIndex >= 0 && parsed.writingIndex < 10 ? parsed.writingIndex : 0;
      const restored = await request(`/api/rooms/${session.code}`, null, true);
      connected = true; accept(restored); streaming(session);
    }
  } catch (error) {
    session = null; remember();
    if (error.status !== 401 && error.status !== 404) message(error.message);
  }
}
