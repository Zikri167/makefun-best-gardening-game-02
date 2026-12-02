// render.js — all canvas drawing for Four Seasons Garden (1280×800).
// Draws the layered sky, garden beds with 4 growth stages, the walking
// gardener, weather particles, and the full HUD (market sparkline, orders,
// upgrades, achievements). Also builds the clickable hit-region list that
// main.js uses for mouse input, so what you see is exactly what you click.
import { CROPS, SEASONS, WEATHERS, UPGRADES, SHOP_ITEMS, ACHIEVEMENTS, COIN_TARGET, FESTIVALS, DAYS_PER_SEASON, TOTAL_DAYS, seasonOfDay, dayInSeason, cropById, LEVEL_XP } from './data.js';
import { stageOf, starsOf, levelOf, basketCount, basketTotal, gardenScore, finalGrade } from './state.js';
import { hash01 } from './rng.js';

export const W = 1280;
export const H = 800;

export const LAYOUT = {
  topBar: { x: 0, y: 0, w: W, h: 58 },
  left: { x: 8, y: 66, w: 238, h: 642 },
  garden: { x: 256, y: 66, w: 666, h: 642 },
  right: { x: 930, y: 66, w: 342, h: 642 },
  bottom: { x: 8, y: 716, w: 1264, h: 76 },
  bedX: 282, bedY: 222, bedW: 96, bedH: 84, gap: 8,
  skyH: 80,
  calendar: { x: 264, y: 148, w: 650, h: 70 },
  ghY: 592,
  well: { x: 884, y: 634, r: 30 },
};

let hits = [];
export function getHits() { return hits; }
function hit(id, x, y, w, h, data) { hits.push({ id, x, y, w, h, data }); }

export function bedRect(index) {
  if (index < 24) {
    const col = index % 6, row = Math.floor(index / 6);
    return { x: LAYOUT.bedX + col * (LAYOUT.bedW + LAYOUT.gap), y: LAYOUT.bedY + row * (LAYOUT.bedH + LAYOUT.gap), w: LAYOUT.bedW, h: LAYOUT.bedH };
  }
  const col = index - 24;
  return { x: LAYOUT.bedX + col * (LAYOUT.bedW + LAYOUT.gap), y: LAYOUT.ghY, w: LAYOUT.bedW, h: LAYOUT.bedH };
}
export function bedCenter(index) {
  const r = bedRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(255,255,255,0.92)';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size, color, align, bold) {
  ctx.font = `${bold ? '700 ' : ''}${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color || '#263238';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function button(ctx, id, x, y, w, h, label, opts) {
  const o = opts || {};
  ctx.fillStyle = o.fill || (o.active ? '#ffd54f' : '#fff8e1');
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = o.active ? '#e65100' : 'rgba(60,40,20,0.35)';
  ctx.lineWidth = o.active ? 2.5 : 1.2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, o.size || 14, o.color || '#3e2723', 'center', true);
  if (!o.disabled) hit(id, x, y, w, h, o.data);
}

const SEASON_PASTEL = ['#d9f2d0', '#fff3b0', '#ffe0bd', '#dceeff'];
const SEASON_SHORT = ['Spr', 'Sum', 'Aut', 'Win'];

function festivalOn(day) {
  return FESTIVALS.find((f) => f.day === day) || null;
}

function nextFestival(day) {
  return FESTIVALS.find((f) => f.day >= day) || null;
}

// Season calendar: a 4x14 day grid (one row per season) with today ringed
// in gold, weather glyphs on the three forecast days, a star on each
// festival day, and the season-goal progress bar on the right.
function drawCalendar(ctx, state, t) {
  const C = LAYOUT.calendar;
  const today = state.day;
  const seasonIdx = seasonOfDay(today);
  const season = SEASONS[seasonIdx];
  ctx.fillStyle = 'rgba(255,253,245,0.97)';
  rr(ctx, C.x, C.y, C.w, C.h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  const pulse = 0.5 + 0.5 * Math.sin(t / 420);

  const labelW = 48;
  const cellW = 21, cellH = 12, gapX = 2, rowH = 15;
  const gridX = C.x + 8 + labelW;
  const gridY = C.y + 6;
  for (let s = 0; s < 4; s++) {
    const ry = gridY + s * rowH;
    text(ctx, `${SEASONS[s].icon}${SEASON_SHORT[s]}`, C.x + 8, ry + cellH / 2, 10, s === seasonIdx ? '#263238' : '#78909c', 'left', s === seasonIdx);
    for (let d = 1; d <= DAYS_PER_SEASON; d++) {
      const absDay = s * DAYS_PER_SEASON + d;
      const cx = gridX + (d - 1) * (cellW + gapX);
      const isToday = absDay === today;
      const isPast = absDay < today;
      const fcIdx = absDay - today - 1;
      const hasForecast = fcIdx >= 0 && fcIdx < state.forecast.length;
      ctx.fillStyle = isToday ? '#ffd54f' : isPast ? SEASON_PASTEL[s] : '#ffffff';
      rr(ctx, cx, ry, cellW, cellH, 3); ctx.fill();
      ctx.strokeStyle = isToday ? '#e65100' : hasForecast ? '#4fc3f7' : 'rgba(60,40,20,0.22)';
      ctx.lineWidth = isToday ? 2 : 1;
      ctx.stroke();
      if (isToday) {
        ctx.strokeStyle = `rgba(230,81,0,${0.35 + pulse * 0.4})`;
        ctx.lineWidth = 2;
        rr(ctx, cx - 2.5, ry - 2.5, cellW + 5, cellH + 5, 5); ctx.stroke();
      }
      if (hasForecast) {
        text(ctx, WEATHERS[state.forecast[fcIdx]].icon, cx + cellW / 2 + 3, ry + cellH / 2, 9, '#263238', 'center');
        text(ctx, String(d), cx + 4.5, ry + cellH / 2, 7, '#546e7a', 'center', true);
      } else {
        text(ctx, String(d), cx + cellW / 2, ry + cellH / 2, 8, isToday ? '#4e2600' : isPast ? '#546e7a' : '#90a4ae', 'center', isToday);
      }
      if (festivalOn(absDay)) {
        text(ctx, '★', cx + cellW - 3, ry - 1.5, 9, '#f9a825', 'center', true);
      }
      if (d === DAYS_PER_SEASON) {
        ctx.fillStyle = '#c62828';
        ctx.beginPath();
        ctx.moveTo(cx + cellW - 1, ry + 1);
        ctx.lineTo(cx + cellW - 6, ry + 3.4);
        ctx.lineTo(cx + cellW - 1, ry + 5.8);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  const ix = gridX + DAYS_PER_SEASON * (cellW + gapX) + 10;
  const iw = C.x + C.w - ix - 10;
  text(ctx, `📅 Day ${today}/${TOTAL_DAYS} · ${season.name} ${dayInSeason(today)}/${DAYS_PER_SEASON}`, ix, C.y + 12, 12, '#263238', 'left', true);
  const fcText = state.forecast.map((f, i) => `${today + i + 1}${WEATHERS[f].icon}`).join('  ');
  text(ctx, `Forecast  ${fcText}`, ix, C.y + 28, 11, '#37474f', 'left', true);
  const goalNow = season.targetCoins > 0 ? state.seasonEarned : state.seasonGreenhouse;
  const goalMax = season.targetCoins > 0 ? season.targetCoins : 4;
  const goalLabel = season.targetCoins > 0 ? `${Math.min(goalNow, goalMax)}/${goalMax}c` : `${Math.min(goalNow, goalMax)}/4 🏡`;
  text(ctx, `🎯 ${season.targetText}`, ix, C.y + 43, 10.5, '#5d4037', 'left', true);
  text(ctx, goalLabel, ix + iw, C.y + 43, 10.5, '#2e7d32', 'right', true);
  ctx.fillStyle = '#eceff1'; rr(ctx, ix, C.y + 49, iw, 7, 3.5); ctx.fill();
  ctx.fillStyle = season.accent;
  rr(ctx, ix, C.y + 49, iw * Math.min(1, goalNow / Math.max(1, goalMax)), 7, 3.5); ctx.fill();
  const fest = nextFestival(today);
  const festLine = fest && fest.day === today
    ? `${fest.icon} ${fest.name} today!`
    : fest
      ? `${fest.icon} ${fest.name} · day ${fest.day}`
      : '🏁 Year complete';
  text(ctx, festLine, ix, C.y + 62, 10.5, '#e65100', 'left', true);
}

function drawSky(ctx, state, t) {
  const season = SEASONS[seasonOfDay(state.day)];
  const g = LAYOUT.garden;
  // Clip sky art to the garden so drifting clouds never spill onto panels
  ctx.save();
  rr(ctx, g.x, g.y, g.w, g.h, 12);
  ctx.clip();
  const grad = ctx.createLinearGradient(0, g.y, 0, g.y + LAYOUT.skyH);
  grad.addColorStop(0, season.skyTop); grad.addColorStop(1, season.skyBot);
  ctx.fillStyle = grad;
  rr(ctx, g.x, g.y, g.w, LAYOUT.skyH, 12); ctx.fill();
  // Sun with rays (hidden behind storm clouds, pale in snow)
  const sunX = g.x + 84 + (t / 90) % 34, sunY = g.y + 34;
  const gloomy = state.weather === 'rain' || state.weather === 'storm';
  ctx.fillStyle = gloomy ? '#b0bec5' : '#ffec8b';
  ctx.beginPath(); ctx.arc(sunX, sunY, 19, 0, Math.PI * 2); ctx.fill();
  if (!gloomy) {
    ctx.strokeStyle = 'rgba(255,180,0,0.7)'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t / 4000;
      ctx.beginPath();
      ctx.moveTo(sunX + Math.cos(a) * 23, sunY + Math.sin(a) * 23);
      ctx.lineTo(sunX + Math.cos(a) * 31, sunY + Math.sin(a) * 31);
      ctx.stroke();
    }
  }
  // Drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 5; i++) {
    const cx = g.x + ((hash01(i * 7 + 1) * g.w + t * (0.012 + i * 0.002)) % (g.w + 120)) - 60;
    const cy = g.y + 18 + hash01(i * 13) * 38;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 24, cy + 3, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds / butterflies
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = g.x + 300 + i * 90 + Math.sin(t / 700 + i) * 18;
    const by = g.y + 24 + i * 9 + Math.cos(t / 500 + i * 2) * 4;
    const flap = Math.sin(t / 120 + i * 3) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by - flap); ctx.quadraticCurveTo(bx, by + 3, bx + 8, by - flap);
    ctx.stroke();
  }
  // Festival bunting in summer, lanterns in autumn
  const si = seasonOfDay(state.day);
  if (si === 1 || si === 2) {
    const colors = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f4842b'];
    ctx.strokeStyle = 'rgba(80,50,20,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(g.x + 10, g.y + 12); ctx.quadraticCurveTo(g.x + g.w / 2, g.y + 44, g.x + g.w - 10, g.y + 12); ctx.stroke();
    for (let i = 0; i < 14; i++) {
      const px = g.x + 30 + i * 46;
      const py = g.y + 16 + Math.sin((i / 13) * Math.PI) * 16;
      ctx.fillStyle = colors[i % colors.length];
      if (si === 1) { ctx.beginPath(); ctx.moveTo(px - 9, py); ctx.lineTo(px + 9, py); ctx.lineTo(px, py + 16); ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(px, py + 8, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,240,180,0.8)'; ctx.beginPath(); ctx.arc(px, py + 8, 3, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // Butterflies and bees live in drawCritters, painted over the beds.
  // Small tree in the sky corner, recolored by season
  const tx = g.x + g.w - 42, ty = g.y + LAYOUT.skyH;
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(tx - 4, ty - 34, 8, 34);
  const leafColors = ['#ff9fb6', '#43a047', '#ef7d1a', '#eceff1'];
  ctx.fillStyle = leafColors[si];
  for (const [dx, dy, r] of [[0, -48, 19], [-15, -38, 14], [15, -38, 14], [0, -34, 15]]) {
    ctx.beginPath(); ctx.arc(tx + dx, ty + dy, r, 0, Math.PI * 2); ctx.fill();
  }
  if (si === 0) { ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(tx - 14 + hash01(i) * 30, ty - 58 + hash01(i + 9) * 24, 2.4, 0, Math.PI * 2); ctx.fill(); } }
  if (si === 1) { ctx.fillStyle = '#e63946'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(tx - 12 + hash01(i + 4) * 26, ty - 52 + hash01(i + 12) * 22, 2.6, 0, Math.PI * 2); ctx.fill(); } }
  // Ground below the sky band; the calendar panel sits on top of it
  ctx.fillStyle = season.ground;
  rr(ctx, g.x, g.y + LAYOUT.skyH - 4, g.w, g.h - LAYOUT.skyH + 4, 12); ctx.fill();
  // Flower border along the foot of the garden, below the greenhouse
  for (let i = 0; i < 16; i++) {
    const fx = g.x + 20 + i * 42, fy = g.y + g.h - 14;
    ctx.strokeStyle = si === 3 ? '#90a4ae' : '#3f9e4d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, fy + 7); ctx.lineTo(fx, fy + 1); ctx.stroke();
    ctx.fillStyle = ['#ef476f', '#ffd166', '#ffffff', '#c77dff'][i % 4];
    ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Stepping stones from the beds toward the well
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(g.x + g.w - 150 + i * 30, LAYOUT.ghY + 52 + (i % 2) * 12, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function leafShape(ctx, x, y, len, wid, angle, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, len, wid, angle, 0, Math.PI * 2);
  ctx.fill();
}

function fruitBall(ctx, x, y, rad, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(x - rad * 0.35, y - rad * 0.35, rad * 0.32, 0, Math.PI * 2); ctx.fill();
}

function sparkleStar(ctx, x, y, size, alpha) {
  ctx.fillStyle = `rgba(255,214,64,${alpha})`;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x, y, x + size, y);
  ctx.quadraticCurveTo(x, y, x, y + size);
  ctx.quadraticCurveTo(x, y, x - size, y);
  ctx.quadraticCurveTo(x, y, x, y - size);
  ctx.fill();
}

function stemTo(ctx, x0, y0, x1, y1, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width || 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2, x1, y1);
  ctx.stroke();
}

function drawPlant(ctx, bed, r, t) {
  const crop = cropById(bed.cropId);
  const stage = stageOf(bed);
  const cx = r.x + r.w / 2, base = r.y + r.h - 13;
  const sway = Math.sin(t / 600 + bed.index * 1.7) * 2;
  const leaf = crop.leaf;
  const fruit = crop.color;

  // Soft shadow pooling under every plant
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath();
  ctx.ellipse(cx, base + 4, stage === 3 ? 30 : 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (stage === 0) {
    // Three soil mounds, each with a tinted seed and a first green nub
    for (const dx of [-17, 0, 17]) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(cx + dx, base - 1, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      fruitBall(ctx, cx + dx, base - 4, 3.4, fruit);
      stemTo(ctx, cx + dx, base - 5, cx + dx + sway * 0.4, base - 11, leaf, 2);
    }
    text(ctx, 'seed', cx, r.y + 15, 10.5, '#ffe0b2', 'center', true);
  } else if (stage === 1) {
    // Sprout: one stem, two leaves shaped by the crop family
    stemTo(ctx, cx, base, cx + sway, base - 22, leaf, 3);
    if (crop.id === 'wheat' || crop.id === 'corn') {
      leafShape(ctx, cx + sway - 6, base - 25, 11, 3, -0.9, leaf);
      leafShape(ctx, cx + sway + 6, base - 25, 11, 3, 0.9, leaf);
      leafShape(ctx, cx + sway, base - 29, 9, 2.6, 0.1, leaf);
    } else if (crop.id === 'pumpkin' || crop.id === 'melon') {
      leafShape(ctx, cx + sway - 9, base - 24, 11, 8, -0.4, leaf);
      leafShape(ctx, cx + sway + 9, base - 24, 11, 8, 0.4, leaf);
    } else if (crop.id === 'carrot') {
      for (const a of [-0.7, -0.25, 0.25, 0.7]) leafShape(ctx, cx + sway + Math.sin(a) * 9, base - 26, 9, 2.4, a, leaf);
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(cx, base - 2, 5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      leafShape(ctx, cx + sway - 8, base - 24, 9.5, 5, -0.6, leaf);
      leafShape(ctx, cx + sway + 8, base - 24, 9.5, 5, 0.6, leaf);
      leafShape(ctx, cx + sway, base - 28, 7, 4, 0, leaf);
    }
  } else if (stage === 2) {
    // Young plant: foliage already hints at the adult silhouette
    const tops = [-15, 0, 15];
    const bladeCrop = crop.id === 'wheat' || crop.id === 'corn';
    const broadCrop = crop.id === 'pumpkin' || crop.id === 'melon' || crop.id === 'potato';
    for (const dx of tops) {
      stemTo(ctx, cx + dx * 0.35, base, cx + dx + sway, base - 34, leaf, 3);
      if (crop.id === 'carrot') {
        for (const a of [-0.8, -0.3, 0.3, 0.8]) leafShape(ctx, cx + dx + sway + Math.sin(a) * 8, base - 37, 10, 2.2, a, leaf);
      } else if (bladeCrop) {
        leafShape(ctx, cx + dx + sway - 7, base - 36, 12, 2.8, -0.85, leaf);
        leafShape(ctx, cx + dx + sway + 7, base - 38, 12, 2.8, 0.85, leaf);
        leafShape(ctx, cx + dx + sway, base - 42, 10, 2.6, 0.08, leaf);
      } else if (broadCrop) {
        leafShape(ctx, cx + dx + sway - 7, base - 34, 11, 8, -0.35, leaf);
        leafShape(ctx, cx + dx + sway + 7, base - 36, 11, 8, 0.35, leaf);
        leafShape(ctx, cx + dx + sway, base - 40, 9, 7, 0, leaf);
      } else {
        leafShape(ctx, cx + dx + sway - 7, base - 34, 9.5, 5.5, -0.55, leaf);
        leafShape(ctx, cx + dx + sway + 7, base - 36, 9.5, 5.5, 0.55, leaf);
        leafShape(ctx, cx + dx + sway, base - 40, 7.5, 4.6, 0, leaf);
      }
    }
    if (crop.id === 'carrot') {
      for (const dx of tops) { ctx.fillStyle = fruit; ctx.beginPath(); ctx.ellipse(cx + dx, base - 3, 6, 3, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (crop.id === 'wheat') {
      for (const dx of tops) { ctx.fillStyle = fruit; ctx.beginPath(); ctx.ellipse(cx + dx + sway, base - 44, 3.4, 7, 0.15, 0, Math.PI * 2); ctx.fill(); }
    } else if (crop.id === 'pumpkin' || crop.id === 'melon') {
      fruitBall(ctx, cx + 14, base - 8, 8, fruit);
      leafShape(ctx, cx - 16, base - 16, 13, 8, -0.3, leaf);
    } else if (crop.id === 'potato') {
      fruitBall(ctx, cx - 10, base - 4, 5.5, fruit);
      fruitBall(ctx, cx + 11, base - 3, 4.6, fruit);
    } else {
      fruitBall(ctx, cx + sway, base - 33, 4.6, fruit);
      fruitBall(ctx, cx - 15 + sway, base - 29, 3.6, fruit);
    }
  } else {
    // Mature: each crop gets its own silhouette, then the gold READY ring
    if (crop.id === 'wheat') {
      for (const dx of [-19, -7, 5, 17]) {
        stemTo(ctx, cx + dx * 0.4, base, cx + dx + sway, base - 52, '#c9a227', 2.6);
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = fruit;
          ctx.beginPath(); ctx.ellipse(cx + dx + sway + (k % 2 ? 3 : -3), base - 50 + k * 6, 3.6, 5.4, k % 2 ? 0.5 : -0.5, 0, Math.PI * 2); ctx.fill();
        }
        leafShape(ctx, cx + dx * 0.5, base - 20, 11, 2.6, dx > 0 ? 0.8 : -0.8, leaf);
      }
    } else if (crop.id === 'carrot') {
      for (const dx of [-17, 0, 17]) {
        for (const a of [-0.65, -0.2, 0.2, 0.65]) leafShape(ctx, cx + dx + sway + Math.sin(a) * 10, base - 30, 13, 2.8, a, leaf);
        ctx.fillStyle = fruit;
        ctx.beginPath();
        ctx.moveTo(cx + dx - 7, base - 6);
        ctx.lineTo(cx + dx + 7, base - 6);
        ctx.lineTo(cx + dx, base + 3);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(120,50,10,0.5)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(cx + dx - 4, base - 2); ctx.lineTo(cx + dx + 4, base - 2); ctx.stroke();
      }
    } else if (crop.id === 'tomato') {
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, base); ctx.lineTo(cx + sway, base - 50); ctx.stroke();
      for (const [dx, dy] of [[-16, -38], [14, -42], [0, -50], [-8, -26], [12, -24]]) leafShape(ctx, cx + dx + sway, base + dy, 12, 7, dx > 0 ? 0.4 : -0.4, leaf);
      fruitBall(ctx, cx - 14 + sway, base - 32, 8.5, fruit);
      fruitBall(ctx, cx + 13 + sway, base - 36, 9.5, fruit);
      fruitBall(ctx, cx + sway, base - 44, 8, fruit);
      fruitBall(ctx, cx + 4 + sway, base - 22, 6.5, '#ff8a65');
    } else if (crop.id === 'potato') {
      for (const [dx, dy] of [[-17, -30], [0, -40], [17, -30], [-9, -20], [10, -20]]) leafShape(ctx, cx + dx + sway, base + dy, 12, 7.5, dx > 0 ? 0.35 : -0.35, leaf);
      for (const dx of [-14, 0, 14]) stemTo(ctx, cx + dx * 0.35, base, cx + dx + sway, base - 26, leaf, 3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx - 6 + sway, base - 38, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 9 + sway, base - 33, 3.2, 0, Math.PI * 2); ctx.fill();
      fruitBall(ctx, cx - 15, base - 5, 8, fruit);
      fruitBall(ctx, cx + 2, base - 3, 9, fruit);
      fruitBall(ctx, cx + 17, base - 5, 7, fruit);
    } else if (crop.id === 'corn') {
      stemTo(ctx, cx, base, cx + sway, base - 58, leaf, 4);
      for (const [dx, dy, a] of [[-14, -26, -0.9], [14, -32, 0.9], [-13, -42, -0.7], [13, -48, 0.7]]) leafShape(ctx, cx + dx + sway, base + dy, 15, 3.6, a, leaf);
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(cx + 9 + sway, base - 36, 6, 13, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(160,110,0,0.55)'; ctx.lineWidth = 1.2;
      for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(cx + 5 + sway, base - 36 + k * 4.6); ctx.lineTo(cx + 13 + sway, base - 36 + k * 4.6); ctx.stroke(); }
      leafShape(ctx, cx + 4 + sway, base - 26, 9, 3.4, 0.9, leaf);
      ctx.strokeStyle = '#d7a86e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx + sway, base - 58); ctx.lineTo(cx + sway - 4, base - 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + sway, base - 58); ctx.lineTo(cx + sway + 4, base - 64); ctx.stroke();
    } else if (crop.id === 'strawberry') {
      for (const [dx, dy] of [[-17, -24], [0, -32], [17, -24], [-9, -14], [10, -14]]) leafShape(ctx, cx + dx + sway, base + dy, 11, 6.5, dx > 0 ? 0.4 : -0.4, leaf);
      ctx.fillStyle = '#ffffff';
      for (const [dx, dy] of [[-12, -30], [13, -28], [0, -20]]) { ctx.beginPath(); ctx.arc(cx + dx + sway, base + dy, 3.4, 0, Math.PI * 2); ctx.fill(); }
      for (const [dx, dy] of [[-15, -16], [0, -24], [15, -16], [-5, -10], [8, -9]]) {
        ctx.fillStyle = fruit;
        ctx.beginPath();
        ctx.moveTo(cx + dx + sway - 5, base + dy - 4);
        ctx.quadraticCurveTo(cx + dx + sway, base + dy + 7, cx + dx + sway + 5, base + dy - 4);
        ctx.quadraticCurveTo(cx + dx + sway, base + dy - 8, cx + dx + sway - 5, base + dy - 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.arc(cx + dx + sway - 1.6, base + dy - 2, 1.1, 0, Math.PI * 2); ctx.fill();
      }
    } else if (crop.id === 'pumpkin') {
      ctx.strokeStyle = leaf; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 24, base - 6); ctx.quadraticCurveTo(cx, base - 16, cx + 24, base - 8); ctx.stroke();
      leafShape(ctx, cx - 20 + sway, base - 26, 15, 10, -0.35, leaf);
      leafShape(ctx, cx + 20 + sway, base - 30, 14, 9, 0.35, leaf);
      leafShape(ctx, cx + sway, base - 38, 13, 8.5, 0, leaf);
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(cx + sway, base - 13, 17, 12.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(150,70,10,0.55)'; ctx.lineWidth = 1.6;
      for (const k of [-9, -4.5, 0, 4.5, 9]) { ctx.beginPath(); ctx.ellipse(cx + sway + k * 0.55, base - 13, Math.max(2, 12 - Math.abs(k)), 11.5, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.strokeStyle = '#6a994e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + sway, base - 24); ctx.quadraticCurveTo(cx + sway + 5, base - 30, cx + sway + 9, base - 27); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(cx + sway - 6, base - 18, 5, 3.4, -0.4, 0, Math.PI * 2); ctx.fill();
    } else {
      // Melon: striped oval resting on its vine
      ctx.strokeStyle = leaf; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 25, base - 5); ctx.quadraticCurveTo(cx - 4, base - 15, cx + 22, base - 7); ctx.stroke();
      leafShape(ctx, cx - 18 + sway, base - 24, 14, 9, -0.35, leaf);
      leafShape(ctx, cx + 18 + sway, base - 28, 13, 8.5, 0.35, leaf);
      leafShape(ctx, cx + sway, base - 34, 12, 8, 0, leaf);
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(cx + 2 + sway, base - 11, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,90,40,0.6)'; ctx.lineWidth = 1.8;
      for (const k of [-8, -3, 2, 7]) { ctx.beginPath(); ctx.moveTo(cx + 2 + sway + k, base - 20); ctx.quadraticCurveTo(cx + 2 + sway + k * 1.25, base - 11, cx + 2 + sway + k, base - 2.5); ctx.stroke(); }
      ctx.strokeStyle = '#386641'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx + 10 + sway, base - 20); ctx.quadraticCurveTo(cx + 16 + sway, base - 25, cx + 19 + sway, base - 21); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.ellipse(cx - 4 + sway, base - 16, 5.5, 3, -0.35, 0, Math.PI * 2); ctx.fill();
    }

    const stars = starsOf(bed);
    // Gold ring hugging the bed marks a harvest-ready crop
    ctx.strokeStyle = stars === 3 ? '#f9a825' : '#d7a86e';
    ctx.lineWidth = 2.6;
    rr(ctx, r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7, 7); ctx.stroke();
    // READY pill with the star rating, tucked along the top edge
    const pillW = 62;
    ctx.fillStyle = stars === 3 ? '#f9a825' : '#6d4c2f';
    rr(ctx, cx - pillW / 2 + 5, r.y + 5, pillW, 15, 7.5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, `${'★'.repeat(stars)} READY`, cx + 5, r.y + 12.5, 9.5, stars === 3 ? '#4e2600' : '#ffffff', 'center', true);
    // Sparkles: gentle on any ready crop, a small shower on 3-star ones
    const sparkleCount = stars === 3 ? 5 : 2;
    for (let i = 0; i < sparkleCount; i++) {
      const sx = cx - 24 + hash01(bed.index * 13 + i * 7) * 48 + Math.sin(t / 340 + i * 1.9) * 2.5;
      const sy = base - 18 - hash01(bed.index * 5 + i * 11) * 34 + Math.cos(t / 300 + i) * 2;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t / 280 + i * 2.3 + bed.index));
      sparkleStar(ctx, sx, sy, 3.4 + tw * 2.6, 0.35 + tw * 0.6);
    }
  }
  if (bed.pests) {
    ctx.fillStyle = 'rgba(198,40,40,0.94)';
    ctx.beginPath(); ctx.arc(r.x + 12, r.y + 12, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, '🐛', r.x + 12, r.y + 12.5, 11, '#ffffff', 'center');
    ctx.fillStyle = '#c62828';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx - 18 + hash01(bed.index * 9 + i) * 36, base - 30 - hash01(i + bed.index) * 14, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  if (bed.fertilized) text(ctx, '🌿', r.x + r.w - 13, r.y + 14, 13, '#2e7d32', 'center');
}

function drawBeds(ctx, state, t) {
  const soilColors = ['#c49a68', '#8a5a33', '#5f3d22'];
  const season = seasonOfDay(state.day);
  for (const bed of state.beds) {
    const r = bedRect(bed.index);
    const locked = bed.greenhouse && !state.upgrades.greenhouse;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    rr(ctx, r.x + 2, r.y + 4, r.w, r.h, 9); ctx.fill();
    ctx.fillStyle = locked ? '#b0bec5' : soilColors[bed.moisture];
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = bed.index === state.cursorBed ? '#ffeb3b' : 'rgba(62,39,35,0.55)';
    ctx.lineWidth = bed.index === state.cursorBed ? 3 : 1.4;
    ctx.stroke();
    // Soil rows
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 2;
    for (let i = 1; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(r.x + 8, r.y + i * 26); ctx.lineTo(r.x + r.w - 8, r.y + i * 26); ctx.stroke(); }
    if (locked) {
      ctx.strokeStyle = 'rgba(120,150,170,0.65)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r.x + r.w / 3, r.y + 6); ctx.lineTo(r.x + r.w / 3, r.y + r.h - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r.x + (2 * r.w) / 3, r.y + 6); ctx.lineTo(r.x + (2 * r.w) / 3, r.y + r.h - 6); ctx.stroke();
      text(ctx, '🔒', r.x + r.w / 2, r.y + r.h / 2 - 12, 20, '#455a64', 'center');
      text(ctx, 'Greenhouse', r.x + r.w / 2, r.y + r.h / 2 + 10, 11, '#455a64', 'center', true);
      text(ctx, 'unlock 120c', r.x + r.w / 2, r.y + r.h / 2 + 24, 9.5, '#607d8b', 'center');
    } else {
      if (bed.cropId) drawPlant(ctx, bed, r, t);
      else text(ctx, '· · ·', r.x + r.w / 2, r.y + r.h / 2, 15, 'rgba(255,255,255,0.55)', 'center');
      if (bed.moisture === 2) text(ctx, '💧', r.x + 13, r.y + r.h - 13, 13, '#bfe9ff', 'center');
      if (bed.moisture === 0 && bed.cropId) text(ctx, 'dry!', r.x + r.w - 20, r.y + r.h - 12, 11, '#ffe0b2', 'center', true);
      if (!bed.greenhouse && season === 3 && (state.weather === 'frost' || state.weather === 'snow')) {
        ctx.fillStyle = 'rgba(220,240,255,0.45)'; rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
        text(ctx, '❄', r.x + r.w / 2, r.y + 14, 13, '#e3f2fd', 'center');
      }
    }
    hit('bed', r.x, r.y, r.w, r.h, bed.index);
  }
  // Open greenhouse: glass frame, mullions, lamps and a name pill on the rim.
  // The lamp glow turns up in winter so the house reads warm against snow.
  if (state.upgrades.greenhouse) {
    const r0 = bedRect(24);
    const gw = 4 * (LAYOUT.bedW + LAYOUT.gap) + 8;
    const fx = r0.x - 8, fy = r0.y - 16, fh = LAYOUT.bedH + 24;
    const glowStrength = season === 3 ? 0.42 : 0.16;
    const glow = ctx.createRadialGradient(fx + gw / 2, fy + 40, 10, fx + gw / 2, fy + 40, gw / 1.6);
    glow.addColorStop(0, `rgba(255,214,120,${glowStrength})`);
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    rr(ctx, fx, fy, gw, fh, 14); ctx.fill();
    ctx.fillStyle = 'rgba(190,235,255,0.13)';
    rr(ctx, fx, fy, gw, fh, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(225,245,255,0.95)'; ctx.lineWidth = 3;
    rr(ctx, fx, fy, gw, fh, 14); ctx.stroke();
    ctx.strokeStyle = 'rgba(225,245,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      const mx = fx + (gw / 4) * i;
      ctx.beginPath(); ctx.moveTo(mx, fy + 5); ctx.lineTo(mx, fy + fh - 5); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(fx + 6, fy + 16); ctx.lineTo(fx + gw - 6, fy + 16); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(r0.x + 50 + i * 104, fy + 8, 3.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(38,70,60,0.92)';
    rr(ctx, fx + gw / 2 - 96, fy - 9, 192, 18, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, '🏡 Greenhouse — frost-proof', fx + gw / 2, fy, 11.5, '#e1f5fe', 'center', true);
  }
  // Well
  const w = LAYOUT.well;
  ctx.fillStyle = '#78909c'; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(w.x, w.y, w.r - 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8d6e63'; ctx.fillRect(w.x - 26, w.y - w.r - 14, 52, 8);
  text(ctx, '⛲ Well', w.x, w.y + w.r + 12, 12, '#263238', 'center', true);
  text(ctx, 'click: refill', w.x, w.y + w.r + 26, 10, '#37474f', 'center');
  hit('well', w.x - w.r, w.y - w.r, w.r * 2, w.r * 2);
  // Scarecrow
  if (state.upgrades.scarecrow) {
    const sx = LAYOUT.bedX - 2, sy = 300;
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, sy + 40); ctx.lineTo(sx, sy - 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 16, sy - 8); ctx.lineTo(sx + 16, sy - 8); ctx.stroke();
    ctx.fillStyle = '#ffb74d'; ctx.beginPath(); ctx.arc(sx, sy - 34, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8d6e63'; ctx.fillRect(sx - 14, sy - 46, 28, 5);
  }
  // Sprinkler
  if (state.upgrades.sprinkler) {
    const row = state.day % 4;
    const r = bedRect(row * 6);
    text(ctx, '💦', r.x - 12, r.y + r.h / 2, 18, '#4fc3f7', 'center');
  }
}

function drawWateringCan(ctx, hx, hy, facing, t, pouring) {
  const dir = facing >= 0 ? 1 : -1;
  const tilt = pouring ? dir * 0.22 : 0;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  // Can body with a lighter belly band
  ctx.fillStyle = '#26a6b8';
  rr(ctx, -11, -9, 22, 19, 5); ctx.fill();
  ctx.fillStyle = '#7fd4e0';
  rr(ctx, -11, -2, 22, 5, 2); ctx.fill();
  ctx.strokeStyle = '#17707e'; ctx.lineWidth = 1.6;
  rr(ctx, -11, -9, 22, 19, 5); ctx.stroke();
  // Top handle arching over the body
  ctx.strokeStyle = '#17707e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -9, 8, Math.PI, 0); ctx.stroke();
  // Long spout reaching toward the plant, rose head at the tip
  ctx.strokeStyle = '#26a6b8'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(dir * 9, 2);
  ctx.lineTo(dir * 26, -5);
  ctx.stroke();
  ctx.fillStyle = '#ffd54f';
  ctx.beginPath(); ctx.ellipse(dir * 29, -6, 5.5, 3.6, dir * -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (pouring) {
    // Droplets raining from the rose onto the soil
    const tipX = hx + dir * 30, tipY = hy - 8;
    ctx.fillStyle = '#4fc3f7';
    for (let i = 0; i < 6; i++) {
      const fall = ((t / 14 + i * 9) % 26);
      const dx = tipX + dir * (2 + (i % 3) * 3.4) + Math.sin(i * 2.2) * 1.6;
      ctx.beginPath(); ctx.arc(dx, tipY + 4 + fall, 2.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(140,220,255,0.75)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(tipX, tipY + 2); ctx.lineTo(tipX + dir * 7, tipY + 18); ctx.stroke();
  }
}

function drawBasket(ctx, hx, hy, t) {
  ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy - 6, 11, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#c98a3d';
  ctx.beginPath();
  ctx.moveTo(hx - 14, hy - 6);
  ctx.lineTo(hx + 14, hy - 6);
  ctx.lineTo(hx + 10, hy + 10);
  ctx.lineTo(hx - 10, hy + 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,65,20,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(hx - 12.5, hy); ctx.lineTo(hx + 12.5, hy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx - 11, hy + 6); ctx.lineTo(hx + 11, hy + 6); ctx.stroke();
  // Just-picked produce peeking over the rim
  fruitBall(ctx, hx - 7, hy - 8, 5, '#e63946');
  fruitBall(ctx, hx + 1, hy - 10, 5.4, '#f4842b');
  fruitBall(ctx, hx + 8, hy - 8, 4.6, '#ffd23f');
  leafShape(ctx, hx + 3, hy - 14, 6, 3, 0.5, '#43a047');
  const swayLift = Math.sin(t / 500) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.ellipse(hx, hy + 12 + swayLift, 11, 2.6, 0, 0, Math.PI * 2); ctx.fill();
}

function drawSprayBottle(ctx, hx, hy, facing, t, spraying) {
  const dir = facing >= 0 ? 1 : -1;
  ctx.fillStyle = '#aed581';
  rr(ctx, hx - 6, hy - 2, 12, 16, 4); ctx.fill();
  ctx.strokeStyle = '#558b2f'; ctx.lineWidth = 1.6;
  rr(ctx, hx - 6, hy - 2, 12, 16, 4); ctx.stroke();
  ctx.fillStyle = '#558b2f';
  ctx.fillRect(hx - 2.5, hy - 9, 5, 7);
  ctx.beginPath();
  ctx.moveTo(hx, hy - 9);
  ctx.lineTo(hx + dir * 13, hy - 11);
  ctx.lineTo(hx + dir * 13, hy - 6);
  ctx.lineTo(hx, hy - 5);
  ctx.closePath(); ctx.fill();
  if (spraying) {
    ctx.fillStyle = 'rgba(200,255,176,0.85)';
    for (let i = 0; i < 7; i++) {
      const reach = 14 + ((t / 16 + i * 7) % 20);
      const spread = Math.sin(i * 2.6) * reach * 0.22;
      ctx.beginPath(); ctx.arc(hx + dir * reach, hy - 8 + spread * 0.4 + reach * 0.12, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawAvatar(ctx, state, t) {
  const a = state.avatar;
  const walking = Math.abs(a.tx - a.x) + Math.abs(a.ty - a.y) > 3;
  const bob = walking ? Math.abs(Math.sin(t / 90)) * 3.4 : Math.sin(t / 500) * 1.1;
  const acting = a.actionT > 0;
  const toolKind = acting && a.action ? a.action : state.selected.kind;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(a.x, a.y + 26, 19, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  // Boots and legs in denim overalls
  ctx.strokeStyle = '#2f4a73'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  const step = walking ? Math.sin(t / 90) * 9 : 0;
  ctx.beginPath(); ctx.moveTo(a.x - 6, a.y + 9 - bob); ctx.lineTo(a.x - 6 + step, a.y + 24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(a.x + 6, a.y + 9 - bob); ctx.lineTo(a.x + 6 - step, a.y + 24); ctx.stroke();
  ctx.fillStyle = '#5d4037';
  ctx.beginPath(); ctx.ellipse(a.x - 6 + step, a.y + 26, 6, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(a.x + 6 - step, a.y + 26, 6, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  // Shirt, overall bib and belt
  ctx.fillStyle = '#ef7d1a'; rr(ctx, a.x - 14, a.y - 16 - bob, 28, 16, 7); ctx.fill();
  ctx.fillStyle = '#3f6db3'; rr(ctx, a.x - 12, a.y - 8 - bob, 24, 20, 6); ctx.fill();
  ctx.fillStyle = '#ffd54f'; rr(ctx, a.x - 12, a.y + 2 - bob, 24, 4.5, 2); ctx.fill();
  ctx.fillStyle = '#ffec8b';
  ctx.beginPath(); ctx.arc(a.x - 7, a.y - 4 - bob, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(a.x + 7, a.y - 4 - bob, 2, 0, Math.PI * 2); ctx.fill();
  // Back arm swinging, front arm reaching for the tool
  ctx.strokeStyle = '#ef7d1a'; ctx.lineWidth = 5.5;
  const swing = walking ? Math.sin(t / 90) * 5 : 0;
  ctx.beginPath(); ctx.moveTo(a.x - 13 * a.facing, a.y - 10 - bob); ctx.lineTo(a.x - 18 * a.facing + swing, a.y + 4 - bob); ctx.stroke();
  const handX = a.x + 21 * a.facing;
  const handY = a.y - 4 - bob + (acting ? Math.sin(t / 160) * 1.6 : 0);
  ctx.beginPath(); ctx.moveTo(a.x + 12 * a.facing, a.y - 10 - bob); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.fillStyle = '#ffcc99';
  ctx.beginPath(); ctx.arc(handX, handY, 4, 0, Math.PI * 2); ctx.fill();
  // Head with a smile under a wide straw hat
  ctx.fillStyle = '#ffcc99'; ctx.beginPath(); ctx.arc(a.x, a.y - 27 - bob, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#37474f';
  ctx.beginPath(); ctx.arc(a.x - 4 + a.facing * 1.6, a.y - 28 - bob, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(a.x + 4.4 + a.facing * 1.6, a.y - 28 - bob, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(a.x + a.facing * 1.6, a.y - 23.5 - bob, 4.2, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = '#f9a825'; ctx.beginPath(); ctx.ellipse(a.x, a.y - 36 - bob, 19, 5.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbc02d'; ctx.beginPath(); ctx.arc(a.x, a.y - 38 - bob, 10.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#e65100'; ctx.fillRect(a.x - 10.5, a.y - 39 - bob, 21, 3.4);
  // The tool in hand follows the selected tool, animated while acting
  if (toolKind === 'water') {
    drawWateringCan(ctx, handX + 6 * a.facing, handY + 6, a.facing, t, acting);
  } else if (toolKind === 'harvest') {
    drawBasket(ctx, handX + 7 * a.facing, handY + 8, t);
  } else if (toolKind === 'spray') {
    drawSprayBottle(ctx, handX + 5 * a.facing, handY + 2, a.facing, t, acting);
  } else if (toolKind === 'fertilizer') {
    ctx.fillStyle = '#8d6e63';
    rr(ctx, handX - 7, handY - 4, 16, 18, 4); ctx.fill();
    leafShape(ctx, handX + 1, handY + 3, 6.5, 3.6, -0.4, '#7fbf3f');
    leafShape(ctx, handX + 3, handY + 7, 6, 3.2, 0.5, '#43a047');
  } else {
    ctx.fillStyle = '#a1887f';
    rr(ctx, handX - 6, handY - 3, 14, 16, 4); ctx.fill();
    stemTo(ctx, handX + 1, handY + 6, handX + 1, handY - 3, '#43a047', 2.4);
    leafShape(ctx, handX - 3, handY - 4, 5.5, 3, -0.6, '#66bb6a');
    leafShape(ctx, handX + 5, handY - 4, 5.5, 3, 0.6, '#66bb6a');
  }
}

// Butterflies and bees painted over the beds so they stay visible
function drawCritters(ctx, state, t) {
  if (seasonOfDay(state.day) > 2 || state.weather === 'rain' || state.weather === 'storm' || state.weather === 'snow') return;
  const g = LAYOUT.garden;
  // Hover in the cross-gaps between beds so wings never cover READY pills
  const gapSpots = [[382, 310], [590, 402], [798, 494]];
  for (let i = 0; i < 3; i++) {
    const bx = gapSpots[i][0] + Math.sin(t / 840 + i * 2.1) * 11;
    const by = gapSpots[i][1] + Math.cos(t / 560 + i * 1.7) * 4;
    const flap = 0.3 + Math.abs(Math.sin(t / 95 + i * 2)) * 0.7;
    ctx.fillStyle = ['#ef476f', '#ffd166', '#c77dff'][i];
    ctx.beginPath(); ctx.ellipse(bx - 8 * flap, by - 3, 8.5 * flap, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + 8 * flap, by - 3, 8.5 * flap, 6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx - 6 * flap, by + 4, 6 * flap, 4.4, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + 6 * flap, by + 4, 6 * flap, 4.4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(bx - 8 * flap, by - 4, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bx + 8 * flap, by - 4, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#37474f';
    ctx.beginPath(); ctx.ellipse(bx, by, 2.2, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  const beeSpots = [[486, 310], [694, 494]];
  for (let i = 0; i < 2; i++) {
    const bx = beeSpots[i][0] + Math.sin(t / 480 + i * 3.1) * 9;
    const by = beeSpots[i][1] + Math.cos(t / 390 + i) * 3.5;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(bx - 4, by - 6, 5.5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + 4, by - 6, 5.5, 3, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.ellipse(bx, by, 7.5, 5.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx - 2.5, by - 5); ctx.lineTo(bx - 2.5, by + 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 2.5, by - 5); ctx.lineTo(bx + 2.5, by + 5); ctx.stroke();
  }
}

function drawParticles(ctx, state, t) {
  const g = LAYOUT.garden;
  // Weather particles across the garden
  if (state.weather === 'rain' || state.weather === 'storm') {
    ctx.strokeStyle = 'rgba(140,200,255,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const px = g.x + hash01(i * 3) * g.w;
      const py = g.y + ((hash01(i * 7) * g.h + t * 0.55) % g.h);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 3, py + 12); ctx.stroke();
    }
  }
  if (state.weather === 'snow' || seasonOfDay(state.day) === 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 60; i++) {
      const px = g.x + hash01(i * 5) * g.w + Math.sin(t / 700 + i) * 8;
      const py = g.y + ((hash01(i * 11) * g.h + t * 0.06) % g.h);
      ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (seasonOfDay(state.day) === 0 && state.weather !== 'rain') {
    ctx.fillStyle = 'rgba(255,183,213,0.9)';
    for (let i = 0; i < 22; i++) {
      const px = g.x + hash01(i * 9) * g.w + Math.sin(t / 800 + i * 2) * 12;
      const py = g.y + ((hash01(i * 4) * g.h + t * 0.04) % g.h);
      ctx.beginPath(); ctx.ellipse(px, py, 4, 2.4, t / 900 + i, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (seasonOfDay(state.day) === 2) {
    ctx.fillStyle = 'rgba(239,125,26,0.85)';
    for (let i = 0; i < 18; i++) {
      const px = g.x + hash01(i * 6) * g.w + Math.sin(t / 650 + i) * 10;
      const py = g.y + ((hash01(i * 8) * g.h + t * 0.05) % g.h);
      ctx.beginPath(); ctx.ellipse(px, py, 4.5, 2.6, t / 800 + i, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Action particles
  for (const p of state.particles) {
    const alpha = 1 - p.t / p.life;
    ctx.globalAlpha = Math.max(0, alpha);
    if (p.kind === 'drop') { ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); }
    else if (p.kind === 'spray') { ctx.fillStyle = '#c8ffb0'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  for (const p of state.popups) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / 70);
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const py = p.y - p.t * 0.5;
    const tw = ctx.measureText(p.text).width;
    ctx.fillStyle = 'rgba(38,50,30,0.88)';
    rr(ctx, p.x - tw / 2 - 9, py - 12, tw + 18, 24, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,235,170,0.9)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.x, py + 1);
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, state) {
  const season = SEASONS[seasonOfDay(state.day)];
  ctx.fillStyle = '#2e4a2a'; ctx.fillRect(0, 0, W, 58);
  text(ctx, '🌻 Four Seasons Garden', 14, 29, 21, '#fffde7', 'left', true);
  const lvl = levelOf(state.xp);
  const nextXp = LEVEL_XP[Math.min(lvl, LEVEL_XP.length - 1)];
  const prevXp = LEVEL_XP[lvl - 1];
  text(ctx, `${season.icon} Day ${state.day}/56 · ${season.name} ${dayInSeason(state.day)}/14`, 330, 20, 15, '#ffffff', 'left', true);
  const wNow = WEATHERS[state.weather];
  const fc = state.forecast.map((f) => WEATHERS[f].icon).join(' ');
  text(ctx, `${wNow.icon} ${wNow.name} · forecast ${fc}`, 330, 42, 13, '#c8e6c9', 'left');
  text(ctx, `🪙 ${state.coins} / ${COIN_TARGET}`, 640, 20, 17, '#ffe082', 'left', true);
  text(ctx, `Score ${gardenScore(state)}`, 640, 42, 13, '#fff3e0', 'left');
  text(ctx, `⭐ Lv ${lvl}`, 790, 20, 15, '#ffffff', 'left', true);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(ctx, 790, 36, 110, 9, 4); ctx.fill();
  ctx.fillStyle = '#ffd54f';
  const frac = nextXp > prevXp ? (state.xp - prevXp) / (nextXp - prevXp) : 1;
  rr(ctx, 790, 36, 110 * Math.min(1, frac), 9, 4); ctx.fill();
  button(ctx, 'help', 950, 10, 92, 38, '❓ Help', { size: 14 });
  button(ctx, 'pause', 1050, 10, 92, 38, state.screen === 'pause' ? '▶ Play' : '⏸ Pause', { size: 14 });
  button(ctx, 'mute', 1150, 10, 118, 38, state.muted ? '🔇 Muted' : '🔊 Sound', { size: 14 });
}

function drawLeftPanel(ctx, state) {
  const L = LAYOUT.left;
  panel(ctx, L.x, L.y, L.w, L.h);
  text(ctx, '🧰 Tools', L.x + 12, L.y + 20, 16, '#3e2723', 'left', true);
  const tools = [
    { kind: 'water', label: `🚿 Water (${state.bucket})`, key: '1' },
    { kind: 'harvest', label: '🧺 Harvest', key: '2' },
    { kind: 'spray', label: `🧴 Spray (${state.spray})`, key: '3' },
    { kind: 'fertilizer', label: `🌿 Fert. (${state.fertilizer})`, key: '4' },
  ];
  tools.forEach((tool, i) => {
    const x = L.x + 10 + (i % 2) * 112, y = L.y + 36 + Math.floor(i / 2) * 46;
    button(ctx, 'tool', x, y, 106, 40, tool.label, { size: 12.5, active: state.selected.kind === tool.kind, data: tool.kind });
  });
  // Bucket meter
  text(ctx, `🪣 Bucket ${state.bucket}/${state.bucketMax}`, L.x + 12, L.y + 140, 13, '#37474f', 'left', true);
  ctx.fillStyle = '#eceff1'; rr(ctx, L.x + 12, L.y + 150, L.w - 24, 11, 5); ctx.fill();
  ctx.fillStyle = '#29b6f6'; rr(ctx, L.x + 12, L.y + 150, (L.w - 24) * (state.bucket / state.bucketMax), 11, 5); ctx.fill();

  text(ctx, '🌱 Seeds (+ = buy)', L.x + 12, L.y + 182, 14, '#3e2723', 'left', true);
  const lvl = levelOf(state.xp);
  CROPS.forEach((crop, i) => {
    const x = L.x + 10 + (i % 2) * 112, y = L.y + 196 + Math.floor(i / 2) * 74;
    const locked = lvl < crop.unlockLevel;
    const active = state.selected.kind === 'seed' && state.selected.cropId === crop.id;
    ctx.fillStyle = locked ? '#eceff1' : active ? '#fff9c4' : '#ffffff';
    rr(ctx, x, y, 106, 68, 9); ctx.fill();
    ctx.strokeStyle = active ? '#e65100' : 'rgba(60,40,20,0.3)'; ctx.lineWidth = active ? 2.5 : 1.2; ctx.stroke();
    text(ctx, `${crop.icon} ${crop.name}`, x + 8, y + 15, 13, locked ? '#90a4ae' : '#263238', 'left', true);
    text(ctx, locked ? `🔒 level ${crop.unlockLevel}` : `have ×${state.seeds[crop.id] || 0}`, x + 8, y + 34, 12, '#546e7a', 'left');
    text(ctx, `${crop.days}d · ${SEASONS[crop.fav].icon}`, x + 8, y + 52, 11.5, '#78909c', 'left');
    if (!locked) {
      ctx.fillStyle = '#ffe082'; rr(ctx, x + 68, y + 38, 32, 22, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,20,0.35)'; ctx.stroke();
      text(ctx, `+${crop.seed}c`, x + 84, y + 49, 11, '#5d4037', 'center', true);
      hit('buySeed', x + 68, y + 38, 32, 22, crop.id);
      hit('selectSeed', x, y, 66, 68, crop.id);
    }
  });

  const by = L.y + 196 + 4 * 74 + 8;
  text(ctx, `🧺 Basket: ${basketTotal(state)} item(s)`, L.x + 12, by + 8, 14, '#3e2723', 'left', true);
  const basketLines = CROPS.filter((c) => basketCount(state, c.id) > 0)
    .map((c) => `${c.icon}×${basketCount(state, c.id)}`).join('  ');
  text(ctx, basketLines || 'empty — harvest mature crops', L.x + 12, by + 28, 12.5, '#546e7a', 'left');
  button(ctx, 'sell', L.x + 10, by + 42, L.w - 20, 42, '💰 Sell Basket at Market', { size: 14.5, fill: '#c8e6c9' });
  text(ctx, 'Keys: 1-4 tools · 5-8 seeds · WASD move', L.x + 12, by + 98, 11, '#78909c', 'left');
  text(ctx, 'Enter = End Day · H = Help · P = Pause', L.x + 12, by + 114, 11, '#78909c', 'left');
}

function drawRightPanel(ctx, state) {
  const R = LAYOUT.right;
  panel(ctx, R.x, R.y, R.w, R.h);
  // Market
  text(ctx, '📈 Market — prices move daily', R.x + 12, R.y + 20, 15.5, '#3e2723', 'left', true);
  // Sparkline focus: the picked seed, else a deliverable order's crop,
  // else whichever price climbed most across its 7-day history
  let selCrop = CROPS[2];
  if (state.selected.kind === 'seed') {
    selCrop = cropById(state.selected.cropId);
  } else {
    const readyOrder = state.orders.find((o) => basketCount(state, o.cropId) >= o.qty);
    if (readyOrder) {
      selCrop = cropById(readyOrder.cropId);
    } else {
      let bestGain = -Infinity;
      for (const c of CROPS) {
        const h = state.priceHistory[c.id];
        const gain = h.length > 1 && h[0] > 0 ? (h[h.length - 1] - h[0]) / h[0] : 0;
        if (gain > bestGain) { bestGain = gain; selCrop = c; }
      }
    }
  }
  text(ctx, `${selCrop.icon} ${selCrop.name} 7-day price`, R.x + 12, R.y + 42, 12.5, '#546e7a', 'left', true);
  const hist = state.priceHistory[selCrop.id];
  const sx = R.x + 12, sy = R.y + 52, sw = 150, sh = 44;
  ctx.fillStyle = '#f1f8e9'; rr(ctx, sx, sy, sw, sh, 7); ctx.fill();
  const min = Math.min(...hist), max = Math.max(...hist);
  ctx.strokeStyle = '#43a047'; ctx.lineWidth = 2.4; ctx.beginPath();
  hist.forEach((p, i) => {
    const px = sx + 8 + (i / Math.max(1, hist.length - 1)) * (sw - 16);
    const py = sy + sh - 7 - ((p - min) / Math.max(1, max - min)) * (sh - 14);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.fillStyle = '#2e7d32';
  hist.forEach((p, i) => {
    const px = sx + 8 + (i / Math.max(1, hist.length - 1)) * (sw - 16);
    const py = sy + sh - 7 - ((p - min) / Math.max(1, max - min)) * (sh - 14);
    ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
  });
  text(ctx, `today ${state.prices[selCrop.id]}c`, sx + sw + 10, sy + 14, 13, '#2e7d32', 'left', true);
  text(ctx, '3★ sells ×2', sx + sw + 10, sy + 32, 11.5, '#78909c', 'left');
  // Price list two columns
  CROPS.forEach((crop, i) => {
    const x = R.x + 12 + (i % 2) * 166, y = R.y + 110 + Math.floor(i / 2) * 19;
    const h = state.priceHistory[crop.id];
    const arrow = h.length > 1 ? (h[h.length - 1] > h[h.length - 2] ? '▲' : h[h.length - 1] < h[h.length - 2] ? '▼' : '·') : '·';
    text(ctx, `${crop.icon} ${crop.name}`, x, y, 12, '#37474f', 'left');
    text(ctx, `${state.prices[crop.id]}c ${arrow}`, x + 150, y, 12, arrow === '▲' ? '#2e7d32' : arrow === '▼' ? '#c62828' : '#78909c', 'right', true);
  });

  // Orders
  const oy = R.y + 194;
  text(ctx, '📋 Customer Orders', R.x + 12, oy, 15.5, '#3e2723', 'left', true);
  state.orders.forEach((order, i) => {
    const y = oy + 11 + i * 50;
    const crop = cropById(order.cropId);
    const have = basketCount(state, order.cropId);
    const ready = have >= order.qty;
    ctx.fillStyle = ready ? '#e8f5e9' : '#fff8e1';
    rr(ctx, R.x + 10, y, R.w - 20, 45, 9); ctx.fill();
    ctx.strokeStyle = ready ? '#43a047' : 'rgba(60,40,20,0.3)';
    ctx.lineWidth = ready ? 2 : 1.2;
    ctx.stroke();
    text(ctx, `${order.customer} wants ${order.qty}× ${crop.icon} ${crop.name}`, R.x + 20, y + 14, 13, '#263238', 'left', true);
    text(ctx, `basket ${have}/${order.qty} · by day ${order.deadline} · bonus +${order.bonus}c`, R.x + 20, y + 31, 11.5, '#546e7a', 'left');
    button(ctx, 'order', R.x + R.w - 104, y + 9, 84, 27, ready ? 'Deliver ✓' : 'Deliver', { size: 12.5, fill: ready ? '#a5d6a7' : '#eceff1', data: order.id });
  });

  // Shop
  const uy = oy + 11 + 3 * 50 + 7;
  text(ctx, '🛠️ Upgrades & Shop', R.x + 12, uy, 15.5, '#3e2723', 'left', true);
  UPGRADES.forEach((up, i) => {
    const y = uy + 9 + i * 25;
    const owned = state.upgrades[up.id];
    text(ctx, `${up.icon} ${up.name}`, R.x + 12, y + 8, 12.5, owned ? '#2e7d32' : '#37474f', 'left', true);
    text(ctx, up.desc, R.x + 12, y + 21, 10, '#78909c', 'left');
    if (owned) text(ctx, 'owned ✓', R.x + R.w - 14, y + 13, 12, '#2e7d32', 'right', true);
    else button(ctx, 'upgrade', R.x + R.w - 86, y + 2, 72, 24, `${up.price}c`, { size: 12, data: up.id });
  });
  SHOP_ITEMS.forEach((item, i) => {
    const y = uy + 9 + 5 * 25 + i * 25;
    text(ctx, `${item.icon} ${item.name}`, R.x + 12, y + 8, 12.5, '#37474f', 'left', true);
    text(ctx, item.desc, R.x + 12, y + 21, 10, '#78909c', 'left');
    button(ctx, 'shopItem', R.x + R.w - 86, y + 2, 72, 24, `${item.price}c`, { size: 12, data: item.id });
  });

  // Season target + achievements
  const ay = uy + 9 + 7 * 25 + 6;
  const season = SEASONS[seasonOfDay(state.day)];
  const prog = season.targetCoins > 0
    ? `${Math.min(state.seasonEarned, season.targetCoins)}/${season.targetCoins}c`
    : `${Math.min(state.seasonGreenhouse, 4)}/4`;
  const goalText = season.targetCoins > 0
    ? `🎯 ${season.name} goal: earn ${prog}`
    : `🎯 ${season.name} goal: ${prog} greenhouse`;
  text(ctx, goalText, R.x + 12, ay, 12.5, '#5d4037', 'left', true);
  text(ctx, `🏆 ${Object.keys(state.achievements).length}/6`, R.x + R.w - 14, ay, 12, '#78909c', 'right', true);
  ACHIEVEMENTS.forEach((a, i) => {
    const x = R.x + 14 + i * 54, y = ay + 10;
    const got = state.achievements[a.id];
    ctx.fillStyle = got ? '#fff9c4' : '#eceff1';
    rr(ctx, x, y, 46, 36, 8); ctx.fill();
    ctx.strokeStyle = got ? '#f9a825' : 'rgba(60,40,20,0.25)'; ctx.stroke();
    text(ctx, a.icon, x + 23, y + 14, 16, '#263238', 'center');
    text(ctx, got ? '✓' : '·', x + 23, y + 28, 11, got ? '#2e7d32' : '#90a4ae', 'center', true);
  });
  text(ctx, '★ READY + gold ring = harvest now · 3★ sells ×2', R.x + 12, ay + 58, 11, '#78909c', 'left');
}

function drawBottom(ctx, state) {
  const B = LAYOUT.bottom;
  panel(ctx, B.x, B.y, B.w, B.h);
  const lines = state.log.slice(-3);
  lines.forEach((line, i) => text(ctx, line, B.x + 14, B.y + 18 + i * 19, 13.5, i === lines.length - 1 ? '#263238' : '#78909c', 'left', i === lines.length - 1));
  button(ctx, 'endDay', B.x + B.w - 230, B.y + 10, 216, 56, '🌙 End Day →', { size: 19, fill: '#a5d6a7' });
}

function drawToasts(ctx, state) {
  state.toasts.forEach((toast, i) => {
    const y = 70 + i * 40;
    ctx.fillStyle = 'rgba(46,74,42,0.95)';
    rr(ctx, W / 2 - 190, y, 380, 34, 10); ctx.fill();
    text(ctx, toast.text, W / 2, y + 17, 14, '#fffde7', 'center', true);
  });
}

function overlay(ctx, title, lines, btnLabel) {
  ctx.fillStyle = 'rgba(20,30,20,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 150, 660, 470, 'rgba(255,253,245,0.98)');
  text(ctx, title, W / 2, 205, 32, '#2e4a2a', 'center', true);
  lines.forEach((line, i) => {
    if (typeof line === 'string') text(ctx, line, W / 2, 252 + i * 30, 16, '#37474f', 'center');
    else text(ctx, line.text, W / 2, 252 + i * 30, line.size || 16, line.color || '#37474f', 'center', line.bold);
  });
  if (btnLabel) button(ctx, 'overlayBtn', W / 2 - 120, 540, 240, 52, btnLabel, { size: 18, fill: '#a5d6a7' });
}

function drawOverlays(ctx, state) {
  if (state.seasonSplash && state.screen === 'play') {
    const s = state.seasonSplash;
    ctx.fillStyle = 'rgba(20,30,20,0.45)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 280, 280, 560, 210, 'rgba(255,253,245,0.98)');
    text(ctx, `${s.icon} ${s.name} has arrived!`, W / 2, 345, 30, '#2e4a2a', 'center', true);
    text(ctx, `Season goal: ${s.targetText}`, W / 2, 395, 17, '#37474f', 'center');
    text(ctx, 'Click anywhere to continue', W / 2, 435, 13, '#78909c', 'center');
    hit('splash', 0, 0, W, H);
    return;
  }
  if (state.screen === 'title') {
    overlay(ctx, '🌻 Four Seasons Garden', [
      'Grow through a full year: 4 seasons × 14 days.',
      'Plant 8 crops, water daily for 3-star harvests,',
      'beat pests, ride the market, fill customer orders.',
      { text: `Goal: reach ${COIN_TARGET} coins and the best garden score!`, bold: true, color: '#2e7d32' },
      '',
      'Click a bed to walk there and use your tool.',
      'Keys 1-8 select tools/seeds · Enter ends the day.',
    ], '▶ Start Gardening');
  } else if (state.screen === 'help') {
    overlay(ctx, '❓ How to Play', [
      '🌱 Pick a seed (left), click a bed to plant.',
      '🚿 Water daily — consistent watering earns 3 stars (×2 price).',
      '🧺 Harvest mature crops, sell the basket or deliver orders.',
      '🐛 Spray pests before they stall growth. 🌿 Fertilizer = +1 stage.',
      '🌧️ Rain waters free · ⛈️ storms damage · ❄️ frost freezes outdoor beds.',
      '📈 Prices swing ±30% daily — check the sparkline before selling.',
      '🛠️ Buy the greenhouse before winter! Goal: 450 coins by day 56.',
    ], '← Back to Garden');
  } else if (state.screen === 'pause') {
    overlay(ctx, '⏸ Paused', ['The garden waits for you.', `Day ${state.day} · ${state.coins} coins · score ${gardenScore(state)}`], '▶ Resume');
  } else if (state.screen === 'night' && state.nightSummary) {
    const s = state.nightSummary;
    overlay(ctx, `🌙 Night of Day ${state.day - 1}`, [
      `🌱 ${s.grew} crop(s) grew a stage · 🧺 ${s.ready} ready to harvest`,
      `🐛 ${s.pests} new pest outbreak(s)${s.damaged ? ` · ⛈️ storm damaged ${s.damaged}` : ''}${s.frozen ? ` · ❄️ ${s.frozen} bed(s) frozen` : ''}`,
      `🪙 Earned today: ${s.earnedToday} coins · 📋 orders done: ${s.ordersDone}`,
      { text: `Tomorrow: ${WEATHERS[state.weather].icon} ${WEATHERS[state.weather].name}`, bold: true, color: '#2e7d32' },
      `Coins: ${state.coins} / ${COIN_TARGET} · Score: ${gardenScore(state)}`,
    ], `☀️ Start Day ${state.day}`);
  } else if (state.screen === 'finale') {
    // Slim finale card hugging the top so the snowy beds and the glowing
    // greenhouse below stay in full view; a big grade medallion leads it.
    const g = finalGrade(state);
    const win = state.coins >= COIN_TARGET;
    ctx.fillStyle = 'rgba(20,30,20,0.16)';
    ctx.fillRect(0, 0, W, H);
    const cardX = W / 2 - 268, cardY = 76, cardW = 536, cardH = 252;
    panel(ctx, cardX, cardY, cardW, cardH, 'rgba(255,253,245,0.98)');
    // Grade medallion: gold disc, ribbon tails and the grade letter
    const mx = cardX + 76, my = cardY + 82;
    ctx.fillStyle = '#c62828';
    ctx.beginPath();
    ctx.moveTo(mx - 16, my + 26); ctx.lineTo(mx - 26, my + 58); ctx.lineTo(mx - 8, my + 50); ctx.lineTo(mx - 2, my + 62); ctx.lineTo(mx + 2, my + 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1565c0';
    ctx.beginPath();
    ctx.moveTo(mx + 16, my + 26); ctx.lineTo(mx + 26, my + 58); ctx.lineTo(mx + 8, my + 50); ctx.lineTo(mx + 2, my + 62); ctx.lineTo(mx - 2, my + 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f9a825';
    ctx.beginPath(); ctx.arc(mx, my, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e65100'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.stroke();
    text(ctx, g.grade, mx, my + 2, 52, '#4e2600', 'center', true);
    text(ctx, '★ ★ ★', mx, my + 76, 13, '#f9a825', 'center', true);
    // Headline and verdict beside the medallion
    const hx = cardX + 142;
    text(ctx, `${win ? '🏆' : '🌻'} Year Complete!`, hx, cardY + 36, 27, '#2e4a2a', 'left', true);
    text(ctx, `${g.title} · Grade ${g.grade}`, hx, cardY + 66, 18, '#2e7d32', 'left', true);
    text(ctx, win ? `🎉 ${state.coins} coins — the ${COIN_TARGET} target is beaten!` : `${state.coins} coins — short of the ${COIN_TARGET} target`, hx, cardY + 92, 14.5, '#37474f', 'left', true);
    text(ctx, `Final garden score: ${gardenScore(state)}`, hx, cardY + 116, 17, '#2e4a2a', 'left', true);
    // Full statistics in two compact columns
    const stats = [
      ['🧺 Harvested', String(state.stats.harvested)],
      ['⭐ 3-star crops', String(state.stats.threeStar)],
      ['📋 Orders done', String(state.stats.ordersDone)],
      ['🏆 Achievements', `${Object.keys(state.achievements).length}/6`],
      ['⭐ Gardener level', String(levelOf(state.xp))],
      ['🏡 Greenhouse picks', String(state.stats.greenhouseHarvests)],
    ];
    stats.forEach(([label, value], i) => {
      const colX = cardX + 150 + (i % 2) * 192;
      const rowY = cardY + 142 + Math.floor(i / 2) * 22;
      text(ctx, label, colX, rowY, 13, '#546e7a', 'left');
      text(ctx, value, colX + 174, rowY, 14.5, '#263238', 'right', true);
    });
    button(ctx, 'overlayBtn', W / 2 - 104, cardY + cardH - 46, 208, 38, '↻ Play Again', { size: 16, fill: '#a5d6a7' });
  }
}

export function draw(ctx, state, t) {
  hits = [];
  ctx.fillStyle = '#263238';
  ctx.fillRect(0, 0, W, H);
  drawTopBar(ctx, state);
  drawLeftPanel(ctx, state);
  drawSky(ctx, state, t);
  drawCalendar(ctx, state, t);
  drawBeds(ctx, state, t);
  drawCritters(ctx, state, t);
  drawAvatar(ctx, state, t);
  drawParticles(ctx, state, t);
  drawRightPanel(ctx, state);
  drawBottom(ctx, state);
  drawToasts(ctx, state);
  drawOverlays(ctx, state);
}
