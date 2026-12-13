// TURNVAULT entry point: keyboard and mouse input, the game loop, vault
// progression, and deterministic ?shot= poses the maker uses to take the
// screenshots that ship with the game (real renders of this same code).

import { VAULTS } from './levels.js';
import { createRun, gradeFor, stepRun, turnGravity } from './engine.js';
import { drawGame, drawStartOverlay, drawWinOverlay } from './render.js';
import { ensureAudio, playEvent, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let totals = { time: 0, flips: 0, falls: 0, sigils: 0, distance: 0 };
let run = createRun(0, totals);
let started = false;
let finished = false;
let winTimer = 0;
const keys = new Set();

function freshGame() {
  totals = { time: 0, flips: 0, falls: 0, sigils: 0, distance: 0 };
  run = createRun(0, totals);
  finished = false;
  started = true;
}

function prefillMap(target, fraction) {
  const v = target.vault;
  for (let y = 0; y < v.h; y++) {
    for (let x = 0; x < v.w; x++) {
      if (((x * 7 + y * 13) % 10) / 10 < fraction) target.visited.add(x + ',' + y);
    }
  }
}

function poseForShot(name) {
  started = true;
  if (name === 'cover') {
    totals = { time: 83, flips: 14, falls: 1, sigils: 5, distance: 212 };
    run = createRun(2, totals);
    run.gdir = 2;
    run.angle = -Math.PI;
    run.hasKey = true;
    run.px = 9.5;
    run.py = 6.5;
    run.vault.sigils.forEach((s, i) => { s.taken = i === 0; });
    prefillMap(run, 0.72);
  } else if (name === 'plate') {
    totals = { time: 47, flips: 6, falls: 0, sigils: 2, distance: 96 };
    run = createRun(1, totals);
    const plate = run.vault.plates[0];
    const crate = run.vault.crates[0];
    crate.x = plate.x; crate.y = plate.y; crate.fx = plate.x; crate.fy = plate.y;
    run.platePressed = true;
    run.px = 8.5;
    run.py = 9.5;
    prefillMap(run, 0.55);
  } else if (name === 'deep') {
    totals = { time: 214, flips: 41, falls: 3, sigils: 11, distance: 540 };
    run = createRun(5, totals);
    run.gdir = 3;
    run.angle = -Math.PI * 1.5;
    run.hasKey = true;
    run.gateOpen = true;
    run.px = 9.5;
    run.py = 5.5;
    prefillMap(run, 0.85);
  } else if (name === 'win') {
    totals = { time: 286, flips: 58, falls: 4, sigils: 13, distance: 731 };
    run = createRun(5, totals);
    run.hasKey = true;
    finished = true;
    prefillMap(run, 0.95);
  }
}

if (shot) poseForShot(shot);

window.addEventListener('keydown', (event) => {
  ensureAudio();
  const code = event.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(code)) event.preventDefault();
  if (!started) { started = true; return; }
  if (finished && code === 'Enter') { freshGame(); return; }
  if (event.repeat) return;
  keys.add(code);
  if (code === 'KeyQ') turnGravity(run, 1);
  else if (code === 'KeyE') turnGravity(run, -1);
  else if (code === 'KeyR') {
    const keep = totals;
    run = createRun(run.vault.index, keep);
  } else if (code === 'KeyM') toggleMute();
});

window.addEventListener('keyup', (event) => keys.delete(event.code));

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  if (!started) { started = true; return; }
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  if (x < 0.5) turnGravity(run, 1);
  else turnGravity(run, -1);
});

function readInput() {
  let move = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) move -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) move += 1;
  const jump = keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space');
  return { move, jump };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (started && !finished && !shot) {
    stepRun(run, readInput(), dt);
    for (const event of run.events.splice(0)) playEvent(event.type);
    if (run.won) {
      winTimer += dt;
      if (winTimer > 0.9) {
        winTimer = 0;
        if (run.vault.index + 1 < VAULTS.length) {
          run = createRun(run.vault.index + 1, totals);
        } else {
          finished = true;
        }
      }
    }
  }
  const time = shot ? 2.0 : now / 1000;
  drawGame(ctx, run, VAULTS.length, time, (c) => {
    if (finished) drawWinOverlay(c, totals, gradeFor(totals, VAULTS.length));
    else if (!started) drawStartOverlay(c);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
