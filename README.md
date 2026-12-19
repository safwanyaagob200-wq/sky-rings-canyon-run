[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/safwanyaagob200-wq/sky-rings-canyon-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/safwanyaagob200-wq/sky-rings-canyon-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Sky Rings: Canyon Run ✈

*A 3D flight game down a golden canyon — 12 rings, one river, one landing.*

Built with Three.js (vendored locally, fully offline). You start on the
runway: engine start, cinematic takeoff, then the controls are yours.
Thread 12 golden rings through a mountain canyon with a reflecting river,
waterfalls, pine forests, rope bridges and cave mouths, chain combos,
skim the rock for near-miss bonuses, and land at the beacon strip.

## Flying

- **Mouse** pitch & bank · **W/S** throttle · **Shift** boost · **A/D** rudder
- **Arrows** fly · **C** camera (chase / close / cockpit) · **P** pause · **M** mute · **R** restart
- Real flight feel: lift, drag, stall with nose-drop, coordinated turns,
  throttle vibration, exhaust smoke, nav lights and a landing beam.
- HUD: airspeed, altitude + AGL, compass ribbon, attitude indicator,
  throttle/boost bars, combo counter, target arrow, PULL UP warning.
- Dynamic sky, drifting clouds, volumetric-style fog, soft shadows and a
  slow day/night cycle. Engine and wind audio are synthesized — no files.

## Scoring

Rings pay 100 × combo. Near misses pay +150. Landing adds a bonus plus a
time bonus against par. Ratings run Bronze → Silver → Gold → Platinum →
Ace Pilot. Best score saves locally.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder with any
static server (`node serve.ts` from the repository root). No network needed.
