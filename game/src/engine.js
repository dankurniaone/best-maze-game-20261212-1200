// Floodline engine: movement, the rising tide, keys, gates, sluice
// cranks, air, checkpoints and the map that fills as you run. No DOM in
// here, so tools/selftest.mjs can drive the same code headlessly.

import { bfsPath, isWall, key } from './levels.js';

export const PLAYER_SPEED = 4.7;      // cells per second, dry
export const SWIM_FACTOR = 0.52;      // wading through the tide
export const AIR_SECONDS = 4.2;       // breath while submerged
export const CRANK_DRAIN = 3.2;       // cells of tide one crank lets out
export const CRANK_COOLDOWN = 18;     // seconds before a crank turns again
export const DROWN_PENALTY = 5;       // seconds added when the tide wins

export function createRun(level) {
  const run = {
    level,
    px: level.start[0] + 0.5,
    py: level.start[1] + 0.5,
    vx: 0, vy: 0,
    facing: 1,
    moving: false,
    time: 0,
    steps: 0,
    lastCell: key(level.start[0], level.start[1]),
    tideY: level.size + 0.6,          // water surface, in cell units
    tideHold: 0,                      // seconds the tide pauses after a crank
    air: AIR_SECONDS,
    submerged: false,
    hasKey: false,
    gateOpen: false,
    gateAnim: 0,
    pearlsTaken: new Set(),
    cranks: level.cranks.map((c) => ({ ...c, cooldown: 0, spin: 0 })),
    checkpoint: { x: level.start[0], y: level.start[1], lit: false },
    deaths: 0,
    visited: new Set(),
    floorCells: 0,
    won: false,
    winTime: 0,
    path: null,                       // mouse route, list of cells
    events: [],
    shake: 0,
  };
  for (let y = 0; y < level.size; y++)
    for (let x = 0; x < level.size; x++)
      if (!isWall(level, x, y)) run.floorCells++;
  revealAround(run);
  return run;
}

function revealAround(run) {
  const cx = Math.floor(run.px), cy = Math.floor(run.py);
  for (let y = cy - 2; y <= cy + 2; y++)
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (x < 0 || y < 0 || x >= run.level.size || y >= run.level.size) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= 3) run.visited.add(key(x, y));
    }
}

export function mappedPercent(run) {
  let seen = 0;
  for (const k of run.visited) {
    const x = k % 64, y = Math.floor(k / 64);
    if (!isWall(run.level, x, y)) seen++;
  }
  return Math.min(100, Math.round((seen / run.floorCells) * 100));
}

function solidAt(run, x, y) {
  if (isWall(run.level, x, y)) return true;
  const g = run.level.gate;
  return !run.gateOpen && x === g.x && y === g.y;
}

// Circle against the wall grid, resolved one axis at a time so the keeper
// slides along corridors instead of sticking to corners.
function moveAxis(run, dx, dy) {
  const r = 0.31;
  run.px += dx;
  let minX = Math.floor(run.px - r), maxX = Math.floor(run.px + r);
  let minY = Math.floor(run.py - r), maxY = Math.floor(run.py + r);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    if (!solidAt(run, x, y)) continue;
    if (dx > 0) run.px = Math.min(run.px, x - r - 0.001);
    else if (dx < 0) run.px = Math.max(run.px, x + 1 + r + 0.001);
  }
  run.py += dy;
  minX = Math.floor(run.px - r); maxX = Math.floor(run.px + r);
  minY = Math.floor(run.py - r); maxY = Math.floor(run.py + r);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    if (!solidAt(run, x, y)) continue;
    if (dy > 0) run.py = Math.min(run.py, y - r - 0.001);
    else if (dy < 0) run.py = Math.max(run.py, y + 1 + r + 0.001);
  }
}

export function routeTo(run, tx, ty) {
  const blocked = new Set();
  const gateIsTarget = tx === run.level.gate.x && ty === run.level.gate.y;
  if (!run.gateOpen && !gateIsTarget) blocked.add(key(run.level.gate.x, run.level.gate.y));
  const path = bfsPath(run.level.grid, run.level.size,
    Math.floor(run.px), Math.floor(run.py), tx, ty, blocked);
  run.path = path && path.length > 1 ? path.slice(1) : null;
  return run.path;
}

function emit(run, type, x, y) { run.events.push({ type, x, y, at: run.time }); }

function drown(run) {
  run.deaths++;
  run.time += DROWN_PENALTY;
  run.px = run.checkpoint.x + 0.5;
  run.py = run.checkpoint.y + 0.5;
  run.air = AIR_SECONDS;
  run.path = null;
  run.shake = 0.45;
  // The tide drops back below the checkpoint so the retry is fair.
  run.tideY = Math.max(run.tideY, run.checkpoint.y + 2.6);
  emit(run, 'drown', run.px, run.py);
}

// input: {x, y} desired direction (keyboard), sprint boolean.
// With no keyboard input, the keeper follows run.path (mouse route).
export function stepRun(run, input, dt) {
  if (run.won) return;
  const level = run.level;
  run.time += dt;

  // --- tide -------------------------------------------------------------
  if (run.tideHold > 0) run.tideHold -= dt;
  else run.tideY -= level.def.tide * dt;
  run.submerged = run.py > run.tideY + 0.15;
  if (run.submerged) {
    run.air -= dt;
    if (run.air <= 0) { drown(run); return; }
  } else {
    run.air = Math.min(AIR_SECONDS, run.air + dt * 2.2);
  }
  for (const c of run.cranks) {
    if (c.cooldown > 0) c.cooldown -= dt;
    if (c.spin > 0) c.spin = Math.max(0, c.spin - dt * 1.4);
  }
  if (run.gateOpen && run.gateAnim < 1) run.gateAnim = Math.min(1, run.gateAnim + dt * 1.6);
  if (run.shake > 0) run.shake = Math.max(0, run.shake - dt);

  // --- movement ---------------------------------------------------------
  let dx = input.x, dy = input.y;
  if ((dx || dy)) run.path = null;
  else if (run.path && run.path.length) {
    const [tx, ty] = run.path[0];
    const wx = tx + 0.5 - run.px, wy = ty + 0.5 - run.py;
    if (Math.hypot(wx, wy) < 0.14) run.path.shift();
    else { dx = wx; dy = wy; }
  }
  const len = Math.hypot(dx, dy);
  run.moving = len > 0.01;
  if (run.moving) {
    let speed = PLAYER_SPEED * (run.submerged ? SWIM_FACTOR : 1);
    if (input.sprint && !run.submerged) speed *= 1.38;
    run.vx = (dx / len) * speed;
    run.vy = (dy / len) * speed;
    if (Math.abs(dx) > 0.1) run.facing = dx > 0 ? 1 : -1;
    moveAxis(run, run.vx * dt, run.vy * dt);
  } else { run.vx = 0; run.vy = 0; }

  const cellX = Math.floor(run.px), cellY = Math.floor(run.py);
  const cellKey = key(cellX, cellY);
  if (cellKey !== run.lastCell) { run.steps++; run.lastCell = cellKey; }
  revealAround(run);

  // --- pickups and machinery -------------------------------------------
  const near = (cx, cy, d = 0.62) => Math.hypot(run.px - (cx + 0.5), run.py - (cy + 0.5)) < d;

  if (!run.hasKey && near(level.brassKey.x, level.brassKey.y)) {
    run.hasKey = true;
    emit(run, 'key', run.px, run.py);
  }
  if (run.hasKey && !run.gateOpen && near(level.gate.x, level.gate.y, 1.05)) {
    run.gateOpen = true;
    run.shake = Math.max(run.shake, 0.18);
    emit(run, 'gate', level.gate.x + 0.5, level.gate.y + 0.5);
  }
  level.pearls.forEach((p, i) => {
    if (!run.pearlsTaken.has(i) && near(p.x, p.y)) {
      run.pearlsTaken.add(i);
      emit(run, 'pearl', p.x + 0.5, p.y + 0.5);
    }
  });
  for (const c of run.cranks) {
    if (c.cooldown <= 0 && near(c.x, c.y, 0.72)) {
      c.cooldown = CRANK_COOLDOWN;
      c.spin = 1;
      run.tideY = Math.min(level.size + 0.6, run.tideY + CRANK_DRAIN);
      run.tideHold = 1.6;
      run.shake = Math.max(run.shake, 0.22);
      emit(run, 'crank', c.x + 0.5, c.y + 0.5);
    }
  }
  const cp = level.checkpoint;
  if (!run.checkpoint.lit && near(cp.x, cp.y)) {
    run.checkpoint = { x: cp.x, y: cp.y, lit: true };
    emit(run, 'checkpoint', cp.x + 0.5, cp.y + 0.5);
  }
  if (near(level.exit[0], level.exit[1], 0.58)) {
    run.won = true;
    run.winTime = run.time;
    emit(run, 'win', level.exit[0] + 0.5, level.exit[1] + 0.5);
  }
}

export function starsFor(run) {
  if (!run.won) return 0;
  let stars = 1;
  if (run.pearlsTaken.size >= run.level.pearls.length) stars++;
  if (run.winTime <= run.level.def.par) stars++;
  return stars;
}
