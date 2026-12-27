// La carrière : un circuit mondial de cent tireurs, des saisons de huit semaines. Aucun rendu ici : tout se teste seul.
import { CAST, STRANGERS, castOf, stranger } from './foes.js';
import { BOSS, bossOf } from './boss.js';
import { RAYONS, QUALITES, item } from './gear.js';
import { BOTTES } from './duel.js';

// rang : place mondiale à avoir pour entrer ; de/a : niveau du tableau
export const CATS = {
  R: { n: 'Critérium régional', rang: 100, de: 52, a: 99, pts: 70, or: 22, coupe: 60, xp: 20 },
  N: { n: 'Open national', rang: 82, de: 32, a: 80, pts: 180, or: 42, coupe: 150, xp: 28 },
  C: { n: 'Coupe du monde', rang: 42, de: 13, a: 50, pts: 460, or: 75, coupe: 340, xp: 38 },
  G: { n: 'Grand Prix', rang: 22, de: 4, a: 28, pts: 950, or: 120, coupe: 700, xp: 50 },
  M: { n: 'Championnat du monde', rang: 12, de: 1, a: 14, pts: 1900, or: 200, coupe: 1800, xp: 70 },
};
export const SEMAINES = [
  [['R', 'Critérium de la Butte', 'club'], ['N', 'Trophée des Remparts', 'chateau']],
  [['R', 'Coupe des Faubourgs', 'club'], ['C', 'Coupe de Budapest', 'opera']],
  [['R', 'Critérium du Moulin', 'chateau'], ['N', 'Open du Grand Théâtre', 'opera'], ['G', 'Grand Prix de Milan', 'verriere']],
  [['R', 'Challenge du Vieux Maître', 'club'], ['C', 'Coupe de Tolède', 'chateau']],
  [['R', 'Critérium du Quai', 'chateau'], ['N', 'Open des Lumières', 'verriere'], ['G', 'Grand Prix de Vienne', 'opera']],
  [['R', 'Coupe du Beffroi', 'chateau'], ['C', 'Coupe de Séoul', 'arene']],
  [['R', 'Coupe des Halles', 'club'], ['N', 'Trophée de la Garde', 'chateau'], ['G', 'Grand Prix de Paris', 'verriere']],
  [['R', 'Critérium de la Dernière Lame', 'club'], ['N', 'Championnat de France', 'verriere'], ['M', 'Championnat du monde', 'arene']],
];
export const SECRET = 6;      // légendes à vaincre avant que L'Ombre se montre
export const TOURS = ['Quart de finale', 'Demi-finale', 'Finale'], PART = [0.12, 0.35, 0.62, 1];
const CURVE = [[1, 4800], [3, 4250], [6, 3500], [10, 2800], [15, 2250], [21, 1750], [26, 1430], [37, 980], [50, 640], [64, 370], [78, 190], [90, 80], [99, 30]];
const PALIERS = [[90, 80], [75, 130], [60, 200], [50, 300], [40, 400], [26, 600], [14, 900], [10, 1200], [5, 1800], [1, 5000]];
// Blasons : les paliers de l'escrime française, puis les métaux
export const BLASONS = [['Blason jaune', '#f0c419'], ['Blason rouge', '#d6303a'], ['Blason bleu', '#2f6bff'], ['Blason vert', '#1fa35c'], ['Blason de bronze', '#b0763c'], ['Blason d’argent', '#c3cad6'], ['Blason d’or', '#f2b92e'], ['Maître d’armes', '#9b6be0']];
export const blason = (niv) => BLASONS[Math.min(BLASONS.length - 1, Math.floor((niv - 1) / 4))];
/** Un défi par assaut : varier son escrime rapporte. Il ne coûte rien à celui qui l'ignore. */
export const DEFIS = [['tete', 'Touche au masque'], ['jambe', 'Touche à la jambe'], ['riposte', 'Marque sur une riposte'], ['bond', 'Marque sur un bond'], ['uneDeux', 'Trompe sa parade d’un une-deux'], ['parades3', 'Réussis trois parades'], ['contre', 'Marque pendant qu’il prépare'], ['recu2', 'Ne reçois pas plus de deux touches'], ['battement', 'Bats sa lame, puis touche'], ['echange6', 'Tiens un échange de six actions']];
export const MEDAILLES = [1, 8, 25], medaille = (n = 0) => MEDAILLES.filter((m) => n >= m).length;
const xpFor = (niv) => 60 + 34 * (niv - 1), hash = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };

const PLACE = new Map(CAST.map((f) => [f.id, f.rank])); { let r = 1; for (let n = 0; n < STRANGERS && r < 100; n++) { while ([...PLACE.values()].includes(r)) r++; if (r < 100) PLACE.set('j' + n, r); } }
const WORLD = [...PLACE].sort((a, b) => a[1] - b[1]).map(([id]) => id), faces = new Map();
export const placeOf = (id) => PLACE.get(id);
export const fencer = (id) => castOf(id) || faces.get(id) || (faces.set(id, stranger(+id.slice(1), PLACE.get(id))), faces.get(id));
const curve = (r) => { const i = Math.max(1, CURVE.findIndex(([k]) => r <= k)), [a, x] = CURVE[i - 1], [b, y] = CURVE[i]; return Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * (r - a) / (b - a)); };

export const fresh = () => ({ v: 1, nom: '', or: 120, niv: 1, xp: 0, pts: 0, q: {}, lecons: 0, own: { epees: ['club'], tenues: ['club'], masques: ['nu'], coiffes: ['nue'] }, legendes: {}, eq: { epees: 'club', tenues: 'club', masques: 'nu', coiffes: 'nue', couleur: 0 }, corps: 0, peau: 1, coiffe: 'meche', teinte: 1, sais: 1, sem: 0, res: Array(8).fill(0), best: 100, palier: 0, cup: null, battus: {}, bottes: {}, palmares: [], rival: null, bilan: null, stats: { v: 0, d: 0, t: 0 } });

export class Career {
  /** store : { get, set } ; une ancienne partie garde ses bottes et reçoit de quoi s'équiper. */
  constructor(store, rng = Math.random) {
    this.store = store; this.rng = rng; const s = store.get(), old = s.carriere;
    this.c = { ...fresh(), ...old }; for (const k of ['own', 'eq', 'stats']) this.c[k] = { ...fresh()[k], ...old?.[k] };
    if (!old) { this.c.bottes = { ...s.bottes }; if (s.rank) { this.c.or += 120 * s.rank; ['gaston', 'philippine', 'momo', 'odile', 'anselme'].slice(0, s.rank).forEach((id) => { this.c.battus[id] = 1; }); if (this.c.battus.anselme) this.c.own.masques.push('maitre'); } this.save(); }
  }
  save() { this.store.set({ carriere: this.c }); }

  // --- Classement ---------------------------------------------------------------
  pointsOf(id) { const r = PLACE.get(id), t = this.c.sais * 8 + this.c.sem, k = Math.floor(t / 3), f = t / 3 - k, q = hash(r * 3.7 + k) * (1 - f) + hash(r * 3.7 + k + 1) * f; return Math.round(curve(r) * (1 + (q - 0.5) * 0.13)); }
  get points() { return this.c.res.reduce((a, b) => a + b, 0); }
  get rang() { const p = this.points; return p ? 1 + WORLD.filter((id) => this.pointsOf(id) > p).length : 100; }
  table() { const l = WORLD.map((id) => ({ id, p: this.pointsOf(id) })), p = this.points; l.push({ id: 'moi', p }); return l.sort((a, b) => b.p - a.p || (a.id === 'moi' ? 1 : b.id === 'moi' ? -1 : 0)); }
  get objectif() { const [r, or] = PALIERS[this.c.palier] || []; return r ? { r, or } : null; }

  // --- La saison ------------------------------------------------------------------
  get semaine() { const r = this.rang; return SEMAINES[this.c.sem].map(([k, n, salle], i) => ({ i, k, n, salle, cat: CATS[k], ok: r <= CATS[k].rang })); }
  entrer(i) {
    const q = this.semaine[i], { c } = this; if (c.cup || !q?.ok) return false;
    const range = WORLD.filter((id) => PLACE.get(id) >= q.cat.de && PLACE.get(id) <= q.cat.a), T = [], take = (l) => { const id = l[Math.floor(this.rng() * l.length)]; if (id) { T.push(id); range.splice(range.indexOf(id), 1); } };
    if (c.rival && range.includes(c.rival)) take([c.rival]);                                   // celui qui t'a battu te retrouve
    for (let n = 0; n < 2; n++) take(range.filter((id) => castOf(id))); while (T.length < 7) take(range);
    if (q.k === 'M' && !T.includes('corbeau')) T[T.findIndex((id) => id !== c.rival)] = 'corbeau';
    T.sort((a, b) => PLACE.get(b) - PLACE.get(a)); const [e, f, g, ...h] = T; if (this.rng() < 0.5) h.reverse();
    c.cup = { i, r: 0, tab: ['moi', e, f, g, ...h], win: [[], []], rep: 0, defi: this.defi() }; this.save(); return true;
  }
  defi() { return Math.floor(this.rng() * DEFIS.length); }
  get cup() { const { cup } = this.c; if (!cup) return null; const [k, n, salle] = SEMAINES[this.c.sem][cup.i]; return { ...cup, k, n, salle, cat: CATS[k], tour: cup.rep === 1 ? 'Repêchage' : TOURS[cup.r], foe: this.foeId, defiTxt: DEFIS[cup.defi][1] }; }
  get foeId() { const { cup } = this.c; return cup.rep === 1 ? cup.repFoe : cup.r === 0 ? cup.tab[1] : cup.r === 1 ? cup.win[0][1] : cup.win[1][1]; }
  duelOf(a, b) { const w = (id) => PLACE.get(id) ** 0.7; return this.rng() < w(b) / (w(a) + w(b)) ? a : b; }

  /** L'assaut est fini : gains, points, tableau, blason. `m` : ce qui s'est passé { parades, echange, recu, bag }. */
  resultat(won, m = {}) {
    const { c } = this, u = this.cup, q = u.cat, foe = u.foe, out = { won, or: 0, xp: 0, lignes: [], avant: this.rang, fin: false }, gain = (or, t) => { out.or += or; out.lignes.push([t, or]); };
    const prime = 1 + this.prime / 100, r = c.cup.r; c.stats[won ? 'v' : 'd']++;
    if (won) {
      gain(Math.round((q.or * (1 + 0.35 * r)) * prime), 'Victoire'); if (c.rival === foe) { gain(q.or, 'Revanche'); c.rival = null; }
      if (this.reussi(DEFIS[c.cup.defi][0], m)) { out.defi = true; gain(Math.round(q.or * 0.6), 'Défi réussi'); }
      if (castOf(foe) && !c.battus[foe]) out.nouveau = foe; c.battus[foe] = (c.battus[foe] || 0) + 1; this.debloque(foe, out);
    } else c.rival = foe;
    this.gagneXp(Math.round(q.xp * (won ? 1 + 0.25 * r : 0.45)), out);
    if (won) {
      if (c.cup.rep === 1) c.cup.rep = 2;                                                       // repêché : il reprend sa place au tour suivant
      if (r === 2) return this.cloture(3, out);
      const t = c.cup; if (r === 0) t.win[0] = ['moi', this.duelOf(t.tab[2], t.tab[3]), this.duelOf(t.tab[4], t.tab[5]), this.duelOf(t.tab[6], t.tab[7])]; else t.win[1] = ['moi', this.duelOf(t.win[0][2], t.win[0][3])];
      t.r++; t.defi = this.defi();
    } else if (!c.cup.rep && r < 2) {                                                          // comme sur les vraies pistes : une seconde chance, une seule
      const l = WORLD.filter((id) => PLACE.get(id) >= q.de && PLACE.get(id) <= q.a && !c.cup.tab.includes(id)); Object.assign(c.cup, { rep: 1, repFoe: l[Math.floor(this.rng() * l.length)], defi: this.defi() }); out.repechage = true;
    } else return this.cloture(r, out);
    this.save(); return out;
  }
  cloture(place, out) {
    const { c } = this, u = this.cup; c.res[c.sem] = Math.round(u.cat.pts * PART[place]); out.points = c.res[c.sem]; out.fin = true; out.titre = place === 3;
    if (place === 3) { out.or += u.cat.coupe; out.lignes.push(['Titre', u.cat.coupe]); c.palmares.unshift([u.k, u.n, c.sais]); this.debloque(u.k, out); }
    c.cup = null; const rang = out.apres = this.rang; c.best = Math.min(c.best, rang);
    while (PALIERS[c.palier] && rang <= PALIERS[c.palier][0]) { const [r, or] = PALIERS[c.palier++]; out.or += or; out.lignes.push([r === 1 ? 'Numéro un mondial' : `Top ${r}`, or]); } if (rang === 1) this.debloque('rang1', out);
    c.sem++; if (c.sem >= SEMAINES.length) { c.sem = 0; c.sais++; c.bilan = { sais: c.sais - 1, rang, titres: c.palmares.filter((x) => x[2] === c.sais - 1).length }; }
    c.or += out.or; out.paye = true; this.save(); return out;
  }
  /** Les gains d'un assaut intermédiaire se versent ici, une seule fois. */
  encaisse(out) { if (out.paye) return out; out.paye = true; this.c.or += out.or; this.save(); return out; }
  reussi(id, m) { const b = m.bag || {}; return id === 'parades3' ? m.parades >= 3 : id === 'recu2' ? m.recu <= 2 : id === 'echange6' ? m.echange >= 6 : id === 'riposte' ? !!(b.riposte || b.parfaite || b.contreRiposte) : id === 'uneDeux' ? !!(b.uneDeux || b.uneDeuxTrois) : !!b[id]; }
  debloque(cle, out) { for (const [rayon, l] of Object.entries(RAYONS)) for (const x of l) if (x.won === cle && !this.c.own[rayon].includes(x.id)) { this.c.own[rayon].push(x.id); (out.cadeaux ||= []).push(x.n); } }
  // --- Les Légendes -------------------------------------------------------------------
  get vaincues() { return BOSS.filter((f) => this.c.legendes[f.id]).length; }
  /** Toutes t'attendent dès le premier jour. L'Ombre, elle, ne sort que si tu en as battu assez. */
  ouverte(id) { return id !== 'ombre' || this.vaincues >= SECRET; }
  legende(won, id) {
    const { c } = this, f = bossOf(id), n = f.etoiles, out = { won, or: 0, xp: 0, lignes: [], fin: true }, gain = (or, t) => { out.or += or; out.lignes.push([t, or]); }, avant = this.ouverte('ombre'); c.stats[won ? 'v' : 'd']++;
    if (!won) gain(8 + 4 * n, 'Bel effort'); else { const neuf = !c.legendes[id]; c.legendes[id] = (c.legendes[id] || 0) + 1; gain(Math.round((neuf ? 160 * n : 24 + 14 * n) * (1 + this.prime / 100)), neuf ? 'Légende vaincue' : 'Victoire'); if (neuf) { out.legende = true; out.nouveau = id; this.debloque(id, out); if (!avant && this.ouverte('ombre')) out.ombre = true; } }
    this.gagneXp(won ? 26 + 10 * n : 12, out); return this.encaisse(out);
  }
  /** Partie rapide : on y joue pour jouer ; elle paie un peu. */
  rapide(won) { const out = { won, or: won ? 15 : 5, xp: 0, lignes: [], fin: true, rapide: true }; this.gagneXp(won ? 10 : 4, out); return this.encaisse(out); }

  // --- Toi --------------------------------------------------------------------------
  gagneXp(n, out = {}) { const { c } = this; out.xp = n; c.xp += n; while (c.xp >= xpFor(c.niv)) { c.xp -= xpFor(c.niv); c.niv++; c.pts++; out.niveau = c.niv; } return out; }
  get part() { return this.c.xp / xpFor(this.c.niv); }
  /** Tes qualités, plus ce que ton épée y ajoute. */
  get qualites() { const e = item('epees', this.c.eq.epees).q; return Object.fromEntries(QUALITES.map(([k]) => [k, (this.c.q[k] || 0) + (e[k] || 0)])); }
  get prime() { return item('tenues', this.c.eq.tenues).b + item('masques', this.c.eq.masques).b + item('coiffes', this.c.eq.coiffes).b; }
  progresse(k) { const { c } = this; if (c.pts < 1 || (c.q[k] || 0) >= 10) return false; c.pts--; c.q[k] = (c.q[k] || 0) + 1; this.save(); return true; }
  get prixLecon() { return Math.round(180 * 1.28 ** this.c.lecons / 10) * 10; }
  lecon() { const { c } = this, p = this.prixLecon; if (c.or < p) return false; c.or -= p; c.lecons++; c.pts++; this.save(); return true; }
  acheter(rayon, id) { const { c } = this, x = item(rayon, id); if (x.won || c.own[rayon].includes(id) || c.or < x.p) return false; c.or -= x.p; c.own[rayon].push(id); c.eq[rayon] = id; this.save(); return true; }
  porter(rayon, id) { if (!this.c.own[rayon].includes(id)) return false; this.c.eq[rayon] = id; this.save(); return true; }
  /** Le carnet du maître : chaque botte se travaille, du bronze à l'or. Rend la médaille gagnée, s'il y en a une. */
  botte(id) { const { c } = this; if (!BOTTES[id]) return null; const a = medaille(c.bottes[id]), n = c.bottes[id] = (c.bottes[id] || 0) + 1, b = medaille(n), or = b > a ? [0, 15, 60, 200][b] : 0; c.or += or; this.save(); return b > a ? { id, medaille: b, or } : null; }
}
