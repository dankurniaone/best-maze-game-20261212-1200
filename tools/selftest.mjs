// Tumblewick self-test: an autopilot tilts the board along a planned
// route on every level and must sink the marble. Run: node tools/selftest.mjs
import { LEVELS, parseLevel, isWall, gateAt } from '../game/src/levels.js';
import { makeMarble, stepMarble, speedOf } from '../game/src/physics.js';

// Route that treats holes as walls: the autopilot is careful, if slow.
function planRoute(board, from, to, gatesOpen) {
  const holes = new Set(board.holes.map((h) => Math.floor(h.x) + ',' + Math.floor(h.y)));
  const prev = new Map();
  const queue = [[from.x, from.y]];
  prev.set(from.x + ',' + from.y, null);
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === to.x && y === to.y) {
      const route = [];
      let cur = [x, y];
      while (cur) {
        route.unshift({ x: cur[0] + 0.5, y: cur[1] + 0.5 });
        cur = prev.get(cur[0] + ',' + cur[1]);
      }
      return route;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = nx + ',' + ny;
      if (prev.has(key) || isWall(board, nx, ny) || holes.has(key)) continue;
      if (gateAt(board, nx, ny) && !gatesOpen) continue;
      prev.set(key, [x, y]);
      queue.push([nx, ny]);
    }
  }
  return null;
}

function autopilot(levelIndex, seedJitter) {
  const board = parseLevel(LEVELS[levelIndex]);
  const ball = makeMarble(board.start);
  const cell = (p) => ({ x: Math.floor(p.x), y: Math.floor(p.y) });
  // Visit a button first when the board has gates.
  let legs = [];
  if (board.gates.length && board.buttons.length) {
    legs.push(planRoute(board, cell(board.start), cell(board.buttons[0]), false));
    legs.push(planRoute(board, cell(board.buttons[0]), cell(board.exit), true));
  } else {
    legs.push(planRoute(board, cell(board.start), cell(board.exit), true));
  }
  if (legs.some((l) => !l)) return { ok: false, why: 'no route' };
  let route = legs.flat();
  let wp = 1;
  let falls = 0;
  let respawn = { ...board.start };
  const dt = 1 / 60;
  // Deterministic jitter so reruns differ without hiding failures.
  let rng = seedJitter * 2654435761 % 4294967296;
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) % 4294967296;
    return rng / 4294967296 - 0.5;
  };
  for (let t = 0; t < 60 * 240; t++) {
    const seconds = t * dt;
    // Press buttons, open gates, light the checkpoint, as the game does.
    for (const btn of board.buttons) {
      if (!btn.pressed && Math.hypot(ball.x - btn.x, ball.y - btn.y) < 0.5) btn.pressed = true;
    }
    if (board.buttons.some((b) => b.pressed)) {
      for (const gate of board.gates) gate.open = Math.min(1, gate.open + dt * 1.6);
    }
    if (board.checkpoint && Math.hypot(ball.x - board.checkpoint.x, ball.y - board.checkpoint.y) < 0.6) {
      respawn = { ...board.checkpoint };
    }
    for (const hole of board.holes) {
      if (Math.hypot(ball.x - hole.x, ball.y - hole.y) < 0.24) {
        falls++;
        ball.x = respawn.x; ball.y = respawn.y; ball.vx = 0; ball.vy = 0;
      }
    }
    if (Math.hypot(ball.x - board.exit.x, ball.y - board.exit.y) < 0.36 && speedOf(ball) < 5.5) {
      return { ok: true, seconds: seconds + falls * 3, falls };
    }
    while (wp < route.length - 1 &&
           Math.hypot(ball.x - route[wp].x, ball.y - route[wp].y) < 0.42) wp++;
    const target = route[Math.min(wp, route.length - 1)];
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    const cruise = Math.min(3.4, 0.9 + dist * 1.6);
    let tiltX = ((dx / dist) * cruise - ball.vx) * 0.55 + rand() * 0.05;
    let tiltY = ((dy / dist) * cruise - ball.vy) * 0.55 + rand() * 0.05;
    const mag = Math.hypot(tiltX, tiltY);
    if (mag > 1) { tiltX /= mag; tiltY /= mag; }
    stepMarble(board, ball, { x: tiltX, y: tiltY }, dt);
  }
  return { ok: false, why: 'timed out', falls };
}

let failures = 0;
for (let i = 0; i < LEVELS.length; i++) {
  for (const seed of [1, 7, 43]) {
    const r = autopilot(i, seed);
    console.log(
      `level ${i + 1} ${LEVELS[i].name} seed ${seed}: ` +
      (r.ok ? `sunk in ${r.seconds.toFixed(1)}s (par ${LEVELS[i].par}s), falls ${r.falls}`
            : `FAILED ${r.why}, falls ${r.falls ?? 0}`));
    if (!r.ok) failures++;
  }
}
console.log(failures === 0 ? 'SELFTEST PASS: autopilot sank every board' : `SELFTEST FAIL: ${failures} runs`);
process.exit(failures === 0 ? 0 : 1);
