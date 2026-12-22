// Items you pick up: glowing gift boxes across the road hand out an Ember Chili boost,
// a Bubble Shield, an Ink Slick to drop, or a Firecracker to fire. Trailing karts draw
// stronger items, so last place is never hopeless and first place is never safe.
import { ITEM_RESPAWN } from './config.js';

const TABLE = [
  // [item, weight when leading, weight when trailing]
  ['chili', 34, 30],
  ['shield', 30, 14],
  ['ink', 26, 16],
  ['cracker', 10, 40],
];

export function rollItem(place, fieldSize, rand = Math.random) {
  const t = fieldSize <= 1 ? 0 : (place - 1) / (fieldSize - 1); // 0 leading → 1 last
  let total = 0;
  const weights = TABLE.map(([name, lead, trail]) => {
    const w = lead + (trail - lead) * t;
    total += w;
    return [name, w];
  });
  let roll = rand() * total;
  for (const [name, w] of weights) {
    roll -= w;
    if (roll <= 0) return name;
  }
  return 'chili';
}

/** Boxes hand an item to any kart that touches one empty-handed; then they nap. */
export function updateBoxes(state, events) {
  for (const box of state.boxes) {
    if (!box.active) {
      if (state.time >= box.respawnAt) box.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.item || kart.finished) continue;
      if ((kart.x - box.x) ** 2 + (kart.y - box.y) ** 2 < 38 ** 2) {
        kart.item = rollItem(kart.place, state.karts.length);
        kart.aiUseAt = state.time + 1.2 + Math.random() * 2.4;
        box.active = false;
        box.respawnAt = state.time + ITEM_RESPAWN;
        events.push({ type: 'pickup', kart, item: kart.item });
        break;
      }
    }
  }
}

/** Fire the held item. Returns true if something happened. */
export function useItem(state, kart, events) {
  if (!kart.item || kart.stun > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') {
    kart.boost = Math.max(kart.boost, 2.3);
  } else if (item === 'shield') {
    kart.shield = 9;
  } else if (item === 'ink') {
    state.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 46,
      y: kart.y - Math.sin(kart.angle) * 46,
      born: state.time, owner: kart,
    });
  } else if (item === 'cracker') {
    state.crackers.push({
      x: kart.x + Math.cos(kart.angle) * 40,
      y: kart.y + Math.sin(kart.angle) * 40,
      vx: Math.cos(kart.angle) * 640 + kart.vx * 0.4,
      vy: Math.sin(kart.angle) * 640 + kart.vy * 0.4,
      born: state.time, owner: kart,
    });
  }
  events.push({ type: 'use', kart, item });
  return true;
}

/** A hit lands unless a bubble shield eats it. Stun spins the kart and kills its speed. */
export function hitKart(state, kart, events, cause) {
  if (kart.finished || kart.stun > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    events.push({ type: 'shield-block', kart, cause });
    return false;
  }
  kart.stun = 1.15;
  kart.spin = (Math.random() < 0.5 ? -1 : 1) * 9;
  kart.boost = 0;
  events.push({ type: 'stun', kart, cause });
  return true;
}

export function updateHazards(state, dt, events) {
  // Ink slicks: spin anyone who rolls through (the dropper gets a short grace).
  state.slicks = state.slicks.filter((s) => state.time - s.born < 14);
  for (const slick of state.slicks) {
    for (const kart of state.karts) {
      if (kart === slick.owner && state.time - slick.born < 1.6) continue;
      if ((kart.x - slick.x) ** 2 + (kart.y - slick.y) ** 2 < 34 ** 2) {
        if (hitKart(state, kart, events, 'ink')) slick.born = -99; // one victim per slick
      }
    }
  }
  state.slicks = state.slicks.filter((s) => state.time - s.born < 14);

  // Firecrackers fly straight, pop on the first kart they meet (never their owner).
  const flying = [];
  for (const cracker of state.crackers) {
    cracker.x += cracker.vx * dt;
    cracker.y += cracker.vy * dt;
    let popped = state.time - cracker.born > 1.6;
    for (const kart of state.karts) {
      if (kart === cracker.owner) continue;
      if ((kart.x - cracker.x) ** 2 + (kart.y - cracker.y) ** 2 < 36 ** 2) {
        hitKart(state, kart, events, 'cracker');
        events.push({ type: 'pop', x: cracker.x, y: cracker.y });
        popped = true;
        break;
      }
    }
    if (!popped) flying.push(cracker);
  }
  state.crackers = flying;
}
