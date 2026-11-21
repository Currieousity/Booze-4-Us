import { GAMES, WRITING_SCREENS, PLAYERS, FIXTURE_META } from './fixtures.js';

export const STORAGE_KEY = 'khaotic-screen-preview-v1';
export const formatTime = (seconds) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, '0')}`;
export const screensFor = (phase) => phase === 'writing' ? WRITING_SCREENS : GAMES;
export const currentGame = (state) => screensFor(state.phase).find((game) => game.id === state.gameId) || GAMES[0];
export const playerLabel = (players, id, useYou = true) => {
  const player = players.find((entry) => entry.id === id);
  return player?.isSelf && useYou ? 'You' : player?.name || '';
};
export const optionsFor = (game, players, tab = 'boasts') => {
  if (game.playing.type === 'players') return players.filter((player) => !player.isSelf).map((player) => ({ id: player.id, text: player.name }));
  if (game.playing.type === 'tabs' && tab === 'roasts') return game.playing.roasts;
  return game.playing.options || [];
};

export function createInitialState() {
  return {
    version: 1,
    phase: 'playing', gameId: GAMES[0].id, players: structuredClone(PLAYERS),
    meta: structuredClone(FIXTURE_META), runningPhase: null,
    selections: Object.fromEntries(GAMES.filter((game) => game.playing.selected).map((game) => [game.id, game.playing.selected])),
    fields: Object.fromEntries(WRITING_SCREENS.map((game) => [game.id, Object.fromEntries((game.writing.fields || []).map((field) => [field.key, field.value]))])),
    order: [...GAMES[1].writing.order],
    ratings: Object.fromEntries(GAMES[9].writing.ratings.map((rating) => [rating.playerId, rating.value])),
    boastTab: 'boasts', saved: [],
  };
}

export function restoreState(raw) {
  const state = createInitialState();
  if (!raw || raw.version !== 1) return state;
  if (['writing', 'playing'].includes(raw.phase)) state.phase = raw.phase;
  if (screensFor(state.phase).some((game) => game.id === raw.gameId)) state.gameId = raw.gameId;
  for (const game of WRITING_SCREENS) {
    for (const field of game.writing.fields || []) {
      const value = raw.fields?.[game.id]?.[field.key];
      if (typeof value === 'string') state.fields[game.id][field.key] = value.slice(0, 1000);
    }
    if (game.playing && optionsFor(game, state.players).some((option) => option.id === raw.selections?.[game.id])) {
      state.selections[game.id] = raw.selections[game.id];
    }
  }
  const allIds = state.players.map((player) => player.id);
  if (Array.isArray(raw.order) && raw.order.length === allIds.length && new Set(raw.order).size === allIds.length && raw.order.every((id) => allIds.includes(id))) state.order = [...raw.order];
  for (const id of allIds) if (Number.isInteger(raw.ratings?.[id])) state.ratings[id] = Math.min(100, Math.max(1, raw.ratings[id]));
  for (const phase of ['writing', 'playing']) {
    const seconds = raw.meta?.[phase]?.remainingSeconds;
    const max = phase === 'writing' ? FIXTURE_META.writing.totalSharedSeconds : FIXTURE_META.playing.remainingSeconds;
    if (Number.isInteger(seconds) && seconds >= 0 && seconds <= max) state.meta[phase].remainingSeconds = seconds;
  }
  if (raw.boastTab === 'roasts') state.boastTab = 'roasts';
  if (Array.isArray(raw.saved)) state.saved = raw.saved.filter((key) => typeof key === 'string' && /^(writing|playing):[a-z-]+$/.test(key)).slice(0, 21);
  return state;
}

export function reduce(state, action) {
  const next = structuredClone(state);
  const game = currentGame(next);
  switch (action.type) {
    case 'navigate': {
      const phase = action.phase || next.phase;
      if (!['writing', 'playing'].includes(phase)) return state;
      if (phase !== next.phase) next.runningPhase = null;
      next.phase = phase;
      next.gameId = screensFor(phase).some((entry) => entry.id === action.gameId) ? action.gameId : (screensFor(phase).some((entry) => entry.id === next.gameId) ? next.gameId : GAMES[0].id);
      return next;
    }
    case 'select': {
      if (next.phase !== 'playing') return state;
      if (optionsFor(game, next.players, next.boastTab).some((option) => option.id === action.id)) next.selections[game.id] = action.id;
      return next;
    }
    case 'field':
      if (next.phase === 'writing' && (game.writing.fields || []).some((field) => field.key === action.key)) next.fields[game.id][action.key] = String(action.value).slice(0, 1000);
      return next;
    case 'rank': {
      if (next.phase !== 'writing' || game.writing.type !== 'ranking') return state;
      const from = next.order.indexOf(action.id);
      const to = from + action.direction;
      if (from >= 0 && to >= 0 && to < next.order.length && [-1, 1].includes(action.direction)) [next.order[from], next.order[to]] = [next.order[to], next.order[from]];
      return next;
    }
    case 'rate':
      if (next.phase === 'writing' && game.writing.type === 'ratings' && next.players.some((player) => player.id === action.id) && Number.isFinite(Number(action.value))) next.ratings[action.id] = Math.min(100, Math.max(1, Math.round(Number(action.value))));
      return next;
    case 'tab':
      if (game.id === 'boast-and-roast' && ['boasts', 'roasts'].includes(action.tab)) next.boastTab = action.tab;
      return next;
    case 'advance': {
      if (next.phase === 'playing' && game.playing.type !== 'comparison' && !optionsFor(game, next.players, next.boastTab).some((option) => option.id === next.selections[game.id])) return state;
      const key = `${next.phase}:${game.id}`;
      if (!next.saved.includes(key)) next.saved.push(key);
      const screens = screensFor(next.phase);
      const index = screens.findIndex((entry) => entry.id === game.id);
      if (next.phase === 'writing' && index === screens.length - 1) {
        next.phase = 'playing'; next.gameId = GAMES[0].id; next.runningPhase = null;
      } else next.gameId = screens[(index + 1) % screens.length].id;
      return next;
    }
    case 'toggle-clock':
      next.runningPhase = next.runningPhase ? null : (next.meta[next.phase].remainingSeconds > 0 ? next.phase : null);
      return next;
    case 'reset-clock':
      next.meta[next.phase].remainingSeconds = next.phase === 'writing' ? next.meta.writing.totalSharedSeconds : FIXTURE_META.playing.remainingSeconds;
      next.runningPhase = null;
      return next;
    case 'tick': {
      if (!next.runningPhase) return state;
      const clock = next.meta[next.runningPhase];
      clock.remainingSeconds = Math.max(0, clock.remainingSeconds - Math.max(0, Math.floor(action.seconds || 1)));
      // TODO: Production timeout resolution and punishment timing are unspecified.
      // A preview clock stops at zero without submitting or changing screens.
      if (clock.remainingSeconds === 0) next.runningPhase = null;
      return next;
    }
    case 'reset': return createInitialState();
    default: return state;
  }
}
