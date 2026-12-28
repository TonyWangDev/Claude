import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, resolve, ttk, damageAt } from '../src/data/weapons.js';
import { World } from '../src/game/collision.js';
import { Gun } from '../src/game/gun.js';
import { Mover, MOVE } from '../src/game/mover.js';

const flat = () => { const w = new World(); w.add(-60, -1, -60, 60, 0, 60); return w; };
const run = (m, secs, inp, dt = 1 / 120) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...m.update(dt, { x: 0, z: 0, yaw: 0, ...inp }, WEAPONS.halberd.move)); return ev; };

test('time-to-kill sits in the researched windows', () => {
  const t = (id) => ttk(resolve(id));
  assert.ok(t('wisp') >= 230 && t('wisp') <= 300, `smg ${t('wisp')}`);
  assert.ok(t('halberd') >= 230 && t('halberd') <= 330, `ar ${t('halberd')}`);
  assert.ok(t('tarn') >= 200 && t('tarn') <= 340); assert.ok(t('oxbow') < 440);
  assert.equal(t('longcrier'), 0); assert.ok(damageAt(WEAPONS.halberd, 50) < damageAt(WEAPONS.halberd, 5));
});
test('rate of fire is exact at any frame rate', () => {
  for (const fps of [30, 60, 144, 240]) {
    const g = new Gun(resolve('halberd', { mag: 'ext' })); let n = 0; g.reserve = 0;
    for (let i = 0; i < fps * 2; i++) n += g.update(1 / fps, { fire: true }).shots;
    assert.ok(Math.abs(n - 25) <= 1, `${fps} fps -> ${n}`);
  }
});
test('ads takes the listed time; sprint-to-fire delays the first shot', () => {
  const g = new Gun(resolve('halberd')); let t = 0; while (g.ads < 1) { g.update(0.001, { ads: true }); t += 0.001; }
  assert.ok(Math.abs(t - 0.24) < 0.004);
  g.update(0.01, { sprint: true }); t = 0; while (!g.update(0.001, { fire: true }).shots) t += 0.001;
  assert.ok(Math.abs(t - 0.205) < 0.004, `${t}`);
});
test('reload cancelled after the magazine is in keeps the rounds; before does not', () => {
  const g = new Gun(resolve('halberd')); g.ammo = 5; g.startReload();
  for (let i = 0; i < 100; i++) g.update(0.01, {}); g.cancelReload(); assert.equal(g.ammo, 5);
  g.startReload(); for (let i = 0; i < 150; i++) g.update(0.01, {}); g.cancelReload(); assert.equal(g.ammo, 31); assert.equal(g.reserve, 94);
});
test('shotgun loads shell by shell and can be interrupted by firing', () => {
  const g = new Gun(resolve('grist')); g.ammo = 2; g.cool = 0; g.startReload(); for (let i = 0; i < 110; i++) g.update(0.01, {});
  assert.equal(g.ammo, 4); assert.equal(g.update(0.01, { fire: true }).shots, 1);
});
test('sprint, tac-sprint and its limited duration', () => {
  const m = new Mover(flat()); m.reset(0, 0, 0); run(m, 1, { z: 1, sprint: true }); assert.ok(Math.abs(m.speed - 6) < 0.05);
  run(m, 0.5, { z: 1, tac: true }); assert.ok(Math.abs(m.speed - 7.15) < 0.05, `${m.speed}`);
  run(m, 3.5, { z: 1, tac: true }); assert.ok(m.speed < 6.2);
});
test('slide is faster than tac-sprint and can be cancelled early', () => {
  const m = new Mover(flat()); m.reset(0, 0, 50); run(m, 1, { z: 1, tac: true });
  const left = m.tacLeft; run(m, 0.008, { z: 1, tac: true, crouch: true }); assert.ok(m.sliding > 0); run(m, 0.05, { z: 1 }); assert.ok(m.speed > 8);
  run(m, 0.2, { z: 1 }); run(m, 0.008, { z: 1, crouch: true }); assert.equal(m.sliding, 0); assert.equal(m.stance, 'stand');
  assert.ok(m.tacLeft <= left, 'cancel must not refill tac-sprint');
});
test('jump apex is about a metre; steps are climbed; walls stop; ledges are mantled', () => {
  const w = flat(); w.add(-3, 0, -6, 3, 0.4, -4); w.add(-3, 0, -12, 3, 1.4, -10); w.add(-3, 0, -30, 3, 4, -29);
  const m = new Mover(w); m.reset(10, 0, 0); let top = 0; m.update(0.008, { x: 0, z: 0, yaw: 0, jump: true }, WEAPONS.halberd.move);
  for (let i = 0; i < 120; i++) { run(m, 0.008, {}); top = Math.max(top, m.p.y); } assert.ok(top > 0.8 && top < 1.1, `${top}`);
  m.reset(0, 0, -2); run(m, 0.6, { z: 1 }); assert.ok(Math.abs(m.p.y - 0.4) < 0.01);
  m.reset(0, 0, -9); run(m, 0.5, { z: 1 }); assert.ok(m.p.z > -9.7); run(m, 0.9, { z: 1, jump: true }); assert.ok(m.p.y > 1.3 || m.p.z < -10);
  m.reset(0, 0, -28); run(m, 1, { z: 1, tac: true }); assert.ok(m.p.z > -28.7);
});
test('raycast finds the nearest face and its normal', () => {
  const w = flat(); w.add(4, 0, -1, 5, 3, 1); w.add(8, 0, -1, 9, 3, 1); const h = w.raycast(0, 1, 0, 1, 0, 0, 50);
  assert.ok(Math.abs(h.t - 4) < 1e-6 && h.nx === -1 && Math.abs(h.exit - 5) < 1e-6);
  assert.equal(w.raycast(0, 1, 0, 0, 1, 0, 50), null);
});
