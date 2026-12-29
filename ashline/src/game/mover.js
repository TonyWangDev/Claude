import { approach, clamp, damp } from '../core/math.js';

// Movement tuned for a fast, grounded modern shooter. See docs/RESEARCH.md for how the values were chosen.
export const MOVE = {
  radius: 0.34, stand: 1.78, crouch: 1.22, prone: 0.55, eye: { stand: 1.62, crouch: 1.06, slide: 0.82, prone: 0.4 },
  gravity: 17.5, jump: 5.75, accel: 62, friction: 11, airAccel: 14,
  slideSpeed: 8.7, slideTime: 0.78, slideCancelAt: 0.16, slideSprintDelay: 0.16,
  tacTime: 3.4, tacRecharge: 0.42, tacSlideDelay: 0.35, coyote: 0.1, buffer: 0.12,
};

/** First-person locomotion: sprint, tac-sprint, slide (cancel), jump, mantle, crouch, prone. */
export class Mover {
  constructor(world) { this.world = world; this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.reset(); }
  reset(x = 0, y = 0, z = 0) {
    Object.assign(this.p, { x, y, z }); Object.assign(this.v, { x: 0, y: 0, z: 0 });
    this.stance = 'stand'; this.ground = true; this.air = 0; this.sliding = 0; this.sprint = false; this.tac = false;
    this.tacLeft = MOVE.tacTime; this.tacLock = 0; this.sprintLock = 0; this.mantle = null; this.eye = MOVE.eye.stand; this.jumpBuf = 0; this.stepSmooth = 0; this.fallV = 0; this.jumps = 0;
  }
  get height() { return this.sliding > 0 ? MOVE.crouch : MOVE[this.stance]; }
  get speed() { return Math.hypot(this.v.x, this.v.z); }
  canStand(h = MOVE.stand) { return this.world.free(this.p.x, this.p.y, this.p.z, MOVE.radius - 0.02, h); }
  /**
   * i: { x, z (local stick, z forward +), sprint, tac, crouch, prone, jump (pressed edges), ads, yaw }
   * s: weapon move speeds; m: { speed, slide, mantle } perk multipliers
   */
  update(dt, i, s, m = {}) {
    const ev = [], P = this.p, V = this.v, W = this.world;
    this.tacLock = Math.max(0, this.tacLock - dt); this.sprintLock = Math.max(0, this.sprintLock - dt);
    this.jumpBuf = i.jump ? MOVE.buffer : Math.max(0, this.jumpBuf - dt);
    this.stepSmooth = damp(this.stepSmooth, 0, 14, dt);

    if (this.mantle) {
      const a = this.mantle; a.t += dt / a.dur; const t = Math.min(1, a.t), u = clamp(t / 0.6), f = clamp((t - 0.45) / 0.55);
      P.y = a.y0 + (a.y1 - a.y0) * (1 - (1 - u) ** 2); P.x = a.x0 + (a.x1 - a.x0) * f; P.z = a.z0 + (a.z1 - a.z0) * f;
      if (t >= 1) { this.mantle = null; this.ground = true; V.x = a.dx * 3.2; V.z = a.dz * 3.2; V.y = 0; ev.push('mantled'); if (!this.canStand()) this.stance = this.canStand(MOVE.crouch) ? 'crouch' : 'prone'; }
      this.eye = damp(this.eye, MOVE.eye.stand, 10, dt);
      return ev;
    }
    const len = Math.hypot(i.x, i.z), mx = len > 1 ? i.x / len : i.x, mz = len > 1 ? i.z / len : i.z;
    const sn = Math.sin(i.yaw), cs = Math.cos(i.yaw), wx = -sn * mz + cs * mx, wz = -cs * mz - sn * mx;
    const fwd = mz > 0.5 && len > 0.6;

    // --- stance ---
    if (i.prone) {
      if (this.stance === 'prone') { if (this.canStand()) this.stance = 'stand'; } else { this.stance = 'prone'; this.sliding = 0; this.sprint = this.tac = false; ev.push('prone'); }
    } else if (i.crouch) {
      if (this.sliding > 0) { if (MOVE.slideTime - this.sliding > MOVE.slideCancelAt) this.endSlide(ev, true); }
      else if (this.sprint && this.speed > 4.6 && this.ground) this.startSlide(wx, wz, m, ev);
      else if (this.stance === 'stand') this.stance = 'crouch';
      else if (this.canStand()) this.stance = 'stand';
    }
    // --- sprint / tac-sprint ---
    const wantSprint = (i.sprint || i.tac) && fwd && !i.ads && !this.sprintLock && !i.noSprint;
    if (wantSprint && this.sliding > 0 && MOVE.slideTime - this.sliding > MOVE.slideCancelAt + 0.12) this.endSlide(ev, true);
    if (wantSprint && this.sliding <= 0 && this.stance !== 'stand' && this.canStand() && this.ground) this.stance = 'stand';
    const was = this.tac;
    this.sprint = wantSprint && this.sliding <= 0 && this.stance === 'stand';
    this.tac = this.sprint && (i.tac || (was && i.sprint)) && this.tacLeft > 0 && this.tacLock <= 0;
    if (this.tac) { this.tacLeft -= dt; if (this.tacLeft <= 0) { this.tacLeft = 0; this.tac = false; this.tacLock = 0.9; } }
    else if (this.tacLock <= 0 && this.sliding <= 0) this.tacLeft = Math.min(MOVE.tacTime, this.tacLeft + dt * MOVE.tacRecharge * MOVE.tacTime * 0.5);

    // --- jump / mantle ---
    if (this.jumpBuf > 0) {
      if (this.tryMantle(i, ev, m)) { this.jumpBuf = 0; return ev; }
      if (this.stance !== 'stand' && this.sliding <= 0) { if (this.canStand()) { this.stance = 'stand'; } this.jumpBuf = 0; }
      else if ((this.ground || this.air < MOVE.coyote) && this.canStand(this.height + 0.15)) {
        if (this.sliding > 0) this.endSlide(ev, true);
        // repeated hopping loses height and speed, so bunny-hopping is not free
        this.jumps = this.sinceLand < 0.35 ? this.jumps + 1 : 0; const tired = 1 / (1 + 0.22 * this.jumps);
        V.y = MOVE.jump * Math.sqrt(tired); if (this.jumps) { V.x *= 0.88; V.z *= 0.88; }
        this.ground = false; this.air = 1; this.jumpBuf = 0; ev.push('jump');
      }
    } else if (!this.ground && fwd && V.y < 1.5 && this.air > 0.12 && this.tryMantle(i, ev, m, true)) return ev;

    // --- horizontal velocity ---
    let top = this.tac ? s.tac : this.sprint ? s.sprint : s.walk;
    if (!this.sprint) { if (this.stance === 'crouch') top *= 0.52; if (this.stance === 'prone') top = 0.95; if (i.ads) top = Math.min(top, s.ads * (this.stance === 'stand' ? 1 : 0.62)); if (mz < -0.1) top *= 0.88; else if (Math.abs(mx) > 0.7) top *= 0.94; }
    top *= (m.speed || 1) * (i.slow || 1);
    if (this.sliding > 0) {
      this.sliding -= dt; const k = this.sliding / MOVE.slideTime;
      const sp = MOVE.slideSpeed * (m.slide || 1) * (0.42 + 0.58 * Math.sqrt(clamp(k)));
      this.sx += wx * dt * 1.6; this.sz += wz * dt * 1.6; const l = Math.hypot(this.sx, this.sz) || 1; this.sx /= l; this.sz /= l;
      V.x = this.sx * sp; V.z = this.sz * sp;
      if (this.sliding <= 0) this.endSlide(ev, false);
    } else {
      const tx = wx * top, tz = wz * top;
      if (this.ground) {
        const rate = (len > 0.05 ? MOVE.accel : MOVE.friction * 5.2) * dt, dx = tx - V.x, dz = tz - V.z, d = Math.hypot(dx, dz);
        if (d <= rate) { V.x = tx; V.z = tz; } else { V.x += (dx / d) * rate; V.z += (dz / d) * rate; }
      } else if (len > 0.05) {
        const sp = Math.max(this.speed, 2), dx = wx * sp - V.x, dz = wz * sp - V.z, d = Math.hypot(dx, dz), r = MOVE.airAccel * dt;
        if (d > 1e-4) { V.x += (dx / d) * Math.min(d, r); V.z += (dz / d) * Math.min(d, r); }
      }
    }
    V.y -= MOVE.gravity * dt;
    const vy = V.y, wasG = this.ground;
    const c = W.move(P, V, MOVE.radius, this.height, dt, 0.48, this.ground && V.y <= 0);
    this.stepSmooth = clamp(this.stepSmooth - c.step, -0.6, 0.6);
    this.ground = c.ground; this.air = c.ground ? 0 : this.air + dt; this.sinceLand = (this.sinceLand || 0) + dt;
    if (c.ground && !wasG) { this.fallV = -vy; this.sinceLand = 0; ev.push('land'); }
    if (this.sliding > 0 && (c.wall && this.speed < 2 || this.air > 0.35)) this.endSlide(ev, false);
    const e = this.sliding > 0 ? MOVE.eye.slide : MOVE.eye[this.stance];
    this.eye = damp(this.eye, e, this.sliding > 0 ? 15 : 12, dt);
    return ev;
  }
  startSlide(wx, wz, m, ev) {
    this.sliding = MOVE.slideTime; this.sprint = this.tac = false; this.tacLock = Math.max(this.tacLock, MOVE.tacSlideDelay);
    const l = this.speed || 1; this.sx = this.v.x / l; this.sz = this.v.z / l; ev.push('slide');
  }
  endSlide(ev, cancel) {
    this.sliding = 0; this.stance = !cancel || !this.canStand() ? 'crouch' : 'stand';
    this.sprintLock = MOVE.slideSprintDelay; this.tacLock = Math.max(this.tacLock, MOVE.tacSlideDelay); ev.push(cancel ? 'slideCancel' : 'slideEnd');
  }
  tryMantle(i, ev, m, auto = false) {
    const P = this.p, W = this.world, dx = -Math.sin(i.yaw), dz = -Math.cos(i.yaw);
    const h = W.raycast(P.x, P.y + (auto ? 1.0 : 0.62), P.z, dx, 0, dz, auto ? 0.62 : 0.95, 'player'); if (!h || i.z < 0.2) return false;
    const x1 = P.x + dx * (h.t + 0.5), z1 = P.z + dz * (h.t + 0.5);
    const top = W.floor(x1, P.y + 2.25, z1, 0.1), up = top - P.y;
    if (!(up > 0.5 && up < (auto ? 1.7 : 2.2)) || !W.free(x1, top, z1, MOVE.radius - 0.04, MOVE.crouch)) return false;
    if (!W.free(P.x, P.y + up * 0.5, P.z, MOVE.radius - 0.06, up * 0.5 + 1.2)) return false;
    this.mantle = { t: 0, dur: (0.26 + up * 0.17) * (m.mantle || 1), x0: P.x, y0: P.y, z0: P.z, x1, y1: top, z1, dx, dz, up };
    this.sliding = 0; this.sprint = this.tac = false; ev.push('mantle'); return true;
  }
}
