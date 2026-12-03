// Hearthlight Hollow — canvas rendering: tiles, buildings, colonists, weather.

import { TILE, MAP_W, MAP_H, BUILDING_BY_ID, seasonIndex } from './config.js';
import { T, tileCenter } from './world.js';

const GRASS = ['#5f9246', '#5c8f44', '#62964a', '#5a8c42'];
const GRASS_WINTER = ['#bcc7b5', '#b6c1af', '#c0cbb9', '#b2bdaa'];

export function drawWorld(ctx, g, view) {
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.zoom, view.zoom);
  drawTiles(ctx, g);
  drawBuildingGhosts(ctx, g);
  drawBuildings(ctx, g);
  drawColonists(ctx, g);
  drawParticles(ctx, g);
  drawFloats(ctx, g);
  ctx.restore();
  drawDayNightTint(ctx, g, view);
  drawWeather(ctx, g, view);
}

function tileColor(g, t) {
  const winter = seasonIndex(g) === 3;
  const pal = winter ? GRASS_WINTER : GRASS;
  return pal[Math.floor(t.shade * 4) % 4];
}

function drawTiles(ctx, g) {
  for (const t of g.tiles) {
    const x = t.x * TILE;
    const y = t.y * TILE;
    ctx.fillStyle = tileColor(g, t);
    ctx.fillRect(x, y, TILE, TILE);
    if (t.type === T.DIRT) { ctx.fillStyle = '#8a6a44'; ctx.fillRect(x, y, TILE, TILE); }
    if (t.type === T.PATH) {
      ctx.fillStyle = '#b59a68'; ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = 'rgba(90,64,32,.25)';
      ctx.fillRect(x + 6, y + 8, 7, 4); ctx.fillRect(x + 24, y + 26, 8, 4);
    }
    if (t.type === T.WATER) {
      ctx.fillStyle = '#4a8db5'; ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      const wob = Math.sin(g.time * 1.4 + t.x + t.y) * 3;
      ctx.fillRect(x + 7 + wob, y + 12, 12, 2.5);
      ctx.fillRect(x + 18 - wob, y + 26, 10, 2.5);
    }
    if (t.decor > 0.82 && (t.type === T.GRASS)) {
      ctx.fillStyle = seasonIndex(g) === 3 ? '#e8efe2' : '#6fa353';
      ctx.fillRect(x + 8 + t.shade * 20, y + 10 + t.decor * 16, 3, 5);
    }
    if (t.type === T.TREE) drawTree(ctx, g, t);
    if (t.type === T.STUMP) drawStump(ctx, t);
    if (t.type === T.BERRY) drawBerryBush(ctx, g, t);
    if (t.type === T.ROCK) drawRock(ctx, t);
    if (t.marked) {
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x + TILE / 2, y + TILE / 2, 15 + Math.sin(g.time * 4) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94a';
      ctx.font = 'bold 12px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText('⚑', x + TILE / 2, y + 12);
    }
  }
  // hover tile
  if (g.hover && !g.buildMode) {
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(g.hover.x * TILE + 1, g.hover.y * TILE + 1, TILE - 2, TILE - 2);
  }
  if (g.selectedTile) {
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(g.selectedTile.x * TILE + 1, g.selectedTile.y * TILE + 1, TILE - 2, TILE - 2);
  }
}

function drawTree(ctx, g, t) {
  const { px, py } = tileCenter(t.x, t.y);
  const winter = seasonIndex(g) === 3;
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(px + 3, py + 12, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(px - 3, py + 4, 6, 11);
  const sway = Math.sin(g.time * 1.1 + t.x * 1.7 + t.y) * 1.2;
  const layers = [[0, -8, 15], [-8, -2, 11], [8, -2, 11], [0, 3, 12]];
  for (const [ox, oy, r] of layers) {
    ctx.fillStyle = winter ? '#5c7a5e' : '#3e6b2e';
    ctx.beginPath(); ctx.arc(px + ox + sway, py + oy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = winter ? '#75906f' : '#4e7f3a';
    ctx.beginPath(); ctx.arc(px + ox - 3 + sway, py + oy - 3, r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  if (winter) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(px + sway, py - 13, 7, 0, Math.PI * 2); ctx.fill(); }
}

function drawStump(ctx, t) {
  const { px, py } = tileCenter(t.x, t.y);
  ctx.fillStyle = '#7a5230';
  ctx.beginPath(); ctx.ellipse(px, py + 4, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath(); ctx.ellipse(px, py + 2, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  if (t.growth > 0.4) { ctx.fillStyle = '#4e7f3a'; ctx.beginPath(); ctx.arc(px, py - 2, 4, 0, Math.PI * 2); ctx.fill(); }
}

function drawBerryBush(ctx, g, t) {
  const { px, py } = tileCenter(t.x, t.y);
  ctx.fillStyle = 'rgba(0,0,0,.15)';
  ctx.beginPath(); ctx.ellipse(px + 2, py + 10, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f7031';
  ctx.beginPath(); ctx.arc(px, py + 2, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4e853d';
  ctx.beginPath(); ctx.arc(px - 5, py - 3, 8, 0, Math.PI * 2); ctx.arc(px + 6, py - 2, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c23a63';
  const n = t.amount * 3;
  for (let i = 0; i < n; i++) {
    const a = (i / 9) * Math.PI * 2 + t.shade * 5;
    ctx.beginPath(); ctx.arc(px + Math.cos(a) * 8, py + 1 + Math.sin(a) * 6, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  if (t.amount === 0) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.font = '9px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('regrowing…', px, py + 20);
  }
}

function drawRock(ctx, t) {
  const { px, py } = tileCenter(t.x, t.y);
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath(); ctx.ellipse(px + 3, py + 11, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7e7e88';
  ctx.beginPath();
  ctx.moveTo(px - 13, py + 10); ctx.lineTo(px - 8, py - 6); ctx.lineTo(px + 2, py - 12);
  ctx.lineTo(px + 12, py - 4); ctx.lineTo(px + 13, py + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a9aa4';
  ctx.beginPath();
  ctx.moveTo(px - 8, py - 6); ctx.lineTo(px + 2, py - 12); ctx.lineTo(px + 6, py - 1); ctx.lineTo(px - 3, py + 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5e7f8c';
  ctx.fillRect(px + 4, py + 2, 3, 3); ctx.fillRect(px - 7, py + 4, 2.5, 2.5);
}

function drawBuildingGhosts(ctx, g) {
  if (!g.buildMode || !g.hover) return;
  const def = BUILDING_BY_ID[g.buildMode];
  const ok = g.hoverValid;
  ctx.fillStyle = ok ? 'rgba(120,220,90,.45)' : 'rgba(230,80,60,.5)';
  ctx.strokeStyle = ok ? '#7ed957' : '#e6503c';
  ctx.lineWidth = 2.5;
  ctx.fillRect(g.hover.x * TILE, g.hover.y * TILE, def.w * TILE, def.h * TILE);
  ctx.strokeRect(g.hover.x * TILE, g.hover.y * TILE, def.w * TILE, def.h * TILE);
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(def.name, (g.hover.x + def.w / 2) * TILE, g.hover.y * TILE - 6);
}

function drawBuildings(ctx, g) {
  const sorted = [...g.buildings].sort((a, b) => a.y - b.y);
  for (const b of sorted) drawBuilding(ctx, g, b);
}

function drawBuilding(ctx, g, b) {
  const def = BUILDING_BY_ID[b.type];
  const x = b.x * TILE;
  const y = b.y * TILE;
  const w = def.w * TILE;
  const h = def.h * TILE;
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.fillRect(x + 4, y + h - 6, w - 4, 8);
  if (!b.built) {
    ctx.fillStyle = 'rgba(180,140,90,.5)';
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]); ctx.strokeRect(x + 3, y + 3, w - 6, h - 6); ctx.setLineDash([]);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x + 8, y + h - 14, w - 16, 6);
    drawProgressBar(ctx, x + w / 2, y - 8, 44, b.progress, '#ffd94a');
    ctx.fillStyle = '#fff8e8'; ctx.font = 'bold 10.5px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(`building ${def.name}`, x + w / 2, y + h + 14);
    return;
  }
  if (b.type === 'farm') return drawFarm(ctx, g, b, x, y, w, h);
  if (b.type === 'well') return drawWell(ctx, g, x, y);
  // walls + roof (top-down with a front face)
  ctx.fillStyle = def.color;
  ctx.fillRect(x + 3, y + 10, w - 6, h - 13);
  ctx.fillStyle = def.roof;
  ctx.beginPath();
  ctx.moveTo(x, y + 14); ctx.lineTo(x + w / 2, y - 2); ctx.lineTo(x + w, y + 14);
  ctx.lineTo(x + w - 6, y + 22); ctx.lineTo(x + 6, y + 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - 2); ctx.lineTo(x + w, y + 14); ctx.lineTo(x + w - 6, y + 22); ctx.lineTo(x + w / 2, y + 8); ctx.closePath(); ctx.fill();
  // door + warm windows
  ctx.fillStyle = '#4c2c16';
  ctx.fillRect(x + w / 2 - 6, y + h - 20, 12, 17);
  ctx.fillStyle = g.dayT > 0.8 || g.dayT < 0.12 ? '#ffd97a' : '#bfe3ff';
  ctx.fillRect(x + 9, y + h - 26, 9, 9);
  if (w > 60) ctx.fillRect(x + w - 18, y + h - 26, 9, 9);
  if (b.type === 'hearth') {
    ctx.fillStyle = '#6e6e76';
    ctx.fillRect(x + w - 22, y - 8, 11, 16);
    drawSmoke(ctx, g, x + w - 16, y - 10);
    ctx.fillStyle = '#f59b4a';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h - 11, 4 + Math.sin(g.time * 6) * 0.8, 0, Math.PI * 2); ctx.fill();
  }
  if (b.type === 'cabin') {
    ctx.fillStyle = '#6e6e76';
    ctx.fillRect(x + 8, y - 5, 8, 12);
    drawSmoke(ctx, g, x + 12, y - 7);
  }
  if (b.type === 'sawbench') {
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(x + 8, y + 22, w - 16, 10);
    ctx.fillStyle = '#d9d9de';
    ctx.beginPath(); ctx.arc(x + w / 2, y + 27, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8d8d94'; ctx.stroke();
    ctx.fillStyle = '#c9a06a';
    ctx.fillRect(x + 12, y + 34, 22, 5);
  }
  if (b.type === 'storage') {
    ctx.fillStyle = '#a87c48';
    ctx.fillRect(x + 8, y + h - 30, 16, 14); ctx.fillRect(x + 28, y + h - 26, 13, 11);
    ctx.fillStyle = '#7a5230';
    ctx.beginPath(); ctx.ellipse(x + w - 16, y + h - 16, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (b.type === 'workshop') {
    ctx.fillStyle = '#3d4a52';
    ctx.fillRect(x + w / 2 - 11, y + h - 24, 22, 7);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('⚒', x + w / 2, y + 17);
  }
  if (g.selectedBuilding === b) {
    ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 2.5;
    ctx.strokeRect(x - 2, y - 4, w + 4, h + 6);
  }
  ctx.fillStyle = 'rgba(43,33,24,.85)';
  ctx.font = 'bold 10px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(def.name, x + w / 2, y + h + 13);
}

function drawFarm(ctx, g, b, x, y, w, h) {
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = '#7d5833';
  for (let r = 0; r < 4; r++) ctx.fillRect(x + 6, y + 8 + r * 17, w - 12, 9);
  const stage = b.crop >= 1 ? 3 : b.crop > 0.6 ? 2 : b.crop > 0.25 ? 1 : 0;
  for (let r = 0; r < 4; r++) {
    for (let cxi = 0; cxi < 5; cxi++) {
      const px = x + 13 + cxi * 14;
      const py = y + 12 + r * 17;
      ctx.fillStyle = '#4e853d';
      ctx.beginPath(); ctx.arc(px, py, 2.5 + stage * 1.6, 0, Math.PI * 2); ctx.fill();
      if (stage >= 2) { ctx.fillStyle = '#c23a63'; ctx.beginPath(); ctx.arc(px + 2, py - 2, 1.9, 0, Math.PI * 2); ctx.fill(); }
      if (stage === 3) { ctx.fillStyle = '#e0527a'; ctx.beginPath(); ctx.arc(px - 2, py + 1, 2.1, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (b.crop >= 1) drawProgressBar(ctx, x + w / 2, y - 8, 40, 1, '#7ed957');
  else drawProgressBar(ctx, x + w / 2, y - 8, 40, b.crop, '#a8d97a');
  ctx.fillStyle = 'rgba(43,33,24,.85)';
  ctx.font = 'bold 10px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('Farm Plot', x + w / 2, y + h + 13);
  if (g.selectedBuilding === b) { ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 2.5; ctx.strokeRect(x - 2, y - 2, w + 4, h + 4); }
}

function drawWell(ctx, g, x, y) {
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath(); ctx.arc(x + 20, y + 22, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a8db5';
  ctx.beginPath(); ctx.arc(x + 20, y + 22, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x + 6, y + 4, 4, 14); ctx.fillRect(x + 30, y + 4, 4, 14);
  ctx.fillStyle = '#7c3a22';
  ctx.beginPath(); ctx.moveTo(x + 3, y + 6); ctx.lineTo(x + 20, y - 3); ctx.lineTo(x + 37, y + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(43,33,24,.85)';
  ctx.font = 'bold 10px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('Well', x + 20, y + 48);
}

function drawSmoke(ctx, g, x, y) {
  for (let i = 0; i < 3; i++) {
    const t = (g.time * 0.5 + i * 0.33) % 1;
    ctx.fillStyle = `rgba(240,240,240,${0.5 * (1 - t)})`;
    ctx.beginPath(); ctx.arc(x + Math.sin(g.time + i) * 2 + t * 6, y - t * 22, 3 + t * 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawProgressBar(ctx, cx, y, w, frac, color) {
  ctx.fillStyle = 'rgba(30,22,14,.75)';
  ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, 7);
  ctx.fillStyle = color;
  ctx.fillRect(cx - w / 2, y, w * Math.max(0, Math.min(1, frac)), 5);
}

function drawColonists(ctx, g) {
  const sorted = [...g.colonists].sort((a, b) => a.py - b.py);
  for (const c of sorted) drawColonist(ctx, g, c);
}

function drawColonist(ctx, g, c) {
  const bob = c.state === 'walk' ? Math.abs(Math.sin(c.walkPhase)) * 2.2 : Math.sin(g.time * 2 + c.id) * 0.6;
  const x = c.px;
  const y = c.py - bob;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(x, c.py + 10, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  if (g.selectedColonist === c) {
    ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, c.py + 9, 13 + Math.sin(g.time * 5) * 1.5, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // body (coat), head, hat
  ctx.fillStyle = c.coat;
  ctx.beginPath(); ctx.arc(x, y + 2, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.beginPath(); ctx.arc(x - 3, y - 1, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(x, y - 8, 6.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3d1e';
  ctx.beginPath(); ctx.arc(x, y - 10.5, 6.4, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 7.5, y - 11, 15, 2.4);
  // working tool swing
  if (c.state === 'work' && ['chop', 'mine', 'build', 'craft', 'farm'].includes(c.job)) {
    const swing = Math.sin(g.time * 7 + c.id * 2) * 0.7;
    ctx.save();
    ctx.translate(x + c.face * 8, y);
    ctx.rotate(c.face * (0.5 + swing));
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9, -7); ctx.stroke();
    ctx.fillStyle = c.job === 'chop' ? '#9a9aa4' : '#c9a06a';
    ctx.fillRect(7, -11, 6, 5);
    ctx.restore();
    drawProgressBar(ctx, x, y - 30, 30, c.workT / c.workNeed, '#ffd94a');
  }
  if (c.carry) {
    ctx.fillStyle = '#a87c48';
    ctx.beginPath(); ctx.arc(x - c.face * 8, y + 3, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 8px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(String(c.carryN), x - c.face * 8, y + 6);
  }
  if (c.job === 'sleep') {
    ctx.fillStyle = '#bfe3ff'; ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('Z', x + 10, y - 14 + Math.sin(g.time * 2) * 2);
  }
  const warn = c.hunger < 25 ? '🍞' : c.warmth < 25 ? '❄' : c.energy < 20 ? '💤' : c.morale < 25 ? '☹' : null;
  if (warn) { ctx.font = '11px Georgia'; ctx.textAlign = 'center'; ctx.fillText(warn, x, y - 20); }
  // name label
  ctx.font = 'bold 11.5px Georgia';
  const label = c.name;
  const wpx = ctx.measureText(label).width + 11;
  ctx.fillStyle = 'rgba(43,33,24,.85)';
  ctx.beginPath(); ctx.roundRect(x - wpx / 2, y - 30, wpx, 15, 4); ctx.fill();
  ctx.fillStyle = '#ffe9bb'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y - 19);
}

function drawParticles(ctx, g) {
  for (const p of g.particles) {
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.px, p.py, p.size, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFloats(ctx, g) {
  ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
  for (const f of g.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.6);
    ctx.fillStyle = 'rgba(43,33,24,.8)';
    ctx.fillText(f.text, f.px + 1, f.py - f.t * 22 + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.px, f.py - f.t * 22);
  }
  ctx.globalAlpha = 1;
}

function drawDayNightTint(ctx, g, view) {
  const t = g.dayT;
  let alpha = 0;
  let color = '20,26,64';
  if (t >= 0.86) alpha = Math.min(0.32, (t - 0.86) * 2.4);
  else if (t < 0.10) alpha = 0.32 - t * 1.8;
  else if (t > 0.72) { alpha = (t - 0.72) * 0.9; color = '120,52,20'; }
  else if (t < 0.16) { alpha = (0.16 - t) * 0.8; color = '120,52,20'; }
  if (alpha <= 0.01) return;
  ctx.fillStyle = `rgba(${color},${Math.max(0, alpha)})`;
  ctx.fillRect(0, 0, view.w, view.h);
  if (alpha > 0.15) {
    ctx.save();
    ctx.translate(view.ox, view.oy); ctx.scale(view.zoom, view.zoom);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of g.buildings) {
      if (!b.built || (b.type !== 'hearth' && b.type !== 'cabin')) continue;
      const def = BUILDING_BY_ID[b.type];
      const cx = (b.x + def.w / 2) * TILE;
      const cy = (b.y + def.h / 2) * TILE;
      const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 115);
      grad.addColorStop(0, 'rgba(255,180,80,.42)');
      grad.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, 115, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawWeather(ctx, g, view) {
  if (g.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,210,240,.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (i * 137 + g.time * 320) % (view.w + 40) - 20;
      const y = (i * 89 + g.time * 620) % (view.h + 30) - 15;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
  }
  if (seasonIndex(g) === 3 || g.weather === 'cold') {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 149 + Math.sin(g.time + i) * 18 + g.time * 24) % (view.w + 20) - 10;
      const y = (i * 97 + g.time * 55) % (view.h + 20) - 10;
      ctx.beginPath(); ctx.arc(x, y, 1.8 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function mapPixelSize() { return { w: MAP_W * TILE, h: MAP_H * TILE }; }
