// Hearthlight Hollow — HUD, panels, build menu and event cards (DOM side).

import { RESOURCES, BUILDINGS, JOBS, GOALS, costText, canAfford, seasonName, phaseName, storageCap, housingCap, countBuilt } from './config.js';
import { colonistMood } from './colonists.js';
import { playSfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);

export function buildStaticUi(g, handlers) {
  const resBox = $('resources');
  resBox.innerHTML = RESOURCES.map((r) => `
    <div class="res-chip" id="res-${r.id}" title="${r.name}">
      <span class="res-ico" style="background:${r.color}"></span>
      <span><span class="res-name">${r.name}</span><span id="resn-${r.id}">0</span> <span class="res-delta" id="resd-${r.id}"></span></span>
    </div>`).join('');

  const cards = $('build-cards');
  cards.innerHTML = BUILDINGS.map((b) => `
    <button class="build-card" data-build="${b.id}" id="card-${b.id}">
      <div class="b-swatch" style="background:linear-gradient(135deg, ${b.roof}, ${b.color})"></div>
      <div class="b-name">${b.name}</div>
      <div class="b-cost">${costText(b.cost)}</div>
      <div class="b-desc">${b.desc}</div>
    </button>`).join('');
  cards.querySelectorAll('.build-card').forEach((el) => {
    el.addEventListener('click', () => handlers.onBuildPick(el.dataset.build));
  });

  const jobs = $('job-priorities');
  jobs.innerHTML = JOBS.map((j) => `
    <div class="job-row">
      <span class="job-name">${j.name}</span>
      <span class="job-pips" id="pips-${j.id}"></span>
      <button data-job="${j.id}" data-d="-1" title="Lower priority">−</button>
      <button data-job="${j.id}" data-d="1" title="Raise priority">+</button>
    </div>`).join('');
  jobs.querySelectorAll('button').forEach((el) => {
    el.addEventListener('click', () => handlers.onPriority(el.dataset.job, Number(el.dataset.d)));
  });

  document.querySelectorAll('.speed-btn[data-speed]').forEach((el) => {
    el.addEventListener('click', () => handlers.onSpeed(Number(el.dataset.speed)));
  });
  $('btn-pause').addEventListener('click', () => handlers.onPause());
  $('btn-restart').addEventListener('click', () => handlers.onRestart());
  $('btn-sound').addEventListener('click', () => {
    setMuted(!isMuted());
    $('btn-sound').textContent = isMuted() ? '✕' : '♪';
    if (!isMuted()) playSfx('click');
  });
  $('build-toggle').addEventListener('click', () => {
    $('build-menu').classList.toggle('collapsed');
    $('build-toggle').textContent = $('build-menu').classList.contains('collapsed') ? '▸' : '▾';
  });
  $('overlay-btn').addEventListener('click', () => handlers.onRestart());
}

function needBar(label, value) {
  const cls = value < 25 ? 'low' : value < 50 ? 'mid' : 'ok';
  return `<div class="need-row"><span class="need-label">${label}</span><div class="need-bar"><div class="need-fill ${cls}" style="width:${Math.round(value)}%"></div></div></div>`;
}

export function refreshUi(g, handlers) {
  for (const r of RESOURCES) {
    const n = g.res[r.id];
    $(`resn-${r.id}`).textContent = String(n);
    const chip = $(`res-${r.id}`);
    const cap = storageCap(g);
    chip.classList.toggle('low', (r.id === 'meals' && n === 0 && g.res.berries < 6) || (r.id === 'berries' && n < 4 && g.res.meals < 3));
    chip.classList.toggle('full', ['wood', 'stone', 'berries', 'planks'].includes(r.id) && g.res.wood + g.res.stone + g.res.berries + g.res.planks >= cap - 4);
    const gain = g.recentGain[r.id] || 0;
    $(`resd-${r.id}`).textContent = gain > 0 ? `▲${gain}` : '';
    $(`resd-${r.id}`).style.color = '#4e7a3a';
  }
  $('clock-day').textContent = `Day ${g.day} · ${seasonName(g)}`;
  $('clock-phase').textContent = `${phaseName(g.dayT)}${g.weather !== 'clear' ? ` · ${g.weather === 'rain' ? 'rain' : 'cold snap'}` : ''} · ${g.colonists.length}/${housingCap(g)} beds`;
  $('clock-fill').style.width = `${Math.round(g.dayT * 100)}%`;
  document.querySelectorAll('.speed-btn[data-speed]').forEach((el) => {
    el.classList.toggle('active', !g.paused && Number(el.dataset.speed) === g.speed);
  });
  $('btn-pause').classList.toggle('active', g.paused);
  $('btn-pause').textContent = g.paused ? '▶' : '❚❚';
  $('pop-count').textContent = `(${g.colonists.length})`;

  $('colonist-list').innerHTML = g.colonists.map((c) => `
    <div class="colonist-card ${g.selectedColonist === c ? 'selected' : ''}" data-colonist="${c.id}">
      <div class="c-avatar" style="background:${c.coat}"></div>
      <div class="c-main">
        <div class="c-name">${c.name} <span class="dim">· ${c.trait} · ${colonistMood(c)}</span></div>
        <div class="c-job">${c.status}${c.carry ? ` · carrying ${c.carryN} ${c.carry}` : ''}</div>
        <div class="need-grid">${needBar('Food', c.hunger)}${needBar('Energy', c.energy)}${needBar('Warmth', c.warmth)}${needBar('Morale', c.morale)}</div>
      </div>
    </div>`).join('');
  $('colonist-list').querySelectorAll('.colonist-card').forEach((el) => {
    el.addEventListener('click', () => handlers.onSelectColonist(Number(el.dataset.colonist)));
  });

  for (const j of JOBS) {
    const p = g.priorities[j.id];
    $(`pips-${j.id}`).textContent = p === 0 ? 'off' : '●'.repeat(p);
  }

  let nextMarked = false;
  $('goal-list').innerHTML = GOALS.map((goal) => {
    const done = g.goalsDone.has(goal.id);
    const cls = done ? 'done' : (!nextMarked ? (nextMarked = true, 'next') : '');
    return `<li class="${cls}">${done ? '☑' : '☐'} ${goal.text}</li>`;
  }).join('');

  $('log-list').innerHTML = g.log.slice(0, 9).map((e) => `<div><span class="log-day">Day ${e.day}</span> ${e.text}</div>`).join('');

  for (const b of BUILDINGS) {
    const card = $(`card-${b.id}`);
    const locked = b.unlock && countBuilt(g, b.unlock) === 0;
    card.classList.toggle('locked', !!locked);
    card.classList.toggle('cant-afford', !locked && !canAfford(g, b.cost));
    card.classList.toggle('selected', g.buildMode === b.id);
    card.querySelector('.b-desc').textContent = locked ? `Needs a ${b.unlock === 'sawbench' ? 'Sawbench' : b.unlock} first.` : b.desc;
  }

  const banner = $('banner');
  if (g.banner && g.banner.t > 0) {
    banner.textContent = g.banner.text;
    banner.classList.remove('hidden');
  } else banner.classList.add('hidden');

  refreshSelected(g, handlers);
  refreshEvent(g, handlers);
}

function refreshSelected(g, handlers) {
  const box = $('selected-body');
  const c = g.selectedColonist;
  if (c) {
    box.innerHTML = `
      <div class="sel-title">${c.name}</div>
      <div>${c.trait} · ${colonistMood(c)} · now: <i>${c.status}</i></div>
      ${needBar('Food', c.hunger)}${needBar('Energy', c.energy)}${needBar('Warmth', c.warmth)}${needBar('Morale', c.morale)}
      <div class="dim" style="margin-top:6px">Right-click the map to send ${c.name} there. Click a tree, bush or rock to order work on it.</div>
      <div class="sel-actions">
        <button data-act="eat">Eat now</button>
        <button data-act="sleep">Sleep now</button>
        <button data-act="warm">Warm up</button>
      </div>`;
    box.querySelectorAll('button').forEach((el) => el.addEventListener('click', () => handlers.onColonistOrder(el.dataset.act)));
    return;
  }
  const b = g.selectedBuilding;
  if (b) {
    const def = BUILDINGS.find((x) => x.id === b.type);
    box.innerHTML = `
      <div class="sel-title">${def.name}</div>
      <div>${b.built ? def.desc : `Under construction — ${Math.round(b.progress * 100)}% done. A builder will finish it.`}</div>
      ${b.type === 'farm' && b.built ? `<div>Crop growth: ${Math.round(b.crop * 100)}%${b.crop >= 1 ? ' — ready to harvest!' : ''}</div>` : ''}
      <div class="sel-actions"><button data-act="demolish">Demolish</button></div>`;
    box.querySelector('button').addEventListener('click', () => handlers.onDemolish());
    return;
  }
  if (g.selectedTile) {
    const t = g.selectedTile;
    const names = { 2: 'Pine tree', 3: 'Berry bush', 4: 'Stone outcrop', 5: 'Pond', 7: 'Stump' };
    const name = names[t.type] || 'Ground';
    const harvestable = [2, 3, 4].includes(t.type) && t.amount > 0;
    box.innerHTML = `
      <div class="sel-title">${name}</div>
      <div>${harvestable ? `${t.amount} harvests left. ${t.marked ? 'Marked for harvest — colonists will come.' : 'Mark it and colonists will work it first.'}` : t.type === 3 ? 'Berries are regrowing.' : 'A quiet patch of the hollow.'}</div>
      ${harvestable ? `<div class="sel-actions"><button data-act="mark">${t.marked ? 'Unmark' : 'Mark for harvest'}</button></div>` : ''}`;
    const btn = box.querySelector('button');
    if (btn) btn.addEventListener('click', () => handlers.onToggleMark());
    return;
  }
  box.innerHTML = 'Click a colonist, tree, rock or building.<br><span class="dim">Right-click the ground to send the selected colonist there.</span>';
}

function refreshEvent(g, handlers) {
  const card = $('event-card');
  if (!g.event) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  $('event-title').textContent = g.event.title;
  $('event-text').textContent = g.event.text;
  const actions = $('event-actions');
  if (actions.dataset.for !== g.event.id) {
    actions.dataset.for = g.event.id;
    actions.innerHTML = g.event.choices.map((ch, i) => `<button data-choice="${i}" class="${i > 0 ? 'alt' : ''}">${ch.label}</button>`).join('');
    actions.querySelectorAll('button').forEach((el) => {
      el.addEventListener('click', () => handlers.onEventChoice(Number(el.dataset.choice)));
    });
  }
}

export function showOverlay(title, text) {
  $('overlay-title').textContent = title;
  $('overlay-text').innerHTML = text;
  $('overlay').classList.remove('hidden');
}
export function hideOverlay() { $('overlay').classList.add('hidden'); }

export function showTooltip(html, x, y) {
  const tip = $('tooltip');
  tip.innerHTML = html;
  tip.style.left = `${x + 14}px`;
  tip.style.top = `${y + 10}px`;
  tip.classList.remove('hidden');
}
export function hideTooltip() { $('tooltip').classList.add('hidden'); }
