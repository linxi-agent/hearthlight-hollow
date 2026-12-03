// Hearthlight Hollow — colonist needs, movement and job AI.

import { TILE, BUILDING_BY_ID, seasonIndex, isNight, storageCap } from './config.js';
import { T, tileAt, tileCenter, pxToTile, findPath, nearestTile, adjacentWalkable, isWalkable } from './world.js';
import { playSfx } from './audio.js';

let nextColonistId = 1;

export function makeColonist(spec, tile) {
  const c = tileCenter(tile.x, tile.y);
  return {
    id: nextColonistId++,
    name: spec.name, coat: spec.coat, trait: spec.trait,
    px: c.px, py: c.py, tx: tile.x, ty: tile.y,
    path: [], state: 'idle', job: null, target: null,
    workT: 0, workNeed: 1, carry: null, carryN: 0,
    hunger: 72 + Math.random() * 20, energy: 78 + Math.random() * 18,
    warmth: 85, morale: 70 + Math.random() * 15,
    status: 'looking for work', face: 1, walkPhase: Math.random() * 6,
    manual: null, sick: 0, chatT: 0,
  };
}

export function colonistTile(c) { return pxToTile(c.px, c.py); }

function speedOf(g, c) {
  let s = 74;
  if (g.weather === 'rain') s *= 0.85;
  if (seasonIndex(g) === 3) s *= 0.92;
  if (c.energy < 25) s *= 0.8;
  if (c.carry) s *= 0.92;
  return s;
}

function workRate(g, c) {
  let r = 1;
  if (g.res.tools > 0) r *= 1.35;
  if (c.trait === 'Quick hands') r *= 1.2;
  if (c.trait === 'Green thumb' && (c.job === 'farm' || c.job === 'gather')) r *= 1.3;
  if (c.hunger < 30) r *= 0.65;
  if (c.warmth < 30) r *= 0.7;
  if (c.energy < 25) r *= 0.75;
  return r;
}

export function sendTo(g, c, tx, ty) {
  const from = colonistTile(c);
  let goal = { x: tx, y: ty };
  if (!isWalkable(g, tx, ty)) {
    goal = adjacentWalkable(g, tx, ty);
    if (!goal) return false;
  }
  const path = findPath(g, from.x, from.y, goal.x, goal.y);
  if (!path) return false;
  c.path = path;
  c.state = 'walk';
  return true;
}

function moveAlongPath(g, c, dt) {
  if (!c.path.length) return true;
  const step = c.path[0];
  const dest = tileCenter(step.x, step.y);
  const dx = dest.px - c.px;
  const dy = dest.py - c.py;
  const dist = Math.hypot(dx, dy);
  const move = speedOf(g, c) * dt;
  c.walkPhase += dt * 9;
  if (Math.abs(dx) > 2) c.face = dx > 0 ? 1 : -1;
  if (dist <= move) {
    c.px = dest.px; c.py = dest.py; c.tx = step.x; c.ty = step.y;
    c.path.shift();
    return c.path.length === 0;
  }
  c.px += (dx / dist) * move;
  c.py += (dy / dist) * move;
  return false;
}

function buildingSpot(g, b) {
  for (let y = b.y - 1; y <= b.y + b.h; y++) {
    for (let x = b.x - 1; x <= b.x + b.w; x++) {
      if (isWalkable(g, x, y)) return { x, y };
    }
  }
  return { x: b.x, y: b.y + b.h };
}

function storageSpot(g) {
  const shed = g.buildings.find((b) => b.type === 'storage' && b.built) || g.buildings.find((b) => b.type === 'hearth' && b.built);
  if (shed) return buildingSpot(g, shed);
  return { x: g.cx, y: g.cy };
}

function depositCarry(g, c) {
  if (!c.carry) return;
  const cap = storageCap(g);
  const room = Math.max(0, cap - totalStored(g));
  const put = Math.min(c.carryN, room);
  if (put > 0) {
    g.res[c.carry] += put;
    addFloat(g, c.px, c.py - 26, `+${put} ${c.carry}`, '#ffe9bb');
    g.recentGain[c.carry] = (g.recentGain[c.carry] || 0) + put;
  }
  c.carry = null; c.carryN = 0;
}

export function totalStored(g) {
  return g.res.wood + g.res.stone + g.res.berries + g.res.planks;
}

export function addFloat(g, px, py, text, color) {
  g.floats.push({ px, py, text, color, t: 0 });
  if (g.floats.length > 24) g.floats.shift();
}

function startWork(g, c, job, target, seconds, status) {
  c.job = job; c.target = target; c.workT = 0; c.workNeed = seconds;
  c.state = 'work'; c.status = status;
}

function pickNeedJob(g, c) {
  if (c.hunger < 32 && (g.res.meals > 0 || g.res.berries > 0)) {
    const hearth = g.buildings.find((b) => b.type === 'hearth' && b.built);
    const spot = hearth ? buildingSpot(g, hearth) : storageSpot(g);
    if (sendTo(g, c, spot.x, spot.y)) { c.pending = { kind: 'eat' }; c.status = 'going to eat'; return true; }
  }
  if (c.energy < 24 || (isNight(g.dayT) && c.energy < 55 && c.trait !== 'Night owl')) {
    const bed = g.buildings.find((b) => b.built && (BUILDING_BY_ID[b.type].beds || 0) > 0);
    if (bed) {
      const spot = buildingSpot(g, bed);
      if (sendTo(g, c, spot.x, spot.y)) { c.pending = { kind: 'sleep' }; c.status = 'going to sleep'; return true; }
    }
  }
  if (c.warmth < 34) {
    const hearth = g.buildings.find((b) => b.type === 'hearth' && b.built);
    if (hearth) {
      const spot = buildingSpot(g, hearth);
      if (sendTo(g, c, spot.x, spot.y)) { c.pending = { kind: 'warm' }; c.status = 'warming by the hearth'; return true; }
    }
  }
  if (c.morale < 30) {
    const well = g.buildings.find((b) => b.type === 'well' && b.built) || g.buildings.find((b) => b.type === 'hearth' && b.built);
    if (well) {
      const spot = buildingSpot(g, well);
      if (sendTo(g, c, spot.x, spot.y)) { c.pending = { kind: 'chat' }; c.status = 'taking a breather'; return true; }
    }
  }
  return false;
}

function claimedByOther(g, c, key) {
  return g.colonists.some((o) => o !== c && o.claim === key);
}

function pickWorkJob(g, c) {
  const from = colonistTile(c);
  const prio = g.priorities;
  const candidates = [];

  const blueprint = g.buildings.find((b) => !b.built);
  if (blueprint && prio.build > 0) {
    candidates.push({ job: 'build', score: prio.build * 10 - dist(from, blueprint), run: () => {
      const spot = buildingSpot(g, blueprint);
      if (sendTo(g, c, spot.x, spot.y)) { c.claim = `b${blueprint.id}`; c.pending = { kind: 'build', building: blueprint }; c.status = `building ${BUILDING_BY_ID[blueprint.type].name}`; return true; }
      return false;
    } });
  }

  const marked = nearestTile(g, from, (t) => t.marked && (t.type === T.TREE || t.type === T.BERRY || t.type === T.ROCK) && t.amount > 0 && !claimedByOther(g, c, `t${t.x},${t.y}`));
  const harvestTile = (t, job, seconds, verb) => {
    if (sendTo(g, c, t.x, t.y)) {
      c.claim = `t${t.x},${t.y}`;
      c.pending = { kind: 'harvest', tile: t, job, seconds };
      c.status = `${verb} at (${t.x}, ${t.y})`;
      return true;
    }
    return false;
  };
  if (marked) {
    const job = marked.type === T.TREE ? 'chop' : marked.type === T.BERRY ? 'gather' : 'mine';
    candidates.push({ job, score: 90, run: () => harvestTile(marked, job, 3.2, job === 'chop' ? 'chopping pine' : job === 'gather' ? 'picking berries' : 'mining stone') });
  }

  if (prio.chop > 0) {
    const t = nearestTile(g, from, (x) => x.type === T.TREE && x.amount > 0 && !claimedByOther(g, c, `t${x.x},${x.y}`));
    if (t) candidates.push({ job: 'chop', score: prio.chop * 10 - dist(from, t) * 0.4 + (g.res.wood < 20 ? 18 : 0), run: () => harvestTile(t, 'chop', 3.4, 'chopping pine') });
  }
  if (prio.gather > 0) {
    const t = nearestTile(g, from, (x) => x.type === T.BERRY && x.amount > 0 && !claimedByOther(g, c, `t${x.x},${x.y}`));
    if (t) candidates.push({ job: 'gather', score: prio.gather * 10 - dist(from, t) * 0.4 + (g.res.berries + g.res.meals < 16 ? 20 : 0), run: () => harvestTile(t, 'gather', 2.6, 'picking berries') });
  }
  if (prio.mine > 0) {
    const t = nearestTile(g, from, (x) => x.type === T.ROCK && x.amount > 0 && !claimedByOther(g, c, `t${x.x},${x.y}`));
    if (t) candidates.push({ job: 'mine', score: prio.mine * 10 - dist(from, t) * 0.4 + (g.res.stone < 16 ? 16 : 0), run: () => harvestTile(t, 'mine', 3.8, 'mining stone') });
  }
  if (prio.farm > 0) {
    const farm = g.buildings.find((b) => b.type === 'farm' && b.built && b.crop >= 1 && !claimedByOther(g, c, `b${b.id}`));
    if (farm) candidates.push({ job: 'farm', score: prio.farm * 10 + 14, run: () => {
      const spot = buildingSpot(g, farm);
      if (sendTo(g, c, spot.x, spot.y)) { c.claim = `b${farm.id}`; c.pending = { kind: 'farmHarvest', building: farm }; c.status = 'harvesting the farm plot'; return true; }
      return false;
    } });
    const tend = g.buildings.find((b) => b.type === 'farm' && b.built && b.crop < 1 && !claimedByOther(g, c, `b${b.id}`));
    if (tend) candidates.push({ job: 'farm', score: prio.farm * 10 - 4, run: () => {
      const spot = buildingSpot(g, tend);
      if (sendTo(g, c, spot.x, spot.y)) { c.claim = `b${tend.id}`; c.pending = { kind: 'farmTend', building: tend }; c.status = 'tending young crops'; return true; }
      return false;
    } });
  }
  if (prio.craft > 0) {
    const saw = g.buildings.find((b) => b.type === 'sawbench' && b.built && !claimedByOther(g, c, `b${b.id}`));
    if (saw && g.res.wood >= 2 && g.res.planks < 24) {
      candidates.push({ job: 'craft', score: prio.craft * 10 + 10, run: () => {
        const spot = buildingSpot(g, saw);
        if (sendTo(g, c, spot.x, spot.y)) { c.claim = `b${saw.id}`; c.pending = { kind: 'saw', building: saw }; c.status = 'sawing planks'; return true; }
        return false;
      } });
    }
    const hearth = g.buildings.find((b) => b.type === 'hearth' && b.built && !claimedByOther(g, c, `b${b.id}`));
    if (hearth && g.res.berries >= 2 && g.res.meals < 20) {
      candidates.push({ job: 'craft', score: prio.craft * 10 + 12, run: () => {
        const spot = buildingSpot(g, hearth);
        if (sendTo(g, c, spot.x, spot.y)) { c.claim = `b${hearth.id}`; c.pending = { kind: 'cook', building: hearth }; c.status = 'cooking berry meals'; return true; }
        return false;
      } });
    }
    const shop = g.buildings.find((b) => b.type === 'workshop' && b.built && !claimedByOther(g, c, `b${b.id}`));
    if (shop && g.res.planks >= 2 && g.res.stone >= 1 && g.res.tools < 6) {
      candidates.push({ job: 'craft', score: prio.craft * 10 + 8, run: () => {
        const spot = buildingSpot(g, shop);
        if (sendTo(g, c, spot.x, spot.y)) { c.claim = `b${shop.id}`; c.pending = { kind: 'forge', building: shop }; c.status = 'forging tools'; return true; }
        return false;
      } });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  for (const cand of candidates) {
    if (cand.run()) return true;
  }
  return false;
}

function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

function arrive(g, c) {
  const p = c.pending;
  c.pending = null;
  if (!p) { c.state = 'idle'; return; }
  if (p.kind === 'eat') startWork(g, c, 'eat', null, 2.2, 'eating a warm meal');
  else if (p.kind === 'sleep') startWork(g, c, 'sleep', null, 7, 'sleeping');
  else if (p.kind === 'warm') startWork(g, c, 'warm', null, 4, 'warming hands at the hearth');
  else if (p.kind === 'chat') startWork(g, c, 'chat', null, 4, 'chatting at the well');
  else if (p.kind === 'build') startWork(g, c, 'build', p.building, 4, `building ${BUILDING_BY_ID[p.building.type].name}`);
  else if (p.kind === 'harvest') startWork(g, c, p.job, p.tile, p.seconds, c.status);
  else if (p.kind === 'farmHarvest') startWork(g, c, 'farm', p.building, 3, 'harvesting berries');
  else if (p.kind === 'farmTend') startWork(g, c, 'farm', p.building, 3.4, 'tending crops');
  else if (p.kind === 'saw') startWork(g, c, 'craft', p.building, 3.6, 'sawing planks');
  else if (p.kind === 'cook') startWork(g, c, 'craft', p.building, 3.2, 'cooking meals');
  else if (p.kind === 'forge') startWork(g, c, 'craft', p.building, 4.4, 'forging a tool');
  else if (p.kind === 'deposit') { depositCarry(g, c); c.state = 'idle'; c.claim = null; }
  else if (p.kind === 'goto') { c.state = 'idle'; c.status = 'awaiting orders'; }
}

function finishWork(g, c) {
  const job = c.job;
  const target = c.target;
  c.claim = null;
  if (job === 'eat') {
    if (g.res.meals > 0) { g.res.meals--; c.hunger = Math.min(100, c.hunger + 55); }
    else if (g.res.berries > 0) { g.res.berries--; c.hunger = Math.min(100, c.hunger + 30); }
    c.morale = Math.min(100, c.morale + 6);
    playSfx('eat');
    addFloat(g, c.px, c.py - 30, 'yum', '#ffd97a');
  } else if (job === 'sleep') {
    c.energy = 100; c.morale = Math.min(100, c.morale + 4);
  } else if (job === 'warm') {
    c.warmth = 100; c.morale = Math.min(100, c.morale + 5);
  } else if (job === 'chat') {
    c.morale = Math.min(100, c.morale + 22);
    addFloat(g, c.px, c.py - 30, '♪', '#bfe3ff');
  } else if (job === 'build' && target && !target.built) {
    target.progress = Math.min(1, target.progress + 0.34);
    playSfx('hammer');
    spawnPuff(g, target);
    if (target.progress >= 1) {
      target.built = true;
      playSfx('built');
      g.log.unshift({ day: g.day, text: `${BUILDING_BY_ID[target.type].name} finished by ${c.name}.` });
      g.banner = { text: `${BUILDING_BY_ID[target.type].name} built!`, t: 3 };
      addFloat(g, c.px, c.py - 34, 'built!', '#a8e07a');
    }
  } else if ((job === 'chop' || job === 'gather' || job === 'mine') && target) {
    const yieldMap = { chop: ['wood', 2], gather: ['berries', 2], mine: ['stone', 2] };
    const [res, n] = yieldMap[job];
    target.amount--;
    playSfx(job === 'chop' ? 'chop' : job === 'mine' ? 'mine' : 'pick');
    spawnPuff(g, target);
    if (target.amount <= 0) {
      target.marked = false;
      if (target.type === T.TREE) { target.type = T.STUMP; target.growth = 0; }
      else if (target.type === T.ROCK) { target.type = T.GRASS; }
      else { target.amount = 0; target.growth = 0; }
    }
    c.carry = res; c.carryN = n;
    const spot = storageSpot(g);
    if (sendTo(g, c, spot.x, spot.y)) { c.pending = { kind: 'deposit' }; c.status = `hauling ${res} to storage`; c.job = 'haul'; return; }
    depositCarry(g, c);
  } else if (job === 'farm' && target) {
    if (target.crop >= 1) {
      target.crop = 0;
      c.carry = 'berries'; c.carryN = 4;
      playSfx('pick');
      const spot = storageSpot(g);
      if (sendTo(g, c, spot.x, spot.y)) { c.pending = { kind: 'deposit' }; c.status = 'hauling harvest to storage'; c.job = 'haul'; return; }
      depositCarry(g, c);
    } else {
      target.crop = Math.min(1, target.crop + 0.45);
      playSfx('pick');
    }
  } else if (job === 'craft' && target) {
    if (target.type === 'sawbench' && g.res.wood >= 2) {
      g.res.wood -= 2; g.res.planks++; g.stats.planksMade++;
      playSfx('saw'); addFloat(g, c.px, c.py - 30, '+1 planks', '#ffd97a');
    } else if (target.type === 'hearth' && g.res.berries >= 2) {
      g.res.berries -= 2; g.res.meals++; g.stats.mealsCooked++;
      playSfx('cook'); addFloat(g, c.px, c.py - 30, '+1 meals', '#ffd97a');
    } else if (target.type === 'workshop' && g.res.planks >= 2 && g.res.stone >= 1) {
      g.res.planks -= 2; g.res.stone--; g.res.tools++; g.stats.toolsMade++;
      playSfx('forge'); addFloat(g, c.px, c.py - 30, '+1 tools', '#bfe3ff');
    }
  }
  c.state = 'idle'; c.job = null; c.target = null;
  c.status = 'looking for work';
}

function spawnPuff(g, target) {
  const x = target.px !== undefined ? target.px : (target.x + 0.5) * TILE;
  const y = target.py !== undefined ? target.py : (target.y + 0.5) * TILE;
  for (let i = 0; i < 5; i++) {
    g.particles.push({ px: x + (Math.random() - 0.5) * 18, py: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 22, vy: -12 - Math.random() * 16, t: 0, life: 0.7, color: 'rgba(240,230,200,0.8)', size: 3 + Math.random() * 3 });
  }
}

function tickNeeds(g, c, dt) {
  const season = seasonIndex(g);
  const night = isNight(g.dayT);
  c.hunger = Math.max(0, c.hunger - dt * 0.55);
  c.energy = Math.max(0, c.energy - dt * (c.state === 'work' ? 0.5 : 0.34));
  let warmDrain = 0.12;
  if (night) warmDrain += 0.5;
  if (season === 3) warmDrain += 0.85;
  if (g.weather === 'cold') warmDrain += 0.9;
  if (g.weather === 'rain') warmDrain += 0.25;
  const nearHearth = g.buildings.some((b) => b.type === 'hearth' && b.built && Math.abs(b.x + 1 - c.tx) + Math.abs(b.y + 1 - c.ty) <= 5);
  if (nearHearth || c.job === 'sleep') c.warmth = Math.min(100, c.warmth + dt * 3.2);
  else c.warmth = Math.max(0, c.warmth - dt * warmDrain);
  let moraleDelta = 0;
  if (c.hunger < 25) moraleDelta -= 0.8;
  if (c.warmth < 25) moraleDelta -= 0.7;
  if (c.energy < 20) moraleDelta -= 0.5;
  if (c.hunger > 60 && c.warmth > 60) moraleDelta += 0.25;
  c.morale = Math.max(0, Math.min(100, c.morale + dt * moraleDelta));
  if (c.morale <= 0 && c.hunger <= 0) c.sick += dt; else c.sick = Math.max(0, c.sick - dt);
}

export function updateColonist(g, c, dt) {
  tickNeeds(g, c, dt);
  if (c.state === 'walk') {
    if (moveAlongPath(g, c, dt)) arrive(g, c);
    return;
  }
  if (c.state === 'work') {
    c.workT += dt * workRate(g, c);
    if (c.job === 'sleep') c.energy = Math.min(100, c.energy + dt * 9);
    if (c.workT >= c.workNeed) finishWork(g, c);
    return;
  }
  // idle: manual order first, then needs, then work
  if (c.manual) {
    const m = c.manual; c.manual = null;
    if (m.kind === 'goto' && sendTo(g, c, m.x, m.y)) { c.pending = { kind: 'goto' }; c.status = 'heading where you pointed'; return; }
    if (m.kind === 'harvest') {
      const t = tileAt(g, m.x, m.y);
      if (t && sendTo(g, c, t.x, t.y)) {
        const job = t.type === T.TREE ? 'chop' : t.type === T.BERRY ? 'gather' : 'mine';
        c.claim = `t${t.x},${t.y}`;
        c.pending = { kind: 'harvest', tile: t, job, seconds: 3 };
        c.status = 'working where you pointed';
        return;
      }
    }
  }
  if (pickNeedJob(g, c)) return;
  if (pickWorkJob(g, c)) return;
  // wander near the hearth when there is nothing to do
  c.chatT -= dt;
  if (c.chatT <= 0) {
    c.chatT = 3 + Math.random() * 4;
    const x = g.cx + Math.floor((Math.random() - 0.5) * 7);
    const y = g.cy + Math.floor((Math.random() - 0.5) * 5);
    if (sendTo(g, c, x, y)) { c.pending = { kind: 'goto' }; c.status = 'stretching legs'; }
  }
}

export function colonistMood(c) {
  const worst = Math.min(c.hunger, c.energy, c.warmth, c.morale);
  if (worst < 25) return 'struggling';
  if (worst < 50) return 'weary';
  return 'content';
}
