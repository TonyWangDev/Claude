// Plays bot matches in headless Chromium, one browser per mode, in parallel. Usage: npm run smoke [seconds]
const { chromium } = require('playwright'), path = require('path'), secs = +(process.argv[2] || 60);
const one = async (mode) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.goto('file://' + path.resolve(__dirname, '../dist/index.html') + '?q=low'); await p.waitForFunction(() => window.ashline?.ready, null, { timeout: 120000 });
    const r = await p.evaluate(([mode, secs]) => { const a = window.ashline; a.manual = a.skip = true; Object.assign(a.cfg, { mode, skill: 'hard' }); a.play(); const t = performance.now(); let n = 0; for (; n < secs * 30 && a.game.mode && !a.game.over; n++) a.tick(1 / 30); const g = a.game; return { mode, kills: g.actors.reduce((s, x) => s + x.kills, 0), bad: g.actors.filter((x) => !Number.isFinite(x.p.x) || x.p.y < -2).length, ms: +((performance.now() - t) / n).toFixed(2) }; }, [mode, secs]);
    const ok = !errs.length && !r.bad && r.kills > 0; console.log(ok ? 'ok  ' : 'FAIL', JSON.stringify(r), errs.slice(0, 3).join(' | ')); return ok;
  } finally { await b.close(); }
};
(async () => { let ok = true; const m = ['tdm', 'kc', 'dom', 'hp', 'ffa', 'gun']; for (let i = 0; i < 6; i += 3) for (const r of await Promise.all(m.slice(i, i + 3).map(one))) ok &&= r; process.exit(ok ? 0 : 1); })();
