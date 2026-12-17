# The Twin Lanterns — 6 Scenes · 56 Differences · 3 Modes

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/16632206327/the-twin-lanterns/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/16632206327/the-twin-lanterns/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

Built for the [make.fun](https://make.fun) bounty "Make the best spot the difference game".

A complete, original spot-the-difference game built for the make.fun bounty
"Make the best spot the difference game". **Six scenes painted entirely in
code, 56 differences in total** — Harbor at Dawn (8), Night Market (9),
Alpine Garden (9), Snowy Station (10), and two new scenes in this upgraded
edition: Temple Fair (10), with a firework replacing the moon, stone lions
and a festival drum; and Lantern River (10), an arched bridge over floating
lanterns with a heron, fireflies and a kite. Each scene is shown as two
near-identical pictures side by side. No libraries, no image or audio
assets, no network requests: plain static files.

## What's new in this upgraded edition

- **Two new scenes** — Temple Fair and Lantern River bring the tour to
  6 scenes and 56 differences.
- **Star Atlas meta-progress** — best stars per scene persist in
  localStorage, with an atlas bar tracking 18 stars and 8 achievements
  (First Light, Grand Tour, Constellation, Eagle Eye, Blitz Runner…).
- **Magnifier tool** (`M`) — a 2× lens follows the pointer on either
  picture; clicks still guess.
- **Blink-compare tool** (`B`) — the right twin flashes over the left
  twice a second, so changed spots visibly jump.
- **Zen mode** — third mode beside Relaxed and Blitz: no clock, no
  penalties, unlimited hints.
- **Combo streaks** — consecutive finds without a miss build a combo;
  each step adds a growing bonus (up to +100 per find). A miss or a hint
  breaks the streak. Your best combo is reported at the end.
- **Blitz mode** — race a countdown (18 seconds per difference). Finish
  with time to spare for a time bonus; run out and the scene retries.
  Relaxed mode keeps the count-up timer and speed bonus.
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
earns a bonus and up to three stars, recorded in the star atlas. Keyboard
play is fully supported: arrows move a crosshair, Enter checks, Tab
switches picture, H hints, R restarts, M magnifier, B blink-compare.
Sound effects are synthesized with WebAudio (mute button in the controls).

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/scenes.js`
  painting the six scenes and their 56 differences, `src/audio.js`,
  `src/main.js` for logic, HUD, three modes, magnifier/blink tools, star
  atlas, hints, scoring and keyboard play)
- `screenshots/` — four real renders of the game (cover first), each
  mid-scene with markers on found differences and several still unfound
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged)
- `shots.json` — the `?shot=` scenes used to take the screenshots

## License

MIT — see `LICENSE`.
