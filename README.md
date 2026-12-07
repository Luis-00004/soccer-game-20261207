[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Luis-00004/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Luis-00004/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Lantern Cup — 5v5 Street Soccer Under Lights

A complete, original browser soccer game for make.fun's
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600):
Ember FC vs Tide FC, five a side on a floodlit street pitch, two-minute match,
first whistle to full time.

## How to play

- **Move** — WASD or arrow keys (the ringed player is yours; control passes to the
  teammate nearest the ball)
- **Pass** — Space (to the best teammate in the direction you face)
- **Shoot** — click the mouse toward a spot, or Enter / K (aims at the goal)
- **Tackle / press** — J or X when you don't have the ball
- **Sprint** — hold Shift (drains stamina; a tired player runs slower, stamina
  comes back when you ease off)
- **Pause** — P · **Mute** — M · **Restart after full time** — R

Win the ball, shape a move, shoot. The crowd jumps and roars when the ball
crosses the line; the clock runs out at 2:00 and the result stands.

## What is in the game

- A marked pitch with two goals, two five-player teams, a ball with real pace and
  curl on shots, a scoreboard and a match clock — and a match that ends.
- Passing, pressing, shooting and stamina that reward building a move instead of
  chasing the ball; goalkeepers who position, dive and smother.
- A living crowd around the pitch that reacts to goals, a floodlit night look,
  and synthesized sound (kick, whistle, crowd roar) made in code — no audio files.
- Deterministic simulation: a seeded random generator and a fixed 1/60 s step, so
  the same seed always plays the same match. Screenshot scenes (`?shot=start|play|goal|end`)
  step the real rules forward with an autopilot.

## How it was built

- `game/` is plain static files — `game/index.html` opens in desktop Chrome and
  plays with no network request. No library, no build step.
- The source is split into one-job modules: `config`, `random`, `world`, `input`,
  `physics`, `actions`, `ai`, `audio`, `render`, `shots`, `main`.
- `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun library.
- `node serve.ts` serves `game/` locally on http://localhost:8080 for play-testing.

## Entry

make.fun entry by [@luis-00004](https://github.com/Luis-00004) for the
best-soccer-game-20261207-1600 bounty. MIT licensed.
