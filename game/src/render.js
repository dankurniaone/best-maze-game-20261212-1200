// Tumblewick rendering: oak planks, walnut walls with brass caps,
// a glowing exit cup, and a minimap that fills as the marble rolls.

import { MARBLE_R } from './physics.js';

const OAK_A = '#ecc887';
const OAK_B = '#e2b671';
const WALNUT = '#4a2f18';
const WALNUT_TOP = '#6b4423';
const BRASS = '#e8b45a';
const TEAL = '#2fe8c8';

export function boardGeometry(board, size) {
  const cell = Math.floor((size - 36) / Math.max(board.w, board.h));
  const ox = Math.round((size - cell * board.w) / 2);
  const oy = Math.round((size - cell * board.h) / 2);
  return { cell, ox, oy };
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

function drawStar(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawBoard(ctx, view) {
  const { board, ball, tilt, time } = view;
  const size = ctx.canvas.width;
  const { cell, ox, oy } = boardGeometry(board, size);
  const px = (x) => ox + x * cell;
  const py = (y) => oy + y * cell;

  ctx.save();
  if (view.shake > 0) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  }

  // Table and board frame, leaning a touch toward the tilt.
  ctx.fillStyle = '#241a10';
  ctx.fillRect(-20, -20, size + 40, size + 40);
  const lean = 7;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, ox - 16 + tilt.x * lean, oy - 8 + tilt.y * lean + 10,
    cell * board.w + 32, cell * board.h + 32, 20);
  ctx.fill();
  const frame = ctx.createLinearGradient(0, oy, 0, oy + cell * board.h);
  frame.addColorStop(0, '#8a5f30');
  frame.addColorStop(1, '#6b4423');
  ctx.fillStyle = frame;
  roundRect(ctx, ox - 16, oy - 16, cell * board.w + 32, cell * board.h + 32, 20);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Oak floor planks.
  for (let y = 0; y < board.h; y++) {
    for (let x = 0; x < board.w; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? OAK_A : OAK_B;
      ctx.fillRect(px(x), py(y), cell, cell);
    }
  }
  ctx.strokeStyle = 'rgba(107,68,35,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= board.w; x++) {
    ctx.beginPath(); ctx.moveTo(px(x), py(0)); ctx.lineTo(px(x), py(board.h)); ctx.stroke();
  }
  for (let y = 0; y <= board.h; y++) {
    ctx.beginPath(); ctx.moveTo(px(0), py(y)); ctx.lineTo(px(board.w), py(y)); ctx.stroke();
  }

  // Slick slate patches.
  for (const key of board.slate) {
    const [x, y] = key.split(',').map(Number);
    const g = ctx.createLinearGradient(px(x), py(y), px(x + 1), py(y + 1));
    g.addColorStop(0, '#7d93a8');
    g.addColorStop(0.5, '#a8c2d8');
    g.addColorStop(1, '#6d849c');
    ctx.fillStyle = g;
    roundRect(ctx, px(x) + 2, py(y) + 2, cell - 4, cell - 4, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(x) + cell * 0.22, py(y) + cell * 0.72);
    ctx.lineTo(px(x) + cell * 0.55, py(y) + cell * 0.3);
    ctx.stroke();
  }

  // Start pad and checkpoint flag.
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.beginPath();
  ctx.arc(px(board.start.x), py(board.start.y), cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.font = `bold ${Math.round(cell * 0.4)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', px(board.start.x), py(board.start.y) + 1);
  if (board.checkpoint) {
    const cx = px(board.checkpoint.x);
    const cy = py(board.checkpoint.y);
    ctx.strokeStyle = '#5a3d1e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy + cell * 0.3); ctx.lineTo(cx, cy - cell * 0.34); ctx.stroke();
    ctx.fillStyle = view.checkpointLit ? TEAL : '#b8a888';
    ctx.beginPath();
    ctx.moveTo(cx, cy - cell * 0.34);
    ctx.lineTo(cx + cell * 0.34, cy - cell * 0.2);
    ctx.lineTo(cx, cy - cell * 0.06);
    ctx.closePath(); ctx.fill();
  }

  // Holes: black wells with a worn rim.
  for (const hole of board.holes) {
    const hx = px(hole.x);
    const hy = py(hole.y);
    const r = cell * 0.36;
    ctx.fillStyle = '#8a5f30';
    ctx.beginPath(); ctx.arc(hx, hy, r + 3, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(hx, hy, r * 0.15, hx, hy, r);
    g.addColorStop(0, '#000000');
    g.addColorStop(0.8, '#120b05');
    g.addColorStop(1, '#3a2a1c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.fill();
  }

  // Brass buttons.
  for (const btn of board.buttons) {
    const bx = px(btn.x);
    const by = py(btn.y);
    const r = cell * 0.3;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = btn.pressed ? '#8a5f1e' : BRASS;
    roundRect(ctx, -r, -r, r * 2, r * 2, 5);
    ctx.fill();
    ctx.strokeStyle = '#5a3d1e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    if (!btn.pressed) {
      ctx.fillStyle = 'rgba(255,243,214,0.9)';
      ctx.beginPath(); ctx.arc(bx, by, cell * 0.09, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Stars, gently bobbing.
  for (const star of board.stars) {
    if (star.taken) continue;
    const bob = Math.sin(time * 3 + star.x * 2) * cell * 0.04;
    ctx.save();
    ctx.shadowColor = 'rgba(255,207,94,0.9)';
    ctx.shadowBlur = 14;
    drawStar(ctx, px(star.x), py(star.y) + bob, cell * 0.3, '#ffcf5e');
    ctx.restore();
    ctx.strokeStyle = '#a8731c';
    ctx.lineWidth = 1.5;
    drawStar(ctx, px(star.x), py(star.y) + bob, cell * 0.3, 'rgba(0,0,0,0)');
    ctx.stroke();
  }

  // Walnut walls with brass caps.
  for (const key of board.walls) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRect(ctx, px(x) + 2, py(y) + 5, cell - 2, cell - 2, 7);
    ctx.fill();
    ctx.fillStyle = WALNUT;
    roundRect(ctx, px(x) + 1, py(y) + 1, cell - 2, cell - 2, 7);
    ctx.fill();
    ctx.fillStyle = WALNUT_TOP;
    roundRect(ctx, px(x) + 4, py(y) + 3, cell - 8, cell * 0.52, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,180,90,0.85)';
    ctx.fillRect(px(x) + 5, py(y) + 3, cell - 10, 3);
  }

  // Brass gates, sliding sideways as they open.
  for (const gate of board.gates) {
    const gx = px(gate.x) + gate.open * cell * 0.92;
    const gy = py(gate.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, gx + 2, gy + 5, cell - 2, cell - 2, 6);
    ctx.fill();
    const g = ctx.createLinearGradient(gx, gy, gx, gy + cell);
    g.addColorStop(0, '#f0c06a');
    g.addColorStop(1, '#b57f26');
    ctx.fillStyle = g;
    roundRect(ctx, gx + 1, gy + 1, cell - 2, cell - 2, 6);
    ctx.fill();
    ctx.strokeStyle = '#5a3d1e';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (cell * i) / 4, gy + 5);
      ctx.lineTo(gx + (cell * i) / 4, gy + cell - 5);
      ctx.stroke();
    }
  }

  // Exit cup: teal glow, brass ring, little flag. Findable at a glance.
  const ex = px(board.exit.x);
  const ey = py(board.exit.y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  const glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, cell * (1.1 + pulse * 0.35));
  glow.addColorStop(0, 'rgba(47,232,200,0.75)');
  glow.addColorStop(1, 'rgba(47,232,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ex, ey, cell * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0d3d34';
  ctx.beginPath(); ctx.arc(ex, ey, cell * 0.38, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(ex, ey, cell * 0.38, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ex, ey, cell * (0.46 + pulse * 0.05), 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#f3e5c8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex, ey - cell * 0.72); ctx.stroke();
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(ex, ey - cell * 0.72);
  ctx.lineTo(ex + cell * 0.42, ey - cell * 0.58);
  ctx.lineTo(ex, ey - cell * 0.44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0d3d34';
  ctx.font = `bold ${Math.round(cell * 0.34)}px Georgia, serif`;
  ctx.strokeStyle = 'rgba(13,61,52,0.9)'; ctx.lineWidth = 4;
  ctx.strokeText('EXIT', ex, ey - cell * 0.98);
  ctx.fillStyle = '#2fe8c8';
  ctx.fillText('EXIT', ex, ey - cell * 0.98);

  // Marble trail.
  if (view.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,243,214,0.55)';
    ctx.lineWidth = cell * 0.22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.trail.forEach((p, i) => {
      if (i === 0) ctx.moveTo(px(p.x), py(p.y));
      else ctx.lineTo(px(p.x), py(p.y));
    });
    ctx.stroke();
  }

  // The brass marble.
  const shrink = view.falling > 0 ? Math.max(0.05, 1 - view.falling) : 1;
  const mr = MARBLE_R * cell * shrink;
  const mx = px(ball.x);
  const my = py(ball.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(mx + 3, my + mr * 0.75, mr * 0.95, mr * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  const mg = ctx.createRadialGradient(mx - mr * 0.4, my - mr * 0.45, mr * 0.15, mx, my, mr);
  mg.addColorStop(0, '#fff3d6');
  mg.addColorStop(0.35, '#f0c06a');
  mg.addColorStop(0.8, '#b57f26');
  mg.addColorStop(1, '#7a5216');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a3d1e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,214,0.95)';
  ctx.lineWidth = Math.max(2, mr * 0.14);
  ctx.beginPath();
  ctx.arc(mx, my, mr * 0.82, Math.PI * 0.95, Math.PI * 1.55);
  ctx.stroke();
  // Rolling mark so spin reads.
  const a = ball.spin * 2.2;
  ctx.fillStyle = 'rgba(90,61,30,0.8)';
  ctx.beginPath();
  ctx.arc(mx + Math.cos(a) * mr * 0.55, my + Math.sin(a) * mr * 0.55, mr * 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Particles and floating labels.
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = `bold ${Math.round(cell * 0.52)}px Georgia, serif`;
  for (const f of view.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(20,12,5,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, px(f.x), py(f.y));
    ctx.fillText(f.text, px(f.x), py(f.y));
  }
  ctx.globalAlpha = 1;

  // Tilt meter: a bubble that drifts to the low side.
  const tx = ox + cell * board.w - 34;
  const ty = oy + 34;
  ctx.fillStyle = 'rgba(20,12,5,0.55)';
  ctx.beginPath(); ctx.arc(tx, ty, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.arc(tx + tilt.x * 15, ty + tilt.y * 15, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Minimap: dark until rolled over, then oak cells and walnut walls,
// with the exit cup and the marble always marked.
export function drawMinimap(ctx, board, visited, ball) {
  const size = ctx.canvas.width;
  const cell = size / Math.max(board.w, board.h);
  const ox = (size - cell * board.w) / 2;
  const oy = (size - cell * board.h) / 2;
  ctx.fillStyle = '#120b05';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < board.h; y++) {
    for (let x = 0; x < board.w; x++) {
      const key = x + ',' + y;
      if (!visited.has(key)) continue;
      ctx.fillStyle = board.walls.has(key) ? '#6b4423' : '#d9ab6d';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  for (const star of board.stars) {
    if (star.taken) continue;
    if (!visited.has(Math.floor(star.x) + ',' + Math.floor(star.y))) continue;
    drawStar(ctx, ox + star.x * cell, oy + star.y * cell, cell * 0.42, '#ffcf5e');
  }
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ox + board.exit.x * cell, oy + board.exit.y * cell, cell * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  drawStar(ctx, ox + board.exit.x * cell, oy + board.exit.y * cell, cell * 0.4, TEAL);
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = '#5a3d1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + ball.x * cell, oy + ball.y * cell, Math.max(4, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
