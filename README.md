# Golden Hour Cup

[![Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/yishidezhangjie666-sys/golden-hour-cup/rank.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/yishidezhangjie666-sys/golden-hour-cup/reward.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)

Play a three-minute, five-a-side match as Sundown FC against Blue Coast. Work the ball into space, time your tackles, and save a burst of sprint for the final run. The teams switch ends at halftime. The final whistle brings up the score, scorers, shots on target, and possession.

## Run locally

Use Node.js 22.18 or newer and desktop Chrome. Run `node serve.ts` and open [localhost:8080](http://localhost:8080). The game uses static files, Canvas 2D, and synthesized WebAudio. Everything the game needs is served locally.

## Controls

| Action | Control |
| --- | --- |
| Move | WASD or arrow keys |
| Pass | X or left-click a teammate |
| Shoot | Space or left-click toward the opposing goal |
| Sprint | Hold Shift |
| Tackle | Tap S or right-click while defending |
| Switch defender | Tab or Q |
| Pause or resume | P or Escape |
| Mute | M |

Holding a movement direction biases the X pass toward that lane. A pass leads a running teammate, and pressing pass or shoot just before receiving queues an immediate touch. Get closer for a harder, more accurate shot. Tap S for a tackle while defending, or use the down arrow with right-click to move down and tackle independently. On defense, control follows the closest outfield player unless you manually switch. The touchlines rebound the ball to keep play moving.

## Local checks and packaging

Run `node tests/smoke.mjs` for the match logic check. The four URLs in [shots.json](shots.json) freeze seeded game states for 1280×800 capture.

After the official browser renders are placed in `screenshots/`, run `MAKEFUN_OUTPUT_DIR=out node main.ts`. The packager copies the game and renders into the output directory and writes the kit-generated dossier. Use an empty output directory when packaging a different screenshot set. The `local/` badge paths are placeholders for the submitter.
