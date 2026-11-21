import { GAMES, PUNISHMENT } from './fixtures.js';
import { createInitialState } from './state.js';
import { escapeHTML as e, icon } from './components.js';

export function emptyLiveDrafts(players) {
  return {
    fields: Object.fromEntries(GAMES.map((game) => [game.id, Object.fromEntries((game.writing.fields || []).map((field) => [field.key, game.id === 'most-likely-to' ? 'get arrested at a funeral' : '']))])),
    order: players.map((player) => player.id), ratings: Object.fromEntries(players.map((player) => [player.id, 50])),
  };
}

export function hydrateLiveDrafts(snapshot) {
  const local = emptyLiveDrafts(snapshot.players);
  for (const game of GAMES) {
    const draft = snapshot.ownDrafts[game.id];
    if (!draft) continue;
    local.fields[game.id] = { ...local.fields[game.id], ...draft.fields };
    if (draft.order) local.order = [...draft.order];
    if (draft.ratings) local.ratings = { ...draft.ratings };
  }
  local.fields[PUNISHMENT.id] = { punishment: snapshot.ownPunishment || '' };
  return local;
}

export function liveModel(snapshot, local, writingIndex, choice, remainingSeconds) {
  const phase = snapshot.stage === 'playing' ? 'playing' : 'writing';
  const id = snapshot.stage === 'punishment' ? PUNISHMENT.id : phase === 'writing' ? GAMES[writingIndex].id : snapshot.ballot.gameId;
  const game = structuredClone(id === PUNISHMENT.id ? PUNISHMENT : GAMES.find((entry) => entry.id === id));
  const state = createInitialState();
  state.phase = phase; state.gameId = id; state.players = snapshot.players.map((player) => ({ ...player, isSelf: player.id === snapshot.selfId }));
  state.fields = local.fields; state.order = local.order; state.ratings = local.ratings;
  state.meta.writing = { prompt: writingIndex + 1, totalPrompts: 10, remainingSeconds, totalSharedSeconds: 120 };
  if (id === PUNISHMENT.id) state.meta.writing = { prompt: 1, totalPrompts: 1, remainingSeconds: 0, totalSharedSeconds: 120 };
  state.meta.playing = { round: snapshot.ballot?.round || 1, totalRounds: 10, remainingSeconds };
  state.runningPhase = snapshot.deadline ? phase : null;
  const playerName = (playerId) => snapshot.players.find((player) => player.id === playerId)?.name || 'your friend';
  if (phase === 'writing') {
    for (const field of game.writing.fields || []) field.placeholder = field.value || field.placeholder;
    if (id === 'most-likely-to') game.writing.rule = 'Rank everyone for the same sentence. Get points for matching the group.';
    if (id === 'boast-and-roast') {
      const boast = playerName(snapshot.assignments.boastId); const roast = playerName(snapshot.assignments.roastId);
      game.writing.question = `Boast about ${boast}. Roast ${roast}.`;
      game.writing.fields[0].label = `Boast about ${boast}`; game.writing.fields[1].label = `Roast ${roast}`;
    }
  } else {
    const ballot = snapshot.ballot;
    game.playing.question = ballot.question; game.playing.options = ballot.options;
    state.selections[id] = ballot.yourVote || choice || null;
    if (id === 'confessions') { game.playing.type = 'choices'; game.playing.options = ballot.options.map((option, index) => ({ ...option, badge: String(index + 1) })); }
    if (id === 'most-likely-to') game.playing.results = ballot.results;
    if (id === 'group-or-dare') game.playing.note = `Anyone out and nobody does the group dare, but ${ballot.authorName} can still go solo for 3.`;
    if (id === 'boast-and-roast') {
      state.boastTab = ballot.tab;
      game.playing.options = ballot.tab === 'boasts' ? ballot.options : [];
      game.playing.roasts = ballot.tab === 'roasts' ? ballot.options : [];
    }
    if (id === 'on-a-scale-of-100') { game.playing.ratings = ballot.ratings; game.playing.note = 'The player’s own rating is not shown.'; }
  }
  return { state, game };
}

const brand = () => `<img class="wordmark session-wordmark" src="./assets/khaotic-wordmark.png" alt="KHAOTIC" width="2172" height="724">`;
const roomHeader = (snapshot) => `${brand()}<div class="session-meta"><span class="round-pill">Room ${snapshot.code}</span><span class="connection-label">Connected</span></div>`;

export function renderHome(mode = 'host', prefill = '') {
  return `<article class="khaotic-shell session-home"><div class="home-badge"><img src="./assets/khaotic-badge-logo.png" width="1254" height="1254" alt="KHAOTIC party games"></div><h1 class="session-heading">Good friends.<br>Bad decisions.</h1><p class="session-subtitle">Everyone brings their own phone.<br>Nobody leaves with their dignity.</p><div class="phase-switch home-mode" role="group" aria-label="Host or join"><button data-home-mode="host" aria-pressed="${mode === 'host'}" type="button">Host</button><button data-home-mode="join" aria-pressed="${mode === 'join'}" type="button">Player</button></div><form id="room-form" class="room-form"><label for="player-name">Your name</label><input id="player-name" name="name" type="text" maxlength="12" autocomplete="nickname" required placeholder="What do they call you?">${mode === 'join' ? `<label for="room-code">Room code</label><input id="room-code" name="code" class="code-input" type="text" maxlength="6" minlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" required value="${e(prefill)}" placeholder="ABC234">` : ''}<p id="live-message" class="live-message" role="alert"></p><button type="submit" class="primary-action">${mode === 'host' ? 'Host a game' : 'Join the party'}</button></form><a class="demo-link" href="?mode=preview">Try the screen demo</a><p class="home-note">3–8 players · one code · one shared game</p></article>`;
}

export function renderLobby(snapshot, origin) {
  const isHost = snapshot.hostId === snapshot.selfId;
  const self = snapshot.players.find((player) => player.id === snapshot.selfId);
  const allReady = snapshot.players.length >= 3 && snapshot.players.every((player) => player.ready);
  return `<article class="khaotic-shell session-lobby">${roomHeader(snapshot)}<div class="session-body"><p class="eyebrow">ASSEMBLE THE USUAL SUSPECTS</p><h1 class="session-heading">You’re in.<br>Bring the chaos.</h1><div class="room-code-block"><span>YOUR ROOM CODE</span><strong>${snapshot.code}</strong><button class="small-link" type="button" data-live-action="copy-code">Copy code</button></div><ul class="lobby-roster" aria-label="Players">${snapshot.players.map((player, index) => `<li><span class="lobby-avatar" aria-hidden="true">${index + 1}</span><strong>${e(player.name)}${player.id === snapshot.selfId ? ' <span>(you)</span>' : ''}</strong><span class="ready-label ${player.ready ? 'is-ready' : ''}">${player.id === snapshot.hostId ? 'HOST' : player.ready ? 'READY' : 'GETTING READY'}</span></li>`).join('')}</ul><p class="invite-note">${snapshot.network === 'online' ? 'Friends open this address, tap Player, and enter the code.' : 'Friends open this address on the same Wi-Fi, tap Player, and enter the code.'}</p><input class="invite-address" aria-label="Server address to share" readonly value="${e(origin)}">${origin.includes('localhost') || origin.includes('127.0.0.1') ? '<p class="local-address-note">For phones, use the network address printed when the server starts.</p>' : ''}</div><footer class="session-footer"><p id="live-message" class="live-message" role="alert"></p><button class="secondary-action" type="button" data-live-action="ready">${self.ready ? 'I’m not ready yet' : 'I’m ready'}</button>${isHost ? `<button class="primary-action" type="button" data-live-action="start" ${allReady ? '' : 'disabled'}>${allReady ? 'Let’s get Khaotic' : 'Waiting for ready players'}</button>` : '<p class="waiting-note">Your host starts when everyone is ready.</p>'}</footer></article>`;
}

export function renderFinished(snapshot) {
  const players = [...snapshot.players].sort((a, b) => b.score - a.score);
  return `<article class="khaotic-shell session-finished">${roomHeader(snapshot)}<div class="session-body"><p class="eyebrow">THE DAMAGE IS DONE</p><h1 class="session-heading">What a bunch<br>of legends.</h1><ol class="final-scores" aria-label="Shared scores">${players.map((player, index) => `<li><span>${index && player.score === players[index - 1].score ? '=' : index + 1}</span><strong>${e(player.name)}</strong><b>${player.score}</b></li>`).join('')}</ol><p class="session-subtitle">${snapshot.punishmentCount ? `${snapshot.punishmentCount} punishment${snapshot.punishmentCount === 1 ? '' : 's'} submitted. Your group decides what happens next.` : 'The points are in. The stories stay here.'}</p></div><footer class="session-footer"><p id="live-message" class="live-message" role="alert"></p>${snapshot.hostId === snapshot.selfId && !snapshot.punishmentCount ? '<button class="primary-action" data-live-action="punishment-start" type="button">Placement Punishment</button>' : ''}<button class="secondary-action" data-live-action="leave" type="button">Leave room</button></footer></article>`;
}

export function renderLivePanel(snapshot, connected = true) {
  if (!snapshot) return `<div class="panel-brand">${brand()}</div><div class="panel-intro"><p class="eyebrow">A PARTY IN EVERY POCKET</p><h2>One room.<br>Everyone’s phone.</h2><p>Host a game, share your code, and get the whole group in.</p></div><div class="session-how"><p><strong>01</strong> Open this game on each phone.</p><p><strong>02</strong> Choose Host or Player.</p><p><strong>03</strong> Join with your name + code.</p></div><div class="panel-bottom"><p>3–8 friends. Ten games.<br>Just enough time to overshare.</p><a href="?mode=preview">Browse all 21 screen designs</a></div>`;
  const host = snapshot.hostId === snapshot.selfId;
  const ballot = snapshot.ballot;
  const tally = ballot?.hostTally ? `<div class="host-tally"><h3>Vote results</h3>${ballot.reveal ? `<p class="tally-reveal">${e(ballot.reveal)}</p>` : ''}<ul>${ballot.hostTally.map((row) => `<li><span>${e(row.text)}${row.authorName ? `<small>by ${e(row.authorName)}</small>` : ''}</span><b>${row.votes}</b></li>`).join('')}</ul></div>` : '';
  return `<div class="panel-brand">${brand()}<button class="panel-close" data-live-action="close-panel" type="button" aria-label="Close room controls">${icon('cross')}</button></div><div class="panel-intro"><p class="eyebrow">ROOM ${snapshot.code}</p><h2>${host ? 'You’re the host.' : 'Let the chaos in.'}</h2><p class="connection-label">${connected ? 'Connected to your group' : 'Reconnecting… your place is saved'}</p></div><div class="live-panel-status"><strong>${snapshot.stage === 'writing' ? 'Writing together' : snapshot.stage === 'playing' ? GAMES.find((game) => game.id === ballot.gameId).name : snapshot.stage === 'punishment' ? 'Placement Punishment' : snapshot.stage === 'finished' ? 'Final scores' : 'Getting everyone in'}</strong><span>${snapshot.stage === 'writing' ? `${snapshot.writingDone.length}/${snapshot.players.length} players finished` : ballot ? `${ballot.voteCount}/${ballot.eligibleCount} votes locked` : `${snapshot.players.length}/8 players`}</span></div>${host && ['writing', 'playing'].includes(snapshot.stage) ? `<div class="host-controls"><h3>Host controls</h3><button class="secondary-action" type="button" data-live-action="clock">${snapshot.pausedMs === null ? 'Pause shared timer' : 'Resume shared timer'}</button><button class="secondary-action host-next" type="button" data-live-action="${snapshot.stage === 'writing' ? 'end-writing' : 'next'}">${snapshot.stage === 'writing' ? 'End writing & start play' : ballot.voteCount >= ballot.eligibleCount ? 'Next prompt' : 'Close vote & next'}</button><p>${snapshot.stage === 'writing' ? 'All ten prompts share this 2:00 clock.' : `Prompt ${snapshot.ballotNumber} of ${snapshot.ballotTotal}. Closing counts votes already received.`}</p></div>` : ''}${tally}${host && snapshot.stage !== 'lobby' ? `<div class="host-scores"><h3>Award points</h3><p>Use this for rules without a defined scoring formula, or to correct a score.</p>${snapshot.players.map((player) => `<div class="host-score-row"><span>${e(player.name)}</span><button type="button" data-score-player="${player.id}" data-delta="-1" aria-label="Subtract a point from ${e(player.name)}">−</button><b>${player.score}</b><button type="button" data-score-player="${player.id}" data-delta="1" aria-label="Add a point to ${e(player.name)}">+</button></div>`).join('')}</div>` : ''}<div class="panel-bottom"><button class="small-link" type="button" data-live-action="copy-code">Copy room code</button><button class="reset-preview" type="button" data-live-action="leave">Leave room</button></div>`;
}
