// Screenshot scenes behind ?shot=grid|race|items|finish. Each stages the real race —
// same physics, same rivals, same items — and lets it run, so every frame is a moment
// the game genuinely produces: the grid under the countdown, mid-race traffic with the
// lap counter up, a boost through the gift boxes, and the results after crossing first.
import { COUNTDOWN_SECONDS } from './config.js';
import { pointAt, lapLength, SAMPLES } from './track.js';
import { PHASE, resetRace, updatePlaces } from './state.js';
import { stepRace } from './karts.js';
import { useItem } from './items.js';
import { camera, followCamera, burst } from './render.js';

const STEP = 1 / 60;

function run(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) stepRace(state, null, STEP);
}

/** Put a kart on the road at lap fraction `frac`, already rolling at `speed`. */
function place(state, kart, frac, lateral, speed, lap = 1) {
  const spot = pointAt(frac, lateral);
  kart.x = spot.x; kart.y = spot.y; kart.angle = spot.angle;
  kart.vx = Math.cos(spot.angle) * speed;
  kart.vy = Math.sin(spot.angle) * speed;
  kart.speed = speed;
  kart.idx = spot.idx;
  kart.lateral = lateral;
  kart.lap = lap;
  kart.progress = (lap - 1) * lapLength + frac * lapLength;
  kart.finished = false;
  kart.finishTime = null;
}

export function stageShot(name, state) {
  resetRace(state);
  state.autopilot = true;
  state.frozen = true;

  if (name === 'race') {
    state.phase = PHASE.RACING;
    state.player.aiOffset = 0;
    state.player.aiWobble = 0;
    // Drive the opening lap and a bit, firing items as they come, like a player would.
    for (let i = 0; i < 60 * 27; i++) {
      if (state.player.item && i % 150 === 0) useItem(state, state.player, []);
      stepRace(state, null, STEP);
    }
    if (!state.player.item) state.player.item = 'cracker';
    state.banner = state.player.lap >= 2 ? `LAP ${state.player.lap}/3` : 'GO! GO! GO!';
    state.bannerUntil = state.time + 99;
  } else if (name === 'items') {
    state.phase = PHASE.RACING;
    state.time = 24.6;
    // The pack funnels into the gift-box row at 42% of the lap; you arrive boosting,
    // bubble up, with a firecracker already away and ink on the road behind.
    // Player first in this list, then the rivals in road order.
    const spots = [
      [0.396, -26, 452], [0.406, 36, 418], [0.388, 30, 410], [0.380, -44, 416],
      [0.371, 8, 402], [0.362, -18, 408], [0.353, 44, 396], [0.344, -38, 400],
    ];
    const roadOrder = [state.player, ...state.karts.filter((k) => !k.player)];
    roadOrder.forEach((kart, i) => place(state, kart, ...spots[i], 2));
    const p = state.player;
    p.boost = 1.6;
    p.shield = 6;
    p.item = 'chili';
    p.bestLap = 20.7;
    p.lapStart = 3.9;
    const ahead = state.karts[1];
    state.crackers.push({
      x: p.x + Math.cos(p.angle) * 120, y: p.y + Math.sin(p.angle) * 120,
      vx: Math.cos(p.angle) * 640, vy: Math.sin(p.angle) * 640,
      born: state.time - 0.1, owner: p,
    });
    state.slicks.push({
      x: p.x - Math.cos(p.angle) * 90, y: p.y - Math.sin(p.angle) * 90,
      born: state.time - 2, owner: ahead,
    });
    updatePlaces(state);
    run(state, 0.35);
    state.banner = 'LAP 2/3';
    state.bannerUntil = state.time + 99;
  } else if (name === 'finish') {
    state.phase = PHASE.RACING;
    state.time = 61.8;
    // Final lap, home straight: you lead the pack to the chequered line and cross first.
    // Player first in this list, then the rivals in road order behind.
    const gaps = [0.986, 0.970, 0.963, 0.954, 0.945, 0.936, 0.927, 0.918];
    const lanes = [-24, 34, -44, 12, -8, 46, -34, 22];
    const roadOrder = [state.player, ...state.karts.filter((k) => !k.player)];
    roadOrder.forEach((kart, i) => {
      place(state, kart, gaps[i], lanes[i], 428 - i * 7, 3);
      kart.bestLap = 20.4 + i * 0.5;
      kart.lapStart = 41.5 + i * 0.5;
    });
    state.player.boost = 1.1;
    updatePlaces(state);
    for (let i = 0; i < 60 * 4 && state.phase !== PHASE.FINISHED; i++) {
      stepRace(state, null, STEP);
    }
    burst(state, state.player.x, state.player.y - 30, '#ffcf3f', 42, 300);
    burst(state, state.player.x, state.player.y - 30, '#e5484d', 30, 240);
    burst(state, state.player.x, state.player.y - 30, '#46d17c', 30, 260);
    state.banner = '';
  } else {
    // grid (default): eight karts on the grid, countdown running, start line ahead.
    state.phase = PHASE.COUNTDOWN;
    state.countdown = COUNTDOWN_SECONDS - 1.05; // shows "2"
  }

  followCamera(state, 0, true);
  if (name === 'grid' || !name) {
    // Frame the whole grid and the chequered line, not just your kart.
    const line = pointAt(0.004, 0);
    camera.x = (camera.x + line.x) / 2 + 60;
    camera.y = (camera.y + line.y) / 2;
  }
  return state;
}

export { SAMPLES };
