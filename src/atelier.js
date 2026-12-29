// Dans l'ombre : cet atelier sculpte les corps sans jamais retenir l'écran, et les garde sur le téléphone pour la prochaine fois.
import { gather, pack } from './fencer.js';
import { affine } from './affine.js';
import { maquette, matieres } from './monde.js';

const VERSION = import.meta.env.VITE_FORMES || 'dev', done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const opened = (async () => {
  try {
    const q = indexedDB.open('touche-formes', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); const db = await done(q);
    const s = db.transaction('f', 'readwrite').objectStore('f'); if (await done(s.get('version')) !== VERSION) { s.clear(); s.put(VERSION, 'version'); }
    return db;
  } catch { return null; }                                  // navigation privée : on sculptera à chaque visite
})();
const kept = async (key) => { const db = await opened; if (!db) return null; try { return await done(db.transaction('f').objectStore('f').get(key)); } catch { return null; } };
const keep = (db, key, v) => { try { db?.transaction('f', 'readwrite').objectStore('f').put(v, key); } catch { /* plus de place */ } };

let chain = affine;
const flat = (d) => [...new Set([d.p.buffer, d.c.buffer, d.i.buffer, d.u.buffer, d.sol.buffer, ...d.gens.flatMap(([, i, a]) => [i.buffer, ...Object.values(a).map((x) => x[0].buffer)])])];
self.onmessage = ({ data: { id, look, have, i, n, monde, peinte } }) => { chain = chain.then(async () => {
  if (monde) { const k = 'monde:' + monde, old = await kept(k), d = old || maquette(monde); if (!old) keep(await opened, k, d); let pile = null; if (peinte) { pile = await kept('matieres'); if (!pile) { pile = matieres(); keep(await opened, 'matieres', pile); } } return self.postMessage({ monde, d: { ...d, pile } }, old ? flat(d) : []); }
  const own = new Set(have), all = gather(look), keys = all.map(([k]) => k), mine = all.filter(([k], q) => q % n === i && !own.has(k));
  const db = await opened, old = await Promise.all(mine.map(([k]) => kept(k)));
  mine.forEach(([k, make], q) => { const g = old[q] || pack(make()); if (!old[q]) keep(db, k, g); self.postMessage({ k, g }, old[q] ? [] : [...new Set([...Object.values(g.a).map((x) => x[0].buffer), g.i.buffer])]); });
  self.postMessage({ id, keys });
}); };
self.postMessage({ hello: true });
