// state.js — game state creation and the daily simulation tick.
// A bed tracks crop, growth progress, moisture, watering consistency (for
// star quality), pests and fertilizer. Weather, market prices and orders
// are all rolled from the seeded RNG so a year is fully reproducible.
import { makeRng } from './rng.js';
import {
  CROPS, COLS, ROWS, GREENHOUSE_BEDS, WEATHER_POOLS, SEASONS,
  seasonOfDay, LEVEL_XP,
} from './data.js';

export function makeBed(index, greenhouse) {
  return {
    index, greenhouse,
    cropId: null, progress: 0, moisture: 1,
    wateredDays: 0, grownDays: 0, pests: false, fertilized: false,
  };
}

export function stageOf(bed) {
  if (!bed.cropId) return -1;
  const crop = CROPS.find((c) => c.id === bed.cropId);
  const r = bed.progress / crop.days;
  if (r >= 1) return 3;
  if (r >= 0.45) return 2;
  if (r > 0) return 1;
  return 0;
}

export function starsOf(bed) {
  if (bed.grownDays === 0) return 1;
  const ratio = bed.wateredDays / bed.grownDays;
  if (ratio >= 0.8) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

export function levelOf(xp) {
  let lvl = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) lvl = i + 1;
  return lvl;
}

function rollWeather(rng, day) {
  return rng.pick(WEATHER_POOLS[seasonOfDay(day)]);
}

function rollPrices(rng, prev) {
  const prices = {};
  for (const c of CROPS) {
    const base = prev ? prev[c.id] : c.sell;
    const drift = rng.range(0.7, 1.3);
    prices[c.id] = Math.max(2, Math.round(base * 0.4 + c.sell * drift * 0.6));
  }
  return prices;
}

export function makeOrder(rng, day, id) {
  const crop = rng.pick(CROPS.slice(0, 6));
  return {
    id, cropId: crop.id, qty: rng.int(2, 4),
    deadline: day + rng.int(3, 5),
    bonus: rng.int(10, 25),
    customer: rng.pick(['Mia', 'Leo', 'Ana', 'Ben', 'Sari', 'Rudi', 'Nina', 'Tom']),
  };
}

export function createGame(seed) {
  const rng = makeRng(seed);
  const beds = [];
  for (let i = 0; i < COLS * ROWS; i++) beds.push(makeBed(i, false));
  for (let i = 0; i < GREENHOUSE_BEDS; i++) beds.push(makeBed(COLS * ROWS + i, true));

  const state = {
    seed, rng,
    day: 1, coins: 60, xp: 0,
    beds,
    bucket: 6, bucketMax: 6, fertilizer: 3, spray: 5,
    basket: {}, // cropId -> [{stars}]
    seeds: { wheat: 3, carrot: 2, tomato: 2 },
    upgrades: {},
    weather: rollWeather(rng, 1),
    forecast: [rollWeather(rng, 2), rollWeather(rng, 3), rollWeather(rng, 4)],
    prices: rollPrices(rng, null),
    priceHistory: {},
    orders: [makeOrder(rng, 1, 1), makeOrder(rng, 1, 2), makeOrder(rng, 1, 3)],
    nextOrderId: 4,
    selected: { kind: 'seed', cropId: 'wheat' },
    stats: { harvested: 0, earned: 0, ordersDone: 0, sprayed: 0, threeStar: 0, greenhouseHarvests: 0 },
    seasonEarned: 0, seasonGreenhouse: 0,
    achievements: {},
    toasts: [],
    log: ['Welcome to Four Seasons Garden! Plant seeds, water daily, sell at the market.'],
    nightSummary: null,
    seasonSplash: null,
    finished: false,
    avatar: { x: 560, y: 560, tx: 560, ty: 560, action: null, actionT: 0, pendingBed: -1, facing: 1 },
    particles: [], popups: [],
    screen: 'title', // title | play | help | pause | night | finale
    muted: false,
    cursorBed: 0,
  };
  for (const c of CROPS) state.priceHistory[c.id] = [state.prices[c.id]];
  return state;
}

export function basketCount(state, cropId) {
  return (state.basket[cropId] || []).length;
}

export function basketTotal(state) {
  return Object.values(state.basket).reduce((n, arr) => n + arr.length, 0);
}

export function gardenScore(state) {
  return state.coins + state.stats.harvested * 5 + state.stats.threeStar * 10
    + state.stats.ordersDone * 15 + Object.keys(state.achievements).length * 20;
}

export function finalGrade(state) {
  const score = gardenScore(state);
  if (score >= 900) return { grade: 'S', title: 'Legendary Gardener' };
  if (score >= 650) return { grade: 'A', title: 'Master Gardener' };
  if (score >= 420) return { grade: 'B', title: 'Skilled Gardener' };
  return { grade: 'C', title: 'Budding Gardener' };
}

// The overnight tick: growth, moisture, pests, weather, market, orders.
// Returns a summary object shown on the night screen.
export function advanceDay(state) {
  const rng = state.rng;
  const summary = { grew: 0, ready: 0, pests: 0, damaged: 0, frozen: 0, earnedToday: state._earnedToday || 0, ordersDone: state._ordersToday || 0 };
  const season = seasonOfDay(state.day);
  const weather = state.weather;

  // Sprinkler waters one rotating row before growth.
  if (state.upgrades.sprinkler) {
    const row = state.day % ROWS;
    for (let c = 0; c < COLS; c++) state.beds[row * COLS + c].moisture = Math.min(2, state.beds[row * COLS + c].moisture + 1);
  }
  if (weather === 'rain' || weather === 'storm') {
    for (const b of state.beds) b.moisture = 2;
  }

  const pestChance = state.upgrades.scarecrow ? 0.05 : 0.1;
  for (const bed of state.beds) {
    if (!bed.cropId) { bed.moisture = Math.max(0, bed.moisture - 1); continue; }
    const crop = CROPS.find((c) => c.id === bed.cropId);
    const frozen = !bed.greenhouse && season === 3 && (weather === 'frost' || weather === 'snow');
    if (frozen) summary.frozen++;
    if (bed.moisture >= 1) bed.wateredDays++;
    bed.grownDays++;
    const wasStage = stageOf(bed);
    if (!bed.pests && !frozen && bed.moisture >= 1 && stageOf(bed) < 3) {
      bed.progress += season === crop.fav ? 1.5 : 1;
      if (bed.fertilized) { bed.progress += 1; bed.fertilized = false; }
      if (stageOf(bed) > wasStage) summary.grew++;
    }
    if (stageOf(bed) === 3) summary.ready++;
    // New pests on young/mature crops.
    if (!bed.pests && stageOf(bed) >= 2 && rng.chance(pestChance)) { bed.pests = true; summary.pests++; }
    bed.moisture = weather === 'sunny' ? Math.max(0, bed.moisture - 1) : Math.max(0, bed.moisture - (rng.chance(0.5) ? 1 : 0));
  }

  // Storm damage: one random planted bed loses progress.
  if (weather === 'storm') {
    const planted = state.beds.filter((b) => b.cropId && !b.greenhouse);
    if (planted.length) {
      const hit = rng.pick(planted);
      hit.progress = Math.max(0, hit.progress - 1);
      summary.damaged++;
    }
  }

  state._earnedToday = 0;
  state._ordersToday = 0;
  state.day++;

  if (state.day > 56) { state.finished = true; state.screen = 'finale'; return summary; }

  const newSeason = seasonOfDay(state.day);
  if (newSeason !== season) {
    state.seasonSplash = SEASONS[newSeason];
    state.seasonEarned = 0;
    state.seasonGreenhouse = 0;
  }
  state.weather = state.forecast.shift();
  state.forecast.push(rollWeather(rng, state.day + 3));
  state.prices = rollPrices(rng, state.prices);
  for (const c of CROPS) {
    state.priceHistory[c.id].push(state.prices[c.id]);
    if (state.priceHistory[c.id].length > 7) state.priceHistory[c.id].shift();
  }
  // Expire orders, refill to three.
  state.orders = state.orders.filter((o) => o.deadline >= state.day);
  while (state.orders.length < 3) state.orders.push(makeOrder(rng, state.day, state.nextOrderId++));
  return summary;
}
