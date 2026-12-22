// Kart physics and the rival drivers. Arcade model: velocity splits into forward and
// sideways parts, grip kills the sideways part, drifting loosens grip for a tighter line
// and banks a mini-boost. Rivals steer at a point up the road, brake for bends they can
// see coming, wobble a little, and rubber-band gently so the pack stays a race.
import { KART, TRACK } from './config.js';
import { locate, pointAhead, curvatureAt, lapLength, SAMPLES, halfWidth } from './track.js';
import { updateBoxes, updateHazards, useItem } from './items.js';
import { updatePlaces, PHASE } from './state.js';

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function driveKart(state, kart, input, dt) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let side = -kart.vx * fy + kart.vy * fx;

  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  if (kart.stun > 0) {
    kart.stun -= dt;
    kart.angle += kart.spin * dt;
    kart.spin *= Math.pow(0.12, dt);
    fwd *= Math.pow(0.25, dt);
    side *= Math.pow(0.25, dt);
    input = { steer: 0, throttle: 0, brake: 0, drift: false };
  }

  // Steering only bites while rolling; drift sharpens it and loosens the rear.
  const rolling = Math.min(1, Math.abs(fwd) / 130);
  const wasDrifting = kart.drifting;
  kart.drifting = input.drift && Math.abs(input.steer) > 0.25 && fwd > 190;
  if (kart.drifting) {
    kart.driftCharge += dt;
  } else {
    if (wasDrifting && kart.driftCharge >= KART.driftChargeSeconds) {
      kart.boost = Math.max(kart.boost, 0.85); // drift-release mini-boost
      kart.driftBoosted = true;
    }
    kart.driftCharge = 0;
  }
  const turn = KART.turnRate * (kart.drifting ? KART.driftTurn : 1);
  kart.angle += input.steer * turn * rolling * dt * (fwd < 0 ? -1 : 1);

  // Engine, brake/reverse, and the caps: boost > tarmac > grass.
  const cap = kart.boost > 0 ? KART.boostSpeed
    : kart.offTrack ? KART.offTrackSpeed : KART.topSpeed * (kart.player ? 1 : kart.skill);
  if (input.throttle > 0) fwd += KART.accel * input.throttle * dt * (kart.boost > 0 ? 1.7 : 1);
  if (kart.boost > 0) fwd += 520 * dt;
  if (input.brake > 0) {
    fwd -= (fwd > 12 ? KART.brake : KART.accel * 0.55) * input.brake * dt;
    fwd = Math.max(fwd, -KART.reverseMax);
  }
  const drag = kart.offTrack ? 1.5 : 0.32;
  fwd -= fwd * drag * dt * 0.28;
  if (fwd > cap) fwd = Math.max(cap, fwd - 560 * dt);
  if (!input.throttle && kart.boost <= 0) fwd -= fwd * 0.55 * dt;

  const grip = kart.drifting ? KART.driftGrip : KART.grip;
  side *= Math.exp(-grip * dt);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * side;
  kart.vy = nfy * fwd + nfx * side;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwd;

  // Skid marks while drifting or sliding hard.
  if ((kart.drifting || Math.abs(side) > 150) && fwd > 120) {
    kart.skid.push({ x: kart.x, y: kart.y, a: kart.angle, born: state.time });
    if (kart.skid.length > 90) kart.skid.shift();
  }
  kart.skid = kart.skid.filter((s) => state.time - s.born < 2.6);
}

/** Where this kart is on the lap, how far it has come in total, and lap bookkeeping. */
function trackProgress(state, kart, events) {
  const found = locate(kart.x, kart.y, kart.idx);
  let delta = found.idx - kart.idx;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  kart.idx = found.idx;
  kart.lateral = found.lateral;
  kart.offTrack = Math.abs(found.lateral) > halfWidth - 6;
  const before = kart.progress;
  kart.progress += (delta / SAMPLES) * lapLength;

  const lapLine = (kart.lap) * lapLength; // progress at which the next lap starts
  if (!kart.finished && before < lapLine && kart.progress >= lapLine && state.time > 4) {
    const lapTime = state.time - kart.lapStart;
    kart.lastLap = lapTime;
    if (kart.bestLap == null || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStart = state.time;
    if (kart.lap >= TRACK.laps) {
      kart.finished = true;
      kart.finishTime = state.time;
      events.push({ type: 'finish', kart });
    } else {
      kart.lap += 1;
      events.push({ type: 'lap', kart, lap: kart.lap });
    }
  }
}

/** Rival driver: aim up the road, brake for the bend ahead, use items, avoid slicks,
 *  and pick a passing lane instead of driving into the kart ahead — without this the
 *  whole pack stacks into one overlapping clump on the first sweeper. */
function aiInput(state, kart, dt) {
  const lookahead = 26 + Math.abs(kart.speed) * 0.11;
  const wobble = Math.sin(state.time * 0.7 + kart.aiWobble) * 22;
  let lane = kart.aiOffset + wobble;
  let traffic = null;
  for (const other of state.karts) {
    if (other === kart) continue;
    const dx = other.x - kart.x, dy = other.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const beside = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 8 && ahead < 150 && Math.abs(beside) < 58) {
      if (!traffic || ahead < traffic.ahead) traffic = { ahead, beside };
    }
  }
  if (traffic) {
    // Swing to whichever side of the kart ahead has more road, and ease off while
    // the pass is still being set up so rivals queue and overtake, not pile up.
    const side = traffic.beside > 0 ? -1 : 1;
    lane = Math.max(-58, Math.min(58, kart.lateral + side * 64));
  }
  let target = pointAhead(kart.idx, Math.round(lookahead), lane);
  // Steer around an ink slick sitting on the racing line.
  for (const slick of state.slicks) {
    const d2 = (slick.x - kart.x) ** 2 + (slick.y - kart.y) ** 2;
    if (d2 < 170 ** 2) {
      target = pointAhead(kart.idx, Math.round(lookahead), kart.lateral > 0 ? -52 : 52);
      break;
    }
  }
  const wanted = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(wanted - kart.angle);
  const bend = curvatureAt(kart.idx, 52);
  // Rubber-band: a touch faster when behind the player, a touch kinder when ahead.
  const gap = state.player.progress - kart.progress;
  const band = Math.max(-0.035, Math.min(0.05, gap / 9000));
  const cornerSpeed = KART.topSpeed * kart.skill * (1 + band) * (1 - Math.min(0.52, bend * 0.85));
  // In traffic, cap pace at the kart ahead until the passing lane opens up.
  const trafficCap = traffic && traffic.ahead < 92 ? cornerSpeed * 0.86 : cornerSpeed;
  const throttle = kart.speed < trafficCap ? 1 : 0;
  const brake = kart.speed > cornerSpeed + 95 ? 0.8 : 0;
  if (!kart.player && kart.item && state.time >= kart.aiUseAt) useItem(state, kart, state._events);
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle, brake,
    drift: Math.abs(diff) > 0.55 && kart.speed > 260,
  };
}

/** The same driver, lent to the player for screenshot staging and the playtest. */
export function autopilotInput(state, kart) {
  return aiInput(state, { ...kart, skill: 1.0, item: null }, 0);
}

function collideKarts(state) {
  const karts = state.karts;
  // Two separation passes: in a tight pack one pass leaves the middle kart still
  // overlapping both neighbours, which reads on screen as karts driving through
  // each other. The second pass settles the clump into distinct, touching karts.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < karts.length; i++) {
      for (let j = i + 1; j < karts.length; j++) {
        const a = karts[i], b = karts[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = KART.radius * 1.86;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2), push = (min - d) / 2;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          if (pass === 0) {
            // Trade a little momentum along the contact normal, so a rear-end
            // shove slows the hitter and nudges the kart ahead instead of both
            // bouncing apart at full speed.
            const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            const bump = 34 + Math.max(0, closing) * 0.32;
            a.vx -= nx * bump; a.vy -= ny * bump;
            b.vx += nx * bump; b.vy += ny * bump;
          }
        }
      }
    }
  }
}

/** One fixed step of the whole race. `playerInput` is {steer, throttle, brake, drift}. */
export function stepRace(state, playerInput, dt) {
  const events = [];
  state._events = events;
  if (state.phase === PHASE.COUNTDOWN) {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.phase = PHASE.RACING;
      state.time = 0;
      for (const kart of state.karts) kart.lapStart = 0;
      events.push({ type: 'go' });
    }
    return events;
  }
  if (state.phase !== PHASE.RACING && state.phase !== PHASE.FINISHED) return events;

  state.time += dt;
  for (const kart of state.karts) {
    const input = kart.player && !state.autopilot
      ? playerInput
      : kart.finished
        ? { ...aiInput(state, kart, dt), throttle: 0.55 }
        : aiInput(state, kart, dt);
    driveKart(state, kart, input, dt);
  }
  collideKarts(state);
  for (const kart of state.karts) trackProgress(state, kart, events);
  updateBoxes(state, events);
  updateHazards(state, dt, events);
  updatePlaces(state);

  // The race ends for the player at the line; rivals are ranked on the road behind.
  if (state.phase === PHASE.RACING && state.player.finished) {
    state.phase = PHASE.FINISHED;
    state.playerPlaceAtFinish = state.player.place;
    state.results = updatePlaces(state).map((kart) => ({
      name: kart.name, body: kart.body, player: !!kart.player,
      time: kart.finished ? kart.finishTime : null,
      bestLap: kart.bestLap,
      behind: kart.finished ? 0 : Math.max(0, (TRACK.laps * lapLength - kart.progress) / 380),
    }));
    events.push({ type: 'results' });
  }
  return events;
}
