// EMBER LEDGER — synthesized sound effects (WebAudio, no audio files).
// The AudioContext is created lazily on the first user gesture, so the
// game never makes noise on load (and screenshot poses stay silent).

let ctx = null;
let muted = false;

export function setMuted(value) { muted = !!value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

// One oscillator blip with a pitch glide and a short decay envelope.
function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.16, delay = 0 }) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Filtered noise burst for impacts.
function noise({ dur = 0.18, gain = 0.2, freq = 900, delay = 0 }) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

// Named effects used by the engine.
export const sfx = {
  playCard() { tone({ freq: 620, end: 940, type: 'triangle', dur: 0.12, gain: 0.12 }); },
  hit() { noise({ dur: 0.16, gain: 0.22, freq: 1100 }); tone({ freq: 180, end: 70, type: 'square', dur: 0.16, gain: 0.1 }); },
  bigHit() { noise({ dur: 0.3, gain: 0.3, freq: 700 }); tone({ freq: 120, end: 45, type: 'sawtooth', dur: 0.32, gain: 0.14 }); },
  block() { tone({ freq: 320, end: 210, type: 'triangle', dur: 0.14, gain: 0.14 }); noise({ dur: 0.08, gain: 0.06, freq: 2400 }); },
  hurt() { tone({ freq: 240, end: 110, type: 'sawtooth', dur: 0.22, gain: 0.13 }); },
  poison() { tone({ freq: 520, end: 260, type: 'sine', dur: 0.25, gain: 0.1 }); tone({ freq: 390, end: 195, dur: 0.25, gain: 0.08, delay: 0.09 }); },
  draft() { [523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.16, gain: 0.11, delay: i * 0.07 })); },
  gold() { tone({ freq: 1180, type: 'triangle', dur: 0.09, gain: 0.1 }); tone({ freq: 1560, type: 'triangle', dur: 0.14, gain: 0.1, delay: 0.06 }); },
  heal() { [392, 523, 659].forEach((f, i) => tone({ freq: f, dur: 0.2, gain: 0.09, delay: i * 0.08 })); },
  turn() { tone({ freq: 440, end: 440, type: 'triangle', dur: 0.1, gain: 0.08 }); },
  select() { tone({ freq: 760, dur: 0.06, gain: 0.06 }); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.34, gain: 0.13, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.4, gain: 0.12, delay: i * 0.17 })); },
};
