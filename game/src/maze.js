// Emberwick Labyrinth: seeded maze generation and pathfinding.
// Recursive backtracker for the spine, then a few walls knocked through
// ("braiding") so the labyrinth has loops and real route choices instead
// of one forced corridor with dead ends.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { x: 1, y: 0, bit: 1, opp: 4 },
  { x: 0, y: 1, bit: 2, opp: 8 },
  { x: -1, y: 0, bit: 4, opp: 1 },
  { x: 0, y: -1, bit: 8, opp: 2 },
];

export function generateMaze(cols, rows, seed, braid = 0.14) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = cur.x + d.x, ny = cur.y + d.y;
    walls[cur.y * cols + cur.x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  // Braid: open extra passages, mostly at dead ends, so fleeing a wisp
  // or detouring for a shard is a choice rather than a trap.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const open = DIRS.filter((d) => !(walls[i] & d.bit)).length;
      const chance = open <= 1 ? braid * 2.2 : braid * 0.35;
      if (rng() > chance) continue;
      const closed = DIRS.filter((d) => {
        const nx = x + d.x, ny = y + d.y;
        return (walls[i] & d.bit) && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
      });
      if (!closed.length) continue;
      const d = closed[Math.floor(rng() * closed.length)];
      walls[i] &= ~d.bit;
      walls[(y + d.y) * cols + (x + d.x)] &= ~d.opp;
    }
  }
  return { cols, rows, walls, seed };
}

export function neighbours(maze, x, y) {
  const out = [];
  const w = maze.walls[y * maze.cols + x];
  for (const d of DIRS) {
    if (w & d.bit) continue;
    const nx = x + d.x, ny = y + d.y;
    if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) out.push({ x: nx, y: ny });
  }
  return out;
}

// Breadth-first distances from one cell; -1 where unreachable.
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of neighbours(maze, cur.x, cur.y)) {
      if (dist[n.y * maze.cols + n.x] !== -1) continue;
      dist[n.y * maze.cols + n.x] = dist[cur.y * maze.cols + cur.x] + 1;
      queue.push(n);
    }
  }
  return dist;
}

export function shortestPath(maze, sx, sy, tx, ty) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: sx, y: sy }];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === tx && cur.y === ty) break;
    for (const n of neighbours(maze, cur.x, cur.y)) {
      if (prev[n.y * maze.cols + n.x] !== -2) continue;
      prev[n.y * maze.cols + n.x] = cur.y * maze.cols + cur.x;
      queue.push(n);
    }
  }
  if (prev[ty * maze.cols + tx] === -2) return [];
  const path = [];
  let at = ty * maze.cols + tx;
  while (at !== -1) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
    at = prev[at];
  }
  return path.reverse();
}

// The gate goes on the reachable cell farthest from the start, so a run
// always crosses most of the labyrinth. Shards prefer dead ends and far
// corners: the tempting detours.
export function placeGoalAndShards(maze, shardCount) {
  const dist = distancesFrom(maze, 0, 0);
  let goal = { x: maze.cols - 1, y: maze.rows - 1 }, best = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y * maze.cols + x] > best) { best = dist[y * maze.cols + x]; goal = { x, y }; }
    }
  }
  const rng = makeRng(maze.seed * 7919 + 13);
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if ((x === 0 && y === 0) || (x === goal.x && y === goal.y)) continue;
      const degree = neighbours(maze, x, y).length;
      const score = dist[y * maze.cols + x] + (degree === 1 ? 26 : 0) + rng() * 14;
      candidates.push({ x, y, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const shards = [];
  for (const c of candidates) {
    if (shards.length >= shardCount) break;
    if (shards.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 4)) continue;
    shards.push({ x: c.x, y: c.y, taken: false });
  }
  return { goal, shards, solutionLength: best };
}
