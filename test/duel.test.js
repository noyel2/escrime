import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel } from '../src/duel.js';
import { FOES } from '../src/foes.js';

const plain = { ...FOES[0], slip: 0, save: 0, chain: 0, trick: 0 };
const make = (over) => { const ev = []; return [new Duel({ ...plain, ...over }, (t) => ev.push(t)), ev]; };
const until = (d, s) => { for (let i = 0; i < 9999 && d.o.state !== s && !d.over; i++) d.step(1 / 120); };
const run = (d, s) => { for (let i = 0; i < s * 120; i++) d.step(1 / 120); };

test('balayer sa lame au repos l’ouvre, piquer la cible touche', () => {
  const [d] = make(); d.swipe(1); assert.equal(d.o.state, 'open'); run(d, 0.25); d.tap(true); run(d, 0.2); assert.deepEqual(d.score, [1, 0]);
});
test('parer pendant l’attaque ouvre l’adversaire', () => {
  const [d] = make({ drop: 0 }); until(d, 'strike'); d.swipe(-1); assert.equal(d.o.state, 'open'); assert.equal(d.rally, 1);
});
test('ne rien faire : on se fait toucher', () => { const [d] = make({ drop: 0 }); run(d, 6); assert.deepEqual(d.score, [0, 1]); });
test('balayer trop tôt ne pare pas', () => {
  const [d, ev] = make({ drop: 0 }); until(d, 'wind'); d.swipe(1); assert.equal(d.o.state, 'wind'); assert.ok(ev.includes('early'));
});
test('prise en main : balayer trop tôt ne bloque jamais la suite', () => {
  const [d] = make({ drop: 0 }); d.script = true; d.attack(); d.swipe(1); d.swipe(1); until(d, 'strike'); d.swipe(1); assert.equal(d.o.state, 'open');
});
test('piquer à côté ne touche pas, piquer sans ouverture est paré', () => {
  const [d, ev] = make(); d.tap(true); run(d, 0.2); assert.ok(ev.includes('saved')); d.reset(); d.open(); d.tap(false); run(d, 0.2); assert.deepEqual(d.score, [0, 0]);
});
test('un appui dans les temps compte même au dernier moment', () => {
  const [d] = make(); d.open(); d.o.t = d.o.dur - 0.01; d.tap(true); run(d, 0.2); assert.deepEqual(d.score, [1, 0]);
});

function bout(foe, k) {
  let q = null; const wait = (a) => a + (Math.random() + Math.random() - 1) * k.jit;
  const d = new Duel(foe, (t) => {
    if (k.scribble) return;
    if (t === 'strike') q = [wait(k.react), () => d.swipe(1)];
    else if (t === 'open') q = [wait(k.react + 0.12), () => d.tap(Math.random() > k.miss)];
    else if (t === 'miss') q = [0.4, () => d.tap(Math.random() > k.miss)];
    else if (t === 'wind' && Math.random() < k.nervous) q = [0.2, () => d.swipe(1)];
    else if (t === 'closed') q = [0.5, () => d.swipe(1)];
  });
  let n = 0;
  while (Math.max(...d.score) < 5 && n++ < 1e5) {
    if (d.over) { d.reset(); q = k.scribble ? null : [0.6, () => d.swipe(1)]; }
    if (k.scribble && n % 25 === 0) { d.swipe(1); if (n % 50 === 0) d.tap(Math.random() < 0.15); }
    if (q && (q[0] -= 1 / 120) <= 0) { const f = q[1]; q = null; f(); }
    d.step(1 / 120);
  }
  return d.score[0] === 5;
}
test('équilibrage : facile à prendre en main, dur à finir', () => {
  const rate = (f, k) => { let w = 0; for (let i = 0; i < 400; i++) w += bout(f, k); return Math.round(w / 4); };
  const rows = FOES.map((f) => ({ nom: f.name, debutant: rate(f, { react: 0.56, jit: 0.24, miss: 0.2, nervous: 0.15 }), bon: rate(f, { react: 0.4, jit: 0.14, miss: 0.07, nervous: 0.04 }), gribouille: rate(f, { scribble: true }) }));
  console.table(rows);
  assert.ok(rows[0].debutant > 90); assert.ok(rows[1].debutant > 55); assert.ok(rows[4].debutant < 35); assert.ok(rows[4].bon > 45); assert.ok(rows[4].gribouille < 40);
});
