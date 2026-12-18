// Lanternfall Duel v2 — synthesized WebAudio, zero audio files.

let ctx = null;
let master = null;
let muted = false;
let ambienceTimer = null;

export function setMuted(value) {
  muted = !!value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return true;
}

function tone(freq, dur, { type = 'sine', gain = 0.18, slide = 0, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.12, freq = 900, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export function sfx(name) {
  if (muted) return;
  switch (name) {
    case 'click': tone(660, 0.07, { type: 'triangle', gain: 0.08 }); break;
    case 'draw': noise(0.14, { gain: 0.05, freq: 2400 }); tone(880, 0.09, { type: 'triangle', gain: 0.05, slide: 240 }); break;
    case 'play': tone(392, 0.16, { type: 'triangle', gain: 0.14, slide: 180 }); noise(0.1, { gain: 0.06, freq: 1400 }); break;
    case 'spell': PENTA.slice(0, 3).forEach((f, i) => tone(f * 1.5, 0.22, { gain: 0.09, delay: i * 0.06 })); break;
    case 'attack': noise(0.16, { gain: 0.14, freq: 500 }); tone(150, 0.18, { type: 'square', gain: 0.07, slide: -70 }); break;
    case 'hit': tone(110, 0.2, { type: 'sawtooth', gain: 0.1, slide: -50 }); noise(0.12, { gain: 0.1, freq: 700 }); break;
    case 'shield': tone(1318, 0.25, { gain: 0.1 }); tone(1975, 0.3, { gain: 0.06, delay: 0.05 }); break;
    case 'heal': PENTA.slice(2, 5).forEach((f, i) => tone(f, 0.3, { gain: 0.08, delay: i * 0.09 })); break;
    case 'freeze': tone(1568, 0.35, { gain: 0.08, slide: -500 }); noise(0.25, { gain: 0.05, freq: 5200 }); break;
    case 'death': tone(330, 0.4, { type: 'triangle', gain: 0.12, slide: -220 }); noise(0.3, { gain: 0.08, freq: 400 }); break;
    case 'rebirth': PENTA.forEach((f, i) => tone(f, 0.35, { gain: 0.08, delay: i * 0.07 })); break;
    case 'echo': tone(1046, 0.2, { gain: 0.09 }); tone(1046, 0.2, { gain: 0.05, delay: 0.16 }); tone(1046, 0.25, { gain: 0.03, delay: 0.32 }); break;
    case 'combo': [659, 880, 1174].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.11, delay: i * 0.05 })); break;
    case 'coin': tone(988, 0.1, { type: 'square', gain: 0.05 }); tone(1319, 0.22, { type: 'square', gain: 0.05, delay: 0.08 }); break;
    case 'pack': noise(0.4, { gain: 0.1, freq: 1800 }); PENTA.forEach((f, i) => tone(f * 2, 0.3, { gain: 0.05, delay: 0.15 + i * 0.08 })); break;
    case 'turn': tone(587, 0.14, { type: 'triangle', gain: 0.09 }); tone(880, 0.18, { type: 'triangle', gain: 0.09, delay: 0.1 }); break;
    case 'victory': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.13, delay: i * 0.14 })); break;
    case 'defeat': [392, 370, 349, 311].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.11, delay: i * 0.2 })); break;
    case 'error': tone(196, 0.16, { type: 'square', gain: 0.06 }); break;
    default: break;
  }
}

export function startAmbience() {
  if (ambienceTimer || muted) return;
  const pluck = () => {
    if (!muted && ctx && ctx.state === 'running') {
      const f = PENTA[Math.floor(Math.random() * PENTA.length)] / 2;
      tone(f, 1.6, { type: 'triangle', gain: 0.035 });
      if (Math.random() < 0.4) tone(f * 1.5, 1.2, { gain: 0.02, delay: 0.35 });
    }
    ambienceTimer = setTimeout(pluck, 2600 + Math.random() * 3200);
  };
  ambienceTimer = setTimeout(pluck, 1200);
}
