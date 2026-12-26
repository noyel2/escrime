import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, REACH } from '../src/duel.js';
import { FOES } from '../src/foes.js';

const run = (d, s) => { for (let i = 0; i < s * 120 && !d.over; i++) d.step(1 / 120); };
const make = (over = {}, r = 0.5) => { const ev = []; const d = new Duel({ ...FOES[0], ...over }, (t, x) => ev.push([t, x]), () => r); d.passive = true; return [d, ev]; };
const place = (d, gap) => { d.pz = -gap / 2; d.oz = gap / 2; };

test('une fente à distance, côté ouvert, touche', () => {
  const [d, ev] = make(); place(d, 2.3); d.act('lunge', -d.o.side); run(d, 1);
  assert.deepEqual(d.score, [1, 0]); assert.equal(ev.at(-1)[1].how, 'attaque');
});
test('une fente trop loin ne touche pas', () => {
  const [d, ev] = make(); place(d, REACH + 0.6); d.act('lunge', 1); run(d, 0.4);
  assert.deepEqual(d.score, [0, 0]); assert.ok(ev.some((e) => e[0] === 'short'));
});
test('une fente sur le côté couvert est parée', () => {
  const [d, ev] = make({ cover: 1 }); place(d, 2.3); d.act('lunge', d.o.side); run(d, 0.4);
  assert.deepEqual(d.score, [0, 0]); assert.ok(ev.some((e) => e[0] === 'blocked'));
});
test('parade du bon côté puis riposte', () => {
  const [d] = make(); place(d, 2.4); d.attack(1);
  while (d.o.state === 'wind') d.step(1 / 120);
  d.step(1 / 120); d.act('parry', 1); run(d, 0.2);
  assert.equal(d.o.state, 'stun'); d.act('lunge', -1); run(d, 0.5);
  assert.deepEqual(d.score, [1, 0]); assert.equal(d.stats.ripostes, 1);
});
test('parade du mauvais côté : touché', () => {
  const [d] = make(); place(d, 2.4); d.attack(1);
  while (d.o.state === 'wind') d.step(1 / 120);
  d.act('parry', -1); run(d, 0.5); assert.deepEqual(d.score, [0, 1]);
});
test('le bond en arrière fait tomber l’attaque dans le vide', () => {
  const [d, ev] = make(); place(d, 2.6); d.attack(1); run(d, 0.4); d.act('hop'); run(d, 0.6);
  assert.deepEqual(d.score, [0, 0]); assert.ok(ev.some((e) => e[0] === 'dodge'));
});
test('la feinte ouvre l’autre côté, même contre Odile', () => {
  const [d] = make({ ...FOES[3], parry: 1 }); place(d, 2.4); d.act('feint', 1); run(d, 0.15);
  assert.ok(d.o.fooled); d.act('lunge', -1); run(d, 0.5); assert.deepEqual(d.score, [1, 0]);
});
test('coup double : les deux marquent, sauf à 4 partout', () => {
  for (const [s, want] of [[[0, 0], [1, 1]], [[4, 4], [4, 4]]]) {
    const [d] = make({ cover: 0 }); d.score = [...s]; place(d, 2.4); d.attack(1); run(d, d.o.dur); d.act('lunge', -1); run(d, 0.6);
    assert.deepEqual(d.score, want);
  }
});
test('sortir de la piste donne la touche', () => {
  const [d] = make(); d.move = -1; run(d, 9); assert.deepEqual(d.score, [0, 1]);
});

// Joueur simulé : temps de réaction, erreurs, choix tactiques simples.
export function bout(foe, skill, mode = 'normal') {
  let q = [];
  const d = new Duel(foe, (t, x) => {
    const r = skill.react + Math.random() * 0.09, later = (f, w = r) => q.push([d.time + w, f]);
    if (mode === 'spam') return;
    if (t === 'wind') { q = []; const ok = Math.random() > skill.err; const g = (Math.random() + Math.random() + Math.random() - 1.5) * 2 * skill.jit; later(() => (Math.random() < 0.2 ? d.act('hop') : d.act('parry', ok ? x.side : -x.side)), Math.max(r, x.dur + 0.15 - 0.13 + g)); }
    if ((t === 'parry' || t === 'dodge' || t === 'fooled') && Math.random() < skill.miss) return;
    if (t === 'parry' || t === 'dodge') later(() => d.act('lunge', d.any()), r + 0.02);
    if (t === 'fooled') later(() => d.act('lunge', -x.side), r + 0.04);
  });
  let n = 0;
  while (d.score[0] < 5 && d.score[1] < 5 && n++ < 400000) {
    if (d.over) { d.reset(); q = []; }
    if (mode === 'spam') { d.move = 1; if (d.p.state === 'guard') d.act('lunge', 1); }
    else {
      d.move = d.gap > 2.5 ? 0.8 : 0;
      if (!q.length && d.o.state === 'guard' && d.inReach && Math.random() < 0.006) d.act(Math.random() < 0.55 ? 'feint' : 'lunge', Math.random() < 0.5 ? d.o.side : -d.o.side);
    }
    d.step(1 / 120);
    q = q.filter(([t, f]) => { if (t <= d.time) { f(); return false; } return true; });
  }
  return d.score[0] > d.score[1];
}
test('équilibrage : la difficulté monte, le bourrinage perd', () => {
  const rate = (f, s, m) => { let w = 0; for (let i = 0; i < 300; i++) w += bout(f, s, m); return Math.round(w / 3); };
  const rows = FOES.map((f) => ({ nom: f.name, debutant: rate(f, { react: 0.36, err: 0.25, jit: 0.2, miss: 0.35 }), bon: rate(f, { react: 0.26, err: 0.07, jit: 0.1, miss: 0.1 }), bourrin: rate(f, {}, 'spam') }));
  console.table(rows);
  assert.ok(rows[0].debutant > 55); assert.ok(rows[4].debutant < 60); assert.ok(rows[4].bon > 30);
  for (const r of rows.slice(1)) assert.ok(r.bourrin < 45, r.nom);
});
