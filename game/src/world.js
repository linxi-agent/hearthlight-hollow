// Hearthlight Hollow — map generation and tile helpers.

import { MAP_W, MAP_H, TILE } from './config.js';

export const T = { GRASS: 0, DIRT: 1, TREE: 2, BERRY: 3, ROCK: 4, WATER: 5, PATH: 6, STUMP: 7 };

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function tileKey(x, y) { return `${x},${y}`; }
export function inBounds(x, y) { return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H; }
export function tileAt(g, x, y) { return inBounds(x, y) ? g.tiles[y * MAP_W + x] : null; }
export function tileCenter(x, y) { return { px: (x + 0.5) * TILE, py: (y + 0.5) * TILE }; }
export function pxToTile(px, py) { return { x: Math.floor(px / TILE), y: Math.floor(py / TILE) }; }

function scatter(rng, tiles, type, count, avoid) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < 4000) {
    const x = Math.floor(rng() * MAP_W);
    const y = Math.floor(rng() * MAP_H);
    const t = tiles[y * MAP_W + x];
    if (t.type !== T.GRASS || avoid(x, y)) continue;
    t.type = type;
    t.amount = type === T.TREE ? 3 : type === T.BERRY ? 3 : 4;
    t.growth = 0.4 + rng() * 0.6;
    placed++;
  }
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      tiles.push({ x, y, type: T.GRASS, amount: 0, growth: 0, marked: false, shade: rng(), decor: rng() });
    }
  }
  const cx = Math.floor(MAP_W / 2);
  const cy = Math.floor(MAP_H / 2);
  const nearCenter = (x, y) => Math.abs(x - cx) <= 5 && Math.abs(y - cy) <= 4;

  // A small pond in the south-west, a rocky shelf in the north-east.
  for (let y = MAP_H - 4; y < MAP_H; y++) {
    for (let x = 0; x < 5; x++) {
      if (x + (MAP_H - y) < 6) tiles[y * MAP_W + x].type = T.WATER;
    }
  }
  scatter(rng, tiles, T.ROCK, 12, (x, y) => nearCenter(x, y) || x < MAP_W - 9 || y > 7);
  scatter(rng, tiles, T.TREE, 46, nearCenter);
  scatter(rng, tiles, T.BERRY, 16, nearCenter);
  scatter(rng, tiles, T.ROCK, 6, nearCenter);

  // A worn dirt apron right around the hearth, plus paths through the settlement.
  for (let y = cy - 2; y <= cy + 1; y++) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      const t = tiles[y * MAP_W + x];
      const d = ((x - cx) / 3.2) ** 2 + ((y - cy) / 2) ** 2;
      if (t.type === T.GRASS && d < 1 && rng() < 0.5) t.type = T.DIRT;
    }
  }
  for (let x = cx - 6; x <= cx + 6; x++) tiles[cy * MAP_W + x].type = T.PATH;
  for (let y = cy - 4; y <= cy + 4; y++) tiles[y * MAP_W + cx].type = T.PATH;
  return { tiles, cx, cy };
}

export function isWalkable(g, x, y) {
  const t = tileAt(g, x, y);
  if (!t) return false;
  if (t.type === T.WATER || t.type === T.TREE || t.type === T.ROCK) return false;
  return !g.buildingTiles.has(tileKey(x, y));
}

export function neighborsWalkable(g, x, y) {
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (isWalkable(g, nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}

export function adjacentWalkable(g, x, y) {
  const spots = neighborsWalkable(g, x, y);
  return spots.length ? spots[0] : null;
}

export function findPath(g, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const open = [{ x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy), parent: null }];
  const seen = new Map([[tileKey(sx, sy), open[0]]]);
  let guard = 0;
  while (open.length && guard++ < 4000) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let n = cur;
      while (n && !(n.x === sx && n.y === sy)) { path.unshift({ x: n.x, y: n.y }); n = n.parent; }
      return path;
    }
    for (const nb of neighborsWalkable(g, cur.x, cur.y)) {
      const k = tileKey(nb.x, nb.y);
      const ng = cur.g + 1;
      const prev = seen.get(k);
      if (prev && prev.g <= ng) continue;
      const node = { x: nb.x, y: nb.y, g: ng, f: ng + Math.abs(tx - nb.x) + Math.abs(ty - nb.y), parent: cur };
      seen.set(k, node);
      open.push(node);
    }
  }
  return null;
}

export function nearestTile(g, from, predicate) {
  let best = null;
  let bestD = Infinity;
  for (const t of g.tiles) {
    if (!predicate(t)) continue;
    const d = Math.abs(t.x - from.x) + Math.abs(t.y - from.y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

export function canPlaceBuilding(g, def, x, y) {
  for (let dy = 0; dy < def.h; dy++) {
    for (let dx = 0; dx < def.w; dx++) {
      const t = tileAt(g, x + dx, y + dy);
      if (!t) return false;
      if (t.type !== T.GRASS && t.type !== T.DIRT && t.type !== T.PATH && t.type !== T.STUMP) return false;
      if (g.buildingTiles.has(tileKey(x + dx, y + dy))) return false;
    }
  }
  return true;
}

export function regrowNature(g, dt) {
  const season = Math.floor((g.day - 1) / 5) % 4;
  for (const t of g.tiles) {
    if (t.type === T.BERRY && t.amount < 3) {
      t.growth += dt * (season === 3 ? 0.002 : 0.008) * (g.weather === 'rain' ? 1.6 : 1);
      if (t.growth >= 1) { t.growth = 0; t.amount++; }
    }
    if (t.type === T.STUMP) {
      t.growth += dt * 0.002;
      if (t.growth >= 1) { t.type = T.TREE; t.amount = 3; t.growth = 0.5; }
    }
  }
}
