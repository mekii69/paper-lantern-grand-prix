// Painting the night market: deep-teal ground, a lantern-lit asphalt ribbon with
// red-and-cream kerbs, market stalls and trees, glowing item boxes, and eight little
// karts with drivers, name tags, boost flames and bubble shields. All code, no assets.
import { TRACK, VIEW, ITEMS, KART } from './config.js';
import { centreline, lanterns, scenery, halfWidth, SAMPLES } from './track.js';

export const camera = { x: 640, y: 900, zoom: VIEW.zoom };

export function followCamera(state, dt, snap = false) {
  const p = state.player;
  const lookX = p.x + Math.cos(p.angle) * 90;
  const lookY = p.y + Math.sin(p.angle) * 90;
  if (snap) { camera.x = lookX; camera.y = lookY; return; }
  const k = 1 - Math.exp(-4.2 * dt);
  camera.x += (lookX - camera.x) * k;
  camera.y += (lookY - camera.y) * k;
}

function ribbon(ctx, width, style, dash = null) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i++) {
    const s = centreline[i % SAMPLES];
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash ?? []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawGround(ctx, w, h) {
  const grad = ctx.createRadialGradient(camera.x, camera.y, 120, camera.x, camera.y, 1100);
  grad.addColorStop(0, '#17503f');
  grad.addColorStop(0.55, '#0f3d33');
  grad.addColorStop(1, '#082a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(camera.x - w, camera.y - h, w * 2, h * 2);
  // Cobble speckle on a fixed world grid so the ground reads as a place, not a void.
  ctx.fillStyle = 'rgba(255,240,200,0.05)';
  const step = 92;
  const x0 = Math.floor((camera.x - w) / step) * step;
  const y0 = Math.floor((camera.y - h) / step) * step;
  for (let x = x0; x < camera.x + w; x += step) {
    for (let y = y0; y < camera.y + h; y += step) {
      const jitter = ((x * 31 + y * 17) % 23) - 11;
      ctx.beginPath();
      ctx.arc(x + jitter, y + jitter * 0.6, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTrack(ctx) {
  ribbon(ctx, TRACK.width + 30, '#5c2e35');                 // verge shadow
  ribbon(ctx, TRACK.width + 18, '#e8e0cc');                 // kerb base (cream)
  ribbon(ctx, TRACK.width + 18, '#c62f3b', [46, 46]);       // kerb stripes (red)
  ribbon(ctx, TRACK.width, '#3d4457');                      // asphalt
  ribbon(ctx, TRACK.width - 14, '#454e63');                 // worn centre
  ribbon(ctx, 5, 'rgba(255,243,214,0.5)', [34, 40]);        // dashed centre line

  // Start/finish: chequered band across the road at sample 0, with a gantry banner.
  const s = centreline[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const rows = 3, cols = 8, cw = TRACK.width / cols, ch = 15;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14161f' : '#f6efdd';
      ctx.fillRect(-ch * 1.5 + r * ch, -halfWidth + c * cw, ch, cw);
    }
  }
  ctx.restore();
}

function drawScenery(ctx, time) {
  for (const item of scenery) {
    if (Math.abs(item.x - camera.x) > 900 || Math.abs(item.y - camera.y) > 640) continue;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rot);
    if (item.kind === 'stall') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(-item.size * 0.9 + 5, -item.size * 0.6 + 7, item.size * 1.8, item.size * 1.2);
      ctx.fillStyle = `hsl(${item.hue} 55% 38%)`;
      ctx.fillRect(-item.size * 0.9, -item.size * 0.6, item.size * 1.8, item.size * 1.2);
      ctx.fillStyle = `hsl(${item.hue} 70% 58%)`;
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(-item.size * 0.9 + i * item.size * 0.45, -item.size * 0.6, item.size * 0.22, item.size * 1.2);
      }
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.arc(6, 8, item.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#14532d';
      ctx.beginPath(); ctx.arc(0, 0, item.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1b6b3a';
      ctx.beginPath(); ctx.arc(-item.size * 0.3, -item.size * 0.3, item.size * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,140,0.85)';
      for (let i = 0; i < 3; i++) {
        const a = item.rot + i * 2.1;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * item.size * 0.55, Math.sin(a) * item.size * 0.55, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#4b5568';
      ctx.beginPath();
      ctx.ellipse(0, 0, item.size * 0.8, item.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#66738a';
      ctx.beginPath();
      ctx.ellipse(-item.size * 0.2, -item.size * 0.18, item.size * 0.42, item.size * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Lantern poles: warm glow that breathes, strung along both edges of the road.
  for (const lamp of lanterns) {
    if (Math.abs(lamp.x - camera.x) > 900 || Math.abs(lamp.y - camera.y) > 640) continue;
    const glow = 0.75 + 0.25 * Math.sin(time * 2.2 + lamp.phase);
    const halo = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 58 * glow);
    halo.addColorStop(0, `hsla(${lamp.hue} 95% 72% / 0.55)`);
    halo.addColorStop(1, 'transparent');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 58 * glow, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(lamp.x - 2, lamp.y - 2, 4, 16);
    ctx.fillStyle = `hsl(${lamp.hue} 92% 66%)`;
    ctx.beginPath(); ctx.ellipse(lamp.x, lamp.y - 10, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,10,0.65)';
    ctx.lineWidth = 1.6;
    for (const rib of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.ellipse(lamp.x, lamp.y - 10, Math.max(2, 12 - Math.abs(rib) * 1.1), 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,240,0.92)';
    ctx.beginPath(); ctx.ellipse(lamp.x, lamp.y - 10, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoxes(ctx, state) {
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(state.time * 3 + box.phase) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    halo.addColorStop(0, 'rgba(255,207,63,0.5)');
    halo.addColorStop(1, 'transparent');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(state.time * 2 + box.phase) * 0.22);
    ctx.fillStyle = '#ffcf3f';
    ctx.strokeStyle = '#8a5a08';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-19, -19, 38, 38, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c62f3b';
    ctx.fillRect(-19, -5, 38, 10);
    ctx.fillRect(-5, -19, 10, 38);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
}

function drawKart(ctx, kart, time) {
  // Skid marks first, under everything.
  ctx.strokeStyle = 'rgba(16,18,26,0.55)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const mark of kart.skid) {
    ctx.beginPath();
    ctx.moveTo(mark.x - Math.cos(mark.a) * 8, mark.y - Math.sin(mark.a) * 8);
    ctx.lineTo(mark.x + Math.cos(mark.a) * 8, mark.y + Math.sin(mark.a) * 8);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Ground shadow + player ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(3, 6, 30, 19, kart.angle, 0, Math.PI * 2); ctx.fill();
  if (kart.player) {
    ctx.strokeStyle = `rgba(255,207,63,${0.65 + 0.3 * Math.sin(time * 5)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.moveTo(0, -58); ctx.lineTo(-10, -72); ctx.lineTo(10, -72);
    ctx.closePath(); ctx.fill();
    // Drift-charge arc: fills while you hold a drift, turns gold the moment the
    // release mini-boost is banked — the mechanic teaches itself on screen.
    if (kart.drifting) {
      const charge = Math.min(1, kart.driftCharge / KART.driftChargeSeconds);
      ctx.strokeStyle = charge >= 1 ? '#ffe066' : 'rgba(140,220,255,0.9)';
      ctx.lineWidth = charge >= 1 ? 6 : 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 47, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
  ctx.rotate(kart.angle);

  // Boost flames.
  if (kart.boost > 0) {
    const flicker = 26 + Math.sin(time * 46 + kart.x) * 9;
    const flame = ctx.createLinearGradient(-26, 0, -26 - flicker, 0);
    flame.addColorStop(0, 'rgba(255,240,180,0.95)');
    flame.addColorStop(0.4, 'rgba(255,140,40,0.85)');
    flame.addColorStop(1, 'transparent');
    ctx.fillStyle = flame;
    for (const side of [-9, 9]) {
      ctx.beginPath();
      ctx.moveTo(-24, side - 5); ctx.lineTo(-26 - flicker, side); ctx.lineTo(-24, side + 5);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels.
  ctx.fillStyle = '#171a24';
  for (const [wx, wy] of [[16, -19], [16, 13], [-19, -20], [-19, 14]]) {
    ctx.beginPath(); ctx.roundRect(wx, wy, 15, 8, 3); ctx.fill();
  }
  // Body: rounded nose, side pods, rear wing, seat.
  ctx.fillStyle = kart.body;
  ctx.strokeStyle = kart.trim;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-26, -17, 56, 34, 13); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.roundRect(14, -13, 18, 26, 9); ctx.fill();       // nose cone
  ctx.beginPath(); ctx.roundRect(-30, -20, 9, 40, 4); ctx.fill();       // rear wing
  ctx.fillStyle = 'rgba(20,22,31,0.85)';
  ctx.beginPath(); ctx.roundRect(-17, -11, 20, 22, 7); ctx.fill();      // seat
  ctx.fillStyle = '#fff8e6';
  ctx.beginPath(); ctx.arc(24, -8, 3.6, 0, Math.PI * 2); ctx.fill();    // headlights
  ctx.beginPath(); ctx.arc(24, 8, 3.6, 0, Math.PI * 2); ctx.fill();
  // Driver: helmet + visor + little scarf streaming behind.
  ctx.strokeStyle = kart.trim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.quadraticCurveTo(-20, Math.sin(time * 9 + kart.y) * 5, -32, Math.sin(time * 9 + kart.y + 1) * 8);
  ctx.stroke();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-4, 0, 11.5, -0.9, 0.9); ctx.fill();
  ctx.fillStyle = '#1c2436';
  ctx.beginPath(); ctx.roundRect(1, -6.5, 7, 13, 3.5); ctx.fill();      // visor
  ctx.restore();

  // Bubble shield + stun stars + name tag (unrotated, above the kart).
  if (kart.shield > 0) {
    ctx.fillStyle = 'rgba(140,220,255,0.20)';
    ctx.strokeStyle = 'rgba(180,235,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(kart.x - 15, kart.y - 18, 6, 0, Math.PI * 2); ctx.fill();
  }
  if (kart.stun > 0) {
    ctx.fillStyle = '#ffe066';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * (Math.PI * 2 / 3);
      ctx.fillText('✦', kart.x + Math.cos(a) * 24, kart.y - 30 + Math.sin(a) * 6);
    }
  }
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(8,20,24,0.8)';
  const label = kart.player ? 'YOU' : kart.name;
  ctx.strokeText(label, kart.x, kart.y - 41);
  ctx.fillStyle = kart.player ? '#ffcf3f' : '#fff8e6';
  ctx.fillText(label, kart.x, kart.y - 41);
}

export function render(ctx, state, width, height) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#082a2e';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawGround(ctx, width / camera.zoom, height / camera.zoom);
  drawTrack(ctx);
  drawScenery(ctx, state.time);

  // Ink slicks.
  for (const slick of state.slicks) {
    ctx.fillStyle = 'rgba(18,16,38,0.88)';
    ctx.beginPath(); ctx.ellipse(slick.x, slick.y, 30, 22, slick.x % 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,110,220,0.5)';
    ctx.beginPath(); ctx.ellipse(slick.x - 8, slick.y - 6, 11, 6, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  drawBoxes(ctx, state);

  // Firecrackers in flight, sparking.
  for (const cracker of state.crackers) {
    ctx.fillStyle = '#e5484d';
    ctx.beginPath(); ctx.arc(cracker.x, cracker.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe066';
    for (let i = 0; i < 5; i++) {
      const a = state.time * 30 + i * 1.26;
      ctx.fillRect(cracker.x + Math.cos(a) * 13 - 2, cracker.y + Math.sin(a) * 13 - 2, 4, 4);
    }
  }

  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state.time);

  // Particles (pickup sparkles, pops, finish confetti).
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - (state.time - p.born) / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function burst(state, x, y, color, count = 16, speed = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      born: state.time, life: 0.55 + Math.random() * 0.5,
      size: 3 + Math.random() * 4.5, color,
    });
  }
}

export function stepParticles(state, dt) {
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; }
  state.particles = state.particles.filter((p) => state.time - p.born < p.life);
}

export { ITEMS };
