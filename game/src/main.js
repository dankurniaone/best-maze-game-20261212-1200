// Emberwick Labyrinth. You are the lantern keeper of a moonlit stone
// maze. Reach the glowing gate, gather ember shards from the dead ends,
// and do not let the pale wisps touch your light: each touch costs five
// seconds. The map on the right fills in as you walk, and every run is
// timed and counted, step by step.
import { generateMaze, neighbours, shortestPath, placeGoalAndShards, makeRng } from './maze.js';
import { LanternAudio } from './audio.js';

const W = 1280, H = 800;
const MAZE_RECT = { x: 24, y: 24, w: 868, h: 752 };
const PANEL = { x: 912, y: 24, w: 344, h: 752 };
const LEVELS = [
  { cols: 15, rows: 13, shards: 5, wisps: 1, name: 'The Outer Hedge' },
  { cols: 18, rows: 16, shards: 6, wisps: 2, name: 'Moss and Moonlight' },
  { cols: 21, rows: 18, shards: 7, wisps: 3, name: 'The Drowned Court' },
  { cols: 24, rows: 21, shards: 8, wisps: 4, name: 'Where Wisps Gather' },
  { cols: 27, rows: 24, shards: 9, wisps: 5, name: 'The Heart of Emberwick' },
];
const DIFFS = {
  cozy: { label: 'COZY', sight: 5.2, wispSpeed: 0.85, par: 1.55, blurb: 'wide lantern light, slow wisps' },
  bold: { label: 'BOLD', sight: 4.4, wispSpeed: 1.25, par: 1.3, blurb: 'the intended night walk' },
  peril: { label: 'PERIL', sight: 3.6, wispSpeed: 1.7, par: 1.12, blurb: 'dim light, hungry wisps' },
};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new LanternAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const baseSeed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);

const game = {
  state: 'title', // title | playing | paused | won
  level: 1,
  difficulty: 'bold',
  maze: null, goal: null, shards: [], solutionLength: 0,
  explored: null, exploredCount: 0,
  player: { x: 0.5, y: 0.5, vx: 0, vy: 0, face: 1, cellX: 0, cellY: 0 },
  wisps: [], particles: [], fireflies: [],
  elapsed: 0, steps: 0, shardsTaken: 0, penalty: 0,
  waypoint: null, pathQueue: [],
  toast: '', toastUntil: 0, flashUntil: 0, wispCooldownUntil: 0,
  best: JSON.parse(localStorage.getItem('emberwick-best') || '{}'),
  animT: 0,
};
const keys = new Set();
const buttons = [];

function levelSpec(level) {
  const base = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
  const extra = Math.max(0, level - LEVELS.length);
  return {
    cols: base.cols + extra * 2, rows: base.rows + extra * 2,
    shards: base.shards + extra, wisps: Math.min(7, base.wisps + extra),
    name: extra ? `The Deep Rings ${extra}` : base.name,
  };
}

function cellSize() {
  return Math.min(MAZE_RECT.w / game.maze.cols, MAZE_RECT.h / game.maze.rows);
}
function mazeOrigin() {
  const cs = cellSize();
  return {
    x: MAZE_RECT.x + (MAZE_RECT.w - cs * game.maze.cols) / 2,
    y: MAZE_RECT.y + (MAZE_RECT.h - cs * game.maze.rows) / 2,
    cs,
  };
}
const px = (cx, o) => o.x + cx * o.cs;
const py = (cy, o) => o.y + cy * o.cs;

function wallRects() {
  const { cols, rows, walls } = game.maze;
  const t = 0.30, rects = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const w = walls[y * cols + x];
      if (w & 8) rects.push({ x: x - t / 2, y: y - t / 2, w: 1 + t, h: t });
      if (w & 4) rects.push({ x: x - t / 2, y: y - t / 2, w: t, h: 1 + t });
      if (y === rows - 1 && (w & 2)) rects.push({ x: x - t / 2, y: y + 1 - t / 2, w: 1 + t, h: t });
      if (x === cols - 1 && (w & 1)) rects.push({ x: x + 1 - t / 2, y: y - t / 2, w: t, h: 1 + t });
    }
  }
  return rects;
}
let rects = [];

function newRun(level, seed) {
  const spec = levelSpec(level);
  game.level = level;
  game.maze = generateMaze(spec.cols, spec.rows, seed, 0.13);
  const placed = placeGoalAndShards(game.maze, spec.shards);
  game.goal = placed.goal;
  game.shards = placed.shards;
  game.solutionLength = placed.solutionLength;
  game.explored = new Uint8Array(spec.cols * spec.rows);
  game.exploredCount = 0;
  game.player = { x: 0.5, y: 0.5, vx: 0, vy: 0, face: 1, cellX: 0, cellY: 0 };
  game.elapsed = 0; game.steps = 0; game.shardsTaken = 0; game.penalty = 0;
  game.waypoint = null; game.pathQueue = []; game.particles = [];
  rects = wallRects();
  const rng = makeRng(seed * 31 + 7);
  game.wisps = [];
  for (let i = 0; i < spec.wisps; i++) {
    const x = Math.floor(spec.cols * (0.45 + rng() * 0.5));
    const y = Math.floor(rng() * spec.rows);
    game.wisps.push({ x: x + 0.5, y: y + 0.5, tx: x + 0.5, ty: y + 0.5, cellX: x, cellY: y, phase: rng() * 6.28 });
  }
  game.fireflies = Array.from({ length: 42 }, () => ({
    x: rng(), y: rng(), phase: rng() * 6.28, speed: 0.25 + rng() * 0.6,
  }));
  reveal();
}

function reveal() {
  // Sight travels through open passages, not through stone: flood fill
  // from the keeper up to the lantern's reach. This is what fills the map.
  const sight = DIFFS[game.difficulty].sight;
  const { cols, rows } = game.maze;
  const sx = Math.floor(game.player.x), sy = Math.floor(game.player.y);
  const seen = new Set([sy * cols + sx]);
  const queue = [{ x: sx, y: sy, d: 0 }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const i = cur.y * cols + cur.x;
    if (!game.explored[i]) { game.explored[i] = 1; game.exploredCount++; }
    if (cur.d >= sight) continue;
    for (const n of neighbours(game.maze, cur.x, cur.y)) {
      const k = n.y * cols + n.x;
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ x: n.x, y: n.y, d: cur.d + 1 });
    }
  }
  void rows;
}

function collides(x, y) {
  const r = 0.30;
  for (const rc of rects) {
    const nx = Math.max(rc.x, Math.min(x, rc.x + rc.w));
    const ny = Math.max(rc.y, Math.min(y, rc.y + rc.h));
    if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
  }
  return false;
}

function toast(text) {
  game.toast = text;
  game.toastUntil = game.animT + 2.6;
  statusEl.textContent = text;
}

function burst(cx, cy, colour, n = 16, speed = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * speed;
    game.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: 0.7 + Math.random() * 0.7, age: 0, colour, size: 2 + Math.random() * 3.5,
    });
  }
}

function update(dt) {
  game.animT += dt;
  for (const p of game.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.4 * dt;
  }
  game.particles = game.particles.filter((p) => p.age < p.life);
  if (game.state !== 'playing') return;
  game.elapsed += dt;

  let ax = 0, ay = 0;
  if (keys.has('left')) ax -= 1;
  if (keys.has('right')) ax += 1;
  if (keys.has('up')) ay -= 1;
  if (keys.has('down')) ay += 1;
  if (ax || ay) { game.pathQueue = []; game.waypoint = null; }
  else if (game.pathQueue.length) {
    const target = game.pathQueue[0];
    const dx = target.x + 0.5 - game.player.x, dy = target.y + 0.5 - game.player.y;
    if (Math.hypot(dx, dy) < 0.09) game.pathQueue.shift();
    else { ax = dx; ay = dy; }
    if (!game.pathQueue.length) game.waypoint = null;
  }
  const sprint = keys.has('sprint') ? 1.45 : 1;
  const speed = 4.6 * sprint;
  const len = Math.hypot(ax, ay) || 1;
  const wantX = (ax / len) * speed, wantY = (ay / len) * speed;
  const ease = Math.min(1, dt * 14);
  game.player.vx += (wantX - game.player.vx) * ease;
  game.player.vy += (wantY - game.player.vy) * ease;
  if (Math.abs(game.player.vx) > 0.4) game.player.face = Math.sign(game.player.vx);

  const p = game.player;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (!collides(nx, p.y)) p.x = nx; else if (Math.abs(p.vx) > 2.4) audio.bump();
  if (!collides(p.x, ny)) p.y = ny; else if (Math.abs(p.vy) > 2.4) audio.bump();

  const cellX = Math.floor(p.x), cellY = Math.floor(p.y);
  if (cellX !== p.cellX || cellY !== p.cellY) {
    p.cellX = cellX; p.cellY = cellY;
    game.steps++;
    if (game.steps % 2 === 0) audio.step();
    reveal();
  }

  for (const shard of game.shards) {
    if (shard.taken) continue;
    if (Math.hypot(p.x - (shard.x + 0.5), p.y - (shard.y + 0.5)) < 0.52) {
      shard.taken = true;
      game.shardsTaken++;
      audio.shard(game.shardsTaken - 1);
      burst(shard.x + 0.5, shard.y + 0.5, '#ffb84d', 18);
      toast(game.shardsTaken === game.shards.length
        ? 'Every ember shard gathered. Now the gate.'
        : `Ember shard ${game.shardsTaken} of ${game.shards.length}`);
    }
  }

  const diff = DIFFS[game.difficulty];
  for (const wisp of game.wisps) {
    const dx = wisp.tx - wisp.x, dy = wisp.ty - wisp.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.06) {
      const options = neighbours(game.maze, wisp.cellX, wisp.cellY);
      // Wisps drift, but lean toward the lantern when it is near.
      options.sort((a, b) =>
        (Math.hypot(a.x - p.x, a.y - p.y) + Math.random() * 3.2) -
        (Math.hypot(b.x - p.x, b.y - p.y) + Math.random() * 3.2));
      const next = options[0];
      if (next) { wisp.cellX = next.x; wisp.cellY = next.y; wisp.tx = next.x + 0.5; wisp.ty = next.y + 0.5; }
    } else {
      wisp.x += (dx / d) * diff.wispSpeed * dt;
      wisp.y += (dy / d) * diff.wispSpeed * dt;
    }
    if (Math.hypot(p.x - wisp.x, p.y - wisp.y) < 0.55 && game.animT > game.wispCooldownUntil) {
      game.wispCooldownUntil = game.animT + 2.5;
      game.penalty += 5;
      game.flashUntil = game.animT + 0.45;
      audio.wisp();
      burst(p.x, p.y, '#a8d8ff', 22, 3);
      toast('A wisp touched your light: +5 seconds');
      const far = game.shards.find((s) => !s.taken) || game.goal;
      wisp.x = wisp.tx = far.x + 0.5; wisp.y = wisp.ty = far.y + 0.5;
      wisp.cellX = far.x; wisp.cellY = far.y;
    }
  }

  if (cellX === game.goal.x && cellY === game.goal.y &&
      Math.hypot(p.x - (game.goal.x + 0.5), p.y - (game.goal.y + 0.5)) < 0.55) {
    winRun();
  }
}

function totalTime() { return game.elapsed + game.penalty; }
function mapPercent() {
  return Math.round((game.exploredCount / (game.maze.cols * game.maze.rows)) * 100);
}
function rating() {
  const par = game.solutionLength * DIFFS[game.difficulty].par * 0.62;
  let score = 0;
  if (totalTime() <= par) score += 2; else if (totalTime() <= par * 1.7) score += 1;
  if (game.shardsTaken === game.shards.length) score += 2;
  else if (game.shardsTaken >= Math.ceil(game.shards.length / 2)) score += 1;
  if (game.steps <= game.solutionLength * 1.35) score += 1;
  return Math.max(1, Math.min(5, score));
}

function winRun() {
  game.state = 'won';
  audio.gate();
  audio.stopDrone();
  burst(game.goal.x + 0.5, game.goal.y + 0.5, '#ffd97a', 60, 3.6);
  burst(game.goal.x + 0.5, game.goal.y + 0.5, '#7fe7d2', 40, 2.6);
  const key = `${game.level}-${game.difficulty}`;
  const t = Math.round(totalTime() * 10) / 10;
  if (!game.best[key] || t < game.best[key]) {
    game.best[key] = t;
    localStorage.setItem('emberwick-best', JSON.stringify(game.best));
  }
  statusEl.textContent = `Gate reached in ${formatTime(totalTime())}, ${game.steps} steps.`;
}

function formatTime(s) {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

// ---------- drawing ----------

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7 + game.maze.seed * 0.001) * 43758.5453;
  return h - Math.floor(h);
}

function drawBackdrop() {
  const g = ctx.createRadialGradient(430, 360, 80, 640, 400, 900);
  g.addColorStop(0, '#17264d');
  g.addColorStop(0.55, '#0d1734');
  g.addColorStop(1, '#060b1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // distant stars and drifting fireflies behind the stone
  for (let i = 0; i < 90; i++) {
    const sx = hash2(i, 3) * W, sy = hash2(i, 9) * H;
    ctx.fillStyle = `rgba(210,228,255,${0.12 + 0.3 * hash2(i, 5)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
}

function drawMaze() {
  const o = mazeOrigin();
  const { cols, rows, walls } = game.maze;
  const preview = game.state === 'title';
  // stone slab under the whole labyrinth
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  roundRect(o.x - 14, o.y - 14, cols * o.cs + 28, rows * o.cs + 28, 22);
  ctx.fillStyle = '#101c3a';
  ctx.fill();
  ctx.restore();
  roundRect(o.x - 14, o.y - 14, cols * o.cs + 28, rows * o.cs + 28, 22);
  ctx.strokeStyle = 'rgba(255,201,102,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const known = preview || game.explored[y * cols + x];
      const cx = px(x, o), cy = py(y, o);
      if (!known) {
        ctx.fillStyle = '#0a1330';
        ctx.fillRect(cx, cy, o.cs + 1, o.cs + 1);
        continue;
      }
      const near = Math.hypot(x + 0.5 - game.player.x, y + 0.5 - game.player.y);
      const dim = preview ? 0.62 : Math.max(0.52, 1 - near / 11);
      ctx.fillStyle = (x + y) % 2 ? `rgba(38,58,102,${dim})` : `rgba(30,47,86,${dim})`;
      ctx.fillRect(cx, cy, o.cs + 1, o.cs + 1);
      if (hash2(x, y) > 0.82) { // worn flagstone speckle
        ctx.fillStyle = `rgba(160,200,230,${0.10 * dim})`;
        ctx.beginPath();
        ctx.ellipse(cx + o.cs * (0.25 + hash2(y, x) * 0.5), cy + o.cs * 0.6, o.cs * 0.16, o.cs * 0.07, 0.4, 0, 6.29);
        ctx.fill();
      }
    }
  }

  // start hearth
  drawHearth(o);
  for (const shard of game.shards) if (!shard.taken) drawShard(o, shard);

  // walls: shadow pass, stone pass, moonlit top edge, moss
  const segs = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const w = walls[y * cols + x];
      const known = preview || game.explored[y * cols + x] ||
        (x > 0 && game.explored[y * cols + x - 1]) || (y > 0 && game.explored[(y - 1) * cols + x]);
      if (!known) continue;
      if (w & 8) segs.push([x, y, x + 1, y]);
      if (w & 4) segs.push([x, y, x, y + 1]);
      if (y === rows - 1 && (w & 2)) segs.push([x, y + 1, x + 1, y + 1]);
      if (x === cols - 1 && (w & 1)) segs.push([x + 1, y, x + 1, y + 1]);
    }
  }
  ctx.lineCap = 'round';
  const passes = [
    { dy: o.cs * 0.10, width: o.cs * 0.40, colour: 'rgba(3,6,18,0.55)' },
    { dy: 0, width: o.cs * 0.42, colour: '#2c5f63' },
    { dy: -o.cs * 0.06, width: o.cs * 0.26, colour: '#3f8a80' },
    { dy: -o.cs * 0.14, width: o.cs * 0.05, colour: 'rgba(168,240,214,0.55)' },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.colour;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segs) {
      ctx.moveTo(px(x1, o), py(y1, o) + pass.dy);
      ctx.lineTo(px(x2, o), py(y2, o) + pass.dy);
    }
    ctx.stroke();
  }
  // moss tufts and the odd gold rune on the stone
  for (const [x1, y1, x2, y2] of segs) {
    const h = hash2(x1 * 3 + x2, y1 * 5 + y2);
    if (h < 0.55) continue;
    const mx = px((x1 + x2) / 2, o) + (h - 0.7) * o.cs * 0.4;
    const my = py((y1 + y2) / 2, o) - o.cs * 0.10;
    ctx.fillStyle = h > 0.93 ? 'rgba(255,201,102,0.9)' : 'rgba(94,201,128,0.55)';
    ctx.beginPath();
    ctx.arc(mx, my, o.cs * (h > 0.93 ? 0.045 : 0.09), 0, 6.29);
    ctx.fill();
  }

  if (game.waypoint) {
    const wx = px(game.waypoint.x + 0.5, o), wy = py(game.waypoint.y + 0.5, o);
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, wy, o.cs * (0.30 + 0.06 * Math.sin(game.animT * 6)), 0, 6.29);
    ctx.stroke();
  }
  drawKeeper(o);

  // lantern darkness: explored stone stays dim, the keeper's pool glows
  if (!preview) {
    const cx = px(game.player.x, o), cy = py(game.player.y, o);
    const sightPx = DIFFS[game.difficulty].sight * o.cs;
    const dark = ctx.createRadialGradient(cx, cy, sightPx * 0.35, cx, cy, sightPx * 1.25);
    dark.addColorStop(0, 'rgba(4,7,20,0)');
    dark.addColorStop(0.75, 'rgba(4,7,20,0.26)');
    dark.addColorStop(1, 'rgba(4,7,20,0.58)');
    ctx.fillStyle = dark;
    ctx.fillRect(o.x - 14, o.y - 14, cols * o.cs + 28, rows * o.cs + 28);
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, sightPx * 0.95);
    glow.addColorStop(0, 'rgba(255,190,90,0.34)');
    glow.addColorStop(0.5, 'rgba(255,160,70,0.13)');
    glow.addColorStop(1, 'rgba(255,160,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(o.x - 14, o.y - 14, cols * o.cs + 28, rows * o.cs + 28);
  }
  // The gate and its beacon shine through the fog: the way out is
  // always marked, even before its stone is mapped.
  if (!preview) {
    const gx = px(game.goal.x + 0.5, o), gy = py(game.goal.y + 0.5, o);
    const pulse = 0.5 + 0.5 * Math.sin(game.animT * 2.4);
    const beam = ctx.createLinearGradient(gx, gy - o.cs * 3.6, gx, gy);
    beam.addColorStop(0, 'rgba(127,231,210,0)');
    beam.addColorStop(1, `rgba(127,231,210,${0.30 + pulse * 0.18})`);
    ctx.fillStyle = beam;
    ctx.fillRect(gx - o.cs * 0.15, gy - o.cs * 3.6, o.cs * 0.30, o.cs * 3.6);
  }
  drawGate(o);
  for (const wisp of game.wisps) drawWisp(o, wisp);
  // fireflies
  for (const f of game.fireflies) {
    const fx = o.x + ((f.x + Math.sin(game.animT * f.speed + f.phase) * 0.012) % 1) * cols * o.cs;
    const fy = o.y + f.y * rows * o.cs + Math.cos(game.animT * f.speed * 1.3 + f.phase) * 7;
    const a = 0.25 + 0.55 * Math.abs(Math.sin(game.animT * 1.7 + f.phase));
    ctx.fillStyle = `rgba(255,224,150,${a})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.1, 0, 6.29); ctx.fill();
  }
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(px(p.x, o), py(p.y, o), p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (game.animT < game.flashUntil) {
    ctx.fillStyle = 'rgba(150,205,255,0.20)';
    ctx.fillRect(0, 0, W, H);
  }
}

function drawHearth(o) {
  const cx = px(0.5, o), cy = py(0.5, o);
  ctx.fillStyle = 'rgba(255,170,80,0.20)';
  ctx.beginPath(); ctx.arc(cx, cy, o.cs * 0.42, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,102,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, o.cs * 0.30, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#ffd97a';
  ctx.font = `700 ${Math.max(11, o.cs * 0.30)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('S', cx, cy + 1);
}

function drawGate(o) {
  const cx = px(game.goal.x + 0.5, o), cy = py(game.goal.y + 0.5, o);
  const r = o.cs * 0.46;
  const pulse = 1 + Math.sin(game.animT * 3) * 0.05;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.1);
  halo.addColorStop(0, 'rgba(127,231,210,0.55)');
  halo.addColorStop(1, 'rgba(127,231,210,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, 6.29); ctx.fill();
  // stone arch
  ctx.strokeStyle = '#d9b36a';
  ctx.lineWidth = Math.max(4, o.cs * 0.13);
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.55, r * pulse, Math.PI, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * pulse, cy + r * 0.55); ctx.lineTo(cx - r * pulse, cy + r * 0.95);
  ctx.moveTo(cx + r * pulse, cy + r * 0.55); ctx.lineTo(cx + r * pulse, cy + r * 0.95);
  ctx.stroke();
  // swirling portal
  const portal = ctx.createRadialGradient(cx, cy + r * 0.25, 1, cx, cy + r * 0.25, r);
  portal.addColorStop(0, '#eafff8');
  portal.addColorStop(0.45, '#7fe7d2');
  portal.addColorStop(1, '#177e74');
  ctx.fillStyle = portal;
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.28, r * 0.78, r * 0.92, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const a = game.animT * 2.2 + i * 2.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.28, r * (0.28 + i * 0.2), r * (0.34 + i * 0.22), a, a, a + 2.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#eafff8';
  ctx.font = `800 ${Math.max(12, o.cs * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,20,24,0.72)';
  roundRect(cx - r * 0.95, cy - r * 1.62, r * 1.9, r * 0.62, r * 0.3); ctx.fill();
  ctx.fillStyle = '#a9ffe9';
  ctx.fillText('EXIT', cx, cy - r * 1.30);
}

function drawShard(o, shard) {
  const known = game.state === 'title' || game.explored[shard.y * game.maze.cols + shard.x];
  if (!known) return;
  const cx = px(shard.x + 0.5, o);
  const cy = py(shard.y + 0.5, o) + Math.sin(game.animT * 3 + shard.x) * o.cs * 0.06;
  const r = o.cs * 0.26;
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
  halo.addColorStop(0, 'rgba(255,184,77,0.65)');
  halo.addColorStop(1, 'rgba(255,184,77,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(game.animT * 2 + shard.y) * 0.35);
  const grad = ctx.createLinearGradient(0, -r, 0, r);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.5, '#ffb84d');
  grad.addColorStop(1, '#e07b1f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.62, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.62, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff7dd'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawWisp(o, wisp) {
  const known = game.state === 'title' ||
    game.explored[Math.floor(wisp.y) * game.maze.cols + Math.floor(wisp.x)];
  if (!known) return;
  const cx = px(wisp.x, o);
  const cy = py(wisp.y, o) + Math.sin(game.animT * 4 + wisp.phase) * o.cs * 0.07;
  const r = o.cs * 0.30;
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.2);
  halo.addColorStop(0, 'rgba(168,216,255,0.55)');
  halo.addColorStop(1, 'rgba(168,216,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(205,235,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.25, r * 0.78, Math.PI, 0);
  for (let i = 0; i <= 4; i++) {
    const fx = cx + r * 0.78 - (i / 4) * r * 1.56;
    const fy = cy + r * (0.75 + (i % 2 ? 0.28 : 0) + Math.sin(game.animT * 7 + i + wisp.phase) * 0.08);
    ctx.lineTo(fx, fy);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#173a63';
  ctx.beginPath(); ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.13, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.28, cy - r * 0.28, r * 0.13, 0, 6.29); ctx.fill();
}

function drawKeeper(o) {
  const p = game.player;
  const moving = Math.hypot(p.vx, p.vy);
  const bob = Math.sin(game.animT * (moving > 0.5 ? 13 : 3)) * o.cs * 0.035;
  const cx = px(p.x, o), cy = py(p.y, o) + bob;
  const r = o.cs * 0.39;
  ctx.fillStyle = 'rgba(0,0,0,0.40)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r * 0.85, r * 0.30, 0, 0, 6.29); ctx.fill();
  // cloak
  const cloak = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  cloak.addColorStop(0, '#f2a541');
  cloak.addColorStop(1, '#b34a24');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.15);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.2, cx + r * 0.82, cy + r * 0.95);
  ctx.quadraticCurveTo(cx, cy + r * 0.68, cx - r * 0.82, cy + r * 0.95);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.2, cx, cy - r * 1.15);
  ctx.fill();
  ctx.strokeStyle = '#ffe1a8'; ctx.lineWidth = 2.5; ctx.stroke();
  // hood and face
  ctx.fillStyle = '#7c2d1e';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.52, r * 0.58, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath(); ctx.arc(cx + p.face * r * 0.08, cy - r * 0.42, r * 0.42, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2a1608';
  ctx.beginPath(); ctx.arc(cx + p.face * r * 0.20 - r * 0.16, cy - r * 0.46, r * 0.085, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + p.face * r * 0.20 + r * 0.16, cy - r * 0.46, r * 0.085, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#2a1608'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx + p.face * r * 0.20, cy - r * 0.30, r * 0.16, 0.25, Math.PI - 0.25); ctx.stroke();
  // scarf tail
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = r * 0.30;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - p.face * r * 0.3, cy - r * 0.05);
  ctx.quadraticCurveTo(cx - p.face * r * 0.95, cy + r * 0.42 + Math.sin(game.animT * 6) * r * 0.12,
    cx - p.face * r * 1.02, cy + r * 0.88);
  ctx.stroke();
  // lantern in hand
  const lx = cx + p.face * r * 0.95, ly = cy + r * 0.38 + Math.sin(game.animT * 5) * r * 0.08;
  const flicker = 1 + Math.sin(game.animT * 11) * 0.05 + Math.sin(game.animT * 23.7) * 0.03;
  const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 2.6 * flicker);
  halo.addColorStop(0, 'rgba(255,214,120,0.85)');
  halo.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(lx, ly, r * 2.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3a2a12';
  roundRect(lx - r * 0.30, ly - r * 0.42, r * 0.60, r * 0.84, r * 0.14); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(lx - r * 0.20, ly - r * 0.30, r * 0.40, r * 0.60, r * 0.10); ctx.fill();
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.16, 0, 6.29); ctx.fill();
}

function drawButton(x, y, w, h, label, action, opts = {}) {
  buttons.push({ x, y, w, h, action });
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  roundRect(x, y, w, h, 12);
  ctx.fillStyle = opts.primary ? (hover ? '#ffc966' : '#f2a541') : (hover ? '#2b3f6e' : '#1c2a4e');
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffe1a8' : 'rgba(255,201,102,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = opts.primary ? '#2a1608' : '#f4e9d4';
  ctx.font = `800 ${opts.size || 19}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function drawMinimap(x, y, w, h) {
  const { cols, rows, walls } = game.maze;
  const cs = Math.min(w / cols, h / rows);
  const ox = x + (w - cs * cols) / 2, oy = y + (h - cs * rows) / 2;
  roundRect(x - 8, y - 8, w + 16, h + 16, 14);
  ctx.fillStyle = '#0a1229';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,102,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (!game.explored[cy * cols + cx] && game.state !== 'title') continue;
      ctx.fillStyle = 'rgba(74,110,168,0.85)';
      ctx.fillRect(ox + cx * cs, oy + cy * cs, cs + 0.5, cs + 0.5);
    }
  }
  ctx.strokeStyle = 'rgba(127,231,210,0.9)';
  ctx.lineWidth = Math.max(1.4, cs * 0.16);
  ctx.beginPath();
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (!game.explored[cy * cols + cx] && game.state !== 'title') continue;
      const wv = walls[cy * cols + cx];
      if (wv & 8) { ctx.moveTo(ox + cx * cs, oy + cy * cs); ctx.lineTo(ox + (cx + 1) * cs, oy + cy * cs); }
      if (wv & 4) { ctx.moveTo(ox + cx * cs, oy + cy * cs); ctx.lineTo(ox + cx * cs, oy + (cy + 1) * cs); }
      if (cy === rows - 1 && (wv & 2)) { ctx.moveTo(ox + cx * cs, oy + (cy + 1) * cs); ctx.lineTo(ox + (cx + 1) * cs, oy + (cy + 1) * cs); }
      if (cx === cols - 1 && (wv & 1)) { ctx.moveTo(ox + (cx + 1) * cs, oy + cy * cs); ctx.lineTo(ox + (cx + 1) * cs, oy + (cy + 1) * cs); }
    }
  }
  ctx.stroke();
  for (const s of game.shards) {
    if (s.taken || (!game.explored[s.y * cols + s.x] && game.state !== 'title')) continue;
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath(); ctx.arc(ox + (s.x + 0.5) * cs, oy + (s.y + 0.5) * cs, Math.max(2.6, cs * 0.22), 0, 6.29); ctx.fill();
  }
  // the gate is always marked: the way out is worth finding
  const gx = ox + (game.goal.x + 0.5) * cs, gy = oy + (game.goal.y + 0.5) * cs;
  ctx.fillStyle = '#7fe7d2';
  ctx.strokeStyle = '#eafff8'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? cs * 0.22 : cs * 0.46;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const sx = gx + Math.cos(a) * r, sy = gy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const pxp = ox + game.player.x * cs, pyp = oy + game.player.y * cs;
  ctx.fillStyle = '#ffd97a';
  ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pxp, pyp, Math.max(4, cs * 0.34), 0, 6.29); ctx.fill(); ctx.stroke();
}

function drawPanel() {
  roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 22);
  const g = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  g.addColorStop(0, '#1a2750');
  g.addColorStop(1, '#0d1734');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,102,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const cx = PANEL.x + PANEL.w / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '800 31px Georgia, serif';
  ctx.fillText('EMBERWICK', cx, PANEL.y + 40);
  ctx.fillStyle = '#9fd8cb';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('L A B Y R I N T H', cx, PANEL.y + 68);
  ctx.fillStyle = '#f4e9d4';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`Level ${game.level} · ${levelSpec(game.level).name}`, cx, PANEL.y + 98);

  // big counted run: time and steps nobody can miss
  const statY = PANEL.y + 128;
  const stats = [
    ['TIME', formatTime(totalTime())],
    ['STEPS', String(game.steps)],
    ['SHARDS', `${game.shardsTaken}/${game.shards.length}`],
  ];
  stats.forEach(([label, value], i) => {
    const bx = PANEL.x + 18 + i * 106;
    roundRect(bx, statY, 98, 76, 14);
    ctx.fillStyle = '#0a1229';
    ctx.fill();
    ctx.strokeStyle = 'rgba(159,216,203,0.4)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#9fd8cb';
    ctx.font = '800 14px Verdana, sans-serif';
    ctx.fillText(label, bx + 49, statY + 18);
    ctx.fillStyle = i === 2 ? '#ffb84d' : '#ffffff';
    ctx.font = '800 34px Georgia, serif';
    ctx.fillText(value, bx + 49, statY + 50);
  });
  if (game.penalty) {
    ctx.fillStyle = '#a8d8ff';
    ctx.font = '700 15px Verdana, sans-serif';
    ctx.fillText(`wisp penalty +${game.penalty}s included`, cx, statY + 92);
  }

  ctx.fillStyle = '#f4e9d4';
  ctx.font = '800 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.state === 'title' ? 'MAP PREVIEW' : `MAP ${mapPercent()}% EXPLORED`, PANEL.x + 26, PANEL.y + 248);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7fe7d2';
  ctx.fillText('★ gate', PANEL.x + PANEL.w - 26, PANEL.y + 248);
  roundRect(PANEL.x + 26, PANEL.y + 262, PANEL.w - 52, 12, 6);
  ctx.fillStyle = '#0a1229'; ctx.fill();
  roundRect(PANEL.x + 26, PANEL.y + 262, (PANEL.w - 52) * ((game.state === 'title' ? 100 : mapPercent()) / 100), 12, 6);
  ctx.fillStyle = '#2dd4bf'; ctx.fill();
  drawMinimap(PANEL.x + 26, PANEL.y + 290, PANEL.w - 52, 252);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9d6f2';
  ctx.font = '600 15.5px Verdana, sans-serif';
  const lines = [
    'WASD / arrows — walk',
    'Click mapped stone — stroll there',
    'Shift hurry · P pause · R restart',
    '◆ shards hide in dead ends',
    'Pale wisps cost you +5 seconds',
  ];
  lines.forEach((line, i) => ctx.fillText(line, PANEL.x + 28, PANEL.y + 572 + i * 26));

  const by = PANEL.y + PANEL.h - 58;
  drawButton(PANEL.x + 18, by, 98, 42, game.state === 'paused' ? 'RESUME' : 'PAUSE', togglePause, { size: 16 });
  drawButton(PANEL.x + 124, by, 98, 42, 'RESTART', () => restart(), { size: 16 });
  drawButton(PANEL.x + 230, by, 96, 42, audio.enabled ? 'SOUND ON' : 'MUTED', toggleSound, { size: 15 });
}

function drawOverlayCard(x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  roundRect(x, y, w, h, 26);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(26,39,80,0.96)');
  g.addColorStop(1, 'rgba(10,18,41,0.96)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  roundRect(x, y, w, h, 26);
  ctx.strokeStyle = 'rgba(255,201,102,0.75)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawTitle() {
  ctx.fillStyle = 'rgba(4,7,20,0.34)';
  ctx.fillRect(0, 0, MAZE_RECT.x + MAZE_RECT.w + 12, H);
  const x = 92, y = 108, w = 712, h = 584;
  drawOverlayCard(x, y, w, h);
  const cx = x + w / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fd8cb';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('A  M O O N L I T  M A Z E  O F  S T O N E  A N D  E M B E R S', cx, y + 52);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '800 84px Georgia, serif';
  ctx.fillText('EMBERWICK', cx, y + 122);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px Georgia, serif';
  ctx.fillText('LABYRINTH', cx, y + 188);
  ctx.fillStyle = '#f4e9d4';
  ctx.font = '600 21px Verdana, sans-serif';
  ctx.fillText('Carry your lantern to the glowing gate.', cx, y + 246);
  ctx.fillText('Gather ember shards. Mind the wisps.', cx, y + 278);
  ctx.fillStyle = '#c9d6f2';
  ctx.font = '600 17px Verdana, sans-serif';
  ctx.fillText('Every run is timed and counted. The map fills as you walk.', cx, y + 316);

  Object.keys(DIFFS).forEach((key, i) => {
    const bx = x + 76 + i * 196;
    const active = game.difficulty === key;
    drawButton(bx, y + 348, 172, 64, DIFFS[key].label, () => { game.difficulty = key; audio.click(); reveal(); },
      { primary: active, size: 22 });
    ctx.fillStyle = '#9fb4dd';
    ctx.font = '600 13.5px Verdana, sans-serif';
    ctx.fillText(DIFFS[key].blurb, bx + 86, y + 432);
  });
  drawButton(cx - 150, y + 462, 300, 70, '▶  ENTER THE MAZE', startRun, { primary: true, size: 25 });
  ctx.fillStyle = '#9fb4dd';
  ctx.font = '600 16px Verdana, sans-serif';
  ctx.fillText('WASD / arrows or click a mapped cell · Shift to hurry', cx, y + 556);
}

function drawWon() {
  ctx.fillStyle = 'rgba(4,7,20,0.42)';
  ctx.fillRect(0, 0, MAZE_RECT.x + MAZE_RECT.w + 12, H);
  const x = 122, y = 128, w = 652, h = 544;
  drawOverlayCard(x, y, w, h);
  const cx = x + w / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7fe7d2';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText(`LEVEL ${game.level} COMPLETE`, cx, y + 54);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '800 64px Georgia, serif';
  ctx.fillText('GATE REACHED!', cx, y + 116);
  const stars = rating();
  ctx.font = '800 54px Georgia, serif';
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < stars ? '#ffb84d' : 'rgba(160,175,210,0.35)';
    ctx.fillText('★', cx - 116 + i * 58, y + 182);
  }
  const rows = [
    ['TIME', formatTime(totalTime())],
    ['STEPS', String(game.steps)],
    ['EMBER SHARDS', `${game.shardsTaken} of ${game.shards.length}`],
    ['MAP EXPLORED', `${mapPercent()}%`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 238 + i * 52;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fd8cb';
    ctx.font = '800 17px Verdana, sans-serif';
    ctx.fillText(label, x + 92, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px Georgia, serif';
    ctx.fillText(value, x + w - 92, ry);
    ctx.textAlign = 'center';
  });
  const best = game.best[`${game.level}-${game.difficulty}`];
  if (best) {
    ctx.fillStyle = '#c9d6f2';
    ctx.font = '600 16px Verdana, sans-serif';
    ctx.fillText(`Best on ${DIFFS[game.difficulty].label}: ${formatTime(best)}`, cx, y + 452);
  }
  drawButton(cx - 238, y + 472, 224, 58, 'PLAY AGAIN', () => restart(), { size: 20 });
  drawButton(cx + 14, y + 472, 224, 58, 'NEXT LEVEL ▶', () => {
    newRun(game.level + 1, baseSeed + game.level * 104729);
    game.state = 'playing';
    audio.wake(); audio.startDrone();
    toast(`Level ${game.level}: ${levelSpec(game.level).name}`);
  }, { primary: true, size: 20 });
}

function drawPaused() {
  ctx.fillStyle = 'rgba(4,7,20,0.55)';
  ctx.fillRect(0, 0, MAZE_RECT.x + MAZE_RECT.w + 12, H);
  const x = 222, y = 252, w = 452, h = 296;
  drawOverlayCard(x, y, w, h);
  const cx = x + w / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '800 56px Georgia, serif';
  ctx.fillText('PAUSED', cx, y + 76);
  ctx.fillStyle = '#f4e9d4';
  ctx.font = '600 19px Verdana, sans-serif';
  ctx.fillText(`Time ${formatTime(totalTime())} · ${game.steps} steps so far`, cx, y + 132);
  drawButton(cx - 130, y + 168, 260, 60, 'KEEP WALKING', togglePause, { primary: true, size: 21 });
}

function drawToast() {
  if (!game.toast || game.animT > game.toastUntil) return;
  ctx.font = '800 21px Verdana, sans-serif';
  const w = ctx.measureText(game.toast).width + 52;
  const x = (MAZE_RECT.x + MAZE_RECT.w / 2) - w / 2, y = 40;
  roundRect(x, y, w, 48, 24);
  ctx.fillStyle = 'rgba(10,18,41,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,102,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(game.toast, x + w / 2, y + 25);
}

function draw() {
  buttons.length = 0;
  drawBackdrop();
  drawMaze();
  drawPanel();
  if (game.state === 'title') drawTitle();
  else if (game.state === 'won') drawWon();
  else if (game.state === 'paused') drawPaused();
  drawToast();
}

// ---------- flow and input ----------

function startRun() {
  audio.wake();
  audio.click();
  audio.startDrone();
  game.state = 'playing';
  toast('Find the glowing gate ★');
  statusEl.textContent = 'Run started. Find the glowing gate.';
}
function restart() {
  newRun(game.level, baseSeed + game.level * 104729 + Math.floor(Math.random() * 997));
  game.state = 'playing';
  audio.wake(); audio.startDrone();
  toast(`Level ${game.level}: ${levelSpec(game.level).name}`);
}
function togglePause() {
  if (game.state === 'playing') { game.state = 'paused'; audio.stopDrone(); }
  else if (game.state === 'paused') { game.state = 'playing'; audio.wake(); audio.startDrone(); }
}
function toggleSound() {
  audio.enabled = !audio.enabled;
  if (!audio.enabled) audio.stopDrone();
  else { audio.wake(); if (game.state === 'playing') audio.startDrone(); }
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};
addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyR' && game.state !== 'title') restart();
  if (e.code === 'KeyM') toggleSound();
  if ((e.code === 'Enter' || e.code === 'Space') && game.state === 'title') startRun();
  audio.wake();
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });

const mouse = { x: -1, y: -1 };
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener('pointermove', (e) => { Object.assign(mouse, toGame(e)); });
canvas.addEventListener('pointerdown', (e) => {
  audio.wake();
  const at = toGame(e);
  Object.assign(mouse, at);
  for (const b of [...buttons].reverse()) {
    if (at.x >= b.x && at.x <= b.x + b.w && at.y >= b.y && at.y <= b.y + b.h) { b.action(); return; }
  }
  if (game.state !== 'playing') return;
  const o = mazeOrigin();
  const cellX = Math.floor((at.x - o.x) / o.cs), cellY = Math.floor((at.y - o.y) / o.cs);
  if (cellX < 0 || cellY < 0 || cellX >= game.maze.cols || cellY >= game.maze.rows) return;
  if (!game.explored[cellY * game.maze.cols + cellX]) {
    toast('That stone is still unmapped');
    return;
  }
  const path = shortestPath(game.maze, Math.floor(game.player.x), Math.floor(game.player.y), cellX, cellY);
  if (path.length > 1) {
    game.pathQueue = path.slice(1);
    game.waypoint = { x: cellX, y: cellY };
    audio.click();
  }
});

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

// Deterministic screenshot scenes: real game state, posed mid-run so the
// cover shows the maze, the gate, the filling map and the counted run.
function poseShot() {
  game.animT = 2.35;
  if (shotMode === 'title') { game.state = 'title'; return; }
  const path = shortestPath(game.maze, 0, 0, game.goal.x, game.goal.y);
  const frac = shotMode === 'play' ? 0.52 : shotMode === 'exit' ? 0.88 : 1;
  const at = path[Math.min(path.length - 1, Math.floor(path.length * frac))];
  // Walk the route in the data so the map genuinely fills along it.
  game.explored.fill(0); game.exploredCount = 0;
  const walked = path.slice(0, Math.floor(path.length * frac) + 1);
  for (const cell of walked) {
    game.player.x = cell.x + 0.5; game.player.y = cell.y + 0.5;
    game.player.cellX = cell.x; game.player.cellY = cell.y;
    reveal();
  }
  game.player.x = at.x + 0.5; game.player.y = at.y + 0.5;
  game.player.face = 1;
  game.steps = Math.round(path.length * frac * 1.18);
  game.elapsed = shotMode === 'play' ? 31 : shotMode === 'exit' ? 44 : 49;
  const take = shotMode === 'play' ? 2 : shotMode === 'exit' ? 4 : game.shards.length;
  game.shards.forEach((s, i) => { s.taken = i < take; });
  game.shardsTaken = Math.min(take, game.shards.length);
  if (shotMode === 'exit') {
    game.waypoint = { x: game.goal.x, y: game.goal.y };
    toast('The gate is close. One shard still glints behind you.');
    game.toastUntil = 99;
  }
  if (shotMode === 'win') {
    game.player.x = game.goal.x + 0.5; game.player.y = game.goal.y + 0.5;
    game.state = 'won';
    burst(game.goal.x + 0.5, game.goal.y + 0.5, '#ffd97a', 46, 3.2);
    for (const p of game.particles) p.age = p.life * 0.35;
  } else {
    game.state = 'playing';
  }
}

newRun(1, baseSeed);
if (shotMode) poseShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
