// audio.js — small synthesized sounds, no audio files. The context is created on
// the first user gesture so browsers never block it.

let ctx = null;
let enabled = true;

export function setSoundEnabled(on) {
  enabled = on;
}

export function soundEnabled() {
  return enabled;
}

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type, gainPeak, slideTo) {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const now = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.05);
}

export function playEvent(name) {
  switch (name) {
    case 'key':
      tone(880, 0.16, 'triangle', 0.16);
      setTimeout(() => tone(1318, 0.24, 'triangle', 0.16), 90);
      break;
    case 'flask':
      tone(392, 0.22, 'sine', 0.18, 587);
      break;
    case 'star':
      tone(1568, 0.14, 'sine', 0.10);
      break;
    case 'bump':
      tone(110, 0.09, 'square', 0.05, 82);
      break;
    case 'locked':
      tone(196, 0.2, 'square', 0.08);
      setTimeout(() => tone(185, 0.26, 'square', 0.08), 130);
      break;
    case 'clear':
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(f, 0.34, 'triangle', 0.17), i * 120));
      break;
    case 'dark':
      tone(330, 0.9, 'sine', 0.16, 98);
      break;
    case 'click':
      tone(660, 0.07, 'triangle', 0.08);
      break;
    default:
      break;
  }
}
