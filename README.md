# TURNVAULT

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

My entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

Six vaults. Gravity points whichever way you tell it to. Press Q or E and
the whole maze turns a quarter circle, so the ceiling you were staring at
becomes the floor under your feet. Every vault hides a brass key and a
golden exit door. Some have crates that fall the way gravity points, and
pressure plates that hold a portcullis open while something heavy sits on
them. Spikes bite from whichever side is down, and landing on them costs
five seconds and sends you back to the start of the vault. Three teal
sigils hide in each vault if you want the better grade at the end.

The map on the right fills in as you walk. The run is timed, and your
gravity turns, falls, sigils and distance are all counted on the finish
screen.

## Controls

- A / D: walk along the current floor
- W / Space: jump
- Q / E: turn gravity 90 degrees (clicking the left or right side works too)
- R: restart the vault
- M: mute

## Run it

Static files, no build step, no network. Serve the `game/` folder with any
static server, or from this repo:

```
node serve.ts
```

Then open the printed address in a desktop browser.

## Layout

- `game/index.html` and `game/src/` hold the game: `levels.js` has the six
  vaults, `engine.js` the physics, `render.js` the canvas drawing,
  `audio.js` the sound, `main.js` the input and loop.
- `tools/selftest.mjs` checks every vault is solvable and runs random-input
  autopilots through the engine.
- `main.ts` hands the game in: it copies `game/` and `screenshots/` to the
  output folder and writes the dossier.

MIT licensed. See `LICENSE`.
