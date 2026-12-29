import * as THREE from 'three';
import { buildGun, buildHand, buildForearm } from './guns.js';
import { Spring, clamp, damp, lerp, smooth, easeOut } from '../core/math.js';

// Everything the player feels in their hands: ADS travel, sway, bob, recoil springs, reloads,
// sprint and slide carries. The holder's origin is the grip; the gun model faces -Z inside it.
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
/** Piecewise smooth keyframes: [[t, value], ...] */
const key = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], smooth((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1]; };

const RETICLE = `varying vec2 vP;uniform float uType,uK;void main(){vec2 p=vP;float a=0.;float r=length(p);
 if(uType<.5){a=smoothstep(1.,.45,r/.0011);a+=exp(-r*r/.0000035)*.35;}
 else if(uType<1.5){a=smoothstep(1.,.4,r/.0008);a+=smoothstep(.0006,.0,abs(r-.0072));vec2 q=abs(p);a+=step(.0072,max(q.x,q.y))*step(max(q.x,q.y),.0088)*smoothstep(.0005,.0001,min(q.x,q.y));}
 else{vec2 q=abs(p);a=smoothstep(.00016,.00005,min(q.x,q.y))*step(.0009,max(q.x,q.y))+smoothstep(1.,.5,r/.00028);for(int i=1;i<5;i++){a+=smoothstep(.00014,.00005,abs(p.y+float(i)*.0021))*step(q.x,.0011-.00015*float(i));}}
 if(uType>1.5)a*=step(r,.0195);
 gl_FragColor=vec4((uType>1.5?vec3(.02,.02,.02):vec3(9.,1.1,.5))*1.,clamp(a,0.,1.)*uK);}`;

export class ViewModel {
  constructor(mats) {
    this.mats = mats; this.root = new THREE.Group(); this.holder = new THREE.Group(); this.root.add(this.holder); this.cache = new Map();
    this.s = { px: new Spring(220, 22), py: new Spring(220, 20), pz: new Spring(300, 24), rx: new Spring(260, 19), ry: new Spring(220, 19), rz: new Spring(190, 15), swx: new Spring(120, 15), swy: new Spring(120, 15), dip: new Spring(120, 14) };
    this.fa = [buildForearm(mats, 'camo'), buildForearm(mats, 'camo')]; this.root.add(...this.fa); this.hands = {}; this.bob = 0; this.bobA = 0; this.spr = 0; this.tac = 0; this.sld = 0; this.swap = 1; this.raise = 1; this.mel = -1; this.thr = -1; this.mantle = 0; this.crouch = 0; this.cant = 0; this.t = 0;
    this.muzzle = V(0, 0, 0); this.port = V(0, 0, 0);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uS: { value: 0 } }, vertexShader: 'varying vec2 vP;void main(){vP=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vP;uniform float uK,uS;float h(float n){return fract(sin(n*91.7+uS)*4375.5);}void main(){float r=length(vP)*2.,a=atan(vP.y,vP.x);float s=0.;for(int i=0;i<5;i++){float q=6.2832*(float(i)/5.+h(float(i))*.09);float d=abs(mod(a-q+3.1416,6.2832)-3.1416);s+=smoothstep(.34,0.,d+r*.18)*(.55+h(float(i)+9.)*.5);}float c=exp(-r*r*9.)*1.6+s*smoothstep(1.,.0,r)*.8*exp(-r*1.7);gl_FragColor=vec4(vec3(1.,.55,.2)*c*14.+vec3(1.,.9,.7)*exp(-r*r*40.)*16.,1.)*uK;}` })); this.flash.scale.setScalar(0.2); this.holder.add(this.flash); this.flash.renderOrder = 20;
    this.layers();
  }
  layers() { this.root.traverse((o) => { o.layers.set(1); o.castShadow = false; o.frustumCulled = false; }); }
  setGun(w) {
    const k = w.id + JSON.stringify(w.att); let m = this.cache.get(k);
    if (!m) {
      m = buildGun(w, this.mats); m.group.rotation.y = Math.PI / 2; const o = m.info.optic, i = m.info;
      m.right = this.hand(0.0195, -1); m.right.position.set(-0.017, -0.04, 0); m.right.rotation.set(0, Math.PI - 0.25, -0.22);
      const under = i.vgrip; m.left = this.hand(i.pistol ? 0.027 : under ? 0.018 : 0.025, 1); m.leftBase = V(i.hand[0], i.hand[1], 0);
      // supporting hand: beside the grip on pistols, round a foregrip, or cradling the handguard from below
      m.leftRot = new THREE.Euler(); if (i.pistol) m.leftRot.set(0, Math.PI / 2 + 0.35, -0.15); else if (under) m.leftRot.set(0, Math.PI + 0.3, -0.05); else m.leftRot.setFromRotationMatrix(new THREE.Matrix4().makeRotationX(-0.35).multiply(new THREE.Matrix4().makeBasis(V(0, -1, 0), V(1, 0, 0), V(0, 0, 1))));
      m.group.add(m.right, m.left);
      if (o) { const t = o.type === 'dot' ? 0 : o.type === 'holo' ? 1 : 2, dim = o.w ? [o.w, o.h] : [o.r * 2, o.r * 2]; const gl = new THREE.Mesh(o.w ? new THREE.PlaneGeometry(...dim) : new THREE.CircleGeometry(o.r, 28), new THREE.MeshStandardMaterial({ color: 0x0a1416, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.13 })); gl.position.set(o.x, o.y, 0); gl.rotation.y = -Math.PI / 2; m.group.add(gl); const q = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uType: { value: t }, uK: { value: 1 } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: RETICLE })); q.renderOrder = 15; m.ret = q; m.group.add(q); }
      this.cache.set(k, m);
    }
    if (this.cur) this.holder.remove(this.cur.group); this.cur = m; this.w = w; this.holder.add(m.group); this.swap = 0; this.layers(); this.flash.renderOrder = 20; if (m.ret) m.ret.renderOrder = 15;
  }
  hand(r, side) { return buildHand(this.mats, r, side); }
  fire(w, kick, ads) {
    const k = w.recoil.kick, a = 1 - ads * 0.45, s = this.s, r = () => Math.random() - 0.5;
    s.pz.kick(1.05 * k * (1 - ads * 0.2)); s.rx.kick(2.5 * k * a); s.ry.kick((kick.h * 1.5 + r() * 1.1) * a); s.rz.kick((r() * 5 + Math.sign(kick.h || 1) * 1.1) * k * (0.45 + 0.55 * a)); s.py.kick(0.16 * k * a); s.px.kick(r() * 0.22 * k * a);
    const f = this.flash.material.uniforms; f.uK.value = w.quiet ? 0.12 : 1; f.uS.value = Math.random() * 50; this.boltT = 0; this.flash.scale.setScalar((w.sound === 'shotgun' || w.sound === 'sniper' ? 0.34 : w.sound === 'heavy' ? 0.26 : 0.2) * (0.85 + Math.random() * 0.4) * (1 - ads * 0.35));
  }
  /** s: { ads, sprint, tac, slide, crouch, speed, ground, reload(0-1|-1), empty, dx, dy (look delta), cycle, side, stf, tacStance, vy } */
  update(dt, s, cam) {
    this.t += dt; const m = this.cur, w = this.w, i = m.info, a = smooth(s.ads), S = this.s, ia = 1 - a;
    this.spr = damp(this.spr, s.sprint && !s.tac ? 1 : 0, 11, dt); this.tac = damp(this.tac, s.tac ? 1 : 0, 10, dt); this.sld = damp(this.sld, s.slide ? 1 : 0, 12, dt); this.crouch = damp(this.crouch, s.crouch ? 1 : 0, 10, dt); this.mantle = damp(this.mantle, s.mantle ? 1 : 0, 14, dt); this.cant = damp(this.cant, s.tacStance && s.ads > 0 ? 1 : 0, 13, dt); this.swap = Math.min(1, this.swap + dt / (w.swap * (s.quick ? 0.7 : 1))); this.raise = damp(this.raise, s.lower ? 0 : 1, 14, dt); this.prone = damp(this.prone || 0, s.prone ? 1 : 0, 8, dt);
    // sway: the weapon trails the view, then settles
    S.swx.target = clamp(-s.dx * 0.9, -0.1, 0.1); S.swy.target = clamp(-s.dy * 0.9, -0.08, 0.08); for (const k in S) S[k].step(dt);
    const mv = s.ground ? clamp(s.speed / 7) : 0; this.bobA = damp(this.bobA, mv, 9, dt); this.bob += dt * (s.sprint || s.tac ? 9.6 + this.tac * 2.2 : 7.6) * (s.speed > 0.4 ? clamp(s.speed / 4, 0.55, 1.1) : 0);
    const run = this.spr + this.tac, ba = this.bobA * (1 - a * 0.86) * (1 + run * 1.6), bx = Math.sin(this.bob) * 0.011 * ba, by = -Math.abs(Math.cos(this.bob)) * 0.012 * ba + 0.006 * ba, br = Math.sin(this.bob) * 0.022 * ba;
    const idle = (1 - this.bobA) * (1 - a * 0.7), ix = Math.sin(this.t * 0.9) * 0.0016 * idle, iy = Math.sin(this.t * 1.7) * 0.0022 * idle;
    const eye = w.scope ? 0.15 : i.optic?.type === 'x3' ? 0.165 : i.pistol ? 0.34 : i.optic ? 0.262 : 0.235;
    const hip = i.pistol ? V(0.1, -0.135, -0.36) : V(0.122, -0.15, -0.275), P = this.holder.position, Rr = this.holder.rotation; Rr.order = 'YXZ';
    const arc = Math.sin(a * Math.PI); // the gun swings through a small arc instead of a straight line
    P.set(lerp(hip.x, 0, a) + bx + ix - arc * 0.004, lerp(hip.y, -i.sight, a) + by + iy - arc * 0.012, lerp(hip.z, -eye, a));
    let rx = 0.012 * ia + iy * 1.5, ry = 0.03 * ia + br * 0.6 + ix * 2, rz = -0.03 * ia + br + arc * 0.07;
    // carries
    const L = this.spr * ia, T = this.tac * ia, D = this.sld * ia; P.x += -0.05 * L + 0.02 * T - 0.02 * D; P.y += -0.035 * L - 0.02 * T + 0.0 * D; P.z += 0.05 * L + 0.09 * T; rx += -0.32 * L + 1.0 * T + 0.06 * D; ry += 0.72 * L + 0.16 * T + 0.06 * D; rz += 0.24 * L - 0.1 * T + 0.34 * D;
    P.y -= 0.012 * this.crouch * ia; rz += 0.05 * this.crouch * ia + 0.1 * this.prone * ia; P.y -= 0.34 * this.mantle; rx -= 0.9 * this.mantle;
    if (this.cant > 0.001) { rz += 0.62 * this.cant * a; P.x += 0.05 * this.cant * a; P.y += -0.05 * this.cant * a; P.z += -0.04 * this.cant; }
    // draw / holster / lower
    const sw = 1 - easeOut(this.swap), lo = 1 - this.raise; P.y -= 0.24 * sw + 0.22 * lo; P.z += 0.05 * sw; rx -= 0.95 * sw + 0.6 * lo; rz += 0.45 * sw; ry += 0.3 * sw;
    // springs
    const sk = 1 - a * 0.55; P.x += S.px.x * sk + S.swx.x * 0.16 * (1 - a * 0.82); P.y += S.py.x * sk + S.swy.x * -0.13 * (1 - a * 0.82) + S.dip.x * (1 - a * 0.6); P.z += S.pz.x * 0.62; rx += S.rx.x * 0.62 * sk - S.dip.x * 1.3 * ia; ry += S.ry.x * sk + S.swx.x * 0.55 * ia; rz += S.rz.x * 0.42 - S.swx.x * 0.8 * (1 - a * 0.7);
    if (!s.ground) { rx += clamp(s.vy * 0.012, -0.08, 0.06) * ia; P.y += clamp(-s.vy * 0.0025, -0.012, 0.02) * ia; }

    // --- reload choreography, in weapon space (x fwd, y up, z right) ---
    const lh = m.leftBase.clone(); let lr = 0, magX = 0, magY = 0, magR = 0, magV = true, bolt = 0; const t = s.reload, mg = i.magAt;
    m.left.visible = true;
    if (t >= 0 && !w.shell && w.mode !== 'none') {
      const e = s.empty, q = e ? t / 0.74 : t; // empty reloads append a bolt release
      const g = key(q, [[0, 0], [0.16, 1], [0.8, 1], [1, 0]]); P.x -= 0.03 * g; P.y += 0.045 * g; rx += (0.2 + Math.sin(q * 9) * 0.02) * g; rz += (i.pistol ? -0.25 : -0.52) * g; ry += 0.16 * g;
      const mt = V(mg[0], mg[1] - 0.02, -0.002), away = V(mg[0] - 0.1, mg[1] - 0.34, -0.12); const k = key(q, [[0.02, 0], [0.2, 1], [0.3, 1], [0.44, 2], [0.62, 1.08], [0.68, 1], [0.76, 1], [1, 0]]); k <= 1 ? lh.lerpVectors(m.leftBase, mt, k) : lh.lerpVectors(mt, away, k - 1); lr = clamp(k) ;
      if (q > 0.24 && q < 0.68) { const u = Math.max(0, k - 1); magX = -0.1 * u; magY = -0.34 * u; magR = -0.7 * u; } const bump = Math.exp(-(((q - 0.67) / 0.025) ** 2)) + 0.6 * Math.exp(-(((q - 0.25) / 0.03) ** 2)); P.y += 0.012 * bump; rx += 0.05 * bump; rz += 0.05 * bump;
      if (e && t > 0.7) { const u = key(t, [[0.7, 0], [0.8, 1], [0.86, 1], [0.92, 0]]); bolt = -0.05 * u; if (!i.pistol) { lh.lerp(V(0.0, 0.05, -0.05), key(t, [[0.68, 0], [0.78, 1], [0.88, 1], [1, 0]])); } rz += 0.3 * u; const c = Math.exp(-(((t - 0.89) / 0.02) ** 2)); P.z += 0.012 * c; rx += 0.03 * c; } else if (e) bolt = i.pistol ? -0.03 : 0;
      if (w.mode === 'bolt') bolt = 0;
    } else if (t >= 0 && w.shell) { this.shellP = damp(this.shellP || 0, 1, 12, dt); const k = key(t, [[0, 0], [0.3, 1], [0.58, 2], [0.8, 0.6], [1, 0]]); const inn = V(0.07, -0.035, 0), pouch = V(-0.02, -0.26, -0.1); lh.copy(k > 1 ? V(0, 0, 0).lerpVectors(pouch, inn, k - 1) : V(0, 0, 0).lerpVectors(inn, pouch, k)); magX = lh.x - 0.08; magY = lh.y + 0.035; const b = Math.exp(-(((t - 0.58) / 0.06) ** 2)); P.y += 0.012 * b; rx += 0.05 * b; lr = 0.6; magV = t > 0.25 && t < 0.62; } else { this.shellP = damp(this.shellP || 0, 0, 10, dt); if (w.shell) magV = false; }
    if (this.shellP > 0.01) { rz -= 0.62 * this.shellP; rx += 0.22 * this.shellP; P.y += 0.05 * this.shellP; P.x -= 0.02 * this.shellP; }
    // action cycling
    this.boltT = (this.boltT ?? 9) + dt; if (w.mode === 'auto' || w.mode === 'semi') { const u = this.boltT / 0.06; if (u < 1) bolt = -(i.pistol ? 0.032 : 0.05) * Math.sin(u * Math.PI); if (i.pistol && s.ammo === 0 && t < 0) bolt = -0.03; }
    if (w.mode === 'pump') { const u = this.boltT; const k = key(u, [[0.14, 0], [0.27, 1], [0.33, 1], [0.47, 0]]); bolt = -0.075 * k; lh.x += -0.075 * k; rx += 0.05 * k; rz += 0.06 * Math.sin(clamp((u - 0.1) / 0.4) * Math.PI); }
    let rh = null; if (w.mode === 'bolt') { const u = this.boltT - 0.22, k = key(u, [[0, 0], [0.14, 1], [0.3, 2], [0.44, 2], [0.62, 1], [0.76, 0]]); if (u > 0 && u < 0.8) { rh = clamp(k); bolt = -0.075 * Math.max(0, k - 1); rz += 0.16 * rh; rx += 0.05 * rh; P.y -= 0.018 * rh; P.x -= 0.01 * rh; m.bolt.rotation.x = -1.0 * rh; } else m.bolt.rotation.x = 0; this.cycling = u > 0 && u < 0.78; } else this.cycling = false;
    // melee and throws
    if (this.mel >= 0) { this.mel += dt / 0.42; const k = this.mel; if (k > 1) this.mel = -1; else { const u = key(k, [[0, 0], [0.22, 1], [0.5, 0.75], [1, 0]]); P.z -= 0.2 * u; P.x -= 0.13 * u; ry += 1.0 * u; rz += 0.75 * u; rx += 0.15 * u; } }
    let throwPose = 0; if (this.thr >= 0) { this.thr += dt; throwPose = this.thr < 0.12 ? this.thr / 0.12 : 1; if (this.release != null) { this.release += dt / 0.3; if (this.release > 1) { this.thr = -1; this.release = null; } } }
    if (throwPose) { P.x += 0.05 * throwPose; P.y -= 0.03 * throwPose; rz -= 0.18 * throwPose; rx += 0.1 * throwPose; }
    if (T > 0.3 && t < 0) { lh.lerp(V(-0.12, -0.32, -0.22 + Math.sin(this.bob) * 0.06), T); }
    Rr.set(rx, ry, rz);
    m.mag.visible = magV; m.mag.position.set(magX, magY, 0); m.mag.rotation.z = magR; m.bolt.position.x = bolt; m.left.position.copy(lh); m.left.rotation.copy(m.leftRot); if (lr) m.left.quaternion.slerp(_q.setFromEuler(_e.set(0, 2.6, 0)), lr); 
    if (rh != null && rh > 0) m.right.position.set(lerp(-0.017, -0.07 + bolt, rh), lerp(-0.04, 0.03, rh), 0.05 * rh); else m.right.position.set(-0.017, -0.04, 0);
    if (throwPose) { const q = this.release ?? 0, wx = this.release == null ? V(-0.02, 0.05, -0.28) : V(0.36 * easeOut(q), 0.1 - 0.3 * q, -0.16); m.left.position.lerp(wx, throwPose * (1 - q * 0.4)); }
    if (m.ret) { const o = i.optic; m.ret.material.uniforms.uK.value = clamp(a * 2.2 - 1.2) * (o.type === 'scope' ? 0 : 1); m.ret.position.set(o.x + 0.001, o.y, 0); m.ret.rotation.set(0, -Math.PI / 2, 0); }
    m.group.visible = !(w.scope && a > 0.93); for (const f of this.fa) f.visible = m.group.visible;
    // flash fades within a frame or two
    const f = this.flash.material.uniforms; f.uK.value = f.uK.value > 0.02 ? f.uK.value * Math.exp(-dt * 46) : 0; this.flash.visible = f.uK.value > 0.01; this.flash.position.set(0, i.muzzle[1], -i.muzzle[0] - 0.03);
    this.root.position.copy(cam.position); this.root.quaternion.copy(cam.quaternion); this.root.updateMatrixWorld(true);
    // forearms run from each wrist to a shoulder-anchored elbow
    [[m.right, V(0.27, -0.46, 0.2), 0], [m.left, V(-0.25, -0.44, 0.08), 1]].forEach(([h, el, n]) => { const p = h.getWorldPosition(_v), fa = this.fa[n]; this.root.worldToLocal(p); _d.subVectors(el, p).normalize(); fa.position.copy(p).addScaledVector(_d, 0.035); _q.setFromUnitVectors(UP, _d); fa.quaternion.copy(_q); });
    this.holder.localToWorld(this.muzzle.set(0, i.muzzle[1], -i.muzzle[0])); this.holder.localToWorld(this.port.set(0.02, i.port[1], -i.port[0]));
    this.root.updateMatrixWorld(true);
  }
}
const _v = V(0, 0, 0), _d = V(0, 0, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
