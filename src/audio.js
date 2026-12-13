// Procedural harbor sound: waves, splashes, reel clicks and catch chimes,
// all synthesized with WebAudio — no audio files, nothing to download.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startWaves();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, filterFreq, gain = 0.2, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

function startWaves() {
  // A slow filtered-noise swell that breathes like water against the pier.
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
    data[i] = last * 3;
  }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.16;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.07;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
}

export const sfx = {
  cast: () => { noise(0.35, 1800, 0.12); tone(520, 0.3, 'sine', 0.05, 180); },
  splash: (big = false) => { noise(big ? 0.5 : 0.3, 900, big ? 0.35 : 0.22); tone(220, 0.18, 'sine', 0.08, 90); },
  nibble: () => tone(880, 0.07, 'triangle', 0.10),
  bite: () => { tone(1174, 0.12, 'triangle', 0.22); tone(1568, 0.16, 'triangle', 0.18, null, 0.07); noise(0.2, 1200, 0.15); },
  hook: () => { tone(660, 0.1, 'square', 0.08, 990); noise(0.25, 1000, 0.2); },
  reelClick: () => tone(1900 + Math.random() * 500, 0.03, 'square', 0.045),
  surge: () => { noise(0.4, 700, 0.18); tone(140, 0.35, 'sawtooth', 0.05, 90); },
  snap: () => { tone(1400, 0.12, 'square', 0.16, 300); noise(0.2, 2400, 0.2); },
  escape: () => tone(440, 0.4, 'sine', 0.12, 196),
  catchChime: (rare = false) => {
    const notes = rare ? [784, 988, 1175, 1568, 2093] : [659, 880, 1175];
    notes.forEach((f, i) => tone(f, 0.35, 'triangle', 0.16, null, i * 0.09));
    noise(0.45, 900, 0.22);
  },
  coin: () => { tone(1568, 0.09, 'square', 0.07); tone(2093, 0.22, 'square', 0.07, null, 0.07); },
  buy: () => { tone(880, 0.1, 'triangle', 0.14); tone(1318, 0.25, 'triangle', 0.14, null, 0.09); },
  denied: () => tone(196, 0.2, 'square', 0.08),
  ui: () => tone(740, 0.05, 'triangle', 0.06),
  bell: () => { tone(523, 1.2, 'sine', 0.16); tone(784, 1.0, 'sine', 0.08, null, 0.02); },
};
