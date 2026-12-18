// Lanternfall Duel — fully synthesized WebAudio sound.
// No audio files: every effect is oscillators + filtered noise shaped by
// short envelopes, and the ambience is a slow two-oscillator pad under a
// gentle pentatonic pluck pattern, like a distant market band.

let ctx = null;
let master = null;
let ambientNodes = null;
let pluckTimer = 0;
let settings = { volume: 0.7, muted: false };

export function setAudioSettings(next) {
  settings = { ...settings, ...next };
  if (master && ctx) master.gain.setTargetAtTime(settings.muted ? 0 : settings.volume, ctx.currentTime, 0.05);
}

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
  // Browsers block audio before the first gesture; stay silent until then
  // instead of creating a suspended context (and a console warning).
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = settings.muted ? 0 : settings.volume;
  // A whisper of generated reverb makes the synths feel like a street at night.
  const verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 1.4);
  const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.4;
  }
  verb.buffer = impulse;
  const wet = ctx.createGain(); wet.gain.value = 0.22;
  master.connect(ctx.destination);
  master.connect(verb); verb.connect(wet); wet.connect(ctx.destination);
  return ctx;
}

function tone({ freq, end, type = 'sine', dur = 0.25, gain = 0.2, delay = 0 }) {
  const ac = ensureContext(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env); env.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.2, gain = 0.18, freq = 1200, q = 0.8, delay = 0 }) {
  const ac = ensureContext(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass';
  filter.frequency.value = freq; filter.Q.value = q;
  const env = ac.createGain(); env.gain.value = gain;
  src.connect(filter); filter.connect(env); env.connect(master);
  src.start(t0);
}

const PENTA = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

export const sfx = {
  click() { tone({ freq: 660, end: 520, type: 'triangle', dur: 0.08, gain: 0.08 }); },
  draw() { noiseBurst({ dur: 0.14, gain: 0.06, freq: 2600, q: 1.6 }); },
  play() {
    tone({ freq: 392, type: 'triangle', dur: 0.16, gain: 0.14 });
    tone({ freq: 587, type: 'triangle', dur: 0.22, gain: 0.12, delay: 0.06 });
    noiseBurst({ dur: 0.12, gain: 0.05, freq: 1800 });
  },
  summon() {
    tone({ freq: 262, end: 523, type: 'sine', dur: 0.3, gain: 0.14 });
    tone({ freq: 784, type: 'sine', dur: 0.35, gain: 0.08, delay: 0.1 });
  },
  attack() {
    noiseBurst({ dur: 0.16, gain: 0.16, freq: 700, q: 0.6 });
    tone({ freq: 180, end: 70, type: 'sawtooth', dur: 0.18, gain: 0.1 });
  },
  hurt() { tone({ freq: 220, end: 110, type: 'square', dur: 0.16, gain: 0.07 }); },
  death() {
    tone({ freq: 440, end: 98, type: 'triangle', dur: 0.45, gain: 0.13 });
    noiseBurst({ dur: 0.35, gain: 0.08, freq: 500, q: 0.5, delay: 0.03 });
  },
  spell() {
    for (let i = 0; i < 4; i++) tone({ freq: PENTA[2 + i], type: 'sine', dur: 0.3, gain: 0.1, delay: i * 0.07 });
  },
  freeze() {
    tone({ freq: 1568, end: 1046, type: 'sine', dur: 0.4, gain: 0.08 });
    noiseBurst({ dur: 0.3, gain: 0.05, freq: 5200, q: 2.2 });
  },
  heal() {
    tone({ freq: 523, type: 'sine', dur: 0.35, gain: 0.1 });
    tone({ freq: 784, type: 'sine', dur: 0.45, gain: 0.09, delay: 0.12 });
  },
  armor() { tone({ freq: 196, type: 'triangle', dur: 0.3, gain: 0.14 }); noiseBurst({ dur: 0.1, gain: 0.05, freq: 900 }); },
  heroPower() {
    tone({ freq: 330, end: 660, type: 'triangle', dur: 0.3, gain: 0.13 });
    tone({ freq: 990, type: 'sine', dur: 0.35, gain: 0.07, delay: 0.14 });
  },
  turn() { tone({ freq: 880, type: 'sine', dur: 0.18, gain: 0.07 }); },
  error() { tone({ freq: 160, end: 120, type: 'square', dur: 0.14, gain: 0.05 }); },
  victory() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.14, delay: i * 0.16 }));
    noiseBurst({ dur: 0.8, gain: 0.04, freq: 4000, q: 0.4, delay: 0.5 });
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.6, gain: 0.12, delay: i * 0.24 }));
  },
  unlock() {
    [659, 880, 1318].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.4, gain: 0.1, delay: i * 0.11 }));
  },
};

// Ambient pad: two detuned triangles through a slow filter LFO, plus a
// sparse plucked pentatonic line. Started on first user gesture only.
export function startAmbience() {
  const ac = ensureContext(); if (!ac || ambientNodes) return;
  const gain = ac.createGain(); gain.gain.value = 0.035;
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 620;
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ac.createGain(); lfoGain.gain.value = 240;
  lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
  const oscs = [146.83, 220, 293.66].map((f, i) => {
    const o = ac.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle';
    o.frequency.value = f; o.detune.value = i * 4 - 4;
    o.connect(filter); o.start(); return o;
  });
  filter.connect(gain); gain.connect(master); lfo.start();
  ambientNodes = { gain, oscs, lfo };
  const pluck = () => {
    if (!ambientNodes) return;
    if (!settings.muted) {
      const f = PENTA[Math.floor(Math.random() * PENTA.length)];
      tone({ freq: f, type: 'triangle', dur: 1.1, gain: 0.035 });
      if (Math.random() < 0.4) tone({ freq: f * 1.5, type: 'sine', dur: 0.9, gain: 0.02, delay: 0.35 });
    }
    pluckTimer = window.setTimeout(pluck, 2600 + Math.random() * 3400);
  };
  pluckTimer = window.setTimeout(pluck, 1400);
}

export function stopAmbience() {
  window.clearTimeout(pluckTimer);
  if (!ambientNodes || !ctx) return;
  const { gain, oscs, lfo } = ambientNodes;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  window.setTimeout(() => { oscs.forEach((o) => { try { o.stop(); } catch { /* done */ } }); try { lfo.stop(); } catch { /* done */ } }, 900);
  ambientNodes = null;
}
