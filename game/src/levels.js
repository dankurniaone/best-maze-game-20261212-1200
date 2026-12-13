// Floodline levels: seeded maze generation and feature placement.
// Every vault is carved by a recursive backtracker, braided with a few
// loops so a wrong turn is a detour rather than a dead stop, then dressed
// with a key, a barred gate on the true route, sluice cranks, pearls in
// the far dead ends, and a checkpoint lantern halfway up.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Seeds picked so the true route plus the key detour lengthens vault by
// vault (72, 90, 102, 118, 126, 150 cells); pars sit at roughly twice a
// perfect autopilot run, tide rates so the water is at your heels by par.
export const LEVELS = [
  { name: 'First Tide', size: 15, seed: 1056, tide: 0.3, par: 22, cranks: 1 },
  { name: 'Brass Sluice', size: 17, seed: 1168, tide: 0.32, par: 27, cranks: 2 },
  { name: 'The Drowned Stair', size: 17, seed: 1262, tide: 0.34, par: 31, cranks: 2 },
  { name: 'Pearl Vault', size: 19, seed: 1127, tide: 0.35, par: 36, cranks: 2 },
  { name: 'Undertow', size: 19, seed: 1312, tide: 0.37, par: 39, cranks: 3 },
  { name: 'The Last Floodgate', size: 21, seed: 1056, tide: 0.39, par: 46, cranks: 3 },
];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function key(x, y) { return y * 64 + x; }

function carveMaze(size, rand, loopScale = 0.55) {
  const grid = Array.from({ length: size }, () => Array(size).fill('#'));
  const stack = [[1, 1]];
  grid[1][1] = '.';
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [x + dx * 2, y + dy * 2])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny][nx] === '#');
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny] = options[Math.floor(rand() * options.length)];
    grid[(y + ny) / 2][(x + nx) / 2] = '.';
    grid[ny][nx] = '.';
    stack.push([nx, ny]);
  }
  // Braid: knock through some walls between two floors, making loops.
  let loops = Math.floor(size * loopScale);
  for (let tries = 0; tries < size * size && loops > 0; tries++) {
    const x = 1 + Math.floor(rand() * (size - 2));
    const y = 1 + Math.floor(rand() * (size - 2));
    if (grid[y][x] !== '#') continue;
    const horiz = grid[y][x - 1] !== '#' && grid[y][x + 1] !== '#';
    const vert = grid[y - 1][x] !== '#' && grid[y + 1][x] !== '#';
    if (horiz !== vert) { grid[y][x] = '.'; loops--; }
  }
  return grid;
}

export function bfsDistances(grid, size, sx, sy, blocked = new Set()) {
  const dist = new Map([[key(sx, sy), 0]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const d = dist.get(key(x, y));
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (grid[ny][nx] === '#' || blocked.has(key(nx, ny))) continue;
      if (!dist.has(key(nx, ny))) { dist.set(key(nx, ny), d + 1); queue.push([nx, ny]); }
    }
  }
  return dist;
}

export function bfsPath(grid, size, sx, sy, tx, ty, blocked = new Set()) {
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (grid[ny][nx] === '#' || blocked.has(key(nx, ny))) continue;
      if (!prev.has(key(nx, ny))) { prev.set(key(nx, ny), [x, y]); queue.push([nx, ny]); }
    }
  }
  if (!prev.has(key(tx, ty))) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
  return path.reverse();
}

function deadEnds(grid, size) {
  const ends = [];
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
    if (grid[y][x] === '#') continue;
    const open = DIRS.filter(([dx, dy]) => grid[y + dy][x + dx] !== '#').length;
    if (open === 1) ends.push([x, y]);
  }
  return ends;
}

// Build one vault: grid plus every feature the engine needs, placed so the
// run always works — the gate sits on the true route, the key is reachable
// without passing it, pearls hide in dead ends away from the safe line.
export function buildLevel(def) {
  const { size } = def;
  const start = [1, size - 2];
  const exit = [size - 2, 1];

  // Carve until the vault has a true choke point: a route cell whose bars
  // cut the gold door off completely, with room for a key on the near side.
  // Braided loops make some seeds bypassable, so those seeds are re-rolled
  // with fewer loops. Deterministic: the same def always builds the same vault.
  let grid = null, route = null, gate = null, beforeGate = null;
  for (let attempt = 0; attempt < 60 && !gate; attempt++) {
    const rand = mulberry32(def.seed + attempt * 7919);
    const candidate = carveMaze(size, rand, Math.max(0.12, 0.55 - attempt * 0.07));
    candidate[start[1]][start[0]] = '.';
    candidate[exit[1]][exit[0]] = '.';
    candidate[start[1] - 1][start[0]] = '.';
    candidate[exit[1]][exit[0] - 1] = '.';
    const candRoute = bfsPath(candidate, size, start[0], start[1], exit[0], exit[1]);
    if (!candRoute || candRoute.length < size) continue;
    const ideal = Math.floor(candRoute.length * 0.58);
    const order = candRoute
      .map((cell, i) => [Math.abs(i - ideal), cell])
      .sort((a, b) => a[0] - b[0]);
    for (const [, [gx, gy]] of order) {
      if ((gx === start[0] && gy === start[1]) || (gx === exit[0] && gy === exit[1])) continue;
      const near = bfsDistances(candidate, size, start[0], start[1],
        new Set([key(gx, gy)]));
      if (!near.has(key(exit[0], exit[1])) && near.size > size * 2.2) {
        grid = candidate; route = candRoute;
        gate = { x: gx, y: gy }; beforeGate = near;
        break;
      }
    }
  }
  if (!gate) throw new Error(`no choke point for ${def.name}`);

  const onRoute = new Set(route.map(([x, y]) => key(x, y)));
  const distStart = bfsDistances(grid, size, start[0], start[1]);

  const ends = deadEnds(grid, size)
    .filter(([x, y]) => !(x === start[0] && y === start[1]) && !(x === exit[0] && y === exit[1]));

  // Key: a dead end on the start side of the gate, as far off-route as we can.
  const keyCandidates = ends
    .filter(([x, y]) => beforeGate.has(key(x, y)) && !onRoute.has(key(x, y)))
    .sort((a, b) => (beforeGate.get(key(b[0], b[1])) - beforeGate.get(key(a[0], a[1]))));
  const keyCell = keyCandidates[0] || route[Math.floor(route.length * 0.3)];
  const brassKey = { x: keyCell[0], y: keyCell[1] };

  // Pearls: three far dead ends, spread apart, none on the key cell.
  const pearlCells = ends
    .filter(([x, y]) => !(x === brassKey.x && y === brassKey.y))
    .sort((a, b) => (distStart.get(key(b[0], b[1])) || 0) - (distStart.get(key(a[0], a[1])) || 0));
  const pearls = [];
  for (const [x, y] of pearlCells) {
    if (pearls.length >= 3) break;
    if (pearls.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 5)) continue;
    pearls.push({ x, y });
  }

  // Cranks: on or beside the route, low enough that the tide matters.
  const cranks = [];
  const crankSpots = [0.3, 0.52, 0.78].slice(0, def.cranks);
  for (const frac of crankSpots) {
    const [x, y] = route[Math.floor(route.length * frac)];
    if (!cranks.some((c) => c.x === x && c.y === y)) cranks.push({ x, y });
  }

  const flagCell = route[Math.floor(route.length * 0.45)];
  const checkpoint = { x: flagCell[0], y: flagCell[1] };

  return {
    def, size, grid, start, exit, gate, brassKey, pearls, cranks, checkpoint,
    routeLength: route.length,
  };
}

export function isWall(level, x, y) {
  if (x < 0 || y < 0 || x >= level.size || y >= level.size) return true;
  return level.grid[y][x] === '#';
}
