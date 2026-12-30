// Les essais : la lame suit la main, les règles tiennent, et taper au hasard ne gagne jamais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PISTES } from '../src/pistes.js';
import { CAST } from '../src/foes.js';
const lui = CAST.find((f) => f.id === 'anselme'), DT = 1 / 60;
const jouer = (P, f, max = 60) => { const d = new P.C(lui, () => {}); for (let t = 0; t < max && Math.max(...d.score) < 5; t += DT) { if (d.over) d.enGarde(); f(d, t); d.tick(DT); } return d; };
const chaque = (t, n) => Math.floor(t * n) !== Math.floor((t - DT) * n);

test('la pointe va où va le pouce, dans toutes les directions', () => {
  const P = PISTES.find((p) => p.id === 'double'), ou = {};
  for (const [n, x, y] of [['g', -0.9, 0], ['d', 0.9, 0], ['h', 0, 0.9], ['b', 0, -0.9]]) { const d = new P.C(lui, () => {}); d.think = () => {}; for (let i = 0; i < 40; i++) { d.input.x = x; d.input.y = y; d.tick(DT); } ou[n] = { t: [...d.me.sword.t], h: [...d.me.sword.h] }; }
  assert.ok(ou.d.t[0] - ou.g.t[0] > 0.6, 'gauche-droite'); assert.ok(ou.h.t[1] - ou.b.t[1] > 0.6, 'haut-bas'); assert.ok(ou.h.h[1] - ou.b.h[1] < 0.3, 'en bas, c’est la pointe qui descend, pas la main');
});
test('taper au hasard perd, sur chaque piste', () => {
  for (const p of PISTES.filter((p) => p.id !== 'traits')) { let n = 0; for (let i = 0; i < 4; i++) { const d = jouer(p, (d, t) => { if (chaque(t, 5)) d.double ? d.double(false) : d.lunge(); }); n += d.score[0] > d.score[1]; } assert.ok(n <= 1, `${p.id} : ${n} sur 4`); }
});
test('la double tape : un pas de loin, la touche de près, un bond en bas', () => {
  const P = PISTES[0], d = new P.C(lui, () => {}); d.think = () => {}; const loin = d.gap; assert.ok(loin > d.portee); d.double(false); assert.equal(d.me.state, 'dash'); for (let i = 0; i < 40; i++) d.tick(DT); assert.ok(d.gap < loin - 0.7);
  d.double(true); assert.equal(d.me.state, 'dash'); for (let i = 0; i < 40; i++) d.tick(DT); d.me.z = d.him.z - 2.6; d.double(false); assert.equal(d.me.state, 'lunge');
});
test('parer puis esquiver gagne ; ne faire que reculer perd', () => {
  const P = PISTES[0], joue = (alterne) => { let k = 0, w = false; return (d) => { if (d.threat && !w) k++; w = d.threat; if (d.threat) { if (!alterne || k % 2) { if (d.him.t > 0.15) d.double(true); } else { d.input.x = d.him.o[0] * 0.95; d.input.y = d.him.o[1] * 0.95; } } else if (d.atoi) d.double(false); }; };
  let a = 0, b = 0; for (let i = 0; i < 6; i++) { const u = jouer(P, joue(true)), v = jouer(P, joue(false)); a += u.score[0] > u.score[1]; b += v.score[0] > v.score[1]; } assert.ok(a > b, `alterné ${a}, recul seul ${b}`); assert.ok(b <= 2, `recul seul : ${b}`);
});
test('le ralenti accompagne chaque attaque, et repart au contact', () => {
  const P = PISTES[0], d = new P.C(lui, () => {}); let bas = 1, apres = 0; for (let t = 0; t < 20; t += DT) { if (d.over) d.enGarde(); if (d.threat && !d.him.lu) bas = Math.min(bas, d.cours); if (d.threat && d.him.t > 0.2) { d.input.x = d.him.o[0] * 0.95; d.input.y = d.him.o[1] * 0.95; } if (d.him.state === 'parried') apres = Math.max(apres, d.cours); d.tick(DT); }
  assert.ok(bas < 0.6 && bas > 0.3, `ralenti ${bas}`); assert.ok(apres > 0.95);
});
