import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMap } from '../src/game/map.js';
import { Nav } from '../src/game/nav.js';
const M = buildMap(), N = new Nav(M.world, M.bounds);
test('map builds, both teams have spawns', () => { assert.ok(M.spawns.a.length > 12 && M.spawns.b.length > 12 && M.spawns.any.length > 40); let t = 0; for (const k in M.builder.b) t += M.builder.b[k].i.length / 3; console.log('triangles', t, 'boxes', M.world.boxes.length, 'nav', N.nodes.length); });
test('every objective, the catwalk and the upper floor are reachable from both spawns', () => {
  for (const s of [M.spawns.a[5], M.spawns.b[5]]) for (const p of [...M.zones.dom.map((z) => [z.x, 0, z.z]), ...M.zones.hp.map((z) => [z.x, 0, z.z]), [-3, 3.4, -1], [0, 3.3, -25], [-10, 3.3, -30.7]]) {
    const q = N.path(s, { x: p[0], y: p[1], z: p[2] }); assert.ok(q, 'no path to ' + p); const e = q[q.length - 1]; assert.ok(Math.hypot(e.x - p[0], e.z - p[2]) < 2.2 && Math.abs(e.y - p[1]) < 0.7, `ends at ${e.x},${e.y},${e.z} for ${p}`);
  }
});
