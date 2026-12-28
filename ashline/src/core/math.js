export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
/** Frame-rate independent exponential approach. */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const approach = (a, b, step) => (a < b ? Math.min(a + step, b) : Math.max(a - step, b));

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Damped spring (semi-implicit, sub-stepped) – all weapon and camera kick runs through these. */
export class Spring {
  constructor(stiffness = 180, damping = 18) { this.k = stiffness; this.c = damping; this.x = 0; this.v = 0; this.target = 0; }
  kick(v) { this.v += v; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (-(this.x - this.target) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
  reset() { this.x = this.v = 0; }
}
