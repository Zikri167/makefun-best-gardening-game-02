// audio.js — tiny WebAudio sound effects, generated, no audio files.
// Every call is guarded: if the browser has not allowed audio yet (or the
// player muted), sounds silently do nothing instead of throwing.

let ctx = null;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (e) {
    return null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, delay) {
  const ac = ensureCtx();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  } catch (e) { /* audio is optional */ }
}

export function playSound(name, muted) {
  if (muted) return;
  switch (name) {
    case 'click': tone(600, 0.06, 'triangle', 0.05); break;
    case 'plant': tone(330, 0.1, 'sine', 0.07); tone(440, 0.12, 'sine', 0.06, 0.06); break;
    case 'water': tone(900, 0.08, 'sine', 0.04); tone(700, 0.1, 'sine', 0.04, 0.05); tone(1000, 0.07, 'sine', 0.03, 0.1); break;
    case 'harvest': tone(523, 0.1, 'triangle', 0.07); tone(659, 0.1, 'triangle', 0.07, 0.07); tone(784, 0.16, 'triangle', 0.08, 0.14); break;
    case 'coin': tone(988, 0.08, 'square', 0.04); tone(1319, 0.18, 'square', 0.04, 0.07); break;
    case 'spray': tone(1400, 0.12, 'sawtooth', 0.02); break;
    case 'fertilize': tone(392, 0.1, 'sine', 0.06); tone(587, 0.14, 'sine', 0.06, 0.08); break;
    case 'fanfare': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, i * 0.12)); break;
    case 'night': tone(262, 0.3, 'sine', 0.05); tone(196, 0.4, 'sine', 0.05, 0.2); break;
    default: break;
  }
}
