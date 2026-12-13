// TURNVAULT self-test: every vault must be shaped right, carry a key, an
// exit and three sigils, and be solvable in the generous reachability
// model (walk, turn gravity, fall). Then an autopilot with random inputs
// and random gravity turns must never produce NaN, leave the vault, or
// wedge a crate inside a wall, across many seeds per vault.
// Run: node tools/selftest.mjs

import { VAULTS, buildVault, reachableCells } from '../game/src/levels.js';
import { createRun, mappedPercent, stepRun, turnGravity } from '../game/src/engine.js';

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (let i = 0; i < VAULTS.length; i++) {
  const def = VAULTS[i];
  const vault = buildVault(i);
  const widths = new Set(def.rows.map((r) => r.length));
  check(`vault ${i + 1} rectangular`, widths.size === 1, [...widths].join(','));
  check(`vault ${i + 1} has key and exit`, Boolean(vault.brassKey) && Boolean(vault.exit));
  check(`vault ${i + 1} has three sigils`, vault.sigils.length === 3,
    `found ${vault.sigils.length}`);

  const blockedByGate = new Set();
  if (vault.gate) blockedByGate.add(vault.gate.x + ',' + vault.gate.y);
  // A portcullis only blocks until a plate is reached; the keeper can
  // stand on the plate, and a crate can be parked on it for good.
  let toKey = reachableCells(vault, vault.start, blockedByGate);
  const plateReached = vault.plates.some((p) => toKey.has(p.x + ',' + p.y));
  if (!plateReached) {
    for (const p of vault.portcullis) blockedByGate.add(p.x + ',' + p.y);
    toKey = reachableCells(vault, vault.start, blockedByGate);
  }
  check(`vault ${i + 1} key reachable`, toKey.has(vault.brassKey.x + ',' + vault.brassKey.y));
  const toExit = reachableCells(vault, vault.brassKey, new Set());
  check(`vault ${i + 1} exit reachable with key`,
    toExit.has(vault.exit.x + ',' + vault.exit.y));
  for (const sigil of vault.sigils) {
    check(`vault ${i + 1} sigil reachable`,
      toKey.has(sigil.x + ',' + sigil.y) || toExit.has(sigil.x + ',' + sigil.y),
      `at ${sigil.x},${sigil.y}`);
  }
}

for (let i = 0; i < VAULTS.length; i++) {
  for (let seed = 1; seed <= 24; seed++) {
    const rand = mulberry(seed * 1000 + i);
    const run = createRun(i);
    let sane = true;
    for (let step = 0; step < 60 * 45; step++) {
      if (rand() < 0.012) turnGravity(run, rand() < 0.5 ? 1 : -1);
      const move = rand() < 0.4 ? -1 : rand() < 0.8 ? 1 : 0;
      stepRun(run, { move, jump: rand() < 0.08 }, 1 / 60);
      if (!Number.isFinite(run.px) || !Number.isFinite(run.py)
        || run.px < 0 || run.py < 0
        || run.px > run.vault.w || run.py > run.vault.h) {
        sane = false;
        break;
      }
      for (const crate of run.vault.crates) {
        if (run.vault.walls.has(crate.x + ',' + crate.y)) sane = false;
      }
      if (!sane || run.won) break;
    }
    if (!sane) check(`vault ${i + 1} seed ${seed} stays sane`, false);
  }
  check(`vault ${i + 1} autopilot seeds sane`, true, '24 seeds x 45s');
}

const probe = createRun(0);
for (let step = 0; step < 600; step++) {
  stepRun(probe, { move: step % 120 < 60 ? 1 : -1, jump: step % 90 === 0 }, 1 / 60);
}
check('map fills as the keeper moves', mappedPercent(probe) > 5,
  `mapped ${mappedPercent(probe)}%`);

console.log(failures ? `\n${failures} failure(s)` : '\nall checks passed');
process.exit(failures ? 1 : 0);
