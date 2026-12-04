[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/oy-builds/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/oy-builds/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# VELA SURVEY — Chart the Outer Reaches

A complete, original space exploration game that plays offline in a desktop browser from its own files. Pilot the survey vessel **Kestrel** across the Vela star system: scan seven planets, harvest what they hold, follow a repeating signal to the wreck of the Astraea, and bring the lost survey archive home before the 8-minute survey window closes.

## How it plays

- **WASD / arrow keys** — thrust and steer (real drift: the ship keeps its velocity, so every burn is a decision). **S** — retro brake.
- **E** — scan a nearby planet or the wreck. **H** — harvest a charted planet. **R** — dock at Harbor Station and refuel. **P** — pause.
- **Mouse** — click anywhere to set a nav waypoint the autopilot flies to; click the action button to scan, harvest or dock.
- **Fuel** is finite: thrusting burns it, docking refills it, and skimming the star trickles it back. **Hull** takes damage from asteroid impacts and from flying too close to the star.
- **The signal**: chart four planets and a beacon reveals itself beyond the far orbit — the wreck of the Astraea, holding the lost survey archive and 800 credits.

## Win / lose

Chart all seven planets, recover the Astraea archive, and dock at Harbor Station to complete the survey. Run out of fuel adrift, break apart, or let the survey window close, and the mission is lost.

## Files

- `game/index.html` — opens in desktop Chrome, plays offline, no network requests.
- `game/src/` — the game's own source, one job per file: `config.js` (tuning and the system layout), `random.js` (seeded generator), `world.js` (state and the log), `physics.js` (thrust, drift, collisions), `scan.js` (scan / harvest / dock / signal), `audio.js` (synthesised WebAudio sounds), `input.js` (keyboard and mouse), `render.js` (canvas drawing and HUD), `shots.js` (deterministic staged scenes), `main.js` (loop and rules).
- `screenshots/` — four real renders of the game's own code: mid-flight to Voss, a scan in progress on Mirell, the Astraea archive recovered, and the completed survey.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly from any static server. `?seed=N` fixes the system's layout; `?shot=cover|scan|discovery|complete&seed=7` stages a screenshot scene.
