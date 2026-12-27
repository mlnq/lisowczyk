// Statystyki i koszty. Tu najłatwiej balansować grę.
export const RES = ['food', 'wood', 'stone', 'gold', 'iron'];
export const RES_NAME = { food: 'Żywność', wood: 'Drewno', stone: 'Kamień', gold: 'Złoto', iron: 'Żelazo' };
export const RES_GEN = { food: 'żywności', wood: 'drewna', stone: 'kamienia', gold: 'złota', iron: 'żelaza' };
// Nacje: data/factions/*.json, jednostki: data/units/*.json, zasady: data/rules.json. Nową nację dodasz, dopisując ją do LIST i kładąc oba pliki.
import bundle, { rules as rules0 } from '../data/bundle.js';
export const LIST = ['poland', 'sweden', 'turkey', 'moscow', 'empire', 'transylvania', 'crimean_khanate'];
const get = async (p, d) => { try { const r = await fetch(new URL('../data/' + p, import.meta.url)); if (!r.ok) throw 0; return await r.json(); } catch (e) { return d; } }, late = v => new Promise(r => setTimeout(() => r(v), 4000));
const RAW = await Promise.race([Promise.all(LIST.map(async k => [k, await get(`factions/${k}.json`, bundle[k].f), await get(`units/${k}.json`, bundle[k].u)])), late(LIST.map(k => [k, bundle[k].f, bundle[k].u]))]);
export const RULES = await Promise.race([get('rules.json', rules0), late(rules0)]);
const TEMPLE = { catholic: 'Kościół katolicki', orthodox: 'Cerkiew', mosque: 'Meczet', protestant: 'Zbór protestancki' };
export const NATIONS = {}; for (const [k, f] of RAW) if (f.available) NATIONS[k] = { id: f.id, name: f.short_name || f.name, full: f.name, gen: f.genitive, info: f.advantage || f.description, plus: f.strengths || [], minus: f.weaknesses || [], col: parseInt(f.color.slice(1), 16), lite: f.bright, a: f.flag.field, b: f.flag.charge, m: f.flag.path, temple: f.temple, arch: f.architecture, builds: { temple: { name: TEMPLE[f.temple] }, ...Object.fromEntries(Object.entries(f.buildings || {}).map(([k, name]) => [k, { name }])) } };
export const SIDE = ['poland', 'sweden']; // nacje kolejnych stron w tej grze, 0 to gracz
export const nat = t => NATIONS[SIDE[t]];
export const uDef = (t, k) => UNITS[k];
export const bDef = (t, k) => nat(t).builds[k] ? { ...BUILD[k], ...nat(t).builds[k] } : BUILD[k];
export const POP_MAX = 240;

export const UNITS = {
  peasant: { name: 'Chłop', base: 'peasant', arm: 'tool', look: 'peasant', hp: 45, speed: 4.6, dmg: 4, range: 1.7, cd: 1.2, cost: { food: 40 }, time: 4, order: 1, info: 'Zbiera surowce i stawia budynki' },
  cannon:  { name: 'Armata', base: 'cannon', arm: 'cannon', hp: 220, speed: 2.6, dmg: 95, range: 62, min: 9, cd: 8, cost: { wood: 90, gold: 70, iron: 100 }, time: 14, order: 3, mil: 1, info: 'Burzy mury i szeregi' }
};

// Przelicznik: statystyki 0-100 z plików JSON -> wartości używane w walce. Tu stroi się balans całej gry naraz.
const SHOOT = { gun: 'gun', bow: 'bow', hbow: 'bow', hgun: 'gun', jav: 'jav', gren: 'gren' }, RL = RULES.global_unit_rules.reload;
export const ROSTER = {};
function adapt(q, nation) {
  const s = q.stats, e = q.economy, g = q.game, can = g.arm === 'cannon', sh = SHOOT[g.arm], horse = !can && (!!g.hero || !!g.lead || /stajnia/.test(e.required_building)), from = g.hero ? null : g.arm === 'eng' ? 'hall' : can ? 'foundry' : horse ? 'stable' : 'barracks', cost = {}; for (const k of ['food', 'wood', 'stone', 'iron', 'gold']) if (e[k]) cost[k] = e[k];
  const slow = r => Math.max(.75, Math.min(1.35, 24 / r)), cd = can ? 96 / s.attack_rate : sh === 'gun' ? RL.musket_seconds * .72 * slow(s.attack_rate) * (horse ? .85 : 1) : sh === 'bow' ? RL.bow_seconds * Math.max(.85, Math.min(1.3, 32 / s.attack_rate)) : sh ? 4 * slow(s.attack_rate) : 60 / s.attack_rate;
  return { name: q.name, info: q.notes, nation, category: q.category, role: q.role, arm: g.arm, look: g.look, equipment: q.equipment, stats: s,
    hp: Math.round(s.health * (can ? 2.2 : horse ? .85 : .72)), armor: s.armor * .11, speed: can ? s.movement_speed * .13 : horse ? 5 + s.movement_speed * .07 : s.movement_speed * .093,
    dmg: can ? s.ranged_damage * 1.2 : sh ? s.ranged_damage * { gun: .72, bow: g.arm === 'hbow' ? .62 : .46, jav: .55, gren: .9 }[sh] : s.melee_damage * .36, mdmg: s.melee_damage * .36, cd, range: can ? s.range * .344 : sh === 'jav' ? 15 : sh === 'gren' ? 18 : sh ? s.range * .44 : g.arm === 'pike' ? 3 : g.arm === 'lance' ? 3.8 : horse ? 2.6 : 1.9, min: can ? 9 : 0,
    acc: s.accuracy / 72, mor: s.morale, disc: s.discipline / 100, vision: 18 + s.vision * .33, upkeep: e.upkeep_per_minute, pop: g.hero ? 1 : e.population, time: e.recruitment_seconds / 7, cost, from, shoot: sh, burn: q.abilities.includes('fire_arrows') ? 1 : 0, kite: q.abilities.includes('shoot_while_moving') ? 1 : 0,
    base: can ? 'cannon' : g.arm === 'eng' ? 'peasant' : g.hero ? 'hero' : horse ? 'cav' : g.arm === 'pike' ? 'pike' : sh ? 'musket' : 'sword', horse: horse ? 1 : 0, hero: g.hero ? 1 : 0, cmdr: g.hero || g.lead ? 1 : 0, mil: g.arm === 'eng' ? 0 : 1, order: can ? 3 : horse ? 2 : sh ? 1 : 0, aura: q.abilities.some(a => /_aura$/.test(a)) ? 1 : 0, build: g.arm === 'eng' ? 2 : 1 };
}
for (const [k, f, u] of RAW) { ROSTER[k] = []; if (f.available) for (const q of u.units) if (q.available !== false) { UNITS[q.id] = adapt(q, k); ROSTER[k].push(q.id); } }
export const heroOf = t => ROSTER[SIDE[t]].find(k => UNITS[k].hero);
// co szkoli budynek danej strony
export const trains = (t, b) => b === 'hall' ? ['peasant', ...ROSTER[SIDE[t]].filter(k => UNITS[k].from === 'hall')] : ['foundry', 'barracks', 'stable'].includes(b) ? ROSTER[SIDE[t]].filter(k => UNITS[k].from === b) : null;
export const pickBy = (t, f) => ROSTER[SIDE[t]].find(k => f(UNITS[k])) || ROSTER[SIDE[t]][0];

export const BUILD = {
  hall:     { name: 'Ratusz', size: 6, hp: 2600, cost: { wood: 500, stone: 400 }, time: 60, pop: 15, core: 1, drop: 1 },
  house:    { name: 'Dom', size: 4, hp: 600, cost: { wood: 60, stone: 15 }, time: 9, pop: 20, info: '+20 miejsc' },
  mill:     { name: 'Młyn', size: 4, hp: 700, cost: { wood: 110 }, time: 12, slots: 12, info: 'Pola i żywność' },
  store:    { name: 'Skład', size: 4, hp: 600, cost: { wood: 80 }, time: 8, drop: 1, info: 'Skup drewna i kamienia' },
  mine:     { name: 'Kopalnia', size: 4, hp: 800, cost: { wood: 110 }, time: 12, slots: 8, info: 'Stawiaj na złożu' },
  barracks: { name: 'Koszary', size: 6, hp: 1800, cost: { wood: 200, stone: 120 }, time: 22, core: 1, info: 'Piechota' },
  stable:   { name: 'Stajnia', size: 6, hp: 1400, cost: { wood: 230, stone: 90 }, time: 22, core: 1, info: 'Lekka jazda' },
  foundry:  { name: 'Ludwisarnia', size: 6, hp: 1600, cost: { wood: 150, stone: 200, gold: 80 }, time: 26, core: 1, info: 'Armaty' },
  academy:  { name: 'Akademia', size: 4, hp: 1100, cost: { wood: 150, stone: 160, gold: 120 }, time: 24, ups: 1, info: 'Ulepszenia' },
  fence:    { name: 'Płot', size: 1, hp: 90, cost: { wood: 2 }, time: 1, wall: 1, mat: 'wood', info: 'Tani, łatwo go rozbić' },
  palisade: { name: 'Palisada', size: 1, hp: 420, cost: { wood: 6 }, time: 2, wall: 1, mat: 'wood', info: 'Zatrzymuje kule i strzały. Każde wojsko może ją zniszczyć' },
  wall:     { name: 'Mur', size: 1, hp: 1000, cost: { stone: 10 }, time: 4, wall: 1, mat: 'stone', info: 'Zatrzymuje kule i strzały. Kruszą go tylko armaty' },
  spikes:   { name: 'Kozły', size: 1, hp: 210, cost: { wood: 8 }, time: 2, wall: 1, mat: 'wood', info: 'Kozły hiszpańskie, ranią jazdę' },
  gabion:   { name: 'Kosze', size: 1, hp: 650, cost: { wood: 5, stone: 1 }, time: 3, wall: 1, mat: 'earth', info: 'Kosze szańcowe z ziemią, dobra osłona' },
  gate:     { name: 'Brama', size: 2, hp: 900, cost: { wood: 35 }, time: 7, mat: 'wood', gate: 1, info: 'Przepuszcza tylko swoich' },
  temple:   { name: 'Świątynia', size: 6, hp: 1700, cost: { wood: 160, stone: 220, gold: 60 }, time: 26, info: 'Leczy żołnierzy w pobliżu' },
  road:     { name: 'Droga', size: 1, hp: 200, cost: { stone: 2 }, time: .8, wall: 1, light: 1, road: 1, mat: 'stone', info: 'Wojsko i chłopi idą po niej o 35% szybciej' },
  ladder:   { name: 'Drabina', size: 1, hp: 150, cost: { wood: 8 }, time: 2, mat: 'wood', light: 1, info: 'Jedyna droga na mur. Stawiaj ją przy własnym murze' },
  torch:    { name: 'Pochodnia', size: 1, hp: 60, cost: { wood: 3 }, time: 1, mat: 'wood', light: 1, info: 'Rozświetla noc: w jej blasku widać dalej i strzela się celniej' },
  bridge:   { name: 'Most drewniany', size: 1, hp: 950, cost: { wood: 110 }, time: 14, mat: 'wood', bridge: 1, info: 'Do 26 m, na płytszą wodę. Płonie i da się go rozbić' },
  bridgeS:  { name: 'Most kamienny', size: 1, hp: 3400, cost: { stone: 190, wood: 40 }, time: 30, mat: 'stone', bridge: 1, info: 'Do 40 m, także na głębię. Kruszą go tylko armaty' },
  tower:    { name: 'Baszta', size: 2, hp: 1300, cost: { stone: 160, wood: 40 }, time: 18, info: 'Strzela sama, mieści 5 pieszych' }
};
export const BUILD_ORDER = ['house', 'mill', 'store', 'mine', 'barracks', 'stable', 'foundry', 'academy', 'temple', 'tower', 'road', 'bridge', 'bridgeS', 'torch', 'fence', 'spikes', 'gabion', 'palisade', 'wall', 'ladder', 'gate', 'hall'];

export const UPS = {
  flint:  { name: 'Zamki skałkowe', info: 'Muszkiety ładują 25% szybciej', cost: { gold: 220, iron: 150 } },
  powder: { name: 'Granulowany proch', info: '+25% obrażeń broni palnej', cost: { gold: 260, iron: 120 } },
  armor:  { name: 'Kirysy', info: 'Wojsko dostaje 20% mniej obrażeń', cost: { iron: 260, gold: 120 } },
  plough: { name: 'Żelazne pługi', info: '+40% żywności', cost: { wood: 200, iron: 80 } },
  tools:  { name: 'Piły i kilofy', info: '+30% drewna, kamienia i rud', cost: { wood: 150, iron: 120 } }
};

export const FORMS = Object.fromEntries(RULES.formations.map(f => [f.id, f.name]));
export const DIFF = {
  easy: { name: 'Łatwy', eco: .75, first: 420, every: 170, size: 14 },
  mid:  { name: 'Średni', eco: 1, first: 300, every: 140, size: 22 },
  hard: { name: 'Trudny', eco: 1.45, first: 215, every: 110, size: 32 }
};
