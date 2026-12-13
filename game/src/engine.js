// TURNVAULT engine: continuous player physics under a gravity vector the
// player can turn in quarter steps, grid-snapped falling crates, pressure
// plates holding a portcullis, spikes that cost time, and a map that
// fills in around wherever the keeper has actually been.

import { GRAVITY, buildVault } from './levels.js';

export const PLAYER_R = 0.32;
const GRAV_ACCEL = 24;
const MOVE_SPEED = 5.6;
const JUMP_SPEED = 9.2;
const CRATE_STEP = 0.09; // seconds per cell while a crate falls

export function createRun(vaultIndex, totals) {
  const vault = buildVault(vaultIndex);
  return {
    vault,
    totals: totals || { time: 0, flips: 0, falls: 0, sigils: 0, distance: 0 },
    px: vault.start.x + 0.5,
    py: vault.start.y + 0.5,
    vx: 0,
    vy: 0,
    gdir: 0,
    angle: 0, // rendered world rotation, eases toward -gdir * PI/2
    grounded: false,
    facing: 1,
    hasKey: false,
    gateOpen: false,
    platePressed: false,
    visited: new Set(),
    time: 0,
    flips: 0,
    falls: 0,
    sigils: 0,
    distance: 0,
    won: false,
    deadFlash: 0,
    crateTimer: 0,
    events: [],
  };
}

export function cellKey(x, y) { return x + ',' + y; }

export function isSolid(run, x, y) {
  const v = run.vault;
  if (x < 0 || y < 0 || x >= v.w || y >= v.h) return true;
  if (v.walls.has(cellKey(x, y))) return true;
  if (v.gate && !run.gateOpen && v.gate.x === x && v.gate.y === y) return true;
  if (!run.platePressed && v.portcullis.some((p) => p.x === x && p.y === y)) return true;
  if (v.crates.some((c) => c.x === x && c.y === y)) return true;
  return false;
}

function solidForCrate(run, x, y, self) {
  const v = run.vault;
  if (x < 0 || y < 0 || x >= v.w || y >= v.h) return true;
  if (v.walls.has(cellKey(x, y))) return true;
  if (v.gate && !run.gateOpen && v.gate.x === x && v.gate.y === y) return true;
  if (!run.platePressed && v.portcullis.some((p) => p.x === x && p.y === y)) return true;
  if (v.crates.some((c) => c !== self && c.x === x && c.y === y)) return true;
  if (Math.floor(run.px) === x && Math.floor(run.py) === y) return true;
  return false;
}

export function turnGravity(run, dir) {
  run.gdir = (run.gdir + dir + 4) % 4;
  run.flips++;
  run.totals.flips++;
  run.events.push({ type: 'turn', dir });
}

function moveAxis(run, dx, dy) {
  run.px += dx;
  run.py += dy;
  const r = PLAYER_R;
  const x0 = Math.floor(run.px - r);
  const x1 = Math.floor(run.px + r);
  const y0 = Math.floor(run.py - r);
  const y1 = Math.floor(run.py + r);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!isSolid(run, cx, cy)) continue;
      const nearX = Math.max(cx, Math.min(run.px, cx + 1));
      const nearY = Math.max(cy, Math.min(run.py, cy + 1));
      const ddx = run.px - nearX;
      const ddy = run.py - nearY;
      if (ddx * ddx + ddy * ddy >= r * r) continue;
      if (dx > 0) run.px = cx - r - 0.001;
      else if (dx < 0) run.px = cx + 1 + r + 0.001;
      if (dy > 0) run.py = cy - r - 0.001;
      else if (dy < 0) run.py = cy + 1 + r + 0.001;
      if (dx !== 0) run.vx = 0;
      if (dy !== 0) run.vy = 0;
    }
  }
}

function tryPushCrate(run, dirX, dirY) {
  const cellX = Math.floor(run.px + dirX * (PLAYER_R + 0.1));
  const cellY = Math.floor(run.py + dirY * (PLAYER_R + 0.1));
  const crate = run.vault.crates.find((c) => c.x === cellX && c.y === cellY);
  if (!crate) return;
  const nx = crate.x + dirX;
  const ny = crate.y + dirY;
  if (solidForCrate(run, nx, ny, crate)) return;
  if (Math.floor(run.px) === nx && Math.floor(run.py) === ny) return;
  crate.x = nx;
  crate.y = ny;
  run.events.push({ type: 'push' });
}

function stepCrates(run, dt) {
  run.crateTimer -= dt;
  if (run.crateTimer > 0) return;
  run.crateTimer = CRATE_STEP;
  const g = GRAVITY[run.gdir];
  for (const crate of run.vault.crates) {
    const nx = crate.x + g.x;
    const ny = crate.y + g.y;
    if (!solidForCrate(run, nx, ny, crate)) {
      crate.x = nx;
      crate.y = ny;
      run.events.push({ type: 'cratefall' });
    }
  }
}

function updatePlate(run) {
  const v = run.vault;
  const pcx = Math.floor(run.px);
  const pcy = Math.floor(run.py);
  const was = run.platePressed;
  run.platePressed = v.plates.some((p) =>
    (p.x === pcx && p.y === pcy)
    || v.crates.some((c) => c.x === p.x && c.y === p.y));
  if (run.platePressed && !was) run.events.push({ type: 'plate' });
  if (!run.platePressed && was) run.events.push({ type: 'plateoff' });
}

function markVisited(run) {
  const v = run.vault;
  const cx = Math.floor(run.px);
  const cy = Math.floor(run.py);
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (x < 0 || y < 0 || x >= v.w || y >= v.h) continue;
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= 6) {
        run.visited.add(cellKey(x, y));
      }
    }
  }
}

export function mappedPercent(run) {
  const v = run.vault;
  let open = 0;
  let seen = 0;
  for (let y = 0; y < v.h; y++) {
    for (let x = 0; x < v.w; x++) {
      if (v.walls.has(cellKey(x, y))) continue;
      open++;
      if (run.visited.has(cellKey(x, y))) seen++;
    }
  }
  return open ? Math.round((seen / open) * 100) : 0;
}

function die(run) {
  run.falls++;
  run.totals.falls++;
  run.time += 5;
  run.totals.time += 5;
  run.deadFlash = 0.45;
  run.px = run.vault.start.x + 0.5;
  run.py = run.vault.start.y + 0.5;
  run.vx = 0;
  run.vy = 0;
  run.events.push({ type: 'die' });
}

// input: { move: -1|0|1 along the floor, jump: bool }
export function stepRun(run, input, dt) {
  if (run.won) return;
  run.time += dt;
  run.totals.time += dt;
  if (run.deadFlash > 0) run.deadFlash -= dt;
  const g = GRAVITY[run.gdir];
  const perp = { x: -g.y, y: g.x }; // "right" along the current floor

  // ease the rendered rotation toward the gravity quarter-turn
  const target = -run.gdir * Math.PI / 2;
  let diff = target - run.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  run.angle += diff * Math.min(1, dt * 7);

  const along = run.vx * perp.x + run.vy * perp.y;
  const want = input.move * MOVE_SPEED;
  const accel = run.grounded ? 40 : 22;
  const next = along + Math.max(-accel * dt, Math.min(accel * dt, want - along));
  run.vx += perp.x * (next - along);
  run.vy += perp.y * (next - along);
  if (input.move !== 0) run.facing = input.move;

  run.vx += g.x * GRAV_ACCEL * dt;
  run.vy += g.y * GRAV_ACCEL * dt;
  const fallSpeed = run.vx * g.x + run.vy * g.y;
  if (fallSpeed > 13) {
    run.vx -= g.x * (fallSpeed - 13);
    run.vy -= g.y * (fallSpeed - 13);
  }

  if (input.jump && run.grounded) {
    run.vx -= g.x * JUMP_SPEED;
    run.vy -= g.y * JUMP_SPEED;
    run.grounded = false;
    run.events.push({ type: 'jump' });
  }

  if (input.move !== 0 && run.grounded) {
    tryPushCrate(run, perp.x * input.move, perp.y * input.move);
  }

  const beforeX = run.px;
  const beforeY = run.py;
  moveAxis(run, run.vx * dt, 0);
  moveAxis(run, 0, run.vy * dt);
  const travelled = Math.hypot(run.px - beforeX, run.py - beforeY);
  run.distance += travelled;
  run.totals.distance += travelled;

  // grounded: something solid a hair further along gravity
  const probeX = Math.floor(run.px + g.x * (PLAYER_R + 0.06));
  const probeY = Math.floor(run.py + g.y * (PLAYER_R + 0.06));
  const sideA = isSolid(run,
    Math.floor(run.px + g.x * (PLAYER_R + 0.06) + perp.x * 0.2),
    Math.floor(run.py + g.y * (PLAYER_R + 0.06) + perp.y * 0.2));
  const sideB = isSolid(run,
    Math.floor(run.px + g.x * (PLAYER_R + 0.06) - perp.x * 0.2),
    Math.floor(run.py + g.y * (PLAYER_R + 0.06) - perp.y * 0.2));
  run.grounded = isSolid(run, probeX, probeY) || sideA || sideB;

  stepCrates(run, dt);
  for (const crate of run.vault.crates) {
    crate.fx += (crate.x - crate.fx) * Math.min(1, dt * 14);
    crate.fy += (crate.y - crate.fy) * Math.min(1, dt * 14);
  }
  updatePlate(run);
  markVisited(run);

  const cellX = Math.floor(run.px);
  const cellY = Math.floor(run.py);
  const v = run.vault;

  if (v.spikes.has(cellKey(cellX, cellY))) {
    const cx = cellX + 0.5;
    const cy = cellY + 0.5;
    if (Math.abs(run.px - cx) < 0.34 && Math.abs(run.py - cy) < 0.34) {
      die(run);
      return;
    }
  }

  if (!run.hasKey && v.brassKey
    && Math.abs(run.px - (v.brassKey.x + 0.5)) < 0.55
    && Math.abs(run.py - (v.brassKey.y + 0.5)) < 0.55) {
    run.hasKey = true;
    run.events.push({ type: 'key' });
  }

  if (run.hasKey && !run.gateOpen && v.gate
    && Math.abs(cellX - v.gate.x) + Math.abs(cellY - v.gate.y) <= 1) {
    run.gateOpen = true;
    run.events.push({ type: 'gate' });
  }

  for (const sigil of v.sigils) {
    if (!sigil.taken
      && Math.abs(run.px - (sigil.x + 0.5)) < 0.55
      && Math.abs(run.py - (sigil.y + 0.5)) < 0.55) {
      sigil.taken = true;
      run.sigils++;
      run.totals.sigils++;
      run.events.push({ type: 'sigil' });
    }
  }

  if (run.hasKey
    && Math.abs(run.px - (v.exit.x + 0.5)) < 0.5
    && Math.abs(run.py - (v.exit.y + 0.5)) < 0.5) {
    run.won = true;
    run.events.push({ type: 'win' });
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function gradeFor(totals, vaultCount) {
  const score = totals.time + totals.falls * 20 - totals.sigils * 15;
  if (score < vaultCount * 55) return 'S — Keeper of the Turning Vault';
  if (score < vaultCount * 85) return 'A — Gravity answers when you call';
  if (score < vaultCount * 130) return 'B — The vault respects you now';
  return 'C — Out, upright, and mostly unbruised';
}
