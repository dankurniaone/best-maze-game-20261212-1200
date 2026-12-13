// Floodline main: input, the frame loop, HUD, overlays, best times, and
// the ?shot= poses the screenshots are rendered from.

import { LEVELS, bfsPath, buildLevel, key } from './levels.js';
import {
  AIR_SECONDS, createRun, mappedPercent, routeTo, starsFor, stepRun,
} from './engine.js';
import { drawMinimap, drawScene, spawnParticles } from './render.js';
import { setSound, setTideHush, sfx, soundEnabled, unlockAudio } from './audio.js';

const board = document.getElementById('board');
const bctx = board.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');
const banner = document.getElementById('banner');
const toast = document.getElementById('toast');
const el = (id) => document.getElementById(id);

const shot = new URLSearchParams(location.search).get('shot');
let levelIndex = 0;
let level = buildLevel(LEVELS[0]);
let run = createRun(level);
let keys = new Set();
let toastUntil = 0;
let elapsed = 0;
let splashTimer = 0;

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}

function bestKey(i) { return `floodline-best-${i}`; }
function loadBest(i) {
  try { const v = localStorage.getItem(bestKey(i)); return v ? Number(v) : null; }
  catch { return null; }
}
function saveBest(i, s) {
  try { localStorage.setItem(bestKey(i), String(s)); } catch { /* private mode */ }
}

function showToast(text, seconds = 2.2) {
  toast.textContent = text;
  toast.hidden = false;
  toastUntil = elapsed + seconds;
}

function startLevel(i) {
  levelIndex = i;
  level = buildLevel(LEVELS[i]);
  run = createRun(level);
  banner.hidden = true;
  el('level-name').textContent = `Vault ${i + 1} · ${LEVELS[i].name}`;
  const best = loadBest(i);
  el('par-line').textContent =
    `Par ${fmtTime(LEVELS[i].par)}${best ? ` · your best ${fmtTime(best)}` : ''} · tide rises ${LEVELS[i].tide.toFixed(2)} rows/s`;
  updateHud();
}

function showWin() {
  const stars = starsFor(run);
  const prevBest = loadBest(levelIndex);
  if (!prevBest || run.winTime < prevBest) saveBest(levelIndex, run.winTime);
  const last = levelIndex >= LEVELS.length - 1;
  banner.innerHTML = `<div class="card">
    <h2>${last ? 'THE LAST DOOR' : 'DRY LAND!'}</h2>
    <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <p>${LEVELS[levelIndex].name} cleared in <b>${fmtTime(run.winTime)}</b> · par ${fmtTime(LEVELS[levelIndex].par)}</p>
    <p>${run.steps} steps · ${run.pearlsTaken.size}/${level.pearls.length} pearls · ${mappedPercent(run)}% charted${run.deaths ? ` · drowned ${run.deaths}×` : ' · never drowned'}</p>
    <div class="row">
      ${last ? '' : '<button id="btn-next" type="button">NEXT VAULT →</button>'}
      <button id="btn-again" type="button" class="ghost">RUN IT AGAIN</button>
      <button id="btn-vaults" type="button" class="ghost">VAULTS</button>
    </div>
  </div>`;
  banner.hidden = false;
  const next = el('btn-next');
  if (next) next.addEventListener('click', () => startLevel(levelIndex + 1));
  el('btn-again').addEventListener('click', () => startLevel(levelIndex));
  el('btn-vaults').addEventListener('click', showLevels);
}

function showLevels() {
  banner.innerHTML = `<div class="card">
    <h2>THE VAULTS</h2>
    <p>Six flooded vaults. Each tide rises faster.</p>
    <div class="level-grid">
      ${LEVELS.map((l, i) => {
        const best = loadBest(i);
        return `<button type="button" data-level="${i}">${i + 1} · ${l.name}<small>par ${fmtTime(l.par)}${best ? ` · best ${fmtTime(best)}` : ''}</small></button>`;
      }).join('')}
    </div>
    <div class="row"><button id="btn-close" type="button" class="ghost">BACK</button></div>
  </div>`;
  banner.hidden = false;
  banner.querySelectorAll('[data-level]').forEach((b) =>
    b.addEventListener('click', () => startLevel(Number(b.dataset.level))));
  el('btn-close').addEventListener('click', () => { banner.hidden = true; });
}

const EVENT_FX = {
  key: () => { sfx.key(); showToast('🗝 Brass key — the barred gate will open'); },
  gate: () => { sfx.gate(); showToast('Gate open. Up, before the tide!'); },
  pearl: () => { sfx.pearl(); showToast(`Pearl ${run.pearlsTaken.size}/${level.pearls.length}`); },
  crank: () => { sfx.crank(); showToast('⚙ Sluice open — tide draining!'); },
  checkpoint: () => { sfx.checkpoint(); showToast('🏮 Lantern lit — checkpoint set'); },
  drown: () => { sfx.drown(); showToast(`The tide took you. +5s — back to the ${run.checkpoint.lit ? 'lantern' : 'dock'}`); },
  win: () => { sfx.win(); showWin(); },
};

function drainEvents() {
  for (const ev of run.events.splice(0)) {
    spawnParticles(ev.type, ev.x, ev.y);
    if (EVENT_FX[ev.type]) EVENT_FX[ev.type]();
  }
}

function updateHud() {
  el('stat-time').textContent = fmtTime(run.time);
  el('stat-steps').textContent = String(run.steps);
  el('stat-pearls').textContent = `${run.pearlsTaken.size}/${level.pearls.length}`;
  const airPct = Math.max(0, (run.air / AIR_SECONDS) * 100);
  const fill = el('air-fill');
  fill.style.width = `${airPct}%`;
  fill.className = run.submerged && airPct < 45 ? 'low' : '';
  el('air-label').textContent = run.submerged ? 'AIR — GET UP!' : 'AIR';
  el('key-label').textContent = run.gateOpen
    ? 'gate: open'
    : run.hasKey ? '🗝 key carried' : 'key: not yet';
  const pct = mappedPercent(run);
  el('map-label').textContent = `MAP ${pct}% CHARTED`;
  el('map-fill').style.width = `${pct}%`;
}

function inputVector() {
  let x = 0, y = 0;
  if (keys.has('arrowleft') || keys.has('a')) x -= 1;
  if (keys.has('arrowright') || keys.has('d')) x += 1;
  if (keys.has('arrowup') || keys.has('w')) y -= 1;
  if (keys.has('arrowdown') || keys.has('s')) y += 1;
  return { x, y, sprint: keys.has('shift') };
}

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  elapsed += dt;
  if (!shot) {
    if (banner.hidden) stepRun(run, inputVector(), dt);
    drainEvents();
    if (toastUntil && elapsed > toastUntil) { toast.hidden = true; toastUntil = 0; }
    if (run.moving && run.submerged) {
      splashTimer -= dt;
      if (splashTimer <= 0) {
        splashTimer = 0.22;
        spawnParticles('splash', run.px, run.tideY);
        sfx.splash();
      }
    }
    const tideNear = Math.max(0, Math.min(1, 1 - (run.tideY - run.py) / 7));
    setTideHush(tideNear, run.submerged);
    updateHud();
  }
  drawScene(bctx, run, board.width, elapsed, shot ? 0.016 : dt);
  drawMinimap(mctx, run, minimap.width);
  requestAnimationFrame(frame);
}

// --- screenshot poses -----------------------------------------------------
// Deterministic mid-run states, rendered by tools/shots.py. Each pose puts
// the keeper on the true route with the tide up, the map partly charted,
// and the counters mid-run, so the sheet shows a game being played.
function revealRoute(uptoFrac) {
  const route = bfsPath(level.grid, level.size,
    level.start[0], level.start[1], level.exit[0], level.exit[1]);
  const upto = Math.min(route.length - 1, Math.floor(route.length * uptoFrac));
  for (let i = 0; i <= upto; i++) {
    const [x, y] = route[i];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < level.size && ny < level.size
        && Math.abs(dx) + Math.abs(dy) <= 4) run.visited.add(key(nx, ny));
    }
  }
  return route;
}

function poseAt(route, frac) {
  const [x, y] = route[Math.floor(route.length * frac)];
  run.px = x + 0.5;
  run.py = y + 0.5;
  run.facing = 1;
  run.moving = true;
}

function setupShot(name) {
  if (name === 'cover') {
    startLevel(2);
    const route = revealRoute(0.62);
    // Keeper mid-vault, dry, tide below: the cover's hero.
    let best = Math.floor(route.length * 0.47);
    for (let i = Math.floor(route.length * 0.3); i < route.length * 0.72; i++) {
      const y = route[i][1];
      if (y > level.size * 0.3 && y < level.size * 0.52
        && Math.abs(y - level.size * 0.42) < Math.abs(route[best][1] - level.size * 0.42)) best = i;
    }
    run.px = route[best][0] + 0.5;
    run.py = route[best][1] + 0.5;
    run.facing = 1;
    run.moving = true;
    run.tideY = level.size * 0.56;
    run.time = 27.4; run.steps = 86;
    run.hasKey = true;
    run.pearlsTaken.add(0);
    run.checkpoint = { x: level.checkpoint.x, y: level.checkpoint.y, lit: true };
    spawnParticles('splash', run.px, run.tideY);
  } else if (name === 'drain') {
    startLevel(3);
    const route = revealRoute(0.5);
    const crank = run.cranks[0];
    run.px = crank.x + 1.35; run.py = crank.y + 0.5;
    run.facing = -1;
    run.moving = true;
    crank.spin = 1; crank.cooldown = 17;
    run.tideY = level.size * 0.6;
    run.time = 31.8; run.steps = 104;
    run.pearlsTaken.add(0); run.pearlsTaken.add(1);
    spawnParticles('crank', crank.x + 0.5, crank.y + 0.5);
    showToast('⚙ Sluice open — tide draining!', 999);
  } else if (name === 'deep') {
    startLevel(5);
    const route = revealRoute(0.8);
    // A high cell on the route, tide already at the keeper's waist.
    let best = Math.floor(route.length * 0.74);
    for (let i = Math.floor(route.length * 0.55); i < route.length * 0.88; i++) {
      if (route[i][1] < route[best][1]) best = i;
    }
    run.px = route[best][0] + 0.5;
    run.py = route[best][1] + 0.5;
    run.facing = 1;
    run.moving = true;
    run.tideY = run.py - 0.42;
    run.submerged = true;
    run.air = AIR_SECONDS * 0.55;
    run.time = 52.6; run.steps = 168;
    run.hasKey = true; run.gateOpen = true; run.gateAnim = 1;
    run.pearlsTaken.add(0); run.pearlsTaken.add(2);
    run.checkpoint = { x: level.checkpoint.x, y: level.checkpoint.y, lit: true };
    spawnParticles('splash', run.px, run.tideY);
  } else if (name === 'win') {
    startLevel(1);
    const route = revealRoute(1);
    poseAt(route, 0.99);
    run.tideY = level.size * 0.48;
    run.time = 39.2; run.steps = 121;
    run.hasKey = true; run.gateOpen = true; run.gateAnim = 1;
    run.pearlsTaken.add(0); run.pearlsTaken.add(1); run.pearlsTaken.add(2);
    run.won = true; run.winTime = 39.2;
    spawnParticles('win', level.exit[0] + 0.5, level.exit[1] + 0.5);
    showWin();
  }
  updateHud();
}

// --- wiring ---------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  unlockAudio();
  if (k === 'r') startLevel(levelIndex);
  if (k === 'm') toggleSound();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

board.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const rect = board.getBoundingClientRect();
  const cellPx = rect.width / level.size;
  const tx = Math.floor((e.clientX - rect.left) / cellPx);
  const ty = Math.floor((e.clientY - rect.top) / cellPx);
  if (tx >= 0 && ty >= 0 && tx < level.size && ty < level.size) {
    if (!routeTo(run, tx, ty)) sfx.bump();
  }
});

function toggleSound() {
  setSound(!soundEnabled());
  el('btn-sound').textContent = soundEnabled() ? 'SOUND ON' : 'SOUND OFF';
  if (soundEnabled()) unlockAudio();
}

el('btn-restart').addEventListener('click', () => { unlockAudio(); startLevel(levelIndex); });
el('btn-levels').addEventListener('click', () => { unlockAudio(); showLevels(); });
el('btn-sound').addEventListener('click', toggleSound);

startLevel(0);
if (shot) setupShot(shot);
requestAnimationFrame(frame);
