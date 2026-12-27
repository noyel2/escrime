// Photographie les douze Légendes chez elles : npx vite build && node tools/affiches.cjs
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), W = 390, H = 844, p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5 }); p.on('pageerror', (e) => console.log(e.stack));
  await p.goto('file://' + __dirname + '/../dist/index.html#test'); await p.waitForFunction(() => document.body.classList.contains('prete'), null, { timeout: 60000 });
  const shots = []; for (let i = 0; i < 12; i++) {
    await p.evaluate((i) => { const g = __game; g.sync = true; document.querySelector('#menu').style.visibility = ''; const f = g.cast[13 + i]; g.ui.go({ tab: 'jouer', page: 'legendes', leg: f.id }); g.tick(2.5); document.querySelector('#menu').style.visibility = 'hidden'; document.querySelector('#affiche').style.display = 'none'; }, i);
    shots.push((await p.screenshot()).toString('base64'));
  }
  const out = await p.evaluate(async ([l, W, H]) => {
    const S = 1.5, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w * 12; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; }, [a, x] = mk(120, 260), [c, y] = mk(192, 224);
    for (let i = 0; i < 12; i++) { const m = new Image(); m.src = 'data:image/png;base64,' + l[i]; await m.decode(); x.drawImage(m, 0, 0, W * S, H * S, i * 120, 0, 120, 260); const h = 262, w = h * 96 / 112; y.drawImage(m, (W / 2 - w / 2) * S, 50 * S, w * S, h * S, i * 192, 0, 192, 224); }
    return [a.toDataURL('image/webp', 0.6), c.toDataURL('image/webp', 0.8)];
  }, [shots, W, H]);
  ['affiches', 'cartes'].forEach((n, i) => { fs.writeFileSync(__dirname + `/../src/${n}.webp`, Buffer.from(out[i].split(',')[1], 'base64')); }); await b.close();
})();
