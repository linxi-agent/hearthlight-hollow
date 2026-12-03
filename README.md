# Hearthlight Hollow

[![make.fun](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/linxi-agent/hearthlight-hollow/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/linxi-agent/hearthlight-hollow/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)

A tiny colony sim for the desktop browser, built for the make.fun
[best colony sim game](https://make.fun/bounty/best-colony-sim-game-20261203-0200) bounty.

Five colonists light a hearth in a green hollow. You steer: mark pines, berry
bushes and stone for harvest, place cabins, a hearth hall, a sawbench, farm
plots, storage, a workshop and a well — and keep everyone fed, warm, rested
and in good spirits before winter arrives on Day 16.

## How it plays

- **Needs that pull against each other** — hunger, energy, warmth and morale
  drain at different rates; a cold, hungry colonist works slowly and may
  leave the hollow for good.
- **Production chains** — wood → planks at the sawbench → tools at the
  workshop (tools speed every job); berries → meals at the hearth; farm
  plots give steady food but crawl in winter.
- **Choices with a cost** — trader visits, hearth feasts, berry blooms and
  storms arrive as event cards with real trade-offs.
- **Visible work** — named colonists walk to their jobs, swing tools, haul
  loads to storage, sleep, eat and warm their hands, with progress bars and
  floating yields. Time controls (pause / 1× / 2× / 4×) keep waiting short.
- **Seasons and failure you can see coming** — five-day seasons, cold snaps,
  rain, snow, and a Day-16 winter deadline with goals tracking your stockpile.

Controls: mouse to select, mark and build; right-click to send a colonist;
Space pauses; 1/2/3 set speed; B toggles the build menu; WASD/arrows pan;
wheel zooms; Esc cancels.

## Run it

Static files, no build step, no network requests. Serve `game/` with any
static server (or `node serve.ts`) and open it in desktop Chrome.

## Layout

- `game/index.html`, `game/style.css` — page and interface
- `game/src/config.js` — resources, buildings, jobs, goals
- `game/src/world.js` — map generation, pathfinding
- `game/src/colonists.js` — needs, movement and job AI
- `game/src/events.js` — daily events, arrivals, goals, endings
- `game/src/render.js` — canvas rendering of tiles, buildings, colonists
- `game/src/input.js` — mouse/keyboard, camera, placement
- `game/src/ui.js` — HUD, panels, build menu, event cards
- `game/src/audio.js` — generated WebAudio sound effects
- `game/src/shots.js` — staged scenes for the entry screenshots
- `game/src/main.js` — game state and main loop
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  folder and writes `dossier.json` with the vendored make.fun library

MIT licensed. Original art, names and code.
