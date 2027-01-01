import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Les corps sculptés restent sur le téléphone tant que la sculpture ne change pas
process.env.VITE_FORMES = createHash('sha1').update(['sculpt', 'fencer', 'shapes', 'coiffes', 'matieres', 'kit', 'batisse', 'univers', 'univers2', 'details', 'foule', 'monde', 'affine'].map((f) => readFileSync(new URL(`./src/${f}.js`, import.meta.url))).join('')).digest('hex').slice(0, 12);

// Le jeu entier tient dans la page : on le range tout en bas, pour que le logo du studio s'affiche sans l'attendre
const enBas = { name: 'en-bas', enforce: 'post', generateBundle(_, sortie) {
  const f = sortie['index.html']; if (!f) return; const h = String(f.source), a = h.indexOf('<script type="module"'), b = h.indexOf('</script>', a) + 9, c = h.lastIndexOf('</body>');
  if (a < 0 || b < 9 || c < b) this.error('le script du jeu est introuvable'); let p = h.slice(0, a) + h.slice(b, c) + h.slice(a, b) + '\n' + h.slice(c);
  const d = p.search(/<link rel="stylesheet"[^>]*href="\.\/style/), e = p.indexOf('>', d) + 1; if (d < 0) this.error('le style du jeu est introuvable'); const gros = p.slice(d, e); p = p.slice(0, d) + p.slice(e);
  const l = p.indexOf('</button>', p.indexOf('id="lancer"')) + 9; f.source = p.slice(0, l) + '\n' + gros + p.slice(l);      // le style aussi : il porte de grandes images
} };

export default defineConfig({ base: './', plugins: [viteSingleFile(), enBas], build: { chunkSizeWarningLimit: 2000, modulePreload: false } });
