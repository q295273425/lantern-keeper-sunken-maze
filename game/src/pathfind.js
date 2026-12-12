// pathfind.js — shortest-route search used by click-to-walk and the compass hint.

import { cellIndex, openNeighbours } from './maze.js';

// Returns the list of cells from (sx, sy) to (tx, ty) inclusive, or null.
export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: sx, y: sy }];
  prev[cellIndex(maze, sx, sy)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    for (const next of openNeighbours(maze, x, y)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (prev[idx] !== -2) continue;
      prev[idx] = cellIndex(maze, x, y);
      if (next.x === tx && next.y === ty) {
        const path = [];
        let cursor = idx;
        while (cursor !== -1) {
          path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
          cursor = prev[cursor];
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

// The next objective the keeper still needs: nearest unclaimed key, else the gate.
export function nextObjective(state) {
  const { maze, player } = state;
  const px = Math.floor(player.x);
  const py = Math.floor(player.y);
  let best = null;
  for (const key of maze.keys) {
    if (key.taken) continue;
    const path = findPath(maze, px, py, key.x, key.y);
    if (path && (!best || path.length < best.path.length)) {
      best = { kind: 'key', x: key.x, y: key.y, path };
    }
  }
  if (best) return best;
  const path = findPath(maze, px, py, maze.exit.x, maze.exit.y);
  return { kind: 'exit', x: maze.exit.x, y: maze.exit.y, path };
}
