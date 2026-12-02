// main.js — input, game loop and wiring for Four Seasons Garden.
// Mouse clicks walk the gardener to a bed and apply the selected tool on
// arrival; keyboard supports tools (1-8), movement (WASD/arrows), End Day
// (Enter), help (H) and pause (P). ?shot=<scene>&seed=<n> renders a fixed
// deterministic frame for screenshots.
import { createGame } from './state.js';
import { draw, getHits, bedCenter, LAYOUT, W, H } from './render.js';
import {
  applyToolToBed, refillBucket, buySeed, sellBasket, fulfillOrder,
  buyUpgrade, buyShopItem, endDay,
} from './actions.js';
import { applyScene } from './scenes.js';
import { playSound } from './audio.js';
import { CROPS } from './data.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 42);
const shot = params.get('shot');
const shotMode = Boolean(shot);

let state = createGame(seed);
if (shotMode) applyScene(state, shot);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function sound(name) { if (name) playSound(name, state.muted); }

function walkToBed(index) {
  const c = bedCenter(index);
  state.avatar.tx = c.x;
  state.avatar.ty = c.y + 26;
  state.avatar.pendingBed = index;
  state.cursorBed = index;
}

function onHit(hit) {
  if (hit.id === 'splash') { state.seasonSplash = null; sound('click'); return; }
  if (hit.id === 'overlayBtn') {
    sound('click');
    if (state.screen === 'finale') { state = createGame(seed); return; }
    if (state.screen === 'night') { state.screen = 'play'; if (state.seasonSplash) { /* splash shows next */ } return; }
    state.screen = 'play';
    return;
  }
  if (state.screen !== 'play') return;
  switch (hit.id) {
    case 'bed': walkToBed(hit.data); break;
    case 'well': {
      state.avatar.tx = LAYOUT.well.x - 44;
      state.avatar.ty = LAYOUT.well.y + 10;
      state.avatar.pendingBed = -2;
      break;
    }
    case 'tool': state.selected = { kind: hit.data }; sound('click'); break;
    case 'selectSeed': state.selected = { kind: 'seed', cropId: hit.data }; sound('click'); break;
    case 'buySeed': sound(buySeed(state, hit.data)); break;
    case 'sell': sound(sellBasket(state)); break;
    case 'order': sound(fulfillOrder(state, hit.data)); break;
    case 'upgrade': sound(buyUpgrade(state, hit.data)); break;
    case 'shopItem': sound(buyShopItem(state, hit.data)); break;
    case 'endDay': endDay(state); sound(state.finished ? 'fanfare' : 'night'); break;
    case 'help': state.screen = 'help'; sound('click'); break;
    case 'pause': state.screen = state.screen === 'pause' ? 'play' : 'pause'; sound('click'); break;
    case 'mute': state.muted = !state.muted; break;
    default: break;
  }
}

canvas.addEventListener('click', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (W / rect.width);
  const y = (ev.clientY - rect.top) * (H / rect.height);
  const hits = getHits();
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { onHit(h); return; }
  }
});

const TOOL_KEYS = ['water', 'harvest', 'spray', 'fertilizer'];
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'h') { state.screen = state.screen === 'help' ? 'play' : 'help'; return; }
  if (k === 'p') { state.screen = state.screen === 'pause' ? 'play' : 'pause'; return; }
  if (state.screen !== 'play') {
    if (k === 'enter') onHit({ id: 'overlayBtn' });
    return;
  }
  if (k >= '1' && k <= '4') { state.selected = { kind: TOOL_KEYS[Number(k) - 1] }; sound('click'); return; }
  if (k >= '5' && k <= '8') { state.selected = { kind: 'seed', cropId: CROPS[Number(k) - 5].id }; sound('click'); return; }
  if (k === 'enter') { endDay(state); sound(state.finished ? 'fanfare' : 'night'); return; }
  const step = 26;
  if (k === 'w' || k === 'arrowup') state.avatar.ty -= step;
  if (k === 's' || k === 'arrowdown') state.avatar.ty += step;
  if (k === 'a' || k === 'arrowleft') state.avatar.tx -= step;
  if (k === 'd' || k === 'arrowright') state.avatar.tx += step;
  if (k === ' ') {
    ev.preventDefault();
    sound(applyToolToBed(state, state.cursorBed, bedCenter(state.cursorBed)));
  }
});

function tickAvatar() {
  const a = state.avatar;
  const dx = a.tx - a.x, dy = a.ty - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 3) {
    const speed = 4.2;
    a.x += (dx / dist) * Math.min(speed, dist);
    a.y += (dy / dist) * Math.min(speed, dist);
    a.facing = dx >= 0 ? 1 : -1;
  } else if (a.pendingBed >= 0) {
    const idx = a.pendingBed;
    a.pendingBed = -1;
    a.action = state.selected.kind;
    a.actionT = 26;
    sound(applyToolToBed(state, idx, bedCenter(idx)));
  } else if (a.pendingBed === -2) {
    a.pendingBed = -1;
    a.action = 'water'; a.actionT = 20;
    sound(refillBucket(state));
  }
  if (a.actionT > 0) a.actionT--;
}

function tickFx() {
  for (const p of state.particles) { p.t++; p.x += p.vx; p.y += p.vy; }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const p of state.popups) p.t++;
  state.popups = state.popups.filter((p) => p.t < 70);
  for (const t of state.toasts) t.t++;
  state.toasts = state.toasts.filter((t) => t.t < 240);
}

const SHOT_TIME = 2400;
function frame(now) {
  if (shotMode) {
    draw(ctx, state, SHOT_TIME);
    return; // single deterministic frame for screenshots
  }
  if (state.screen === 'play') { tickAvatar(); tickFx(); }
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
