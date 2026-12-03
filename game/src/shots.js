// Hearthlight Hollow — staged scenes for the entry screenshots (?shot=1..4).
// Each scene arranges a real, playable moment of the game: a developed
// settlement, colonists mid-work, menus open — rendered by the game's own code.

import { COLONIST_NAMES } from './config.js';
import { makeColonist } from './colonists.js';
import { placeBuilding } from './input.js';
import { tileCenter, T } from './world.js';

function setColonistWork(g, c, tile, job, status, frac) {
  const spot = { x: tile.x, y: Math.min(tile.y + 1, 18) };
  const p = tileCenter(spot.x, spot.y);
  c.px = p.px; c.py = p.py; c.tx = spot.x; c.ty = spot.y;
  holdWork(c, job, tile, status, frac);
}

function setColonistAt(g, c, x, y, status, carry, carryN) {
  const p = tileCenter(x, y);
  c.px = p.px; c.py = p.py; c.tx = x; c.ty = y;
  // Hold the staged pose: a long, harmless job keeps the colonist in place.
  holdWork(c, 'chat', null, status, 0.2);
  c.carry = carry || null; c.carryN = carryN || 0;
  c.chatT = 999;
}

function holdWork(c, job, target, status, frac) {
  c.state = 'work'; c.job = job; c.target = target || null;
  c.workNeed = 40; c.workT = 40 * (frac || 0.4); c.status = status;
  c.path = []; c.pending = null;
}

function developSettlement(g) {
  // A grown hollow: hearth hall, two cabins, sawbench, farm, storage, workshop, well.
  g.buildings = [];
  g.buildingTiles = new Set();
  placeBuilding(g, 'hearth', g.cx - 1, g.cy - 3, true);
  placeBuilding(g, 'cabin', g.cx - 5, g.cy - 4, true);
  placeBuilding(g, 'cabin', g.cx + 3, g.cy - 4, true);
  placeBuilding(g, 'sawbench', g.cx + 3, g.cy - 1, true);
  placeBuilding(g, 'farm', g.cx - 5, g.cy, true);
  placeBuilding(g, 'storage', g.cx + 1, g.cy + 1, true);
  placeBuilding(g, 'workshop', g.cx - 2, g.cy + 1, true);
  placeBuilding(g, 'well', g.cx + 6, g.cy - 1, true);
  const farm = g.buildings.find((b) => b.type === 'farm');
  if (farm) farm.crop = 1;
}

function staffColony(g, count) {
  g.colonists = [];
  const spots = [
    [g.cx - 6, g.cy - 1], [g.cx + 2, g.cy + 1], [g.cx - 4, g.cy + 1],
    [g.cx + 5, g.cy + 2], [g.cx, g.cy - 1], [g.cx + 6, g.cy - 2], [g.cx - 3, g.cy - 4],
  ];
  for (let i = 0; i < count; i++) {
    const c = makeColonist(COLONIST_NAMES[i], { x: spots[i][0], y: spots[i][1] });
    c.hunger = 68 + i * 4; c.energy = 74; c.warmth = 88; c.morale = 76;
    g.colonists.push(c);
  }
  return g.colonists;
}

function nearestNode(g, type, x, y) {
  let best = null; let bestD = 1e9;
  for (const t of g.tiles) {
    if (t.type !== type || t.amount <= 0) continue;
    const d = Math.abs(t.x - x) + Math.abs(t.y - y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

export function stageShot(g, n) {
  g.won = true; // staged scenes never pop the win/lose overlay
  if (n === 1) {
    // Cover: busy autumn morning, build menu open, a third cabin going up.
    developSettlement(g);
    const cs = staffColony(g, 7);
    g.day = 12; g.dayT = 0.3; g.weather = 'clear';
    g.res = { wood: 46, stone: 22, berries: 28, meals: 13, planks: 11, tools: 3 };
    const bp = placeBuilding(g, 'cabin', g.cx + 5, g.cy, false);
    bp.progress = 0.55;
    const tree = nearestNode(g, T.TREE, g.cx - 7, g.cy - 1);
    if (tree) setColonistWork(g, cs[0], tree, 'chop', 'chopping pine', 0.6);
    setColonistAt(g, cs[1], g.cx + 4, g.cy, 'sawing planks');
    holdWork(cs[1], 'craft', g.buildings.find((b) => b.type === 'sawbench'), 'sawing planks', 0.6);
    setColonistAt(g, cs[2], g.cx - 4, g.cy + 2, 'harvesting the farm plot', 'berries', 4);
    holdWork(cs[2], 'farm', g.buildings.find((b) => b.type === 'farm'), 'harvesting the farm plot', 0.5);
    setColonistAt(g, cs[3], g.cx + 7, g.cy + 1, 'building Cabin');
    holdWork(cs[3], 'build', bp, 'building Cabin', 0.5);
    setColonistAt(g, cs[4], g.cx, g.cy - 1, 'cooking berry meals');
    holdWork(cs[4], 'craft', g.buildings.find((b) => b.type === 'hearth'), 'cooking berry meals', 0.55);
    setColonistAt(g, cs[5], g.cx + 2, g.cy - 1, 'hauling wood to storage', 'wood', 2);
    const bush = nearestNode(g, T.BERRY, g.cx - 7, g.cy - 1);
    if (bush) { bush.marked = true; setColonistWork(g, cs[6], bush, 'gather', 'picking berries', 0.45); }
    g.buildMode = 'cabin';
    g.hover = { x: g.cx - 7, y: g.cy - 4 };
    g.hoverValid = true;
    g.selectedColonist = cs[0];
    g.banner = { text: 'Day 12 · Autumn — winter comes Day 16', t: 999 };
    g.log = [
      { day: 12, text: 'Orin joined the colony!' },
      { day: 12, text: 'Goal complete — Forge 3 tools.' },
      { day: 11, text: 'Workshop finished by Tomas.' },
    ];
    g.stats = { planksMade: 14, mealsCooked: 11, toolsMade: 3 };
    g.goalsDone = new Set(['g-cabin', 'g-saw', 'g-planks', 'g-meals', 'g-workshop', 'g-tools', 'g-pop']);
  } else if (n === 2) {
    // Food chain + trader event, Mira selected.
    developSettlement(g);
    const cs = staffColony(g, 6);
    g.day = 6; g.dayT = 0.42; g.weather = 'clear';
    g.res = { wood: 31, stone: 14, berries: 19, meals: 8, planks: 7, tools: 1 };
    const farm = g.buildings.find((b) => b.type === 'farm');
    setColonistAt(g, cs[0], g.cx - 4, g.cy + 2, 'harvesting the farm plot', 'berries', 4);
    holdWork(cs[0], 'farm', farm, 'harvesting the farm plot', 0.6);
    cs[0].hunger = 58; cs[0].energy = 66; cs[0].warmth = 90; cs[0].morale = 82;
    setColonistAt(g, cs[1], g.cx, g.cy - 1, 'cooking berry meals');
    holdWork(cs[1], 'craft', g.buildings.find((b) => b.type === 'hearth'), 'cooking berry meals', 0.65);
    const tree = nearestNode(g, T.TREE, g.cx + 8, g.cy - 2);
    if (tree) setColonistWork(g, cs[2], tree, 'chop', 'chopping pine', 0.35);
    setColonistAt(g, cs[3], g.cx + 2, g.cy + 2, 'hauling berries to storage', 'berries', 2);
    setColonistAt(g, cs[4], g.cx + 6, g.cy, 'chatting at the well');
    const rock = nearestNode(g, T.ROCK, g.cx + 8, g.cy + 2);
    if (rock) setColonistWork(g, cs[5], rock, 'mine', 'mining stone', 0.5);
    g.selectedColonist = cs[0];
    g.event = {
      id: 'shot-trader', title: 'A wandering trader',
      text: 'Old Fen the trader offers 6 meals for 14 wood. Your stores could use the food — or keep the timber for building.',
      choices: [{ label: 'Trade 14 wood → 6 meals', apply: () => {} }, { label: 'Wave him on', apply: () => {} }],
    };
    g.banner = { text: 'Berries → meals at the hearth keeps everyone fed', t: 999 };
    g.log = [
      { day: 6, text: 'Farm harvest brought in by Mira.' },
      { day: 6, text: 'Goal complete — Cook 6 meals at the hearth.' },
      { day: 5, text: 'Sawbench finished by Bram.' },
    ];
    g.stats = { planksMade: 9, mealsCooked: 8, toolsMade: 1 };
    g.goalsDone = new Set(['g-saw', 'g-planks', 'g-meals']);
  } else if (n === 3) {
    // Winter night: hearth glow, warmth pressure, snow.
    developSettlement(g);
    const cs = staffColony(g, 6);
    g.day = 17; g.dayT = 0.93; g.weather = 'cold';
    g.res = { wood: 58, stone: 26, berries: 22, meals: 24, planks: 16, tools: 4 };
    setColonistAt(g, cs[0], g.cx, g.cy - 1, 'warming hands at the hearth');
    holdWork(cs[0], 'warm', null, 'warming hands at the hearth', 0.4);
    cs[0].warmth = 38;
    setColonistAt(g, cs[1], g.cx + 1, g.cy - 1, 'eating a warm meal');
    holdWork(cs[1], 'eat', null, 'eating a warm meal', 0.45);
    setColonistAt(g, cs[2], g.cx - 4, g.cy - 3, 'sleeping');
    holdWork(cs[2], 'sleep', null, 'sleeping', 0.4);
    setColonistAt(g, cs[3], g.cx + 4, g.cy - 3, 'sleeping');
    holdWork(cs[3], 'sleep', null, 'sleeping', 0.55);
    const tree = nearestNode(g, T.TREE, g.cx - 8, g.cy - 2);
    if (tree) { setColonistWork(g, cs[4], tree, 'chop', 'chopping pine by lantern light', 0.55); cs[4].warmth = 22; }
    setColonistAt(g, cs[5], g.cx + 3, g.cy + 1, 'hauling wood to storage', 'wood', 2);
    cs[5].warmth = 47;
    g.selectedColonist = cs[4];
    g.banner = { text: '❄ Winter night — warmth is precious', t: 999 };
    g.log = [
      { day: 17, text: 'Winter is here. Farms crawl, warmth is precious, the hearth is life.' },
      { day: 17, text: 'A cold snap settles over the hollow.' },
      { day: 16, text: 'Goal complete — Reach Winter with everyone fed.' },
    ];
    g.stats = { planksMade: 21, mealsCooked: 19, toolsMade: 4 };
    g.goalsDone = new Set(['g-cabin', 'g-saw', 'g-planks', 'g-meals', 'g-workshop', 'g-tools', 'g-stock', 'g-pop', 'g-winter']);
  } else if (n === 4) {
    // Production chain: sawbench + workshop, placement ghost, priorities visible.
    developSettlement(g);
    const cs = staffColony(g, 6);
    g.day = 11; g.dayT = 0.5; g.weather = 'rain';
    g.res = { wood: 24, stone: 9, berries: 16, meals: 10, planks: 5, tools: 2 };
    setColonistAt(g, cs[0], g.cx + 4, g.cy, 'sawing planks');
    holdWork(cs[0], 'craft', g.buildings.find((b) => b.type === 'sawbench'), 'sawing planks', 0.55);
    setColonistAt(g, cs[1], g.cx - 1, g.cy + 2, 'forging a tool');
    holdWork(cs[1], 'craft', g.buildings.find((b) => b.type === 'workshop'), 'forging a tool', 0.6);
    const rock = nearestNode(g, T.ROCK, g.cx + 9, g.cy - 3);
    if (rock) { rock.marked = true; setColonistWork(g, cs[2], rock, 'mine', 'mining stone', 0.4); }
    const farm = g.buildings.find((b) => b.type === 'farm');
    if (farm) farm.crop = 0.55;
    setColonistAt(g, cs[3], g.cx - 4, g.cy + 2, 'tending young crops');
    holdWork(cs[3], 'farm', farm, 'tending young crops', 0.45);
    setColonistAt(g, cs[4], g.cx + 1, g.cy + 2, 'hauling stone to storage', 'stone', 2);
    setColonistAt(g, cs[5], g.cx, g.cy - 1, 'cooking berry meals');
    holdWork(cs[5], 'craft', g.buildings.find((b) => b.type === 'hearth'), 'cooking berry meals', 0.35);
    g.buildMode = 'storage';
    g.hover = { x: g.cx + 5, y: g.cy + 2 };
    g.hoverValid = true;
    g.selectedBuilding = g.buildings.find((b) => b.type === 'workshop');
    g.banner = { text: 'Wood → planks → tools: every job faster', t: 999 };
    g.log = [
      { day: 11, text: 'Rain today: crops drink deep, feet move slower.' },
      { day: 11, text: 'Goal complete — Stockpile 40 food (berries + meals).' },
      { day: 10, text: 'Storage Shed finished by June.' },
    ];
    g.stats = { planksMade: 17, mealsCooked: 13, toolsMade: 2 };
    g.goalsDone = new Set(['g-cabin', 'g-saw', 'g-planks', 'g-meals', 'g-workshop', 'g-stock']);
  }
  g.shotMode = n;
  return g;
}
