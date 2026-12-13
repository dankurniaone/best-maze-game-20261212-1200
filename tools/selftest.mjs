// Floodline self-test: an autopilot keeper runs every vault headlessly —
// start to brass key, key to gate, gate to gold door, detouring to a
// sluice crank when the tide gets close — and must finish each vault
// without drowning. Also checks pearls and cranks are reachable and the
// map fills. Run: node tools/selftest.mjs

import { LEVELS, bfsDistances, bfsPath, buildLevel, key } from '../game/src/levels.js';
import { createRun, mappedPercent, routeTo, stepRun } from '../game/src/engine.js';

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

function autopilot(level, maxSeconds = 240) {
  const run = createRun(level);
  const dt = 1 / 60;
  let phase = 'key';
  let phaseTime = 0;
  for (let t = 0; t < maxSeconds && !run.won; t += dt) {
    phaseTime += dt;
    if (phase === 'crank' && phaseTime > 14) { phase = run.hasKey ? 'exit' : 'key'; phaseTime = 0; run.path = null; }
    const cellX = Math.floor(run.px), cellY = Math.floor(run.py);
    const tideClose = run.tideY - run.py < 2.2;
    if (phase !== 'crank' && tideClose) {
      const ready = run.cranks.filter((c) => c.cooldown <= 0);
      if (ready.length) {
        const c = ready.sort((a, b) =>
          (Math.abs(a.x - cellX) + Math.abs(a.y - cellY))
          - (Math.abs(b.x - cellX) + Math.abs(b.y - cellY)))[0];
        if (routeTo(run, c.x, c.y)) phase = 'crank';
      }
    }
    if (phase === 'crank' && (!run.path || !run.path.length)) phase = run.hasKey ? 'exit' : 'key';
    if (phase === 'key' && run.hasKey) phase = 'exit';
    if (!run.path || !run.path.length) {
      const target = phase === 'key'
        ? [level.brassKey.x, level.brassKey.y]
        : [level.exit[0], level.exit[1]];
      if (!routeTo(run, target[0], target[1])) {
        // Gate still shut and key phase done: walk to the gate to open it.
        if (!routeTo(run, level.gate.x, level.gate.y)) break;
      }
    }
    stepRun(run, { x: 0, y: 0, sprint: true }, dt);
    run.events.splice(0);
  }
  return run;
}

for (const def of LEVELS) {
  const level = buildLevel(def);
  const dist = bfsDistances(level.grid, level.size, level.start[0], level.start[1]);
  const reachable = (x, y) => dist.has(key(x, y));
  check(`${def.name}: key, gate, cranks, pearls, exit reachable`,
    reachable(level.brassKey.x, level.brassKey.y)
    && reachable(level.gate.x, level.gate.y)
    && level.cranks.every((c) => reachable(c.x, c.y))
    && level.pearls.every((p) => reachable(p.x, p.y))
    && reachable(level.exit[0], level.exit[1]),
    `route ${level.routeLength} cells, pearls ${level.pearls.length}`);

  const beforeGate = bfsDistances(level.grid, level.size,
    level.start[0], level.start[1], new Set([key(level.gate.x, level.gate.y)]));
  check(`${def.name}: key reachable before the gate`,
    beforeGate.has(key(level.brassKey.x, level.brassKey.y))
    && !beforeGate.has(key(level.exit[0], level.exit[1])),
    'gate truly blocks the door');

  const run = autopilot(level);
  check(`${def.name}: autopilot escapes`,
    run.won && run.deaths === 0,
    `time ${run.winTime.toFixed(1)}s (par ${def.par}s), steps ${run.steps}, `
    + `drowned ${run.deaths}x, map ${mappedPercent(run)}%`);
}

// Determinism: same seed, same vault, byte for byte.
const a = buildLevel(LEVELS[2]);
const b = buildLevel(LEVELS[2]);
check('seeded vaults are deterministic',
  JSON.stringify(a.grid) === JSON.stringify(b.grid)
  && a.brassKey.x === b.brassKey.x && a.gate.y === b.gate.y);

// Mouse routing respects the shut gate.
{
  const level = buildLevel(LEVELS[0]);
  const run = createRun(level);
  const blockedRoute = routeTo(run, level.exit[0], level.exit[1]);
  run.hasKey = true;
  run.px = level.gate.x + 0.5; run.py = level.gate.y + 1.5;
  stepRun(run, { x: 0, y: -1, sprint: false }, 1 / 60);
  check('shut gate blocks routing, key opens it',
    blockedRoute === null && run.gateOpen === true);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nall self-tests passed');
process.exit(failures ? 1 : 0);
