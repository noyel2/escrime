// Photographie les Légendes chez elles, sous l'angle exact du menu : npx vite build && node tools/affiches.cjs && npx vite build
const { chromium } = require('playwright'), fs = require('fs'), N = 37, dir = __dirname + '/../public/affiches/';
const PX = 285;      // pixels par mètre : net sur un téléphone, même à la loupe
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ids = process.argv.slice(2).map(Number), L = ids.length ? ids : [...Array(N).keys()], p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', (e) => console.log(e.stack));
  await p.goto('file://' + __dirname + '/../dist/index.html#test'); await p.waitForFunction(() => document.body.classList.contains('prete'), null, { timeout: 60000 });
  for (const i of L) {
    const r = await p.evaluate(async ([i, PX]) => {
      const G = __game, f = G.cast.filter((x) => x.boss)[i], { w, h, bas } = G.CLICHE; G.sync = true; G.ui.go({ tab: 'jouer', page: 'legendes', leg: f.id }); G.tick(2.5);
      const hy = G.foe.head.position.y, cy = (hy + 0.42) / 2, c = G.camera.clone(), a = -0.33, S = 2, W = Math.round(w * PX), H = Math.round(h * PX), R = G.renderer;
      c.aspect = w / h; c.fov = Math.atan(h / 10) * 114.592; c.position.set(Math.sin(a) * 5, cy + 0.3, 1 - Math.cos(a) * 5); c.up.set(0, 1, 0); c.lookAt(0, bas + h / 2, 1); c.updateProjectionMatrix(); c.updateMatrixWorld();
      R.setPixelRatio(1); R.setSize(W * S, H * S, false); R.shadowMap.needsUpdate = true; R.render(G.scene, c);
      const cut = (x, y, sw, sh, dw, dh, q) => { const k = document.createElement('canvas'); k.width = dw; k.height = dh; const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, x * S, y * S, sw * S, sh * S, 0, 0, dw, dh); return k.toDataURL('image/webp', q); };
      const cw = 1.5 * PX, ch = 1.75 * PX, top = Math.max(0, (bas + h - hy - 0.56) * PX); const m = document.createElement('canvas'); m.width = W; m.height = 6; const mg = m.getContext('2d'); mg.drawImage(R.domElement, 0, (H - 6) * S, W * S, 6 * S, 0, 0, W, 6); const px = mg.getImageData(0, 0, W, 6).data, t = [0, 0, 0]; px.forEach((v, n) => { if (n % 4 < 3) t[n % 4] += v; }); const sol = '#' + t.map((v) => Math.round(v / W / 6).toString(16).padStart(2, '0')).join('');
      return { id: f.id, place: f.vignette, hy, sol, grand: cut(0, 0, W, H, W, H, 0.62), carte: cut(W / 2 - cw / 2, top, cw, ch, 288, 336, 0.95) };
    }, [i, PX]);
    fs.writeFileSync(dir + r.id + '.webp', Buffer.from(r.grand.split(',')[1], 'base64')); fs.writeFileSync((process.env.TMP || '/tmp') + `/carte-${i}.json`, JSON.stringify([r.id, r.hy, r.carte, r.sol, r.place])); console.log(r.id, r.hy.toFixed(3));
  }
  // La dernière main assemble la planche des cartes et le carnet des tailles
  const all = [...Array(N).keys()].map((i) => { try { return JSON.parse(fs.readFileSync((process.env.TMP || '/tmp') + `/carte-${i}.json`)); } catch { return null; } });
  if (all.every(Boolean)) {
    all.sort((a, b) => a[4] - b[4]);
    fs.writeFileSync(__dirname + '/../src/affiches/tailles.json', JSON.stringify(Object.fromEntries(all.map(([id, hy, , sol]) => [id, [+hy.toFixed(3), sol]]))) + '\n');
    const u = await p.evaluate(async (l) => { const c = document.createElement('canvas'); c.width = 288 * l.length; c.height = 336; const x = c.getContext('2d'); for (let i = 0; i < l.length; i++) { const m = new Image(); m.src = l[i]; await m.decode(); x.drawImage(m, i * 288, 0); } return c.toDataURL('image/webp', 0.8); }, all.map((a) => a[2]));
    fs.writeFileSync(__dirname + '/../src/cartes.webp', Buffer.from(u.split(',')[1], 'base64'));
  }
  await b.close();
})();
