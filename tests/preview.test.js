import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, WRITING_SCREENS, FIXTURE_META } from '../dist/fixtures.js';
import { createInitialState, restoreState, reduce, optionsFor, currentGame, formatTime } from '../dist/state.js';
import { renderGame, escapeHTML } from '../dist/components.js';

test('all 21 distinct views render with exact phase actions and punishment stays outside the ten', () => {
  assert.equal(GAMES.length, 10);
  assert.equal(WRITING_SCREENS.length, 11);
  assert.equal(GAMES[9].id, 'on-a-scale-of-100');
  assert.equal(WRITING_SCREENS[10].id, 'placement-punishment');
  const state = createInitialState();
  for (const phase of ['writing', 'playing']) {
    for (const game of phase === 'writing' ? WRITING_SCREENS : GAMES) {
      const html = renderGame(reduce(state, { type: 'navigate', phase, gameId: game.id }));
      assert.ok(html.includes('aria-labelledby="game-title"'));
      assert.ok(html.includes(escapeHTML(game[phase].question)));
      assert.ok(html.includes(phase === 'writing' ? '<span>Done</span>' : `<span>${game.playing.action}</span>`));
      assert.ok(html.includes(phase === 'writing' ? 'writing-footer' : 'score-strip'));
      assert.ok(!html.includes('undefined'));
    }
  }
});

test('confession ballots exclude the current participant and reject a self vote', () => {
  const state = createInitialState();
  assert.deepEqual(optionsFor(GAMES[0], state.players).map((option) => option.text), ['Ava', 'Max', 'Zoe']);
  assert.equal(reduce(state, { type: 'select', id: 'brandon' }).selections.confessions, 'max');
  assert.equal(reduce(state, { type: 'select', id: 'zoe' }).selections.confessions, 'zoe');
});

test('writing has a single two-minute clock that survives navigation through all standard prompts', () => {
  let state = reduce(createInitialState(), { type: 'navigate', phase: 'writing' });
  assert.equal(state.meta.writing.remainingSeconds, 102);
  state = reduce(state, { type: 'reset-clock' });
  state = reduce(state, { type: 'toggle-clock' });
  assert.equal(state.meta.writing.remainingSeconds, 120);
  for (let index = 0; index < 10; index++) {
    state = reduce(state, { type: 'tick', seconds: 3 });
    assert.equal(state.meta.writing.remainingSeconds, 120 - (index + 1) * 3);
    state = reduce(state, { type: 'advance' });
  }
  assert.equal(currentGame(state).id, 'placement-punishment');
  assert.equal(state.meta.writing.remainingSeconds, 90);
  state = reduce(state, { type: 'advance' });
  assert.equal(state.phase, 'playing');
  assert.equal(state.gameId, 'confessions');
  assert.equal(state.runningPhase, null);
});

test('zero clamps and pauses the preview clock without submission or navigation', () => {
  let state = reduce(createInitialState(), { type: 'toggle-clock' });
  state = reduce(state, { type: 'tick', seconds: 1000 });
  assert.equal(state.meta.playing.remainingSeconds, 0);
  assert.equal(state.runningPhase, null);
  assert.equal(state.gameId, 'confessions');
  assert.deepEqual(state.saved, []);
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(FIXTURE_META.writing.totalSharedSeconds), '2:00');
});

test('drafts persist independently, including safely escaped user text', () => {
  let state = reduce(createInitialState(), { type: 'navigate', phase: 'writing' });
  const text = 'A new confession <img src=x onerror=alert(1)> & "quotes"';
  state = reduce(state, { type: 'field', key: 'confession', value: text });
  state = reduce(state, { type: 'advance' });
  state = reduce(state, { type: 'navigate', gameId: 'confessions' });
  assert.equal(state.fields.confessions.confession, text);
  assert.ok(renderGame(state).includes('&lt;img'));
  assert.ok(!renderGame(state).includes('<img src=x'));
  state = restoreState(JSON.parse(JSON.stringify(state)));
  assert.equal(state.fields.confessions.confession, text);
  const playingState = reduce(state, { type: 'navigate', phase: 'playing' });
  assert.ok(renderGame(playingState).includes('I faked my own funeral'));
});

test('Most Likely writing rankings move all players; comparison points remain the reference results', () => {
  let state = reduce(createInitialState(), { type: 'navigate', phase: 'writing', gameId: 'most-likely-to' });
  state = reduce(state, { type: 'rank', id: 'brandon', direction: -1 });
  assert.deepEqual(state.order, ['brandon', 'zoe', 'ava', 'max']);
  assert.deepEqual(reduce(state, { type: 'rank', id: 'brandon', direction: -1 }).order, state.order);
  state = reduce(state, { type: 'navigate', phase: 'playing' });
  const html = renderGame(state);
  for (const text of ['group avg 1.3 · you ranked #2', 'group avg 2.0 · you ranked #1', 'group avg 2.7 · you ranked #3', 'group avg 4.0 · you ranked #4', '>+0<', '>+1<', '>+2<']) assert.ok(html.includes(text));
  assert.ok(!html.includes('type="radio"'));
  assert.ok(state.players.every((player) => player.score === 0));
});

test('writing sliders clamp to 1–100, persist, and do not change the playing fixtures', () => {
  let state = reduce(createInitialState(), { type: 'navigate', phase: 'writing', gameId: 'on-a-scale-of-100' });
  state = reduce(state, { type: 'rate', id: 'ava', value: 999 });
  state = reduce(state, { type: 'rate', id: 'max', value: -4 });
  assert.equal(state.ratings.ava, 100);
  assert.equal(state.ratings.max, 1);
  assert.equal(restoreState(state).ratings.ava, 100);
  state = reduce(state, { type: 'navigate', phase: 'playing' });
  const html = renderGame(state);
  for (const value of [70, 90, 40]) assert.ok(html.includes(`aria-valuenow="${value}"`));
  assert.ok(!html.includes('type="range"'));
  assert.equal((html.match(/type="radio"/g) || []).length, 2);
  assert.equal(state.selections['on-a-scale-of-100'], 'max');
});

test('Roasts has a genuine empty ballot and cannot save a stale boast vote', () => {
  let state = reduce(createInitialState(), { type: 'navigate', gameId: 'boast-and-roast' });
  state = reduce(state, { type: 'tab', tab: 'roasts' });
  const html = renderGame(state);
  assert.ok(html.includes('No roasts to vote on yet.'));
  assert.ok(!html.includes('Could talk a cat'));
  assert.ok(html.includes('data-action="advance" disabled'));
  assert.equal(reduce(state, { type: 'advance' }), state);
});

test('corrupt storage cannot introduce unknown screens, ballots, rankings or timers', () => {
  const raw = { version: 1, phase: 'playing', gameId: 'unknown', selections: { confessions: 'brandon' }, order: ['zoe', 'zoe'], meta: { writing: { remainingSeconds: 900 } }, runningPhase: 'playing', ratings: { ava: -20 } };
  const state = restoreState(raw);
  assert.equal(state.gameId, 'confessions');
  assert.equal(state.selections.confessions, 'max');
  assert.equal(new Set(state.order).size, 4);
  assert.equal(state.meta.writing.remainingSeconds, 102);
  assert.equal(state.ratings.ava, 1);
  assert.equal(state.runningPhase, null);
});

test('all ten playing CTAs advance only the local fixture sequence without changing scores', () => {
  let state = createInitialState();
  for (const game of GAMES) {
    assert.equal(state.gameId, game.id);
    state = reduce(state, { type: 'advance' });
  }
  assert.equal(state.gameId, GAMES[0].id);
  assert.equal(state.saved.length, 10);
  assert.ok(state.players.every((player) => player.score === 0));
});
