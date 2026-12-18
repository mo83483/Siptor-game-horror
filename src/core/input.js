// Unified input: virtual joystick + look zone + buttons on touch, WASD/mouse/keys on desktop.
import { settings } from './settings.js';
export const input = {
  move: { x: 0, y: 0 }, lookDX: 0, lookDY: 0, run: false, crouch: false,
  actPressed: false, flashPressed: false, pausePressed: false, enabled: false
};
const $ = id => document.getElementById(id);
export function initInput() {
  const zoneL = $('zoneL'), zoneR = $('zoneR'), base = $('joyBase'), knob = $('joyKnob');
  let joyId = null, joyC = { x: 0, y: 0 }; const R = 55;
  zoneL.addEventListener('pointerdown', e => {
    if (joyId !== null) return; joyId = e.pointerId; zoneL.setPointerCapture(e.pointerId);
    const r = base.getBoundingClientRect(); joyC = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; upd(e);
  });
  zoneL.addEventListener('pointermove', e => { if (e.pointerId === joyId) upd(e); });
  const endJoy = e => { if (e.pointerId !== joyId) return; joyId = null; input.move.x = input.move.y = 0; knob.style.transform = 'translate(0,0)'; };
  zoneL.addEventListener('pointerup', endJoy); zoneL.addEventListener('pointercancel', endJoy);
  function upd(e) {
    let dx = e.clientX - joyC.x, dy = e.clientY - joyC.y; const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / R);
    dx = dx / d * k * R; dy = dy / d * k * R; knob.style.transform = `translate(${dx}px,${dy}px)`;
    const dead = 0.12; input.move.x = Math.abs(dx / R) < dead ? 0 : dx / R; input.move.y = Math.abs(dy / R) < dead ? 0 : -dy / R;
    if (Math.hypot(input.move.x, input.move.y) > 0.92 && !input.run) input.autoRun = true; else input.autoRun = false;
  }
  // look
  let lookId = null, lx = 0, ly = 0;
  zoneR.addEventListener('pointerdown', e => { if (lookId !== null) return; lookId = e.pointerId; zoneR.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY; });
  zoneR.addEventListener('pointermove', e => { if (e.pointerId !== lookId) return; input.lookDX += e.clientX - lx; input.lookDY += e.clientY - ly; lx = e.clientX; ly = e.clientY; });
  const endLook = e => { if (e.pointerId === lookId) lookId = null; };
  zoneR.addEventListener('pointerup', endLook); zoneR.addEventListener('pointercancel', endLook);
  // buttons
  const hold = (id, fn) => { const b = $(id); b.addEventListener('pointerdown', e => { e.stopPropagation(); fn(true, b); }); b.addEventListener('pointerup', e => fn(false, b)); b.addEventListener('pointercancel', e => fn(false, b)); };
  hold('btnRun', (d, b) => { input.run = d; b.classList.toggle('on', d); });
  hold('btnCrouch', (d, b) => { if (d) { input.crouch = !input.crouch; b.classList.toggle('on', input.crouch); } });
  hold('btnAct', d => { if (d) input.actPressed = true; });
  hold('btnFlash', d => { if (d) input.flashPressed = true; });
  hold('btnPause', d => { if (d) input.pausePressed = true; });
  // keyboard (desktop testing)
  const keys = {};
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyE') input.actPressed = true; if (e.code === 'KeyF') input.flashPressed = true;
    if (e.code === 'KeyC') { input.crouch = !input.crouch; $('btnCrouch').classList.toggle('on', input.crouch); } if (e.code === 'Escape') input.pausePressed = true;
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  input.pollKeys = () => {
    if (joyId !== null) return; const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const l = Math.hypot(x, y) || 1; input.move.x = x / l; input.move.y = y / l; input.keyRun = !!(keys.ShiftLeft || keys.ShiftRight);
  };
}
export function consumeLook() { const l = { x: input.lookDX, y: input.lookDY }; input.lookDX = input.lookDY = 0; const s = 0.0042 * settings.sens; return { x: l.x * s, y: l.y * s }; }
