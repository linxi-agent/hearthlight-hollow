// Hearthlight Hollow — tiny WebAudio sound effects, generated in code (no files).

let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain, freq) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

const lastPlay = {};
export function playSfx(name) {
  const now = performance.now();
  if (lastPlay[name] && now - lastPlay[name] < 90) return;
  lastPlay[name] = now;
  switch (name) {
    case 'chop': noiseBurst(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.12, 80); break;
    case 'mine': tone(2200, 0.06, 'square', 0.05, 1400); noiseBurst(0.05, 0.12, 3000); break;
    case 'pick': tone(660, 0.09, 'sine', 0.1, 880); break;
    case 'hammer': noiseBurst(0.06, 0.2, 1600); tone(180, 0.07, 'triangle', 0.1, 90); break;
    case 'built': tone(523, 0.12, 'sine', 0.12); setTimeout(() => tone(784, 0.16, 'sine', 0.12), 90); break;
    case 'saw': noiseBurst(0.16, 0.1, 2400); break;
    case 'cook': tone(392, 0.1, 'sine', 0.09, 523); break;
    case 'forge': tone(1560, 0.1, 'square', 0.05, 1100); tone(2093, 0.07, 'sine', 0.06); break;
    case 'eat': tone(440, 0.08, 'sine', 0.08, 560); break;
    case 'click': tone(700, 0.05, 'sine', 0.07, 900); break;
    case 'place': tone(330, 0.09, 'triangle', 0.12, 220); break;
    case 'event': tone(587, 0.14, 'sine', 0.11); setTimeout(() => tone(880, 0.18, 'sine', 0.11), 110); break;
    case 'warn': tone(294, 0.16, 'sawtooth', 0.06, 220); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.12), i * 120)); break;
    default: break;
  }
}
