// Marble physics: tilt gravity, oak friction, slick slate, wall bounce.
// Pure functions over cell units, so the same code runs in the browser
// and in the node self-test that drives the autopilot.

import { cellSolid } from './levels.js';

export const MARBLE_R = 0.31;
const TILT_ACCEL = 15.5; // cells per second squared at full tilt
const OAK_FRICTION = 1.55;
const SLATE_FRICTION = 0.32;
const RESTITUTION = 0.38;

export function makeMarble(start) {
  return { x: start.x, y: start.y, vx: 0, vy: 0, spin: 0 };
}

export function cellOf(ball) {
  return { x: Math.floor(ball.x), y: Math.floor(ball.y) };
}

export function onSlate(board, ball) {
  const c = cellOf(ball);
  return board.slate.has(c.x + ',' + c.y);
}

// Advance the marble one frame. tilt is {x, y} in -1..1.
// Returns the hardest wall impact this frame (0 when it rolled clean),
// which the game turns into a knock sound and a tiny board shudder.
export function stepMarble(board, ball, tilt, dt) {
  let hardest = 0;
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    ball.vx += tilt.x * TILT_ACCEL * h;
    ball.vy += tilt.y * TILT_ACCEL * h;
    const k = onSlate(board, ball) ? SLATE_FRICTION : OAK_FRICTION;
    const damp = Math.exp(-k * h);
    ball.vx *= damp;
    ball.vy *= damp;
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;
    hardest = Math.max(hardest, collide(board, ball));
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt;
  return hardest;
}

function collide(board, ball) {
  let hardest = 0;
  const cx = Math.floor(ball.x);
  const cy = Math.floor(ball.y);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (!cellSolid(board, x, y)) continue;
      const nearX = Math.max(x, Math.min(ball.x, x + 1));
      const nearY = Math.max(y, Math.min(ball.y, y + 1));
      let dx = ball.x - nearX;
      let dy = ball.y - nearY;
      const d2 = dx * dx + dy * dy;
      if (d2 >= MARBLE_R * MARBLE_R) continue;
      if (d2 < 1e-9) {
        // Centre inside the wall cell: leave by the shallowest face.
        const faces = [
          [ball.x - x, -1, 0], [x + 1 - ball.x, 1, 0],
          [ball.y - y, 0, -1], [y + 1 - ball.y, 0, 1],
        ].sort((a, b) => a[0] - b[0]);
        dx = faces[0][1];
        dy = faces[0][2];
        ball.x += dx * (MARBLE_R + faces[0][0]);
        ball.y += dy * (MARBLE_R + faces[0][0]);
      } else {
        const d = Math.sqrt(d2);
        dx /= d;
        dy /= d;
        ball.x = nearX + dx * MARBLE_R;
        ball.y = nearY + dy * MARBLE_R;
      }
      const into = ball.vx * dx + ball.vy * dy;
      if (into < 0) {
        hardest = Math.max(hardest, -into);
        ball.vx -= (1 + RESTITUTION) * into * dx;
        ball.vy -= (1 + RESTITUTION) * into * dy;
        // A little tangential scrub, so corners feel like wood, not ice.
        ball.vx *= 0.94;
        ball.vy *= 0.94;
      }
    }
  }
  return hardest;
}

export function speedOf(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
