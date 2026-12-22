// Race state: the eight karts on the grid, the item boxes, slicks and firecrackers in
// flight, and the clock. Pure data plus reset — behaviour lives in karts.js / items.js.
import { RACERS, ITEM_ROWS, TRACK } from './config.js';
import { pointAt, SAMPLES, lapLength } from './track.js';

export const PHASE = { TITLE: 'title', COUNTDOWN: 'countdown', RACING: 'racing', FINISHED: 'finished' };

export function makeKart(spec, gridSlot) {
  // Two-wide grid behind the start line: pole position front-left, you start 4th so the
  // first lap has somebody to chase and somebody in the mirror.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -42 : 42;
  const back = (row + 1) * 88;
  const spot = pointAt(-back / lapLength, col);
  return {
    ...spec,
    x: spot.x, y: spot.y, angle: spot.angle,
    vx: 0, vy: 0, speed: 0,
    idx: ((Math.round(-back / lapLength * SAMPLES) % SAMPLES) + SAMPLES) % SAMPLES,
    lateral: col, progress: -back, lap: 1, lapStart: 0, lastLap: null, bestLap: null,
    item: null, itemTimer: 0, boost: 0, shield: 0, stun: 0, spin: 0,
    drifting: false, driftCharge: 0, offTrack: false,
    finished: false, finishTime: null, place: gridSlot + 1,
    aiOffset: (gridSlot % 3 - 1) * 34, aiWobble: gridSlot * 1.7, aiUseAt: 0,
    skid: [],
  };
}

export function createState() {
  const state = {
    phase: PHASE.TITLE,
    time: 0, countdown: 0, banner: '', bannerUntil: 0,
    karts: [], boxes: [], slicks: [], crackers: [], particles: [],
    muted: false, paused: false, autopilot: false,
    results: null, playerPlaceAtFinish: null,
  };
  resetRace(state);
  return state;
}

export function resetRace(state) {
  // Grid order: rivals shuffled by skill around the player in slot 3 (4th).
  const order = [3, 1, 5, 0, 2, 6, 4, 7]; // indexes into RACERS per grid slot
  state.karts = order.map((racerIdx, slot) => makeKart(RACERS[racerIdx], slot));
  state.player = state.karts.find((k) => k.player);
  state.boxes = [];
  for (const frac of ITEM_ROWS) {
    for (const lateral of [-46, 0, 46]) {
      const p = pointAt(frac, lateral);
      state.boxes.push({ x: p.x, y: p.y, active: true, respawnAt: 0, phase: frac * 40 + lateral });
    }
  }
  state.slicks = [];
  state.crackers = [];
  state.particles = [];
  state.time = 0;
  state.results = null;
  state.playerPlaceAtFinish = null;
  state.banner = '';
  updatePlaces(state);
}

/** Rank by total progress; finished karts keep their finishing order ahead of the rest. */
export function updatePlaces(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.place = i + 1; });
  return sorted;
}

export function formatTime(seconds) {
  if (seconds == null || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export { TRACK };
