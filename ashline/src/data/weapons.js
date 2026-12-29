// Every weapon, attachment, perk and streak in ASHLINE. Names and designs are original; the
// *ranges* the numbers sit in (150 HP, 230-440 ms TTK, 200-270 ms ADS...) come from docs/RESEARCH.md.
//
// dmg:    [maxRange m, damage] steps        head/limb: damage multipliers
// ads/stf/swap/reload in seconds            hip: [min, max] cone half-angle in degrees
// recoil: v/h = degrees per shot, climb = how the horizontal pattern drifts, kick = visual shove
export const MAX_HP = 150;

export const WEAPONS = {
  halberd: {
    name: 'Halberd K5', cls: 'Assault rifle', slot: 'primary', mode: 'auto', rpm: 750, mag: 30, reserve: 120,
    dmg: [[27, 38], [42, 30], [1e3, 25]], head: 1.35, limb: 0.95, vel: 760, pen: 0.35,
    ads: 0.24, stf: 0.205, reload: 1.95, reloadEmpty: 2.55, swap: 0.52, hip: [2.6, 5.6],
    move: { walk: 4.9, ads: 2.75, sprint: 6.0, tac: 7.15 },
    recoil: { v: 0.62, h: 0.24, climb: 0.35, kick: 1.0 }, zoom: 1.25, sound: 'rifle',
  },
  tarn: {
    name: 'Tarn Battle 7', cls: 'Battle rifle', slot: 'primary', mode: 'auto', rpm: 535, mag: 20, reserve: 100,
    dmg: [[34, 52], [55, 42], [1e3, 36]], head: 1.45, limb: 0.96, vel: 820, pen: 0.55,
    ads: 0.268, stf: 0.245, reload: 2.2, reloadEmpty: 2.9, swap: 0.6, hip: [3.0, 6.2],
    move: { walk: 4.7, ads: 2.5, sprint: 5.8, tac: 6.9 },
    recoil: { v: 1.08, h: 0.38, climb: -0.3, kick: 1.5 }, zoom: 1.3, sound: 'heavy',
  },
  wisp: {
    name: 'Wisp-9', cls: 'SMG', slot: 'primary', mode: 'auto', rpm: 920, mag: 32, reserve: 160,
    dmg: [[11, 34], [20, 27], [1e3, 20]], head: 1.25, limb: 0.95, vel: 540, pen: 0.18,
    ads: 0.198, stf: 0.135, reload: 1.7, reloadEmpty: 2.25, swap: 0.42, hip: [1.9, 4.2],
    move: { walk: 5.35, ads: 3.25, sprint: 6.35, tac: 7.6 },
    recoil: { v: 0.5, h: 0.33, climb: -0.5, kick: 0.78 }, zoom: 1.18, sound: 'smg',
  },
  oxbow: {
    name: 'Oxbow 60', cls: 'LMG', slot: 'primary', mode: 'auto', rpm: 640, mag: 75, reserve: 225,
    dmg: [[36, 42], [60, 36], [1e3, 32]], head: 1.3, limb: 0.96, vel: 800, pen: 0.6,
    ads: 0.375, stf: 0.32, reload: 4.3, reloadEmpty: 5.0, swap: 0.8, hip: [3.4, 7.2],
    move: { walk: 4.35, ads: 2.1, sprint: 5.4, tac: 6.4 },
    recoil: { v: 0.66, h: 0.3, climb: 0.55, kick: 1.15 }, zoom: 1.3, sound: 'heavy',
  },
  grist: {
    name: 'Grist 12', cls: 'Shotgun', slot: 'primary', mode: 'pump', rpm: 82, mag: 7, reserve: 35, pellets: 8,
    dmg: [[6.5, 30], [12, 18], [20, 9], [1e3, 3]], head: 1.1, limb: 1, vel: 420, pen: 0.08,
    ads: 0.25, stf: 0.17, reload: 0.56, reloadEmpty: 0.56, shell: true, swap: 0.5, hip: [2.6, 3.4], adsSpread: 1.9,
    move: { walk: 5.05, ads: 3.0, sprint: 6.1, tac: 7.3 },
    recoil: { v: 3.1, h: 0.7, climb: 0, kick: 2.7 }, zoom: 1.12, sound: 'shotgun',
  },
  longcrier: {
    name: 'Longcrier .338', cls: 'Sniper rifle', slot: 'primary', mode: 'bolt', rpm: 46, mag: 5, reserve: 25,
    dmg: [[60, 165], [1e3, 140]], head: 2, limb: 0.82, vel: 940, pen: 0.8,
    ads: 0.46, stf: 0.34, reload: 2.7, reloadEmpty: 3.3, swap: 0.8, hip: [6, 10],
    move: { walk: 4.5, ads: 2.0, sprint: 5.6, tac: 6.6 },
    recoil: { v: 3.6, h: 0.6, climb: 0, kick: 3.0 }, zoom: 5, scope: true, sound: 'sniper',
  },
  pike: {
    name: 'Pike 45', cls: 'Handgun', slot: 'secondary', mode: 'semi', rpm: 450, mag: 13, reserve: 65,
    dmg: [[13, 45], [25, 34], [1e3, 25]], head: 1.4, limb: 0.95, vel: 390, pen: 0.15,
    ads: 0.155, stf: 0.11, reload: 1.35, reloadEmpty: 1.7, swap: 0.3, hip: [1.8, 4.2],
    move: { walk: 5.5, ads: 3.8, sprint: 6.5, tac: 7.8 },
    recoil: { v: 1.0, h: 0.3, climb: 0, kick: 1.2 }, zoom: 1.12, sound: 'pistol',
  },
};

// Attachments multiply stats, so each one is a trade – mirrors the give-and-take of modern gunsmiths.
export const ATTACHMENTS = {
  optic: {
    iron: { name: 'Iron sights' },
    dot: { name: 'Mote reflex', ads: 1.03, note: 'Clean red dot' },
    holo: { name: 'Kiln holo', ads: 1.06, zoom: 1.12, note: 'Ring and dot, slight zoom' },
    x3: { name: 'Fathom 3x', ads: 1.14, zoom: 2.0, note: 'Mid-range magnifier' },
  },
  muzzle: {
    none: { name: 'Bare muzzle' },
    suppressor: { name: 'Hush suppressor', ads: 1.05, vel: 1.06, range: 0.92, quiet: true, note: 'No radar ping when firing' },
    comp: { name: 'Anvil compensator', recoilV: 0.8, ads: 1.05, note: 'Less vertical climb' },
    brake: { name: 'Fork brake', recoilH: 0.72, ads: 1.03, note: 'Less side-to-side drift' },
  },
  under: {
    none: { name: 'No underbarrel' },
    vgrip: { name: 'Post foregrip', recoilH: 0.86, recoilV: 0.93, hip: 0.9, ads: 1.04, note: 'All-round control' },
    angled: { name: 'Wedge grip', ads: 0.92, stf: 0.94, recoilV: 1.05, note: 'Faster to aim' },
    laser: { name: 'Beam laser', stf: 0.88, hip: 0.82, ads: 0.96, note: 'Snappy, visible when aiming' },
  },
  mag: {
    std: { name: 'Standard magazine' },
    ext: { name: 'Extended magazine', mag: 1.5, reload: 1.1, ads: 1.05, move: 0.98, note: '+50% rounds' },
    fast: { name: 'Quickdraw magazine', reload: 0.78, mag: 0.85, note: 'Faster reloads' },
  },
};

export const LETHALS = {
  frag: { name: 'Frag', count: 1, fuse: 3.6, cook: true, radius: 7.2, dmg: 210 },
  tack: { name: 'Tack charge', count: 1, fuse: 1.6, sticky: true, radius: 5.6, dmg: 200 },
  knife: { name: 'Throwing knife', count: 1, knife: true, dmg: 170 },
};
export const TACTICALS = {
  flash: { name: 'Flash', count: 2, fuse: 1.4 },
  stun: { name: 'Shock', count: 2, fuse: 1.1 },
  smoke: { name: 'Smoke', count: 1, fuse: 1.0 },
  stim: { name: 'Stim', count: 2, instant: true },
};
export const FIELD = {
  ammo: { name: 'Resupply', charge: 60, note: 'Refill ammo and equipment' },
  quiet: { name: 'Soft step', charge: 55, note: 'Silent, faster movement for 10 s' },
  plate: { name: 'Brace', charge: 70, note: '+75 temporary health' },
};
// Worn kit instead of classic perk slots: one item per body slot.
export const KIT = {
  gloves: {
    scav: { name: 'Scrounger gloves', note: 'Pick up ammo from fallen enemies' },
    quick: { name: 'Quick-hand gloves', note: 'Swap weapons and equipment 30% faster' },
    grip: { name: 'Steady gloves', note: 'Less flinch, better tac-stance' },
  },
  boots: {
    covert: { name: 'Felt soles', note: 'Quiet footsteps' },
    light: { name: 'Runner soles', note: '+5% speed, longer slides' },
    climb: { name: 'Climber soles', note: 'Faster mantling, no fall damage' },
  },
  gear: {
    ghost: { name: 'Cold blanket', note: 'Hidden from recon sweeps while moving' },
    eod: { name: 'Blast padding', note: '45% less explosive damage' },
    tacmask: { name: 'Sealed mask', note: 'Halves flash and shock effects' },
  },
};
export const STREAKS = [
  { id: 'sweep', name: 'Recon sweep', kills: 4, note: 'Enemies pulse on the minimap for 25 s' },
  { id: 'seeker', name: 'Seeker missile', kills: 5, note: 'Steer it in from above' },
  { id: 'strafe', name: 'Strike run', kills: 6, note: 'Mark a line; jets do the rest' },
  { id: 'sentry', name: 'Watchpost', kills: 8, note: 'Automated turret' },
  { id: 'gunship', name: 'Nightjar gunship', kills: 12, note: 'Man the gunship cannon for 30 s' },
];
export const MODES = {
  tdm: { name: 'Team deathmatch', score: 75, time: 600, teams: true, note: 'First team to 75 kills' },
  kc: { name: 'Tag collector', score: 65, time: 600, teams: true, note: 'Kills only count when you grab the tag' },
  dom: { name: 'Three stations', score: 200, time: 900, teams: true, note: 'Hold A, B and C' },
  hp: { name: 'Moving relay', score: 200, time: 600, teams: true, note: 'Hold the zone; it moves every minute' },
  ffa: { name: 'Free-for-all', score: 30, time: 600, teams: false, note: 'Everyone for themselves' },
  gun: { name: 'Gun ladder', score: 14, time: 600, teams: false, note: 'Every two kills hands you a new weapon' },
};
export const LADDER = ['pike', 'wisp', 'grist', 'halberd', 'tarn', 'oxbow', 'longcrier'];

export const DEFAULT_CLASSES = [
  { name: 'Assault', primary: 'halberd', secondary: 'pike', att: { optic: 'dot', muzzle: 'comp', under: 'vgrip', mag: 'std' }, lethal: 'frag', tactical: 'flash', field: 'ammo', gloves: 'scav', boots: 'light', gear: 'eod' },
  { name: 'Breach', primary: 'wisp', secondary: 'pike', att: { optic: 'iron', muzzle: 'brake', under: 'laser', mag: 'ext' }, lethal: 'tack', tactical: 'stun', field: 'quiet', gloves: 'quick', boots: 'light', gear: 'tacmask' },
  { name: 'Long watch', primary: 'longcrier', secondary: 'pike', att: { optic: 'iron', muzzle: 'suppressor', under: 'none', mag: 'std' }, lethal: 'knife', tactical: 'smoke', field: 'ammo', gloves: 'quick', boots: 'covert', gear: 'ghost' },
  { name: 'Support', primary: 'oxbow', secondary: 'pike', att: { optic: 'holo', muzzle: 'comp', under: 'vgrip', mag: 'std' }, lethal: 'frag', tactical: 'stim', field: 'plate', gloves: 'grip', boots: 'climb', gear: 'eod' },
  { name: 'Marksman', primary: 'tarn', secondary: 'pike', att: { optic: 'x3', muzzle: 'comp', under: 'angled', mag: 'std' }, lethal: 'frag', tactical: 'smoke', field: 'ammo', gloves: 'grip', boots: 'covert', gear: 'ghost' },
  { name: 'Close quarters', primary: 'grist', secondary: 'pike', att: { optic: 'dot', muzzle: 'none', under: 'laser', mag: 'std' }, lethal: 'tack', tactical: 'stun', field: 'quiet', gloves: 'quick', boots: 'light', gear: 'tacmask' },
];

const cache = new Map();
/** Resolve a weapon plus attachments to final stats. */
export function resolve(id, att = {}) {
  const key = id + JSON.stringify(att);
  if (cache.has(key)) return cache.get(key);
  const b = WEAPONS[id], w = { ...b, id, att: { optic: 'iron', muzzle: 'none', under: 'none', mag: 'std', ...att }, recoil: { ...b.recoil }, move: { ...b.move }, hip: [...b.hip] };
  if (w.scope) w.att.optic = 'iron';
  for (const slot in ATTACHMENTS) {
    const a = ATTACHMENTS[slot][w.att[slot]] || {};
    if (a.ads) w.ads *= a.ads;
    if (a.stf) w.stf *= a.stf;
    if (a.vel) w.vel *= a.vel;
    if (a.zoom) w.zoom *= a.zoom;
    if (a.recoilV) w.recoil.v *= a.recoilV;
    if (a.recoilH) w.recoil.h *= a.recoilH;
    if (a.reload) { w.reload *= a.reload; w.reloadEmpty *= a.reload; }
    if (a.mag) w.mag = Math.round(w.mag * a.mag);
    if (a.hip) w.hip = w.hip.map((x) => x * a.hip);
    if (a.move) for (const k in w.move) w.move[k] *= a.move;
    if (a.range) w.dmg = w.dmg.map(([r, d]) => [r * a.range, d]);
    if (a.quiet) w.quiet = true;
  }
  cache.set(key, w);
  return w;
}
export function damageAt(w, dist, part = 'body') {
  const step = w.dmg.find(([r]) => dist <= r) || w.dmg[w.dmg.length - 1];
  return step[1] * (part === 'head' ? w.head : part === 'limb' ? w.limb : 1);
}
/** Theoretical time-to-kill in ms. */
export function ttk(w, dist = 10, part = 'body') {
  const shots = Math.ceil(MAX_HP / (damageAt(w, dist, part) * (w.pellets || 1)));
  return ((shots - 1) * 60000) / w.rpm;
}
