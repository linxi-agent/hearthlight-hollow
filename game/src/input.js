// Hearthlight Hollow — mouse and keyboard input, camera, placement.

import { TILE, MAP_W, MAP_H, BUILDING_BY_ID, canAfford, payCost, costText } from './config.js';
import { pxToTile, tileAt, canPlaceBuilding, tileKey, T } from './world.js';
import { playSfx } from './audio.js';
import { showTooltip, hideTooltip } from './ui.js';
import { logEvent } from './events.js';

export function makeView(canvas) {
  return { ox: 0, oy: 0, zoom: 1, w: canvas.width, h: canvas.height, dragging: false, lastX: 0, lastY: 0, moved: false };
}

export function fitView(view) {
  const mapW = MAP_W * TILE;
  const mapH = MAP_H * TILE;
  view.zoom = Math.min(view.w / mapW, view.h / mapH) * 0.995;
  view.ox = (view.w - mapW * view.zoom) / 2;
  view.oy = (view.h - mapH * view.zoom) / 2;
}

function toMap(view, clientX, clientY, canvas) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) * (canvas.width / rect.width);
  const sy = (clientY - rect.top) * (canvas.height / rect.height);
  return { px: (sx - view.ox) / view.zoom, py: (sy - view.oy) / view.zoom, sx, sy };
}

export function attachInput(g, view, canvas, handlers) {
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousemove', (e) => {
    const m = toMap(view, e.clientX, e.clientY, canvas);
    if (view.dragging) {
      const dx = e.clientX - view.lastX;
      const dy = e.clientY - view.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) view.moved = true;
      view.ox += dx * (canvas.width / canvas.getBoundingClientRect().width);
      view.oy += dy * (canvas.height / canvas.getBoundingClientRect().height);
      view.lastX = e.clientX; view.lastY = e.clientY;
      hideTooltip();
      return;
    }
    const t = pxToTile(m.px, m.py);
    g.hover = (t.x >= 0 && t.y >= 0 && t.x < MAP_W && t.y < MAP_H) ? t : null;
    if (g.buildMode && g.hover) {
      const def = BUILDING_BY_ID[g.buildMode];
      g.hoverValid = canPlaceBuilding(g, def, g.hover.x, g.hover.y) && canAfford(g, def.cost);
      showTooltip(`<b>${def.name}</b> — ${costText(def.cost)}<br>${g.hoverValid ? 'Click to place. A colonist will build it.' : canAfford(g, def.cost) ? 'Blocked ground — pick clear grass or dirt.' : 'Not enough resources yet.'}`, m.sx / (canvas.width / canvas.getBoundingClientRect().width), m.sy / (canvas.height / canvas.getBoundingClientRect().height));
    } else if (g.hover) {
      const tile = tileAt(g, g.hover.x, g.hover.y);
      const c = colonistNear(g, m.px, m.py);
      if (c) showTooltip(`<b>${c.name}</b> — ${c.status}`, m.sx / (canvas.width / canvas.getBoundingClientRect().width), m.sy / (canvas.height / canvas.getBoundingClientRect().height));
      else if (tile && tile.type === T.TREE) showTooltip(`Pine tree — ${tile.amount} harvests. Click to mark for chopping.`, m.sx / (canvas.width / canvas.getBoundingClientRect().width), m.sy / (canvas.height / canvas.getBoundingClientRect().height));
      else if (tile && tile.type === T.BERRY) showTooltip(`Berry bush — ${tile.amount} harvests. Click to mark for picking.`, m.sx / (canvas.width / canvas.getBoundingClientRect().width), m.sy / (canvas.height / canvas.getBoundingClientRect().width));
      else if (tile && tile.type === T.ROCK) showTooltip(`Stone outcrop — ${tile.amount} harvests. Click to mark for mining.`, m.sx / (canvas.width / canvas.getBoundingClientRect().width), m.sy / (canvas.height / canvas.getBoundingClientRect().width));
      else hideTooltip();
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    view.lastX = e.clientX; view.lastY = e.clientY; view.moved = false;
    if (e.button === 1 || e.button === 0) view.dragging = true;
  });
  canvas.addEventListener('mouseup', (e) => {
    view.dragging = false;
    if (view.moved) return;
    const m = toMap(view, e.clientX, e.clientY, canvas);
    const t = pxToTile(m.px, m.py);
    if (e.button === 2) {
      if (g.selectedColonist) orderColonist(g, t);
      return;
    }
    if (e.button !== 0) return;
    handleClick(g, m, t, handlers);
  });
  canvas.addEventListener('mouseleave', () => { view.dragging = false; g.hover = null; hideTooltip(); });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const m = toMap(view, e.clientX, e.clientY, canvas);
    const old = view.zoom;
    view.zoom = Math.max(0.55, Math.min(2.2, view.zoom * (e.deltaY < 0 ? 1.12 : 0.9)));
    view.ox = m.sx - m.px * view.zoom;
    view.oy = m.sy - m.py * view.zoom;
    if (view.zoom === old) return;
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); handlers.onPause(); }
    else if (k === '1') handlers.onSpeed(1);
    else if (k === '2') handlers.onSpeed(2);
    else if (k === '3') handlers.onSpeed(4);
    else if (k === 'b') document.getElementById('build-menu').classList.toggle('collapsed');
    else if (k === 'escape') { g.buildMode = null; g.selectedColonist = null; g.selectedBuilding = null; g.selectedTile = null; }
    else if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      g.keys.add(k);
    }
  });
  window.addEventListener('keyup', (e) => g.keys.delete(e.key.toLowerCase()));
}

export function panWithKeys(g, view, dt) {
  const s = 420 * dt;
  if (g.keys.has('a') || g.keys.has('arrowleft')) view.ox += s;
  if (g.keys.has('d') || g.keys.has('arrowright')) view.ox -= s;
  if (g.keys.has('w') || g.keys.has('arrowup')) view.oy += s;
  if (g.keys.has('s') || g.keys.has('arrowdown')) view.oy -= s;
}

function colonistNear(g, px, py) {
  let best = null;
  let bestD = 26;
  for (const c of g.colonists) {
    const d = Math.hypot(c.px - px, c.py - py);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function buildingAt(g, t) {
  return g.buildings.find((b) => {
    const def = BUILDING_BY_ID[b.type];
    return t.x >= b.x && t.x < b.x + def.w && t.y >= b.y && t.y < b.y + def.h;
  }) || null;
}

function orderColonist(g, t) {
  const c = g.selectedColonist;
  const tile = tileAt(g, t.x, t.y);
  c.state = 'idle'; c.path = []; c.pending = null; c.claim = null;
  if (tile && [T.TREE, T.BERRY, T.ROCK].includes(tile.type) && tile.amount > 0) {
    c.manual = { kind: 'harvest', x: t.x, y: t.y };
    c.status = 'ordered to work';
  } else {
    c.manual = { kind: 'goto', x: t.x, y: t.y };
    c.status = 'ordered to move';
  }
  playSfx('click');
}

function handleClick(g, m, t, handlers) {
  if (g.buildMode) {
    const def = BUILDING_BY_ID[g.buildMode];
    if (canPlaceBuilding(g, def, t.x, t.y) && canAfford(g, def.cost)) {
      payCost(g, def.cost);
      placeBuilding(g, g.buildMode, t.x, t.y, false);
      playSfx('place');
      logEvent(g, `${def.name} marked out — a builder is on the way.`);
      if (!window.event?.shiftKey) g.buildMode = null;
    } else {
      playSfx('warn');
      g.banner = { text: canAfford(g, def.cost) ? 'Cannot build there — clear ground needed.' : `Need ${costText(def.cost)} for ${def.name}.`, t: 2.5 };
    }
    handlers.onUiDirty();
    return;
  }
  const c = colonistNear(g, m.px, m.py);
  if (c) {
    g.selectedColonist = c; g.selectedBuilding = null; g.selectedTile = null;
    playSfx('click');
    handlers.onUiDirty();
    return;
  }
  const b = buildingAt(g, t);
  if (b) {
    g.selectedBuilding = b; g.selectedColonist = null; g.selectedTile = null;
    playSfx('click');
    handlers.onUiDirty();
    return;
  }
  const tile = tileAt(g, t.x, t.y);
  if (tile) {
    g.selectedTile = tile; g.selectedColonist = null; g.selectedBuilding = null;
    if ([T.TREE, T.BERRY, T.ROCK].includes(tile.type) && tile.amount > 0) {
      tile.marked = !tile.marked;
      playSfx('click');
    }
    handlers.onUiDirty();
  }
}

let nextBuildingId = 1;
export function placeBuilding(g, type, x, y, built) {
  const def = BUILDING_BY_ID[type];
  const b = { id: nextBuildingId++, type, x, y, w: def.w, h: def.h, built, progress: built ? 1 : 0, crop: type === 'farm' ? 0.35 : 0 };
  g.buildings.push(b);
  for (let dy = 0; dy < def.h; dy++) {
    for (let dx = 0; dx < def.w; dx++) g.buildingTiles.add(tileKey(x + dx, y + dy));
  }
  return b;
}

export function demolishBuilding(g, b) {
  const def = BUILDING_BY_ID[b.type];
  g.buildings = g.buildings.filter((o) => o !== b);
  for (let dy = 0; dy < def.h; dy++) {
    for (let dx = 0; dx < def.w; dx++) g.buildingTiles.delete(tileKey(b.x + dx, b.y + dy));
  }
  if (b.built) {
    g.res.wood += Math.floor((def.cost.wood || 0) / 2);
    logEvent(g, `${def.name} demolished; some timber salvaged.`);
  }
  g.selectedBuilding = null;
}
