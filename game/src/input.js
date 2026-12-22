// Keyboard + mouse/touch input. Arrows or WASD drive, Shift drifts, Space (or a click
// on the item slot) fires the held item, P/Esc pauses, R restarts, M mutes.
export const keys = new Set();
export const touch = { steer: 0, throttle: 0, brake: 0, drift: false };
export const actions = { useItem: false, pause: false, restart: false, mute: false, start: false };

export function installInput(onAnyKey) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === ' ' || k === 'enter') { actions.useItem = true; actions.start = true; }
      if (k === 'p' || k === 'escape') actions.pause = true;
      if (k === 'r') actions.restart = true;
      if (k === 'm') actions.mute = true;
    }
    keys.add(k);
    onAnyKey?.();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  // On-screen pedals for mouse/touch: hold to steer / accelerate / brake / drift.
  for (const btn of document.querySelectorAll('[data-hold]')) {
    const name = btn.dataset.hold;
    const on = (e) => { e.preventDefault(); setTouch(name, true); btn.classList.add('held'); onAnyKey?.(); };
    const off = () => { setTouch(name, false); btn.classList.remove('held'); };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointerleave', off);
    btn.addEventListener('pointercancel', off);
  }
}

function setTouch(name, held) {
  if (name === 'left') touch.steer = held ? -1 : (touch.steer < 0 ? 0 : touch.steer);
  if (name === 'right') touch.steer = held ? 1 : (touch.steer > 0 ? 0 : touch.steer);
  if (name === 'gas') touch.throttle = held ? 1 : 0;
  if (name === 'brake') touch.brake = held ? 1 : 0;
  if (name === 'drift') touch.drift = held;
}

export function readInput() {
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0) || touch.steer,
    throttle: (keys.has('arrowup') || keys.has('w') ? 1 : 0) || touch.throttle,
    brake: (keys.has('arrowdown') || keys.has('s') ? 1 : 0) || touch.brake,
    drift: keys.has('shift') || touch.drift,
  };
}

export function takeActions() {
  const taken = { ...actions };
  actions.useItem = actions.pause = actions.restart = actions.mute = actions.start = false;
  return taken;
}
