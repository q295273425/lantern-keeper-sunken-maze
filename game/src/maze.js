// maze.js — procedural maze carving and placement of the gate, keys and supplies.
//
// A maze is a grid of cells. Each cell records its four walls; carving removes the
// shared wall between two neighbours. Generation is an iterative recursive-backtracker
// (long winding corridors), then a "braid" pass knocks out a few extra walls so the
// route is not a single thread: loops make wrong turns possible and shortcuts real.

import { makeRng } from './rng.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

function carvePassages(maze, rng) {
  const visited = new Uint8Array(maze.cols * maze.rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = top.x + dir.dx;
      const ny = top.y + dir.dy;
      if (inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)]) {
        options.push({ nx, ny, dir });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { nx, ny, dir } = rng.pick(options);
    maze.cells[cellIndex(maze, top.x, top.y)].walls[dir.wall] = false;
    maze.cells[cellIndex(maze, nx, ny)].walls[dir.opposite] = false;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
}

function braidLoops(maze, rng, share) {
  // Knock out walls at dead ends so a wrong turn can loop back instead of only
  // retracing: this is what makes route choice (and the compass hint) matter.
  const deadEnds = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (openNeighbours(maze, x, y).length === 1) deadEnds.push({ x, y });
    }
  }
  const target = Math.floor(deadEnds.length * share * 4);
  for (const spot of rng.shuffle(deadEnds).slice(0, target)) {
    const cell = maze.cells[cellIndex(maze, spot.x, spot.y)];
    const closed = DIRS.filter((dir) => {
      const nx = spot.x + dir.dx;
      const ny = spot.y + dir.dy;
      return cell.walls[dir.wall] && inBounds(maze, nx, ny);
    });
    if (closed.length === 0) continue;
    const dir = rng.pick(closed);
    cell.walls[dir.wall] = false;
    maze.cells[cellIndex(maze, spot.x + dir.dx, spot.y + dir.dy)].walls[dir.opposite] = false;
  }
}

// Breadth-first distances from a cell through open passages; -1 where unreachable.
export function distancesFrom(maze, startX, startY) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: startX, y: startY }];
  dist[cellIndex(maze, startX, startY)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    const d = dist[cellIndex(maze, x, y)];
    for (const next of openNeighbours(maze, x, y)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (dist[idx] === -1) {
        dist[idx] = d + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

function farthestCell(maze, dist) {
  let best = { x: maze.cols - 1, y: maze.rows - 1 };
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return { cell: best, distance: bestDist };
}

function placePickups(maze, rng, spec, distFromStart, taken) {
  // Keys hide in dead ends far from the start; flasks and stars scatter on cells
  // that are neither the start, the gate, nor already holding something.
  const deadEnds = [];
  const openCells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellIndex(maze, x, y);
      if (taken.has(idx) || distFromStart[idx] < 4) continue;
      openCells.push({ x, y, d: distFromStart[idx] });
      if (openNeighbours(maze, x, y).length === 1) deadEnds.push({ x, y, d: distFromStart[idx] });
    }
  }
  const byFar = (a, b) => b.d - a.d;
  const keys = [];
  const keyPool = rng.shuffle(deadEnds.sort(byFar).slice(0, Math.max(6, spec.keys * 3)));
  for (const spot of keyPool) {
    if (keys.length >= spec.keys) break;
    const idx = cellIndex(maze, spot.x, spot.y);
    if (taken.has(idx)) continue;
    taken.add(idx);
    keys.push({ x: spot.x, y: spot.y, taken: false });
  }
  while (keys.length < spec.keys && openCells.length > 0) {
    const spot = openCells.splice(rng.int(openCells.length), 1)[0];
    const idx = cellIndex(maze, spot.x, spot.y);
    if (taken.has(idx)) continue;
    taken.add(idx);
    keys.push({ x: spot.x, y: spot.y, taken: false });
  }
  const scatter = (count) => {
    const items = [];
    const pool = rng.shuffle(openCells);
    for (const spot of pool) {
      if (items.length >= count) break;
      const idx = cellIndex(maze, spot.x, spot.y);
      if (taken.has(idx)) continue;
      taken.add(idx);
      items.push({ x: spot.x, y: spot.y, taken: false });
    }
    return items;
  };
  return { keys, flasks: scatter(spec.flasks), stars: scatter(spec.stars) };
}

export function generateMaze(spec, seed) {
  const rng = makeRng(seed);
  const maze = { cols: spec.cols, rows: spec.rows, cells: [] };
  for (let i = 0; i < spec.cols * spec.rows; i++) {
    maze.cells.push({ walls: { n: true, e: true, s: true, w: true } });
  }
  carvePassages(maze, rng);
  braidLoops(maze, rng, spec.braid);

  const start = { x: 0, y: maze.rows - 1 };
  const distFromStart = distancesFrom(maze, start.x, start.y);
  const { cell: exit, distance: parSteps } = farthestCell(maze, distFromStart);

  const taken = new Set([cellIndex(maze, start.x, start.y), cellIndex(maze, exit.x, exit.y)]);
  const pickups = placePickups(maze, rng, spec, distFromStart, taken);

  return { ...maze, start, exit, parSteps, ...pickups, seed };
}
