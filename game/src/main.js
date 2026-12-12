// Tumblewick: a tilt-board marble maze. Tilt with arrows, WASD or a
// held mouse; sink the brass marble in the exit cup. Holes drop you
// back three seconds, buttons slide brass gates open, slate is slick,
// and every run is timed and counted, tilt by tilt.

import { LEVELS, parseLevel, findRoute } from './levels.js';
import { makeMarble, stepMarble, speedOf, cellOf } from './physics.js';
import { drawBoard, drawMinimap } from './render.js';
import { BoardAudio } from './audio.js';

const boardCanvas = document.getElementById('board');
const mapCanvas = document.getElementById('minimap');
const banner = document.getElementById('banner');
const audio = new BoardAudio();

const game = {
  levelIndex: 0,
  board: null,
  ball: null,
  state: 'title', // title | playing | falling | sinking | won
  tilt: { x: 0, y: 0 },
  tiltTarget: { x: 0, y: 0 },
  keys: new Set(),
  pointer: null,
  elapsed: 0,
  started: false,
  tilts: 0,
  lastTiltDir: '',
  visited: new Set(),
  trail: [],
  particles: [],
  floats: [],
  shake: 0,
  falling: 0,
  sinking: 0,
  checkpointLit: false,
  respawn: null,
  time: 0,
  hotWarnAt: 0,
};

function loadLevel(index) {
  game.levelIndex = index;
  game.board = parseLevel(LEVELS[index]);
  game.ball = makeMarble(game.board.start);
  game.respawn = { ...game.board.start };
  game.checkpointLit = false;
  game.elapsed = 0;
  game.started = false;
  game.tilts = 0;
  game.lastTiltDir = '';
  game.visited = new Set();
  game.trail = [];
  game.particles = [];
  game.floats = [];
  game.falling = 0;
  game.sinking = 0;
  game.tilt = { x: 0, y: 0 };
  game.tiltTarget = { x: 0, y: 0 };
  markVisited();
  document.getElementById('level-name').textContent =
    `Level ${index + 1} · ${game.board.name}`;
  document.getElementById('par-line').textContent =
    `Par ${formatTime(game.board.par)} · best ${bestTime(index)}`;
  updateHud();
}

function bestTime(index) {
  try {
    const raw = localStorage.getItem('tumblewick-best-' + index);
    return raw ? formatTime(Number(raw)) : '—';
  } catch {
    return '—';
  }
}

function saveBest(index, seconds) {
  try {
    const raw = localStorage.getItem('tumblewick-best-' + index);
    if (!raw || seconds < Number(raw)) {
      localStorage.setItem('tumblewick-best-' + index, String(seconds));
    }
  } catch { /* private mode: best times just do not stick */ }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}

function markVisited() {
  const c = cellOf(game.ball);
  for (let y = c.y - 1; y <= c.y + 1; y++) {
    for (let x = c.x - 1; x <= c.x + 1; x++) {
      if (x >= 0 && y >= 0 && x < game.board.w && y < game.board.h) {
        game.visited.add(x + ',' + y);
      }
    }
  }
}

function mapPercent() {
  let floor = 0;
  let seen = 0;
  for (let y = 0; y < game.board.h; y++) {
    for (let x = 0; x < game.board.w; x++) {
      if (game.board.walls.has(x + ',' + y)) continue;
      floor++;
      if (game.visited.has(x + ',' + y)) seen++;
    }
  }
  return floor ? Math.round((seen / floor) * 100) : 0;
}

function starsTaken() {
  return game.board.stars.filter((s) => s.taken).length;
}

function updateHud() {
  document.getElementById('stat-time').textContent = formatTime(game.elapsed);
  document.getElementById('stat-tilts').textContent = String(game.tilts);
  document.getElementById('stat-stars').textContent =
    starsTaken() + '/' + game.board.stars.length;
  const pct = mapPercent();
  document.getElementById('map-label').textContent = `MAP ${pct}% ROLLED`;
  document.getElementById('map-fill').style.width = pct + '%';
}

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 0.8 + Math.random() * 2.2;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      r: 2 + Math.random() * 3.5, life: 0.9, color,
    });
  }
}

function floatText(x, y, text, color) {
  game.floats.push({ x, y, text, color, life: 1.4 });
}

function showBanner(html) {
  banner.innerHTML = `<div class="card">${html}</div>`;
  banner.hidden = false;
}

function hideBanner() {
  banner.hidden = true;
  banner.innerHTML = '';
}

function showTitle() {
  game.state = 'title';
  showBanner(`
    <h2>TUMBLEWICK</h2>
    <p>Tilt the oak board and roll the brass marble<br>into the glowing exit cup.</p>
    <p>Holes cost you 3 seconds. Buttons open brass gates.<br>
    Slate is slick. Stars hide off the safe line.</p>
    <button id="banner-play" type="button">▶ TILT THE BOARD</button>
    <button id="banner-levels" type="button" class="ghost">LEVELS</button>
    <p style="font-size:15px;color:#c9a86a">Arrows / WASD or hold the mouse · Shift for a gentle tilt</p>`);
  document.getElementById('banner-play').onclick = () => startRun();
  document.getElementById('banner-levels').onclick = () => showLevels();
}

function showLevels() {
  game.state = 'title';
  const cells = LEVELS.map((lv, i) =>
    `<button type="button" data-level="${i}">${i + 1}. ${lv.name}<small>par ${formatTime(lv.par)} · best ${bestTime(i)}</small></button>`).join('');
  showBanner(`<h2>BOARDS</h2><div class="level-grid">${cells}</div>`);
  banner.querySelectorAll('[data-level]').forEach((btn) => {
    btn.onclick = () => { loadLevel(Number(btn.dataset.level)); startRun(); };
  });
}

function startRun() {
  hideBanner();
  game.state = 'playing';
  audio.ensure();
}

function winRun() {
  game.state = 'won';
  audio.win();
  audio.setRoll(0);
  burst(game.board.exit.x, game.board.exit.y, '#2fe8c8', 34);
  burst(game.board.exit.x, game.board.exit.y, '#ffcf5e', 24);
  const underPar = game.elapsed <= game.board.par;
  const allStars = starsTaken() === game.board.stars.length;
  const earned = 1 + (allStars ? 1 : 0) + (underPar ? 1 : 0);
  saveBest(game.levelIndex, game.elapsed);
  const next = game.levelIndex + 1 < LEVELS.length;
  showBanner(`
    <h2>SUNK IT!</h2>
    <div class="stars">${'★'.repeat(earned)}${'☆'.repeat(3 - earned)}</div>
    <p>${game.board.name} in <b>${formatTime(game.elapsed)}</b> · ${game.tilts} tilts · ${starsTaken()}/${game.board.stars.length} stars</p>
    <p style="color:#c9a86a">Par ${formatTime(game.board.par)}${underPar ? ' — beaten!' : ''}${allStars ? ' · every star found' : ''}</p>
    ${next ? '<button id="banner-next" type="button">NEXT BOARD ▶</button>' : '<p>That was the deepest board. The marble rests.</p>'}
    <button id="banner-again" type="button" class="ghost">ROLL AGAIN</button>
    <button id="banner-levels" type="button" class="ghost">LEVELS</button>`);
  if (next) {
    document.getElementById('banner-next').onclick = () => {
      loadLevel(game.levelIndex + 1);
      startRun();
    };
  }
  document.getElementById('banner-again').onclick = () => {
    loadLevel(game.levelIndex);
    startRun();
  };
  document.getElementById('banner-levels').onclick = () => showLevels();
  document.getElementById('par-line').textContent =
    `Par ${formatTime(game.board.par)} · best ${bestTime(game.levelIndex)}`;
}

function readTiltTarget() {
  let x = 0;
  let y = 0;
  if (game.keys.has('left')) x -= 1;
  if (game.keys.has('right')) x += 1;
  if (game.keys.has('up')) y -= 1;
  if (game.keys.has('down')) y += 1;
  if (game.pointer) {
    x = game.pointer.x;
    y = game.pointer.y;
  }
  const mag = Math.hypot(x, y);
  if (mag > 1) { x /= mag; y /= mag; }
  if (game.keys.has('gentle')) { x *= 0.42; y *= 0.42; }
  game.tiltTarget = { x, y };
}

function countTilt() {
  const { x, y } = game.tiltTarget;
  if (Math.hypot(x, y) < 0.35) return;
  const dir = Math.sign(Math.round(x * 2)) + ',' + Math.sign(Math.round(y * 2));
  if (dir !== game.lastTiltDir) {
    game.lastTiltDir = dir;
    game.tilts++;
    if (!game.started) game.started = true;
  }
}

function checkPickups() {
  const ball = game.ball;
  for (const star of game.board.stars) {
    if (!star.taken && Math.hypot(ball.x - star.x, ball.y - star.y) < 0.55) {
      star.taken = true;
      audio.star();
      burst(star.x, star.y, '#ffcf5e', 18);
      floatText(star.x, star.y - 0.5, '★', '#ffcf5e');
    }
  }
  for (const btn of game.board.buttons) {
    if (!btn.pressed && Math.hypot(ball.x - btn.x, ball.y - btn.y) < 0.5) {
      btn.pressed = true;
      audio.button();
      burst(btn.x, btn.y, '#e8b45a', 14);
      floatText(btn.x, btn.y - 0.6, 'GATE OPEN', '#ffd98a');
    }
  }
  if (game.board.checkpoint && !game.checkpointLit &&
      Math.hypot(ball.x - game.board.checkpoint.x, ball.y - game.board.checkpoint.y) < 0.6) {
    game.checkpointLit = true;
    game.respawn = { ...game.board.checkpoint };
    audio.star();
    floatText(game.board.checkpoint.x, game.board.checkpoint.y - 0.6, 'CHECKPOINT', '#2fe8c8');
  }
  for (const hole of game.board.holes) {
    if (Math.hypot(ball.x - hole.x, ball.y - hole.y) < 0.24) {
      game.state = 'falling';
      game.falling = 0;
      game.elapsed += 3;
      audio.fall();
      floatText(hole.x, hole.y - 0.6, '+3s', '#ff9a7a');
      return;
    }
  }
  const exitDist = Math.hypot(ball.x - game.board.exit.x, ball.y - game.board.exit.y);
  if (exitDist < 0.36) {
    if (speedOf(ball) < 5.5) {
      game.state = 'sinking';
      game.sinking = 0;
    } else if (game.time - game.hotWarnAt > 1.2) {
      game.hotWarnAt = game.time;
      floatText(game.board.exit.x, game.board.exit.y - 0.8, 'TOO HOT — BRAKE!', '#ff9a7a');
      audio.knock(2);
    }
  }
}

function update(dt) {
  game.time += dt;
  // Gates slide toward open once any button is pressed.
  const anyPressed = game.board.buttons.some((b) => b.pressed);
  for (const gate of game.board.gates) {
    if (anyPressed && gate.open < 1) gate.open = Math.min(1, gate.open + dt * 1.6);
  }
  // Particles and floats always drift.
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 3.2 * dt;
    p.life -= dt * 1.1;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floats) {
    f.y -= dt * 0.55;
    f.life -= dt;
  }
  game.floats = game.floats.filter((f) => f.life > 0);
  game.shake = Math.max(0, game.shake - dt * 26);

  if (game.state === 'falling') {
    game.falling += dt * 2.4;
    if (game.falling >= 1) {
      game.ball = makeMarble(game.respawn);
      game.falling = 0;
      game.trail = [];
      game.state = 'playing';
      burst(game.ball.x, game.ball.y, '#fff3d6', 10);
    }
    return;
  }
  if (game.state === 'sinking') {
    game.sinking += dt * 2.2;
    game.ball.x += (game.board.exit.x - game.ball.x) * dt * 9;
    game.ball.y += (game.board.exit.y - game.ball.y) * dt * 9;
    if (game.sinking >= 1) winRun();
    return;
  }
  if (game.state !== 'playing') return;

  readTiltTarget();
  countTilt();
  const ease = 1 - Math.exp(-dt * 7);
  game.tilt.x += (game.tiltTarget.x - game.tilt.x) * ease;
  game.tilt.y += (game.tiltTarget.y - game.tilt.y) * ease;

  const impact = stepMarble(game.board, game.ball, game.tilt, dt);
  if (impact > 1.4) {
    audio.knock(impact);
    game.shake = Math.min(7, impact * 1.1);
  }
  audio.setRoll(speedOf(game.ball));
  if (game.started) game.elapsed += dt;

  game.trail.push({ x: game.ball.x, y: game.ball.y });
  if (game.trail.length > 26) game.trail.shift();
  markVisited();
  checkPickups();
  updateHud();
}

function draw() {
  drawBoard(boardCanvas.getContext('2d'), {
    board: game.board,
    ball: game.ball,
    tilt: game.tilt,
    time: game.time,
    trail: game.trail,
    particles: game.particles,
    floats: game.floats,
    shake: game.shake,
    falling: game.state === 'falling' ? game.falling : (game.state === 'sinking' ? game.sinking * 0.8 : 0),
    checkpointLit: game.checkpointLit,
  });
  drawMinimap(mapCanvas.getContext('2d'), game.board, game.visited, game.ball);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// Input: arrows / WASD tilt, Shift is gentle, R restarts, M mutes.
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'gentle', ShiftRight: 'gentle',
};
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) {
    game.keys.add(KEYMAP[e.code]);
    e.preventDefault();
    if (game.state === 'title') startRun();
  } else if (e.code === 'KeyR') {
    loadLevel(game.levelIndex);
    startRun();
  } else if (e.code === 'KeyM') {
    toggleSound();
  } else if (e.code === 'Enter' && game.state === 'title') {
    startRun();
  }
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) game.keys.delete(KEYMAP[e.code]);
});

// Hold the mouse (or a finger) off-centre to tilt toward it.
function pointerTilt(e) {
  const rect = boardCanvas.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const scale = rect.width * 0.36;
  game.pointer = {
    x: Math.max(-1, Math.min(1, (e.clientX - cx) / scale)),
    y: Math.max(-1, Math.min(1, (e.clientY - cy) / scale)),
  };
}
boardCanvas.addEventListener('pointerdown', (e) => {
  if (game.state === 'title') startRun();
  boardCanvas.setPointerCapture(e.pointerId);
  pointerTilt(e);
});
boardCanvas.addEventListener('pointermove', (e) => {
  if (game.pointer) pointerTilt(e);
});
for (const ev of ['pointerup', 'pointercancel']) {
  boardCanvas.addEventListener(ev, () => { game.pointer = null; });
}

function toggleSound() {
  audio.enabled = !audio.enabled;
  if (!audio.enabled) audio.setRoll(0);
  document.getElementById('btn-sound').textContent = audio.enabled ? 'SOUND ON' : 'SOUND OFF';
}
document.getElementById('btn-restart').onclick = () => { loadLevel(game.levelIndex); startRun(); };
document.getElementById('btn-levels').onclick = () => showLevels();
document.getElementById('btn-sound').onclick = () => toggleSound();

// Screenshot poses: real game state, arranged deterministically so the
// dossier shots show a run mid-flight instead of an idle board.
//   ?shot=cover  Crosswind Halls, marble mid-route, map half rolled
//   ?shot=gate   Brass Gates, button pressed, gate sliding open
//   ?shot=deep   Tumblewick Deep, checkpoint lit near the holes
//   ?shot=win    First Tilt sunk, rating banner over the board
function poseShot(name) {
  const routePose = (levelIndex, frac, seconds, tilts, stars) => {
    loadLevel(levelIndex);
    const board = game.board;
    const route = findRoute(board,
      { x: Math.floor(board.start.x), y: Math.floor(board.start.y) },
      { x: Math.floor(board.exit.x), y: Math.floor(board.exit.y) }, true);
    const at = Math.min(route.length - 1, Math.floor(route.length * frac));
    for (let i = 0; i <= at; i++) {
      game.ball.x = route[i].x;
      game.ball.y = route[i].y;
      markVisited();
      const c = cellOf(game.ball);
      for (let y = c.y - 3; y <= c.y + 3; y++) {
        for (let x = c.x - 3; x <= c.x + 3; x++) {
          if (x >= 0 && y >= 0 && x < board.w && y < board.h) {
            game.visited.add(x + ',' + y);
          }
        }
      }
    }
    game.trail = route.slice(Math.max(0, at - 14), at + 1)
      .map((p) => ({ x: p.x, y: p.y }));
    board.stars.slice(0, stars).forEach((s) => { s.taken = true; });
    game.elapsed = seconds;
    game.tilts = tilts;
    game.started = true;
    game.state = 'playing';
    hideBanner();
    updateHud();
  };
  if (name === 'cover') {
    routePose(4, 0.74, 23.4, 14, 1);
    game.tilt = { x: 0.55, y: 0.3 };
  } else if (name === 'gate') {
    routePose(2, 0.86, 31.7, 19, 2);
    game.board.buttons.forEach((b) => { b.pressed = true; });
    game.board.gates.forEach((g) => { g.open = 0.55; });
    game.tilt = { x: 0.4, y: 0.65 };
  } else if (name === 'deep') {
    routePose(5, 0.68, 47.2, 26, 1);
    game.checkpointLit = true;
    game.tilt = { x: -0.3, y: 0.6 };
  } else if (name === 'win') {
    routePose(0, 1, 19.8, 11, 3);
    game.ball.x = game.board.exit.x;
    game.ball.y = game.board.exit.y;
    winRun();
  }
}

loadLevel(0);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) poseShot(shot);
else showTitle();
requestAnimationFrame(frame);
