// Hearthlight Hollow — game state, main loop and wiring.

import { RESOURCES, COLONIST_NAMES, JOBS, DAY_SECONDS } from './config.js';
import { generateWorld, regrowNature } from './world.js';
import { makeColonist, updateColonist } from './colonists.js';
import { drawWorld } from './render.js';
import { buildStaticUi, refreshUi, showOverlay, hideOverlay } from './ui.js';
import { attachInput, makeView, fitView, panWithKeys, placeBuilding, demolishBuilding } from './input.js';
import { dailyTick, checkGoals, resolveEventChoice, growFarms, logEvent, checkEndings } from './events.js';
import { stageShot } from './shots.js';
import { playSfx } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function newGame(seed) {
  const world = generateWorld(seed);
  const g = {
    tiles: world.tiles, cx: world.cx, cy: world.cy,
    buildings: [], buildingTiles: new Set(), colonists: [],
    res: {}, recentGain: {}, gainTimer: 0,
    day: 1, dayT: 0.22, time: 0, speed: 1, paused: false,
    weather: 'clear', event: null, banner: null,
    priorities: { build: 3, chop: 2, gather: 2, mine: 1, farm: 2, craft: 2, haul: 1 },
    selectedColonist: null, selectedBuilding: null, selectedTile: null,
    buildMode: null, hover: null, hoverValid: false,
    floats: [], particles: [], log: [], keys: new Set(),
    stats: { planksMade: 0, mealsCooked: 0, toolsMade: 0 },
    goalsDone: new Set(), won: false, over: false, showWin: false, showLose: false,
    shotMode: 0, uiTimer: 0,
  };
  for (const r of RESOURCES) g.res[r.id] = r.start;

  // The founding settlement: hearth, one cabin, sawbench site, farm, storage.
  placeBuilding(g, 'hearth', g.cx - 1, g.cy - 2, true);
  placeBuilding(g, 'cabin', g.cx - 5, g.cy - 3, true);
  placeBuilding(g, 'cabin', g.cx + 3, g.cy - 3, true);
  placeBuilding(g, 'farm', g.cx - 5, g.cy + 2, true);
  placeBuilding(g, 'storage', g.cx + 3, g.cy + 2, true);
  placeBuilding(g, 'well', g.cx + 4, g.cy - 1, true);
  const farm = g.buildings.find((b) => b.type === 'farm');
  if (farm) farm.crop = 0.5;

  const starts = [
    [g.cx - 2, g.cy], [g.cx + 1, g.cy + 1], [g.cx - 4, g.cy + 1], [g.cx + 3, g.cy], [g.cx, g.cy - 1],
  ];
  for (let i = 0; i < 5; i++) {
    g.colonists.push(makeColonist(COLONIST_NAMES[i], { x: starts[i][0], y: starts[i][1] }));
  }
  logEvent(g, 'Five colonists light the first hearth in Hearthlight Hollow.');
  logEvent(g, 'Build a second Cabin, then a Sawbench — winter comes on Day 16.');
  g.banner = { text: 'Day 1 · Spring — keep everyone fed, warm and rested', t: 5 };
  return g;
}

let g = newGame(20261203);
const view = makeView(canvas);
fitView(view);

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  stageShot(g, Number(shotParam));
  g.speed = 1;
  // Frame the settlement closely so colonists and work read at a glance.
  view.zoom = 1.18;
  view.ox = canvas.width / 2 - (g.cx + 0.5) * 40 * view.zoom;
  view.oy = canvas.height / 2 - (g.cy + 0.2) * 40 * view.zoom;
}

const handlers = {
  onBuildPick(id) {
    g.buildMode = g.buildMode === id ? null : id;
    playSfx('click');
    refreshUi(g, handlers);
  },
  onPriority(job, d) {
    g.priorities[job] = Math.max(0, Math.min(3, g.priorities[job] + d));
    playSfx('click');
    refreshUi(g, handlers);
  },
  onSpeed(s) { g.speed = s; g.paused = false; playSfx('click'); refreshUi(g, handlers); },
  onPause() { g.paused = !g.paused; playSfx('click'); refreshUi(g, handlers); },
  onRestart() {
    g = newGame(Math.floor(Math.random() * 1e9));
    hideOverlay();
    fitView(view);
    refreshUi(g, handlers);
  },
  onSelectColonist(id) {
    g.selectedColonist = g.colonists.find((c) => c.id === id) || null;
    g.selectedBuilding = null; g.selectedTile = null;
    playSfx('click');
    refreshUi(g, handlers);
  },
  onColonistOrder(act) {
    const c = g.selectedColonist;
    if (!c) return;
    if (act === 'eat') { c.hunger = Math.min(c.hunger, 20); }
    if (act === 'sleep') { c.energy = Math.min(c.energy, 15); }
    if (act === 'warm') { c.warmth = Math.min(c.warmth, 20); }
    c.state = 'idle'; c.path = []; c.pending = null; c.claim = null;
    playSfx('click');
    refreshUi(g, handlers);
  },
  onDemolish() {
    if (g.selectedBuilding) demolishBuilding(g, g.selectedBuilding);
    refreshUi(g, handlers);
  },
  onToggleMark() {
    if (g.selectedTile) g.selectedTile.marked = !g.selectedTile.marked;
    refreshUi(g, handlers);
  },
  onEventChoice(i) { resolveEventChoice(g, i); refreshUi(g, handlers); },
  onUiDirty() { refreshUi(g, handlers); },
};

buildStaticUi(g, handlers);
attachInput(g, view, canvas, handlers);
refreshUi(g, handlers);

// Test hooks for automated play-testing and screenshots.
window.__hollow = {
  get state() { return g; },
  get view() { return view; },
  handlers,
  place: (type, x, y) => placeBuilding(g, type, x, y, false),
  tick: (seconds) => { for (let t = 0; t < seconds; t += 0.1) step(0.1); },
};

function step(dt) {
  if (g.paused || g.over) return;
  const scaled = dt * g.speed;
  g.time += scaled;
  g.dayT += scaled / DAY_SECONDS;
  if (g.dayT >= 1) {
    g.dayT -= 1;
    g.day++;
    dailyTick(g);
  }
  if (g.banner) g.banner.t -= scaled;
  g.gainTimer += scaled;
  if (g.gainTimer > 6) { g.gainTimer = 0; g.recentGain = {}; }
  regrowNature(g, scaled);
  growFarms(g, scaled);
  for (const c of g.colonists) updateColonist(g, c, scaled);
  for (const f of g.floats) f.t += scaled;
  g.floats = g.floats.filter((f) => f.t < 1.7);
  for (const p of g.particles) { p.t += scaled; p.px += p.vx * scaled; p.py += p.vy * scaled; }
  g.particles = g.particles.filter((p) => p.t < p.life);
  if (!g.shotMode) {
    checkGoals(g);
    checkEndings(g);
  }
  if (g.showWin) {
    g.showWin = false;
    showOverlay('A thriving hollow!', `Day ${g.day}: ${g.colonists.length} colonists, warm cabins, full stores and tools in hand. Hearthlight Hollow endures — keep playing to grow it further, or start a new hollow.`);
  }
  if (g.showLose) {
    g.showLose = false;
    showOverlay('The hearth went cold…', `On Day ${g.day} the last colonist left Hearthlight Hollow. Next time: cook meals early, build cabins before winter, and watch the warmth bars when the snow comes.`);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  panWithKeys(g, view, dt);
  step(dt);
  drawWorld(ctx, g, view);
  g.uiTimer += dt;
  if (g.uiTimer > 0.25) { g.uiTimer = 0; refreshUi(g, handlers); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
