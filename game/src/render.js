// Floodline rendering: the vault scene and the map that fills as you run.
// Warm sandstone floors, slate walls, a teal tide with a foaming surface,
// brass machinery, and a gold door at the top that you can find at a glance.

import { isWall, key } from './levels.js';

const particles = [];

export function spawnParticles(type, x, y) {
  const conf = {
    splash: { n: 16, color: '#bff3ff', speed: 2.4, life: 0.55, size: 3 },
    key: { n: 22, color: '#ffd75e', speed: 2.0, life: 0.8, size: 3.4 },
    pearl: { n: 18, color: '#ffe9f4', speed: 1.7, life: 0.75, size: 3.2 },
    gate: { n: 26, color: '#e8b64c', speed: 2.6, life: 0.8, size: 3.4 },
    crank: { n: 34, color: '#9fe8ff', speed: 3.4, life: 0.9, size: 3.6 },
    checkpoint: { n: 20, color: '#ffb35e', speed: 1.6, life: 0.9, size: 3.2 },
    drown: { n: 40, color: '#c8f4ff', speed: 3.2, life: 1.0, size: 4 },
    win: { n: 70, color: '#ffd75e', speed: 4.2, life: 1.4, size: 4 },
  }[type] || { n: 10, color: '#ffffff', speed: 2, life: 0.6, size: 3 };
  for (let i = 0; i < conf.n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = conf.speed * (0.35 + Math.random() * 0.85);
    particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.1,
      life: conf.life * (0.6 + Math.random() * 0.7), age: 0,
      color: conf.color, size: conf.size * (0.6 + Math.random() * 0.8),
    });
  }
}

function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.vy += 5.5 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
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

function drawFloorAndWalls(ctx, run, cell, t) {
  const { level } = run;
  for (let y = 0; y < level.size; y++) for (let x = 0; x < level.size; x++) {
    const px = x * cell, py = y * cell;
    if (isWall(level, x, y)) {
      ctx.fillStyle = '#16293c';
      ctx.fillRect(px, py, cell, cell);
      const g = ctx.createLinearGradient(px, py, px, py + cell);
      g.addColorStop(0, '#46667f');
      g.addColorStop(0.22, '#314d66');
      g.addColorStop(1, '#22384e');
      ctx.fillStyle = g;
      roundRect(ctx, px + 1.5, py + 1.5, cell - 3, cell - 3, Math.min(7, cell * 0.16));
      ctx.fill();
      ctx.fillStyle = 'rgba(205,235,250,0.28)';
      roundRect(ctx, px + 3, py + 2.5, cell - 6, Math.max(3, cell * 0.13), 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(8,18,28,0.35)';
      ctx.fillRect(px + 3, py + cell - Math.max(3, cell * 0.11), cell - 6, Math.max(2, cell * 0.07));
      if ((x * 7 + y * 13) % 5 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.beginPath();
        ctx.arc(px + cell * 0.3, py + cell * 0.62, cell * 0.07, 0, 7);
        ctx.arc(px + cell * 0.68, py + cell * 0.42, cell * 0.05, 0, 7);
        ctx.fill();
      }
    } else {
      const seen = run.visited.has(key(x, y));
      ctx.fillStyle = (x + y) % 2 === 0
        ? (seen ? '#f4e2b2' : '#e8d49f')
        : (seen ? '#eed69f' : '#e0c68f');
      ctx.fillRect(px, py, cell, cell);
      ctx.strokeStyle = 'rgba(146,110,52,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      // Soft shadow where floor meets a wall, so corridors carve in.
      ctx.fillStyle = 'rgba(90,64,24,0.20)';
      if (isWall(level, x, y - 1)) ctx.fillRect(px, py, cell, cell * 0.14);
      if (isWall(level, x - 1, y)) ctx.fillRect(px, py, cell * 0.11, cell);
      if ((x * 11 + y * 7) % 6 === 0) {
        ctx.fillStyle = 'rgba(146,110,52,0.25)';
        ctx.beginPath();
        ctx.arc(px + cell * 0.72, py + cell * 0.7, 1.8, 0, 7);
        ctx.arc(px + cell * 0.3, py + cell * 0.34, 1.4, 0, 7);
        ctx.fill();
      }
    }
  }
}

function drawExitDoor(ctx, run, cell, t) {
  const [ex, ey] = run.level.exit;
  const cx = (ex + 0.5) * cell, base = (ey + 1) * cell;
  const w = cell * 1.02, h = cell * 1.46;
  const pulse = 0.75 + Math.sin(t * 3.2) * 0.25;
  const glow = ctx.createRadialGradient(cx, base - h * 0.55, 4, cx, base - h * 0.55, cell * 2.1);
  glow.addColorStop(0, `rgba(255,205,84,${0.5 * pulse})`);
  glow.addColorStop(1, 'rgba(255,205,84,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cell * 2.1, base - h - cell, cell * 4.2, h + cell * 2);
  // Arch frame and door leaf.
  ctx.fillStyle = '#8a5a1e';
  roundRect(ctx, cx - w / 2 - 4, base - h - 4, w + 8, h + 4, w * 0.52);
  ctx.fill();
  const dg = ctx.createLinearGradient(cx, base - h, cx, base);
  dg.addColorStop(0, '#ffdf8a');
  dg.addColorStop(0.55, '#f5b93f');
  dg.addColorStop(1, '#d98a1f');
  ctx.fillStyle = dg;
  roundRect(ctx, cx - w / 2, base - h, w, h, w * 0.48);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,72,10,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, base - h + 6); ctx.lineTo(cx, base - 2);
  ctx.stroke();
  ctx.fillStyle = '#7a480a';
  ctx.beginPath(); ctx.arc(cx - w * 0.14, base - h * 0.46, 3.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + w * 0.14, base - h * 0.46, 3.4, 0, 7); ctx.fill();
  // EXIT sign, hung across the arch so it never clips the vault edge.
  ctx.fillStyle = '#12303e';
  roundRect(ctx, cx - cell * 0.66, base - h - cell * 0.4, cell * 1.32, cell * 0.44, 7);
  ctx.fill();
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#ffd75e';
  ctx.font = `900 ${Math.round(cell * 0.32)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, base - h - cell * 0.17);
}

function drawGate(ctx, run, cell) {
  const g = run.level.gate;
  const px = g.x * cell, py = g.y * cell;
  const drop = run.gateAnim * cell * 0.96;
  ctx.fillStyle = '#6e4a12';
  ctx.fillRect(px - 4, py - cell * 0.2, cell + 8, cell * 0.22);
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.arc(px - 2, py - cell * 0.2, cell * 0.09, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(px + cell + 2, py - cell * 0.2, cell * 0.09, 0, 7); ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, cell, cell);
  ctx.clip();
  for (let i = 0; i < 5; i++) {
    const bx = px + cell * (0.07 + i * 0.2);
    const bg = ctx.createLinearGradient(bx, py, bx + cell * 0.15, py);
    bg.addColorStop(0, '#c98f2b');
    bg.addColorStop(0.5, '#f2c14e');
    bg.addColorStop(1, '#a8741c');
    ctx.fillStyle = bg;
    ctx.fillRect(bx, py + drop - cell * 0.1, cell * 0.15, cell * 1.08);
    ctx.beginPath();
    ctx.moveTo(bx, py + cell * 0.98 + drop);
    ctx.lineTo(bx + cell * 0.075, py + cell * 1.14 + drop);
    ctx.lineTo(bx + cell * 0.15, py + cell * 0.98 + drop);
    ctx.fill();
  }
  ctx.fillStyle = '#8a5f18';
  ctx.fillRect(px, py + cell * 0.34 + drop, cell, cell * 0.1);
  ctx.fillRect(px, py + cell * 0.72 + drop, cell, cell * 0.1);
  ctx.restore();
  if (!run.gateOpen) {
    const cx = px + cell / 2, cy = py + cell / 2;
    ctx.fillStyle = '#12303e';
    roundRect(ctx, cx - cell * 0.2, cy - cell * 0.12, cell * 0.4, cell * 0.34, 5);
    ctx.fill();
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy - cell * 0.12, cell * 0.13, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(cx, cy + cell * 0.04, cell * 0.055, 0, 7); ctx.fill();
  }
}

function drawCrank(ctx, crank, cell, t) {
  const cx = (crank.x + 0.5) * cell, cy = (crank.y + 0.5) * cell;
  const ready = crank.cooldown <= 0;
  const r = cell * 0.4;
  ctx.fillStyle = 'rgba(18,48,62,0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, 7); ctx.fill();
  ctx.strokeStyle = ready ? '#7fe7ff' : 'rgba(160,190,205,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  const angle = t * (crank.spin > 0 ? 9 : 0.25) + crank.x;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = ready ? '#e8b64c' : '#8d7a52';
  ctx.lineWidth = cell * 0.09;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, 7); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.95);
    ctx.stroke();
    ctx.fillStyle = ready ? '#ffd75e' : '#a08b5e';
    ctx.beginPath(); ctx.arc(0, -r * 0.98, cell * 0.085, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#f5e3b0';
  ctx.beginPath(); ctx.arc(cx, cy, cell * 0.1, 0, 7); ctx.fill();
  if (!ready) {
    ctx.strokeStyle = '#7fe7ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, -Math.PI / 2,
      -Math.PI / 2 + (1 - crank.cooldown / 18) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawKeyAndPearls(ctx, run, cell, t) {
  const { level } = run;
  level.pearls.forEach((p, i) => {
    if (run.pearlsTaken.has(i)) return;
    const cx = (p.x + 0.5) * cell, cy = (p.y + 0.5) * cell + Math.sin(t * 2.6 + i * 2) * 2.5;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.72);
    glow.addColorStop(0, 'rgba(255,220,240,0.75)');
    glow.addColorStop(1, 'rgba(255,220,240,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell * 0.72, cy - cell * 0.72, cell * 1.44, cell * 1.44);
    const pg = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, cell * 0.3);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.6, '#ffd9ec');
    pg.addColorStop(1, '#e58fc0');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.27, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(cx - cell * 0.1, cy - cell * 0.12, cell * 0.07, 0, 7); ctx.fill();
  });

  if (!run.hasKey) {
    const k = level.brassKey;
    const cx = (k.x + 0.5) * cell, cy = (k.y + 0.5) * cell + Math.sin(t * 3) * 3;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.95);
    glow.addColorStop(0, 'rgba(255,215,94,0.8)');
    glow.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell, cy - cell, cell * 2, cell * 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.6 + Math.sin(t * 2.2) * 0.12);
    ctx.strokeStyle = '#e8a91c';
    ctx.lineWidth = cell * 0.13;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-cell * 0.2, 0, cell * 0.19, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-cell * 0.02, 0); ctx.lineTo(cell * 0.42, 0);
    ctx.moveTo(cell * 0.3, 0); ctx.lineTo(cell * 0.3, cell * 0.2);
    ctx.moveTo(cell * 0.44, 0); ctx.lineTo(cell * 0.44, cell * 0.26);
    ctx.stroke();
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = cell * 0.045;
    ctx.beginPath(); ctx.arc(-cell * 0.2, -2, cell * 0.19, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
    ctx.restore();
  }
}

function drawCheckpoint(ctx, run, cell, t) {
  const cp = run.level.checkpoint;
  const cx = (cp.x + 0.5) * cell, base = (cp.y + 1) * cell;
  ctx.strokeStyle = '#5a3d16';
  ctx.lineWidth = Math.max(3, cell * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, base); ctx.lineTo(cx, base - cell * 0.95); ctx.stroke();
  const lit = run.checkpoint.lit;
  if (lit) {
    const glow = ctx.createRadialGradient(cx, base - cell * 0.95, 2, cx, base - cell * 0.95, cell);
    glow.addColorStop(0, 'rgba(255,179,94,0.75)');
    glow.addColorStop(1, 'rgba(255,179,94,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell, base - cell * 1.95, cell * 2, cell * 2);
  }
  // Coral pennant so the lantern post reads even before it is lit.
  ctx.fillStyle = lit ? '#ffb35e' : '#ff8a5c';
  ctx.beginPath();
  ctx.moveTo(cx, base - cell * 0.98);
  ctx.lineTo(cx + cell * 0.42, base - cell * 0.86 + Math.sin(t * 5) * 1.6);
  ctx.lineTo(cx, base - cell * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lit ? '#ffb35e' : '#c9a86a';
  roundRect(ctx, cx - cell * 0.17, base - cell * 1.12, cell * 0.34, cell * 0.4, 5);
  ctx.fill();
  ctx.strokeStyle = '#3c2a0e';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (lit) {
    const flick = Math.sin(t * 11) * 1.6;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.ellipse(cx + flick * 0.3, base - cell * 0.92, cell * 0.07, cell * 0.13, 0, 0, 7);
    ctx.fill();
  }
}

function drawTide(ctx, run, cell, t, sizePx) {
  const surfaceY = run.tideY * cell;
  if (surfaceY > sizePx + cell) return;
  const g = ctx.createLinearGradient(0, surfaceY, 0, sizePx);
  g.addColorStop(0, 'rgba(45,190,215,0.62)');
  g.addColorStop(0.35, 'rgba(18,130,175,0.72)');
  g.addColorStop(1, 'rgba(8,70,120,0.88)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, sizePx);
  ctx.lineTo(0, surfaceY);
  for (let x = 0; x <= sizePx; x += 14) {
    ctx.lineTo(x, surfaceY + Math.sin(x * 0.045 + t * 3.4) * 3.2
      + Math.sin(x * 0.013 - t * 1.7) * 2.4);
  }
  ctx.lineTo(sizePx, sizePx);
  ctx.closePath();
  ctx.fill();
  // Foam crest.
  ctx.strokeStyle = 'rgba(235,252,255,0.95)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (let x = 0; x <= sizePx; x += 14) {
    const y = surfaceY + Math.sin(x * 0.045 + t * 3.4) * 3.2
      + Math.sin(x * 0.013 - t * 1.7) * 2.4;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Bubbles and caustic streaks under the surface.
  ctx.fillStyle = 'rgba(220,248,255,0.5)';
  for (let i = 0; i < 46; i++) {
    const bx = ((i * 173.3) % sizePx);
    const depth = ((i * 97.7 + t * (14 + (i % 5) * 5)) % Math.max(40, sizePx - surfaceY));
    const by = sizePx - depth;
    if (by < surfaceY + 8) continue;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(t * 2 + i) * 3, by, 1.6 + (i % 3), 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(190,240,255,0.16)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 7; i++) {
    const y = surfaceY + 26 + i * 34 + Math.sin(t * 1.6 + i * 2.1) * 5;
    if (y > sizePx) break;
    ctx.beginPath();
    ctx.moveTo((i * 211) % sizePx, y);
    ctx.lineTo(((i * 211) % sizePx) + 120, y + 4);
    ctx.stroke();
  }
}

function drawKeeper(ctx, run, cell, t) {
  const cx = run.px * cell;
  const bob = run.moving ? Math.abs(Math.sin(t * 13)) * cell * 0.06 : Math.sin(t * 2.4) * 1.6;
  const cy = run.py * cell - bob;
  const s = (cell / 40) * 1.24;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(run.facing * s, s);
  // Shadow / splash ring.
  ctx.fillStyle = 'rgba(20,40,55,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 15 + bob / s, 13, 4.6, 0, 0, 7); ctx.fill();
  if (run.submerged) {
    ctx.strokeStyle = 'rgba(235,252,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 12, 15 + Math.sin(t * 7) * 2.4, 5.4, 0, 0, 7);
    ctx.stroke();
  }
  const stride = run.moving ? Math.sin(t * 13) * 7 : 0;
  // Legs and boots.
  ctx.strokeStyle = '#274b63';
  ctx.lineWidth = 6.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-3, 4); ctx.lineTo(-3 + stride, 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(4 - stride, 14); ctx.stroke();
  // Coral suit.
  const suit = ctx.createLinearGradient(0, -14, 0, 8);
  suit.addColorStop(0, '#ff8a5c');
  suit.addColorStop(1, '#e8542e');
  ctx.fillStyle = suit;
  roundRect(ctx, -9.5, -13, 19, 20, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd75e';
  ctx.fillRect(-9.5, -1, 19, 3.4);
  // Arms.
  ctx.strokeStyle = '#e8542e';
  ctx.lineWidth = 5.6;
  ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-13, 1 - stride * 0.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -9); ctx.lineTo(13, 1 + stride * 0.55); ctx.stroke();
  // Brass diving helmet.
  const helm = ctx.createRadialGradient(-4, -24, 3, 0, -19, 15);
  helm.addColorStop(0, '#ffe9a8');
  helm.addColorStop(0.55, '#e8b64c');
  helm.addColorStop(1, '#a8741c');
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(0, -19, 12.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#17394e';
  ctx.beginPath(); ctx.arc(3.4, -19, 7.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#bff3ff';
  ctx.beginPath(); ctx.arc(5.6, -21.6, 2.7, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath(); ctx.arc(2.2, -17.4, 1.7, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a5f18';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(3.4, -19, 7.6, 0, 7); ctx.stroke();
  ctx.fillStyle = '#c98f2b';
  ctx.fillRect(-12.6, -9.4, 25.2, 3.6);
  // Key on the belt once carried.
  if (run.hasKey) {
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(-11, 4, 3.4, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, 5.6); ctx.lineTo(-3.4, 9.4); ctx.stroke();
  }
  ctx.restore();
}

export function drawScene(ctx, run, sizePx, t, dt) {
  const cell = sizePx / run.level.size;
  ctx.save();
  if (run.shake > 0) {
    const m = run.shake * 13;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  const bg = ctx.createLinearGradient(0, 0, 0, sizePx);
  bg.addColorStop(0, '#17394e');
  bg.addColorStop(1, '#0d2436');
  ctx.fillStyle = bg;
  ctx.fillRect(-16, -16, sizePx + 32, sizePx + 32);

  drawFloorAndWalls(ctx, run, cell, t);

  // Start dock.
  const [sx, sy] = run.level.start;
  ctx.fillStyle = '#9a6a34';
  for (let i = 0; i < 3; i++) ctx.fillRect(sx * cell + 3, (sy + 0.18 + i * 0.26) * cell, cell - 6, cell * 0.17);
  ctx.fillStyle = 'rgba(255,246,221,0.92)';
  ctx.font = `900 ${Math.round(cell * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('START', (sx + 0.5) * cell, (sy + 0.14) * cell);

  // Mouse route dots.
  if (run.path && run.path.length) {
    ctx.fillStyle = 'rgba(18,90,120,0.75)';
    for (const [x, y] of run.path) {
      ctx.beginPath();
      ctx.arc((x + 0.5) * cell, (y + 0.5) * cell, Math.max(2.6, cell * 0.09), 0, 7);
      ctx.fill();
    }
  }

  drawCheckpoint(ctx, run, cell, t);
  for (const c of run.cranks) drawCrank(ctx, c, cell, t);
  drawKeyAndPearls(ctx, run, cell, t);
  drawGate(ctx, run, cell);
  drawExitDoor(ctx, run, cell, t);
  drawKeeper(ctx, run, cell, t);
  drawTide(ctx, run, cell, t, sizePx);

  stepParticles(dt);
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * cell, p.y * cell, p.size, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Submerged vignette.
  if (run.submerged) {
    const v = ctx.createRadialGradient(sizePx / 2, sizePx / 2, sizePx * 0.34, sizePx / 2, sizePx / 2, sizePx * 0.72);
    v.addColorStop(0, 'rgba(10,80,120,0)');
    v.addColorStop(1, 'rgba(6,50,90,0.5)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, sizePx, sizePx);
  }
  ctx.restore();
}

export function drawMinimap(ctx, run, sizePx) {
  const { level } = run;
  const cell = sizePx / level.size;
  ctx.fillStyle = '#0d2436';
  ctx.fillRect(0, 0, sizePx, sizePx);
  for (let y = 0; y < level.size; y++) for (let x = 0; x < level.size; x++) {
    const seen = run.visited.has(key(x, y));
    if (isWall(level, x, y)) {
      ctx.fillStyle = seen ? '#46667f' : 'rgba(61,90,115,0.16)';
    } else {
      ctx.fillStyle = seen ? '#f7e7ba' : 'rgba(242,223,174,0.06)';
    }
    ctx.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
  }
  // Tide on the map.
  const tidePx = Math.max(0, Math.min(sizePx, run.tideY * cell));
  ctx.fillStyle = 'rgba(45,190,215,0.34)';
  ctx.fillRect(0, tidePx, sizePx, sizePx - tidePx);
  ctx.fillStyle = '#bff3ff';
  ctx.fillRect(0, tidePx - 1, sizePx, 2);
  // Gate, key, exit, keeper.
  ctx.fillStyle = run.gateOpen ? 'rgba(232,182,76,0.35)' : '#e8b64c';
  ctx.fillRect(level.gate.x * cell + 1, level.gate.y * cell + 1, cell - 2, cell - 2);
  if (!run.hasKey) {
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.arc((level.brassKey.x + 0.5) * cell, (level.brassKey.y + 0.5) * cell, cell * 0.34, 0, 7);
    ctx.fill();
  }
  const [ex, ey] = level.exit;
  ctx.fillStyle = '#ffd75e';
  ctx.strokeStyle = '#8a5a1e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const cx = (ex + 0.5) * cell, cy = (ey + 0.5) * cell, r = cell * 0.52;
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff6a3d';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(run.px * cell, run.py * cell, Math.max(4, cell * 0.36), 0, 7);
  ctx.fill();
  ctx.stroke();
}
