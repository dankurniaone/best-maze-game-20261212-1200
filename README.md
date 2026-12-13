# Floodline

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/rank.svg)](https://make.fun/competitions/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/dankurniaone/best-maze-game-20261212-1200/reward.svg)](https://make.fun/competitions/best-maze-game-20261212-1200/leaderboard)

My entry for the make.fun bounty [Make the best maze game](https://make.fun/competitions/best-maze-game-20261212-1200).

Floodline is a maze race against rising water. You are the keeper of a
flooded vault, in a brass diving helmet, and the tide comes in from the
bottom of the maze whether you are ready or not. The gold door is at the
top. Between you and it sits a barred gate, and the brass key that opens
it is never on the safe route.

Six vaults, each one bigger, with a faster tide. Sluice cranks drain the
water back down when it gets to your chin, then need time before they
turn again. A lantern halfway up sets your checkpoint. Three pearls hide
in the far dead ends of every vault. Under water you move at half speed
and your air runs out in about four seconds, so a wrong turn down low
costs breath, then five seconds, then a trip back to the lantern.

The side panel counts the run as it happens: time, steps, pearls, air,
and a map that fills in as you chart new corridors, tide line and all.
Beat par with every pearl and the vault gives you three stars. Best
times stick around between visits.

## Play

You need Node 22. No install step, no dependencies.

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game itself is
plain static files under `game/` and makes no network requests, so any
static file server works too.

Controls: arrows or WASD to run, click a corridor to route there, Shift
to sprint on dry stone, R to restart, M for sound. The sound is
synthesised in the browser, tide hush, splashes, and the sluice groan.

## How it is built

- `game/src/levels.js` carves each vault from a seed, braids in loops,
  and places the gate on a true choke point with the key on the near side.
- `game/src/engine.js` runs the keeper, the tide, air, cranks, and the
  charting map. No DOM in there, so the self-test drives it headlessly.
- `game/src/render.js` draws the vault and the map on canvas.
- `game/src/audio.js` synthesises every sound. No audio files.
- `game/src/main.js` wires input, the frame loop, the HUD, and overlays.
- `tools/selftest.mjs` sends an autopilot keeper through all six vaults.
  It has to fetch the key, open the gate, use the cranks, and get out
  without drowning.
- `tools/shots.py` renders the screenshots with headless Chrome from the
  game's own `?shot=` poses.

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`/output` and writes the dossier with the vendored make.fun library.
