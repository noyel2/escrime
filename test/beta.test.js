import test from 'node:test'; import assert from 'node:assert/strict';
import { Beta, MARCHES, FINALE } from '../src/beta.js';
import { CAST } from '../src/foes.js'; import { BOSS } from '../src/boss.js';
const boite = () => { let o = {}; return { get: () => o, set: (x) => { o = JSON.parse(JSON.stringify({ ...o, ...x })); } }; };
test('bêta : les quatorze classiques sont tous là, une fois, et les trois légendes existent', () => {
  assert.deepEqual(MARCHES.flatMap(([, l]) => l).sort(), CAST.map((f) => f.id).sort()); for (const id of FINALE) assert.ok(BOSS.some((f) => f.id === id));
});
test('bêta : quatre adversaires au hasard, un par marche, gardés d’une visite à l’autre, changés quand on recommence', () => {
  const vus = new Set(); for (let i = 0; i < 60; i++) { const b = new Beta(boite()); b.e.forEach((id, j) => assert.ok(MARCHES[j][1].includes(id))); vus.add(b.e.join()); } assert.ok(vus.size > 20);
  const s = boite(), b = new Beta(s), e = [...b.e]; assert.deepEqual(new Beta(s).e, e); b.efface(); b.e.forEach((id, i) => assert.notEqual(id, e[i]));
});
test('bêta : on passe au suivant quand on gagne, pas quand on perd ni quand on quitte', () => {
  const s = boite(), b = new Beta(s), [un, deux] = b.e; assert.ok(b.ouvert(0) && !b.ouvert(1)); b.note(un, [2, 5], true, 30, 'x'); b.note(un, [4, 0], false, 9, 'x'); assert.equal(b.rang, 0);
  b.note(un, [5, 1], true, 30, 'x'); assert.equal(b.rang, 1); assert.equal(b.suivant(un), deux); b.note(un, [1, 5], true, 30, 'x'); assert.equal(b.rang, 1); assert.deepEqual(b.bilan(un).s, [5, 1]); assert.equal(new Beta(s).l.length, 4);
  for (const id of b.e.slice(1)) b.note(id, [5, 3], true, 30, 'x'); assert.equal(b.rang, 4); assert.equal(b.suivant(b.e[3]), 'legende'); b.note(FINALE[1], [5, 4], true, 30, 'x'); assert.ok(b.fini);
});
test('bêta : un seul rapport contient le commentaire et tous les matchs, et tient dans un message', () => {
  const b = new Beta(boite()); b.dire('  top, mais trop dur '); for (let i = 0; i < 40; i++) b.note('anselme', [5, i % 5], true, 40, 'ligne '.repeat(150));
  const t = b.rapport((x) => x, 'tel'); assert.ok(t.length < 16100, t.length); assert.ok(t.includes('COMMENTAIRE : top, mais trop dur\n')); for (let i = 1; i <= 40; i++) assert.ok(t.includes(`\n${i}. anselme`)); assert.ok(t.trimEnd().endsWith('ligne'));
  b.dire(''); assert.ok(!b.rapport((x) => x).includes('COMMENTAIRE'));
});
test('bêta : la leçon est dans le rapport, les trois dernières, et s’efface avec le reste', () => {
  const b = new Beta(boite()); for (let i = 1; i <= 5; i++) b.lecon('LEÇON finie : ' + i); const t = b.rapport((x) => x); assert.ok(!t.includes('finie : 2') && t.includes('finie : 3') && t.includes('finie : 5')); b.efface(); assert.ok(!b.rapport((x) => x).includes('LEÇON'));
});
