// TURNVAULT vaults: six hand-drawn ASCII mazes. Legend:
//   # wall        . open floor     P player start   E golden exit door
//   K brass key   G key gate       C falling crate  o pressure plate
//   D portcullis (opens while a plate is pressed)   ^ spikes
//   * teal sigil (three per vault, optional, counted at the finish)
// Gravity can point any of the four ways, so a vault is read four times:
// the floor you stand on is a wall after one turn of the vault.

export const VAULTS = [
  {
    name: 'The First Turning',
    hint: 'Q and E turn gravity. The ceiling is a floor that has not happened yet.',
    rows: [
      '###################',
      '#P..*.#.....#.....#',
      '#.##..#..*..#..K..#',
      '#..#.....#.....#..#',
      '#..#.#####.#####..#',
      '#..#.....#.....#..#',
      '#..#####.#.#####..#',
      '#......#.#.#......#',
      '#.####.#.#.#.####.#',
      '#....#...#...#....#',
      '#.*..#####G#####..#',
      '#.........#....E..#',
      '###################',
    ],
  },
  {
    name: 'Crate and Plate',
    hint: 'Crates fall the way gravity points. Park one on the plate.',
    rows: [
      '###################',
      '#P..*.#.......#.*.#',
      '#.##..#..###..#.#.#',
      '#..#.....#....#.#.#',
      '#..#.#####.#.##...#',
      '#..#.....#.#....#.#',
      '#..#####.#.####.#.#',
      '#......#.#....#.#.#',
      '#.####.#.####.#.#.#',
      '#.#..C...#..o...#.#',
      '#.#.######D######.#',
      '#...*...#....K..#E#',
      '###################',
    ],
  },
  {
    name: 'The Spike Gallery',
    hint: 'Spikes bite from whichever side is down. Turn before you land.',
    rows: [
      '###################',
      '#P..#..*..#.......#',
      '#.#.#.###.#.#####.#',
      '#.#...#...#.....#.#',
      '#.#####.#####.#.#.#',
      '#.....#.....#.#.#.#',
      '#.###.#####.#.#.#.#',
      '#...#..*..#...#...#',
      '#.#.#####.#######.#',
      '#.#.....#.....*.#.#',
      '#.#####.#######.#.#',
      '#..K..#..^^^^^#.#E#',
      '###################',
    ],
  },
  {
    name: 'Two Plates, One Door',
    hint: 'Either plate holds the portcullis. Only a crate stays behind.',
    rows: [
      '###################',
      '#P....#........*..#',
      '#.##..#.###.#.###.#',
      '#..#....#...#...#.#',
      '#..####.#.#####.#.#',
      '#..*..#.#.....#.#.#',
      '#.###.#.#####.#.#.#',
      '#...#.#.....#.#...#',
      '#.#.#.#####.#.#####',
      '#.#...#...C.#..*..#',
      '#.#####.#.###.###.#',
      '#..o..#...#o#K..#E#',
      '###################',
    ],
  },
  {
    name: 'The Long Fall',
    hint: 'Every shaft is a corridor once gravity agrees with you.',
    rows: [
      '###################',
      '#P....#.....#.....#',
      '#.#.#.#.###.#.###.#',
      '#.#.#.*.#...#...#.#',
      '#.#.#####.#####.#.#',
      '#.......#.....#.#.#',
      '#.#####.#####.#.#.#',
      '#..*........#.#.#.#',
      '#.###.#.###.#.#.#.#',
      '#...#.#...#.#.#.#.#',
      '#.#.#.###.#.#.#.#.#',
      '#.#*..#K.......G.E#',
      '###################',
    ],
  },
  {
    name: 'The Heart of the Vault',
    hint: 'Key, crate, spikes, sigils: everything you have learned, at once.',
    rows: [
      '###################',
      '#P....#.....*.....#',
      '#.##..#.####.#.##.#',
      '#..#.*..#....#....#',
      '#..####.#.#######.#',
      '#.....#.#.......#.#',
      '#.###.#...#####.#.#',
      '#...#.#.#..*..#.#.#',
      '#.#.#...#.###.#.#.#',
      '#.#.#####.#C#.#.#.#',
      '#.#.....#.#o#.G.#.#',
      '#...^^^.#...#K#.#E#',
      '###################',
    ],
  },
];

export const GRAVITY = [
  { x: 0, y: 1, label: 'DOWN' },
  { x: -1, y: 0, label: 'LEFT' },
  { x: 0, y: -1, label: 'UP' },
  { x: 1, y: 0, label: 'RIGHT' },
];

export function buildVault(index) {
  const def = VAULTS[index];
  const h = def.rows.length;
  const w = def.rows[0].length;
  const walls = new Set();
  const spikes = new Set();
  const sigils = [];
  const crates = [];
  const plates = [];
  let start = { x: 1, y: 1 };
  let exit = { x: w - 2, y: h - 2 };
  let brassKey = null;
  let gate = null;
  const portcullis = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = def.rows[y][x];
      if (ch === '#') walls.add(x + ',' + y);
      else if (ch === '^') spikes.add(x + ',' + y);
      else if (ch === '*') sigils.push({ x, y, taken: false });
      else if (ch === 'C') crates.push({ x, y, fx: x, fy: y });
      else if (ch === 'o') plates.push({ x, y });
      else if (ch === 'P') start = { x, y };
      else if (ch === 'E') exit = { x, y };
      else if (ch === 'K') brassKey = { x, y };
      else if (ch === 'G') gate = { x, y };
      else if (ch === 'D') portcullis.push({ x, y });
    }
  }
  return {
    index, name: def.name, hint: def.hint, w, h,
    walls, spikes, sigils, crates, plates, start, exit, brassKey, gate, portcullis,
  };
}

// Generous reachability: walk to any open neighbour, turn gravity to any
// of the four ways, then fall until something stops you. If the key and
// then the exit are reachable in this model, a careful player can do it.
export function reachableCells(vault, from, blocked) {
  const seen = new Set();
  const queue = [];
  const solid = (x, y) => x < 0 || y < 0 || x >= vault.w || y >= vault.h
    || vault.walls.has(x + ',' + y) || blocked.has(x + ',' + y);
  const fall = (x, y, g) => {
    let cx = x; let cy = y;
    while (!solid(cx + GRAVITY[g].x, cy + GRAVITY[g].y)) {
      cx += GRAVITY[g].x; cy += GRAVITY[g].y;
    }
    return [cx, cy];
  };
  for (let g = 0; g < 4; g++) {
    const [fx, fy] = fall(from.x, from.y, g);
    queue.push([fx, fy, g]);
  }
  while (queue.length) {
    const [x, y, g] = queue.pop();
    const id = x + ',' + y + ',' + g;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!solid(x + dx, y + dy)) {
        // The keeper steers mid-fall, so the neighbour cell itself counts
        // as reached, not only wherever the fall would have ended.
        queue.push([x + dx, y + dy, g]);
        const [fx, fy] = fall(x + dx, y + dy, g);
        queue.push([fx, fy, g]);
      }
    }
    for (let ng = 0; ng < 4; ng++) {
      if (ng === g) continue;
      const [fx, fy] = fall(x, y, ng);
      queue.push([fx, fy, ng]);
    }
  }
  const cells = new Set();
  for (const id of seen) cells.add(id.split(',').slice(0, 2).join(','));
  return cells;
}
