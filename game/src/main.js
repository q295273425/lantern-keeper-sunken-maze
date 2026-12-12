// main.js — wires the keeper, the chart and the buttons together and runs the loop.

import { SCORE } from './config.js';
import { createInput } from './input.js';
import { findPath, nextObjective } from './pathfind.js';
import { draw, mazeGeometry } from './render.js';
import { PHASE, exploredShare, newRun, revealAround, startLevel, update } from './state.js';
import { playEvent, setSoundEnabled, soundEnabled } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const buttons = {
  start: document.getElementById('btn-start'),
  restart: document.getElementById('btn-restart'),
  hint: document.getElementById('btn-hint'),
  pause: document.getElementById('btn-pause'),
  sound: document.getElementById('btn-sound'),
};

const params = new URLSearchParams(location.search);
const runSeed = Number(params.get('seed')) || (Date.now() % 2147483647);
const state = newRun(runSeed);
startLevel(state, 1);
state.phase = PHASE.title;

function refreshButtons() {
  buttons.start.textContent = {
    [PHASE.title]: 'Begin the Descent',
    [PHASE.playing]: 'Descend (in progress)',
    [PHASE.paused]: 'Resume',
    [PHASE.cleared]: 'Descend Deeper',
    [PHASE.dark]: 'Relight & Retry',
  }[state.phase];
  buttons.pause.textContent = state.phase === PHASE.paused ? 'Resume' : 'Pause';
  buttons.sound.textContent = soundEnabled() ? 'Sound: On' : 'Sound: Off';
}

function confirm() {
  playEvent('click');
  if (state.phase === PHASE.title) {
    state.phase = PHASE.playing;
  } else if (state.phase === PHASE.cleared) {
    startLevel(state, state.level + 1);
    state.phase = PHASE.playing;
  } else if (state.phase === PHASE.dark) {
    startLevel(state, state.level);
    state.phase = PHASE.playing;
  } else if (state.phase === PHASE.paused) {
    state.phase = PHASE.playing;
  }
  refreshButtons();
}

function togglePause() {
  if (state.phase === PHASE.playing) state.phase = PHASE.paused;
  else if (state.phase === PHASE.paused) state.phase = PHASE.playing;
  refreshButtons();
}

function restart() {
  playEvent('click');
  startLevel(state, state.level);
  state.phase = PHASE.playing;
  refreshButtons();
}

function compassHint() {
  if (state.phase !== PHASE.playing) return;
  const objective = nextObjective(state);
  if (!objective.path) return;
  state.hintPath = objective.path;
  state.hintUntil = state.totalTime + 4;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - 25);
  state.message = objective.kind === 'key'
    ? 'The compass needle trembles toward a brass key… (-25)'
    : 'The compass needle points at the gate… (-25)';
  state.messageUntil = state.totalTime + 3;
  playEvent('star');
}

function canvasPoint(x, y) {
  if (state.phase !== PHASE.playing) {
    confirm();
    return;
  }
  const geo = mazeGeometry(state.maze);
  const cx = Math.floor((x - geo.ox) / geo.cell);
  const cy = Math.floor((y - geo.oy) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return;
  const path = findPath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y), cx, cy);
  if (path && path.length > 1) {
    state.walkPath = path.slice(1);
    playEvent('click');
  }
}

const input = createInput(canvas, {
  onConfirm: confirm,
  onPause: togglePause,
  onRestart: restart,
  onHint: compassHint,
  onCanvasPoint: canvasPoint,
});

buttons.start.addEventListener('click', confirm);
buttons.restart.addEventListener('click', restart);
buttons.hint.addEventListener('click', compassHint);
buttons.pause.addEventListener('click', togglePause);
buttons.sound.addEventListener('click', () => {
  setSoundEnabled(!soundEnabled());
  refreshButtons();
  playEvent('click');
});

// ---- screenshot staging -----------------------------------------------------
// ?shot=cover|title|deep|clear renders a real mid-run moment (same code paths as
// play: the keeper is walked along the true route, charting as he goes) so the
// entry screenshots are honest renders of the game itself.
function walkRoute(fraction) {
  const route = [];
  let from = { x: state.maze.start.x, y: state.maze.start.y };
  for (const key of state.maze.keys) {
    const leg = findPath(state.maze, from.x, from.y, key.x, key.y);
    if (leg) route.push(...leg.slice(1));
    from = key;
  }
  const last = findPath(state.maze, from.x, from.y, state.maze.exit.x, state.maze.exit.y);
  if (last) route.push(...last.slice(1));
  const steps = Math.floor(route.length * fraction);
  for (let i = 0; i < steps; i++) {
    const cell = route[i];
    state.player.x = cell.x + 0.5;
    state.player.y = cell.y + 0.5;
    state.lastCell = { x: cell.x, y: cell.y };
    state.levelSteps += 1;
    state.totalSteps += 1;
    state.trail[cell.y * state.maze.cols + cell.x] = 1;
    revealAround(state);
    for (const key of state.maze.keys) {
      if (!key.taken && key.x === cell.x && key.y === cell.y) {
        key.taken = true;
        state.keysHeld += 1;
        state.score += SCORE.key;
      }
    }
    for (const star of state.maze.stars) {
      if (!star.taken && star.x === cell.x && star.y === cell.y) {
        star.taken = true;
        state.score += SCORE.star;
      }
    }
  }
  state.levelTime = state.levelSteps * 0.62;
  state.totalTime = state.levelTime;
  state.oil = Math.max(18, state.oilMax - state.levelTime * 0.82);
  state.message = '';
  state.messageUntil = 0;
  return route;
}

function stageShot(kind) {
  if (kind === 'title') {
    startLevel(state, 1);
    walkRoute(0.3);
    state.phase = PHASE.title;
  } else if (kind === 'cover') {
    startLevel(state, 2);
    walkRoute(0.72);
    state.phase = PHASE.playing;
    state.message = state.keysHeld > 0 ? 'Key in hand — the gate beacon glimmers through the dark.' : 'Chart the dark water, gather the brass keys, beat the oil.';
    state.messageUntil = state.totalTime + 60;
  } else if (kind === 'deep') {
    startLevel(state, 4);
    walkRoute(0.42);
    state.phase = PHASE.playing;
    const objective = nextObjective(state);
    state.hintPath = objective.path;
    state.hintUntil = state.totalTime + 600;
    state.message = 'Depth 4: three keys, thin oil, a compass that costs score.';
    state.messageUntil = state.totalTime + 60;
  } else if (kind === 'clear') {
    startLevel(state, 2);
    walkRoute(1);
    const timeBonus = Math.round(state.oil) * SCORE.perSecondLeft;
    state.score += SCORE.levelClear + timeBonus;
    state.clearStats = {
      level: state.level,
      time: state.levelTime,
      steps: state.levelSteps,
      parSteps: state.maze.parSteps,
      oilLeft: Math.round(state.oil),
      timeBonus,
      stepPenalty: 0,
      charted: Math.round(exploredShare(state) * 100),
      score: state.score,
    };
    state.phase = PHASE.cleared;
  }
  refreshButtons();
}

if (params.get('shot')) stageShot(params.get('shot'));
refreshButtons();

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  const event = update(state, dt, input.direction());
  if (event) {
    playEvent(event);
    refreshButtons();
  }
  draw(ctx, state, stamp / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
