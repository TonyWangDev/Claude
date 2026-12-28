import * as THREE from 'three';
import { SUN, SUN_COLOR } from './sky.js';
import { shared } from './materials.js';

const ALB = { concrete: [0.36, 0.34, 0.31], plaster: [0.5, 0.48, 0.44], metal: [0.3, 0.27, 0.24], wood: [0.26, 0.18, 0.11], sand: [0.1, 0.1, 0.1], salt: [0.75, 0.74, 0.72], glass: [0.2, 0.2, 0.2] };

/**
 * Bakes a coarse irradiance volume by ray casting the collision world: alpha = visible sky,
 * rgb = one bounce of sunlight plus the static lamps. Gives real indoor/outdoor falloff for the
 * price of one 3D texture lookup.
 */
export function bakeGI(world, bounds, lamps, cell = 1.5, rays = 40) {
  const nx = Math.ceil((bounds.x1 - bounds.x0) / cell), ny = Math.ceil((bounds.y1 - bounds.y0) / cell), nz = Math.ceil((bounds.z1 - bounds.z0) / cell);
  const data = new Uint16Array(nx * ny * nz * 4), H = THREE.DataUtils.toHalfFloat, val = new Float32Array(nx * ny * nz * 4), ok = new Uint8Array(nx * ny * nz);
  const dirs = []; for (let i = 0; i < rays; i++) { const y = 1 - (2 * (i + 0.5)) / rays, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const S = SUN, sun = [SUN_COLOR.r * 1.25, SUN_COLOR.g * 1.25, SUN_COLOR.b * 1.25];
  const inside = (x, y, z) => { for (const b of world.query(x - 0.01, y - 0.01, z - 0.01, x + 0.01, y + 0.01, z + 0.01, [])) if (b.sight) return true; return y < 0; };
  for (let k = 0, o = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o += 4) {
    const x = bounds.x0 + (i + 0.5) * cell, y = bounds.y0 + (j + 0.5) * cell, z = bounds.z0 + (k + 0.5) * cell;
    if (inside(x, y, z)) continue; ok[o / 4] = 1;
    let sky = 0, w = 0, r = 0, g = 0, b = 0;
    for (const d of dirs) {
      const h = world.raycast(x, y, z, d[0], d[1], d[2], 60, 'sight'), up = 0.25 + 0.75 * Math.max(0, d[1]);
      if (d[1] > 0) w += up;
      if (!h) { if (d[1] > 0) sky += up; continue; }
      const nl = h.nx * S.x + h.ny * S.y + h.nz * S.z;
      if (nl > 0 && !world.raycast(h.x + h.nx * 0.05, h.y + h.ny * 0.05, h.z + h.nz * 0.05, S.x, S.y, S.z, 90, 'sight')) {
        const a = ALB[h.box.mat] || ALB.concrete, f = nl / rays; r += a[0] * sun[0] * f; g += a[1] * sun[1] * f; b += a[2] * sun[2] * f;
      }
    }
    for (const l of lamps) {
      const dx = l.x - x, dy = l.y - y, dz = l.z - z, d = Math.hypot(dx, dy, dz); if (d > l.r) continue;
      if (d > 0.3 && world.raycast(x, y, z, dx / d, dy / d, dz / d, d - 0.25, 'sight')) continue;
      const f = l.i * (1 - (d / l.r) ** 2) ** 2 / (1 + d * d * 0.28); r += l.c[0] * f; g += l.c[1] * f; b += l.c[2] * f;
    }
    val[o] = r + 0.008; val[o + 1] = g + 0.009; val[o + 2] = b + 0.011; val[o + 3] = sky / w;
  }
  // cells inside solids borrow from open neighbours so filtering does not bleed black
  const out = Float32Array.from(val);
  for (let pass = 0; pass < 2; pass++) {
    const src = Float32Array.from(out), was = Uint8Array.from(ok);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = i + nx * (j + ny * k); if (was[c]) continue; const s = [0, 0, 0, 0]; let n = 0;
      for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const p = i + a, q = j + b, t = k + d; if (p < 0 || q < 0 || t < 0 || p >= nx || q >= ny || t >= nz) continue;
        const m = p + nx * (q + ny * t); if (!was[m]) continue; n++; for (let e = 0; e < 4; e++) s[e] += src[m * 4 + e];
      }
      if (n) { ok[c] = 1; for (let e = 0; e < 4; e++) out[c * 4 + e] = s[e] / n; }
    }
  }
  for (let i = 0; i < out.length; i++) data[i] = H(out[i]);
  const t = new THREE.Data3DTexture(data, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  shared.tGI.value = t; shared.uGIMin.value.set(bounds.x0, bounds.y0, bounds.z0); shared.uGISize.value.set(nx * cell, ny * cell, nz * cell);
  /** CPU lookup, used for exposure adaptation and for reverb. */
  return (x, y, z) => { const i = Math.floor((x - bounds.x0) / cell), j = Math.floor((y - bounds.y0) / cell), k = Math.floor((z - bounds.z0) / cell); if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return { sky: 1, lum: 0.2 }; const o = (i + nx * (j + ny * k)) * 4; return { sky: out[o + 3], lum: out[o] * 0.3 + out[o + 1] * 0.6 + out[o + 2] * 0.1 }; };
}
