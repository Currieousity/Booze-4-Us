import { GAMES, WRITING_SCREENS } from './fixtures.js';
import { currentGame, formatTime, playerLabel, optionsFor } from './state.js';

export const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const e = escapeHTML;
export const icon = (name, className = '') => `<svg class="icon ${className}" aria-hidden="true"><use href="./assets/art.svg#${e(name)}"></use></svg>`;
const pointsText = (text) => e(text).replace(/\bpoints\b/gi, '<span class="points-chip">$&</span>');

function gameHeading(game, phase) {
  return `<div class="game-heading color-${game.color} ${game.title.length > 1 ? 'two-lines' : ''}">
    <div class="title-ribbon"><h1 id="game-title" tabindex="-1">${game.title.map((line) => `<span>${e(line)}</span>`).join('')}</h1></div>
    ${phase === 'writing' ? `<span class="game-stamp">${e(game.stamp)}</span>` : icon(game.icon, 'heading-art')}
  </div>`;
}

function phaseMeta(state) {
  const meta = state.meta[state.phase];
  const label = state.phase === 'writing' ? `Prompt ${meta.prompt} of ${meta.totalPrompts}` : `Round ${meta.round}/${meta.totalRounds}`;
  return `<div class="phase-meta"><span class="round-pill">${label}</span><span class="timer-pill ${state.runningPhase ? 'is-running' : ''}" aria-label="${state.phase === 'writing' ? 'Shared writing' : 'Playing'} time remaining"><span class="timer-dot" aria-hidden="true"></span><span id="clock-value">${formatTime(meta.remainingSeconds)}</span></span></div>`;
}

function choiceBadge(badge) {
  return badge === 'check' || badge === 'cross' ? icon(badge) : e(badge);
}

function choiceGroup(state, game, options, className = '') {
  return `<fieldset class="choices ${className}"><legend class="sr-only">${e(game.playing.question)}</legend>
    ${options.map((option, index) => `${index && game.playing.separator ? `<div class="choice-separator" aria-hidden="true"><span>${e(game.playing.separator)}</span></div>` : ''}
      <label class="choice ${state.selections[game.id] === option.id ? 'is-selected' : ''}" for="choice-${e(option.id)}">
        <input type="radio" name="game-choice" id="choice-${e(option.id)}" value="${e(option.id)}" ${state.selections[game.id] === option.id ? 'checked' : ''}>
        ${option.badge || game.playing.type === 'players' ? `<span class="choice-badge" aria-hidden="true">${choiceBadge(option.badge || index + 1)}</span>` : ''}
        <span class="choice-text">${e(option.text)}</span>
        <span class="selected-spark" aria-hidden="true">${icon('spark')}</span>
      </label>`).join('')}
    </fieldset>`;
}

function comparison(state, game) {
  return `<ol class="result-ranking" aria-label="Group’s order compared with yours">${game.playing.results.map((row, index) => `<li class="result-row ${row.highlighted ? 'is-highlighted' : ''}">
    <span class="result-number">${index + 1}</span><div class="result-player"><strong>${e(playerLabel(state.players, row.playerId))}</strong><span>group avg ${row.average} · you ranked ${row.yourRank == null ? '—' : `#${row.yourRank}`}</span></div><strong class="result-points">${row.points == null ? '—' : `+${row.points}`}</strong>
  </li>`).join('')}</ol>`;
}

function ratingResults(state, game) {
  return `<div class="rating-results" aria-label="Submitted ratings">${game.playing.ratings.map((rating) => `<div class="rating-result color-${rating.color}">
    <div class="rating-label"><span>${e(playerLabel(state.players, rating.playerId))}</span><strong>${rating.value}</strong></div>
    <div class="rating-track" role="meter" aria-label="${e(playerLabel(state.players, rating.playerId))}’s submitted rating" aria-valuemin="1" aria-valuemax="100" aria-valuenow="${rating.value}" style="--value:${(rating.value - 1) / 99 * 100}%"><span></span></div>
  </div>`).join('')}</div><p class="rating-note">${e(game.playing.note)}</p>${choiceGroup(state, game, game.playing.options, 'ballot-choices')}`;
}

function voteTabs(state, game) {
  return `<div class="vote-tabs" role="tablist" aria-label="Boasts and roasts"><button id="tab-boasts" type="button" role="tab" data-tab="boasts" aria-selected="${state.boastTab === 'boasts'}" aria-controls="vote-panel" tabindex="${state.boastTab === 'boasts' ? '0' : '-1'}">Boasts</button><button id="tab-roasts" type="button" role="tab" data-tab="roasts" aria-selected="${state.boastTab === 'roasts'}" aria-controls="vote-panel" tabindex="${state.boastTab === 'roasts' ? '0' : '-1'}">Roasts</button></div>
    <div id="vote-panel" role="tabpanel" aria-labelledby="tab-${state.boastTab}">${state.boastTab === 'boasts' ? choiceGroup(state, game, game.playing.options) : game.playing.roasts.length ? choiceGroup(state, game, game.playing.roasts) : '<div class="empty-ballot"><span class="empty-ballot-mark" aria-hidden="true">…</span><p>No roasts to vote on yet.</p></div>'}</div>`;
}

function playingControls(state, game) {
  if (game.playing.type === 'comparison') return comparison(state, game);
  if (game.playing.type === 'ratings') return ratingResults(state, game);
  if (game.playing.type === 'tabs') return voteTabs(state, game);
  return `${choiceGroup(state, game, optionsFor(game, state.players))}${game.playing.note ? `<p class="play-note">${e(game.playing.note)}</p>` : ''}`;
}

function writingFields(state, game) {
  return `<div class="writing-fields fields-${(game.writing.fields || []).length}">${(game.writing.fields || []).map((field) => {
    const id = `field-${field.key}`;
    return `<div class="writing-field ${field.badge ? 'has-badge' : ''}">${field.badge ? `<span class="field-badge" aria-hidden="true">${e(field.badge)}</span>` : ''}<div class="writing-field-inner"><label for="${id}">${e(field.label)}</label>${field.multiline ? `<textarea id="${id}" data-field="${e(field.key)}" rows="${game.writing.fields.length === 1 ? 3 : 2}" maxlength="1000" spellcheck="true" placeholder="${e(field.placeholder || 'Write here…')}">${e(state.fields[game.id][field.key])}</textarea>` : `<input type="text" id="${id}" data-field="${e(field.key)}" maxlength="1000" value="${e(state.fields[game.id][field.key])}" placeholder="Write here…">`}</div></div>`;
  }).join('')}</div>`;
}

function writingRanking(state, game) {
  return `${writingFields(state, game)}<div class="writing-ranking"><h2>${e(game.writing.rankingLabel)}</h2><p>${e(game.writing.rankingNote)}</p><ol class="editable-ranking">${state.order.map((id, index) => `<li><span class="rank-position">${index + 1}</span><strong>${e(playerLabel(state.players, id))}</strong><div class="rank-actions"><button type="button" data-rank="${id}" data-direction="-1" aria-label="Move ${e(playerLabel(state.players, id))} up" ${index === 0 ? 'disabled' : ''}>Up</button><button type="button" data-rank="${id}" data-direction="1" aria-label="Move ${e(playerLabel(state.players, id))} down" ${index === state.order.length - 1 ? 'disabled' : ''}>Down</button></div></li>`).join('')}</ol></div>`;
}

function writingRatings(state) {
  return `<div class="writing-ratings">${Object.entries(state.ratings).map(([id, value]) => `<div class="rating-input"><div class="rating-label"><label for="rating-${id}">${e(playerLabel(state.players, id))}</label><output id="value-${id}" for="rating-${id}">${value}</output></div><input type="range" id="rating-${id}" data-rating="${id}" min="1" max="100" value="${value}" style="--value:${(value - 1) / 99 * 100}%"></div>`).join('')}<div class="range-limits" aria-hidden="true"><span>1</span><span>100</span></div></div>`;
}

function writingControls(state, game) {
  if (game.writing.type === 'ranking') return writingRanking(state, game);
  if (game.writing.type === 'ratings') return writingRatings(state);
  return writingFields(state, game);
}

function scoreStrip(state) {
  return `<div class="score-strip" aria-label="Player scores">${state.players.map((player) => `<div class="player-score"><span>${e(player.name)}</span><strong>${player.score}</strong></div>`).join('')}</div>`;
}

export function renderGame(state, definition = null) {
  const game = definition || currentGame(state);
  const phase = state.phase;
  const data = game[phase];
  const punishment = game.id === 'placement-punishment';
  const isUnavailable = phase === 'playing' && game.playing.type === 'tabs' && state.boastTab === 'roasts' && !game.playing.roasts.length;
  const index = WRITING_SCREENS.findIndex((entry) => entry.id === game.id) + 1;
  const question = phase === 'playing' && game.playing.type === 'tabs' && state.boastTab === 'roasts' ? 'Roast Max' : data.question;
  return `<article class="khaotic-shell phase-${phase} game-${game.id} ${punishment ? 'is-punishment' : ''}" aria-labelledby="game-title">
    <div class="corner-art" aria-hidden="true">${icon('bolt', 'corner-bolt bolt-top-left')}${icon('bolt', 'corner-bolt bolt-top-right')}${icon('bolt', 'corner-bolt bolt-bottom-left')}${icon('bolt', 'corner-bolt bolt-bottom-right')}<span class="impact-strokes"></span></div>
    <header class="game-header"><div class="logo-wrap"><img class="wordmark" src="./assets/khaotic-wordmark.png" alt="KHAOTIC" width="2172" height="724"></div>${phaseMeta(state)}</header>
    ${punishment ? '<div class="caution-stripe" aria-hidden="true"></div>' : ''}
    <div class="game-content">
      ${gameHeading(game, phase)}
      <p class="rule-text">${pointsText(data.rule)}</p>
      <div class="question-wrap ${phase === 'writing' || game.id === 'confessions' ? 'has-quote' : ''}"><h2 class="question-text"><span>${e(question)}</span></h2></div>
      <div class="game-controls">${phase === 'writing' ? writingControls(state, game) : playingControls(state, game)}</div>
    </div>
    <footer class="game-footer"><button class="primary-action" type="button" data-action="advance" ${isUnavailable ? 'disabled' : ''}>${phase === 'playing' ? icon('spark', 'button-spark') : ''}<span>${phase === 'writing' ? 'Done' : e(data.action)}</span></button>
      ${phase === 'playing' ? scoreStrip(state) : `<p class="writing-footer">${punishment ? 'Not one of the 10' : `${index} of 10`} · all prompts share one screen<br>and one 2:00 timer</p>`}
    </footer>
  </article>`;
}

export function renderPanel(state) {
  const screens = state.phase === 'writing' ? WRITING_SCREENS : GAMES;
  const game = currentGame(state);
  const activeNumber = screens.findIndex((entry) => entry.id === game.id) + 1;
  const saved = state.saved.includes(`${state.phase}:${game.id}`);
  return `<div class="panel-brand"><img src="./assets/khaotic-wordmark.png" alt="KHAOTIC" width="2172" height="724"><button class="panel-close" type="button" data-action="close-panel" aria-label="Close preview controls">${icon('cross')}</button></div>
    <div class="panel-intro"><p class="eyebrow">THE SCREEN COLLECTION</p><h2>A little chaos.<br>All in one place.</h2><p>10 games. Two ways to play.</p></div>
    <div class="phase-switch" role="group" aria-label="Preview phase"><button type="button" data-phase="writing" aria-pressed="${state.phase === 'writing'}">Writing <span>11</span></button><button type="button" data-phase="playing" aria-pressed="${state.phase === 'playing'}">Playing <span>10</span></button></div>
    <nav class="screen-nav" aria-label="${state.phase === 'writing' ? 'Writing' : 'Playing'} screens"><ol>${screens.map((entry, index) => `<li><button type="button" data-game="${entry.id}" ${entry.id === game.id ? 'aria-current="page"' : ''}><span class="screen-number">${index < 10 ? String(index + 1).padStart(2, '0') : '+'}</span><span>${e(entry.name)}</span>${state.saved.includes(`${state.phase}:${entry.id}`) ? icon('check', 'saved-check') : '<span class="screen-nav-dot" aria-hidden="true"></span>'}</button></li>`).join('')}</ol></nav>
    <div class="preview-settings"><div class="preview-status"><span>SCREEN ${String(activeNumber).padStart(2, '0')} / ${screens.length}</span><span id="save-status">${saved ? 'Saved locally' : 'Local preview'}</span></div><div class="clock-controls"><button type="button" data-action="toggle-clock">${icon(state.runningPhase ? 'pause' : 'play')}<span id="clock-control-label">${state.runningPhase ? 'Pause clock' : 'Run clock'}</span></button><button type="button" data-action="reset-clock" aria-label="Reset ${state.phase} clock">${icon('reset')}</button></div><p class="clock-help">${state.phase === 'writing' ? 'One shared 2:00 clock across all 10 prompts.' : 'Sample round 4/5. Scores stay as pictured.'}</p><button type="button" class="reset-preview" data-action="reset">Reset preview</button></div>
    <p class="panel-footnote">Just the screens. Just your device.<br>No lobby or connection needed.</p>`;
}
