# Emberwick Labyrinth

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/rank.svg)](https://make.fun/competitions/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/reward.svg)](https://make.fun/competitions/best-maze-game-20261212-1200/leaderboard)

My entry for the make.fun bounty [Make the best maze game](https://make.fun/competitions/best-maze-game-20261212-1200).

You are the lantern keeper of a moonlit stone maze. Walk to the glowing
gate, pick up the ember shards tucked into the dead ends, and keep clear
of the pale wisps. A wisp that touches your light adds five seconds to
your run. The map in the side panel fills in as you walk, and the panel
counts your time, your steps and your shards the whole way.

Five levels, each one bigger and with more wisps than the last. Three
difficulties change how far your lantern reaches and how fast the wisps
drift. Every maze comes from a seed, so a run can be replayed exactly.

## Play

You need Node 22. No install step, no dependencies.

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game itself is
plain static files under `game/` and makes no network requests, so any
static file server works too.

Controls: WASD or arrow keys to walk, click a mapped cell to stroll
there, Shift to hurry, P to pause, R to restart, M for sound. The sound
is all synthesised in the browser. There are no audio files.

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes the
`dossier.json` the bounty asks for.

## Layout

- `game/` the game: `index.html` plus three small modules under `game/src/`
- `game/src/maze.js` seeded maze generation, braiding, pathfinding
- `game/src/main.js` the run itself: movement, wisps, fog, map, drawing
- `game/src/audio.js` synthesised sound, no files
- `main.ts` hands the entry in, `serve.ts` plays it locally
- `screenshots/` four real renders of the game in a browser
- `vendor/makefun-game.ts` the kit library, copied unchanged

MIT licensed. See `LICENSE`.
