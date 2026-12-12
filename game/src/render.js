// render.js — all drawing: the sunken maze by lantern light, the chart that fills
// as you explore, the HUD counters, and the title / cleared / dark overlays.

import { PALETTE, PLAYER, VIEW } from './config.js';
import { cellIndex } from './maze.js';
import { PHASE, exploredShare } from './state.js';

export function mazeGeometry(maze) {
  const cell = Math.min(VIEW.mazeW / maze.cols, VIEW.mazeH / maze.rows);
  return {
    cell,
    ox: VIEW.mazeX + (VIEW.mazeW - cell * maze.cols) / 2,
    oy: VIEW.mazeY + (VIEW.mazeH - cell * maze.rows) / 2,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#06222f');
  grad.addColorStop(0.55, PALETTE.deepSea);
  grad.addColorStop(1, '#020c12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // faint bubbles rising through the drowned dark
  ctx.fillStyle = 'rgba(140, 210, 225, 0.10)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 173.3) % VIEW.width;
    const y = (i * 97.7) % VIEW.height;
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, state) {
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Lantern Keeper', 28, 34);
  ctx.fillStyle = PALETTE.dimInk;
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('the sunken maze', 30, 62);

  const stats = [
    ['DEPTH', String(state.level)],
    ['TIME', formatTime(state.levelTime)],
    ['STEPS', `${state.levelSteps} / par ${state.maze ? state.maze.parSteps : 0}`],
    ['KEYS', `${state.keysHeld} / ${state.maze ? state.maze.keys.length : 0}`],
    ['SCORE', String(state.score)],
  ];
  let x = 330;
  for (const [label, value] of stats) {
    ctx.fillStyle = PALETTE.dimInk;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText(label, x, 24);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText(value, x, 52);
    x += label === 'STEPS' ? 168 : 118;
  }

  // lantern oil gauge
  const gx = 330;
  const gy = 72;
  const gw = 560;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, gx, gy, gw, 12, 6);
  ctx.fill();
  const share = state.oilMax > 0 ? state.oil / state.oilMax : 0;
  ctx.fillStyle = state.oil < 20 ? PALETTE.danger : PALETTE.oilAmber;
  if (share > 0) {
    roundRect(ctx, gx, gy, Math.max(12, gw * share), 12, 6);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.dimInk;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText(`LAMP OIL ${Math.ceil(state.oil)}s`, gx + gw + 12, gy + 7);
}

function drawFloors(ctx, state, geo) {
  const { maze } = state;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellIndex(maze, x, y);
      const px = geo.ox + x * geo.cell;
      const py = geo.oy + y * geo.cell;
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
      if (state.trail[idx]) {
        ctx.fillStyle = 'rgba(64, 170, 196, 0.20)';
        ctx.fillRect(px + 2, py + 2, geo.cell - 4, geo.cell - 4);
      }
      // scattered shells and pebbles, fixed per cell so they never shimmer
      const h = (x * 73856093) ^ (y * 19349663);
      if (h % 5 === 0) {
        ctx.fillStyle = 'rgba(190, 225, 230, 0.16)';
        ctx.beginPath();
        ctx.arc(px + geo.cell * (0.25 + (h % 50) / 100), py + geo.cell * 0.7, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawWalls(ctx, state, geo) {
  const { maze } = state;
  const t = Math.max(5, geo.cell * 0.27);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const cell = maze.cells[cellIndex(maze, x, y)];
      const px = geo.ox + x * geo.cell;
      const py = geo.oy + y * geo.cell;
      const c = geo.cell;
      const segments = [];
      if (cell.walls.n) segments.push([px - t / 2, py - t / 2, c + t, t]);
      if (cell.walls.s) segments.push([px - t / 2, py + c - t / 2, c + t, t]);
      if (cell.walls.w) segments.push([px - t / 2, py - t / 2, t, c + t]);
      if (cell.walls.e) segments.push([px + c - t / 2, py - t / 2, t, c + t]);
      for (const [sx, sy, sw, sh] of segments) {
        ctx.fillStyle = PALETTE.wallFace;
        roundRect(ctx, sx, sy, sw, sh, t * 0.32);
        ctx.fill();
        ctx.fillStyle = PALETTE.wallTop;
        const inset = t * 0.22;
        roundRect(ctx, sx + inset / 2, sy + inset / 2, sw - inset, Math.max(2, sh - inset), t * 0.26);
        ctx.fill();
      }
      // moss creeping on some wall feet
      const h = (x * 2654435761) ^ (y * 40503);
      if (h % 4 === 0 && cell.walls.s) {
        ctx.fillStyle = 'rgba(46, 125, 107, 0.55)';
        ctx.beginPath();
        ctx.arc(px + c * 0.3, py + c - t * 0.4, t * 0.55, 0, Math.PI * 2);
        ctx.arc(px + c * 0.55, py + c - t * 0.3, t * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawKey(ctx, cx, cy, s, pulse) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6 + Math.sin(pulse) * 0.12);
  ctx.strokeStyle = PALETTE.keyGold;
  ctx.fillStyle = PALETTE.keyGold;
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.arc(-s * 0.28, 0, s * 0.26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, 0);
  ctx.lineTo(s * 0.48, 0);
  ctx.stroke();
  ctx.fillRect(s * 0.30, 0, s * 0.13, s * 0.30);
  ctx.fillRect(s * 0.46, 0, s * 0.13, s * 0.38);
  ctx.restore();
}

function drawFlask(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(255, 157, 60, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4b16';
  roundRect(ctx, -s * 0.20, -s * 0.42, s * 0.40, s * 0.16, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.oilAmber;
  roundRect(ctx, -s * 0.30, -s * 0.26, s * 0.60, s * 0.66, s * 0.18);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  roundRect(ctx, -s * 0.20, -s * 0.16, s * 0.14, s * 0.42, 4);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, cx, cy, s, pulse) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(pulse * 0.4);
  ctx.fillStyle = PALETTE.starPale;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? s * 0.42 : s * 0.16;
    const a = (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawExitGate(ctx, state, geo, now) {
  const { maze } = state;
  const cx = geo.ox + (maze.exit.x + 0.5) * geo.cell;
  const cy = geo.oy + (maze.exit.y + 0.5) * geo.cell;
  const c = geo.cell;
  const open = state.keysHeld >= maze.keys.length;
  const pulse = 0.5 + 0.5 * Math.sin(now * 2.6);

  // beacon of light, visible through the fog: the way out is worth finding
  const beam = ctx.createRadialGradient(cx, cy, 2, cx, cy, c * (2.6 + pulse * 0.5));
  beam.addColorStop(0, open ? 'rgba(255, 226, 122, 0.55)' : 'rgba(255, 226, 122, 0.30)');
  beam.addColorStop(1, 'rgba(255, 226, 122, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.arc(cx, cy, c * 3.1, 0, Math.PI * 2);
  ctx.fill();

  // arched doorway
  ctx.fillStyle = open ? '#fff3c4' : '#274b5c';
  ctx.beginPath();
  ctx.moveTo(cx - c * 0.30, cy + c * 0.42);
  ctx.lineTo(cx - c * 0.30, cy - c * 0.08);
  ctx.arc(cx, cy - c * 0.08, c * 0.30, Math.PI, 0);
  ctx.lineTo(cx + c * 0.30, cy + c * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(2.5, c * 0.09);
  ctx.stroke();
  if (!open) {
    // chain across the gate, one link per missing key
    ctx.strokeStyle = '#c8d6da';
    ctx.lineWidth = Math.max(2, c * 0.07);
    ctx.beginPath();
    ctx.moveTo(cx - c * 0.34, cy - c * 0.02);
    ctx.quadraticCurveTo(cx, cy + c * 0.16, cx + c * 0.34, cy - c * 0.02);
    ctx.stroke();
    ctx.fillStyle = PALETTE.brassBright;
    ctx.beginPath();
    ctx.arc(cx, cy + c * 0.08, c * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  // label so the goal reads at a glance, even shrunk
  ctx.fillStyle = PALETTE.exitGlow;
  ctx.font = `bold ${Math.max(12, c * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(open ? 'EXIT OPEN' : 'EXIT', cx, cy - c * 0.62);
}

function drawHintPath(ctx, state, geo, now) {
  if (!state.hintPath || now > state.hintUntil) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 217, 119, 0.85)';
  ctx.lineWidth = Math.max(3, geo.cell * 0.14);
  ctx.setLineDash([geo.cell * 0.32, geo.cell * 0.22]);
  ctx.lineDashOffset = -now * geo.cell * 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  state.hintPath.forEach((cell, i) => {
    const px = geo.ox + (cell.x + 0.5) * geo.cell;
    const py = geo.oy + (cell.y + 0.5) * geo.cell;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
}

function drawKeeper(ctx, state, geo, now) {
  const p = state.player;
  const cx = geo.ox + p.x * geo.cell;
  const cy = geo.oy + p.y * geo.cell;
  const c = geo.cell;
  const bob = p.moving ? Math.sin(p.bob) * c * 0.045 : Math.sin(now * 2) * c * 0.02;

  // warm lantern light
  const flicker = 1 + Math.sin(now * 11) * 0.03 + Math.sin(now * 23) * 0.02;
  const lampR = c * PLAYER.lampRadius * flicker * (state.oil < 15 ? 0.72 : 1);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, lampR);
  glow.addColorStop(0, 'rgba(255, 196, 92, 0.34)');
  glow.addColorStop(0.55, 'rgba(255, 170, 70, 0.13)');
  glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, lampR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy + bob);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, c * 0.34 - bob, c * 0.30, c * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // cloak
  ctx.fillStyle = '#b8432f';
  ctx.beginPath();
  ctx.moveTo(0, -c * 0.42);
  ctx.quadraticCurveTo(c * 0.34, -c * 0.10, c * 0.30, c * 0.34);
  ctx.quadraticCurveTo(0, c * 0.46, -c * 0.30, c * 0.34);
  ctx.quadraticCurveTo(-c * 0.34, -c * 0.10, 0, -c * 0.42);
  ctx.fill();
  ctx.fillStyle = '#93331f';
  ctx.beginPath();
  ctx.moveTo(0, -c * 0.42);
  ctx.quadraticCurveTo(c * 0.20, -c * 0.05, c * 0.16, c * 0.36);
  ctx.quadraticCurveTo(0, c * 0.42, -c * 0.16, c * 0.36);
  ctx.quadraticCurveTo(-c * 0.20, -c * 0.05, 0, -c * 0.42);
  ctx.fill();
  // hood and face
  ctx.fillStyle = '#d4573d';
  ctx.beginPath();
  ctx.arc(0, -c * 0.30, c * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6cfa5';
  ctx.beginPath();
  ctx.arc(p.facing * c * 0.04, -c * 0.27, c * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1c12';
  ctx.beginPath();
  ctx.arc(p.facing * c * 0.09, -c * 0.29, c * 0.028, 0, Math.PI * 2);
  ctx.arc(p.facing * c * 0.01, -c * 0.29, c * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // the lantern, held out front
  const lx = p.facing * c * 0.38;
  const ly = c * 0.02 + Math.sin(now * 3.1) * c * 0.03;
  ctx.strokeStyle = '#5a3a1a';
  ctx.lineWidth = Math.max(2, c * 0.06);
  ctx.beginPath();
  ctx.moveTo(p.facing * c * 0.16, -c * 0.02);
  ctx.lineTo(lx, ly - c * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#3a2a16';
  roundRect(ctx, lx - c * 0.13, ly - c * 0.16, c * 0.26, c * 0.34, c * 0.06);
  ctx.fill();
  ctx.fillStyle = '#ffd977';
  roundRect(ctx, lx - c * 0.085, ly - c * 0.10, c * 0.17, c * 0.22, c * 0.04);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(lx, ly + c * 0.01, c * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFog(ctx, state, geo) {
  // Unexplored cells sink into dark water; their walls ghost through faintly so
  // the maze still reads as a maze, but only charted water is truly known.
  const { maze } = state;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (state.explored[cellIndex(maze, x, y)]) continue;
      const px = geo.ox + x * geo.cell;
      const py = geo.oy + y * geo.cell;
      ctx.fillStyle = PALETTE.fog;
      ctx.fillRect(px - 0.5, py - 0.5, geo.cell + 1, geo.cell + 1);
    }
  }
}

function drawParticles(ctx, state, geo) {
  for (const p of state.particles) {
    const alpha = 1 - p.age / p.life;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(geo.ox + p.x * geo.cell, geo.oy + p.y * geo.cell, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawChartPanel(ctx, state, now) {
  const x = VIEW.panelX;
  const y = VIEW.mazeY;
  const w = VIEW.panelW;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, 430, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText("Keeper's Chart", x + 18, y + 28);
  ctx.fillStyle = PALETTE.dimInk;
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('fills as you explore', x + 18, y + 52);

  // the minimap: only charted cells are drawn, so it visibly fills in
  const { maze } = state;
  const mapX = x + 18;
  const mapY = y + 70;
  const mapW = w - 36;
  const mapH = 252;
  ctx.fillStyle = '#041a24';
  roundRect(ctx, mapX - 6, mapY - 6, mapW + 12, mapH + 12, 8);
  ctx.fill();
  const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
  const ox = mapX + (mapW - cell * maze.cols) / 2;
  const oy = mapY + (mapH - cell * maze.rows) / 2;
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const idx = cellIndex(maze, cx, cy);
      if (!state.explored[idx]) continue;
      const px = ox + cx * cell;
      const py = oy + cy * cell;
      ctx.fillStyle = state.trail[idx] ? '#2b7d99' : '#175d75';
      ctx.fillRect(px, py, cell - 0.5, cell - 0.5);
      const walls = maze.cells[idx].walls;
      ctx.fillStyle = '#0a2e3e';
      const t = Math.max(1.2, cell * 0.22);
      if (walls.n) ctx.fillRect(px, py, cell, t);
      if (walls.s) ctx.fillRect(px, py + cell - t, cell, t);
      if (walls.w) ctx.fillRect(px, py, t, cell);
      if (walls.e) ctx.fillRect(px + cell - t, py, t, cell);
    }
  }
  // gate and keys appear on the chart once charted; the gate beacon always glimmers
  const gateX = ox + (maze.exit.x + 0.5) * cell;
  const gateY = oy + (maze.exit.y + 0.5) * cell;
  ctx.fillStyle = `rgba(255, 226, 122, ${0.55 + 0.4 * Math.sin(now * 2.6)})`;
  ctx.beginPath();
  ctx.arc(gateX, gateY, Math.max(3.5, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  for (const key of maze.keys) {
    if (key.taken || !state.explored[cellIndex(maze, key.x, key.y)]) continue;
    ctx.fillStyle = PALETTE.keyGold;
    ctx.beginPath();
    ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, Math.max(2.5, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // keeper marker
  const kx = ox + state.player.x * cell;
  const ky = oy + state.player.y * cell;
  ctx.fillStyle = '#ff7a5c';
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(kx, ky, Math.max(3.5, cell * 0.4), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const charted = Math.round(exploredShare(state) * 100);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`Charted ${charted}%`, x + 18, y + 356);
  ctx.fillStyle = PALETTE.dimInk;
  ctx.font = '15px Georgia, serif';
  const need = maze.keys.length - state.keysHeld;
  ctx.fillText(need > 0 ? `Goal: ${need} brass key(s), then the gate` : 'Goal: reach the open gate!', x + 18, y + 384);
  ctx.fillText('WASD / arrows · click to walk', x + 18, y + 408);
}

function drawMessage(ctx, state) {
  if (!state.message || state.totalTime > state.messageUntil) return;
  ctx.font = 'italic 19px Georgia, serif';
  const w = ctx.measureText(state.message).width + 44;
  const x = VIEW.mazeX + (VIEW.mazeW - w) / 2;
  const y = VIEW.height - 52;
  ctx.fillStyle = 'rgba(4, 24, 34, 0.88)';
  roundRect(ctx, x, y, w, 38, 19);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, VIEW.mazeX + VIEW.mazeW / 2, y + 20);
}

function overlayCard(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(2, 12, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 620;
  const h = 120 + lines.length * 34 + 70;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(7, 34, 47, 0.96)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(title, VIEW.width / 2, y + 58);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '20px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 118 + i * 34));
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(footer, VIEW.width / 2, y + h - 38);
}

function drawOverlay(ctx, state) {
  if (state.phase === PHASE.title) {
    overlayCard(ctx, 'Lantern Keeper', [
      'The lighthouse drowned, but its maze still glows below.',
      'Carry your lantern through the sunken corridors:',
      'gather every brass key, chart the dark water,',
      'and reach the shining gate before your oil runs dry.',
      '',
      'WASD / arrow keys move · click a corridor to walk there',
      'H for a compass hint · P pauses · R restarts',
    ], 'Press Enter or “Begin the Descent”');
  } else if (state.phase === PHASE.cleared && state.clearStats) {
    const s = state.clearStats;
    overlayCard(ctx, `Depth ${s.level} Cleared!`, [
      `Time ${formatTime(s.time)}   ·   Steps ${s.steps} (par ${s.parSteps})`,
      `Oil to spare ${s.oilLeft}s  →  time bonus +${s.timeBonus}`,
      s.stepPenalty < 0 ? `Wandering cost ${s.stepPenalty}` : 'A clean route, no wandering cost',
      `Charted ${s.charted}% of the maze`,
      `Score ${s.score}`,
    ], 'Press Enter to descend deeper');
  } else if (state.phase === PHASE.dark) {
    overlayCard(ctx, 'The Lamp Went Dark', [
      `Depth ${state.level} swallowed the light at ${formatTime(state.levelTime)},`,
      `${state.levelSteps} steps in, ${Math.round(exploredShare(state) * 100)}% charted.`,
      'Grab oil flasks on the way — wrong turns burn light.',
      `Score ${state.score}`,
    ], 'Press Enter to relight and retry this depth');
  } else if (state.phase === PHASE.paused) {
    overlayCard(ctx, 'Paused', ['The water holds its breath.'], 'Press P or Enter to continue');
  }
}

export function draw(ctx, state, now) {
  drawBackdrop(ctx);
  if (!state.maze) return;
  const geo = mazeGeometry(state.maze);

  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 5, (Math.random() - 0.5) * state.shake * 5);
  }
  // maze panel frame
  ctx.fillStyle = '#05202d';
  roundRect(ctx, VIEW.mazeX - 10, VIEW.mazeY - 10, VIEW.mazeW + 20, VIEW.mazeH + 20, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawFloors(ctx, state, geo);
  drawHintPath(ctx, state, geo, now);
  drawWalls(ctx, state, geo);

  const pulse = now * 2.2;
  const charted = (item) => state.explored[cellIndex(state.maze, item.x, item.y)];
  for (const star of state.maze.stars) {
    if (!star.taken && charted(star)) drawStar(ctx, geo.ox + (star.x + 0.5) * geo.cell, geo.oy + (star.y + 0.5) * geo.cell, geo.cell * 0.8, pulse);
  }
  for (const flask of state.maze.flasks) {
    if (!flask.taken && charted(flask)) drawFlask(ctx, geo.ox + (flask.x + 0.5) * geo.cell, geo.oy + (flask.y + 0.5) * geo.cell, geo.cell * 0.85);
  }
  for (const key of state.maze.keys) {
    if (!key.taken && charted(key)) drawKey(ctx, geo.ox + (key.x + 0.5) * geo.cell, geo.oy + (key.y + 0.5) * geo.cell, geo.cell * 0.85, pulse);
  }

  drawFog(ctx, state, geo);
  drawExitGate(ctx, state, geo, now); // beacon shines through the fog
  drawKeeper(ctx, state, geo, now);
  drawParticles(ctx, state, geo);
  ctx.restore();

  drawHud(ctx, state);
  drawChartPanel(ctx, state, now);
  drawMessage(ctx, state);
  drawOverlay(ctx, state);
}
