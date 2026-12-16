# The Twin Lanterns — Spot the Difference

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/16632206327/the-twin-lanterns/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/16632206327/the-twin-lanterns/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

Built for the [make.fun](https://make.fun) bounty "Make the best spot the difference game".

A complete, original spot-the-difference game built for the make.fun bounty
"Make the best spot the difference game". Four scenes painted entirely in
code — Harbor at Dawn (8 differences), Night Market (9), Alpine Garden (9)
and the new Snowy Station (10), a night train under the aurora with a
station clock, a destination sign that flips from NORTH to SOUTH, a signal
that turns green and footprints that appear in fresh snow. Each scene is
shown as two near-identical pictures side by side. No libraries, no image
or audio assets, no network requests: plain static files.

## What's new in this edition

- **Fourth scene** — Snowy Station, with 10 differences, brings the total
  to 36 across the game.
- **Combo streaks** — consecutive finds without a miss build a combo;
  each step adds a growing bonus (up to +100 per find). A miss or a hint
  breaks the streak. Your best combo is reported at the end.
- **Blitz mode** — race a countdown (18 seconds per difference). Finish
  with time to spare for a time bonus; run out and the scene retries.
  Relaxed mode keeps the original count-up timer and speed bonus.
- **Sparkle bursts** on every find and a progress trail of lantern dots
  under the pictures showing how many differences are found.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

Click either picture where the twins disagree: a green ring and tick mark
the spot on both pictures, and the big counter shows how many differences
remain. Wrong guesses flash a red X and cost 25 points; each scene allows
3 hints (a pulsing golden ring on the twin, −40 points); finishing fast
earns a bonus and up to three stars. Keyboard play is fully supported:
arrows move a crosshair, Enter checks, Tab switches picture, H hints,
R restarts. Sound effects are synthesized with WebAudio (mute button in
the controls).

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/scenes.js`
  painting the four scenes and their difference lists, `src/audio.js`,
  `src/main.js` for logic, HUD, combo/Blitz modes, hints, scoring and
  keyboard play)
- `screenshots/` — four real renders of the game (cover first), each
  mid-scene with markers on found differences and several still unfound
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged)
- `shots.json` — the `?shot=` scenes used to take the screenshots

## License

MIT — see `LICENSE`.
