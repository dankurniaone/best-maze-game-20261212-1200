// Tumblewick boards, hand-laid. One character is one cell:
//   # wall        . oak floor     S start        X exit cup
//   * star        o hole          B brass button G brass gate
//   ~ slate (slick)               C checkpoint flag
// A button slides every gate on the board open, for good.

export const LEVELS = [
  {
    name: 'First Tilt',
    par: 20,
    map: [
      '#############',
      '#S....#.....#',
      '#.##..#..*..#',
      '#..#.....#..#',
      '#..#.#####..#',
      '#..#.....#..#',
      '#..#####.#..#',
      '#......#.#..#',
      '#.####.#.#..#',
      '#.#..*.#.#o.#',
      '#.#.####.##.#',
      '#...*......X#',
      '#############',
    ],
  },
  {
    name: 'Slate Run',
    par: 28,
    map: [
      '###############',
      '#S....#.......#',
      '#.##..#..###..#',
      '#..#.....#.*#.#',
      '#..#.~~~.#.#..#',
      '#..#..~..#.#.##',
      '#.####~###.#..#',
      '#....~.....#o.#',
      '#.##########..#',
      '#.#...*....#..#',
      '#.#.######.#.##',
      '#.#......#.#..#',
      '#.######.#.##.#',
      '#*.....o....X.#',
      '###############',
    ],
  },
  {
    name: 'Brass Gates',
    par: 32,
    map: [
      '###############',
      '#S....#.......#',
      '#.##..#..###..#',
      '#..#..B..#.*#.#',
      '#..#.#####.#..#',
      '#..#.....#.#.##',
      '#.####.#.#.#..#',
      '#*...#.#.#.##.#',
      '#.##.#.#.#....#',
      '#.#..#.#.####.#',
      '#.#.##.#....#.#',
      '#.#.....#####.#',
      '#.#####....G###',
      '#*......#.#.X.#',
      '###############',
    ],
  },
  {
    name: 'The Long Drop',
    par: 40,
    map: [
      '#################',
      '#S.....#........#',
      '#.####.#..#####.#',
      '#.#..#.#..#...#.#',
      '#.#..#....#.#.#.#',
      '#.#..######.#.#.#',
      '#.#.......#.#...#',
      '#.#######.#.#####',
      '#.......#.#....*#',
      '#.#####.#.#####.#',
      '#.#...#...#...#.#',
      '#.#.#.#####.#.#.#',
      '#.#.#..C..#.#.#.#',
      '#.#.#####.#.#.#.#',
      '#.#.....#.#o#o#.#',
      '#*..###...*...X.#',
      '#################',
    ],
  },
  {
    name: 'Crosswind Halls',
    par: 62,
    map: [
      '###################',
      '#S......#.........#',
      '#.####..#..#####..#',
      '#.#..#.....#...#..#',
      '#.#..#.~~~.#.#.#.##',
      '#.#..#..~..#.#....#',
      '#.####.#####.####.#',
      '#......#...B....#.#',
      '#.####.#.######.#.#',
      '#.#..#.#......#.#.#',
      '#.#..#.######.#.#.#',
      '#.#..#......#.#...#',
      '#.#########.#.###.#',
      '#...*.....#.#...#.#',
      '#.#######.#.###.#.#',
      '#.#.....#.#...#.#.#',
      '#.#.###.#.#########',
      '#*..#o....G..*..X.#',
      '###################',
    ],
  },
  {
    name: 'Tumblewick Deep',
    par: 64,
    map: [
      '#####################',
      '#S.......#..........#',
      '#.######.#..#######.#',
      '#.#....#.#..#.....#.#',
      '#.#.##.#.##.#.###.#.#',
      '#.#.#..#....#...#...#',
      '#.#.#.#######.#####.#',
      '#.#.#.......#.....*.#',
      '#.#.#######.#####.#.#',
      '#.#.......#.#...#.#.#',
      '#.#######.#.#.#.#.#.#',
      '#.......#.#.#.#.#...#',
      '#.#####.#.#.#.#####.#',
      '#.#...#...#.#.....#.#',
      '#.#.#.#####.#######.#',
      '#.#.#.....#.......#.#',
      '#.#.#####.#######.#.#',
      '#.#.....#...C...#.#.#',
      '#.#####.#######.#.#.#',
      '#*....B...o...G.*.X.#',
      '#####################',
    ],
  },
];

// Turn one ASCII board into the structures physics and rendering share.
export function parseLevel(level) {
  const rows = level.map;
  const h = rows.length;
  const w = rows[0].length;
  const walls = new Set();
  const slate = new Set();
  const stars = [];
  const holes = [];
  const buttons = [];
  const gates = [];
  let start = null;
  let exit = null;
  let checkpoint = null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = rows[y][x];
      const key = x + ',' + y;
      if (c === '#') walls.add(key);
      else if (c === '~') slate.add(key);
      else if (c === '*') stars.push({ x: x + 0.5, y: y + 0.5, taken: false });
      else if (c === 'o') holes.push({ x: x + 0.5, y: y + 0.5 });
      else if (c === 'B') buttons.push({ x: x + 0.5, y: y + 0.5, pressed: false });
      else if (c === 'G') gates.push({ x, y, open: 0 });
      else if (c === 'S') start = { x: x + 0.5, y: y + 0.5 };
      else if (c === 'X') exit = { x: x + 0.5, y: y + 0.5 };
      else if (c === 'C') checkpoint = { x: x + 0.5, y: y + 0.5 };
    }
  }
  return { name: level.name, par: level.par, w, h, walls, slate, stars, holes, buttons, gates, start, exit, checkpoint };
}

export function isWall(board, cx, cy) {
  return board.walls.has(cx + ',' + cy);
}

// A gate cell blocks until it has slid most of the way open.
export function gateAt(board, cx, cy) {
  return board.gates.find((g) => g.x === cx && g.y === cy) || null;
}

export function cellSolid(board, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= board.w || cy >= board.h) return true;
  if (isWall(board, cx, cy)) return true;
  const gate = gateAt(board, cx, cy);
  return Boolean(gate && gate.open < 0.75);
}

// Breadth-first route over cells, for the autopilot and solvability checks.
// Gates count as passable only when gatesOpen is set.
export function findRoute(board, from, to, gatesOpen) {
  const key = (x, y) => x + ',' + y;
  const prev = new Map();
  const queue = [[from.x, from.y]];
  prev.set(key(from.x, from.y), null);
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === to.x && y === to.y) {
      const route = [];
      let cur = [x, y];
      while (cur) {
        route.unshift({ x: cur[0] + 0.5, y: cur[1] + 0.5 });
        cur = prev.get(key(cur[0], cur[1]));
      }
      return route;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (prev.has(key(nx, ny))) continue;
      if (isWall(board, nx, ny)) continue;
      const gate = gateAt(board, nx, ny);
      if (gate && !gatesOpen) continue;
      prev.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  return null;
}
