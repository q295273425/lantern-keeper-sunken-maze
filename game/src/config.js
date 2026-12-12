// config.js — every tunable number and colour for Lantern Keeper in one place.

export const VIEW = {
  width: 1280,
  height: 800,
  mazeX: 28,          // maze panel left edge
  mazeY: 96,          // maze panel top edge (below the HUD band)
  mazeW: 928,
  mazeH: 676,
  panelX: 980,        // right-hand chart panel
  panelW: 272,
};

export const PALETTE = {
  deepSea: '#04141c',
  panel: '#07222f',
  panelEdge: '#14506b',
  brass: '#d9a441',
  brassBright: '#ffd977',
  parchment: '#f3e2b3',
  ink: '#dceef2',
  dimInk: '#8fb6c2',
  wallTop: '#1d5a74',
  wallFace: '#123e52',
  wallMoss: '#2e7d6b',
  floorA: '#0a2e3e',
  floorB: '#0c3547',
  trail: '#175d75',
  fog: 'rgba(2, 10, 16, 0.88)',
  exitGlow: '#ffe27a',
  keyGold: '#ffcf4d',
  oilAmber: '#ff9d3c',
  starPale: '#bfe9ff',
  danger: '#ff6b5e',
};

// Level curve: the maze grows, more keys guard the gate, oil gets tighter.
export function levelSpec(level) {
  const cols = Math.min(13 + level * 2, 31);
  const rows = Math.min(9 + level * 2, 23);
  return {
    cols,
    rows,
    keys: Math.min(1 + Math.floor(level / 2), 4),
    flasks: 2 + Math.floor(level / 2),
    stars: 5 + level,
    oilSeconds: Math.max(150 - level * 8, 75),
    braid: Math.min(0.04 + level * 0.015, 0.16), // share of walls knocked out for loops
  };
}

export const PLAYER = {
  speed: 4.6,         // cells per second
  radius: 0.30,       // in cell units, for wall collision
  revealRadius: 2,    // fog lifts this many cells around the keeper
  lampRadius: 3.4,    // warm light falloff, in cells
};

export const SCORE = {
  star: 50,
  key: 150,
  flask: 25,
  levelClear: 500,
  perSecondLeft: 4,
  perStepOverPar: -1,
};
