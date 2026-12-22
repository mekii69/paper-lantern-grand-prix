// Paper Lantern Grand Prix — boot, the fixed-step race loop, and turning race events
// (pickups, stuns, laps, the finish) into banners, particles and sound.
import { COUNTDOWN_SECONDS, TRACK } from './config.js';
import { createState, resetRace, PHASE } from './state.js';
import { stepRace } from './karts.js';
import { useItem } from './items.js';
import { render, followCamera, burst, stepParticles } from './render.js';
import { initHud, updateHud, showResults, setMuteLabel } from './hud.js';
import { installInput, readInput, takeActions } from './input.js';
import { ensureAudio, setMuted, isMuted, updateEngine, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createState();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function startRace() {
  ensureAudio();
  resetRace(state);
  state.phase = PHASE.COUNTDOWN;
  state.countdown = COUNTDOWN_SECONDS;
  state.paused = false;
  state.autopilot = false;
  followCamera(state, 0, true);
  sfx.click();
}

const callbacks = {
  start: startRace,
  restart: startRace,
  pause: () => {
    if (state.phase === PHASE.RACING || state.phase === PHASE.COUNTDOWN) {
      state.paused = !state.paused;
    }
  },
  mute: () => { setMuted(!isMuted()); setMuteLabel(isMuted()); },
  useItem: () => {
    ensureAudio();
    if (state.phase === PHASE.RACING) {
      const events = [];
      if (useItem(state, state.player, events)) handleEvents(events);
    }
  },
};
initHud(callbacks);
installInput(ensureAudio);

function banner(text, seconds = 2.2) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}

function handleEvents(events) {
  for (const event of events) {
    const kart = event.kart;
    if (event.type === 'go') { sfx.go(); banner('GO! GO! GO!', 1.4); }
    if (event.type === 'pickup' && kart.player) {
      sfx.pickup();
      burst(state, kart.x, kart.y - 16, '#ffcf3f', 18, 210);
    }
    if (event.type === 'use' && kart.player) {
      if (event.item === 'chili') sfx.boost();
      if (event.item === 'shield') sfx.shield();
      if (event.item === 'ink') sfx.ink();
      if (event.item === 'cracker') sfx.cracker();
    }
    if (event.type === 'pop') { sfx.pop(); burst(state, event.x, event.y, '#ffe066', 22, 280); }
    if (event.type === 'stun') {
      burst(state, kart.x, kart.y - 14, '#c9b8ff', 16, 200);
      if (kart.player) { sfx.stun(); banner(event.cause === 'ink' ? 'INKED! 🖤' : 'FIRECRACKERED! 🧨', 1.5); }
    }
    if (event.type === 'shield-block' && kart.player) {
      sfx.shield(); banner('SHIELD BLOCKED IT! 🫧', 1.5);
      burst(state, kart.x, kart.y - 16, '#9fdcff', 18, 220);
    }
    if (event.type === 'lap' && kart.player) {
      if (event.lap === TRACK.laps) { sfx.finalLap(); banner('🔔 FINAL LAP!', 2.4); }
      else { sfx.lap(); banner(`LAP ${event.lap}/${TRACK.laps}`, 2); }
    }
    if (event.type === 'finish' && kart.player) {
      sfx.finish();
      burst(state, kart.x, kart.y - 30, '#ffcf3f', 46, 320);
      burst(state, kart.x, kart.y - 30, '#e5484d', 32, 260);
      burst(state, kart.x, kart.y - 30, '#46d17c', 32, 280);
    }
    if (event.type === 'results') showResults(state);
  }
}

// Screenshot staging (?shot=grid|race|items|finish) freezes a real race moment.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, state);
  if (state.phase === PHASE.FINISHED) showResults(state);
} else {
  followCamera(state, 0, true);
}

const STEP = 1 / 60;
let last = performance.now();
let accumulator = 0;
let lastCountShown = null;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  const actions = takeActions();
  if (!state.frozen) {
    if (actions.mute) callbacks.mute();
    if (actions.pause) callbacks.pause();
    if (actions.restart && state.phase !== PHASE.TITLE) startRace();
    if (actions.start && state.phase === PHASE.TITLE) startRace();
    else if (actions.useItem && state.phase === PHASE.RACING && !state.paused) callbacks.useItem();
  }

  if (!state.paused && !state.frozen) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = stepRace(state, readInput(), STEP);
      handleEvents(events);
      stepParticles(state, STEP);
      if (state.phase === PHASE.COUNTDOWN) {
        const shown = Math.ceil(state.countdown - 0.6);
        if (shown !== lastCountShown && shown >= 1) { sfx.countBeep(); lastCountShown = shown; }
      }
    }
    followCamera(state, dt);
  }

  const p = state.player;
  updateEngine(Math.min(1, Math.abs(p.speed) / 520), p.boost > 0,
    state.phase === PHASE.RACING && !state.paused && !state.frozen);
  render(ctx, state, canvas.width, canvas.height);
  updateHud(state);
}
requestAnimationFrame(frame);

// Debug/playtest hook: lets tools/playtest.mjs drive a real race headlessly.
window.__lantern = {
  state,
  startRace,
  setAutopilot: (on) => { state.autopilot = !!on; },
  giveItem: (item) => { state.player.item = item; },
  useItem: callbacks.useItem,
  snapshot: () => ({
    phase: state.phase, time: state.time, paused: state.paused,
    lap: state.player.lap, place: state.player.place, item: state.player.item,
    speed: Math.round(state.player.speed), progress: Math.round(state.player.progress),
    finished: state.player.finished, results: state.results,
    karts: state.karts.map((k) => ({ name: k.name, lap: k.lap, place: k.place })),
  }),
};
