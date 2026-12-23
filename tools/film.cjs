// Films the demo by stepping the page's clock. node tools/film.cjs <out dir> [from] [to]   (needs playwright and a server on :8123)
const { chromium } = require('playwright'), fs = require('fs');
const FPS = 30, [out, from = 0, to = 1e9] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => dye.state().made);
  await p.addStyleTag({ content: '#stage{position:fixed;inset:0 0 auto 0;height:624px!important;margin:0!important;z-index:9}' });
  const total = await p.evaluate(() => {
    dye.canvas.width = 1280; dye.canvas.height = 624;
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const c = cv.getContext('2d');
    const pad = document.createElement('canvas'); pad.width = pad.height = 560;
    const arc = (cx, cy, rx, ry, a, z, n) => Array.from({ length: n }, (_, i) => { const t = a + (z - a) * i / (n - 1); return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
    const strokes = [
      { tool: 'line', pts: Array.from({ length: 36 }, (_, i) => { const t = i / 35; return [0.12 + 0.3 * t, 0.12 * Math.sin(t * 6.4) + 0.06]; }) },
      { tool: 'shape', pts: arc(0.3, 0.2, 0.075, 0.045, 0.6, 6.8, 26) },
      { tool: 'flower', pts: [[0.43, 0.34]] }];
    const S = ['', '', 'Tannin turns it yellow', 'Print the lines that stay white', 'Print iron. It turns black', 'Mud over everything that must not turn blue', 'Into the indigo. It comes out green', 'Wash off the mud', 'Red only grips where the mud was', 'Sun bleaches the white', 'Mud again', 'A second dip, down to midnight', 'And a wash in the river'];
    let now = '';
    const set = (key, d, skips = []) => { if (key === now) return; now = key; Object.assign(dye.design, { layout: 'naro', field: 'blue', hand: 0.25, strokes: [] }, d); dye.skip.clear(); skips.forEach((s) => dye.skip.add(s)); dye.reprint(); };
    const own = { motif: 'own', strokes, seed: 5 };
    const text = (s, big) => { c.fillStyle = big ? '#8c1319' : '#161a33'; c.font = big ? '400 62px Rakkas' : '500 34px Anek'; c.textAlign = 'center'; c.fillText(s, 640, big ? 664 : 672); };
    const cloth = (pos, o = {}) => { dye.set(pos); dye.canvas.width = 1280; dye.canvas.height = 624; dye.step({ sway: 0, mag: 0, ...o }); c.drawImage(dye.canvas, 0, 0); };
    const D = 4, tm = [0, .7, .8, 1.5, 1.4, 1.5, 2.6, 1.4, 1.4, 1, 1.1, 1.9, 1.5];
    const start = []; let at = D; tm.forEach((d, i) => { start[i] = at; at += d; });
    const end = at, cuts = [['chakki', 78, 'naro', 'blue'], ['kharek', 154, 'naro', 'blue'], ['badam', 77, 'three', 'blue'], ['jaleb', 231, 'naro', 'red'], ['kakar', 154, 'three', 'blue']];
    const Z = end + 3.4, F = Z + cuts.length * 1.1, G = F + 3.8, all = G + 2.4;
    window.shoot = (t) => {
      c.fillStyle = '#c3c8b7'; c.fillRect(0, 0, 1280, 720);
      if (t < D) { // drawing the block
        let left = Math.max(0, t - 0.2) / 2.6, now = [];
        for (const [s, share] of [[strokes[0], .5], [strokes[1], .38], [strokes[2], .12]]) { if (left <= 0) break; const f = Math.min(1, left / share); left -= share; now.push({ ...s, pts: s.pts.slice(0, Math.max(1, Math.ceil(s.pts.length * f))) }); }
        dye.drawBlock(pad, { motif: 'own', strokes: now, seed: 5 }); c.drawImage(pad, 360, 40);
        if (left <= 0.02 && now.length) { const q = now.at(-1).pts.at(-1), x = 360 + (q[0] + .5) * 560, y = 40 + (q[1] + .5) * 560; c.fillStyle = '#fff'; c.strokeStyle = '#161a33'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); c.stroke(); }
        text('Draw one mark. It repeats eight ways.');
      } else if (t < end) {
        set('own', own); let i = tm.length - 1; while (i && start[i] > t) i--;
        const f = Math.min(1, (t - start[i]) / (tm[i] * 0.86)); cloth(i ? i - 1 + Math.max(f, 1e-4) : 0); if (S[i]) text(S[i]);
      } else if (t < Z) { set('own', own); const u = t - end; cloth(12, { sway: Math.min(1, u), clock: u * 1.5 }); text('Dye Another Day', true); }
      else if (t < F) { const j = Math.min(cuts.length - 1, Math.floor((t - Z) / 1.1)), [motif, seed, layout, field] = cuts[j]; set('cut' + j, { motif, seed, layout, field }); cloth(12, { sway: 0.6, clock: t }); text('Six blocks to start from, or draw your own'); }
      else if (t < G) { set('skip', { motif: 'badam', seed: 77 }, ['kharrh', 'meena']); const u = (t - F) / 2.7; cloth(5 + Math.min(1, Math.max(u, 1e-4))); text('Forget the mud, and it all goes blue'); }
      else { c.textAlign = 'center'; c.fillStyle = '#8c1319'; c.font = '400 104px Rakkas'; c.fillText('Dye Another Day', 640, 330); c.fillStyle = '#161a33'; c.font = '500 32px Anek'; c.fillText('Real ajrak is made by hand in Sindh and Kutch.', 640, 410); c.fillText('This pattern maker follows some of its rules.', 640, 454); }
      return cv.toDataURL('image/jpeg', 0.93);
    };
    return all;
  });
  await p.evaluate(() => document.fonts.ready);
  const n = Math.round(total * FPS); console.log(n, 'frames');
  for (let i = +from; i < Math.min(n, +to); i++) fs.writeFileSync(`${out}/${String(i).padStart(5, '0')}.jpg`, Buffer.from((await p.evaluate((t) => shoot(t), i / FPS)).split(',')[1], 'base64'));
  await b.close();
})();
