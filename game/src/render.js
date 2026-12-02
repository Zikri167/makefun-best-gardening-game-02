// render.js — all canvas drawing for Four Seasons Garden (1280×800).
// Draws the layered sky, garden beds with 4 growth stages, the walking
// gardener, weather particles, and the full HUD (market sparkline, orders,
// upgrades, achievements). Also builds the clickable hit-region list that
// main.js uses for mouse input, so what you see is exactly what you click.
import { CROPS, SEASONS, WEATHERS, UPGRADES, SHOP_ITEMS, ACHIEVEMENTS, COIN_TARGET, seasonOfDay, dayInSeason, cropById, LEVEL_XP } from './data.js';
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

function drawSky(ctx, state, t) {
  const season = SEASONS[seasonOfDay(state.day)];
  const g = LAYOUT.garden;
  const grad = ctx.createLinearGradient(0, g.y, 0, g.y + 150);
  grad.addColorStop(0, season.skyTop); grad.addColorStop(1, season.skyBot);
  ctx.fillStyle = grad;
  rr(ctx, g.x, g.y, g.w, 150, 12); ctx.fill();
  // Sun with rays (hidden behind storm clouds, pale in snow)
  const sunX = g.x + 90 + (t / 90) % 40, sunY = g.y + 46;
  const gloomy = state.weather === 'rain' || state.weather === 'storm';
  ctx.fillStyle = gloomy ? '#b0bec5' : '#ffec8b';
  ctx.beginPath(); ctx.arc(sunX, sunY, 24, 0, Math.PI * 2); ctx.fill();
  if (!gloomy) {
    ctx.strokeStyle = 'rgba(255,180,0,0.7)'; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t / 4000;
      ctx.beginPath();
      ctx.moveTo(sunX + Math.cos(a) * 29, sunY + Math.sin(a) * 29);
      ctx.lineTo(sunX + Math.cos(a) * 38, sunY + Math.sin(a) * 38);
      ctx.stroke();
    }
  }
  // Drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 5; i++) {
    const cx = g.x + ((hash01(i * 7 + 1) * g.w + t * (0.012 + i * 0.002)) % (g.w + 120)) - 60;
    const cy = g.y + 26 + hash01(i * 13) * 60;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 24, cy + 3, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds / butterflies
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = g.x + 300 + i * 90 + Math.sin(t / 700 + i) * 18;
    const by = g.y + 34 + i * 12 + Math.cos(t / 500 + i * 2) * 5;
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
  // Butterflies fluttering over the flower border (spring & summer)
  if (seasonOfDay(state.day) <= 1) {
    for (let i = 0; i < 3; i++) {
      const bx = g.x + 120 + i * 190 + Math.sin(t / 900 + i * 2.1) * 26;
      const by = g.y + 150 + Math.cos(t / 620 + i * 1.7) * 10;
      const flap = 0.35 + Math.abs(Math.sin(t / 110 + i * 2)) * 0.65;
      ctx.fillStyle = ['#ef476f', '#ffd166', '#c77dff'][i];
      ctx.beginPath(); ctx.ellipse(bx - 6 * flap, by, 6 * flap, 4.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + 6 * flap, by, 6 * flap, 4.5, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#37474f';
      ctx.beginPath(); ctx.ellipse(bx, by, 1.8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Tree that changes with the season
  const tx = g.x + g.w - 70, ty = g.y + 150;
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(tx - 6, ty - 62, 12, 62);
  const leafColors = ['#ff9fb6', '#43a047', '#ef7d1a', '#eceff1'];
  ctx.fillStyle = leafColors[si];
  for (const [dx, dy, r] of [[0, -84, 30], [-24, -66, 22], [24, -66, 22], [0, -60, 24]]) {
    ctx.beginPath(); ctx.arc(tx + dx, ty + dy, r, 0, Math.PI * 2); ctx.fill();
  }
  if (si === 0) { ctx.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(tx - 20 + hash01(i) * 44, ty - 96 + hash01(i + 9) * 36, 3, 0, Math.PI * 2); ctx.fill(); } }
  // Ground
  ctx.fillStyle = season.ground;
  rr(ctx, g.x, g.y + 146, g.w, g.h - 146, 12); ctx.fill();
  // Flower border
  for (let i = 0; i < 16; i++) {
    const fx = g.x + 18 + i * 42, fy = g.y + 162;
    ctx.fillStyle = ['#ef476f', '#ffd166', '#ffffff', '#c77dff'][i % 4];
    ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Fence
  ctx.fillStyle = '#a4713b';
  for (let i = 0; i < 15; i++) ctx.fillRect(g.x + 12 + i * 45, g.y + 186, 7, 20);
  ctx.fillRect(g.x + 8, g.y + 192, g.w - 16, 5);
}

function drawPlant(ctx, bed, r, t) {
  const crop = cropById(bed.cropId);
  const stage = stageOf(bed);
  const cx = r.x + r.w / 2, base = r.y + r.h - 14;
  const sway = Math.sin(t / 600 + bed.index * 1.7) * 2;
  ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (stage === 0) {
    ctx.fillStyle = '#5d4037';
    for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.arc(cx + dx, base - 2, 3.5, 0, Math.PI * 2); ctx.fill(); }
    text(ctx, 'seed', cx, r.y + 16, 11, '#5d4037', 'center');
  } else if (stage === 1) {
    ctx.beginPath(); ctx.moveTo(cx, base); ctx.quadraticCurveTo(cx + sway, base - 14, cx + sway, base - 24); ctx.stroke();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.ellipse(cx + sway - 8, base - 26, 9, 5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + sway + 8, base - 26, 9, 5, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (stage === 2) {
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * 0.4, base); ctx.quadraticCurveTo(cx + dx + sway, base - 22, cx + dx + sway, base - 36); ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath(); ctx.arc(cx + dx + sway, base - 38, 10, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, crop.icon, cx + sway, base - 34, 17, '#fff', 'center');
  } else {
    for (const dx of [-16, 0, 16]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * 0.4, base); ctx.quadraticCurveTo(cx + dx + sway, base - 26, cx + dx + sway, base - 42); ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath(); ctx.arc(cx + dx + sway, base - 44, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crop.color;
      ctx.beginPath(); ctx.arc(cx + dx + sway, base - 42, 7, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, crop.icon, cx + sway, base - 40, 24, '#fff', 'center');
    const stars = starsOf(bed);
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), cx, r.y + 13, 14, stars === 3 ? '#f9a825' : '#8d6e63', 'center', true);
    if (stars === 3) {
      ctx.fillStyle = 'rgba(255,235,150,0.9)';
      for (let i = 0; i < 3; i++) {
        const sx = cx - 22 + i * 22 + Math.sin(t / 300 + i * 2) * 3;
        const sy = base - 52 + Math.cos(t / 260 + i) * 3;
        ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if (bed.pests) {
    text(ctx, '🐛', r.x + r.w - 16, r.y + 15, 17, '#c62828', 'center');
    ctx.fillStyle = '#c62828';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx - 18 + hash01(bed.index * 9 + i) * 36, base - 30 - hash01(i + bed.index) * 14, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  if (bed.fertilized) text(ctx, '🌿', r.x + 14, r.y + 15, 14, '#2e7d32', 'center');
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
      text(ctx, '🔒', r.x + r.w / 2, r.y + r.h / 2 - 10, 22, '#455a64', 'center');
      text(ctx, 'Greenhouse', r.x + r.w / 2, r.y + r.h / 2 + 14, 11, '#455a64', 'center', true);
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
  // Greenhouse frame with a warm lamp glow (visible against winter snow)
  if (state.upgrades.greenhouse) {
    const r0 = bedRect(24);
    const gw = 4 * (LAYOUT.bedW + LAYOUT.gap) + 8;
    const glow = ctx.createRadialGradient(r0.x + gw / 2, r0.y + 30, 10, r0.x + gw / 2, r0.y + 30, gw / 1.6);
    glow.addColorStop(0, 'rgba(255,214,120,0.40)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    rr(ctx, r0.x - 8, r0.y - 16, gw, LAYOUT.bedH + 24, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(200,240,255,0.9)'; ctx.lineWidth = 3;
    rr(ctx, r0.x - 8, r0.y - 16, gw, LAYOUT.bedH + 24, 14); ctx.stroke();
    ctx.fillStyle = 'rgba(190,235,255,0.16)';
    rr(ctx, r0.x - 8, r0.y - 16, gw, LAYOUT.bedH + 24, 14); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(r0.x + 50 + i * 104, r0.y - 4, 4, 0, Math.PI * 2); ctx.fill(); }
    text(ctx, '🏡 Greenhouse — frost-proof', r0.x + 200, r0.y - 8, 12, '#e1f5fe', 'center', true);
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

function drawAvatar(ctx, state, t) {
  const a = state.avatar;
  const walking = Math.abs(a.tx - a.x) + Math.abs(a.ty - a.y) > 3;
  const bob = walking ? Math.abs(Math.sin(t / 90)) * 3 : Math.sin(t / 500) * 1;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(a.x, a.y + 20, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // legs
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const step = walking ? Math.sin(t / 90) * 7 : 0;
  ctx.beginPath(); ctx.moveTo(a.x - 4, a.y + 8 - bob); ctx.lineTo(a.x - 4 + step, a.y + 19); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(a.x + 4, a.y + 8 - bob); ctx.lineTo(a.x + 4 - step, a.y + 19); ctx.stroke();
  // body
  ctx.fillStyle = '#43a047'; rr(ctx, a.x - 10, a.y - 12 - bob, 20, 22, 6); ctx.fill();
  ctx.fillStyle = '#ffd54f'; rr(ctx, a.x - 10, a.y - 2 - bob, 20, 5, 2); ctx.fill();
  // head + hat
  ctx.fillStyle = '#ffcc99'; ctx.beginPath(); ctx.arc(a.x, a.y - 20 - bob, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f9a825'; ctx.beginPath(); ctx.ellipse(a.x, a.y - 27 - bob, 14, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbc02d'; ctx.beginPath(); ctx.arc(a.x, a.y - 29 - bob, 8, Math.PI, 0); ctx.fill();
  // tool in hand while acting
  if (a.actionT > 0) {
    const icons = { water: '🚿', harvest: '🧺', spray: '🧴', fertilizer: '🌿', seed: '🌱' };
    const ic = a.action === 'seed' ? icons.seed : icons[a.action] || '🌱';
    text(ctx, ic, a.x + 16 * a.facing, a.y - 8 - bob, 17, '#fff', 'center');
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
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(40,25,10,0.75)'; ctx.lineWidth = 3.5;
    ctx.textAlign = 'center';
    ctx.strokeText(p.text, p.x, p.y - p.t * 0.5);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y - p.t * 0.5);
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
  const selCrop = state.selected.kind === 'seed' ? cropById(state.selected.cropId) : CROPS[2];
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
    const x = R.x + 12 + (i % 2) * 166, y = R.y + 112 + Math.floor(i / 2) * 21;
    const h = state.priceHistory[crop.id];
    const arrow = h.length > 1 ? (h[h.length - 1] > h[h.length - 2] ? '▲' : h[h.length - 1] < h[h.length - 2] ? '▼' : '·') : '·';
    text(ctx, `${crop.icon} ${crop.name}`, x, y, 12, '#37474f', 'left');
    text(ctx, `${state.prices[crop.id]}c ${arrow}`, x + 150, y, 12, arrow === '▲' ? '#2e7d32' : arrow === '▼' ? '#c62828' : '#78909c', 'right', true);
  });

  // Orders
  const oy = R.y + 202;
  text(ctx, '📋 Customer Orders', R.x + 12, oy, 15.5, '#3e2723', 'left', true);
  state.orders.forEach((order, i) => {
    const y = oy + 12 + i * 54;
    const crop = cropById(order.cropId);
    const have = basketCount(state, order.cropId);
    const ready = have >= order.qty;
    ctx.fillStyle = ready ? '#e8f5e9' : '#fff8e1';
    rr(ctx, R.x + 10, y, R.w - 20, 48, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.3)'; ctx.stroke();
    text(ctx, `${order.customer} wants ${order.qty}× ${crop.icon} ${crop.name}`, R.x + 20, y + 15, 13, '#263238', 'left', true);
    text(ctx, `basket ${have}/${order.qty} · by day ${order.deadline} · bonus +${order.bonus}c`, R.x + 20, y + 34, 11.5, '#546e7a', 'left');
    button(ctx, 'order', R.x + R.w - 104, y + 10, 84, 28, ready ? 'Deliver ✓' : 'Deliver', { size: 12.5, fill: ready ? '#a5d6a7' : '#eceff1', data: order.id });
  });

  // Shop
  const uy = oy + 12 + 3 * 54 + 8;
  text(ctx, '🛠️ Upgrades & Shop', R.x + 12, uy, 15.5, '#3e2723', 'left', true);
  UPGRADES.forEach((up, i) => {
    const y = uy + 10 + i * 27;
    const owned = state.upgrades[up.id];
    text(ctx, `${up.icon} ${up.name}`, R.x + 12, y + 8, 12.5, owned ? '#2e7d32' : '#37474f', 'left', true);
    text(ctx, up.desc, R.x + 12, y + 21, 10, '#78909c', 'left');
    if (owned) text(ctx, 'owned ✓', R.x + R.w - 14, y + 13, 12, '#2e7d32', 'right', true);
    else button(ctx, 'upgrade', R.x + R.w - 86, y + 2, 72, 24, `${up.price}c`, { size: 12, data: up.id });
  });
  SHOP_ITEMS.forEach((item, i) => {
    const y = uy + 10 + 5 * 27 + i * 27;
    text(ctx, `${item.icon} ${item.name}`, R.x + 12, y + 8, 12.5, '#37474f', 'left', true);
    text(ctx, item.desc, R.x + 12, y + 21, 10, '#78909c', 'left');
    button(ctx, 'shopItem', R.x + R.w - 86, y + 2, 72, 24, `${item.price}c`, { size: 12, data: item.id });
  });

  // Season target + achievements
  const ay = uy + 10 + 7 * 27 + 4;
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
    // Compact finale card near the top so the snowy greenhouse stays visible.
    const g = finalGrade(state);
    const win = state.coins >= COIN_TARGET;
    ctx.fillStyle = 'rgba(20,30,20,0.35)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 320, 84, 640, 330, 'rgba(255,253,245,0.98)');
    text(ctx, `${win ? '🏆' : '🌻'} Year Complete — Grade ${g.grade}`, W / 2, 132, 30, '#2e4a2a', 'center', true);
    text(ctx, g.title, W / 2, 172, 19, '#2e7d32', 'center', true);
    text(ctx, `🪙 Coins: ${state.coins} / ${COIN_TARGET} ${win ? '— target reached! 🎉' : '— target missed, try again!'}`, W / 2, 208, 16, '#37474f', 'center');
    text(ctx, `🧺 Harvested: ${state.stats.harvested} · ⭐ 3-star: ${state.stats.threeStar} · 📋 Orders: ${state.stats.ordersDone}`, W / 2, 240, 16, '#37474f', 'center');
    text(ctx, `🏆 Achievements: ${Object.keys(state.achievements).length}/6 · Level ${levelOf(state.xp)} · 🏡 Greenhouse harvests: ${state.stats.greenhouseHarvests}`, W / 2, 272, 15, '#37474f', 'center');
    text(ctx, `Final garden score: ${gardenScore(state)}`, W / 2, 306, 18, '#2e4a2a', 'center', true);
    button(ctx, 'overlayBtn', W / 2 - 120, 336, 240, 52, '↻ Play Again', { size: 18, fill: '#a5d6a7' });
  }
}

export function draw(ctx, state, t) {
  hits = [];
  ctx.fillStyle = '#263238';
  ctx.fillRect(0, 0, W, H);
  drawTopBar(ctx, state);
  drawLeftPanel(ctx, state);
  drawSky(ctx, state, t);
  drawBeds(ctx, state, t);
  drawAvatar(ctx, state, t);
  drawParticles(ctx, state, t);
  drawRightPanel(ctx, state);
  drawBottom(ctx, state);
  drawToasts(ctx, state);
  drawOverlays(ctx, state);
}
