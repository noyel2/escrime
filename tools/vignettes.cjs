// Photographie tous les articles de la boutique : npx vite build --mode vignettes --outDir /tmp/v && node tools/vignettes.cjs /tmp/v
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 390, height: 780 } }); p.on('pageerror', (e) => console.log(e.stack));
  await p.goto('file://' + process.argv[2] + '/index.html#test'); await p.waitForFunction(() => document.body.classList.contains('prete'), null, { timeout: 60000 });
  const url = await p.evaluate(async () => {
    __game.tick(0.02); const S = window.__studio, R = window.__rayons, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 184 * 40; c.height = 152 * 4; let y = 0;
    for (const r of ['epees', 'tenues', 'masques', 'coiffes']) { let i = 0; for (const q of R[r]) { const u = await new Promise((ok) => { S.ask(r, __game.career.c, q.id, ok); S.step(); }), m = new Image(); m.src = u; await m.decode(); x.drawImage(m, 184 * i++, 152 * y); } y++; }
    return c.toDataURL('image/webp', 0.86);
  });
  fs.writeFileSync(__dirname + '/../src/vignettes.webp', Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();
