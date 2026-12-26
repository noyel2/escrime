import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, LIVES } from '../src/duel.js';
import { FOES } from '../src/foes.js';

const plain = { ...FOES[0], life: 8, slip: 0, save: 0, flurry: 0, trick: 0, drop: 0 };
const make = (over) => { const ev = []; return [new Duel({ ...plain, ...over }, (t) => ev.push(t)), ev]; };
const until = (d, s) => { for (let i = 0; i < 9999 && d.o.state !== s && !d.over; i++) d.step(1 / 120); };
const run = (d, s) => { for (let i = 0; i < s * 120; i++) d.step(1 / 120); };

test('écarter la lame, puis enchaîner trois touches sans pause', () => {
  const [d] = make(); run(d, 0.2); d.swipe(1); for (let i = 0; i < 3; i++) { until(d, 'open'); d.tap(true); run(d, 0.12); }
  assert.equal(d.him, 5); assert.equal(d.combo, 3); assert.equal(d.over, false);
});
test('parer ouvre l’adversaire, ne rien faire coûte une vie', () => {
  const [d] = make(); until(d, 'strike'); d.swipe(-1); assert.equal(d.o.state, 'open');
  const [e] = make(); until(e, 'strike'); run(e, 1.2); assert.equal(e.me, LIVES - 1); assert.equal(e.streak, 0);
});
test('une rafale demande une parade par coup', () => {
  const [d, ev] = make({ flurry: 1, burst: 1 }); until(d, 'strike'); assert.equal(d.left, 1); d.swipe(1); assert.equal(d.o.state, 'wind'); until(d, 'strike'); d.swipe(1);
  assert.equal(d.o.state, 'open'); assert.equal(ev.filter((x) => x === 'clash').length, 2);
});
test('fougue pleine : l’Assaut, deux coups valent une touche', () => {
  const [d, ev] = make(); d.fury = 0.95; until(d, 'strike'); d.swipe(1); assert.equal(d.o.state, 'rush'); run(d, 0.4);
  for (let i = 0; i < 4; i++) { d.tap(false); run(d, 0.1); } assert.equal(d.him, 6); run(d, 5); assert.ok(ev.includes('rushEnd')); assert.notEqual(d.o.state, 'rush');
});
test('lames bloquées : frotter gagne, ne rien faire perd', () => {
  const [d] = make({ save: 1, bind: 1 }); d.open(); d.tap(true); run(d, 0.1); assert.equal(d.o.state, 'bind'); d.shove(0.7); run(d, 0.02); assert.equal(d.o.state, 'stagger'); until(d, 'open'); assert.equal(d.o.state, 'open');
  const [e] = make({ save: 1, bind: 1 }); e.open(); e.tap(true); run(e, 3); assert.equal(e.me, LIVES - 1);
});
test('prise en main : balayer trop tôt ne bloque jamais la suite', () => {
  const [d] = make(); d.script = true; d.attack(); d.swipe(1); d.swipe(1); until(d, 'strike'); d.swipe(1); assert.equal(d.o.state, 'open');
});
test('le KO termine le duel, avec ses étoiles', () => {
  const [d] = make({ life: 1 }); d.open(); d.tap(true); run(d, 0.2); assert.ok(d.over); assert.equal(d.stars, 3);
});

function bout(foe, k) {
  let q = null, time = 0; const wait = (a) => a + (Math.random() + Math.random() - 1) * k.jit;
  const d = new Duel(foe, (t) => {
    if (k.scribble) return;
    if (t === 'strike') q = [wait(k.react), () => d.swipe(1)];
    else if (t === 'open') q = [wait(k.react + 0.1), () => d.tap(Math.random() > k.miss)];
    else if (t === 'miss') q = [0.35, () => d.tap(Math.random() > k.miss)];
    else if (t === 'wind' && Math.random() < k.nervous) q = [0.2, () => d.swipe(1)];
    else if (t === 'closed') q = [0.5, () => d.swipe(1)];
    else if (t === 'hurt') q = [0.7, () => d.swipe(1)];
  });
  let n = 0;
  while (!d.over && n++ < 1e5) {
    if (k.scribble) { if (n % 25 === 0) d.swipe(1); if (n % 50 === 0) d.tap(Math.random() < 0.15); }
    if (d.o.state === 'bind') d.shove(k.push / 120);
    if (d.o.state === 'rush' && n % 24 === 0) d.flail();
    if (q && (q[0] -= 1 / 120) <= 0) { const f = q[1]; q = null; f(); }
    d.step(1 / 120); time += 1 / 120;
  }
  return [d.him <= 0, time];
}
test('équilibrage : facile à prendre en main, dur à finir', () => {
  const rate = (f, k) => { let w = 0, s = 0; for (let i = 0; i < 400; i++) { const [a, b] = bout(f, k); w += a; s += b; } return [Math.round(w / 4), Math.round(s / 400)]; };
  const rows = FOES.map((f) => { const a = rate(f, { react: 0.52, jit: 0.24, miss: 0.18, nervous: 0.15, push: 0.6 }), b = rate(f, { react: 0.38, jit: 0.14, miss: 0.07, nervous: 0.04, push: 0.9 }); return { nom: f.name, debutant: a[0], secondes: a[1], bon: b[0], gribouille: rate(f, { scribble: true, push: 1 })[0] }; });
  console.table(rows);
  assert.ok(rows[0].debutant > 90); assert.ok(rows[1].debutant > 55); assert.ok(rows[4].debutant < 35); assert.ok(rows[4].bon > 45); assert.ok(rows[4].gribouille < 40);
});
