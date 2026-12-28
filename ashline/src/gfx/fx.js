import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { shared } from './materials.js';

// Particles, tracers, decals, casings and pooled lights. Everything is instanced and preallocated.
const R = (a = 1) => (Math.random() - 0.5) * 2 * a;
const VERT = `attribute vec4 iP,iC,iQ;varying vec2 vU;varying vec4 vC;varying vec4 vQ;varying vec3 vW;
void main(){vU=position.xy;vC=iC;vQ=iQ;vec4 v=viewMatrix*vec4(iP.xyz,1.);float a=iQ.x;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;
#ifdef STREAK
 vec3 d=(viewMatrix*vec4(iQ.xyz,0.)).xyz;vec2 n=length(d.xy)>1e-4?normalize(vec2(-d.y,d.x)):vec2(0.,1.);v.xyz+=d*(position.x);v.xy+=n*position.y*iP.w;
#else
 v.xy+=q*iP.w;
#endif
 vW=iP.xyz;gl_Position=projectionMatrix*v;}`;
class Pool {
  constructor(scene, n, frag, blending, streak) {
    this.n = n; this.i = 0; this.P = new Float32Array(n * 4); this.C = new Float32Array(n * 4); this.Q = new Float32Array(n * 4); this.d = Array.from({ length: n }, () => ({ l: 0 }));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = ['P', 'C', 'Q'].map((k) => { const a = new THREE.InstancedBufferAttribute(this[k], 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + k, a); return a; });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, transparent: true, depthWrite: false, blending, defines: streak ? { STREAK: '' } : {}, uniforms: { tVar: shared.tVar, uTime: shared.uTime }, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = blending === THREE.AdditiveBlending ? 62 : 60; scene.add(this.m); this.g = g; g.instanceCount = 0;
  }
  add(o) { this.i = (this.i + 1) % this.n; Object.assign(this.d[this.i], { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 1, L: o.l || 1, s: 0.1, g: 0, drag: 0, grow: 0, r: 1, gg: 1, b: 1, a: 1, rot: Math.random() * 6, spin: 0, sx: 0, sy: 0, sz: 0, floor: null, fadeIn: 0 }, o); }
}
export class FX {
  constructor(scene, world) {
    this.world = world; this.scene = scene;
    this.smoke = new Pool(scene, 360, `varying vec2 vU;varying vec4 vC;varying vec4 vQ;uniform sampler2D tVar;void main(){float r=length(vU);float n=texture2D(tVar,vU*.16+vQ.y).r*.7+texture2D(tVar,vU*.4+vQ.y*1.7).g*.5;float a=smoothstep(1.,.15,r+(n-.55)*1.1)*vC.a;if(a<.004)discard;float l=.72+.38*clamp(vU.y*.6-vU.x*.3+n,0.,1.);gl_FragColor=vec4(vC.rgb*l,a);}`, THREE.NormalBlending);
    this.glow = new Pool(scene, 160, `varying vec2 vU;varying vec4 vC;varying vec4 vQ;uniform sampler2D tVar;void main(){float r=length(vU);float n=texture2D(tVar,vU*.2+vQ.y).r;float a=exp(-r*r*4.)*smoothstep(1.,.6,r)*mix(1.,smoothstep(.25,.75,n+.35-r*.5),vQ.z);gl_FragColor=vec4(vC.rgb*a*vC.a,1.);}`, THREE.AdditiveBlending);
    this.streak = new Pool(scene, 260, `varying vec2 vU;varying vec4 vC;void main(){float a=smoothstep(1.,0.,abs(vU.y))*smoothstep(-1.,.7,vU.x)*smoothstep(1.,.92,vU.x);gl_FragColor=vec4(vC.rgb*a*vC.a,1.);}`, THREE.AdditiveBlending, true);
    // decals: oriented quads, bullet holes / scorch / blood
    const n = (this.dn = 220); const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); this.dInfo = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('iI', this.dInfo);
    this.dec = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute vec3 iI;varying vec2 vU;varying vec3 vI;void main(){vU=position.xy*2.;vI=iI;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vU;varying vec3 vI;${NOISE}void main(){float r=length(vU),a=atan(vU.y,vU.x);float n=vn(vec2(a*2.6+vI.y*30.,vI.y*9.),vec2(64.));float n2=vn(vU*7.+vI.y*40.,vec2(256.));vec3 c;float al;
 if(vI.x<.5){float hole=smoothstep(.24,.18,r),chip=smoothstep(.5+n*.45,.38+n*.35,r);c=mix(vec3(.36,.34,.31),vec3(.012),hole);c=mix(c,vec3(.1),smoothstep(.36,.2,r)*(1.-hole));al=max(hole,chip*.85);}
 else if(vI.x<1.5){float hole=smoothstep(.26,.2,r),rim=smoothstep(.42,.34,r);c=mix(vec3(.42),vec3(.008),hole);al=max(rim,smoothstep(.8,.3,r)*.35);if(r>.42)c=vec3(.03);}
 else if(vI.x<2.5){c=vec3(.012);al=smoothstep(1.,.1,r+(n-.5)*.5+(n2-.5)*.4)*.88;}
 else{c=vec3(.10,.006,.005);al=smoothstep(.75,.5,r+(n-.5)*.7+(n2-.5)*.6)*.85;}
 al*=vI.z;if(al<.01)discard;gl_FragColor=vec4(c,al);}` }), n); this.dec.frustumCulled = false; this.dec.renderOrder = 4; this.dec.count = 0; this.di = 0; scene.add(this.dec);
    const cg = new THREE.CylinderGeometry(0.0055, 0.006, 0.034, 8); this.cn = 30; this.cas = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xc89a45, metalness: 0.95, roughness: 0.32 }), this.cn); this.cas.frustumCulled = false; this.cas.castShadow = false; this.cd = Array.from({ length: this.cn }, () => ({ l: 0 })); this.ci = 0; scene.add(this.cas);
    this.light = new THREE.PointLight(0xffa050, 0, 14, 1.9); this.boom = new THREE.PointLight(0xff8a40, 0, 34, 1.7); for (const l of [this.light, this.boom]) { l.layers.enable(1); scene.add(l); }
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.smokes = [];
  }
  decal(x, y, z, nx, ny, nz, size, type) { this.q.setFromUnitVectors(this.v.set(0, 0, 1), new THREE.Vector3(nx, ny, nz)); const i = this.di = (this.di + 1) % this.dn; const q2 = new THREE.Quaternion().setFromAxisAngle(this.v.set(0, 0, 1), type === 0 ? 0 : Math.random() * 6); this.m4.compose(new THREE.Vector3(x + nx * 0.006, y + ny * 0.006, z + nz * 0.006), this.q.multiply(q2), this.s.setScalar(size)); this.dec.setMatrixAt(i, this.m4); this.dInfo.setXYZ(i, type, Math.random(), 1); this.dec.count = Math.max(this.dec.count, i + 1); this.dec.instanceMatrix.needsUpdate = this.dInfo.needsUpdate = true; }
  impact(h, mat) {
    const { x, y, z, nx, ny, nz } = h, metal = mat === 'metal', c = mat === 'wood' ? [0.32, 0.23, 0.14] : mat === 'sand' ? [0.12, 0.12, 0.12] : mat === 'salt' ? [0.8, 0.79, 0.77] : metal ? [0.3, 0.3, 0.3] : [0.46, 0.43, 0.39];
    this.decal(x, y, z, nx, ny, nz, metal ? 0.075 : 0.13, metal ? 1 : 0);
    for (let i = 0; i < (metal ? 2 : 5); i++) this.smoke.add({ x, y, z, vx: nx * (0.7 + Math.random() * 1.6) + R(0.5), vy: ny * 1.4 + R(0.4) + 0.4, vz: nz * (0.7 + Math.random() * 1.6) + R(0.5), l: 0.5 + Math.random() * 0.6, s: 0.04, grow: 0.42, drag: 4, r: c[0], gg: c[1], b: c[2], a: 0.55 });
    for (let i = 0; i < (metal ? 9 : 4); i++) this.streak.add({ x, y, z, vx: nx * 4 + R(3.4), vy: ny * 4 + R(2.6) + 1, vz: nz * 4 + R(3.4), l: 0.12 + Math.random() * 0.25, s: 0.005, g: 9, r: metal ? 14 : 3, gg: metal ? 7 : 1.7, b: metal ? 2.2 : 0.8, len: 0.02 });
    if (metal) this.glow.add({ x: x + nx * 0.02, y: y + ny * 0.02, z: z + nz * 0.02, l: 0.06, s: 0.14, r: 9, gg: 5, b: 2 });
  }
  blood(x, y, z, dx, dy, dz) { for (let i = 0; i < 7; i++) this.smoke.add({ x, y, z, vx: dx * 1.6 + R(0.7), vy: dy + R(0.6) + 0.3, vz: dz * 1.6 + R(0.7), l: 0.35 + Math.random() * 0.25, s: 0.035, grow: 0.35, drag: 5, g: 2, r: 0.16, gg: 0.012, b: 0.01, a: 0.75 }); const h = this.world.raycast(x, y, z, dx, dy - 0.15, dz, 3); if (h) this.decal(h.x, h.y, h.z, h.nx, h.ny, h.nz, 0.35 + Math.random() * 0.3, 3); }
  tracer(a, dx, dy, dz, vel, dist, hot = 1) { const l = Math.min(4, dist * 0.4); this.streak.add({ x: a.x + dx * l, y: a.y + dy * l, z: a.z + dz * l, vx: dx * vel, vy: dy * vel, vz: dz * vel, l: Math.min(0.5, dist / vel), s: 0.011, r: 10 * hot, gg: 5.5 * hot, b: 2.2 * hot, len: 0.006, tr: 1 }); }
  muzzle(p, dx, dy, dz, big = 1, quiet = false) { this.light.position.set(p.x, p.y, p.z); this.light.intensity = quiet ? 3 : 26 * big; for (let i = 0; i < (quiet ? 1 : 2); i++) this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: dx * 1.8 + R(0.3), vy: dy * 1.8 + 0.35, vz: dz * 1.8 + R(0.3), l: 0.55, s: 0.025, grow: 0.32, drag: 4, r: 0.55, gg: 0.54, b: 0.52, a: 0.13 }); }
  worldFlash(p, s = 0.3) { this.glow.add({ x: p.x, y: p.y, z: p.z, l: 0.045, s, r: 18, gg: 9, b: 3.4 }); }
  casing(p, rx, rz, vy = 2.1) { const c = this.cd[this.ci = (this.ci + 1) % this.cn]; Object.assign(c, { x: p.x, y: p.y, z: p.z, vx: rx * (1.8 + Math.random()), vy: vy + Math.random() * 0.7, vz: rz * (1.8 + Math.random()), a: Math.random() * 6, b: 0, w: 18 + Math.random() * 20, l: 3 }); }
  explode(x, y, z, r = 6) {
    this.boom.position.set(x, y + 1, z); this.boom.intensity = 420; for (let i = 0; i < 12; i++) this.glow.add({ x: x + R(0.5), y: y + 0.4 + Math.random() * 0.8, z: z + R(0.5), vx: R(3.4), vy: 1 + Math.random() * 3, vz: R(3.4), l: 0.22 + Math.random() * 0.3, s: r * 0.09, grow: r * 0.42, drag: 4, r: 11, gg: 4.2, b: 0.9, soft: 1 });
    for (let i = 0; i < 22; i++) { const d = 0.06 + Math.random() * 0.1; this.smoke.add({ x: x + R(0.6), y: y + 0.3 + Math.random(), z: z + R(0.6), vx: R(4), vy: 1.2 + Math.random() * 3.4, vz: R(4), l: 1.3 + Math.random() * 2, s: r * 0.09, grow: r * 0.2, drag: 2.6, g: -0.4, r: d * 1.6, gg: d * 1.5, b: d * 1.45, a: 0.8, spin: R(0.5) }); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; this.smoke.add({ x, y: y + 0.15, z, vx: Math.cos(a) * 7, vy: 0.5, vz: Math.sin(a) * 7, l: 1.1, s: 0.3, grow: 1.4, drag: 4, r: 0.34, gg: 0.32, b: 0.29, a: 0.4 }); } for (let i = 0; i < 28; i++) this.streak.add({ x, y: y + 0.3, z, vx: R(13), vy: 2 + Math.random() * 11, vz: R(13), l: 0.4 + Math.random() * 0.7, s: 0.012, g: 14, r: 13, gg: 5.5, b: 1.4, len: 0.03 });
    const f = this.world.floor(x, y + 0.3, z); if (y - f < 1.5) this.decal(x, f, z, 0, 1, 0, r * 0.55, 2);
  }
  smokeCloud(x, y, z) { this.smokes.push({ x, y, z, t: 0 }); }
  /** True if a smoke cloud blocks the segment a-b (used by bots). */
  smoked(a, b) { for (const s of this.smokes) { if (s.t > 11) continue; const r = Math.min(3.4, s.t * 3), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz, t = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.y + 1 - a.y) * dy + (s.z - a.z) * dz) / l)); if ((a.x + dx * t - s.x) ** 2 + (a.y + dy * t - s.y - 1) ** 2 + (a.z + dz * t - s.z) ** 2 < r * r) return true; } return false; }
  update(dt) {
    this.light.intensity *= Math.exp(-dt * 32); this.boom.intensity *= Math.exp(-dt * 7);
    for (const s of this.smokes) { s.t += dt; s.c = (s.c || 0) - dt; if (s.t < 11 && s.c <= 0) { s.c = s.t < 1.2 ? 0.03 : 0.11; const r = Math.min(2.8, s.t * 3); this.smoke.add({ x: s.x + R(r), y: s.y + 0.2 + Math.random() * 2.1 * Math.min(1, s.t), z: s.z + R(r), vx: R(0.3), vy: 0.12, vz: R(0.3), l: 4.2, s: 0.8, grow: 0.34, r: 0.72, gg: 0.73, b: 0.74, a: 0.72, spin: R(0.25), fadeIn: 0.3 }); } } this.smokes = this.smokes.filter((s) => s.t < 16);
    for (const pool of [this.smoke, this.glow, this.streak]) {
      const st = pool === this.streak, { P, C, Q } = pool; let n = 0;
      for (const p of pool.d) { if (p.l <= 0) continue; p.l -= dt; if (p.l <= 0) continue; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = (p.vy - p.g * dt) * k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (st && !p.tr && p.y < 0.02 && p.vy < 0) { p.y = 0.02; p.vy *= -0.4; } p.s += p.grow * dt * (p.drag ? Math.max(0.25, k) : 1); p.rot += p.spin * dt; const t = p.l / p.L, o = n * 4, al = p.a * Math.min(1, t * (st ? 3 : 1.6)) * (p.fadeIn ? Math.min(1, (p.L - p.l) / p.fadeIn) : 1); P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; P[o + 3] = p.s; C[o] = p.r; C[o + 1] = p.gg; C[o + 2] = p.b; C[o + 3] = al; if (st) { Q[o] = p.vx * p.len; Q[o + 1] = p.vy * p.len; Q[o + 2] = p.vz * p.len; } else { Q[o] = p.rot; Q[o + 1] = (p.rot * 0.37) % 1; Q[o + 2] = p.soft || 0; } n++; }
      pool.g.instanceCount = n; pool.m.visible = n > 0; for (const a of pool.a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    }
    let any = false; this.cd.forEach((c, i) => { if (c.l <= 0) { this.m4.makeScale(0, 0, 0); this.cas.setMatrixAt(i, this.m4); return; } any = true; c.l -= dt; if (!c.rest) { c.vy -= 11 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.w * dt; const f = this.world.floor(c.x, c.y + 0.3, c.z) + 0.008; if (c.y < f) { c.y = f; if (c.vy < -0.8) { c.vy *= -0.35; c.vx *= 0.5; c.vz *= 0.5; this.onCasing?.(c); } else { c.vy = c.vx = c.vz = 0; c.a = Math.PI / 2; } } } this.m4.makeRotationFromEuler(new THREE.Euler(c.a, i, 0)).setPosition(c.x, c.y, c.z); this.cas.setMatrixAt(i, this.m4); }); this.cas.visible = any; this.cas.instanceMatrix.needsUpdate = true;
  }
}
