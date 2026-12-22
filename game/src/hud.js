// The heads-up display: lap counter and clock top-left, a live standings tower under
// it (every kart, its gap to the leader, and the item it is holding), race position
// top-right in type you can read at a glance, item slot + speed bottom-right, minimap
// bottom-left with every kart as a coloured dot, plus title / countdown / results.
import { TRACK, ITEMS } from './config.js';
import { centreline, SAMPLES } from './track.js';
import { formatTime, PHASE } from './state.js';

const $ = (id) => document.getElementById(id);
const els = {};
let minimapCtx = null;
let mapBounds = null;

export function initHud(callbacks) {
  for (const id of ['lap', 'clock', 'best', 'position', 'standings', 'item-slot', 'item-icon', 'item-name',
    'speed', 'banner', 'title', 'results', 'results-body', 'results-head', 'countdown',
    'pause-veil', 'mute-btn', 'wrong-way']) {
    els[id] = $(id);
  }
  minimapCtx = $('minimap').getContext('2d');
  const xs = centreline.map((s) => s.x), ys = centreline.map((s) => s.y);
  mapBounds = {
    minX: Math.min(...xs) - 130, maxX: Math.max(...xs) + 130,
    minY: Math.min(...ys) - 130, maxY: Math.max(...ys) + 130,
  };
  $('start-btn').addEventListener('click', callbacks.start);
  $('again-btn').addEventListener('click', callbacks.restart);
  $('restart-btn').addEventListener('click', callbacks.restart);
  $('pause-btn').addEventListener('click', callbacks.pause);
  els['mute-btn'].addEventListener('click', callbacks.mute);
  els['item-slot'].addEventListener('click', callbacks.useItem);
}

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`;

function drawMinimap(state) {
  const ctx = minimapCtx;
  const W = 232, H = 164;
  const sx = W / (mapBounds.maxX - mapBounds.minX);
  const sy = H / (mapBounds.maxY - mapBounds.minY);
  const px = (x) => (x - mapBounds.minX) * sx;
  const py = (y) => (y - mapBounds.minY) * sy;
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 4) {
    const s = centreline[i % SAMPLES];
    if (i === 0) ctx.moveTo(px(s.x), py(s.y)); else ctx.lineTo(px(s.x), py(s.y));
  }
  ctx.closePath();
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(232,224,204,0.9)';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#3d4457';
  ctx.stroke();
  // Item rows as gold ticks.
  ctx.fillStyle = '#ffcf3f';
  for (const box of state.boxes) {
    if (box.active) ctx.fillRect(px(box.x) - 2, py(box.y) - 2, 4, 4);
  }
  for (const kart of state.karts) {
    ctx.beginPath();
    ctx.arc(px(kart.x), py(kart.y), kart.player ? 6.5 : 5, 0, Math.PI * 2);
    ctx.fillStyle = kart.body;
    ctx.fill();
    ctx.lineWidth = kart.player ? 2.6 : 1.4;
    ctx.strokeStyle = kart.player ? '#fff8e6' : 'rgba(8,20,24,0.7)';
    ctx.stroke();
  }
}

let standingsHtml = '';
function drawStandings(state) {
  const ranked = [...state.karts].sort((a, b) => a.place - b.place);
  const leader = ranked[0];
  const live = state.phase === PHASE.RACING || state.phase === PHASE.FINISHED;
  const html = ranked.map((kart) => {
    const gap = !live || kart === leader
      ? '—'
      : `+${Math.max(0, (leader.progress - kart.progress) / 380).toFixed(1)}`;
    const held = kart.item ? `<span class="held">${ITEMS[kart.item].icon}</span>` : '';
    return `<li class="${kart.player ? 'you' : ''}">`
      + `<span class="place">${ordinal(kart.place)}</span>`
      + `<span class="dot" style="background:${kart.body}"></span>`
      + `<span class="name">${kart.name}</span>${held}`
      + `<span class="gap">${gap}</span></li>`;
  }).join('');
  if (html !== standingsHtml) {
    standingsHtml = html;
    els.standings.innerHTML = html;
  }
}

export function updateHud(state) {
  const p = state.player;
  els.lap.textContent = `LAP ${Math.min(p.lap, TRACK.laps)}/${TRACK.laps}`;
  els.clock.textContent = formatTime(state.time);
  els.best.textContent = p.bestLap ? `BEST ${formatTime(p.bestLap)}` : 'BEST --:--.-';
  els.position.innerHTML = `${ordinal(p.place)}<span class="of">/${state.karts.length}</span>`;
  els.speed.textContent = `${Math.max(0, Math.round(Math.abs(p.speed) * 0.42))}`;
  if (p.item) {
    els['item-icon'].textContent = ITEMS[p.item].icon;
    els['item-name'].textContent = ITEMS[p.item].name;
    els['item-slot'].classList.add('full');
  } else {
    els['item-icon'].textContent = '·';
    els['item-name'].textContent = 'no item';
    els['item-slot'].classList.remove('full');
  }
  els['wrong-way'].classList.toggle('show',
    state.phase === PHASE.RACING && p.speed < -25);
  drawStandings(state);
  drawMinimap(state);

  // Overlays by phase.
  els.title.classList.toggle('show', state.phase === PHASE.TITLE);
  els.results.classList.toggle('show', state.phase === PHASE.FINISHED);
  els['pause-veil'].classList.toggle('show', state.paused);
  if (state.phase === PHASE.COUNTDOWN) {
    const n = Math.ceil(state.countdown - 0.6);
    els.countdown.textContent = n >= 1 ? String(n) : 'GO!';
    els.countdown.classList.add('show');
    els.countdown.classList.toggle('go', n < 1);
  } else if (state.phase === PHASE.RACING && state.time < 0.8) {
    els.countdown.textContent = 'GO!';
    els.countdown.classList.add('show', 'go');
  } else {
    els.countdown.classList.remove('show');
  }
  const bannerOn = state.banner && state.time < state.bannerUntil;
  els.banner.textContent = bannerOn ? state.banner : '';
  els.banner.classList.toggle('show', !!bannerOn);
}

export function showResults(state) {
  const place = state.playerPlaceAtFinish;
  els['results-head'].textContent =
    place === 1 ? '🏮 You win the Lantern Grand Prix!' :
    place <= 3 ? `🏮 Podium — ${ordinal(place)} place!` :
    `Finished ${ordinal(place)} of ${state.karts.length}`;
  els['results-body'].innerHTML = state.results.map((row, i) => `
    <tr class="${row.player ? 'you' : ''}">
      <td>${ordinal(i + 1)}</td>
      <td><span class="dot" style="background:${row.body}"></span>${row.name}</td>
      <td>${row.time != null ? formatTime(row.time) : `+${row.behind.toFixed(1)}s`}</td>
      <td>${row.bestLap ? formatTime(row.bestLap) : '—'}</td>
    </tr>`).join('');
}

export function setMuteLabel(muted) {
  els['mute-btn'].textContent = muted ? '🔇' : '🔊';
}
