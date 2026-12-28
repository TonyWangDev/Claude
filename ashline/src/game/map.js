import * as THREE from 'three';
import { Builder } from '../gfx/builder.js';
import { World } from './collision.js';
import { rng } from '../core/math.js';

// CINDER QUAY - a salt works on a black-sand coast. Three lanes run west-east:
//   north  the evaporation hall (long interior, catwalk)
//   mid    the brine yard around the two-storey control house
//   south  the open quay, broken up by container stacks and two pump houses
const COL = { rust: '#a5532c', teal: '#2f6f70', ochre: '#b98a35', bone: '#b9b2a0', navy: '#31465c', oxide: '#7d3a2d', olive: '#6a6d4b', dark: '#3b3d3e', white: '#d9d6cc' };

export function buildMap() {
  const W = new World(), B = new Builder(), R = rng(4242), lamps = [], signs = [], glows = [];
  const MATOF = { concrete: 'concrete', plaster: 'plaster', block: 'concrete', corrugated: 'metal', paint: 'metal', steel: 'metal', wood: 'wood', sand: 'sand', salt: 'salt', tile: 'concrete', asphalt: 'concrete', fabric: 'sand', rubber: 'metal' };
  /** visible + solid box */
  const S = (k, x0, y0, z0, x1, y1, z1, col = '#fff', o = {}) => { B.color(col).box(k, x0, y0, z0, x1, y1, z1, o.bev ?? 0.02); return W.add(x0, y0, z0, x1, y1, z1, { mat: MATOF[k] || 'concrete', ...o }); };
  const V = (k, x0, y0, z0, x1, y1, z1, col = '#fff', bev = 0.015) => B.color(col).box(k, x0, y0, z0, x1, y1, z1, bev);
  const C = (x0, y0, z0, x1, y1, z1, mat = 'metal', o = {}) => W.add(x0, y0, z0, x1, y1, z1, { mat, ...o });

  /** Straight wall with openings [{at,w,y,h,win}] ; axis 'x' runs along x at fixed z. */
  const wall = (ax, f, a, b, y0, y1, th, ops, k, col, inner) => {
    const seg = (p0, p1, q0, q1) => { if (p1 - p0 < 0.01 || q1 - q0 < 0.01) return; const h = th / 2; ax === 'x' ? S(k, p0, q0, f - h, p1, q1, f + h, col, { bev: 0.008 }) : S(k, f - h, q0, p0, f + h, q1, p1, col, { bev: 0.008 }); };
    let p = a;
    for (const o of [...ops].sort((m, n) => m.at - n.at)) {
      const l = o.at - o.w / 2, r = o.at + o.w / 2, oy = y0 + (o.y || 0); seg(p, l, y0, y1); seg(l, r, y0, oy); seg(l, r, oy + o.h, y1); p = r;
      // frame
      const t = 0.07, d = th / 2 + 0.035, fr = (p0, p1, q0, q1) => (ax === 'x' ? V('paint', p0, q0, f - d, p1, q1, f + d, inner || COL.dark, 0.008) : V('paint', f - d, q0, p0, f + d, q1, p1, inner || COL.dark, 0.008));
      fr(l - t, l + 0.012, oy, oy + o.h + t); fr(r - 0.012, r + t, oy, oy + o.h + t); fr(l, r, oy + o.h - 0.012, oy + o.h + t); if (o.y) fr(l - t, r + t, oy - t, oy + 0.03);
      if (o.win) { for (let i = 1; i < o.win; i++) { const x = l + (o.w * i) / o.win; fr(x - 0.025, x + 0.025, oy, oy + o.h); ax === 'x' ? C(x - 0.03, oy, f - 0.05, x + 0.03, oy + o.h, f + 0.05, 'metal', { sight: false }) : C(f - 0.05, oy, x - 0.03, f + 0.05, oy + o.h, x + 0.03, 'metal', { sight: false }); } }
    }
    seg(p, b, y0, y1);
  };
  const stairs = (x, z, dir, w, y0, y1, k = 'steel', len) => { // dir: 'x+','x-','z+','z-' (ascending)
    const n = Math.ceil((y1 - y0) / 0.2), h = (y1 - y0) / n, d = (len || n * 0.29) / n, s = dir[1] === '+' ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = i * d * s, b = (i + 1) * d * s, y = y0 + (i + 1) * h, lo = Math.min(a, b), hi = Math.max(a, b), t = Math.max(y0, y - 0.24);
      if (dir[0] === 'x') { V(k, x + lo, t, z - w / 2, x + hi + (s < 0 ? 0.02 : 0), y, z + w / 2, '#cfcfcb', 0.008); C(x + lo, Math.max(y0, y - 0.5), z - w / 2, x + hi, y, z + w / 2, 'metal'); }
      else { V(k, x - w / 2, t, z + lo, x + w / 2, y, z + hi, '#cfcfcb', 0.008); C(x - w / 2, Math.max(y0, y - 0.5), z + lo, x + w / 2, y, z + hi, 'metal'); }
    }
    B.color(COL.ochre); const L = n * d * s, off = w / 2 - 0.03;
    for (const q of [-off, off]) { const A = dir[0] === 'x' ? [x, y0, z + q] : [x + q, y0, z], E = dir[0] === 'x' ? [x + L, y1, z + q] : [x + q, y1, z + L]; B.rod('paint', [A[0], A[1] + 1, A[2]], [E[0], E[1] + 1, E[2]], 0.024, 8); for (let i = 0; i <= 3; i++) { const t = i / 3; B.rod('paint', [A[0] + (E[0] - A[0]) * t, A[1] + (E[1] - A[1]) * t, A[2] + (E[2] - A[2]) * t], [A[0] + (E[0] - A[0]) * t, A[1] + (E[1] - A[1]) * t + 1, A[2] + (E[2] - A[2]) * t], 0.02, 6); } }
    return n * d;
  };
  const rail = (x0, z0, x1, z1, y, h = 1.02, solid = true) => {
    B.color(COL.ochre); const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.5));
    for (const q of [h, h * 0.55]) B.rod('paint', [x0, y + q, z0], [x1, y + q, z1], 0.022, 8);
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; B.rod('paint', [x, y, z], [x, y + h, z], 0.02, 6); }
    if (solid) C(Math.min(x0, x1) - 0.03, y, Math.min(z0, z1) - 0.03, Math.max(x0, x1) + 0.03, y + h, Math.max(z0, z1) + 0.03, 'metal', { bullet: false, sight: false });
  };
  const container = (x, z, ry, col, y = 0, open = false) => { // ry 0: long side along x
    const L = 6.06, H = 2.59, D = 2.44, lx = ry ? D : L, lz = ry ? L : D;
    B.at(x, y, z, ry ? Math.PI / 2 : 0); B.color(col);
    const a = L / 2, d = D / 2, p = 0.09;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('paint', sx * a - (sx > 0 ? 0.14 : 0), 0, sz * d - (sz > 0 ? 0.14 : 0), sx * a + (sx < 0 ? 0.14 : 0), H, sz * d + (sz < 0 ? 0.14 : 0), 0.015);
    for (const sz of [-1, 1]) for (const y0 of [0, H - 0.13]) B.box('paint', -a, y0, sz * d - (sz > 0 ? 0.12 : 0), a, y0 + 0.13, sz * d + (sz < 0 ? 0.12 : 0), 0.012);
    for (const sx of [-1, 1]) for (const y0 of [0, H - 0.13]) B.box('paint', sx * a - (sx > 0 ? 0.12 : 0), y0, -d, sx * a + (sx < 0 ? 0.12 : 0), y0 + 0.13, d, 0.012);
    B.box('paint', -a + 0.02, H - 0.05, -d + 0.02, a - 0.02, H - 0.015, d - 0.02, 0); B.box('wood', -a + 0.05, 0.1, -d + 0.05, a - 0.05, 0.15, d - 0.05, 0);
    // corrugated sides are real geometry: trapezoid ribs
    for (const sz of [-1, 1]) { B.box('paint', -a + 0.1, 0.1, sz * (d - p) - 0.012, a - 0.1, H - 0.1, sz * (d - p) + 0.012, 0); for (let i = 0; i < 20; i++) { const c = -a + 0.28 + i * 0.29; B.push(new THREE.Matrix4().makeTranslation(c, 0.12, sz * (d - p / 2 - 0.02))); B.box('paint', -0.075, 0, -0.04, 0.075, H - 0.24, 0.04, 0.035); B.pop(); } }
    const door = (sx) => { for (const q of [-1, 1]) { B.box('paint', sx * a - 0.05, 0.13, q > 0 ? 0.01 : -d + 0.13, sx * a - 0.005 * sx, H - 0.13, q > 0 ? d - 0.13 : -0.01, 0.01); B.color('#9a9a94'); for (const r of [0.32, 0.75]) B.rod('paint', [sx * (a + 0.025), 0.15, q * r], [sx * (a + 0.025), H - 0.15, q * r], 0.018, 6); B.box('paint', sx * (a + 0.02) - 0.02, 1.0, q * 0.5 - 0.22, sx * (a + 0.02) + 0.02, 1.05, q * 0.5 + 0.22, 0.004); B.color(col); } };
    if (!open) { door(1); door(-1); }
    B.pop();
    if (open) { const t = 0.12; if (ry) { C(x - lx / 2, y, z - lz / 2, x - lx / 2 + t, y + H, z + lz / 2, 'metal', { thin: 1 }); C(x + lx / 2 - t, y, z - lz / 2, x + lx / 2, y + H, z + lz / 2); } else { C(x - lx / 2, y, z - lz / 2, x + lx / 2, y + H, z - lz / 2 + t); C(x - lx / 2, y, z + lz / 2 - t, x + lx / 2, y + H, z + lz / 2); } C(x - lx / 2, y + H - 0.12, z - lz / 2, x + lx / 2, y + H, z + lz / 2); C(x - lx / 2, y, z - lz / 2, x + lx / 2, y + 0.15, z + lz / 2, 'wood'); }
    else C(x - lx / 2, y, z - lz / 2, x + lx / 2, y + H, z + lz / 2);
  };
  const crate = (x, z, s = 1, y = 0, ry = 0) => { B.at(x, y, z, ry); B.color('#cbb693'); const h = s / 2; B.box('wood', -h + 0.03, 0.03, -h + 0.03, h - 0.03, s - 0.03, h - 0.03, 0.005); for (const a of [-1, 1]) for (const b of [-1, 1]) { B.box('wood', a * (h - 0.05) - 0.05, 0, b * (h - 0.05) - 0.05, a * (h - 0.05) + 0.05, s, b * (h - 0.05) + 0.05, 0.008); for (const q of [0.05, s - 0.05]) { B.box('wood', -h + 0.1, q - 0.05, b * (h - 0.02) - 0.02, h - 0.1, q + 0.05, b * (h - 0.02) + 0.02, 0.006); B.box('wood', a * (h - 0.02) - 0.02, q - 0.05, -h + 0.1, a * (h - 0.02) + 0.02, q + 0.05, h - 0.1, 0.006); } } B.pop(); const e = h * (1 + Math.abs(Math.sin(ry * 2)) * 0.12); C(x - e, y, z - e, x + e, y + s, z + e, 'wood'); };
  const barrel = (x, z, col, y = 0) => { B.at(x, y, z, R() * 6); B.color(col).lathe('paint', [[0, 0.02], [0.27, 0.02], [0.29, 0], [0.3, 0.03], [0.285, 0.06], [0.285, 0.28], [0.305, 0.3], [0.285, 0.32], [0.285, 0.57], [0.305, 0.59], [0.285, 0.61], [0.285, 0.84], [0.3, 0.87], [0.29, 0.89], [0.27, 0.86], [0, 0.86]], 20); B.pop(); C(x - 0.26, y, z - 0.26, x + 0.26, y + 0.88, z + 0.26); };
  const jersey = (x, z, ry, n = 1) => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 2.05, px = x + (ry ? 0 : o), pz = z + (ry ? o : 0); B.at(px, 0, pz, ry ? Math.PI / 2 : 0).color('#d5cfc2').push(new THREE.Matrix4().makeRotationY(Math.PI / 2)).prism('concrete', [[-0.3, 0], [0.3, 0], [0.3, 0.09], [0.17, 0.33], [0.1, 0.92], [-0.1, 0.92], [-0.17, 0.33], [-0.3, 0.09]], 1.98, 0.015).pop().pop(); ry ? C(px - 0.22, 0, pz - 1, px + 0.22, 0.92, pz + 1, 'concrete') : C(px - 1, 0, pz - 0.22, px + 1, 0.92, pz + 0.22, 'concrete'); } };
  const bags = (x, z, ry, len = 2.6, rows = 4) => { for (let r = 0; r < rows; r++) { const n = Math.round(len / 0.52); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.52 + (r % 2) * 0.22; B.at(x + (ry ? 0 : o), 0.12 + r * 0.21, z + (ry ? o : 0), (ry ? Math.PI / 2 : 0) + (R() - 0.5) * 0.14, 0, (R() - 0.5) * 0.06).color(r % 2 ? '#a8977a' : '#9b8c70').sphere('fabric', 0.3, 0.98, 0.42, 0.62, 12); B.pop(); } } const h = rows * 0.21 + 0.03; ry ? C(x - 0.2, 0, z - len / 2, x + 0.2, h, z + len / 2, 'sand') : C(x - len / 2, 0, z - 0.2, x + len / 2, h, z + 0.2, 'sand'); };
  const pipe = (pts, r, col, k = 'paint') => { B.color(col); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.rod(k, a, b, r, 14, 0); const n = Math.floor(l / 3.2); for (let j = 1; j <= n; j++) { const t = j / (n + 1), q = 0.05 / l, P = (u) => a.map((v, m) => v + (b[m] - v) * u); B.rod(k, P(t - q), P(t + q), r * 1.32, 14, 0.008); } if (i) { B.at(...a).sphere(k, r * 1.12, 1, 1, 1, 12); B.pop(); } } };
  const tank = (x, z, r, h, col) => { B.at(x, 0, z).color('#b8b2a5').cyl('concrete', r + 0.18, 0.25, 32, 0.03); B.color(col).lathe('paint', [[r, 0.25], [r, h], [r * 0.75, h + r * 0.24], [r * 0.3, h + r * 0.34], [0, h + r * 0.35]], 36); for (const q of [0.3, h * 0.35, h * 0.68, h - 0.08]) B.lathe('paint', [[r, q], [r + 0.045, q + 0.02], [r + 0.045, q + 0.12], [r, q + 0.14]], 36); B.color('#8d8d86'); for (const s of [-0.22, 0.22]) B.rod('paint', [r + 0.14, 0.3, s], [r + 0.14, h + 0.6, s], 0.02, 6); for (let y = 0.5; y < h + 0.5; y += 0.32) B.rod('paint', [r + 0.14, y, -0.22], [r + 0.14, y, 0.22], 0.013, 6); B.pop(); const a = r * 0.38, b = r * 0.92, c = r * 0.72; C(x - a, 0, z - b, x + a, h, z + b); C(x - b, 0, z - a, x + b, h, z + a); C(x - c, 0, z - c, x + c, h, z + c); };
  const heap = (x, z, r, h) => { const g = new THREE.CircleGeometry(r, 48, 0, Math.PI * 2), q = new THREE.RingGeometry(0.01, r, 40, 14); g.dispose(); const P = q.attributes.position; for (let i = 0; i < P.count; i++) { const X = P.getX(i), Z = P.getY(i), d = Math.hypot(X, Z) / r, a = Math.atan2(Z, X); const n = Math.sin(a * 3 + x) * 0.07 + Math.sin(a * 7 + z) * 0.035 + Math.sin(X * 5 + z) * Math.cos(Z * 6) * 0.03; P.setXYZ(i, X * (1 + n * d), Math.max(-0.05, h * (1 - d ** 1.25) * (1 + n * 1.4) - 0.03), -Z * (1 + n * d)); } q.computeVertexNormals(); B.at(x, 0, z).color('#fff').geo('salt', q).pop(); for (let i = 0; i < 5; i++) { const y0 = (h * i) / 5, w = r * (1 - (i + 0.7) / 5) ** 0.8 * 0.78; if (w > 0.2) C(x - w, y0, z - w, x + w, y0 + h / 5, z + w, 'salt'); } };
  const lampBox = (x, y, z, ry = 0, i = 1.5, c = [1, 0.82, 0.58], r = 9) => { B.at(x, y, z, ry).color('#55585a').box('paint', -0.6, -0.02, -0.11, 0.6, 0.07, 0.11, 0.02); B.color('#ffe2b4').box('glow', -0.54, -0.045, -0.06, 0.54, -0.02, 0.06, 0.004); B.pop(); lamps.push({ x, y: y - 0.3, z, i, c, r }); };
  const sign = (x, y, z, ry, w, h, id) => signs.push({ x, y, z, ry, w, h, id });

  // ---------- ground ----------
  W.add(-70, -2, -60, 70, 0, 33, { mat: 'sand' });
  const ground = (k, x0, z0, x1, z1, y, step = 1, col = '#fff', disp = 0) => { const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), b = B.bucket(k); B.color(col); const base = b.p.length / 3; const f = (x, z) => disp * (Math.sin(x * 0.9 + Math.sin(z * 0.7)) * 0.5 + Math.sin(z * 1.7 + x * 0.4) * 0.3 + Math.sin(x * 3.1 + z * 2.3) * 0.12); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, e = 0.1, dx = (f(x + e, z) - f(x - e, z)) / (2 * e), dz = (f(x, z + e) - f(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); B.v(b, x, y + f(x, z), z, -dx / l, 1 / l, -dz / l, x, z); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; b.i.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } };
  ground('sand', -120, -110, 120, -32.5, -0.12, 3, '#fff', 0.5); ground('sand', -120, -32.5, -44, 33, -0.05, 2, '#fff', 0.12); ground('sand', 44, -32.5, 120, 33, -0.05, 2, '#fff', 0.12);
  ground('asphalt', -44, -14, 44, 14, 0, 4); ground('concrete', -44, 14, 44, 31.6, 0, 4, '#c9c4b8'); ground('asphalt', -44, -32.5, -24, -14, 0, 4); ground('asphalt', 24, -32.5, 44, -14, 0, 4);
  V('concrete', -60, -4, 31.6, 60, 0.18, 32.4, '#bdb7aa', 0.05); C(-60, 0, 31.6, 60, 0.18, 32.4, 'concrete');
  W.add(-60, 0.18, 31.5, 60, 12, 32.4, { bullet: false, sight: false });
  for (let x = -40; x <= 40; x += 8) { B.at(x, 0.18, 32).color(COL.dark).lathe('paint', [[0.26, 0], [0.2, 0.08], [0.17, 0.35], [0.27, 0.42], [0.27, 0.5], [0, 0.55]], 16); B.pop(); }

  // ---------- perimeter ----------
  for (const s of [-1, 1]) {
    wall('z', s * 44, -32.5, 31.6, 0, 3.6, 0.4, [], 'concrete', '#c6c0b2');
    for (let z = -30; z < 31; z += 4) { V('concrete', s * 44 - 0.32, 0, z - 0.25, s * 44 + 0.32, 3.75, z + 0.25, '#b4ae9f', 0.03); }
    W.add(s * 44 - 0.2, 3.6, -32.5, s * 44 + 0.2, 14, 31.6, { bullet: false, sight: false });
    B.color('#8b8d8b'); for (const y of [3.95, 4.25]) B.rod('steel', [s * 44, y, -32], [s * 44, y, 31], 0.012, 5);
  }
  wall('x', -32.4, -44, -24, 0, 3.6, 0.4, [], 'concrete', '#c6c0b2'); wall('x', -32.4, 24, 44, 0, 3.6, 0.4, [], 'concrete', '#c6c0b2'); W.add(-44, 3.6, -32.6, 44, 14, -32.2, { bullet: false, sight: false });

  // ---------- evaporation hall ----------
  { const x0 = -24, x1 = 24, z0 = -32, z1 = -14, h = 7.6;
    V('tile', x0, -0.2, z0, x1, 0.015, z1, '#fff', 0); 
    const win = []; for (let x = -20; x <= 20; x += 5) if (![-15, 0, 15].includes(x)) win.push({ at: x, w: 2.6, y: 4.3, h: 1.7, win: 4 });
    // plinth of block, corrugated above
    wall('x', z1, x0, x1, 0, 3.2, 0.3, [{ at: -15, w: 3.2, h: 2.9 }, { at: 0, w: 2.0, h: 2.3 }, { at: 15, w: 3.2, h: 2.9 }, { at: -7.5, w: 2.4, y: 1.05, h: 1.3, win: 3 }, { at: 7.5, w: 2.4, y: 1.05, h: 1.3, win: 3 }], 'block', '#fff', COL.teal);
    wall('x', z1, x0, x1, 3.2, h, 0.12, win.map((o) => ({ ...o, y: o.y - 3.2 })), 'corrugated', '#c9d0cc', COL.teal);
    wall('x', z0, x0, x1, 0, h, 0.3, [], 'corrugated', '#c9d0cc');
    for (const [x, d] of [[x0, -1], [x1, 1]]) { wall('z', x, z0, z1, 0, 3.2, 0.3, [{ at: -28.4, w: 1.6, h: 2.3 }, { at: -19, w: 3.4, h: 3.0 }], 'block', '#fff', COL.teal); wall('z', x, z0, z1, 3.2, h, 0.12, [{ at: -23, w: 5, y: 1.1, h: 1.7, win: 6 }], 'corrugated', '#c9d0cc', COL.teal); }
    // roof with skylights
    for (let i = 0; i < 6; i++) { const a = x0 + i * 8; S('corrugated', a, h, z0 - 0.3, a + 8, h + 0.15, -26, '#aab1ad'); S('corrugated', a, h, -20, a + 8, h + 0.15, z1 + 0.4, '#aab1ad'); S('corrugated', a, h, -26, a + 2.2, h + 0.15, -20, '#aab1ad'); S('corrugated', a + 5.8, h, -26, a + 8, h + 0.15, -20, '#aab1ad'); for (let j = 1; j < 4; j++) V('steel', a + 2.2, h - 0.04, -26 + j * 1.5 - 0.04, a + 5.8, h + 0.06, -26 + j * 1.5 + 0.04, COL.dark, 0.005); }
    for (let x = x0 + 4; x < x1; x += 8) { // portal frames
      for (const z of [z0 + 0.4, z1 - 0.4]) S('paint', x - 0.14, 0, z - 0.16, x + 0.14, h, z + 0.16, COL.teal, { bev: 0.012 });
      V('paint', x - 0.1, h - 0.5, z0 + 0.2, x + 0.1, h - 0.06, z1 - 0.2, COL.teal); B.color(COL.teal); for (let z = z0 + 1.6; z < z1 - 1; z += 2) B.rod('paint', [x, h - 0.5, z], [x, h - 1.1, z + 1], 0.035, 6).rod('paint', [x, h - 1.1, z + 1], [x, h - 0.5, z + 2], 0.035, 6); B.rod('paint', [x, h - 1.1, z0 + 1.6], [x, h - 1.1, z1 - 1.4], 0.045, 6);
      lampBox(x, h - 1.4, -23, 0, 1.7);
    }
    // evaporation pans
    for (const [px, pz] of [[-15.5, -23.4], [-3.4, -23.4], [9, -23.4]]) { const a = 3.1, b = 1.7; S('steel', px - a, 0, pz - b, px + a, 0.95, pz - b + 0.12, '#cfc7bb'); S('steel', px - a, 0, pz + b - 0.12, px + a, 0.95, pz + b, '#cfc7bb'); S('steel', px - a, 0, pz - b + 0.12, px - a + 0.12, 0.95, pz + b - 0.12, '#cfc7bb'); S('steel', px + a - 0.12, 0, pz - b + 0.12, px + a, 0.95, pz + b - 0.12, '#cfc7bb'); V('salt', px - a + 0.1, 0, pz - b + 0.1, px + a - 0.1, 0.72, pz + b - 0.1, '#fff', 0.02); C(px - a, 0, pz - b, px + a, 0.72, pz + b, 'salt'); for (let i = -2; i <= 2; i++) V('paint', px + i * 1.4 - 0.05, 0, pz - b - 0.07, px + i * 1.4 + 0.05, 1.0, pz + b + 0.07, COL.oxide, 0.01); pipe([[px, 0.9, pz - 1.2], [px, 5.4, pz - 1.2], [px, 5.4, -31.4]], 0.13, COL.bone); }
    tank(18.6, -27.6, 1.7, 4.4, COL.bone); tank(-20.4, -27.4, 1.5, 4.0, COL.ochre);
    // catwalk along the north wall and across the middle
    const cy = 3.3; S('steel', -17.6, cy - 0.12, -31.7, 15.6, cy, -29.7, '#d0d0cc'); rail(-17.6, -29.75, -1.6, -29.75, cy); rail(1.6, -29.75, 15.6, -29.75, cy); rail(15.55, -31.7, 15.55, -29.75, cy);
    S('steel', -1.5, cy - 0.12, -29.7, 1.5, cy, -14.3, '#d0d0cc'); rail(-1.45, -29.7, -1.45, -16.6, cy); rail(1.45, -29.7, 1.45, -14.6, cy);
    for (const x of [-14, -7, 7, 13]) S('paint', x - 0.08, 0, -29.95, x + 0.08, cy - 0.12, -29.79, COL.ochre); for (const s of [-1.35, 1.35]) S('paint', s - 0.08, 0, -20.1, s + 0.08, cy - 0.12, -19.94, COL.ochre);
    stairs(-17.6 - 4.9, -30.7, 'x+', 1.6, 0, cy); const L = 4.9; stairs(-1.45 - L, -15.4, 'x+', 1.5, 0, cy);
    crate(5, -17.4, 1.15, 0, 0.1); crate(6.2, -17.2, 0.85); crate(5.2, -17.4, 0.8, 1.15, 0.5); crate(-10, -17.2, 1.2, 0, -0.08); barrel(-8.8, -17, COL.teal); barrel(-8.9, -17.7, COL.oxide); barrel(20.8, -17, COL.ochre); crate(20.5, -22, 1.3); crate(-20.6, -22.4, 1.3, 0, 0.12); bags(14.4, -18.2, true, 2.6);
    S('paint', 2.4, 0, -28.2, 4.4, 1.9, -27.3, COL.teal); S('paint', 4.5, 0, -28.2, 5.6, 2.2, -27.3, COL.bone); S('concrete', -11, 0, -28.4, -7, 1.1, -27.9, '#c9c3b6');
    pipe([[-23.6, 5.9, -30.9], [23.6, 5.9, -30.9]], 0.2, COL.oxide); pipe([[-23.6, 6.4, -30.5], [23.6, 6.4, -30.5]], 0.12, COL.bone); pipe([[-23.4, 5.2, -14.7], [23.4, 5.2, -14.7]], 0.1, COL.ochre);
    pipe([[-6, 0, -13.7], [-6, 7.2, -13.7]], 0.09, COL.oxide); pipe([[19.5, 0, -13.7], [19.5, 7.2, -13.7]], 0.09, COL.oxide);
    sign(0, 6.5, -13.78, 0, 9, 1.6, 'works'); sign(-15, 3.45, -13.82, 0, 0.9, 0.9, 'one'); sign(15, 3.45, -13.82, 0, 0.9, 0.9, 'two');
  }

  // ---------- control house ----------
  { const x0 = -6.5, x1 = 6.5, z0 = -4.6, z1 = 4.6, f = 3.4, t = 0.28;
    V('tile', x0, -0.2, z0, x1, 0.02, z1, '#e6e0d0', 0);
    wall('x', z0, x0, x1, 0, f, t, [{ at: -3.2, w: 1.3, h: 2.25 }, { at: 2.6, w: 2.6, y: 1.05, h: 1.25, win: 2 }], 'plaster', '#d8ddd2', COL.oxide);
    wall('x', z1, x0, x1, 0, f, t, [{ at: 3.2, w: 1.3, h: 2.25 }, { at: -2.6, w: 2.6, y: 1.05, h: 1.25, win: 2 }], 'plaster', '#d8ddd2', COL.oxide);
    wall('z', x0, z0, z1, 0, f, t, [{ at: 0.6, w: 1.5, h: 2.3 }], 'plaster', '#d8ddd2', COL.oxide); wall('z', x1, z0, z1, 0, f, t, [{ at: -0.6, w: 1.5, h: 2.3 }], 'plaster', '#d8ddd2', COL.oxide);
    // first floor slab with a stair well (x -0.9..4.4, z 2.3..4.4)
    S('concrete', x0, f - 0.22, z0, x1, f, 2.2, '#bdb8ac'); S('concrete', x0, f - 0.22, 2.2, -1.3, f, z1, '#bdb8ac'); S('concrete', 4.0, f - 0.22, 2.2, x1, f, z1, '#bdb8ac');
    stairs(-1.3, 3.75, 'x+', 1.2, 0, f, 'concrete', 5.3);
    rail(-1.3, 2.25, 4.0, 2.25, f);
    wall('x', z0, x0, x1, f, 6.7, t, [{ at: -3.4, w: 3.2, y: 0.95, h: 1.4, win: 2 }, { at: 3.0, w: 3.6, y: 0.95, h: 1.4, win: 3 }], 'plaster', '#d8ddd2', COL.oxide);
    wall('x', z1, x0, x1, f, 6.7, t, [{ at: -3.8, w: 2.6, y: 0.95, h: 1.4, win: 2 }, { at: 2.2, w: 3.4, y: 0.95, h: 1.4, win: 2 }], 'plaster', '#d8ddd2', COL.oxide);
    wall('z', x0, z0, z1, f, 6.7, t, [{ at: -1.4, w: 2.6, y: 0.95, h: 1.4, win: 2 }, { at: 2.6, w: 1.1, h: 2.2 }], 'plaster', '#d8ddd2', COL.oxide); wall('z', x1, z0, z1, f, 6.7, t, [{ at: 0.6, w: 3.4, y: 0.95, h: 1.4, win: 2 }], 'plaster', '#d8ddd2', COL.oxide);
    S('concrete', x0 - 0.35, 6.7, z0 - 0.35, x1 + 0.35, 6.95, z1 + 0.35, '#b5afa2'); V('concrete', x0 - 0.35, 6.95, z0 - 0.35, x1 + 0.35, 7.25, z0 - 0.15, '#b5afa2'); V('concrete', x0 - 0.35, 6.95, z1 + 0.15, x1 + 0.35, 7.25, z1 + 0.35, '#b5afa2');
    V('concrete', x0 - 0.05, f - 0.2, z0 - 0.19, x1 + 0.05, f + 0.05, z0 - 0.1, '#a9695a'); V('concrete', x0 - 0.05, f - 0.2, z1 + 0.1, x1 + 0.05, f + 0.05, z1 + 0.19, '#a9695a');
    // west balcony + outside stair
    S('steel', x0 - 1.7, f - 0.14, 1.2, x0 - 0.14, f, 4.6, '#cfcfcb'); rail(x0 - 1.68, 1.2, x0 - 1.68, 4.6, f); rail(x0 - 1.68, 4.58, x0 - 0.14, 4.58, f); stairs(x0 - 0.95, 1.2 - 4.93, 'z+', 1.4, 0, f);
    S('paint', x0 - 1.66, 0, 4.42, x0 - 1.54, f - 0.14, 4.54, COL.ochre); 
    // interiors
    S('paint', -2.2, 0, -1.5, 1.6, 0.92, -0.7, COL.teal); S('paint', 5.0, 0, 1.5, 6.3, 1.9, 2.1, COL.bone); crate(-5.6, -3.7, 0.95); S('plaster', 0.5, 0, 1.6, 0.68, f - 0.2, 2.2, '#d8ddd2'); S('paint', -5.9, f, -4.2, -3.6, f + 0.85, -3.5, COL.teal); S('paint', 1.6, f, -1.0, 4.4, f + 0.9, -0.3, COL.bone); crate(5.7, -3.8, 0.9, f); barrel(-5.9, 0.8, COL.navy, f);
    for (let i = 0; i < 4; i++) { V('paint', 1.8 + i * 0.65, f + 0.9, -0.85, 2.3 + i * 0.65, f + 1.25, -0.7, COL.dark); glows.push([2.05 + i * 0.65, f + 1.08, -0.69]); }
    lampBox(-3, f - 0.3, 0, 0, 1.1, [1, 0.86, 0.66], 7); lampBox(3.4, f - 0.3, -2, 0, 1.1, [1, 0.86, 0.66], 7); lampBox(0, 6.62, -1.8, 0, 1.0, [0.8, 0.95, 1], 7); 
    V('paint', -4.6, 6.95, -2, -3.0, 7.9, -0.8, COL.bone, 0.03); V('paint', 1, 6.95, 0.6, 3.2, 7.7, 1.9, COL.bone, 0.03); B.color('#777').rod('paint', [5, 6.95, 3], [5, 12.4, 3], 0.05, 8).rod('paint', [4.2, 11.2, 3], [5.8, 11.2, 3], 0.02, 6).rod('paint', [4.4, 10.4, 3], [5.6, 10.4, 3], 0.02, 6);
    sign(6.8, 5.95, 0.6, Math.PI / 2, 3.2, 0.7, 'control'); sign(-2.6, 2.75, 4.78, 0, 2.2, 0.5, 'control');
  }

  // ---------- brine yard ----------
  container(-18.5, -8.6, 0, COL.oxide); container(-17.2, -8.7, 0, COL.navy, 2.59); container(-14.2, 1.2, 1, COL.teal, 0, true); container(-24.5, 0.6, 1, COL.ochre); container(17.6, -9.2, 0, COL.teal, 0, true); container(14.6, 1.8, 1, COL.oxide); container(24.4, -1.2, 1, COL.bone); container(24.5, -1.3, 1, COL.rust, 2.59);
  heap(-20, 5.4, 2.7, 2.3); heap(19.6, 5.6, 2.6, 2.1); heap(29.5, -9.5, 2.3, 1.8);
  jersey(-10.4, -6.6, 1, 2); jersey(10.2, 6.2, 1, 2); jersey(0, -9.2, 0, 2); jersey(-30, 2.4, 1, 2); jersey(30.6, 2.0, 1, 2); jersey(-3, 8.4, 0, 1);
  barrel(-11.6, 4.4, COL.oxide); barrel(-11.0, 4.9, COL.navy); barrel(11.4, -4.2, COL.ochre); barrel(11.9, -4.9, COL.teal); crate(9.2, -11.6, 1.2, 0, 0.15); crate(-9, 7.4, 1.1, 0, -0.1); crate(-27.9, -7.4, 1.25, 0, 0.1); crate(-29.0, -7.1, 0.9); crate(28.5, 7.2, 1.25); bags(-5.6, -11.2, false, 2.6); bags(20.8, 0.2, true, 2.6);
  // tanker truck
  { const x = 31.5, z = -3.8; B.at(x, 0, z, Math.PI / 2 + 0.0); B.color(COL.bone).push(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); B.at(1.75, 2.9, 0).pop(); B.pop();
    B.push(new THREE.Matrix4().compose(new THREE.Vector3(-3.3, 1.85, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), new THREE.Vector3(1, 1, 1))).lathe('paint', [[0, 0], [0.7, 0.05], [1.0, 0.25], [1.05, 0.5], [1.05, 4.1], [1.0, 4.35], [0.7, 4.55], [0, 4.6]], 28).pop();
    B.color(COL.dark).box('paint', -3.4, 0.62, -0.5, 3.6, 0.85, 0.5, 0.02); B.color(COL.teal).box('paint', 1.75, 0.75, -1.12, 3.75, 1.75, 1.12, 0.12); B.box('paint', 1.75, 1.7, -1.08, 3.35, 2.75, 1.08, 0.14); B.color('#0d1214').box('gloss', 3.2, 1.8, -0.95, 3.4, 2.5, 0.95, 0.05).box('gloss', 2.2, 1.85, -1.1, 3.1, 2.45, 1.1, 0.03);
    B.color(COL.dark).box('paint', 3.7, 0.5, -1.1, 3.95, 0.95, 1.1, 0.05); B.color('#fff').box('gloss', 3.74, 1.05, 0.7, 3.79, 1.25, 1.0, 0.01).box('gloss', 3.74, 1.05, -1.0, 3.79, 1.25, -0.7, 0.01);
    for (const wx of [-2.6, -1.5, 2.7]) for (const s of [-1, 1]) { B.color('#2a2a2a').rod('rubber', [wx, 0.5, s * 0.78], [wx, 0.5, s * 1.1], 0.5, 22, 0.06); B.color('#999').rod('paint', [wx, 0.5, s * 1.08], [wx, 0.5, s * 1.13], 0.24, 14, 0.02); }
    B.pop(); C(x - 1.12, 0.5, z - 3.95, x + 1.12, 2.7, z - 1.75); C(x - 1.02, 0.6, z - 1.75, x + 1.02, 2.85, z + 3.4); C(x - 1.1, 0, z - 3.3, x + 1.1, 1, z - 2.1, 'metal'); C(x - 1.1, 0, z + 1, x + 1.1, 1, z + 3.1, 'metal'); }
  // overhead brine line crossing the yard
  for (const x of [-34, -11.8, 12, 34]) { for (const s of [-0.5, 0.5]) S('paint', x - 0.07, 0, 7.6 + s - 0.07, x + 0.07, 5.2, 7.6 + s + 0.07, COL.ochre, { bev: 0.01 }); V('paint', x - 0.08, 5.0, 6.95, x + 0.08, 5.15, 8.25, COL.ochre); }
  pipe([[-43.6, 5.38, 7.25], [43.6, 5.38, 7.25]], 0.22, COL.bone); pipe([[-43.6, 5.32, 7.9], [43.6, 5.32, 7.9]], 0.15, COL.oxide);

  // ---------- pump houses between yard and quay ----------
  const pump = (cx, col, flip) => { const x0 = cx - 6, x1 = cx + 6, z0 = 10.2, z1 = 16.2, h = 3.5; V('tile', x0, -0.2, z0, x1, 0.02, z1, '#ddd6c6', 0);
    wall('x', z0, x0, x1, 0, h, 0.28, [{ at: cx + flip * 3.6, w: 1.5, h: 2.3 }, { at: cx - flip * 2, w: 2.8, y: 1.05, h: 1.2, win: 2 }], 'block', col, COL.dark); wall('x', z1, x0, x1, 0, h, 0.28, [{ at: cx - flip * 3.6, w: 1.5, h: 2.3 }, { at: cx + flip * 2, w: 2.8, y: 1.05, h: 1.2, win: 2 }], 'block', col, COL.dark);
    wall('z', x0, z0, z1, 0, h, 0.28, [{ at: 13.2, w: 1.5, h: 2.3 }], 'block', col, COL.dark); wall('z', x1, z0, z1, 0, h, 0.28, [{ at: 13.2, w: 1.5, h: 2.3 }], 'block', col, COL.dark);
    S('concrete', x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.22, z1 + 0.3, '#b5afa2'); S('concrete', cx - 1.7, 0, 12.6, cx + 1.7, 0.35, 14.0, '#b5afa2');
    B.color(COL.teal).rod('paint', [cx - 1.4, 0.85, 13.3], [cx + 0.5, 0.85, 13.3], 0.48, 24, 0.05).rod('paint', [cx + 0.5, 0.85, 13.3], [cx + 1.5, 0.85, 13.3], 0.3, 20, 0.04); C(cx - 1.4, 0.35, 12.85, cx + 1.5, 1.3, 13.75); pipe([[cx - 1, 1.2, 13.3], [cx - 1, 3.0, 13.3], [cx - 1, 3.0, 10.4]], 0.14, COL.ochre); pipe([[cx + 1, 1.0, 13.3], [cx + 1, 3.05, 13.3], [cx + 5.8, 3.05, 13.3]], 0.1, COL.oxide);
    lampBox(cx + 3.4, h - 0.12, 13.2, 0, 1.1, [1, 0.8, 0.55], 7); crate(cx - flip * 5, 15.2, 0.95, 0, 0.1); barrel(cx + flip * 5.3, 15.4, COL.ochre); sign(cx - flip * 2, 2.9, z0 - 0.17, Math.PI, 2.2, 0.5, flip > 0 ? 'pumpA' : 'pumpB'); };
  pump(-14.5, '#d9ddd4', 1); pump(15, '#e0d2bd', -1);

  // ---------- quay ----------
  container(-31, 13, 1, COL.navy); container(-28.2, 24.2, 0, COL.rust); container(-28, 24.3, 0, COL.teal, 2.59); container(-13.5, 21.2, 0, COL.bone, 0, true); container(-3.2, 26.6, 1, COL.teal); container(8, 20.4, 0, COL.ochre); container(8.4, 20.5, 0, COL.oxide, 2.59); container(22, 26.2, 0, COL.navy); container(31.2, 13.4, 1, COL.oxide); container(31, 21.6, 0, COL.teal, 0, true);
  jersey(-20.4, 27.4, 0, 1); jersey(-21, 19.4, 0, 2); jersey(0.4, 17.8, 1, 2); jersey(15.4, 24.8, 1, 1); bags(2.6, 24.4, true, 2.6); bags(-8.2, 28.6, false, 2.6); bags(24.6, 18.8, false, 2.6); crate(-3.4, 14, 1.25, 0, 0.1); crate(-4.5, 14.3, 0.9); crate(3.6, 12.4, 1.25, 0, -0.1); crate(3.6, 12.4, 0.8, 1.25, 0.4); crate(-37, 20.5, 1.25); crate(37.4, 26.6, 1.25); barrel(-22.8, 29.6, COL.navy); barrel(-22.1, 29.9, COL.ochre); barrel(26.6, 29.8, COL.oxide);
  // cable drums
  for (const [x, z] of [[-34, 28.4], [12, 28.8]]) { B.color('#c9b48f').rod('wood', [x - 0.5, 0.8, z], [x - 0.4, 0.8, z], 0.8, 28, 0.01).rod('wood', [x + 0.4, 0.8, z], [x + 0.5, 0.8, z], 0.8, 28, 0.01); B.color('#222').rod('rubber', [x - 0.4, 0.8, z], [x + 0.4, 0.8, z], 0.6, 24, 0); C(x - 0.5, 0, z - 0.7, x + 0.5, 1.5, z + 0.7, 'wood'); }
  // loading gantry straddling the quay
  { const gx = -8.5, H = 13; for (const x of [gx - 2.6, gx + 2.6]) for (const z of [18.2, 30.6]) { S('paint', x - 0.28, 0, z - 0.28, x + 0.28, H, z + 0.28, COL.rust, { bev: 0.03 }); V('paint', x - 0.5, 0, z - 0.6, x + 0.5, 0.5, z + 0.6, COL.dark, 0.04); }
    for (const x of [gx - 2.6, gx + 2.6]) { V('paint', x - 0.24, H - 0.6, 16, x + 0.24, H, 52, COL.rust, 0.03); B.color(COL.rust).rod('paint', [x, 6.5, 18.2], [x, H - 0.5, 24], 0.1, 8).rod('paint', [x, 6.5, 30.6], [x, H - 0.5, 24], 0.1, 8).rod('paint', [x, H + 4.5, 27], [x, H, 50], 0.07, 8).rod('paint', [x, H + 4.5, 27], [x, H, 17], 0.07, 8).rod('paint', [x, H, 27], [x, H + 4.6, 27], 0.14, 8); }
    for (let z = 18.2; z < 52; z += 4.2) V('paint', gx - 2.6, H - 0.45, z - 0.12, gx + 2.6, H - 0.15, z + 0.12, COL.rust); V('paint', gx - 1.5, H - 2.9, 33, gx + 1.5, H - 0.7, 36, COL.bone, 0.08); B.color('#0d1214').box('gloss', gx - 1.35, H - 2.3, 32.95, gx + 1.35, H - 1.1, 33.05, 0.01); B.color('#333').rod('steel', [gx, H - 0.6, 40], [gx, 5, 40], 0.03, 6); V('paint', gx - 0.9, 4.4, 39.4, gx + 0.9, 5, 40.6, COL.ochre, 0.05); }
  // spawn cover, both ends
  for (const s of [-1, 1]) { S('block', s * 37.6 - 0.15, 0, -5, s * 37.6 + 0.15, 2.6, 1.5, '#cfd2ca'); S('block', s * 38.4 - 2.4, 0, -13.4, s * 38.4 + 2.4, 2.8, -13.1, '#cfd2ca'); container(s * 39.8, -20.5, 1, s < 0 ? COL.teal : COL.ochre); container(s * 32.4, -23.4, 0, s < 0 ? COL.bone : COL.navy); jersey(s * 30, -17.2, 0, 1); bags(s * 28.6, -28.6, true, 2.6); crate(s * 36.6, 10.4, 1.25); barrel(s * 36.4, 11.6, COL.oxide); S('concrete', s * 38.6 - 1.6, 0, 16.4, s * 38.6 + 1.6, 1.15, 16.8, '#c9c3b6'); }
  // light masts
  for (const [x, z] of [[-27, -11.5], [27.2, 9], [-24, 17], [20.5, 29.6], [-38, 29.8], [39.5, -28]]) { B.color('#7c7f7e').rod('paint', [x, 0, z], [x, 8.6, z], 0.09, 12, 0.01, 0.055).rod('paint', [x - 0.8, 8.4, z], [x + 0.8, 8.4, z], 0.03, 8); B.color(COL.bone).box('concrete', x - 0.25, 0, z - 0.25, x + 0.25, 0.5, z + 0.25, 0.03); for (const s of [-0.6, 0.6]) { B.color('#444').box('paint', x + s - 0.2, 8.4, z - 0.16, x + s + 0.2, 8.66, z + 0.16, 0.02); } C(x - 0.13, 0, z - 0.13, x + 0.13, 8.5, z + 0.13); }

  // ---------- out of bounds ----------
  { const Q = (x, z, w, h, d, k, c) => V(k, x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, c, 0.1); Q(-62, -20, 18, 9, 14, 'corrugated', '#b9b4a7'); Q(64, -14, 16, 12, 18, 'corrugated', '#aab4b1'); Q(-60, 12, 14, 6, 12, 'block', '#fff'); Q(63, 18, 14, 7, 10, 'block', '#fff'); Q(-20, -52, 26, 11, 14, 'corrugated', '#c1a58f'); Q(22, -56, 22, 14, 16, 'concrete', '#c7c1b4');
    for (const [x, z, r, h] of [[-46, -50, 5, 13], [42, -48, 6, 11], [54, -36, 4, 12], [2, -58, 5, 16]]) { B.at(x, 0, z).color(COL.bone).lathe('paint', [[r, 0], [r, h], [r * 0.6, h + 1.2], [0, h + 1.5]], 32); B.pop(); }
    for (const [x, z, h] of [[-34, -62, 34], [14, -70, 42]]) { B.at(x, 0, z).color('#c8c0b0').lathe('concrete', [[2.2, 0], [1.3, h], [1.1, h], [1.1, h - 1]], 24); B.color(COL.rust).lathe('paint', [[1.42, h - 6], [1.5, h - 5.8], [1.4, h - 3.5], [1.34, h - 3.4]], 24); B.pop(); }
    // moored salt barge
    B.at(24, -1.2, 47).color(COL.oxide).prism('paint', [[-19, 0], [17, 0], [21, 3.4], [-20, 3.4]], 9, 0.1); B.color(COL.bone).box('paint', -18, 3.4, -3.4, -11, 8.6, 3.4, 0.1); B.color('#0d1214').box('gloss', -11.1, 6.6, -3, -10.95, 7.8, 3, 0.01); B.color(COL.dark).box('paint', -9, 3.4, -3.8, 17, 4.6, 3.8, 0.08); B.color(COL.rust).rod('paint', [-15, 8.6, 0], [-15, 12, 0], 0.5, 16, 0.05); B.pop(); heap(36, 47, 0.01, 0.01); }
  // rocks along the shore
  for (let i = 0; i < 46; i++) { const x = -110 + i * 4.9 + R() * 3; if (Math.abs(x) < 58) continue; B.at(x, -0.9 + R() * 0.4, 34 + R() * 9, R() * 6, R(), R()).color('#6b6864').geo('concrete', (() => { const g = new THREE.IcosahedronGeometry(1.2 + R() * 1.6, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = 0.8 + 0.4 * Math.abs(Math.sin(p.getX(j) * 3 + p.getY(j) * 5 + i)); p.setXYZ(j, p.getX(j) * k, p.getY(j) * k * 0.7, p.getZ(j) * k); } g.computeVertexNormals(); return g; })()); B.pop(); }

  const spawns = { a: [], b: [], any: [] };
  const sp = (l, x, z, y = 0) => { if (W.free(x, y, z, 0.4, 1.8)) l.push({ x, y, z }); };
  for (let z = -29; z <= 29; z += 3.1) for (const x of [41.5, 39, 35]) { sp(spawns.a, -x, z); sp(spawns.b, x, z); }
  for (let x = -33; x <= 33; x += 4.4) for (let z = -30; z <= 29.5; z += 4.1) sp(spawns.any, x, z);
  const zones = { dom: [{ n: 'A', x: -27, z: 9, r: 3.4 }, { n: 'B', x: 0, z: 13, r: 3.4 }, { n: 'C', x: 28.4, z: -14, r: 3.4 }], hp: [{ x: 0, z: -1, r: 5.2 }, { x: -14.5, z: 13.2, r: 5 }, { x: 14, z: -19.4, r: 4.6 }, { x: 15, z: 13.2, r: 5 }, { x: -14, z: -19.4, r: 4.6 }] };
  return { world: W, builder: B, lamps, signs, glows, spawns, zones, bounds: { x0: -46, y0: -0.75, z0: -34, x1: 46, y1: 11.25, z1: 35 } };
}
