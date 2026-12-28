import * as THREE from 'three';
import { bakeTextures } from './gfx/textures.js';
import { shared, surfaceMaterial, waterMaterial } from './gfx/materials.js';
import { makeSky, skyEnvironment, SUN, SUN_COLOR } from './gfx/sky.js';
import { bakeGI } from './gfx/gi.js';
import { Post } from './gfx/post.js';
import { FX } from './gfx/fx.js';
import { ViewModel } from './gfx/viewmodel.js';
import { buildGun } from './gfx/guns.js';
import { buildMap } from './game/map.js';
import { Nav } from './game/nav.js';
import { Game } from './game/game.js';
import { Input } from './core/input.js';
import { Audio } from './audio/audio.js';
import { HUD } from './ui/hud.js';
import { Menu, cfg, save } from './ui/menu.js';
import { clamp, damp } from './core/math.js';

const $ = (s) => document.querySelector(s);
const TIERS = {
  low: { tex: 512, ratio: 1, samples: 2, ao: false, bloom: 4, shadow: 1536, ssr: 0, shafts: 0, pom: false, mblur: 0, sharp: false, every: 2, gi: 24, min: 0.55 },
  medium: { tex: 512, ratio: 1.25, samples: 2, ao: true, aoTaps: 7, bloom: 5, shadow: 2048, ssr: 14, shafts: 0, pom: false, mblur: 0, sharp: true, every: 1, gi: 32, min: 0.6 },
  high: { tex: 1024, ratio: 1.5, samples: 4, ao: true, aoTaps: 11, bloom: 6, shadow: 4096, ssr: 24, shafts: 10, pom: true, mblur: 5, sharp: true, every: 1, gi: 40, min: 0.65 },
  ultra: { tex: 2048, ratio: 2, samples: 4, ao: true, aoTaps: 18, bloom: 7, shadow: 4096, ssr: 40, shafts: 18, pom: true, mblur: 8, sharp: true, every: 1, gi: 48, min: 1 },
};
const params = new URLSearchParams(location.search), mobile = matchMedia('(pointer: coarse)').matches;
if (!cfg.quality) cfg.quality = mobile ? 'low' : 'high'; if (params.get('q') in TIERS) cfg.quality = params.get('q');
const tier = () => TIERS[cfg.quality] || TIERS.high;

const app = { cfg };
async function boot() {
  const step = async (p, t) => { $('#bar i').style.width = p + '%'; $('#status').textContent = t; await new Promise((r) => setTimeout(r, 20)); };
  const canvas = $('#view'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { $('#status').textContent = 'This game needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari.'; return; }
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('#load').classList.remove('done'); $('#status').textContent = 'The graphics device was reset. Reload the page to continue.'; });
  const Q = tier(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, 0.06, 900), gunCam = new THREE.PerspectiveCamera(58, 1, 0.02, 8);
  await step(8, 'Mixing concrete, rust and salt'); const tex = bakeTextures(renderer, Q.tex, Math.min(Q.pom ? 8 : 4, renderer.capabilities.getMaxAnisotropy())); shared.tVar.value = tex.var;
  await step(26, 'Raising the works'); const map = buildMap(), W = (k, p) => surfaceMaterial(tex[k], { world: true, pom: Q.pom && k !== 'salt' }, p), O = (k, o = {}, p) => surfaceMaterial(tex[k], o, p);
  const mats = {}; for (const k of ['concrete', 'plaster', 'block', 'asphalt', 'sand', 'corrugated', 'paint', 'steel', 'wood', 'tile', 'salt', 'fabric']) mats[k] = W(k);
  const glow = (m) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(m, m, m) }); Object.assign(mats, { gunmetal: O('gunmetal'), polymer: O('polymer'), rubber: O('rubber'), gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.1 }), glow: glow(9), glow2: glow(2.4) });
  const CAMO = [['#6f7a78', '#4b5a5c', '#97998c'], ['#8a6a4a', '#5a4032', '#a98f6c']]; const hm = [0, 1].map((i) => surfaceMaterial(tex.fabric, { camo: { scale: 2.4, c: CAMO[i] } }, { metalness: 0 })); mats.cloth0 = hm[0]; mats.cloth1 = hm[1];
  mats.gun3 = O('gunmetal', {}, { metalness: 0.7 }); Object.assign(mats, { nade: new THREE.MeshStandardMaterial({ color: 0x3c4238, roughness: 0.55, metalness: 0.4 }), blade: new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.25, metalness: 0.95 }), tagA: new THREE.MeshStandardMaterial({ color: 0x3fa89d, roughness: 0.35, metalness: 0.7, emissive: 0x2a8f84, emissiveIntensity: 0.9 }), tagB: new THREE.MeshStandardMaterial({ color: 0xc8502c, roughness: 0.35, metalness: 0.7, emissive: 0xc04018, emissiveIntensity: 1 }) });
  const vmats = { gunmetal: O('gunmetal'), polymer: O('polymer'), rubber: O('rubber', { tile: 0.12 }), fabric: O('fabric', { tile: 0.3 }), camo: surfaceMaterial(tex.fabric, { tile: 0.3, camo: { scale: 5.5, c: CAMO[0] } }), wood: O('wood', { tile: 0.7 }, { roughness: 0.7 }), gloss: mats.gloss, glow2: mats.glow2 };
  const world = map.builder.meshes(mats); for (const m of world.children) { m.matrixAutoUpdate = false; if (/glow/.test(m.name)) m.castShadow = false; } scene.add(world);
  { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); const cell = (i, h, f, t, col) => { x.fillStyle = col || '#e4dfd0'; x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 512, i + h / 2, i ? 690 : 960); }; await document.fonts.load('700 100px Saira').catch(() => {}); cell(0, 180, '700 150px Saira', 'CINDER QUAY SALT WORKS'); cell(180, 170, '700 130px Saira', 'CONTROL HOUSE', '#3b2d28'); cell(350, 170, '700 130px Saira', 'PUMP HOUSE EAST', '#2b2e2f'); cell(520, 170, '700 130px Saira', 'PUMP HOUSE WEST', '#2b2e2f'); x.fillStyle = '#d9a43c'; x.font = '700 300px Saira'; x.fillText('1', 256, 860); x.fillText('2', 768, 860); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { x.globalAlpha = Math.random() * 0.7; x.fillRect(Math.random() * 1024, Math.random() * 1024, Math.random() * 7, Math.random() * 3); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const R = { works: [0, 0, 1024, 180], control: [140, 180, 744, 170], pumpB: [120, 350, 784, 170], pumpA: [120, 520, 784, 170], one: [106, 710, 300, 300], two: [618, 710, 300, 300] }, m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }); for (const s of map.signs) { const r = R[s.id], g = new THREE.PlaneGeometry(s.w, s.h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (r[0] + u.getX(i) * r[2]) / 1024, 1 - (r[1] + (1 - u.getY(i)) * r[3]) / 1024); const q = new THREE.Mesh(g, m); q.position.set(s.x, s.y, s.z); q.rotation.y = s.ry; q.receiveShadow = true; scene.add(q); } for (const [gx, gy, gz] of map.glows) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.27), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.9, 0.8) })); q.position.set(gx, gy, gz); scene.add(q); } }
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 500, 1, 1), waterMaterial()); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.25, 33.5 + 250); scene.add(sea);
  { const g = new THREE.PlaneGeometry(900, 160, 180, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 80, r = Math.abs(Math.sin(x * 0.013 + 2)) * 0.5 + Math.abs(Math.sin(x * 0.031 + y * 0.03)) * 0.3 + Math.abs(Math.sin(x * 0.083 + y * 0.05)) * 0.13; p.setXYZ(i, x, Math.max(-1, Math.sin(Math.min(1, y / 110) * 1.57) * 62 * r - 1), -150 - y); } g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2b2a2b, roughness: 0.95 })); scene.add(m); }
  scene.add(makeSky()); scene.environment = skyEnvironment(renderer); scene.environmentIntensity = 0.62;
  const sun = new THREE.DirectionalLight(SUN_COLOR, 4.6); sun.layers.enable(1); sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 1.6; sun.target.position.set(0, 0, 0); sun.position.copy(SUN).multiplyScalar(90); scene.add(sun, sun.target);
  { const c = sun.shadow.camera; c.position.copy(sun.position); c.lookAt(0, 0, 0); c.updateMatrixWorld(true); const inv = c.matrixWorld.clone().invert(), v = new THREE.Vector3(), b = new THREE.Box3(); for (const x of [-46, 46]) for (const y of [-1, 9]) for (const z of [-34, 35]) b.expandByPoint(v.set(x, y, z).applyMatrix4(inv)); c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = 5; c.far = 190; c.updateProjectionMatrix(); }
  await step(44, 'Tracing the evening light'); const light = bakeGI(map.world, map.bounds, map.lamps, mobile ? 2 : 1.5, Q.gi);
  await step(62, 'Walking the lanes'); const nav = new Nav(map.world, map.bounds);
  await step(72, 'Loading weapons'); const fx = new FX(scene, map.world), vm = new ViewModel(vmats); scene.add(vm.root); const post = new Post(renderer, scene, camera, gunCam, { ...Q }); post.shadowTick = true;
  const audio = new Audio(); audio.vol = cfg.vol; const hud = new HUD(map), input = new Input(canvas, $('#hud')); const cam3 = new THREE.Vector3(0, 3, 0);
  const game = new Game({ map, nav, scene, mats, fx, vm, post, audio, ui: hud, input, camera, gunCam, cam3 }); game.onXP = (n) => { cfg.xp += n; }; fx.onCasing = (c) => game.sfx('casing', { x: c.x, y: c.y, z: c.z, vol: 0.18, range: 8, near: true });
  Object.assign(app, { game, audio, renderer, scene, camera, gunCam, post, vm, fx, input, hud, map, light, THREE, sun }); if (input.touch) document.documentElement.classList.add('touch'); window.ashline = app;

  let scale = 1, state = 'menu'; const resize = () => { const w = innerWidth, h = innerHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, tier().ratio) * scale); renderer.setSize(w, h, false); camera.aspect = gunCam.aspect = w / h; camera.updateProjectionMatrix(); gunCam.updateProjectionMatrix(); post.build(); hud.resize(); }; app.resize = resize; addEventListener('resize', () => { clearTimeout(app.rt); app.rt = setTimeout(resize, 120); });
  const pv = new THREE.Group(); pv.visible = false; scene.add(pv); const pc = new Map();
  Object.assign(app, {
    preview(w) { pv.clear(); pv.visible = !!w; if (!w) return; const k = w.id + JSON.stringify(w.att); if (!pc.has(k)) { const g = buildGun(w, vmats); g.group.traverse((o) => { o.layers.set(1); o.castShadow = false; o.frustumCulled = false; }); g.group.position.set(-g.info.muz * 0.3, -0.02, 0); pc.set(k, g.group); } pv.add(pc.get(k)); },
    apply(k) { if (k === 'vol') audio.setVolume(cfg.vol); if (k === 'quality') { Object.assign(post.q, tier()); shared.uPom.value = tier().pom ? 1 : 0; sun.shadow.mapSize.set(tier().shadow, tier().shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; scale = 1; resize(); } },
    play() { audio.init(); menu.close(); game.start(cfg); game.ended = false; state = 'play'; input.enabled = true; input.lock(); if (input.touch) { document.documentElement.requestFullscreen?.()?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } },
    pause() { if (state !== 'play' || game.over) return; state = 'pause'; input.enabled = false; input.clear(); document.exitPointerLock?.(); $('#hud').classList.add('off'); menu.open('pause'); }, resume() { menu.close(); $('#hud').classList.remove('off'); state = 'play'; input.enabled = true; input.clear(); input.lock(); },
    quit() { state = 'menu'; game.ended = true; game.mode = null; game.reset(); post.fx.damage = post.fx.flash = post.fx.stun = post.fx.thermal = post.fx.ads = 0; audio.setMuffle(20000); input.enabled = false; document.exitPointerLock?.(); $('#hud').classList.add('off'); $('#board').classList.add('off'); save(); menu.open('main'); },
  }); const menu = (app.menu = new Menu(app)); input.onUnlock = () => app.pause(); input.onNoLock = () => hud.hint('Mouse capture is unavailable here, so move the mouse to look; press P to pause'); addEventListener('keydown', (e) => { if ((e.code === 'Escape' && !input.locked) || e.code === 'KeyP') { if (state === 'play') app.pause(); } }); $('#tpause').addEventListener('click', () => app.pause()); $('#streaks').addEventListener('pointerdown', (e) => { const s = e.target.closest('[data-s]'); if (s) input.press('s' + (+s.dataset.s + 1)); }); document.addEventListener('visibilitychange', () => { if (document.hidden) app.pause(); });

  await step(84, 'Checking the sights'); resize(); vm.setGun((await import('./data/weapons.js')).resolve('halberd', cfg.classes[0].att)); camera.position.set(-20, 5, 12); camera.lookAt(0, 2, 0); camera.updateMatrixWorld(true); gunCam.position.copy(camera.position); gunCam.updateMatrixWorld(true); vm.root.visible = false; post.render(sun);
  let last = performance.now(), fps = 60, frame = 0, slow = 0; app.fps = () => fps;
  const tick = (dt) => {
    frame++; shared.uTime.value += dt;
    if (state === 'play') { game.update(dt); if (game.mode && game.over && game.overT > 7.5) { app.quit(); return; } if (game.mode) hud.update(game, dt); }
    if (state === 'menu') { const t = shared.uTime.value * 0.035; camera.position.set(Math.cos(t + 2.2) * 27 - 4, 5.2 + Math.sin(t * 1.7), Math.sin(t + 2.2) * 14 + 13); if (menu.view === 'loadout') camera.position.set(-22, 1.7, 8.6); camera.lookAt(menu.view === 'loadout' ? 0 : 4, 2.4, menu.view === 'loadout' ? 6 : -6); if (camera.fov !== 58) { camera.fov = 58; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(true); gunCam.fov = 40; gunCam.position.copy(camera.position); gunCam.quaternion.copy(camera.quaternion); gunCam.updateMatrixWorld(true); cam3.copy(camera.position); }
    if (pv.visible) { const narrow = innerWidth < 760; pv.position.copy(camera.position).add(new THREE.Vector3(narrow ? 0 : 0.37, narrow ? 0.3 : 0.02, -1.35).applyQuaternion(camera.quaternion)); pv.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, Math.sin(shared.uTime.value * 0.45) * 0.55 + 0.1, 0))); gunCam.fov = 40; gunCam.position.copy(camera.position); gunCam.quaternion.copy(camera.quaternion); gunCam.updateMatrixWorld(true); }
    if (state !== 'pause') fx.update(dt); const l = light(camera.position.x, camera.position.y, camera.position.z), lum = l.sky * 0.75 + l.lum * 1.6; app.ex = damp(app.ex ?? 1, clamp(0.92 / (0.34 + lum * 0.72), 0.8, 2.1), 2.4, dt); post.fx.exposure = app.ex; audio.listener(camera.position.x, camera.position.y, camera.position.z, state === 'play' ? game.cam.yaw : 0, l.sky);
    vm.root.visible = state !== 'menu' && !!game.mode && (game.me.alive ? !game.remoteView : !!game.replay) && !game.scoped && !pv.visible; post.shadowTick = frame % tier().every === 0; if (app.skip) return; renderer.info.reset(); post.render(sun);
  };
  app.tick = tick;
  const loop = (now) => {
    requestAnimationFrame(loop); if (app.manual) { last = now; return; } const raw = (now - last) / 1000; last = now; const dt = Math.min(0.05, raw); if (raw <= 0) return; fps += (1 / raw - fps) * 0.05; tick(dt);
    // dynamic resolution: give up pixels before frames
    if (raw < 0.25 && frame > 90) { slow = fps < 50 ? slow + raw : fps > 58.5 ? slow - raw * 0.35 : 0; if (slow > 1.4 && scale > tier().min) { scale = Math.max(tier().min, scale * 0.86); slow = 0; resize(); } if (slow > 3.5 && scale <= tier().min && cfg.quality !== 'low') { const o = Object.keys(TIERS); cfg.quality = o[o.indexOf(cfg.quality) - 1]; app.apply('quality'); slow = 0; } if (slow < -6 && scale < 1) { scale = Math.min(1, scale * 1.1); slow = 0; resize(); } }
  };
  await step(100, 'Ready'); menu.open('main'); $('#load').classList.add('done'); setTimeout(() => $('#load').classList.add('off'), 800); app.ready = true; requestAnimationFrame(loop);
}
boot().catch((e) => { console.error(e); $('#status').textContent = 'Something went wrong while loading: ' + e.message; });
