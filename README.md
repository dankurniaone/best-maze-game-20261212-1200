# Tumblewick

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/rank.svg)](https://make.fun/competitions/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/reward.svg)](https://make.fun/competitions/best-maze-game-20261212-1200/leaderboard)

My entry for the make.fun bounty [Make the best maze game](https://make.fun/competitions/best-maze-game-20261212-1200).

Tumblewick is a tilt-board marble maze. You lean the oak board with the
arrow keys, WASD, or a held mouse, and a brass marble rolls through
walnut corridors toward a glowing exit cup. Come in too hot and the cup
spits you back out. You have to brake.

Six hand-laid boards, each one bigger than the last. Holes drop the
marble back to the start, or to a checkpoint flag once you have lit it,
and either way the clock gains three seconds. Brass buttons slide brass
gates open, and on two boards the gate is the only way through. Slate
patches are slick, so the marble keeps sliding where oak would have
stopped it. Three stars hide off the safe line on every board.

The side panel counts the run as it happens: time, tilts, stars, and a
map that fills in as the marble rolls over new ground. Finish under par
with every star and the board gives you three stars of its own. Best
times stick around between visits.

## Play

You need Node 22. No install step, no dependencies.

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game itself is
plain static files under `game/` and makes no network requests, so any
static file server works too.

Controls: arrows or WASD to tilt, hold the mouse off-centre to tilt
toward it, Shift for a gentle tilt in tight corners, R to restart, M
for sound. The sound is synthesised in the browser, rolling hush and
wood knocks included. There are no audio files.

## Checking it

```sh
node tools/selftest.mjs
```

An autopilot tilts the board along a planned route on all six boards,
three jittered runs each, and has to sink the marble every time.

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes the
`dossier.json` the bounty asks for.

## Layout

- `game/` the game: `index.html` plus small modules under `game/src/`
- `game/src/levels.js` the six boards, parsing, route finding
- `game/src/physics.js` tilt gravity, friction, wall bounce
- `game/src/render.js` board and minimap drawing
- `game/src/main.js` input, run state, HUD, screenshot poses
- `game/src/audio.js` synthesised sound, no files
- `game/src/style.css` the panel and banner shell
- `main.ts` hands the entry in, `serve.ts` plays it locally
- `screenshots/` four real renders of the game in a browser
- `tools/` the autopilot self-test and the screenshot renderer
- `vendor/makefun-game.ts` the kit library, copied unchanged

MIT licensed. See `LICENSE`.
