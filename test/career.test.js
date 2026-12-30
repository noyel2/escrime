import test from 'node:test';
import assert from 'node:assert/strict';
import { Career, SEMAINES, CATS, fencer, placeOf, DEFIS, medaille } from '../src/career.js';
import { CAST } from '../src/foes.js';
import { RAYONS, tune, lookOf, item } from '../src/gear.js';

const box = (s = {}) => ({ s, get() { return JSON.parse(JSON.stringify(this.s)); }, set(o) { Object.assign(this.s, JSON.parse(JSON.stringify(o))); } });
const seed = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const best = (k) => k.semaine.filter((q) => q.ok).at(-1).i;
/** Joue une saison : p = chance de gagner un assaut. */
const saison = (k, p, r) => { const s = k.c.sais; let n = 0; while (k.c.sais === s) { if (!k.cup) assert.ok(k.entrer(best(k))); const o = k.resultat(r() < p, { recu: 3, bag: {} }); k.encaisse(o); n++; assert.ok(n < 60); } return n; };

test('le classement compte cent tireurs, tous différents, tous dessinables', () => {
  const k = new Career(box()), t = k.table(); assert.equal(t.length, 100); assert.equal(new Set(t.map((x) => x.id)).size, 100); assert.equal(t.at(-1).id, 'moi'); assert.equal(k.rang, 100); assert.equal(t[0].id, 'corbeau');
  for (const { id } of t) if (id !== 'moi') { const f = fencer(id); for (const n of ['guard', 'tell', 'window', 'travel', 'solid', 'react', 'reach', 'speed']) assert.ok(f[n] > 0 && f[n] < 9, f.name + n); assert.ok(f.look.build && f.name && f.tip && f.fer.length === 2 && f.tempo.length === 2); assert.equal(fencer(id), f); }
  assert.equal(new Set(t.map((x) => (x.id === 'moi' ? '' : fencer(x.id).name))).size, 100);
});
test('plus haut au classement, l’adversaire est plus rapide et laisse moins voir', () => { for (let i = 1; i < CAST.length; i++) assert.ok(CAST[i].tell >= CAST[i - 1].tell - 0.05, CAST[i].name); assert.ok(CAST[0].tell < CAST.at(-1).tell * 0.7); });
test('chaque semaine a un tournoi ouvert à tous', () => { for (const s of SEMAINES) assert.ok(s.some(([k]) => CATS[k].rang === 100)); });
test('un débutant qui perd tout n’est jamais bloqué', () => { const k = new Career(box(), seed(3)); for (let s = 0; s < 3; s++) for (let w = 0; w < 8; w++) { const o = k.semaine.filter((q) => q.ok); assert.ok(o.length, `saison ${s + 1} semaine ${w + 1}`); k.entrer(o[0].i); k.encaisse(k.resultat(false)); if (k.cup) k.encaisse(k.resultat(false)); } });
test('une défaite avant la finale repêche une fois, pas deux', () => { const k = new Career(box(), seed(5)); k.entrer(0); const foe = k.cup.foe; assert.ok(k.resultat(false).repechage); assert.equal(k.cup.tour, 'Repêchage'); assert.notEqual(k.cup.foe, foe); assert.equal(k.c.rival, foe); k.resultat(true); assert.equal(k.cup.r, 1); const o = k.resultat(false); assert.ok(o.fin && !o.titre); assert.equal(k.c.cup, null); assert.equal(k.c.sem, 1); });
test('trois victoires donnent le titre, des points et des places', () => { const k = new Career(box(), seed(7)); k.entrer(0); let o; for (let i = 0; i < 3; i++) { assert.equal(k.cup.r, i); assert.ok(k.cup.foe && k.cup.foe !== 'moi'); const avant = k.c.or; o = k.encaisse(k.resultat(true, { recu: 0 })); assert.equal(k.c.or, avant + o.or); k.encaisse(o); assert.equal(k.c.or, avant + o.or, 'payé une fois'); } assert.ok(o.titre); assert.equal(k.points, 70); assert.ok(o.apres < o.avant); assert.equal(k.c.palmares.length, 1); });
test('le rival revient, et la revanche rapporte', () => { const k = new Career(box(), seed(9)); k.c.rival = 'gaston'; k.entrer(0); assert.ok(k.c.cup.tab.includes('gaston')); while (k.cup.foe !== 'gaston') k.c.cup.tab[1] = 'gaston'; assert.ok(k.resultat(true).lignes.some(([t]) => t === 'Revanche')); assert.equal(k.c.rival, null); });
test('progression : un bon joueur devient numéro un en quelques saisons, un joueur moyen avance encore', () => {
  const run = (p, n) => { const l = []; for (let s = 1; s <= 12; s++) { const r = seed(s * 977), k = new Career(box(), r); for (let i = 0; i < n; i++) saison(k, p, r); l.push([k.rang, k.c.or, k.c.niv]); } l.sort((a, b) => a[0] - b[0]); return l[6]; };
  const T = [[0.8, 1], [0.8, 2], [0.8, 4], [0.8, 6], [0.6, 2], [0.6, 4], [0.45, 3]].map(([p, n]) => [p, n, ...run(p, n)]); console.table(T);
  assert.ok(T[0][2] > 25 && T[0][2] < 85, 'une saison ne suffit pas'); assert.ok(T[3][2] <= 8, 'un fort joueur touche au sommet'); assert.ok(T[4][2] < 90);
});
test('boutique : on paie, on porte, on ne paie pas deux fois ; les pièces rares se gagnent', () => { const k = new Career(box()); k.c.or = 1000; assert.ok(!k.acheter('epees', 'rapiere')); assert.ok(k.acheter('epees', 'azur')); assert.equal(k.c.or, 500); assert.equal(k.c.eq.epees, 'azur'); assert.ok(!k.acheter('epees', 'azur')); assert.equal(k.qualites.detente, 1); k.c.or = 1e6; assert.ok(!k.acheter('masques', 'corbeau')); const o = {}; k.debloque('corbeau', o); assert.ok(k.porter('masques', 'corbeau')); for (const [r, l] of Object.entries(RAYONS)) for (const x of l) { assert.ok(x.p || x.won || x === l[0], x.n); assert.equal(item(r, x.id), x); } assert.ok(lookOf(k.c).build); });
test('les qualités aident sans tout donner, et zéro ne change rien au jeu', () => { for (const f of CAST) { const z = tune(f, {}); for (const n in f) if (typeof f[n] === 'number') assert.equal(z[n], f[n]); const m = tune(f, { oeil: 13, poigne: 13, doigte: 13, detente: 13, calme: 13 }); assert.ok(m.tell > f.tell && m.tell < f.tell * 1.35 && m.guard > f.guard * 0.7 && m.react > f.react && m.react < f.react * 1.5 && m.recover > f.recover && m.poigne === 13); } });
test('une ancienne partie garde ses bottes et ses victoires', () => { const b = box({ rank: 2, bottes: { fente: 1 } }), k = new Career(b); assert.ok(k.c.battus.philippine && !k.c.battus.momo && k.c.bottes.fente === 1); const g = k.c.or; assert.equal(new Career(b).c.or, g); });
test('bottes : bronze, argent, or', () => { const k = new Career(box()); assert.equal(k.botte('fente').medaille, 1); assert.equal(k.botte('fente'), null); for (let i = 0; i < 40; i++) k.botte('fente'); assert.equal(medaille(k.c.bottes.fente), 3); assert.equal(DEFIS.length, new Set(DEFIS.map((d) => d[0])).size); });
