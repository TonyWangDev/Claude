import * as THREE from 'three';

/** Accumulates geometry per material. Every vertex carries metre-space UVs (muv) and a tint. */
export class Builder {
  constructor() { this.b = {}; this.m = new THREE.Matrix4(); this.stack = []; this.tint = [1, 1, 1]; }
  bucket(k) { return this.b[k] || (this.b[k] = { p: [], n: [], u: [], c: [], i: [] }); }
  push(m) { this.stack.push(this.m.clone()); this.m.multiply(m); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  at(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { return this.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s))); }
  color(c) { const t = new THREE.Color(c); this.tint = [t.r, t.g, t.b]; return this; }
  v(b, x, y, z, nx, ny, nz, u, v) {
    const e = this.m.elements; b.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    const a = e[0] * nx + e[4] * ny + e[8] * nz, c = e[1] * nx + e[5] * ny + e[9] * nz, d = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(a, c, d) || 1; b.n.push(a / l, c / l, d / l);
    b.u.push(u, v); b.c.push(...this.tint); return b.p.length / 3 - 1;
  }
  /** Box with rounded-looking edges: shared normals across a small chamfer. */
  box(k, x0, y0, z0, x1, y1, z1, bev = 0.02, wuv = true) {
    const b = this.bucket(k), lo = [x0, y0, z0], hi = [x1, y1, z1], o = wuv && !this.stack.length ? [0, 0, 0] : [x0, y0, z0];
    bev = Math.min(bev, (x1 - x0) * 0.45, (y1 - y0) * 0.45, (z1 - z0) * 0.45);
    const id = {}; // corner id per (sx,sy,sz,axis)
    for (let ax = 0; ax < 3; ax++) for (const s of [0, 1]) {
      const a = (ax + 1) % 3, c = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = s ? 1 : -1; const q = [];
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const p = [0, 0, 0], sg = [0, 0, 0]; p[ax] = s ? hi[ax] : lo[ax]; p[a] = i ? hi[a] - bev : lo[a] + bev; p[c] = j ? hi[c] - bev : lo[c] + bev; sg[ax] = s; sg[a] = i; sg[c] = j;
        const u = ax === 0 ? p[2] - o[2] : p[0] - o[0], v = ax === 1 ? p[2] - o[2] : p[1] - o[1];
        const t = this.v(b, p[0], p[1], p[2], n[0], n[1], n[2], u, v); q.push(t); id[sg.join('') + ax] = t;
      }
      s ? b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]) : b.i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
    if (bev <= 0) return this;
    const tri = (x, y, z, sg) => { const P = b.p, g = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = g(x), B = g(y), C = g(z), N = b.n; const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], cr = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const d = cr[0] * (N[x * 3] + N[y * 3] + N[z * 3]) + cr[1] * (N[x * 3 + 1] + N[y * 3 + 1] + N[z * 3 + 1]) + cr[2] * (N[x * 3 + 2] + N[y * 3 + 2] + N[z * 3 + 2]); d > 0 ? b.i.push(x, y, z) : b.i.push(x, z, y); };
    for (let e = 0; e < 3; e++) { const a = (e + 1) % 3, c = (e + 2) % 3; for (const i of [0, 1]) for (const j of [0, 1]) { const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[a] = s1[a] = i; s0[c] = s1[c] = j; s1[e] = 1; const w = id[s0.join('') + a], x = id[s1.join('') + a], y = id[s1.join('') + c], z = id[s0.join('') + c]; tri(w, x, y); tri(w, y, z); } }
    for (const i of [0, 1]) for (const j of [0, 1]) for (const l of [0, 1]) { const s = `${i}${j}${l}`; tri(id[s + 0], id[s + 1], id[s + 2]); }
    return this;
  }
  /** Lathe-like tube along +Y (or an axis) from profile [[r,y],...]; smooth unless flat. */
  lathe(k, prof, seg = 20, a0 = 0, a1 = Math.PI * 2) {
    const b = this.bucket(k); let len = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], dl = Math.hypot(r1 - r0, y1 - y0); if (dl < 1e-6) continue;
      const nr = (y1 - y0) / dl, ny = -(r1 - r0) / dl, base = b.p.length / 3, R = Math.max(r0, r1);
      for (let s = 0; s <= seg; s++) { const a = a0 + ((a1 - a0) * s) / seg, c = Math.cos(a), d = Math.sin(a); this.v(b, c * r0, y0, d * r0, c * nr, ny, d * nr, a * R, len); this.v(b, c * r1, y1, d * r1, c * nr, ny, d * nr, a * R, len + dl); }
      for (let s = 0; s < seg; s++) { const q = base + s * 2; b.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      len += dl;
    }
    return this;
  }
  cyl(k, r, h, seg = 16, bev = 0.01, r2 = r) { bev = Math.min(bev, r * 0.4, h * 0.4); return this.lathe(k, [[0, 0], [r - bev, 0], [r, bev], [r2, h - bev], [r2 - bev, h], [0, h]], seg); }
  /** Cylinder between two points. */
  rod(k, a, c, r, seg = 10, bev = 0.004, r2 = r) {
    const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), l = d.length(); if (l < 1e-5) return this;
    this.push(new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))); this.cyl(k, r, l, seg, bev, r2); return this.pop();
  }
  /** 2D outline [[x,y]...] (counter-clockwise) extruded along Z, centred, with a chamfer. */
  prism(k, pts, w, bev = 0.002, holes = []) {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))); for (const h of holes) sh.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(1e-4, w - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -(w - bev * 2) / 2); return this.geo(k, g);
  }
  geo(k, g) {
    const b = this.bucket(k), P = g.attributes.position, N = g.attributes.normal, base = b.p.length / 3;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); this.v(b, x, y, z, nx, ny, nz, ax > ay && ax > az ? z : x, ay > ax && ay > az ? z : y); }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(base + i);
    return this;
  }
  sphere(k, r, sx = 1, sy = 1, sz = 1, seg = 14, t0 = 0, t1 = Math.PI) { const g = new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.7)), 0, Math.PI * 2, t0, t1); g.scale(sx, sy, sz); g.computeVertexNormals(); return this.geo(k, g); }
  static toGeometry(b) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('muv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); g.computeBoundingSphere(); return g;
  }
  meshes(mats) { const g = new THREE.Group(); for (const k in this.b) if (this.b[k].i.length) { if (!mats[k]) throw new Error('no material ' + k); const m = new THREE.Mesh(Builder.toGeometry(this.b[k]), mats[k]); m.name = k; m.castShadow = m.receiveShadow = true; g.add(m); } return g; }
}
