// The Lantern Market circuit: a closed Catmull-Rom centreline sampled once, then every
// question the game asks — where is the road, how far along is this kart, which way is
// the next bend — is answered from those samples.
import { TRACK } from './config.js';

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const pts = TRACK.points;
const N = TRACK.samples;
export const centreline = [];
for (let i = 0; i < N; i++) {
  const u = (i / N) * pts.length;
  const seg = Math.floor(u) % pts.length;
  const t = u - Math.floor(u);
  const p = catmull(
    pts[(seg - 1 + pts.length) % pts.length], pts[seg],
    pts[(seg + 1) % pts.length], pts[(seg + 2) % pts.length], t);
  centreline.push({ x: p[0], y: p[1] });
}
// Tangent + normal + cumulative length per sample.
export let lapLength = 0;
for (let i = 0; i < N; i++) {
  const a = centreline[i], b = centreline[(i + 1) % N];
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  a.tx = dx / len; a.ty = dy / len;      // forward
  a.nx = -a.ty; a.ny = a.tx;             // left normal
  a.seg = len;
  a.dist = lapLength;
  lapLength += len;
}
export const SAMPLES = N;
export const halfWidth = TRACK.width / 2;

/** Point at fractional lap position `frac` (0..1), shifted `lateral` units left of centre. */
export function pointAt(frac, lateral = 0) {
  const idx = ((Math.floor(frac * N) % N) + N) % N;
  const s = centreline[idx];
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: Math.atan2(s.ty, s.tx), idx };
}

/** Sample `ahead` samples past index `idx` (wrapping), shifted laterally. */
export function pointAhead(idx, ahead, lateral = 0) {
  const s = centreline[((idx + ahead) % N + N) % N];
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral };
}

/**
 * Nearest centreline sample to (x, y), searching a window around `hint` so a kart on a
 * parallel straight never snaps across the infield. Returns index + signed lateral offset.
 */
export function locate(x, y, hint = 0, window = 90) {
  let best = hint, bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = ((hint + k) % N + N) % N;
    const s = centreline[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = centreline[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { idx: best, lateral, dist: Math.sqrt(bestD) };
}

/** How sharply the road bends `ahead` samples from `idx` (0 straight, ~1 hairpin). */
export function curvatureAt(idx, ahead = 46) {
  const a = centreline[((idx % N) + N) % N];
  const b = centreline[(((idx + ahead) % N) + N) % N];
  const dot = a.tx * b.tx + a.ty * b.ty;
  return Math.max(0, 1 - dot);
}

// Deterministic scenery scatter (seeded, so screenshots and every visit match): lantern
// poles hug the road, stalls and trees fill the infield and the outside verge.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const rand = seededRandom(20261222);

export const lanterns = [];
for (let i = 0; i < N; i += 18) {
  const s = centreline[i];
  const side = (i / 18) % 2 === 0 ? 1 : -1;
  lanterns.push({
    x: s.x + s.nx * side * (halfWidth + 34),
    y: s.y + s.ny * side * (halfWidth + 34),
    hue: [8, 36, 48, 340][Math.floor(rand() * 4)],
    phase: rand() * Math.PI * 2,
  });
}

export const scenery = [];
let guard = 0;
while (scenery.length < 150 && guard++ < 4000) {
  const x = 60 + rand() * 2860, y = 60 + rand() * 1860;
  let clear = true;
  for (let i = 0; i < N; i += 6) {
    const s = centreline[i];
    if ((s.x - x) ** 2 + (s.y - y) ** 2 < (halfWidth + 58) ** 2) { clear = false; break; }
  }
  if (!clear) continue;
  const kind = rand();
  scenery.push({
    x, y,
    kind: kind < 0.42 ? 'stall' : kind < 0.78 ? 'tree' : 'rock',
    size: 20 + rand() * 26,
    hue: [8, 36, 150, 190, 340][Math.floor(rand() * 5)],
    rot: rand() * Math.PI * 2,
  });
}
