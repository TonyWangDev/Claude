import * as THREE from 'three';
import { Builder } from './builder.js';

// Original weapon designs, modelled in code. Working frame: +X muzzle, +Y up, +Z right side.
// Origin sits where the web of the firing hand meets the grip.
const DK = '#54575a', BLK = '#2c2e30', TAN = '#8f7a58', GRN = '#5b6350', RED = '#a33d2a', STL = '#8f9396', WOOD = '#d6b48a';

function kit(remap) {
  const parts = { body: new Builder(), mag: new Builder(), bolt: new Builder() }; let b = parts.body;
  const K = (k) => (remap ? remap : k);
  const g = {
    parts, on(p) { b = parts[p]; return g; }, c(c) { b.color(c); return g; },
    prism(k, pts, w, bev = 0.0018, holes) { b.prism(K(k), pts, w, bev, holes); return g; },
    box(k, x0, y0, x1, y1, w, z = 0, bev = 0.002) { b.at(0, 0, 0); b.box(K(k), x0, y0, z - w / 2, x1, y1, z + w / 2, bev); b.pop(); return g; },
    rod(k, x0, x1, y, r, z = 0, seg = 18, r2 = r, bev = 0.0015) { b.rod(K(k), [x0, y, z], [x1, y, z], r, seg, bev, r2); return g; },
    tube(k, x0, x1, y, r, ri, z = 0, seg = 24) { b.push(new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x0, y, z)); const L = x1 - x0; b.lathe(K(k), [[ri, 0], [r, 0], [r, L], [ri, L], [ri, 0]], seg); b.pop(); return g; },
    pin(x, y, w, r = 0.0032) { b.color(STL).rod(K('gunmetal'), [x, y, -w / 2 - 0.0008], [x, y, w / 2 + 0.0008], r, 10, 0.0006); return g; },
    rail(x0, x1, y, w = 0.021) { b.color(BLK); g.box('gunmetal', x0, y, x1, y + 0.004, w * 0.8, 0, 0.0005); for (let x = x0; x < x1 - 0.004; x += 0.01) g.box('gunmetal', x, y + 0.004, x + 0.0055, y + 0.0085, w, 0, 0.0006); return g; },
    slots(x0, x1, n, y, h, w) { b.color('#0c0d0e'); const s = (x1 - x0) / n; for (let i = 0; i < n; i++) g.prism('polymer', [[x0 + i * s + 0.004, y], [x0 + (i + 1) * s - 0.006, y], [x0 + (i + 1) * s - 0.001, y + h], [x0 + i * s + 0.009, y + h]], w, 0.0003); return g; },
    grip(c = BLK, lean = 0.028, len = 0.095) { b.color(c); g.prism('polymer', [[0.018, 0], [0.012, -0.03], [0.005, -0.055], [-0.004 - lean * 0.5, -len], [-0.046 - lean, -len + 0.004], [-0.038 - lean * 0.4, -0.05], [-0.03, -0.012], [-0.036, 0]], 0.03, 0.006); b.color('#1c1d1e'); for (let i = 0; i < 6; i++) g.box('rubber', -0.035 - lean * 0.1 * i, -0.032 - i * 0.009, -0.004 - lean * 0.08 * i, -0.027 - i * 0.009, 0.0322, 0, 0.0008); return g; },
    trigger(x = 0.03) { b.color(DK); g.prism('gunmetal', [[x - 0.012, 0], [x + 0.036, 0], [x + 0.036, -0.026], [x + 0.03, -0.032], [x - 0.008, -0.032], [x - 0.016, -0.02]], 0.012, 0.001, [[[x - 0.009, -0.003], [x - 0.011, -0.02], [x - 0.005, -0.028], [x + 0.028, -0.028], [x + 0.032, -0.024], [x + 0.032, -0.003]]]); b.color(STL); g.prism('gunmetal', [[x + 0.006, 0], [x + 0.013, 0], [x + 0.008, -0.012], [x + 0.012, -0.022], [x + 0.006, -0.02], [x + 0.001, -0.011]], 0.006, 0.0008); return g; },
    irons(xr, xf, y, h = 0.026) { b.color(BLK); g.box('gunmetal', xr - 0.008, y, xr + 0.008, y + h * 0.35, 0.02); b.at(0, 0, 0); for (const s of [-1, 1]) g.prism('gunmetal', [[xr - 0.005, y], [xr + 0.005, y], [xr + 0.003, y + h + 0.004], [xr - 0.003, y + h + 0.004]], 0.0022, 0.0004), b.box(K('gunmetal'), xr - 0.004, y, s * 0.0088 - 0.0011, xr + 0.004, y + h + 0.004, s * 0.0088 + 0.0011, 0.0005); b.pop(); b.push(new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(xr, y + h, 0)); b.lathe(K('gunmetal'), [[0.0028, -0.0012], [0.0052, -0.0012], [0.0052, 0.0012], [0.0028, 0.0012], [0.0028, -0.0012]], 24); b.pop(); g.box('gunmetal', xf - 0.007, y, xf + 0.007, y + h * 0.4, 0.016); b.at(0, 0, 0); for (const s of [-1, 1]) b.box(K('gunmetal'), xf - 0.004, y + 0.004, s * 0.0085 - 0.0011, xf + 0.004, y + h + 0.005, s * 0.0085 + 0.0011, 0.0005); b.pop(); b.color('#d9d6cc').rod(K('glow2'), [xf, y, 0], [xf, y + h, 0], 0.0011, 8, 0.0002); return y + h; },
    curveMag(x, y, len, w, d, curve, c, ribs = 5) { g.on('mag'); b.color(c); const L = [], Rr = []; const n = 8; for (let i = 0; i <= n; i++) { const t = i / n, cx = x + curve * t * t, cy = y - len * t; L.push([cx - d / 2, cy + curve * t * 0.15]); Rr.push([cx + d / 2, cy + curve * t * 0.45]); } g.prism('polymer', [...L, ...Rr.reverse()], w, 0.003); b.color(BLK); for (let i = 1; i <= ribs; i++) { const t = (i + 0.6) / (ribs + 1.6), cx = x + curve * t * t; g.box('polymer', cx - d * 0.38, y - len * t - 0.0025, cx + d * 0.38, y - len * t + 0.0025, w + 0.0025, 0, 0.0008); } const e = x + curve; g.box('polymer', e - d / 2 - 0.004, y - len - 0.004, e + d / 2 + 0.005, y - len + 0.01 + curve * 0.1, w + 0.004, 0, 0.002); return g.on('body'); },
  };
  return g;
}

const D = {
  halberd(g, a) {
    g.c(DK).prism('gunmetal', [[-0.06, 0.002], [0.06, 0.002], [0.066, -0.028], [0.14, -0.022], [0.146, 0.012], [0.2, 0.018], [0.2, 0.062], [0.02, 0.066], [-0.075, 0.06], [-0.085, 0.03]], 0.036, 0.003);
    g.c('#4a4d50').prism('gunmetal', [[-0.07, 0.034], [0.196, 0.036], [0.196, 0.06], [-0.066, 0.058]], 0.039, 0.0015); g.pin(0.05, 0.012, 0.036).pin(-0.045, 0.014, 0.036).pin(0.12, -0.004, 0.036);
    g.c('#17181a').box('gunmetal', 0.045, 0.036, 0.115, 0.054, 0.0398, 0, 0.001); g.on('bolt').c(STL).box('gunmetal', 0.048, 0.039, 0.112, 0.051, 0.0402, 0, 0.001); g.box('gunmetal', -0.045, 0.043, -0.02, 0.05, 0.062, 0.0, 0.002).on('body');
    // skeletal handguard with canted vents
    g.c(BLK).prism('gunmetal', [[0.2, 0.014], [0.41, 0.022], [0.43, 0.034], [0.43, 0.062], [0.2, 0.062]], 0.04, 0.004).slots(0.215, 0.41, 7, 0.031, 0.02, 0.0406); g.c(RED).box('polymer', 0.2, 0.0135, 0.206, 0.0625, 0.0408, 0, 0.001);
    g.c(STL).rod('gunmetal', 0.42, 0.535, 0.044, 0.0088); g.c(BLK).box('gunmetal', 0.44, 0.034, 0.462, 0.058, 0.024); g.rail(-0.06, 0.42, 0.062);
    g.curveMag(0.103, -0.02, 0.17 * a.magLen, 0.022, 0.058, 0.045 * a.magLen, '#3a3d3f');
    g.grip().trigger();
    g.c(BLK).rod('gunmetal', -0.2, -0.07, 0.036, 0.0145).prism('polymer', [[-0.285, 0.056], [-0.17, 0.054], [-0.155, 0.02], [-0.2, 0.008], [-0.262, -0.052], [-0.285, -0.056]], 0.034, 0.005, [[[-0.262, 0.004], [-0.21, 0.008], [-0.255, -0.03]]]); g.c('#1a1b1c').box('rubber', -0.295, -0.058, -0.284, 0.058, 0.036, 0, 0.003);
    return { bore: 0.044, muz: 0.535, rail: [0.0705, 0.05], irons: [-0.02, 0.38], hand: [0.31, 0.03], under: [0.3, 0.02], port: [0.08, 0.045], magAt: [0.103, -0.08] };
  },
  tarn(g, a) {
    g.c(STL).prism('gunmetal', [[-0.085, 0.004], [0.055, 0.0], [0.07, -0.018], [0.15, -0.018], [0.155, 0.008], [0.23, 0.014], [0.23, 0.056], [0.21, 0.066], [-0.07, 0.066], [-0.1, 0.04]], 0.042, 0.0045); g.pin(0.02, 0.012, 0.042).pin(0.19, 0.03, 0.042);
    g.c('#141516').box('gunmetal', 0.06, 0.04, 0.14, 0.058, 0.0436, 0, 0.001); g.on('bolt').c('#b9bcbe').box('gunmetal', 0.063, 0.042, 0.137, 0.056, 0.0442, 0, 0.001).rod('gunmetal', 0.12, 0.128, 0.05, 0.005, 0.032).on('body');
    g.c(WOOD).prism('wood', [[0.23, 0.0], [0.45, 0.012], [0.46, 0.024], [0.46, 0.05], [0.23, 0.052]], 0.046, 0.008); g.c(BLK).slots(0.25, 0.44, 5, 0.03, 0.012, 0.0466); g.c(DK).rod('gunmetal', 0.23, 0.5, 0.062, 0.009);
    g.c(DK).rod('gunmetal', 0.45, 0.62, 0.044, 0.0095).box('gunmetal', 0.49, 0.03, 0.51, 0.072, 0.026).rail(-0.06, 0.21, 0.066);
    g.curveMag(0.11, -0.016, 0.135 * a.magLen, 0.027, 0.075, 0.018, '#6d7072', 3); g.grip('#7a5a3a', 0.02).trigger();
    g.c(WOOD).prism('wood', [[-0.33, 0.05], [-0.09, 0.048], [-0.088, 0.008], [-0.16, 0.0], [-0.3, -0.055], [-0.33, -0.062]], 0.038, 0.009); g.c('#222').box('rubber', -0.345, -0.064, -0.328, 0.052, 0.04, 0, 0.004);
    return { bore: 0.044, muz: 0.62, rail: [0.0745, 0.04], irons: [-0.03, 0.5], ih: 0.03, hand: [0.34, 0.022], under: [0.33, 0.006], port: [0.1, 0.05], magAt: [0.11, -0.07] };
  },
  wisp(g, a) {
    g.c(GRN).prism('polymer', [[-0.05, 0.0], [0.05, 0.0], [0.056, -0.02], [0.108, -0.02], [0.114, 0.006], [0.2, 0.01], [0.215, 0.024], [0.215, 0.05], [0.19, 0.058], [-0.06, 0.058], [-0.08, 0.03]], 0.036, 0.006); g.c(BLK).box('gunmetal', -0.07, 0.046, 0.2, 0.062, 0.03, 0, 0.003).slots(0.125, 0.205, 4, 0.024, 0.014, 0.0366); g.pin(0.02, 0.014, 0.036).pin(0.12, 0.012, 0.036);
    g.on('bolt').c(STL).box('gunmetal', 0.045, 0.036, 0.095, 0.047, 0.0374, 0, 0.001).rod('gunmetal', 0.13, 0.137, 0.055, 0.0045, -0.024).on('body');
    g.c(DK).rod('gunmetal', 0.21, 0.265, 0.036, 0.0085); g.rail(-0.05, 0.19, 0.062);
    g.curveMag(0.081, -0.018, 0.165 * a.magLen, 0.02, 0.036, 0.012, '#33363a', 6); g.grip(GRN, 0.022, 0.09).trigger(0.028);
    g.c(STL).box('gunmetal', -0.21, 0.036, -0.06, 0.044, 0.006, 0.016).box('gunmetal', -0.21, 0.036, -0.06, 0.044, 0.006, -0.016); g.c(BLK).prism('polymer', [[-0.23, 0.052], [-0.2, 0.052], [-0.2, 0.03], [-0.212, -0.05], [-0.23, -0.05]], 0.036, 0.004);
    return { bore: 0.036, muz: 0.265, rail: [0.0705, 0.04], irons: [-0.02, 0.17], ih: 0.024, hand: [0.165, 0.016], under: [0.165, 0.008], port: [0.07, 0.042], magAt: [0.081, -0.08] };
  },
  oxbow(g, a) {
    g.c(DK).prism('gunmetal', [[-0.1, 0.0], [0.06, 0.0], [0.07, -0.014], [0.19, -0.014], [0.2, 0.006], [0.25, 0.01], [0.25, 0.062], [0.2, 0.075], [-0.06, 0.075], [-0.115, 0.05]], 0.052, 0.005); g.c('#45484a').prism('gunmetal', [[-0.05, 0.066], [0.2, 0.066], [0.19, 0.086], [-0.03, 0.086]], 0.054, 0.004); g.pin(0.02, 0.02, 0.052).pin(0.21, 0.04, 0.052);
    g.on('bolt').c(STL).box('gunmetal', 0.04, 0.03, 0.12, 0.042, 0.0535, 0, 0.001).rod('gunmetal', 0.05, 0.062, 0.036, 0.006, 0.036).on('body');
    g.c(BLK).prism('polymer', [[0.25, 0.0], [0.45, 0.012], [0.45, 0.05], [0.25, 0.056]], 0.05, 0.007).slots(0.27, 0.44, 4, 0.024, 0.016, 0.0508); g.c(DK).rod('gunmetal', 0.25, 0.68, 0.052, 0.0125); for (let i = 0; i < 8; i++) g.rod('gunmetal', 0.47 + i * 0.016, 0.477 + i * 0.016, 0.052, 0.0165);
    g.c('#777').rod('gunmetal', 0.32, 0.6, 0.074, 0.007).box('gunmetal', 0.59, 0.04, 0.61, 0.08, 0.02).rail(-0.02, 0.19, 0.086);
    for (const s of [-1, 1]) { g.c(DK); g.parts.body.rod(g.k || 'gunmetal', [0.6, 0.036, s * 0.012], [0.44, 0.0, s * 0.022], 0.006, 8); }
    g.on('mag').c(GRN).prism('polymer', [[0.075, -0.014], [0.185, -0.014], [0.2, -0.05], [0.196, -0.125 * a.magLen], [0.18, -0.14 * a.magLen], [0.08, -0.14 * a.magLen], [0.062, -0.12 * a.magLen], [0.06, -0.05]], 0.085, 0.01).c('#b98a35'); for (let i = 0; i < 5; i++) g.rod('gunmetal', 0.105, 0.16, -0.008 + i * 0.011, 0.0052, -0.036 + i * 0.002, 8); g.on('body');
    g.grip(BLK, 0.025).trigger(); g.c(BLK).prism('polymer', [[-0.34, 0.066], [-0.1, 0.06], [-0.1, 0.012], [-0.18, 0.004], [-0.31, -0.05], [-0.34, -0.055]], 0.04, 0.008); g.c('#1a1b1c').box('rubber', -0.352, -0.058, -0.338, 0.068, 0.042, 0, 0.004);
    return { bore: 0.052, muz: 0.68, rail: [0.0945, 0.06], irons: [0.0, 0.6], ih: 0.026, hand: [0.35, 0.02], under: [0.36, 0.006], port: [0.08, 0.036], magAt: [0.13, -0.07] };
  },
  grist(g) {
    g.c('#6e7072').prism('gunmetal', [[-0.08, 0.0], [0.17, -0.002], [0.19, 0.012], [0.19, 0.054], [-0.05, 0.058], [-0.095, 0.034]], 0.038, 0.005); g.pin(0.02, 0.014, 0.038).pin(0.1, 0.012, 0.038); g.c('#131415').box('gunmetal', 0.05, 0.03, 0.13, 0.048, 0.0396, 0, 0.001);
    g.c(DK).rod('gunmetal', 0.18, 0.56, 0.044, 0.0125).rod('gunmetal', 0.18, 0.53, 0.016, 0.0125).box('gunmetal', 0.5, 0.004, 0.515, 0.058, 0.03); g.c(BLK).prism('gunmetal', [[0.2, 0.058], [0.52, 0.058], [0.52, 0.063], [0.2, 0.063]], 0.01, 0.0006); g.rail(-0.04, 0.17, 0.058);
    g.on('bolt').c(RED).prism('polymer', [[0.26, -0.004], [0.42, -0.004], [0.43, 0.012], [0.42, 0.036], [0.26, 0.036], [0.25, 0.012]], 0.046, 0.008).c(BLK); for (let i = 0; i < 8; i++) g.box('rubber', 0.268 + i * 0.019, -0.005, 0.277 + i * 0.019, 0.036, 0.0475, 0, 0.001); g.on('body');
    for (let i = 0; i < 5; i++) { g.c(RED).rod('polymer', -0.02 + i * 0.026 - 0.011, -0.02 + i * 0.026 + 0.011, 0.02, 0.0001, 0); g.parts.body.color(RED).rod('polymer', [0.0 + i * 0.024, 0.002, -0.029], [0.0 + i * 0.024, 0.048, -0.029], 0.0098, 12, 0.001).color('#c79a45').rod('gunmetal', [0.0 + i * 0.024, -0.004, -0.029], [0.0 + i * 0.024, 0.004, -0.029], 0.0104, 12, 0.001); } g.c(BLK).box('polymer', -0.014, 0.012, 0.112, 0.034, 0.006, -0.0215);
    g.on('mag').c(RED).rod('polymer', 0.09, 0.135, -0.03, 0.0098, 0, 12).c('#c79a45').rod('gunmetal', 0.082, 0.092, -0.03, 0.0104, 0, 12).on('body');
    g.grip(BLK, 0.03).trigger(); g.c(BLK).prism('polymer', [[-0.31, 0.044], [-0.09, 0.046], [-0.088, 0.008], [-0.16, 0.0], [-0.29, -0.06], [-0.31, -0.065]], 0.038, 0.008); g.c('#1a1b1c').box('rubber', -0.325, -0.066, -0.308, 0.046, 0.04, 0, 0.004);
    return { bore: 0.044, muz: 0.56, rail: [0.0665, 0.04], irons: [-0.02, 0.5], ih: 0.02, hand: [0.34, 0.01], under: [0.3, 0.0], port: [0.09, 0.04], magAt: [0.1, -0.03], pumpHand: true };
  },
  longcrier(g, a) {
    g.c(TAN).prism('polymer', [[-0.07, 0.0], [0.05, 0.0], [0.06, -0.014], [0.16, -0.014], [0.18, 0.0], [0.36, 0.012], [0.38, 0.034], [0.36, 0.044], [-0.08, 0.044]], 0.044, 0.006).slots(0.21, 0.35, 4, 0.02, 0.012, 0.0446); g.c(DK).rod('gunmetal', -0.08, 0.24, 0.058, 0.0175).rod('gunmetal', 0.24, 0.8, 0.058, 0.0125, 0, 20, 0.0095); g.c('#121314').box('gunmetal', 0.03, 0.05, 0.12, 0.066, 0.036, 0.0015, 0.001);
    for (let i = 0; i < 4; i++) g.c(BLK).rod('gunmetal', 0.32 + i * 0.09, 0.36 + i * 0.09, 0.058, 0.0135); g.c(DK).tube('gunmetal', 0.8, 0.87, 0.058, 0.0165, 0.006); for (let i = 0; i < 3; i++) g.c('#0b0b0c').box('gunmetal', 0.812 + i * 0.018, 0.05, 0.82 + i * 0.018, 0.066, 0.0345, 0, 0.0008);
    g.on('bolt').c('#c4c7c9').rod('gunmetal', -0.09, 0.1, 0.059, 0.0115); g.parts.bolt.rod(g.k || 'gunmetal', [-0.06, 0.058, 0.008], [-0.068, 0.036, 0.05], 0.0045, 10); g.parts.bolt.at(-0.069, 0.033, 0.055).color(BLK).sphere(g.k || 'polymer', 0.0115, 1, 1, 1, 14).pop(); g.on('body');
    g.curveMag(0.11, -0.012, 0.075, 0.028, 0.085, 0.004, BLK, 1); g.grip(TAN, 0.018, 0.1).trigger(); g.rail(-0.06, 0.2, 0.074);
    g.c(TAN).prism('polymer', [[-0.36, 0.036], [-0.08, 0.04], [-0.07, 0.004], [-0.15, 0.0], [-0.2, -0.02], [-0.3, -0.07], [-0.36, -0.08]], 0.036, 0.007, [[[-0.32, -0.02], [-0.22, 0.004], [-0.3, -0.048]]]); g.c(BLK).box('polymer', -0.3, 0.042, -0.16, 0.068, 0.034, 0, 0.007).box('rubber', -0.375, -0.082, -0.358, 0.04, 0.04, 0, 0.005);
    // long scope
    const y = 0.112; g.c(BLK).tube('gunmetal', -0.09, 0.0, y, 0.021, 0.0165).tube('gunmetal', 0.0, 0.13, y, 0.0165, 0.0145).tube('gunmetal', 0.13, 0.16, y, 0.0165, 0.0235, 0).tube('gunmetal', 0.15, 0.22, y, 0.028, 0.024).rod('gunmetal', 0.045, 0.085, y + 0.02, 0.0001); g.parts.body.color(DK).rod(g.k || 'gunmetal', [0.065, y, 0], [0.065, y + 0.034, 0], 0.012, 16).rod(g.k || 'gunmetal', [0.065, y, 0], [0.065, y, 0.034], 0.012, 16); for (const x of [0.01, 0.105]) g.c(DK).box('gunmetal', x, 0.08, x + 0.016, y + 0.018, 0.026).box('gunmetal', x, y - 0.018, x + 0.016, y + 0.018, 0.037, 0, 0.004);
    g.c('#0a1218').rod('gloss', 0.2, 0.203, y, 0.0238, 0, 24).rod('gloss', -0.082, -0.08, y, 0.0163, 0, 24);
    for (const s of [-1, 1]) g.parts.body.color(DK).rod(g.k || 'gunmetal', [0.35, 0.014, s * 0.014], [0.5, 0.018, s * 0.022], 0.0055, 8);
    return { bore: 0.058, muz: 0.87, rail: null, sight: y, hand: [0.28, 0.014], under: [0.27, 0.006], port: [0.075, 0.058], magAt: [0.11, -0.04], scope: true };
  },
  pike(g, a) {
    g.c('#3a3c3f').prism('polymer', [[-0.03, 0.0], [0.15, 0.002], [0.152, 0.016], [-0.045, 0.016], [-0.052, 0.008]], 0.026, 0.003); g.grip('#3a3c3f', 0.012, 0.1).trigger(0.034); g.box('polymer', 0.07, -0.006, 0.148, 0.004, 0.02);
    g.on('bolt').c('#7e8184').prism('gunmetal', [[-0.05, 0.017], [0.155, 0.017], [0.158, 0.03], [0.152, 0.044], [-0.046, 0.044], [-0.052, 0.034]], 0.0265, 0.004).c('#0f1011').box('gunmetal', 0.045, 0.03, 0.08, 0.0452, 0.0275, 0.001, 0.001); for (let i = 0; i < 6; i++) g.box('gunmetal', -0.044 + i * 0.006, 0.02, -0.0415 + i * 0.006, 0.041, 0.0272, 0, 0.0004); g.c(BLK).box('gunmetal', -0.044, 0.044, -0.036, 0.0505, 0.007, -0.0063, 0.0006).box('gunmetal', -0.044, 0.044, -0.036, 0.0505, 0.007, 0.0063, 0.0006); g.c('#ffd9a0').box('glow2', 0.143, 0.044, 0.149, 0.0498, 0.0032, 0, 0.0004); g.on('body');
    g.c(STL).rod('gunmetal', 0.1, 0.163, 0.033, 0.0075); g.on('mag').c(BLK).prism('polymer', [[0.004, -0.045], [-0.014, -0.103 - (a.magLen - 1) * 0.05], [-0.052, -0.103 - (a.magLen - 1) * 0.05], [-0.036, -0.045]], 0.022, 0.003).on('body');
    return { bore: 0.033, muz: 0.163, rail: [0.044, 0.0, true], irons: null, sight: 0.0496, hand: [-0.004, -0.045], under: null, port: [0.06, 0.044], magAt: [-0.02, -0.09], pistol: true };
  },
};

/** Build a weapon. Returns { group, mag, bolt, info } ; single=true collapses to one material for distant use. */
export function buildGun(w, mats, single = false) {
  const g = kit(single ? 'gunmetal' : null); g.k = single ? 'gunmetal' : null; const at = w.att, magLen = at.mag === 'ext' ? 1.35 : at.mag === 'fast' ? 0.95 : 1;
  const i = D[w.id](g, { magLen }); g.on('body'); const b = g.parts.body, K = (k) => (single ? 'gunmetal' : k);
  let optic = null;
  if (!w.scope) {
    const [ry, rx, mini] = i.rail;
    if (at.optic === 'iron') { if (i.irons) i.sight = g.irons(i.irons[0], i.irons[1], ry - (i.irons[1] > 0.42 ? 0.004 : 0), i.ih || 0.026); }
    else if (at.optic === 'x3') { const y = ry + 0.034, x = rx - 0.04; i.sight = y; g.c(BLK).tube('gunmetal', x - 0.03, x + 0.03, y, 0.0225, 0.0205).tube('gunmetal', x + 0.026, x + 0.062, y, 0.0285, 0.0262).box('gunmetal', x - 0.02, ry - 0.001, x + 0.04, y - 0.016, 0.022); b.color(DK).rod(K('gunmetal'), [x + 0.01, y + 0.018, 0], [x + 0.01, y + 0.03, 0], 0.009, 14).rod(K('gunmetal'), [x + 0.01, y, 0.018], [x + 0.01, y, 0.03], 0.009, 14); optic = { type: 'x3', x: x - 0.02, y, r: 0.0204 }; }
    else { const s = mini ? 0.72 : 1, y = ry + 0.024 * s, x = mini ? -0.022 : rx, hw = 0.0155 * s, hh = 0.0145 * s; i.sight = y; g.c(BLK).box('gunmetal', x - 0.02 * s, ry - 0.001, x + 0.022 * s, ry + 0.0075 * s, 0.03 * s, 0, 0.002);
      const t = 0.0024 * s, o = at.optic === 'holo'; b.push(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x + 0.004, 0, 0)); const R = o ? 0.002 : 0.006, sq = (w0, h0, r) => { const p = []; for (const [cx, cy, a0] of [[w0 - r, h0 - r, 0], [-w0 + r, h0 - r, 90], [-w0 + r, -h0 + r, 180], [w0 - r, -h0 + r, 270]]) for (let q = 0; q <= 4; q++) { const an = ((a0 + q * 22.5) * Math.PI) / 180; p.push([cx + Math.cos(an) * r, y + cy + Math.sin(an) * r]); } return p; }; b.color(BLK).prism(K('gunmetal'), sq(hw + t, hh + t, R + t), o ? 0.034 * s : 0.012 * s, 0.0008, [sq(hw, hh, R).reverse()]); b.pop(); if (o) g.c('#8a3a26').box('polymer', x - 0.012, ry + 0.001, x + 0.0, ry + 0.006, 0.0315, 0, 0.0005); optic = { type: at.optic, x: x + 0.004, y, w: hw * 2, h: hh * 2 }; }
  } else optic = { type: 'scope', x: -0.08, y: i.sight, r: 0.0163 };
  let mz = i.muz; const by = i.bore;
  if (at.muzzle === 'suppressor') { g.c(BLK).tube('gunmetal', mz - 0.02, mz + (i.pistol ? 0.11 : 0.15), by, i.pistol ? 0.0135 : 0.0175, 0.005); for (let q = 0; q < 4; q++) g.rod('gunmetal', mz + 0.005 + q * 0.006, mz + 0.008 + q * 0.006, by, i.pistol ? 0.014 : 0.018); mz += i.pistol ? 0.11 : 0.15; }
  else if (at.muzzle === 'comp' && !w.scope) { g.c(DK).prism('gunmetal', [[mz - 0.012, by - 0.012], [mz + 0.045, by - 0.012], [mz + 0.05, by + 0.008], [mz + 0.04, by + 0.014], [mz - 0.012, by + 0.013]], 0.025, 0.003).c('#0b0b0c'); for (let q = 0; q < 3; q++) g.box('gunmetal', mz + 0.004 + q * 0.012, by + 0.004, mz + 0.01 + q * 0.012, by + 0.0145, 0.018, 0, 0.0005); mz += 0.05; }
  else if (!i.scope) { g.c(DK).tube('gunmetal', mz - 0.012, mz + 0.038, by, 0.0118, 0.005); for (let q = 0; q < 3; q++) g.c('#0b0b0c').box('gunmetal', mz + 0.002 + q * 0.011, by - 0.004, mz + 0.008 + q * 0.011, by + 0.004, 0.0242, 0, 0.0005); mz += 0.038; }
  if (i.under) { const [ux, uy] = i.under; if (at.under === 'vgrip') { g.c(BLK).prism('polymer', [[ux - 0.02, uy + 0.004], [ux + 0.02, uy + 0.004], [ux + 0.015, uy - 0.03], [ux + 0.012, uy - 0.075], [ux - 0.014, uy - 0.075], [ux - 0.013, uy - 0.03]], 0.026, 0.006); i.hand = [ux, uy - 0.036]; i.vgrip = true; } else if (at.under === 'angled') g.c(BLK).prism('polymer', [[ux - 0.05, uy + 0.004], [ux + 0.045, uy + 0.004], [ux + 0.03, uy - 0.012], [ux - 0.035, uy - 0.034], [ux - 0.05, uy - 0.028]], 0.028, 0.005); else if (at.under === 'laser') { b.at(0, 0, 0.03); b.color(BLK).box(K('polymer'), ux - 0.03, by - 0.014, -0.009, ux + 0.03, by + 0.008, 0.009, 0.003); b.color('#ff5a3c').rod(K('glow2'), [ux + 0.03, by - 0.003, 0], [ux + 0.031, by - 0.003, 0], 0.003, 8, 0); b.pop(); i.laser = [ux + 0.03, by - 0.003, 0.03]; } }
  i.muzzle = [mz, by]; i.optic = optic;
  if (single) { const s = new Builder(); s.b = { gunmetal: { p: [], n: [], u: [], c: [], i: [] } }; for (const p of Object.values(g.parts)) for (const q of Object.values(p.b)) { const o = s.b.gunmetal, n = o.p.length / 3; for (const f of ['p', 'n', 'u', 'c']) for (const v of q[f]) o[f].push(v); for (const v of q.i) o.i.push(v + n); } return { geometry: Builder.toGeometry(s.b.gunmetal), info: i }; }
  const group = new THREE.Group(), out = { group, info: i }; for (const p of ['body', 'mag', 'bolt']) { out[p] = g.parts[p].meshes(mats); group.add(out[p]); }
  return out;
}

/** Gloved hand curled round a vertical cylinder of radius r. side: +1 right, -1 left. */
export function buildHand(mats, r = 0.019, side = 1) {
  const b = new Builder(), P = (a, y, q) => [Math.cos(a) * q, y, Math.sin(a) * q * side], q = r + 0.0095;
  b.color('#6d6f66'); for (let f = 0; f < 4; f++) { const y = 0.03 - f * 0.0215, fr = [0.0098, 0.0102, 0.0098, 0.0086][f], a = [0.35, 1.35, 2.35, 3.05 + (f ? 0.25 : 0)]; for (let i = 0; i < 3; i++) { b.color(i === 1 ? '#85877b' : '#6d6f66').rod('fabric', P(a[i], y - i * 0.001, q), P(a[i + 1], y - (i + 1) * 0.001, q * (i === 2 ? 0.97 : 1)), fr * (1 - i * 0.06), 12, 0.002, fr * (0.95 - i * 0.07)); b.at(...P(a[i + 1], y - (i + 1) * 0.001, q)).sphere('fabric', fr * (0.98 - i * 0.07), 1, 1, 1, 10).pop(); } b.color('#26282a').at(...P(0.4, y, q + fr * 0.75)).sphere('polymer', 0.0088, 1, 0.9, 1.1, 10).pop(); }
  b.color('#6d6f66').at(q * 0.86, -0.002, -0.006 * side).sphere('fabric', 0.045, 0.42, 1.02, 0.78, 16).pop(); b.color('#2b2d2e').at(q * 1.2, 0.0, 0.0).sphere('polymer', 0.034, 0.32, 0.95, 0.8, 14).pop();
  b.color('#6d6f66').rod('fabric', P(-0.5, 0.012, q), P(-1.45, 0.034, q), 0.0125, 12, 0.002, 0.011).rod('fabric', P(-1.45, 0.034, q), P(-2.35, 0.042, q * 0.98), 0.0108, 12, 0.002, 0.0095); b.at(...P(-1.45, 0.034, q)).sphere('fabric', 0.0112, 1, 1, 1, 10).pop(); b.at(...P(-2.35, 0.042, q * 0.98)).sphere('fabric', 0.0093, 1, 1, 1, 10).pop();
  return b.meshes(mats);
}
/** Forearm from wrist (origin) along +Y towards the elbow. */
export function buildForearm(mats, camo) {
  const b = new Builder(); b.color('#5a5c55').lathe('fabric', [[0.026, -0.03], [0.031, -0.01], [0.033, 0.03], [0.035, 0.05]], 20).color('#1d1f20').lathe('polymer', [[0.0345, 0.012], [0.0365, 0.014], [0.0365, 0.034], [0.035, 0.036]], 20);
  b.color('#fff').lathe(camo, [[0.034, 0.042], [0.041, 0.046], [0.0405, 0.06], [0.044, 0.085], [0.0425, 0.11], [0.047, 0.15], [0.0455, 0.19], [0.052, 0.25], [0.055, 0.42], [0.04, 0.46]], 22); b.color('#17191a').at(0, 0.075, 0.041).box('polymer', -0.017, -0.017, 0, 0.017, 0.017, 0.012, 0.004).color('#7fe0c8').box('glow2', -0.012, -0.01, 0.0115, 0.012, 0.01, 0.0126, 0.001).pop();
  return b.meshes(mats);
}
