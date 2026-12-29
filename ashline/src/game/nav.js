/** Multi-level walk grid over the collision world, with A*. */
export class Nav {
  constructor(world, b, cell = 0.75) {
    this.c = cell; this.b = b; this.nx = Math.ceil((b.x1 - b.x0) / cell); this.nz = Math.ceil((b.z1 - b.z0) / cell); this.cols = new Array(this.nx * this.nz); this.nodes = [];
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = b.x0 + (i + 0.5) * cell, z = b.z0 + (j + 0.5) * cell, col = (this.cols[i + j * this.nx] = []);
      if (Math.abs(x) > 43.4 || z < -31.8 || z > 31.2) continue;
      const tops = new Set(world.query(x - 0.2, -0.5, z - 0.2, x + 0.2, 7, z + 0.2, []).map((q) => +q.y1.toFixed(3)));
      for (const y of [...tops].sort((a, c) => a - c)) if (y >= 0 && y < 4 && world.free(x, y + 0.46, z, 0.32, 1.3) && world.floor(x, y + 0.02, z, 0.05) > y - 0.3) { const n = { id: this.nodes.length, x, y, z, i, j, e: [], pen: 0 }; col.push(n); this.nodes.push(n); }
    }
    for (const n of this.nodes) for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      if (!a && !c) continue; for (const m of this.col(n.i + a, n.j + c)) { if (Math.abs(m.y - n.y) > 0.62) continue; if (a && c && (!this.col(n.i + a, n.j).some((q) => Math.abs(q.y - n.y) < 0.62) || !this.col(n.i, n.j + c).some((q) => Math.abs(q.y - n.y) < 0.62))) continue; n.e.push([m, Math.hypot(a, c) * cell + Math.abs(m.y - n.y)]); }
    }
    for (const n of this.nodes) if (n.e.length < 8) n.pen = 0.5;
    // keep only the largest connected island (drops container roofs and the like)
    let best = null; const seen = new Set();
    for (const s of this.nodes) { if (seen.has(s)) continue; const q = [s], isl = [s]; seen.add(s); while (q.length) for (const [m] of q.pop().e) if (!seen.has(m)) { seen.add(m); q.push(m); isl.push(m); } if (!best || isl.length > best.length) best = isl; }
    const keep = new Set(best); this.cols = this.cols.map((c) => c.filter((n) => keep.has(n))); this.nodes = best; let id = 0; for (const n of best) n.id = id++;
    this.g = new Float32Array(id); this.st = new Int32Array(id); this.from = new Array(id); this.run = 0;
  }
  col(i, j) { return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? [] : this.cols[i + j * this.nx] || []; }
  near(x, y, z) {
    const i = Math.floor((x - this.b.x0) / this.c), j = Math.floor((z - this.b.z0) / this.c); let best = null, bd = 1e9;
    for (let r = 0; r < 7; r++) { for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { if (Math.max(Math.abs(a), Math.abs(c)) !== r) continue; for (const n of this.col(i + a, j + c)) { const d = (n.x - x) ** 2 + (n.z - z) ** 2 + (n.y - y) ** 2 * 6; if (d < bd) { bd = d; best = n; } } } if (best && r > 0) break; }
    return best;
  }
  path(a, b, noise = null) {
    const s = this.near(a.x, a.y, a.z), t = this.near(b.x, b.y, b.z); if (!s || !t) return null; const run = ++this.run, h = [], g = this.g;
    const push = (f, n) => { let i = h.length; h.push([f, n]); while (i) { const p = (i - 1) >> 1; if (h[p][0] <= f) break; h[i] = h[p]; i = p; } h[i] = [f, n]; };
    const pop = () => { const r = h[0], l = h.pop(); if (h.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= l[0]) break; h[i] = h[c]; i = c; } h[i] = l; } return r[1]; };
    const H = (n) => Math.hypot(n.x - t.x, n.z - t.z) + Math.abs(n.y - t.y); this.st[s.id] = run; g[s.id] = 0; this.from[s.id] = null; push(H(s), s); let it = 0;
    while (h.length && it++ < 14000) { const n = pop(); if (n === t) { const p = []; for (let q = t; q; q = this.from[q.id]) p.push(q); return p.reverse(); } for (const [m, c] of n.e) { const v = g[n.id] + c * (1 + m.pen + (noise ? noise(m) : 0)); if (this.st[m.id] !== run || v < g[m.id] - 1e-6) { this.st[m.id] = run; g[m.id] = v; this.from[m.id] = n; push(v + H(m), m); } } }
    return null;
  }
}
