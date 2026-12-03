// Hearthlight Hollow — daily events, arrivals, goals, win and lose checks.

import { GOALS, seasonIndex, housingCap, COLONIST_NAMES } from './config.js';
import { makeColonist } from './colonists.js';
import { playSfx } from './audio.js';

export function logEvent(g, text) {
  g.log.unshift({ day: g.day, text });
  if (g.log.length > 40) g.log.pop();
}

export function checkGoals(g) {
  for (const goal of GOALS) {
    if (!g.goalsDone.has(goal.id) && goal.check(g)) {
      g.goalsDone.add(goal.id);
      g.banner = { text: `Goal complete: ${goal.text}`, t: 3.5 };
      logEvent(g, `Goal complete — ${goal.text}. Morale rises around the hearth.`);
      for (const c of g.colonists) c.morale = Math.min(100, c.morale + 8);
      playSfx('built');
      if (goal.id === 'g-thrive' && !g.won) {
        g.won = true;
        g.showWin = true;
        playSfx('win');
      }
    }
  }
}

export function dailyTick(g) {
  // Weather for the new day
  const season = seasonIndex(g);
  const roll = Math.random();
  if (season === 3 && roll < 0.35) g.weather = 'cold';
  else if (roll < 0.22) g.weather = 'rain';
  else if (season === 2 && roll > 0.9) g.weather = 'cold';
  else g.weather = 'clear';
  if (g.weather === 'cold') {
    logEvent(g, 'A cold snap settles over the hollow. Warmth drains fast — keep the hearth fed with visitors.');
    g.banner = { text: '❄ Cold snap today — watch warmth!', t: 4 };
    playSfx('warn');
  } else if (g.weather === 'rain') {
    logEvent(g, 'Rain today: crops drink deep, feet move slower.');
  }

  // Arrivals when there is housing and the hollow feels hopeful
  const avgMorale = g.colonists.reduce((s, c) => s + c.morale, 0) / Math.max(1, g.colonists.length);
  if (housingCap(g) > g.colonists.length && avgMorale > 45 && g.colonists.length < COLONIST_NAMES.length && g.day % 2 === 0) {
    const spec = COLONIST_NAMES[g.colonists.length];
    const newcomer = makeColonist(spec, { x: g.cx - 6, y: g.cy + 3 });
    g.colonists.push(newcomer);
    logEvent(g, `${spec.name} (${spec.trait}) arrived and joined the hollow!`);
    g.banner = { text: `${spec.name} joined the colony!`, t: 3.5 };
    playSfx('event');
  }

  // Departures: a colonist at rock bottom for too long gives up
  for (const c of [...g.colonists]) {
    if (c.sick > 26) {
      g.colonists = g.colonists.filter((o) => o !== c);
      logEvent(g, `${c.name} left the hollow, cold and hungry. The others feel it.`);
      g.banner = { text: `${c.name} has left the colony…`, t: 4 };
      for (const o of g.colonists) o.morale = Math.max(0, o.morale - 12);
      playSfx('warn');
      if (g.selectedColonist === c) g.selectedColonist = null;
    }
  }

  // A daily event card, sometimes
  if (!g.event && Math.random() < 0.55) g.event = rollEvent(g);

  // Winter warning
  if (g.day === 13) {
    logEvent(g, 'The elders say winter comes on Day 16. Stockpile food and finish warm cabins.');
    g.banner = { text: 'Winter arrives Day 16 — stockpile now!', t: 4.5 };
  }
  if (season === 3 && g.day % 5 === 1) logEvent(g, 'Winter is here. Farms crawl, warmth is precious, the hearth is life.');

  checkEndings(g);
}

function rollEvent(g) {
  const pool = [
    {
      id: `trader-${g.day}`, title: 'A wandering trader',
      text: 'Old Fen the trader offers 6 meals for 14 wood. Your stores could use the food — or keep the timber for building.',
      choices: [
        { label: 'Trade 14 wood → 6 meals', apply: (s) => { if (s.res.wood >= 14) { s.res.wood -= 14; s.res.meals += 6; logEvent(s, 'Traded with Fen: +6 meals.'); } else logEvent(s, 'Not enough wood — Fen shrugs and moves on.'); } },
        { label: 'Wave him on', apply: (s) => logEvent(s, 'Fen tips his hat and wanders on.') },
      ],
    },
    {
      id: `bloom-${g.day}`, title: 'Berry bloom',
      text: 'Warm sun has coaxed every bush into fruit. Gatherers will find the thickets generous today.',
      choices: [
        { label: 'Send everyone gathering', apply: (s) => { for (const t of s.tiles) if (t.type === 3) t.amount = Math.min(3, t.amount + 1); logEvent(s, 'Berry bushes refilled by the bloom.'); } },
        { label: 'Let them ripen', apply: (s) => logEvent(s, 'The bloom ripens untouched.') },
      ],
    },
    {
      id: `feast-${g.day}`, title: 'Hearth feast?',
      text: 'Sella proposes a small feast tonight: spend 4 meals to lift everyone\'s spirits and warm the hollow\'s heart.',
      choices: [
        { label: 'Feast! (−4 meals, +morale)', apply: (s) => { if (s.res.meals >= 4) { s.res.meals -= 4; for (const c of s.colonists) { c.morale = Math.min(100, c.morale + 18); c.hunger = Math.min(100, c.hunger + 15); } logEvent(s, 'A merry feast by the hearth. Songs until dusk.'); } else logEvent(s, 'Too few meals for a feast. Sella saves the idea for richer days.'); } },
        { label: 'Not tonight', apply: (s) => logEvent(s, 'A quiet evening instead.') },
      ],
    },
    {
      id: `storm-${g.day}`, title: 'Storm on the ridge',
      text: 'Black clouds pile over the ridge. A storm would slow work but fill the pond and soak the farm rows.',
      choices: [
        { label: 'Brace for rain', apply: (s) => { s.weather = 'rain'; logEvent(s, 'Rain lashes the hollow; crops drink deep.'); } },
        { label: 'Work through it', apply: (s) => { for (const c of s.colonists) c.morale = Math.max(0, c.morale - 4); s.weather = 'rain'; logEvent(s, 'Work goes on in the rain. Spirits dip a little.'); } },
      ],
    },
    {
      id: `tools-${g.day}`, title: 'A gift of tools',
      text: 'A neighbouring hollow sends a crate: 2 tools, in exchange for 8 berries from your stores.',
      choices: [
        { label: 'Accept (−8 berries, +2 tools)', apply: (s) => { if (s.res.berries >= 8) { s.res.berries -= 8; s.res.tools += 2; logEvent(s, 'New tools in hand — every job goes faster.'); } else logEvent(s, 'Too few berries; the crate goes back.'); } },
        { label: 'Decline politely', apply: (s) => logEvent(s, 'You decline; the neighbours nod and go.') },
      ],
    },
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function resolveEventChoice(g, index) {
  if (!g.event) return;
  const choice = g.event.choices[index];
  if (choice) choice.apply(g);
  g.event = null;
  playSfx('click');
}

export function checkEndings(g) {
  if (g.colonists.length === 0 && !g.over) {
    g.over = true;
    g.showLose = true;
  }
  if (g.day >= 16 && g.colonists.length >= 6 && !g.won) {
    g.won = true;
    g.showWin = true;
    playSfx('win');
  }
}

export function growFarms(g, dt) {
  const season = seasonIndex(g);
  for (const b of g.buildings) {
    if (b.type !== 'farm' || !b.built || b.crop >= 1) continue;
    let rate = 0.011;
    if (season === 3) rate *= 0.3;
    if (season === 1) rate *= 1.35;
    if (g.weather === 'rain') rate *= 1.5;
    b.crop = Math.min(1, b.crop + dt * rate);
  }
}
