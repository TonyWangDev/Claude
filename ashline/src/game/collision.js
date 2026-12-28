// Static world made of axis-aligned boxes in a uniform XZ grid. Everything that moves, sees or
// shoots goes through move() and raycast().
const CELL = 2;
export class World {
  constructor() { this.boxes = []; this.grid = new Map(); this.stamp = 0; }
  key(x, z) { return (x + 512) * 1024 + (z + 512); }
  /** opts: mat (surface), bullet:false (invisible to shots), player:false (walk-through), sight:false */
  add(x0, y0, z0, x1, y1, z1, opts = {}) {
    const b = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), mat: 'concrete', bullet: true, player: true, sight: true, s: 0, ...opts };
    this.boxes.push(b);
    for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++) for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
      const k = this.key(i, j); let c = this.grid.get(k); if (!c) this.grid.set(k, (c = [])); c.push(b);
    }
    return b;
  }
  remove(b) { this.boxes.splice(this.boxes.indexOf(b), 1); for (const c of this.grid.values()) { const i = c.indexOf(b); if (i >= 0) c.splice(i, 1); } }
  query(x0, y0, z0, x1, y1, z1, out = []) {
    const s = ++this.stamp; out.length = 0;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const c = this.grid.get(this.key(i, j)); if (!c) continue;
      for (const b of c) if (b.s !== s) { b.s = s; if (b.player && b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0 && b.z0 < z1 && b.z1 > z0) out.push(b); }
    }
    return out;
  }
  free(x, y, z, r, h) { return this.query(x - r, y + 0.02, z - r, x + r, y + h, z + r, this._q || (this._q = [])).length === 0; }
  /** Highest walkable top at or below y. */
  floor(x, y, z, r = 0.05) {
    let best = -Infinity;
    for (const b of this.query(x - r, y - 60, z - r, x + r, y + 0.01, z + r, this._f || (this._f = []))) if (b.y1 <= y + 0.01 && b.y1 > best) best = b.y1;
    return best;
  }
  /** Move an upright box of half-width r and height h. Mutates p and v; returns contact info. */
  move(p, v, r, h, dt, stepUp = 0.48, grounded = true) {
    const q = this._m || (this._m = []), res = { ground: false, wall: false, ceil: false, step: 0, nx: 0, nz: 0 };
    const dist = Math.hypot(v.x, v.y, v.z) * dt, n = Math.max(1, Math.ceil(dist / (r * 0.8))), h1 = dt / n, e = 1e-4;
    for (let s = 0; s < n; s++) {
      for (const ax of ['x', 'z']) {
        const d = v[ax] * h1; if (!d) continue;
        p[ax] += d;
        const hits = this.query(p.x - r, p.y + e, p.z - r, p.x + r, p.y + h, p.z + r, q);
        if (!hits.length) continue;
        let top = -Infinity; for (const b of hits) top = Math.max(top, b.y1);
        const up = top - p.y;
        if (grounded && up <= stepUp && this.free(p.x, top, p.z, r, h)) { p.y = top; res.step += up; continue; }
        this.query(p.x - r, p.y + e, p.z - r, p.x + r, p.y + h, p.z + r, q);
        for (const b of q) p[ax] = d > 0 ? Math.min(p[ax], b[ax + '0'] - r - e) : Math.max(p[ax], b[ax + '1'] + r + e);
        res.wall = true; res['n' + ax] = -Math.sign(d); v[ax] = 0;
      }
      const dy = v.y * h1; p.y += dy;
      for (const b of this.query(p.x - r, p.y, p.z - r, p.x + r, p.y + h, p.z + r, q)) {
        if (dy <= 0 && b.y1 <= p.y - dy + 0.05) { p.y = Math.max(p.y, b.y1); v.y = 0; res.ground = true; }
        else if (dy > 0 && b.y0 >= p.y + h - dy - 0.05) { p.y = Math.min(p.y, b.y0 - h - e); v.y = 0; res.ceil = true; }
      }
    }
    // stick to stairs when walking down
    if (grounded && !res.ground && v.y <= 0) {
      const f = this.floor(p.x, p.y + 0.02, p.z, r);
      if (p.y - f <= stepUp) { res.step -= p.y - f; p.y = f; v.y = 0; res.ground = true; }
    }
    return res;
  }
  /** Nearest hit along a ray. d must be normalised. kind: 'bullet' | 'sight' | 'player'. */
  raycast(ox, oy, oz, dx, dy, dz, max, kind = 'bullet') {
    const s = ++this.stamp; let best = max, hit = null, nx = 0, ny = 0, nz = 0, out = 0;
    let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let tx = dx ? ((i + (dx > 0 ? 1 : 0)) * CELL - ox) * ix : Infinity, tz = dz ? ((j + (dz > 0 ? 1 : 0)) * CELL - oz) * iz : Infinity;
    const ddx = Math.abs(CELL * ix), ddz = Math.abs(CELL * iz);
    for (let t = 0; t <= best;) {
      const c = this.grid.get(this.key(i, j));
      if (c) for (const b of c) {
        if (b.s === s || !b[kind]) continue; b.s = s;
        let t0 = -Infinity, t1 = Infinity, ax = 0;
        if (dx) { let a = (b.x0 - ox) * ix, g = (b.x1 - ox) * ix; if (a > g) [a, g] = [g, a]; if (a > t0) { t0 = a; ax = 0; } if (g < t1) t1 = g; } else if (ox < b.x0 || ox > b.x1) continue;
        if (dy) { let a = (b.y0 - oy) * iy, g = (b.y1 - oy) * iy; if (a > g) [a, g] = [g, a]; if (a > t0) { t0 = a; ax = 1; } if (g < t1) t1 = g; } else if (oy < b.y0 || oy > b.y1) continue;
        if (dz) { let a = (b.z0 - oz) * iz, g = (b.z1 - oz) * iz; if (a > g) [a, g] = [g, a]; if (a > t0) { t0 = a; ax = 2; } if (g < t1) t1 = g; } else if (oz < b.z0 || oz > b.z1) continue;
        if (t0 > t1 || t0 < 0 || t0 >= best) continue;
        best = t0; hit = b; out = t1; nx = ax === 0 ? -Math.sign(dx) : 0; ny = ax === 1 ? -Math.sign(dy) : 0; nz = ax === 2 ? -Math.sign(dz) : 0;
      }
      if (tx < tz) { t = tx; tx += ddx; i += si; } else { t = tz; tz += ddz; j += sj; }
      if (t === Infinity) break;
    }
    return hit ? { t: best, exit: out, box: hit, nx, ny, nz, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best } : null;
  }
  /** True if nothing blocks sight between two points. */
  clear(a, b, kind = 'sight') {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1e-6;
    return !this.raycast(a.x, a.y, a.z, dx / l, dy / l, dz / l, l, kind);
  }
}
