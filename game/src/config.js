// Hearthlight Hollow — tuning tables: resources, buildings, colonists, seasons.

export const TILE = 40;
export const MAP_W = 28;
export const MAP_H = 19;
export const DAY_SECONDS = 210;
export const SEASON_DAYS = 5;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const RESOURCES = [
  { id: 'wood', name: 'Wood', color: '#8a5a2e', start: 34 },
  { id: 'stone', name: 'Stone', color: '#8d8d94', start: 12 },
  { id: 'berries', name: 'Berries', color: '#b23b5e', start: 14 },
  { id: 'meals', name: 'Meals', color: '#e0a039', start: 5 },
  { id: 'planks', name: 'Planks', color: '#c98d4e', start: 0 },
  { id: 'tools', name: 'Tools', color: '#5e7f8c', start: 0 },
];
export const BASE_STORAGE = 120;
export const STORAGE_PER_SHED = 90;

export const BUILDINGS = [
  {
    id: 'cabin', name: 'Cabin', w: 2, h: 2, color: '#a5502f', roof: '#7c3a22',
    cost: { wood: 18 }, buildTime: 14, beds: 2,
    desc: 'Sleeps 2. Warm beds keep colonists rested and loyal.',
    unlock: null,
  },
  {
    id: 'hearth', name: 'Hearth Hall', w: 3, h: 2, color: '#c96f35', roof: '#8c4a24',
    cost: { wood: 24, stone: 10 }, buildTime: 20, beds: 3, warmthRadius: 5,
    desc: 'Cook berries into meals, bunks for 3. Its glow warms everyone nearby.',
    unlock: null,
  },
  {
    id: 'sawbench', name: 'Sawbench', w: 2, h: 1, color: '#c98d4e', roof: '#9a6a35',
    cost: { wood: 12 }, buildTime: 10,
    desc: 'Saws wood into planks — the key to sturdy building.',
    unlock: null,
  },
  {
    id: 'farm', name: 'Farm Plot', w: 2, h: 2, color: '#6d9c46', roof: '#517a33',
    cost: { wood: 8 }, buildTime: 8,
    desc: 'Grows berries in rows. Tend and harvest for steady food.',
    unlock: null,
  },
  {
    id: 'storage', name: 'Storage Shed', w: 2, h: 2, color: '#8a6a3d', roof: '#664d2a',
    cost: { wood: 14, planks: 4 }, buildTime: 12,
    desc: 'Raises the stockpile cap by 90. Hoard before winter.',
    unlock: 'sawbench',
  },
  {
    id: 'workshop', name: 'Workshop', w: 2, h: 2, color: '#5e7f8c', roof: '#42606d',
    cost: { planks: 10, stone: 8 }, buildTime: 18,
    desc: 'Forges tools from planks + stone. Tools speed every job.',
    unlock: 'sawbench',
  },
  {
    id: 'well', name: 'Village Well', w: 1, h: 1, color: '#7fb2c9', roof: '#5b8aa3',
    cost: { stone: 8, wood: 4 }, buildTime: 8,
    desc: 'Fresh water and gossip: restores morale for visitors.',
    unlock: null,
  },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

export const JOBS = [
  { id: 'build', name: 'Build', verb: 'building' },
  { id: 'chop', name: 'Chop wood', verb: 'chopping' },
  { id: 'gather', name: 'Gather berries', verb: 'gathering' },
  { id: 'mine', name: 'Mine stone', verb: 'mining' },
  { id: 'farm', name: 'Farm', verb: 'farming' },
  { id: 'craft', name: 'Craft & cook', verb: 'crafting' },
  { id: 'haul', name: 'Haul', verb: 'hauling' },
];

export const COLONIST_NAMES = [
  { name: 'Mira', coat: '#b23b5e', trait: 'Quick hands' },
  { name: 'Tomas', coat: '#3e6b8c', trait: 'Sturdy' },
  { name: 'June', coat: '#4e7a3a', trait: 'Green thumb' },
  { name: 'Bram', coat: '#8a5a2e', trait: 'Night owl' },
  { name: 'Sella', coat: '#7a4a8c', trait: 'Warm heart' },
  { name: 'Orin', coat: '#c98a1b', trait: 'Keen eye' },
  { name: 'Petra', coat: '#2e7f74', trait: 'Tireless' },
  { name: 'Hollis', coat: '#94503a', trait: 'Storyteller' },
];

export const GOALS = [
  { id: 'g-cabin', text: 'Build a third Cabin', check: (g) => countBuilt(g, 'cabin') >= 3 },
  { id: 'g-saw', text: 'Build a Sawbench', check: (g) => countBuilt(g, 'sawbench') >= 1 },
  { id: 'g-planks', text: 'Saw 8 planks', check: (g) => g.stats.planksMade >= 8 },
  { id: 'g-meals', text: 'Cook 6 meals at the hearth', check: (g) => g.stats.mealsCooked >= 6 },
  { id: 'g-workshop', text: 'Build a Workshop', check: (g) => countBuilt(g, 'workshop') >= 1 },
  { id: 'g-tools', text: 'Forge 3 tools', check: (g) => g.stats.toolsMade >= 3 },
  { id: 'g-stock', text: 'Stockpile 40 food (berries + meals)', check: (g) => g.res.berries + g.res.meals >= 40 },
  { id: 'g-pop', text: 'Grow to 7 colonists', check: (g) => g.colonists.length >= 7 },
  { id: 'g-winter', text: 'Reach Winter with everyone fed', check: (g) => seasonIndex(g) >= 3 && g.colonists.every((c) => c.hunger > 25) },
  { id: 'g-thrive', text: 'Day 16: a thriving hollow', check: (g) => g.day >= 16 && g.colonists.length >= 6 },
];

export function countBuilt(g, id) {
  return g.buildings.filter((b) => b.type === id && b.built).length;
}
export function seasonIndex(g) {
  return Math.floor((g.day - 1) / SEASON_DAYS) % 4;
}
export function seasonName(g) {
  return SEASONS[seasonIndex(g)];
}
export function phaseName(t) {
  if (t < 0.16) return 'Dawn';
  if (t < 0.38) return 'Morning';
  if (t < 0.55) return 'Midday';
  if (t < 0.72) return 'Afternoon';
  if (t < 0.86) return 'Dusk';
  return 'Night';
}
export function isNight(t) {
  return t >= 0.86 || t < 0.10;
}
export function costText(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' · ');
}
export function canAfford(g, cost) {
  return Object.entries(cost).every(([k, v]) => (g.res[k] || 0) >= v);
}
export function payCost(g, cost) {
  for (const [k, v] of Object.entries(cost)) g.res[k] -= v;
}
export function storageCap(g) {
  return BASE_STORAGE + countBuilt(g, 'storage') * STORAGE_PER_SHED;
}
export function housingCap(g) {
  return g.buildings.filter((b) => b.built).reduce((s, b) => s + (BUILDING_BY_ID[b.type].beds || 0), 0);
}
