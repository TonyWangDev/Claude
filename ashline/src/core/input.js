import { clamp } from './math.js';

/** Merges keyboard+mouse, touch and gamepad into one intent object. */
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', KeyC: 'crouch', ControlLeft: 'crouch', KeyZ: 'prone', KeyR: 'reload', KeyV: 'melee', KeyG: 'lethal', KeyE: 'lethal', KeyQ: 'tactical', KeyX: 'field', Digit1: 'w1', Digit2: 'w2', Digit3: 's1', Digit4: 's2', Digit5: 's3', KeyB: 'stance', KeyT: 'mount', Tab: 'score', KeyF: 'use', Enter: 'use' };
export class Input {
  constructor(el, ui) {
    this.el = el; this.down = {}; this.edge = {}; this.dx = 0; this.dy = 0; this.stick = { x: 0, z: 0 }; this.kind = 'mouse'; this.enabled = false; this.sens = 1; this.locked = false; this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100; if (this.touch) this.kind = 'touch';
    this.dragLook = false; this.lastSprint = -9; this.tacWant = false;
    addEventListener('keydown', (e) => { const k = KEYS[e.code]; if (!k || !this.enabled) return; e.preventDefault(); if (e.repeat) return; this.press(k); this.kind = 'mouse'; });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.down[k] = false; });
    addEventListener('blur', () => { this.down = {}; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => { if (!this.enabled || this.touch && e.sourceCapabilities?.firesTouchEvents) return; this.kind = 'mouse'; if (!this.locked && !this.dragLook) { this.lock(); return; } this.press(e.button === 2 ? 'ads' : e.button === 1 ? 'melee' : 'fire'); e.preventDefault(); });
    addEventListener('mouseup', (e) => { this.down[e.button === 2 ? 'ads' : e.button === 1 ? 'melee' : 'fire'] = false; });
    addEventListener('mousemove', (e) => { if (!this.enabled || !(this.locked || this.dragLook) || this.kind === 'touch') return; if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; this.dx += e.movementX; this.dy += e.movementY; });
    addEventListener('wheel', () => { if (this.enabled) this.edge.swap = true; }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked && this.enabled) this.onUnlock?.(); });
    document.addEventListener('pointerlockerror', () => { this.dragLook = true; this.onNoLock?.(); });
    this.bindTouch(ui);
  }
  lock() { if (this.touch || this.locked) return; try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); p?.catch?.((e) => { if (e.name === 'NotSupportedError') { this.el.requestPointerLock()?.catch?.(() => { this.dragLook = true; this.onNoLock?.(); }); } else if (e.name !== 'InvalidStateError') { this.dragLook = true; this.onNoLock?.(); } }); } catch { this.dragLook = true; } }
  press(k) { this.down[k] = true; this.edge[k] = true; if (k === 'sprint') { const t = performance.now() / 1000; this.tacWant = t - this.lastSprint < 0.35 || !!this.autoTac; this.lastSprint = t; } }
  take(k) { const v = this.edge[k]; this.edge[k] = false; return !!v; }
  clear() { this.edge = {}; this.down = {}; this.dx = this.dy = 0; this.stick.x = this.stick.z = 0; }
  bindTouch(ui) {
    const pad = ui.querySelector('#pad'), nub = ui.querySelector('#nub'), look = ui.querySelector('#look'); let pid = null, ox = 0, oy = 0; const looks = new Map();
    const mv = (e) => { const x = e.clientX - ox, y = e.clientY - oy, l = Math.hypot(x, y), m = 56, k = l > m ? m / l : 1; nub.style.transform = `translate(${x * k}px,${y * k}px)`; this.stick.x = clamp(x / m, -1, 1); this.stick.z = clamp(-y / m, -1, 1); const spr = l > m * 1.15 && -y > Math.abs(x) * 1.1; if (spr && !this.down.sprint) { this.down.sprint = true; this.tacWant = true; } if (!spr) this.down.sprint = false; pad.classList.toggle('spr', spr); };
    pad.addEventListener('pointerdown', (e) => { if (pid !== null) return; this.kind = 'touch'; pid = e.pointerId; pad.setPointerCapture(pid); const r = pad.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; mv(e); e.preventDefault(); });
    pad.addEventListener('pointermove', (e) => e.pointerId === pid && mv(e)); const end = (e) => { if (e.pointerId !== pid) return; pid = null; this.stick.x = this.stick.z = 0; this.down.sprint = false; nub.style.transform = ''; pad.classList.remove('spr'); }; pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    const drag = (el, key) => { el.addEventListener('pointerdown', (e) => { this.kind = 'touch'; looks.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); if (key) { if (key === 'ads') { this.down.ads = !this.down.ads; el.classList.toggle('on', this.down.ads); } else this.press(key); el.classList.add('hit'); } e.preventDefault(); }); el.addEventListener('pointermove', (e) => { const p = looks.get(e.pointerId); if (!p) return; const x = e.clientX - p[0], y = e.clientY - p[1], a = 1.5 + Math.min(1.5, Math.hypot(x, y) * 0.06); this.dx += x * a; this.dy += y * a; p[0] = e.clientX; p[1] = e.clientY; }); const up = (e) => { looks.delete(e.pointerId); if (key && key !== 'ads') this.down[key] = false; el.classList.remove('hit'); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); };
    drag(look, null); for (const b of ui.querySelectorAll('[data-k]')) drag(b, b.dataset.k);
  }
  pollPad(dt) {
    const g = navigator.getGamepads?.().find((p) => p && p.connected); if (!g) return null; const dz = (v) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88), [lx, ly, rx, ry] = g.axes.map(dz); const map = { 0: 'jump', 1: 'crouch', 2: 'reload', 3: 'swap', 4: 'tactical', 5: 'lethal', 6: 'ads', 7: 'fire', 8: 'score', 9: 'pause', 10: 'sprint', 11: 'melee', 12: 's1', 13: 's2', 14: 'field', 15: 's3' };
    this.pp ||= {}; g.buttons.forEach((b, i) => { const k = map[i], on = b.value > 0.35; if (!k) return; if (on && !this.pp[i]) { this.kind = 'pad'; this.press(k); if (k === 'sprint') this.tacWant = true; } if (!on && this.pp[i]) this.down[k] = false; this.pp[i] = on; }); if (lx || ly || rx || ry) this.kind = 'pad';
    if (this.kind !== 'pad') return null; this.stick.x = lx; this.stick.z = -ly; if (ly > -0.4) { this.down.sprint = false; } const c = (v) => Math.sign(v) * Math.abs(v) ** 1.7; this.dx += c(rx) * 1500 * dt; this.dy += c(ry) * 1050 * dt; return g;
  }
  move() { if (this.kind !== 'mouse') return { x: this.stick.x, z: this.stick.z }; const d = this.down; return { x: (d.right ? 1 : 0) - (d.left ? 1 : 0), z: (d.up ? 1 : 0) - (d.down ? 1 : 0) }; }
}
