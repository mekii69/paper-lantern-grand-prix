// Procedural WebAudio: a puttering engine that follows your speed, countdown beeps,
// pickup chimes, boost whoosh, firecracker pops and a finish fanfare. No audio files.
let ctx = null;
let engine = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'square';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc.start(); sub.start();
    engine = { osc, sub, filter, gain };
  } catch { ctx = null; }
}

export function setMuted(value) {
  muted = value;
  if (engine) engine.gain.gain.value = 0;
}
export function isMuted() { return muted; }

/** Engine note from speed each frame; silent on the title screen and when muted. */
export function updateEngine(speedRatio, boosting, active) {
  if (!ctx || !engine) return;
  const target = muted || !active ? 0 : 0.028 + speedRatio * 0.03;
  engine.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  const base = 62 + speedRatio * 168 + (boosting ? 46 : 0);
  engine.osc.frequency.setTargetAtTime(base, ctx.currentTime, 0.05);
  engine.sub.frequency.setTargetAtTime(base / 2, ctx.currentTime, 0.05);
  engine.filter.frequency.setTargetAtTime(520 + speedRatio * 1500, ctx.currentTime, 0.08);
}

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.2, freq = 1200, when = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.12),
  go: () => { tone(880, 0.5, 'square', 0.16); tone(1320, 0.5, 'sine', 0.1, 0.02); },
  pickup: () => { tone(784, 0.12, 'sine', 0.16); tone(1047, 0.16, 'sine', 0.16, 0.08); tone(1568, 0.22, 'sine', 0.12, 0.16); },
  boost: () => { noise(0.55, 0.22, 900); tone(220, 0.5, 'sawtooth', 0.07, 0, 660); },
  shield: () => tone(520, 0.35, 'sine', 0.14, 0, 920),
  ink: () => tone(300, 0.3, 'sine', 0.14, 0, 110),
  cracker: () => { noise(0.3, 0.26, 2400); tone(1200, 0.25, 'square', 0.06, 0, 300); },
  pop: () => { noise(0.22, 0.3, 1800); tone(160, 0.2, 'sine', 0.2, 0, 60); },
  stun: () => tone(620, 0.45, 'triangle', 0.16, 0, 180),
  lap: () => { tone(659, 0.14, 'square', 0.1); tone(988, 0.24, 'square', 0.1, 0.12); },
  finalLap: () => { tone(659, 0.14, 'square', 0.12); tone(784, 0.14, 'square', 0.12, 0.14); tone(1047, 0.34, 'square', 0.12, 0.28); },
  finish: () => {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.32, 'square', 0.11, i * 0.16));
    noise(0.7, 0.1, 3200, 0.1);
  },
  click: () => tone(700, 0.07, 'sine', 0.1),
};
