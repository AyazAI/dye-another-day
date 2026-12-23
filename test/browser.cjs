// Drives the page in Chrome. node test/browser.cjs <dir for pictures>   (needs playwright and a server on :8123)
const { chromium, devices } = require('playwright'), assert = require('node:assert/strict');
const dir = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const open = async (o) => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) errors.push('asked for ' + r.url()); });
    await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => dye.state().made); return p; };
  let p = await open({ viewport: { width: 1200, height: 1000 } });
  // Every block, many carvings: the finished block must look the same after a quarter turn and in a mirror.
  const worst = await p.evaluate(() => {
    const n = 200, cv = (d) => Object.assign(document.createElement('canvas'), { width: n, height: n }); let worst = [0];
    for (const motif of Object.keys(dye.seeds)) for (let s = 1; s <= 8; s++) {
      const a = cv(); dye.drawBlock(a, { motif, seed: s * 991 }); const px = a.getContext('2d').getImageData(0, 0, n, n).data;
      let off = 0; const at = (x, y, c) => px[(y * n + x) * 4 + c];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [u, v] of [[n - 1 - y, x], [n - 1 - x, y]]) if (Math.abs(at(x, y, 0) - at(u, v, 0)) > 60) off++;
      const share = off / (2 * n * n); if (share > worst[0]) worst = [share, motif, s * 991];
    }
    return worst;
  });
  console.log('worst mismatch after a turn or mirror', (worst[0] * 100).toFixed(2) + '%', worst[1], worst[2]); assert(worst[0] < 0.01);
  // Leaving out the mud.
  await p.evaluate(() => dye.goTo(5)); await p.click('#skip'); assert(await p.evaluate(() => dye.skip.has('kharrh') && dye.state().playing));
  await p.evaluate(() => { dye.design.hand = 1; dye.reprint(); dye.goTo(12); dye.set(12); dye.step({ sway: 0 }); }); await p.locator('#stage').screenshot({ path: `${dir}/no-mud.jpg`, type: 'jpeg' });
  await p.evaluate(() => { dye.skip.clear(); dye.set(12); }); await p.click('#zoom'); await p.waitForTimeout(1500); await p.locator('#stage').screenshot({ path: `${dir}/shaky.jpg`, type: 'jpeg' });
  // A link brings back the drawing and the skipped stage; a broken one does no harm.
  await p.evaluate(() => { dye.skip.add('red'); Object.assign(dye.design, { motif: 'own', layout: 'three', strokes: [{ tool: 'line', pts: [[0.1, 0.1], [0.3, 0.2]] }] }); }); await p.click('#link');
  await p.reload(); await p.waitForFunction(() => dye.state().made);
  assert.deepEqual(await p.evaluate(() => [dye.design.motif, dye.design.layout, dye.design.strokes[0].pts, [...dye.skip]]), ['own', 'three', [[0.1, 0.1], [0.3, 0.2]], ['red']]);
  await p.goto('http://localhost:8123/index.html?x#nonsense!!'); await p.waitForFunction(() => dye.state().made);
  p = await open(devices['iPhone 13']);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await p.tap('#cloth'); assert(await p.evaluate(() => dye.state().zoomed)); await p.tap('[data-motif=own]'); await p.tap('#pad'); assert.equal(await p.evaluate(() => dye.design.strokes.length), 1);
  assert.deepEqual(errors, []); console.log('ok'); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
