// scenes.js — deterministic screenshot scenes (?shot=cover|rain|harvest|winter).
// Each scene builds a rich, fully-specified garden state from the seed so the
// four dossier screenshots always show the same dense, readable moments:
// summer festival cover, spring rain with pests, autumn harvest rush, and
// the snowy winter finale with a glowing greenhouse.
import { CROPS } from './data.js';
import { bedCenter } from './render.js';

function plant(state, index, cropId, progress, moisture, pests) {
  const bed = state.beds[index];
  bed.cropId = cropId;
  bed.progress = progress;
  bed.moisture = moisture;
  bed.pests = !!pests;
  const crop = CROPS.find((c) => c.id === cropId);
  bed.grownDays = Math.max(1, Math.round(progress));
  bed.wateredDays = bed.grownDays; // consistent watering → 3 stars when mature
  if (progress < crop.days) bed.wateredDays = Math.max(0, bed.grownDays - 1);
}

function fillBasket(state, entries) {
  state.basket = {};
  for (const [cropId, starsList] of Object.entries(entries)) {
    state.basket[cropId] = starsList.map((stars) => ({ stars }));
  }
}

// Seven days of plausible prices per crop so the market sparkline and the
// ▲/▼ arrows tell a story in every screenshot.
function setMarket(state, trends) {
  for (const crop of CROPS) {
    const base = crop.sell;
    const drift = trends[crop.id] || [0, 1, -1, 2, 0, 1, 2];
    state.priceHistory[crop.id] = drift.map((d) => Math.max(2, Math.round(base * (1 + d * 0.09))));
    state.prices[crop.id] = state.priceHistory[crop.id][6];
  }
}

export function applyScene(state, name) {
  state.screen = 'play';
  state.seasonSplash = null;
  if (name === 'cover') {
    // Summer festival: lush mature garden, gardener watering.
    state.day = 24; state.coins = 286; state.xp = 150;
    state.weather = 'sunny'; state.forecast = ['sunny', 'cloudy', 'rain'];
    state.upgrades = { bucket: true, scarecrow: true, greenhouse: true };
    state.bucketMax = 12; state.bucket = 9; state.fertilizer = 4; state.spray = 7;
    state.seeds = { wheat: 2, carrot: 3, tomato: 4, potato: 2, corn: 3, strawberry: 2, pumpkin: 1, melon: 2 };
    const plan = [
      ['tomato', 4], ['corn', 5], ['strawberry', 5], ['melon', 7], ['tomato', 4], ['corn', 4],
      ['wheat', 3], ['carrot', 3], ['tomato', 3], ['melon', 5], ['strawberry', 4], ['wheat', 2],
      ['corn', 5], ['tomato', 4], ['carrot', 2], ['pumpkin', 4], ['melon', 7], ['tomato', 4],
      ['wheat', 3], ['strawberry', 5], ['corn', 3], ['carrot', 3], ['potato', 4], ['tomato', 2],
    ];
    plan.forEach(([cropId, p], i) => plant(state, i, cropId, p, i % 3 === 0 ? 1 : 2, false));
    // The open greenhouse carries its own living beds into the cover shot
    plant(state, 24, 'tomato', 4, 2, false);
    plant(state, 25, 'strawberry', 5, 2, false);
    plant(state, 26, 'melon', 5, 2, false);
    plant(state, 27, 'corn', 5, 2, false);
    fillBasket(state, { tomato: [3, 3], corn: [2], strawberry: [3] });
    setMarket(state, { tomato: [-2, -1, 0, 1, 0, 2, 3], corn: [0, 1, 1, 2, 1, 2, 2], melon: [1, 0, 1, 2, 3, 2, 3], strawberry: [2, 1, 2, 1, 2, 3, 2] });
    state.orders = [
      { id: 21, cropId: 'tomato', qty: 3, deadline: 27, bonus: 18, customer: 'Ana' },
      { id: 22, cropId: 'corn', qty: 2, deadline: 26, bonus: 14, customer: 'Ben' },
      { id: 23, cropId: 'strawberry', qty: 2, deadline: 28, bonus: 20, customer: 'Nina' },
    ];
    state.stats = { harvested: 18, earned: 240, ordersDone: 2, sprayed: 3, threeStar: 6, greenhouseHarvests: 2 };
    state.seasonEarned = 96;
    state.achievements = { 'first-harvest': true, rich: true, 'three-star': true };
    state.selected = { kind: 'water' };
    const c = bedCenter(7);
    // Stand at the bed's left edge so the watering can pours onto the carrots
    state.avatar.x = c.x - 28; state.avatar.y = c.y + 16; state.avatar.tx = c.x - 28; state.avatar.ty = c.y + 16;
    state.avatar.facing = 1;
    state.avatar.action = 'water'; state.avatar.actionT = 30;
    state.popups = [{ x: c.x + 36, y: c.y - 8, text: '💧', color: '#bfe9ff', t: 6 }];
    state.log = ['☀️ Summer festival! The garden is glowing.', '🧺 4 items in the basket — sell or fill an order.', '🚿 Watering the tomatoes for another 3-star harvest.'];
  } else if (name === 'rain') {
    // Spring rain: wet soil, pests on young crops, spray selected.
    state.day = 9; state.coins = 118; state.xp = 70;
    state.weather = 'rain'; state.forecast = ['rain', 'cloudy', 'sunny'];
    state.upgrades = {};
    state.bucket = 4; state.fertilizer = 2; state.spray = 5;
    state.seeds = { wheat: 3, carrot: 2, tomato: 1, potato: 2, corn: 0, strawberry: 1, pumpkin: 0, melon: 0 };
    const plan = [
      ['wheat', 3, false], ['carrot', 2, true], ['strawberry', 3, false], ['wheat', 2, false], ['tomato', 2, true], ['carrot', 3, false],
      ['potato', 3, false], ['wheat', 1, false], ['carrot', 2, true], ['strawberry', 2, false], ['tomato', 3, false], ['wheat', 3, false],
      ['carrot', 1, false], ['potato', 2, false], ['wheat', 2, true], ['tomato', 1, false], ['strawberry', 4, false], ['carrot', 3, false],
    ];
    plan.forEach(([cropId, p, pests], i) => plant(state, i, cropId, p, 2, pests));
    fillBasket(state, { wheat: [2], carrot: [3] });
    setMarket(state, { wheat: [-1, 0, 1, 0, 1, 2, 3], carrot: [0, 1, 0, 1, 1, 2, 1], tomato: [1, 0, -1, 0, 1, 0, 0] });
    state.orders = [
      { id: 11, cropId: 'wheat', qty: 3, deadline: 12, bonus: 12, customer: 'Mia' },
      { id: 12, cropId: 'carrot', qty: 2, deadline: 13, bonus: 15, customer: 'Tom' },
      { id: 13, cropId: 'strawberry', qty: 2, deadline: 14, bonus: 18, customer: 'Sari' },
    ];
    state.stats = { harvested: 7, earned: 82, ordersDone: 1, sprayed: 2, threeStar: 2, greenhouseHarvests: 0 };
    state.seasonEarned = 54;
    state.achievements = { 'first-harvest': true, 'three-star': true };
    state.selected = { kind: 'spray' };
    state.cursorBed = 4;
    const c = bedCenter(4);
    // Spray bottle aimed at the infested tomato bed from its left edge
    state.avatar.x = c.x - 26; state.avatar.y = c.y + 20; state.avatar.tx = c.x - 26; state.avatar.ty = c.y + 20;
    state.avatar.facing = 1;
    state.avatar.action = 'spray'; state.avatar.actionT = 24;
    state.popups = [{ x: c.x + 34, y: c.y - 18, text: '🐛 pests!', color: '#ffcdd2', t: 4 }];
    state.log = ['🌧️ Spring rain waters every bed for free.', '🐛 Pests spotted on 4 beds — spray them!', '📈 Wheat is up today. Forecast: rain, cloudy, sunny.'];
  } else if (name === 'harvest') {
    // Autumn harvest rush: mature beds, harvest popups, orders + market.
    state.day = 38; state.coins = 342; state.xp = 210;
    state.weather = 'cloudy'; state.forecast = ['sunny', 'rain', 'frost'];
    state.upgrades = { bucket: true, sprinkler: true, scarecrow: true, greenhouse: true };
    state.bucketMax = 12; state.bucket = 8; state.fertilizer = 5; state.spray = 9;
    state.seeds = { wheat: 2, carrot: 2, tomato: 2, potato: 4, corn: 2, strawberry: 1, pumpkin: 4, melon: 1 };
    const plan = [
      ['pumpkin', 6], ['potato', 4], ['pumpkin', 6], ['corn', 5], ['potato', 4], ['pumpkin', 5],
      ['tomato', 4], ['pumpkin', 6], ['potato', 3], ['melon', 7], ['pumpkin', 6], ['carrot', 3],
      ['potato', 4], ['corn', 5], ['pumpkin', 4], ['tomato', 4], ['potato', 4], ['strawberry', 5],
      ['pumpkin', 6], ['wheat', 3], ['potato', 4], ['pumpkin', 6], ['corn', 4], ['potato', 2],
    ];
    plan.forEach(([cropId, p], i) => plant(state, i, cropId, p, i % 4 === 0 ? 1 : 2, false));
    // Greenhouse beds join the harvest rush instead of sitting locked
    plant(state, 24, 'pumpkin', 6, 2, false);
    plant(state, 25, 'potato', 4, 2, false);
    plant(state, 26, 'tomato', 3, 2, false);
    plant(state, 27, 'strawberry', 5, 2, false);
    fillBasket(state, { pumpkin: [3, 3, 2], potato: [3, 2], corn: [3], tomato: [2] });
    setMarket(state, { pumpkin: [-2, -1, 0, 1, 2, 2, 3], potato: [0, 1, 1, 0, 1, 2, 2], tomato: [2, 1, 0, 1, 0, -1, 0], corn: [1, 1, 2, 1, 2, 2, 3] });
    state.selected = { kind: 'seed', cropId: 'pumpkin' };
    state.orders = [
      { id: 41, cropId: 'pumpkin', qty: 3, deadline: 40, bonus: 22, customer: 'Mia' },
      { id: 42, cropId: 'potato', qty: 2, deadline: 41, bonus: 14, customer: 'Leo' },
      { id: 43, cropId: 'corn', qty: 3, deadline: 39, bonus: 18, customer: 'Sari' },
    ];
    state.stats = { harvested: 34, earned: 390, ordersDone: 4, sprayed: 6, threeStar: 11, greenhouseHarvests: 3 };
    state.seasonEarned = 164;
    state.achievements = { 'first-harvest': true, rich: true, 'three-star': true, orders: true, 'pest-buster': true };
    state.selected = { kind: 'harvest' };
    const c = bedCenter(8);
    // Basket in hand at the bed edge, harvest popups floating clear above
    state.avatar.x = c.x - 26; state.avatar.y = c.y + 16; state.avatar.tx = c.x - 26; state.avatar.ty = c.y + 16;
    state.avatar.facing = 1;
    state.avatar.action = 'harvest'; state.avatar.actionT = 26;
    state.popups = [
      { x: c.x + 42, y: c.y - 52, text: '+1 🎃 ⭐⭐⭐', color: '#ffe66d', t: 5 },
      { x: bedCenter(20).x + 40, y: bedCenter(20).y - 54, text: '+1 🥔 ⭐⭐', color: '#ffffff', t: 10 },
    ];
    state.log = ['🍂 Autumn harvest rush — 15 crops are mature!', '📋 Mia\'s pumpkin order is ready to deliver.', '💰 Basket holds 7 items. Pumpkin prices are peaking!'];
  } else if (name === 'winter') {
    // Winter finale: snow, glowing greenhouse, year-end grade panel.
    state.day = 56; state.coins = 512; state.xp = 330;
    state.weather = 'snow'; state.forecast = ['snow', 'frost', 'cloudy'];
    state.upgrades = { bucket: true, sprinkler: true, scarecrow: true, greenhouse: true, hoe: true };
    state.bucketMax = 12; state.bucket = 10; state.fertilizer = 3; state.spray = 6;
    state.seeds = { wheat: 1, carrot: 1, tomato: 2, potato: 1, corn: 1, strawberry: 2, pumpkin: 1, melon: 1 };
    plant(state, 0, 'potato', 3, 1, false);
    plant(state, 5, 'wheat', 2, 1, false);
    plant(state, 10, 'carrot', 2, 0, false);
    plant(state, 17, 'potato', 4, 1, false);
    plant(state, 24, 'tomato', 4, 2, false);
    plant(state, 25, 'strawberry', 5, 2, false);
    plant(state, 26, 'melon', 6, 2, false);
    plant(state, 27, 'tomato', 3, 2, false);
    fillBasket(state, { strawberry: [3], tomato: [3, 2] });
    setMarket(state, { strawberry: [0, 1, 2, 1, 2, 3, 3], tomato: [1, 2, 1, 2, 2, 3, 2], melon: [2, 2, 3, 2, 3, 3, 3] });
    state.orders = [
      { id: 51, cropId: 'strawberry', qty: 2, deadline: 56, bonus: 20, customer: 'Ana' },
      { id: 52, cropId: 'tomato', qty: 2, deadline: 56, bonus: 16, customer: 'Rudi' },
      { id: 53, cropId: 'melon', qty: 1, deadline: 56, bonus: 15, customer: 'Nina' },
    ];
    state.stats = { harvested: 58, earned: 640, ordersDone: 7, sprayed: 8, threeStar: 19, greenhouseHarvests: 5 };
    state.seasonGreenhouse = 5;
    state.achievements = { 'first-harvest': true, rich: true, 'three-star': true, orders: true, 'full-garden': true, 'pest-buster': true };
    state.selected = { kind: 'harvest' };
    state.finished = true;
    state.screen = 'finale';
    const c = bedCenter(27);
    state.avatar.x = c.x + 92; state.avatar.y = c.y + 16; state.avatar.tx = c.x + 92; state.avatar.ty = c.y + 16;
    state.avatar.facing = -1;
    state.log = ['❄️ Snow falls, but the greenhouse glows warm.', '🏆 The year is complete — final grade time!'];
  }
  return state;
}
