// TURNVAULT rendering: the whole vault on one canvas, rotated so gravity
// always points down the screen. Brass and plum, big shapes, labels a
// judge can read at thumbnail size: exit door, key, sigils, the map
// filling in, the gravity dial, timer and counters.

import { GRAVITY } from './levels.js';
import { formatTime, mappedPercent } from './engine.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const MAZE_CX = 472;
const MAZE_CY = 416;
const MAZE_W = 924;
const MAZE_H = 632;

const INK = '#f3e7cf';
const GOLD = '#f2b33d';
const TEAL = '#2fd4c4';
const PLUM = '#241733';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx, time) {
  const grad = ctx.createRadialGradient(472, 420, 80, 472, 420, 780);
  grad.addColorStop(0, '#33204d');
  grad.addColorStop(1, '#1a1026');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // slow gears behind the vault walls
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#c99a4a';
  const gears = [[120, 150, 92], [830, 120, 64], [860, 700, 110], [90, 690, 70]];
  for (let i = 0; i < gears.length; i++) {
    const [gx, gy, gr] = gears[i];
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(time * 0.05 * (i % 2 ? -1 : 1) + i);
    for (let t = 0; t < 8; t++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(gr * 0.72, -gr * 0.13, gr * 0.34, gr * 0.26);
    }
    ctx.beginPath();
    ctx.arc(0, 0, gr * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(0, 0, gr * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
  ctx.restore();
}

function drawWall(ctx, x, y, s) {
  ctx.fillStyle = '#7a4a21';
  roundRect(ctx, x + 1, y + 1, s - 2, s - 2, s * 0.16);
  ctx.fill();
  ctx.fillStyle = '#9c6228';
  roundRect(ctx, x + 3, y + 3, s - 6, s * 0.42, s * 0.13);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,140,0.85)';
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s / 2, Math.max(1.6, s * 0.055), 0, Math.PI * 2);
  ctx.fill();
}

function drawSpikes(ctx, x, y, s, gdir) {
  const g = GRAVITY[gdir];
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  ctx.rotate(Math.atan2(g.y, g.x) - Math.PI / 2);
  ctx.fillStyle = '#d8dee9';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s * 0.3 - s * 0.13, s * 0.42);
    ctx.lineTo(i * s * 0.3, -s * 0.34);
    ctx.lineTo(i * s * 0.3 + s * 0.13, s * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#8d97ab';
  ctx.fillRect(-s * 0.48, s * 0.36, s * 0.96, s * 0.12);
  ctx.restore();
}

function drawExit(ctx, x, y, s, hasKey, time) {
  const cx = x + s / 2;
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  ctx.save();
  ctx.shadowColor = GOLD;
  ctx.shadowBlur = hasKey ? 26 * pulse : 10;
  ctx.fillStyle = hasKey ? '#ffcf5e' : '#b98a3e';
  roundRect(ctx, x + s * 0.14, y + s * 0.04, s * 0.72, s * 0.96, s * 0.3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#5e3c10';
  roundRect(ctx, x + s * 0.26, y + s * 0.16, s * 0.48, s * 0.84, s * 0.2);
  ctx.fill();
  ctx.fillStyle = hasKey ? '#ffe9a8' : '#8a6a2f';
  ctx.beginPath();
  ctx.arc(cx, y + s * 0.52, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - s * 0.045, y + s * 0.52, s * 0.09, s * 0.2);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold ' + Math.max(11, s * 0.3) + 'px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, y - s * 0.12);
  ctx.restore();
}

function drawKey(ctx, x, y, s, time) {
  const cx = x + s / 2;
  const cy = y + s / 2 + Math.sin(time * 2.6) * s * 0.07;
  ctx.save();
  ctx.shadowColor = GOLD;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#ffd25e';
  ctx.lineWidth = Math.max(3, s * 0.11);
  ctx.beginPath();
  ctx.arc(cx - s * 0.16, cy, s * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.02, cy);
  ctx.lineTo(cx + s * 0.34, cy);
  ctx.moveTo(cx + s * 0.2, cy);
  ctx.lineTo(cx + s * 0.2, cy + s * 0.16);
  ctx.moveTo(cx + s * 0.34, cy);
  ctx.lineTo(cx + s * 0.34, cy + s * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawSigil(ctx, x, y, s, time) {
  const cx = x + s / 2;
  const cy = y + s / 2 + Math.sin(time * 3.2 + x) * s * 0.06;
  ctx.save();
  ctx.shadowColor = TEAL;
  ctx.shadowBlur = 15;
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.3);
  ctx.lineTo(cx + s * 0.2, cy);
  ctx.lineTo(cx, cy + s * 0.3);
  ctx.lineTo(cx - s * 0.2, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9fffa';
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBars(ctx, x, y, s, openAmount, color) {
  ctx.save();
  ctx.fillStyle = color;
  const lift = openAmount * s * 0.82;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(x + s * (0.12 + i * 0.22), y - lift, s * 0.1, s);
  }
  ctx.fillRect(x + s * 0.04, y + s * 0.18 - lift, s * 0.92, s * 0.1);
  ctx.fillRect(x + s * 0.04, y + s * 0.68 - lift, s * 0.92, s * 0.1);
  ctx.restore();
}

function drawCrate(ctx, x, y, s) {
  ctx.fillStyle = '#a9713a';
  roundRect(ctx, x + 2, y + 2, s - 4, s - 4, 4);
  ctx.fill();
  ctx.strokeStyle = '#6e451c';
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.strokeRect(x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.8);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.1, y + s * 0.1);
  ctx.lineTo(x + s * 0.9, y + s * 0.9);
  ctx.moveTo(x + s * 0.9, y + s * 0.1);
  ctx.lineTo(x + s * 0.1, y + s * 0.9);
  ctx.stroke();
}

function drawKeeper(ctx, run, s, time) {
  const x = run.px * s;
  const y = run.py * s;
  const g = GRAVITY[run.gdir];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(g.y, g.x) - Math.PI / 2);
  const bob = run.grounded ? Math.sin(time * 9) * s * 0.02 : 0;
  ctx.translate(0, bob);
  // scarf trailing against gravity
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.12);
  ctx.quadraticCurveTo(-s * 0.55 * run.facing, -s * 0.42, -s * 0.72 * run.facing, -s * 0.1);
  ctx.quadraticCurveTo(-s * 0.4 * run.facing, -s * 0.02, -s * 0.08, s * 0.04);
  ctx.closePath();
  ctx.fill();
  // brass body
  ctx.fillStyle = '#e8a83e';
  roundRect(ctx, -s * 0.26, -s * 0.3, s * 0.52, s * 0.58, s * 0.2);
  ctx.fill();
  ctx.fillStyle = '#c47f22';
  roundRect(ctx, -s * 0.26, s * 0.08, s * 0.52, s * 0.2, s * 0.1);
  ctx.fill();
  // glass dome head with one bright eye
  ctx.fillStyle = '#bfe9e2';
  ctx.beginPath();
  ctx.arc(0, -s * 0.34, s * 0.24, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#173a3a';
  ctx.beginPath();
  ctx.arc(s * 0.08 * run.facing, -s * 0.4, s * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s * 0.11 * run.facing, -s * 0.44, s * 0.03, 0, Math.PI * 2);
  ctx.fill();
  // feet
  ctx.fillStyle = '#5e3c10';
  ctx.fillRect(-s * 0.24, s * 0.26, s * 0.18, s * 0.12);
  ctx.fillRect(s * 0.06, s * 0.26, s * 0.18, s * 0.12);
  ctx.restore();
}

function drawVault(ctx, run, time) {
  const v = run.vault;
  const cos = Math.abs(Math.cos(run.angle));
  const sin = Math.abs(Math.sin(run.angle));
  const extentW = v.w * cos + v.h * sin;
  const extentH = v.w * sin + v.h * cos;
  const s = Math.min(MAZE_W / extentW, MAZE_H / extentH);
  ctx.save();
  ctx.translate(MAZE_CX, MAZE_CY);
  ctx.rotate(run.angle);
  ctx.translate(-v.w * s / 2, -v.h * s / 2);
  // floor
  for (let y = 0; y < v.h; y++) {
    for (let x = 0; x < v.w; x++) {
      if (v.walls.has(x + ',' + y)) continue;
      ctx.fillStyle = (x + y) % 2 ? '#3d2860' : '#46306c';
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
  // plates under everything else
  for (const p of v.plates) {
    const pressed = run.platePressed;
    ctx.fillStyle = pressed ? TEAL : '#8a6a2f';
    ctx.beginPath();
    ctx.ellipse(p.x * s + s / 2, p.y * s + s * 0.78, s * 0.36, s * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold ' + Math.max(10, s * 0.24) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PLATE', p.x * s + s / 2, p.y * s + s * 0.34);
  }
  for (const key of v.spikes) {
    const [x, y] = key.split(',').map(Number);
    drawSpikes(ctx, x * s, y * s, s, run.gdir);
  }
  for (const sigil of v.sigils) {
    if (!sigil.taken) drawSigil(ctx, sigil.x * s, sigil.y * s, s, time);
  }
  if (!run.hasKey && v.brassKey) drawKey(ctx, v.brassKey.x * s, v.brassKey.y * s, s, time);
  drawExit(ctx, v.exit.x * s, v.exit.y * s, s, run.hasKey, time);
  if (v.gate) drawBars(ctx, v.gate.x * s, v.gate.y * s, s, run.gateOpen ? 1 : 0, '#c9a24d');
  for (const p of v.portcullis) {
    drawBars(ctx, p.x * s, p.y * s, s, run.platePressed ? 1 : 0, '#9fb4c9');
  }
  for (const crate of v.crates) drawCrate(ctx, crate.fx * s, crate.fy * s, s);
  for (let y = 0; y < v.h; y++) {
    for (let x = 0; x < v.w; x++) {
      if (v.walls.has(x + ',' + y)) drawWall(ctx, x * s, y * s, s);
    }
  }
  drawKeeper(ctx, run, s, time);
  ctx.restore();
  // frame
  ctx.strokeStyle = 'rgba(201,162,77,0.55)';
  ctx.lineWidth = 3;
  roundRect(ctx, MAZE_CX - MAZE_W / 2 - 8, MAZE_CY - MAZE_H / 2 - 8, MAZE_W + 16, MAZE_H + 16, 16);
  ctx.stroke();
}

function drawHud(ctx, run, vaultCount) {
  ctx.fillStyle = 'rgba(23,16,31,0.88)';
  ctx.fillRect(0, 0, VIEW_W, 78);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('TURNVAULT', 22, 50);
  ctx.fillStyle = INK;
  ctx.font = '20px Georgia, serif';
  ctx.fillText('Vault ' + (run.vault.index + 1) + '/' + vaultCount + ' · ' + run.vault.name, 252, 49);
  ctx.textAlign = 'right';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(formatTime(run.totals.time), 1256, 50);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#cbb98f';
  ctx.fillText('TIME', 1256, 70);
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillStyle = INK;
  const keyLabel = run.hasKey ? 'KEY ✓' : 'KEY —';
  ctx.fillText(keyLabel + '   SIGILS ' + run.totals.sigils
    + '   TURNS ' + run.totals.flips + '   FALLS ' + run.totals.falls, 640, 49);
}

function drawSidePanel(ctx, run) {
  const x = 962;
  const w = 296;
  ctx.fillStyle = 'rgba(23,16,31,0.82)';
  roundRect(ctx, x, 94, w, 690, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,77,0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, 94, w, 690, 14);
  ctx.stroke();

  // map that fills as you go
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — fills as you go', x + 18, 128);
  const v = run.vault;
  const cell = Math.min((w - 36) / v.w, 196 / v.h);
  const mapX = x + (w - cell * v.w) / 2;
  const mapY = 142;
  for (let cy = 0; cy < v.h; cy++) {
    for (let cx = 0; cx < v.w; cx++) {
      const seen = run.visited.has(cx + ',' + cy);
      if (!seen) ctx.fillStyle = '#1c1229';
      else if (v.walls.has(cx + ',' + cy)) ctx.fillStyle = '#6e451c';
      else ctx.fillStyle = '#e8d9b0';
      ctx.fillRect(mapX + cx * cell, mapY + cy * cell, cell - 0.5, cell - 0.5);
    }
  }
  if (run.visited.has(v.exit.x + ',' + v.exit.y)) {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(mapX + (v.exit.x + 0.5) * cell, mapY + (v.exit.y + 0.5) * cell, cell * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(mapX + run.px * cell, mapY + run.py * cell, Math.max(3.4, cell * 0.4), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Mapped ' + mappedPercent(run) + '% of this vault', x + 18, mapY + cell * v.h + 28);

  // gravity dial
  const dialY = mapY + cell * v.h + 118;
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('GRAVITY', x + 18, dialY - 62);
  const cx = x + 74;
  const cy = dialY + 6;
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(run.angle);
  ctx.fillStyle = '#cbb98f';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -32);
  ctx.fillText('S', 0, 42);
  ctx.fillText('W', -36, 5);
  ctx.fillText('E', 36, 5);
  ctx.restore();
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 34);
  ctx.lineTo(cx - 13, cy + 8);
  ctx.lineTo(cx + 13, cy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - 5, cy - 30, 10, 40);
  ctx.fillStyle = INK;
  ctx.font = 'bold 23px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(GRAVITY[run.gdir].label, x + 140, cy - 2);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#cbb98f';
  ctx.fillText('the vault turns with it', x + 140, cy + 22);

  // objective + controls
  const objY = dialY + 96;
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(run.hasKey ? 'Reach the golden EXIT' : 'Find the brass KEY', x + 18, objY);
  ctx.fillStyle = INK;
  ctx.font = '17px Georgia, serif';
  const lines = [
    'A / D — walk the floor',
    'W / Space — jump',
    'Q / E — turn gravity 90°',
    'Click sides — turn too',
    'R — restart vault · M — mute',
    '',
    'Spikes cost +5s and a fall.',
    'Sigils are optional. Counted.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 18, objY + 30 + i * 24));
}

function drawHint(ctx, run) {
  ctx.fillStyle = 'rgba(23,16,31,0.85)';
  roundRect(ctx, 22, 742, 900, 44, 10);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(run.vault.hint, 40, 771);
}

export function drawGame(ctx, run, vaultCount, time, overlay) {
  drawBackdrop(ctx, time);
  drawVault(ctx, run, time);
  drawHud(ctx, run, vaultCount);
  drawSidePanel(ctx, run);
  drawHint(ctx, run);
  if (run.deadFlash > 0) {
    ctx.fillStyle = 'rgba(228,60,40,' + Math.min(0.4, run.deadFlash) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (overlay) overlay(ctx);
}

export function drawWinOverlay(ctx, totals, grade) {
  ctx.fillStyle = 'rgba(18,10,26,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(36,23,51,0.97)';
  roundRect(ctx, 290, 150, 700, 500, 22);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  roundRect(ctx, 290, 150, 700, 500, 22);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('OUT OF THE TURNVAULT', 640, 238);
  ctx.fillStyle = INK;
  ctx.font = '24px Georgia, serif';
  ctx.fillText('Six vaults, every wall a floor in waiting.', 640, 282);
  ctx.font = 'bold 30px Georgia, serif';
  const rows = [
    'Time  ' + formatTime(totals.time),
    'Gravity turns  ' + totals.flips,
    'Falls  ' + totals.falls,
    'Sigils  ' + totals.sigils + ' / 18',
    'Distance walked  ' + Math.round(totals.distance) + ' cells',
  ];
  rows.forEach((row, i) => ctx.fillText(row, 640, 348 + i * 46));
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(grade, 640, 596);
  ctx.fillStyle = '#cbb98f';
  ctx.font = '19px Georgia, serif';
  ctx.fillText('Press Enter to run the vaults again', 640, 632);
}

export function drawStartOverlay(ctx) {
  ctx.fillStyle = 'rgba(18,10,26,0.55)';
  ctx.fillRect(0, 78, 944, VIEW_H - 78);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('TURNVAULT', 472, 330);
  ctx.fillStyle = INK;
  ctx.font = '25px Georgia, serif';
  ctx.fillText('A maze where gravity turns. Q and E rotate the world;', 472, 382);
  ctx.fillText('every ceiling is a floor that has not happened yet.', 472, 416);
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = TEAL;
  ctx.fillText('Press any key to enter Vault 1', 472, 478);
}
