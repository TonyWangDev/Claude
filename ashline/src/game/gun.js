import { approach, clamp, rng } from '../core/math.js';
import { damageAt } from '../data/weapons.js';

/** Weapon state machine. Pure logic: feed it intent, it emits shots and events. */
export class Gun {
  constructor(w) {
    this.w = w; this.ammo = w.mag; this.reserve = w.reserve; this.cool = 0; this.ads = 0; this.stf = 0;
    this.reloadT = -1; this.reloadDur = 0; this.inserted = false; this.bloom = 0; this.shots = 0; this.sinceShot = 9;
    this.held = false; this.chamber = 0; this.tac = false;
    // Fixed per-weapon recoil pattern: learnable, with a little noise on top.
    const r = rng([...w.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    this.pattern = Array.from({ length: 40 }, (_, i) => ({ v: (i === 0 ? 1.25 : i < 6 ? 1.08 : 0.82) * (0.92 + r() * 0.16), h: Math.sin(i * 0.42 + r() * 0.5) * 0.9 + w.recoil.climb * Math.min(1, i / 8) }));
  }
  get reloading() { return this.reloadT >= 0; }
  get progress() { return this.reloading ? this.reloadT / this.reloadDur : 0; }
  startReload() {
    if (this.reloading || this.reserve <= 0 || this.ammo >= this.w.mag + (this.w.shell || this.w.mode === 'bolt' ? 0 : this.ammo > 0 ? 1 : 0)) return false;
    this.empty = this.ammo === 0; this.reloadT = 0; this.inserted = false;
    this.reloadDur = this.empty ? this.w.reloadEmpty : this.w.reload;
    return true;
  }
  /** Sprinting, swapping or sliding cancels; if the magazine is already in, the rounds are kept. */
  cancelReload() { const was = this.reloading; this.reloadT = -1; return was; }
  insert() {
    if (this.inserted) return; this.inserted = true;
    if (this.w.shell) { this.ammo++; this.reserve--; return; }
    const cap = this.w.mag + (this.empty || this.w.mode === 'bolt' ? 0 : 1), n = Math.min(cap - this.ammo, this.reserve);
    this.ammo += n; this.reserve -= n;
  }
  /** Cone half-angle in degrees for the current state. */
  spread(s) {
    const [lo, hi] = this.w.hip, moving = clamp((s.speed || 0) / this.w.move.sprint);
    let hip = lo + (hi - lo) * clamp(moving * 0.45 + this.bloom + (s.air ? 0.6 : 0) + (s.slide ? 0.1 : 0));
    if (s.crouch) hip *= 0.82; if (s.prone) hip *= 0.7;
    if (this.tac) hip *= 0.45;
    const a = this.ads * this.ads;
    return hip * (1 - a) + (this.w.adsSpread || 0) * a;
  }
  /**
   * intent: { fire, ads, sprint, busy } ; state: { speed, air, crouch, prone, slide }
   * returns { shots: n, events: [...] }
   */
  update(dt, intent, state = {}) {
    const w = this.w, ev = []; let shots = 0;
    this.sinceShot += dt; this.cool -= dt;
    // sprint-to-fire: raising the weapon out of a sprint takes time
    this.stf = intent.sprint ? w.stf : Math.max(0, this.stf - dt);
    const adsRate = 1 / (w.ads * (intent.adsMul || 1));
    this.ads = approach(this.ads, intent.ads && !intent.sprint && !intent.busy && !(w.scope && this.reloading) ? 1 : 0, dt * adsRate * (intent.ads ? 1 : 1.25));
    this.bloom = approach(this.bloom, 0, dt * 2.4);
    if (this.sinceShot > 0.22 + 60 / w.rpm) this.shots = 0;

    if (this.reloading) {
      this.reloadT += dt * (intent.reloadMul || 1);
      if (this.progress > (w.shell ? 0.55 : this.empty ? 0.56 : 0.66) && !this.inserted) { this.insert(); ev.push('magIn'); }
      if (this.reloadT >= this.reloadDur) {
        this.reloadT = -1;
        if (w.shell && this.ammo < w.mag && this.reserve > 0) { this.reloadT = 0; this.inserted = false; ev.push('shell'); }
        else ev.push('reloaded');
      }
    }
    const press = intent.fire && !this.held; this.held = !!intent.fire;
    if (press) this.buffer = 0.12; else this.buffer = Math.max(0, (this.buffer || 0) - dt);
    const want = w.mode === 'auto' ? intent.fire : this.buffer > 0;
    if (want && !intent.busy && !intent.sprint) {
      if (this.reloading && this.ammo > 0 && (w.shell || this.inserted)) { this.cancelReload(); ev.push('cancel'); }
      if (!this.reloading && this.stf <= 0) {
        if (this.ammo <= 0) { if (press) ev.push('dry'); this.startReload() && ev.push('reload'); }
        else {
          // the cooldown accumulates, so rate of fire is exact at any frame rate
          if (this.cool < -dt) this.cool = 0;
          while (this.cool <= 0 && this.ammo > 0) {
            shots++; this.ammo--; this.cool += 60 / w.rpm; this.buffer = 0;
            this.shots++; this.sinceShot = 0; this.bloom = Math.min(1, this.bloom + 0.13);
            if (w.mode !== 'auto') { if (w.mode !== 'semi') ev.push('cycle'); break; }
          }
        }
      }
    }
    return { shots, events: ev };
  }
  /** Degrees of view kick for the most recent shot. */
  kick(state = {}, rand = Math.random) {
    const p = this.pattern[Math.min(this.shots - 1, 39)] || this.pattern[0], r = this.w.recoil;
    const m = (state.crouch ? 0.92 : 1) * (state.prone ? 0.75 : 1) * (state.mount ? 0.35 : 1) * (1 - 0.12 * this.ads);
    return { v: r.v * p.v * m * (0.94 + rand() * 0.12), h: r.h * (p.h + (rand() - 0.5) * 0.7) * m };
  }
  damage(dist, part) { return damageAt(this.w, dist, part); }
}
