import * as THREE from 'three';
import { Builder } from './builder.js';
import { clamp, damp } from '../core/math.js';

// Soldiers are one skinned mesh with flat bones: a pose is a set of joint positions, and every bone
// matrix is derived straight from them. Animation (IK), ragdolls and the replay camera all share that.
const BONES = ['pelvis', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
export const LEN = { thigh: 0.44, shin: 0.43, ua: 0.29, fa: 0.27, chest: 0.42, neck: 0.12 };

/** kind 0 = Tidewardens (round helmet, goggles), 1 = Ember Concord (hood, respirator). */
function geometry(kind) {
  const B = new Builder(), idx = []; let mark = 0;
  const bone = (i, fn) => { fn(); const n = (B.b.m?.p.length || 0) / 3; while (mark < n) { idx.push(i); mark++; } };
  const k = 'm', cloth = '#fff', vest = kind ? '#4a3a30' : '#3f4a50', dark = '#26282a', skin = '#8d6248', acc = kind ? '#c8562f' : '#5fb7b0';
  const limb = (r0, r1, l, bulge = 1.06) => B.lathe(k, [[0, -r0 * 0.7], [r0 * 0.75, -r0 * 0.5], [r0, 0], [r0 * bulge, l * 0.3], [(r0 + r1) * 0.5, l * 0.6], [r1 * 1.05, l * 0.9], [r1, l], [r1 * 0.6, l + r1 * 0.55], [0, l + r1 * 0.7]], 14);
  bone(0, () => { B.color(cloth).at(0, 0.02, 0).sphere(k, 0.17, 1, 0.85, 0.72, 16).pop(); B.color(dark).at(0, 0.09, 0).lathe(k, [[0.155, 0], [0.17, 0.01], [0.17, 0.05], [0.155, 0.06]], 18).pop(); B.color(vest).box(k, 0.13, -0.05, -0.05, 0.2, 0.1, 0.06, 0.015).box(k, -0.2, -0.03, -0.06, -0.13, 0.1, 0.05, 0.015).box(k, -0.06, -0.02, -0.19, 0.06, 0.1, -0.12, 0.02); });
  bone(1, () => { B.color(cloth).at(0, 0.18, 0).sphere(k, 0.2, 0.95, 1.25, 0.66, 18).pop(); for (const s of [-1, 1]) B.at(s * 0.17, 0.33, 0).sphere(k, 0.085, 1, 0.9, 0.95, 12).pop();
    B.color(vest).box(k, -0.155, 0.03, 0.09, 0.155, 0.37, 0.165, 0.03).box(k, -0.16, 0.02, -0.18, 0.16, 0.38, -0.09, 0.03).box(k, -0.2, 0.04, -0.1, -0.15, 0.2, 0.1, 0.015).box(k, 0.15, 0.04, -0.1, 0.2, 0.2, 0.1, 0.015); for (const s of [-1, 1]) B.box(k, s * 0.1 - 0.03, 0.34, -0.13, s * 0.1 + 0.03, 0.405, 0.13, 0.015);
    B.color(dark); for (let i = -1; i <= 1; i++) B.box(k, i * 0.092 - 0.038, 0.04, 0.16, i * 0.092 + 0.038, 0.18, 0.205, 0.01); B.box(k, 0.06, 0.24, 0.16, 0.13, 0.33, 0.185, 0.008); B.color(acc).box(k, -0.13, 0.27, 0.163, -0.05, 0.315, 0.172, 0.004);
    if (kind) { B.color('#59483a').at(0, 0.2, -0.24).box(k, -0.13, -0.16, -0.08, 0.13, 0.18, 0.08, 0.05).pop().color(dark).rod(k, [-0.16, 0.42, -0.2], [0.16, 0.42, -0.2], 0.045, 14, 0.01); } else { B.color('#39434a').at(0, 0.2, -0.22).box(k, -0.1, -0.12, -0.05, 0.1, 0.16, 0.06, 0.02).pop().color(dark).rod(k, [0.12, 0.3, -0.17], [0.13, 0.62, -0.19], 0.006, 6); }
    B.color(kind ? '#6b3d2c' : cloth).at(0, 0.41, 0).lathe(k, [[0.12, -0.03], [0.095, 0.03], [0.075, 0.07]], 16).pop(); });
  bone(2, () => { B.color(skin).at(0, 0.09, 0.012).sphere(k, 0.095, 0.86, 1.15, 1, 16).pop();
    if (!kind) { B.color('#4d5a60').at(0, 0.135, -0.005).sphere(k, 0.135, 0.94, 0.95, 1.08, 20, 0, 1.75).pop(); B.color(dark).box(k, -0.1, 0.1, 0.085, 0.1, 0.15, 0.135, 0.018).color('#0f2226').box(k, -0.082, 0.104, 0.13, 0.082, 0.145, 0.142, 0.01); B.color(acc).box(k, -0.02, 0.2, 0.115, 0.02, 0.225, 0.13, 0.004).color(dark); for (const s of [-1, 1]) B.rod(k, [s * 0.1, 0.09, 0], [s * 0.125, 0.09, 0], 0.04, 14, 0.008); B.color('#39434a').box(k, -0.07, 0.0, 0.05, 0.07, 0.085, 0.112, 0.03); }
    else { B.color('#6b3d2c').at(0, 0.11, -0.02).sphere(k, 0.135, 0.92, 1.14, 1.06, 20, 0, 2.2).pop(); B.color(dark).at(0, 0.055, 0.08).sphere(k, 0.062, 1.05, 0.85, 0.85, 14).pop(); for (const s of [-1, 1]) B.color('#3c3f40').rod(k, [s * 0.045, 0.04, 0.1], [s * 0.075, 0.03, 0.145], 0.028, 14, 0.006); for (const s of [-1, 1]) B.color(dark).rod(k, [s * 0.04, 0.125, 0.07], [s * 0.044, 0.125, 0.122], 0.031, 16, 0.006).color('#d88a4a').rod(k, [s * 0.044, 0.125, 0.12], [s * 0.044, 0.125, 0.125], 0.024, 16, 0.002); } });
  for (const [u, f] of [[3, 4], [5, 6]]) { bone(u, () => { B.color(cloth); limb(0.062, 0.048, LEN.ua); B.color(vest).box(k, -0.05, 0.03, -0.062, 0.05, 0.15, 0.062, 0.02); if (!kind) B.color(acc).box(k, -0.051, 0.17, -0.052, 0.051, 0.195, 0.052, 0.012); }); bone(f, () => { B.color(cloth); limb(0.048, 0.036, LEN.fa - 0.06); B.color(dark).at(0, 0, 0).sphere(k, 0.055, 1, 1, 1, 10).pop().at(0, LEN.fa - 0.01, 0).sphere(k, 0.043, 0.75, 1.25, 1, 12).pop(); }); }
  for (const [t, s, f] of [[7, 8, 9], [10, 11, 12]]) { bone(t, () => { B.color(cloth); limb(0.088, 0.064, LEN.thigh); if (t === 10) B.color(dark).box(k, 0.055, 0.1, -0.05, 0.11, 0.3, 0.05, 0.015); else B.color(vest).box(k, -0.11, 0.12, -0.06, -0.06, 0.28, 0.06, 0.015); }); bone(s, () => { B.color(cloth); limb(0.063, 0.045, LEN.shin); B.color(dark).box(k, -0.05, -0.05, 0.03, 0.05, 0.08, 0.085, 0.022); }); bone(f, () => { B.color('#2f2a26').box(k, -0.046, -0.07, -0.07, 0.046, 0.05, 0.05, 0.022).box(k, -0.046, -0.07, 0.02, 0.046, 0.0, 0.18, 0.025).color('#141414').box(k, -0.05, -0.085, -0.075, 0.05, -0.062, 0.185, 0.008); }); }
  const g = Builder.toGeometry(B.b.m), n = idx.length, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = idx[i]; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return g;
}
const geos = [];
const v3 = () => new THREE.Vector3(), JO = ['hip', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hiL', 'knL', 'anL', 'hiR', 'knR', 'anR'];
const _x = v3(), _y = v3(), _z = v3(), _a = v3(), _b = v3(), _c = v3();
function ik(a, t, l1, l2, pole, mid) { // two-bone IK: solves the middle joint, clamps the target
  _a.subVectors(t, a); let d = _a.length(); const m = (l1 + l2) * 0.995; if (d > m) { t.copy(a).addScaledVector(_a, m / d); d = m; } _a.normalize();
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), h = Math.sqrt(Math.max(0, l1 * l1 - (c * l1) ** 2 / 1)) || 0; _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize(); mid.copy(a).addScaledVector(_a, c * l1 * 1).addScaledVector(_b, Math.sqrt(Math.max(0, 1 - c * c)) * l1); return h;
}

export class Soldier {
  constructor(kind, material) {
    geos[kind] ||= geometry(kind);
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    this.mesh = new THREE.SkinnedMesh(geos[kind], material); this.mesh.bind(new THREE.Skeleton(this.bones, BONES.map(() => new THREE.Matrix4())), new THREE.Matrix4()); this.mesh.bindMode = 'detached'; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
    this.gun = new THREE.Mesh(); this.gun.castShadow = true; this.gun.matrixAutoUpdate = false; this.gun.frustumCulled = false; this.j = {}; for (const n of JO) this.j[n] = v3();
    this.phase = Math.random() * 6; this.f = v3(); this.r = v3(); this.crouch = 0; this.recoil = 0; this.lean = v3(); this.aim = v3(); this.rag = null; this.muzzle = v3(); this.hurt = 0; this.gunLen = 0.5;
  }
  setGun(geometry, material, info) { this.gun.geometry = geometry; this.gun.material = material; this.info = info; }
  /** s: { p, yaw, pitch, vx, vz, crouch, slide, prone, reload, sprint, air } */
  pose(s, dt) {
    const J = this.j, F = this.f.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)), Rr = this.r.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), P = s.p, sp = Math.hypot(s.vx, s.vz);
    this.crouch = damp(this.crouch, s.prone ? 1.6 : s.slide ? 1.15 : s.crouch ? 1 : 0, 12, dt); this.recoil = damp(this.recoil, 0, 18, dt); this.hurt = damp(this.hurt, 0, 7, dt);
    const c = this.crouch, run = clamp(sp / 6.5); this.phase += dt * (sp > 0.2 ? 4.2 + sp * 1.35 : 0);
    const fwd = (s.vx * F.x + s.vz * F.z) / (sp || 1), sd = (s.vx * Rr.x + s.vz * Rr.z) / (sp || 1), bob = Math.abs(Math.sin(this.phase)) * 0.045 * run;
    const at = (o, r, u, f) => o.set(P.x + Rr.x * r + F.x * f, P.y + u, P.z + Rr.z * r + F.z * f);
    const hipY = 0.9 - 0.36 * Math.min(c, 1.15) - Math.max(0, c - 1.15) * 0.4 - 0.03 * run + bob, lean = (0.05 + run * 0.16 * Math.max(0.2, fwd)) * (s.slide ? -1.6 : 1) + c * 0.1, tw = -0.22;
    at(J.hip, sd * run * 0.03, hipY, s.slide ? -0.12 : -c * 0.06); const pit = clamp(s.pitch, -1.1, 1.1);
    at(J.chest, 0, hipY + 0.13, -c * 0.06 + lean * 0.35 + (s.slide ? -0.1 : 0)); at(J.neck, this.hurt * 0.05, hipY + 0.13 + LEN.chest * (1 - Math.abs(pit) * 0.06), -c * 0.02 + lean * 1.3 + pit * -0.12 - this.recoil * 0.03); at(J.head, 0, hipY + 0.13 + LEN.chest + 0.08, J.neck.clone().sub(J.hip).dot(F) - c * 0.06 + (s.slide ? -0.12 : 0) + 0.035);
    const gait = (side) => { const ph = this.phase + (side > 0 ? 0 : Math.PI), st = Math.cos(ph) * 0.42 * run, up = Math.max(0, Math.sin(ph)) * (0.1 + 0.2 * run) * Math.min(1, sp); const n = side > 0 ? 'R' : 'L', hip = J['hi' + n], an = J['an' + n]; const o = J.hip; hip.set(o.x + Rr.x * side * 0.09, o.y - 0.03, o.z + Rr.z * side * 0.09);
      if (s.slide) at(an, side * 0.1, 0.1, side > 0 ? 0.62 : 0.15); else if (s.air) at(an, side * 0.11, 0.24 + side * 0.06, -0.08 + side * 0.12); else at(an, side * (0.12 + c * 0.05) + sd * st, 0.09 + up, st * fwd + (run < 0.1 ? side * -0.12 - c * side * 0.12 : 0)); ik(hip, an, LEN.thigh, LEN.shin, _c.copy(F).addScaledVector(Rr, side * 0.2), J['kn' + n]); };
    gait(1); gait(-1);
    const n = J.neck, sh = (o, side) => o.set(n.x + Rr.x * side * 0.175 + F.x * side * tw * 0.35, n.y - 0.06, n.z + Rr.z * side * 0.175 + F.z * side * tw * 0.35); sh(J.shR, 1); sh(J.shL, -1);
    // weapon frame
    const spr = s.sprint && !s.fire ? 1 : 0; this.spr = damp(this.spr || 0, spr, 10, dt); const pi = pit * (1 - this.spr) - this.spr * 0.55, A = this.aim.set(F.x * Math.cos(pi) - Rr.x * this.spr * 0.7, Math.sin(pi), F.z * Math.cos(pi) - Rr.z * this.spr * 0.7).normalize();
    const hold = _x.copy(n).addScaledVector(Rr, 0.1).addScaledVector(F, 0.02); hold.y += -0.03 - this.spr * 0.16; const pistol = this.info?.pistol, grip = J.haR.copy(hold).addScaledVector(A, (pistol ? 0.44 : 0.28) - this.recoil * 0.05); grip.y -= 0.035; const gp = grip.clone();
    const h = this.info?.hand || [0.3, 0]; J.haL.copy(gp).addScaledVector(A, Math.min(h[0], 0.32) + 0.02).y -= pistol ? 0.02 : 0.02; if (s.reload) { const q = Math.sin(s.reload * Math.PI); J.haL.addScaledVector(A, -0.16 * q); J.haL.y -= 0.22 * q; }
    ik(J.shR, J.haR, LEN.ua, LEN.fa, _c.set(Rr.x * 0.7, -1, Rr.z * 0.7), J.elR); ik(J.shL, J.haL, LEN.ua, LEN.fa, _c.set(-Rr.x * 0.5, -1, -Rr.z * 0.5), J.elL);
    this.apply(F); this.placeGun(gp, A);
  }
  placeGun(g, A) { _z.crossVectors(A, _y.set(0, 1, 0)).normalize(); _y.crossVectors(_z, A).normalize(); this.gun.matrix.makeBasis(A, _y, _z).setPosition(g.x, g.y + 0.035, g.z); this.gun.matrixWorld.copy(this.gun.matrix); const m = this.info?.muzzle || [0.5, 0.04]; this.muzzle.set(m[0], m[1], 0).applyMatrix4(this.gun.matrix); }
  apply(F) {
    const J = this.j, set = (i, a, b, f, off = 0) => { _y.subVectors(b, a); if (_y.lengthSq() < 1e-8) _y.set(0, 1, 0); _y.normalize(); _x.crossVectors(_y, f); if (_x.lengthSq() < 1e-5) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y); this.bones[i].matrixWorld.makeBasis(_x, _y, _z).setPosition(a.x + _y.x * off, a.y + _y.y * off, a.z + _y.z * off); };
    const T = _a.subVectors(J.shR, J.shL), bf = this.rag ? v3().crossVectors(v3().subVectors(J.neck, J.chest), T).negate().normalize() : F; if (this.rag && bf.lengthSq() < 0.1) bf.copy(F);
    set(0, J.hip, J.chest, bf); set(1, J.chest, J.neck, bf); set(2, J.neck, J.head, this.rag ? bf : v3().copy(F).setY(Math.sin(this.aim.y) * 0.6)); set(3, J.shL, J.elL, bf); set(4, J.elL, J.haL, bf); set(5, J.shR, J.elR, bf); set(6, J.elR, J.haR, bf); set(7, J.hiL, J.knL, bf); set(8, J.knL, J.anL, bf); set(10, J.hiR, J.knR, bf); set(11, J.knR, J.anR, bf);
    for (const [i, k, a] of [[9, J.knL, J.anL], [12, J.knR, J.anR]]) { const up = v3().subVectors(k, a).normalize(); if (!this.rag) up.lerp(v3().set(0, 1, 0), 0.75).normalize(); _y.copy(up); _x.crossVectors(_y, bf).normalize(); _z.crossVectors(_x, _y); this.bones[i].matrixWorld.makeBasis(_x, _y, _z).setPosition(a); }
  }
  // ----- ragdoll: verlet particles on the same joints -----
  startRagdoll(vx, vz, hx, hy, hz, part) {
    this.rag = { t: 0, prev: {}, sleep: 0 }; const J = this.j; for (const n of JO) { const k = n === 'head' && part === 'head' ? 2.2 : /ch|ne|sh/.test(n) && part !== 'limb' ? 1.25 : 0.55; this.rag.prev[n] = J[n].clone().sub(_a.set(vx * 0.8 + hx * k, 0.3 + hy * k, vz * 0.8 + hz * k).multiplyScalar(1 / 60)); }
    const L = (a, b, k = 1) => [a, b, J[a].distanceTo(J[b]), k]; this.links = [L('hip', 'chest'), L('chest', 'neck'), L('neck', 'head'), L('neck', 'shL'), L('neck', 'shR'), L('shL', 'shR'), L('chest', 'shL'), L('chest', 'shR'), L('hip', 'shL'), L('hip', 'shR'), L('shL', 'elL'), L('elL', 'haL'), L('shR', 'elR'), L('elR', 'haR'), L('hip', 'hiL'), L('hip', 'hiR'), L('hiL', 'hiR'), L('chest', 'hiL'), L('chest', 'hiR'), L('hiL', 'knL'), L('knL', 'anL'), L('hiR', 'knR'), L('knR', 'anR'), ['hip', 'head', 0.52, 0], ['hiL', 'anL', 0.4, 0], ['hiR', 'anR', 0.4, 0], ['shL', 'haL', 0.2, 0], ['shR', 'haR', 0.2, 0], ['knL', 'knR', 0.14, 0], ['anL', 'anR', 0.14, 0], ['hip', 'neck', 0.46, 0]];
    this.gv = v3().set(vx * 0.5 + hx * 0.4, 1.4, vz * 0.5 + hz * 0.4); this.gs = Math.random() * 6 - 3;
  }
  ragdoll(dt, world) {
    const R = this.rag, J = this.j; R.t += dt; this.acc = Math.min(0.05, (this.acc || 0) + dt);
    if (R.sleep < 0.6) while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60; let mot = 0;
      for (const n of JO) { const p = J[n], q = R.prev[n], dx = (p.x - q.x) * 0.985, dy = (p.y - q.y) * 0.985, dz = (p.z - q.z) * 0.985; q.copy(p); p.x += dx; p.y += dy - 11 / 3600; p.z += dz; mot += dx * dx + dy * dy + dz * dz; }
      for (let it = 0; it < 7; it++) for (const [a, b, l, hard] of this.links) { _a.subVectors(J[b], J[a]); const d = _a.length() || 1e-4; if (!hard && d >= l) continue; _a.multiplyScalar(((d - l) / d) * 0.5); J[a].add(_a); J[b].sub(_a); }
      for (const n of JO) { const p = J[n], q = R.prev[n], rad = n === 'head' ? 0.11 : /chest|neck|hip/.test(n) ? 0.12 : 0.06; const f = world.floor(p.x, Math.max(p.y, q.y) + 0.35, p.z) + rad; if (p.y < f) { p.y = f; q.x += (p.x - q.x) * 0.55; q.z += (p.z - q.z) * 0.55; q.y = p.y; } for (const b of world.query(p.x - rad, p.y, p.z - rad, p.x + rad, p.y + 0.01, p.z + rad, [])) { if (b.y1 < p.y + 0.35) continue; const l = p.x - b.x0 + rad, r = b.x1 - p.x + rad, k = p.z - b.z0 + rad, m = b.z1 - p.z + rad, s = Math.min(l, r, k, m); if (s > 0.5) continue; if (s === l) p.x -= l; else if (s === r) p.x += r; else if (s === k) p.z -= k; else p.z += m; } }
      if (mot < 0.00012) R.sleep += 1 / 60; else R.sleep = 0;
    }
    this.apply(this.f); const g = this.gun.matrix.elements; if (R.t < 1.6) { this.gv.y -= 9.8 * dt; g[12] += this.gv.x * dt; g[13] += this.gv.y * dt; g[14] += this.gv.z * dt; const fl = world.floor(g[12], g[13] + 0.4, g[14]) + 0.05; if (g[13] < fl) { g[13] = fl; this.gv.set(0, 0, 0); this.gun.matrix.setPosition(0, 0, 0); this.gun.matrix.makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, this.gs)); const e = this.gun.matrix.elements; e[12] = this._g[0]; e[13] = fl; e[14] = this._g[1]; } this._g = [g[12], g[14]]; this.gun.matrixWorld.copy(this.gun.matrix); }
  }
  /** Analytic hit test against head sphere and body/limb capsules. Returns { t, part } or null. */
  hit(o, d, max) {
    const J = this.j; let best = max, part = null; const cap = (a, b, r, n) => { const t = rayCapsule(o, d, a, b, r); if (t >= 0 && t < best) { best = t; part = n; } };
    _c.lerpVectors(J.neck, J.head, 1).addScaledVector(this.f, 0.01); _c.y += 0.03; const hc = _c.clone(); cap(hc, hc, 0.125, 'head'); cap(J.hip, J.neck, 0.19, 'body'); cap(J.shL, J.shR, 0.11, 'body');
    cap(J.shL, J.elL, 0.062, 'limb'); cap(J.elL, J.haL, 0.055, 'limb'); cap(J.shR, J.elR, 0.062, 'limb'); cap(J.elR, J.haR, 0.055, 'limb'); cap(J.hiL, J.knL, 0.09, 'limb'); cap(J.knL, J.anL, 0.07, 'limb'); cap(J.hiR, J.knR, 0.09, 'limb'); cap(J.knR, J.anR, 0.07, 'limb'); return part ? { t: best, part } : null;
  }
}
export function rayCapsule(o, d, a, b, r) {
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, ox = o.x - a.x, oy = o.y - a.y, oz = o.z - a.z, bb = bx * bx + by * by + bz * bz, bd = bx * d.x + by * d.y + bz * d.z, bo = bx * ox + by * oy + bz * oz, od = ox * d.x + oy * d.y + oz * d.z, oo = ox * ox + oy * oy + oz * oz;
  const A = bb - bd * bd; if (A > 1e-7) { const B = bb * od - bo * bd, C = bb * oo - bo * bo - r * r * bb, h = B * B - A * C; if (h >= 0) { const t = (-B - Math.sqrt(h)) / A, y = bo + t * bd; if (y > 0 && y < bb) return t; } else return -1; }
  let best = -1; for (const c of [a, b]) { const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z, B = x * d.x + y * d.y + z * d.z, h = B * B - (x * x + y * y + z * z - r * r); if (h >= 0) { const t = -B - Math.sqrt(h); if (t >= 0 && (best < 0 || t < best)) best = t; } } return best;
}
