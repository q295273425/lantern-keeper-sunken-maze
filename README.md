# Lantern Keeper: The Sunken Maze

A maze game for the make.fun best-maze-game bounty. The lighthouse drowned, but
its maze still glows below: carry a lantern through procedurally carved sunken
corridors, gather every brass key, chart the dark water on the Keeper's Chart,
and reach the shining gate before your lamp oil runs dry.

- Move: WASD / arrow keys, or click a corridor to walk there
- H: compass hint (costs score) · P: pause · R: restart level
- Each depth is larger, guards the gate with more keys, and burns oil faster.
  Wrong turns cost light; oil flasks buy it back.

Play locally: `node serve.ts` then open http://localhost:8080
Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

Source layout: game/src/config.js (tunables), rng.js (seeded random),
maze.js (carving and placement), pathfind.js (routes and objectives),
state.js (movement, oil, pickups, win/loss), input.js, audio.js,
render.js (lantern light, fog, chart, HUD), main.js (wiring and loop).

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/q295273425/lantern-keeper-sunken-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/q295273425/lantern-keeper-sunken-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Built for the [make.fun maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
