// actions.js — every player action: plant, water, harvest, spray, fertilize,
// sell, fulfill orders, buy seeds/upgrades, refill the bucket, end the day.
// Each action returns a short message for the log and spawns feedback
// (particles, popups, sounds are triggered by the caller via events).
import { CROPS, UPGRADES, SHOP_ITEMS, ACHIEVEMENTS, cropById } from './data.js';
import { stageOf, starsOf, levelOf, basketCount, advanceDay } from './state.js';

function toast(state, text) {
  state.toasts.push({ text, t: 0 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function log(state, text) {
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

export function unlockAchievement(state, id) {
  if (state.achievements[id]) return;
  state.achievements[id] = true;
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  toast(state, `${a.icon} Achievement: ${a.name}!`);
  state.xp += 10;
}

export function checkAchievements(state) {
  if (state.stats.harvested >= 1) unlockAchievement(state, 'first-harvest');
  if (state.coins >= 150) unlockAchievement(state, 'rich');
  if (state.stats.threeStar >= 1) unlockAchievement(state, 'three-star');
  if (state.stats.ordersDone >= 3) unlockAchievement(state, 'orders');
  if (state.beds.filter((b) => b.cropId).length >= 20) unlockAchievement(state, 'full-garden');
  if (state.stats.sprayed >= 5) unlockAchievement(state, 'pest-buster');
}

export function addPopup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color: color || '#fff', t: 0 });
}

export function addParticles(state, x, y, kind, n) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, kind, t: 0, life: 30 + (i % 5) * 6,
      vx: ((i * 37) % 11 - 5) * 0.5, vy: kind === 'drop' ? 1.6 : -1 - (i % 3) * 0.4,
    });
  }
}

// Apply the selected tool to a bed. Returns an event name for sound, or null.
export function applyToolToBed(state, bedIndex, bedXY) {
  const bed = state.beds[bedIndex];
  const sel = state.selected;
  if (bed.greenhouse && !state.upgrades.greenhouse) {
    log(state, '🔒 Greenhouse beds unlock with the Greenhouse upgrade.');
    return null;
  }
  if (sel.kind === 'seed') {
    const crop = cropById(sel.cropId);
    if (bed.cropId) { log(state, 'That bed is already planted.'); return null; }
    if (levelOf(state.xp) < crop.unlockLevel) { log(state, `${crop.icon} ${crop.name} unlocks at garden level ${crop.unlockLevel}.`); return null; }
    if ((state.seeds[crop.id] || 0) <= 0) { log(state, `No ${crop.name} seeds left — buy more on the left panel.`); return null; }
    state.seeds[crop.id]--;
    bed.cropId = crop.id; bed.progress = 0; bed.wateredDays = 0; bed.grownDays = 0; bed.pests = false;
    state.xp += 2;
    log(state, `Planted ${crop.icon} ${crop.name}. Water it daily for 3 stars!`);
    addParticles(state, bedXY.x, bedXY.y, 'spark', 6);
    checkAchievements(state);
    return 'plant';
  }
  if (sel.kind === 'water') {
    if (state.bucket <= 0) { log(state, '🪣 Bucket is empty — click the well to refill.'); return null; }
    state.bucket--;
    bed.moisture = Math.min(2, bed.moisture + 1);
    addParticles(state, bedXY.x, bedXY.y - 10, 'drop', 10);
    addPopup(state, bedXY.x, bedXY.y - 24, '💧', '#bfe9ff');
    return 'water';
  }
  if (sel.kind === 'harvest') {
    if (!bed.cropId || stageOf(bed) < 3) { log(state, 'Nothing mature to harvest here yet.'); return null; }
    const crop = cropById(bed.cropId);
    const stars = starsOf(bed);
    let yieldN = 1;
    if (state.upgrades.hoe && state.rng.chance(0.25)) yieldN = 2;
    if (!state.basket[crop.id]) state.basket[crop.id] = [];
    for (let i = 0; i < yieldN; i++) state.basket[crop.id].push({ stars });
    state.stats.harvested += yieldN;
    if (stars === 3) state.stats.threeStar++;
    if (bed.greenhouse) { state.stats.greenhouseHarvests++; state.seasonGreenhouse++; }
    state.xp += 6;
    addPopup(state, bedXY.x, bedXY.y - 30, `+${yieldN} ${crop.icon} ${'⭐'.repeat(stars)}`, stars === 3 ? '#ffe66d' : '#ffffff');
    addParticles(state, bedXY.x, bedXY.y, 'spark', 12);
    log(state, `Harvested ${yieldN}× ${crop.icon} ${crop.name} (${stars}★). Sell it or fill an order!`);
    bed.cropId = null; bed.progress = 0; bed.pests = false;
    checkAchievements(state);
    return 'harvest';
  }
  if (sel.kind === 'spray') {
    if (!bed.pests) { log(state, 'No pests on this bed.'); return null; }
    if (state.spray <= 0) { log(state, '🧴 Spray is empty — buy a refill in the shop.'); return null; }
    state.spray--;
    bed.pests = false;
    state.stats.sprayed++;
    addParticles(state, bedXY.x, bedXY.y - 8, 'spray', 10);
    addPopup(state, bedXY.x, bedXY.y - 26, 'Pests gone!', '#c8ffb0');
    log(state, '🐞 Organic spray cleared the pests. Growth resumes tomorrow.');
    checkAchievements(state);
    return 'spray';
  }
  if (sel.kind === 'fertilizer') {
    if (!bed.cropId || stageOf(bed) >= 3) { log(state, 'Fertilizer works on a growing crop.'); return null; }
    if (state.fertilizer <= 0) { log(state, '🌿 No fertilizer left — buy more in the shop.'); return null; }
    state.fertilizer--;
    bed.fertilized = true;
    bed.progress += 1;
    addParticles(state, bedXY.x, bedXY.y, 'spark', 8);
    addPopup(state, bedXY.x, bedXY.y - 26, '+1 stage', '#d9ffb0');
    return 'fertilize';
  }
  return null;
}

export function refillBucket(state) {
  state.bucket = state.bucketMax;
  log(state, '🪣 Bucket refilled at the well.');
  return 'water';
}

export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (levelOf(state.xp) < crop.unlockLevel) { log(state, `${crop.icon} ${crop.name} unlocks at level ${crop.unlockLevel}.`); return null; }
  if (state.coins < crop.seed) { log(state, `Not enough coins for ${crop.name} seeds (${crop.seed}c).`); return null; }
  state.coins -= crop.seed;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  state.selected = { kind: 'seed', cropId };
  log(state, `Bought ${crop.icon} ${crop.name} seed for ${crop.seed}c.`);
  return 'coin';
}

export function sellBasket(state) {
  let total = 0;
  let items = 0;
  for (const [cropId, arr] of Object.entries(state.basket)) {
    for (const item of arr) {
      const mult = item.stars === 3 ? 2 : item.stars === 2 ? 1.5 : 1;
      total += Math.round(state.prices[cropId] * mult);
      items++;
    }
  }
  if (!items) { log(state, '🧺 Basket is empty — harvest something first.'); return null; }
  state.basket = {};
  state.coins += total;
  state.stats.earned += total;
  state.seasonEarned += total;
  state._earnedToday = (state._earnedToday || 0) + total;
  log(state, `💰 Sold ${items} item(s) for ${total} coins!`);
  checkAchievements(state);
  return 'coin';
}

export function fulfillOrder(state, orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return null;
  if (basketCount(state, order.cropId) < order.qty) {
    log(state, `Need ${order.qty}× ${cropById(order.cropId).icon} in the basket for ${order.customer}.`);
    return null;
  }
  const items = state.basket[order.cropId].splice(0, order.qty);
  let pay = order.bonus;
  for (const it of items) pay += Math.round(state.prices[order.cropId] * (it.stars === 3 ? 2 : it.stars === 2 ? 1.5 : 1));
  state.coins += pay;
  state.stats.earned += pay;
  state.seasonEarned += pay;
  state._earnedToday = (state._earnedToday || 0) + pay;
  state.stats.ordersDone++;
  state._ordersToday = (state._ordersToday || 0) + 1;
  state.xp += 15;
  state.orders = state.orders.filter((o) => o.id !== orderId);
  log(state, `📋 Order for ${order.customer} done! +${pay} coins (incl. ${order.bonus} bonus).`);
  checkAchievements(state);
  return 'coin';
}

export function buyUpgrade(state, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (state.upgrades[upgradeId]) return null;
  if (state.coins < up.price) { log(state, `${up.icon} ${up.name} costs ${up.price}c — keep selling!`); return null; }
  state.coins -= up.price;
  state.upgrades[upgradeId] = true;
  if (upgradeId === 'bucket') { state.bucketMax = 12; state.bucket = 12; }
  log(state, `${up.icon} Bought ${up.name}! ${up.desc}.`);
  return 'coin';
}

export function buyShopItem(state, itemId) {
  const item = SHOP_ITEMS.find((s) => s.id === itemId);
  if (state.coins < item.price) { log(state, `${item.icon} ${item.name} costs ${item.price}c.`); return null; }
  state.coins -= item.price;
  if (itemId === 'fertilizer') state.fertilizer++;
  if (itemId === 'spray') state.spray += 5;
  log(state, `${item.icon} Bought ${item.name}.`);
  return 'coin';
}

export function endDay(state) {
  const summary = advanceDay(state);
  state.nightSummary = summary;
  if (!state.finished) state.screen = 'night';
  return summary;
}

export { CROPS };
