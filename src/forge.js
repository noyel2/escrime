import { gather, pack, adopt, owns } from './fencer.js';
import { recevoir, prete, maquette } from './monde.js';
import { pile } from './matieres.js';

/** Commande des corps à l'atelier. Tout se sculpte sur d'autres cœurs ; à défaut, ici, un morceau à la fois, entre deux images. */
const sig = ({ build, femme, style, dress }) => { const g = dress?.gilet; return JSON.stringify([build, femme, style, g && [g.t, g.neck, g.slope, g.lowK, g.buttons]]); };
const known = new Map(), jobs = [], pool = []; let now = null, quiet = false, alone = false;
const source = () => { if (import.meta.env.DEV) return new URL('/src/boot.js', location.href).href; const s = [...document.querySelectorAll('script[type=module]')].map((x) => x.textContent).sort((a, b) => b.length - a.length)[0]; return URL.createObjectURL(new Blob([`(async()=>{${s.replaceAll('import.meta', '({})')}\n})()`], { type: 'text/javascript' })); };      // atelier « classique » : le seul admis dans une page isolée

const mondes = new Map(); let tour = 0;
function pret(id, d) { recevoir(id, d); const q = mondes.get(id); mondes.delete(id); q?.ok(); }
/** Le décor d'un monde, bâti dans l'ombre. À défaut d'atelier, ici même, entre deux images. */
export function monde(id) {
  if (prete(id)) return Promise.resolve(); let q = mondes.get(id); if (q) return q.p; q = {}; q.p = new Promise((ok) => { q.ok = ok; }); mondes.set(id, q);
  if (alone || !pool.length) setTimeout(() => pret(id, maquette(id)), 30); else pool[tour++ % pool.length].postMessage({ monde: id, peinte: !pile.value }); return q.p;
}
function solo() {                                          // pas d'atelier possible : on reprend tout à la main
  if (alone) return; alone = true; pool.splice(0).forEach((w) => w.terminate()); for (const id of mondes.keys()) setTimeout(() => pret(id, maquette(id)), 30); if (now) { jobs.unshift(now); now = null; } next();
}
export function open() {
  try {
    const src = source(), n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)); let up = 0;
    for (let i = 0; i < n; i++) { const w = new Worker(src, import.meta.env.DEV ? { type: 'module' } : undefined); pool.push(w); w.onerror = (e) => { e.preventDefault?.(); solo(); }; w.onmessage = ({ data: d }) => {
      if (d.hello) { up++; return; } if (d.monde) return pret(d.monde, d.d); if (d.k) return adopt(d.k, d.g);
      if (now && d.id === now.id && !--now.left) { known.set(now.sig, d.keys); finish(); }
    }; }
    setTimeout(() => { if (!up) solo(); }, 5000);
  } catch { solo(); }
}
function finish() { const j = now; now = null; j.ok(); next(); }
let count = 0;
function next() {
  if (now || !jobs.length) return; let q = jobs.findIndex((j) => j.hot); if (q < 0) { if (quiet) return; q = 0; }
  now = jobs.splice(q, 1)[0]; if (ready(now.look)) return finish();
  // Une avance n'occupe qu'un cœur ; une vraie demande les prend tous
  if (!alone) { now.id = ++count; const have = owns(), n = now.hot ? pool.length : 1; now.left = n; pool.slice(0, n).forEach((w, i) => w.postMessage({ id: now.id, look: now.look, have, i, n })); return; }
  const j = now, all = gather(j.look), todo = all.filter(([k]) => !owns(k)); known.set(j.sig, all.map(([k]) => k));
  const step = () => { const t = todo.shift(); if (!t) return finish(); adopt(t[0], pack(t[1]())); setTimeout(step, 8); }; step();
}
/** Tout ce qu'il faut pour ce corps est-il déjà sous la main ? */
export const ready = (look) => { const k = known.get(sig(look)); return !!k && k.every((x) => owns(x)); };
/** hot : quelqu'un attend devant l'écran ; sinon c'est une avance, prise quand il n'y a rien d'autre à faire. */
export function ask(look, hot = true) {
  if (ready(look)) return Promise.resolve(); const s = sig(look), j = now?.sig === s ? now : jobs.find((x) => x.sig === s); if (j) { j.hot ||= hot; next(); return j.done; }
  const n = { sig: s, look: { build: look.build, femme: look.femme, style: look.style, color: '#fff', trim: '#fff', hair: '#fff', skin: '#fff', dress: look.dress?.gilet ? { gilet: look.dress.gilet } : {} }, hot }; n.done = new Promise((ok) => { n.ok = ok; }); jobs.push(n); next(); return n.done;
}
/** Pendant l'assaut, aucune avance : tout le téléphone est au combat. */
export function rest(v) { if (quiet === v) return; quiet = v; next(); }
