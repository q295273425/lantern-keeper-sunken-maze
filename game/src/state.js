// state.js — the run itself: keeper movement, lantern oil, pickups, win and loss.
//
// The keeper moves continuously (not cell-hopping) and collides with maze walls,
// so corners can be cut tight and a dead end is felt the moment the lamp shows it.
// Every second burns lantern oil; a wrong turn literally costs light.

import { PLAYER, SCORE, levelSpec } from './config.js';
import { cellIndex, generateMaze, inBounds } from './maze.js';
import { seedForLevel } from './rng.js';

export const PHASE = {
  title: 'title',
  playing: 'playing',
  paused: 'paused',
  cleared: 'cleared',
  dark: 'dark', // oil ran out
};

export function newRun(runSeed) {
  return {
    phase: PHASE.title,
    runSeed,
    level: 1,
    score: 0,
    totalSteps: 0,
    totalTime: 0,
    hintsUsed: 0,
    maze: null,
    spec: null,
    player: null,
    explored: null,   // Uint8Array, 1 once the lamp has lit the cell
    trail: null,      // Uint8Array, 1 once the keeper has stood in the cell
    keysHeld: 0,
    oil: 0,
    oilMax: 0,
    levelTime: 0,
    levelSteps: 0,
    lastCell: null,
    walkPath: [],     // click-to-walk waypoints, cell centres
    hintPath: null,   // compass route, shown briefly
    hintUntil: 0,
    particles: [],
    message: '',
    messageUntil: 0,
    clearStats: null,
    shake: 0,
  };
}

export function startLevel(state, level) {
  state.level = level;
  state.spec = levelSpec(level);
  state.maze = generateMaze(state.spec, seedForLevel(level, state.runSeed));
  state.player = {
    x: state.maze.start.x + 0.5,
    y: state.maze.start.y + 0.5,
    vx: 0,
    vy: 0,
    facing: 1,
    bob: 0,
    moving: false,
  };
  state.explored = new Uint8Array(state.maze.cols * state.maze.rows);
  state.trail = new Uint8Array(state.maze.cols * state.maze.rows);
  state.keysHeld = 0;
  state.oilMax = state.spec.oilSeconds;
  state.oil = state.oilMax;
  state.levelTime = 0;
  state.levelSteps = 0;
  state.lastCell = { x: state.maze.start.x, y: state.maze.start.y };
  state.walkPath = [];
  state.hintPath = null;
  state.particles = [];
  state.clearStats = null;
  revealAround(state);
  markTrail(state);
  say(state, level === 1
    ? 'Find the brass key, then reach the glowing gate.'
    : `Depth ${level}: ${state.spec.keys} keys guard the gate. Mind the oil.`, 4.5);
}

function say(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.totalTime + seconds;
}

export function revealAround(state) {
  const { maze, player } = state;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  const r = PLAYER.revealRadius;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (!inBounds(maze, x, y)) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= r + 1) {
        state.explored[cellIndex(maze, x, y)] = 1;
      }
    }
  }
}

function markTrail(state) {
  const cx = Math.floor(state.player.x);
  const cy = Math.floor(state.player.y);
  if (inBounds(state.maze, cx, cy)) {
    state.trail[cellIndex(state.maze, cx, cy)] = 1;
  }
}

export function exploredShare(state) {
  let seen = 0;
  for (const v of state.explored) seen += v;
  return seen / state.explored.length;
}

function wallAt(state, x, y) {
  // Is the point (x, y) inside a wall? Walls live on cell edges; treat each edge
  // as a slab of half-thickness 0.09 cells around the grid line.
  const { maze } = state;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (!inBounds(maze, cx, cy)) return true;
  const cell = maze.cells[cellIndex(maze, cx, cy)];
  const fx = x - cx;
  const fy = y - cy;
  const t = 0.10;
  if (cell.walls.n && fy < t) return true;
  if (cell.walls.s && fy > 1 - t) return true;
  if (cell.walls.w && fx < t) return true;
  if (cell.walls.e && fx > 1 - t) return true;
  return false;
}

function collides(state, x, y) {
  const r = PLAYER.radius;
  return wallAt(state, x - r, y - r) || wallAt(state, x + r, y - r)
    || wallAt(state, x - r, y + r) || wallAt(state, x + r, y + r)
    || wallAt(state, x, y);
}

function burst(state, x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 1.6;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      life: 0.55 + Math.random() * 0.5,
      age: 0,
      colour,
      size: 2 + Math.random() * 3,
    });
  }
}

function collectAt(state, cx, cy) {
  const { maze } = state;
  for (const key of maze.keys) {
    if (!key.taken && key.x === cx && key.y === cy) {
      key.taken = true;
      state.keysHeld += 1;
      state.score += SCORE.key;
      burst(state, cx + 0.5, cy + 0.5, '#ffcf4d', 18);
      say(state, state.keysHeld >= maze.keys.length
        ? 'Every key in hand — the gate stands open. Go!'
        : `Brass key ${state.keysHeld} of ${maze.keys.length}.`, 3);
      return 'key';
    }
  }
  for (const flask of maze.flasks) {
    if (!flask.taken && flask.x === cx && flask.y === cy) {
      flask.taken = true;
      state.oil = Math.min(state.oilMax, state.oil + 30);
      state.score += SCORE.flask;
      burst(state, cx + 0.5, cy + 0.5, '#ff9d3c', 14);
      say(state, 'Lamp oil +30 seconds.', 2.2);
      return 'flask';
    }
  }
  for (const star of maze.stars) {
    if (!star.taken && star.x === cx && star.y === cy) {
      star.taken = true;
      state.score += SCORE.star;
      burst(state, cx + 0.5, cy + 0.5, '#bfe9ff', 10);
      return 'star';
    }
  }
  return null;
}

function finishLevel(state) {
  const timeBonus = Math.round(state.oil) * SCORE.perSecondLeft;
  const overPar = Math.max(0, state.levelSteps - state.maze.parSteps);
  const stepPenalty = overPar * SCORE.perStepOverPar;
  state.score += SCORE.levelClear + timeBonus + stepPenalty;
  state.clearStats = {
    level: state.level,
    time: state.levelTime,
    steps: state.levelSteps,
    parSteps: state.maze.parSteps,
    oilLeft: Math.round(state.oil),
    timeBonus,
    stepPenalty,
    charted: Math.round(exploredShare(state) * 100),
    score: state.score,
  };
  state.phase = PHASE.cleared;
  burst(state, state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, '#ffe27a', 60);
}

// Advance the simulation by dt seconds. `input` is {x, y} in -1..1 from keys;
// when it is idle, a queued click-to-walk path steers instead.
// Returns an event name ('key' | 'flask' | 'star' | 'clear' | 'dark' | 'bump') or null.
export function update(state, dt, input) {
  state.totalTime += dt;
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 2.2 * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
  if (state.phase !== PHASE.playing) return null;

  state.levelTime += dt;
  state.oil -= dt;
  if (state.oil <= 0) {
    state.oil = 0;
    state.phase = PHASE.dark;
    return 'dark';
  }

  const player = state.player;
  let dirX = input.x;
  let dirY = input.y;
  if (dirX === 0 && dirY === 0 && state.walkPath.length > 0) {
    const target = state.walkPath[0];
    const dx = target.x + 0.5 - player.x;
    const dy = target.y + 0.5 - player.y;
    if (Math.hypot(dx, dy) < 0.08) {
      state.walkPath.shift();
    } else if (Math.abs(dx) > Math.abs(dy)) {
      dirX = Math.sign(dx);
      // ease back to the corridor centre line before turning
      dirY = Math.abs(dy) > 0.06 ? Math.sign(dy) * 0.6 : 0;
    } else {
      dirY = Math.sign(dy);
      dirX = Math.abs(dx) > 0.06 ? Math.sign(dx) * 0.6 : 0;
    }
  } else if (dirX !== 0 || dirY !== 0) {
    state.walkPath = [];
  }

  const length = Math.hypot(dirX, dirY);
  player.moving = length > 0;
  let event = null;
  if (player.moving) {
    const dim = state.oil < 15 ? 0.78 : 1; // a dying lamp slows the keeper
    const step = (PLAYER.speed * dim * dt) / length;
    const nx = player.x + dirX * step;
    const ny = player.y + dirY * step;
    const beforeX = player.x;
    const beforeY = player.y;
    if (!collides(state, nx, player.y)) player.x = nx;
    if (!collides(state, player.x, ny)) player.y = ny;
    if (player.x === beforeX && player.y === beforeY && (input.x !== 0 || input.y !== 0)) {
      event = 'bump';
      state.shake = Math.min(1, state.shake + 0.35);
    }
    if (dirX !== 0) player.facing = Math.sign(dirX);
    player.bob += dt * 9;
  }

  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  if (cx !== state.lastCell.x || cy !== state.lastCell.y) {
    state.lastCell = { x: cx, y: cy };
    state.levelSteps += 1;
    state.totalSteps += 1;
    revealAround(state);
    markTrail(state);
    event = collectAt(state, cx, cy) ?? event;
    if (cx === state.maze.exit.x && cy === state.maze.exit.y) {
      if (state.keysHeld >= state.maze.keys.length) {
        finishLevel(state);
        return 'clear';
      }
      say(state, `The gate is chained. ${state.maze.keys.length - state.keysHeld} key(s) still missing.`, 3);
      event = 'locked';
    }
  }
  return event;
}
