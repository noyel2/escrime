import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, REACH, TOUCHES } from '../src/duel.js';
import { FOES } from '../src/foes.js';

const make = (over = {}, calm = true) => { const ev = []; const d = new Duel({ ...FOES[0], reflex: 0, change: 0, track: 0, riposte: 0, ...over }, (t, x) => ev.push([t, x])); d.calm = calm; return [d, ev]; };
const run = (d, s) => { for (let i = 0; i < s * 120 && !d.over; i++) d.step(1 / 120); };
const at = (d, gap, g) => { d.me.z = -gap / 2; d.him.z = gap / 2; d.him.g = d.him.want = g; d.shift = 99; };
const last = (ev) => ev.at(-1);

test('fente à portée dans la ligne ouverte : touche', () => { const [d, ev] = make(); at(d, 2.2, -0.75); d.lunge(1); run(d, 0.4); assert.equal(last(ev)[0], 'touch'); assert.ok(last(ev)[1].me); });
test('fente dans la ligne fermée : parée', () => { const [d, ev] = make(); at(d, 2.2, 0.75); d.lunge(1); run(d, 0.4); assert.ok(ev.some((e) => e[0] === 'parried')); assert.ok(!d.over); });
test('fente hors de portée : trop court', () => { const [d, ev] = make(); at(d, REACH + 1.1, -0.75); d.lunge(1); run(d, 0.6); assert.ok(ev.some((e) => e[0] === 'short')); });
test('aller chercher sa lame pare, puis la riposte touche', () => {
  const [d, ev] = make(); at(d, 2.3, 0); d.prepare(1, 'attaque', -1); run(d, 0.3); d.input.hand = -1; run(d, 0.55); assert.ok(ev.some((e) => e[0] === 'parade'));
  d.lunge(); run(d, 0.4); assert.ok(last(ev)[1].me); assert.equal(d.stats.ripostes, 1); assert.match(d.phrase('Gaston'), /ta parade, ta riposte/);
});
test('ne pas bouger : il touche', () => { const [d, ev] = make(); at(d, 2.3, 0); d.prepare(1, 'attaque', -1); run(d, 1); assert.ok(last(ev)[1].him); });
test('rompre fait tomber son attaque trop court, et il reste à découvert', () => {
  const [d, ev] = make(); at(d, 2.4, 0); d.prepare(1, 'attaque', -1); d.input.walk = -1; run(d, 0.85); assert.ok(ev.some((e) => e[0] === 'foeShort')); assert.ok(d.him.open);
  d.me.z = d.him.z - 2.8; d.me.v = 0; d.input.walk = 0; d.lunge(); run(d, 0.4); assert.ok(last(ev)[1].me, 'la riposte doit porter');
});
test('feinte : il suit la lame avec retard, l’autre ligne s’ouvre', () => {
  const [d, ev] = make({ track: 1 }); at(d, 2.2, 0.75); d.seen = 1; d.input.hand = -1; run(d, 0.15); d.lunge(-1); run(d, 0.4); assert.ok(last(ev)[1].me);
});
test('dégagement : parer trop tôt laisse passer', () => {
  const [d, ev] = make({ change: 1 }); at(d, 2.2, 0); d.prepare(1, 'attaque', -1); d.input.hand = -1; run(d, 1.2); assert.ok(ev.some((e) => e[0] === 'change')); assert.ok(last(ev)[1].him);
});
test('sortir de la piste donne la touche', () => { const [d, ev] = make({}, false); d.input.walk = -1; d.foe.tempo = [99, 99]; run(d, 9); assert.deepEqual(d.score, [0, 1]); });

test('élision du nom', () => { const [d] = make(); d.log = [['lui', 'attaque', 1]]; assert.equal(d.phrase('Odile'), 'Attaque d’Odile.'); assert.equal(d.phrase('Momo'), 'Attaque de Momo.'); });
test('un peu loin, la fente part avec un pas et touche', () => { const [d, ev] = make(); d.rng = () => 0.99; at(d, REACH + 0.4, -0.75); d.lunge(1); run(d, 0.6); assert.ok(last(ev)[1].me); });
test('balayer sa lame ouvre sa garde', () => { const [d, ev] = make({ evade: 0 }); at(d, 2.3, 0.75); assert.ok(d.sweep(1)); d.lunge(-1); run(d, 0.4); assert.ok(last(ev)[1].me); assert.match(d.why(last(ev)[1]), /écarté sa lame/); });
test('taper sa lame marche dans les deux sens, à la suite', () => { const [d, ev] = make({ evade: 0 }); d.rng = () => 0.99; at(d, 2.3, 0.75); for (let i = 0; i < 12; i++) { assert.ok(d.sweep(i % 2 ? 1 : -1)); run(d, 0.12); } assert.equal(ev.filter((e) => e[0] === 'beat').length, 12); });
test('sa lame poussée à droite couvre la droite', () => { const [d, ev] = make({ evade: 0 }); at(d, 2.3, 0); d.rng = () => 0.99; d.sweep(1); d.lunge(1); run(d, 0.3); assert.ok(ev.some((e) => e[0] === 'parried')); });
test('taper sa lame pendant son attaque la dévie', () => { const [d, ev] = make({ change: 0 }); at(d, 2.3, 0); d.input.hand = 0; d.prepare(1, 'attaque', -1); run(d, 0.3); d.sweep(1); assert.ok(ev.some((e) => e[0] === 'parade')); assert.ok(d.him.open); });
test('la main se touche de plus loin, la jambe de plus près', () => { for (const [z, gap, ok] of [['main', REACH + 0.25, true], ['jambe', 2.1, true]]) { const [d, ev] = make(); at(d, gap, 0.75); d.lunge(1, z); run(d, 0.5); assert.equal(!!last(ev)[1].me, ok, z); } });
test('avancer ne déclenche jamais d’attaque', () => { const [d, ev] = make(); d.input.walk = 1; run(d, 4); assert.ok(!ev.some((e) => e[0] === 'lunge')); assert.ok(d.gap < REACH); });
test('chaque touche a son explication', () => { const [d, ev] = make(); at(d, 2.3, 0); d.input.hand = 1; d.prepare(1, 'attaque', -1); run(d, 1); assert.match(d.why(last(ev)[1]), /à droite, la sienne est venue à gauche/); });

function bout(foe, k) {
  let q = [], n = 0, time = 0;
  const later = (w, f) => q.push([w, f]), r = () => k.react + (Math.random() - 0.5) * k.jit;
  const d = new Duel(foe, (t, x) => {
    if (k.spam || k.sweep) return;
    const dodge = Math.random() < 0.2;
    if (t === 'prepare') later(r(), () => { if (dodge) d.flee = d.time + 0.55; else d.input.hand = x.line * (Math.random() < k.err ? -1 : 1); });
    if (t === 'change') later(r(), () => { d.input.hand = x.line; });
    if (t === 'parade' || t === 'foeShort') later(r() * 0.8, () => { if (d.inReach) d.lunge(); });
  });
  while (Math.max(...d.score) < TOUCHES && n++ < 2e5) {
    if (d.over) { d.enGarde(); q = []; d.flee = 0; }
    if (k.sweep) { d.input.walk = d.gap > 2.3 ? 1 : 0; if (!q.length && d.gap < 2.4) { d.sweep(Math.random() < 0.5 ? 1 : -1); if (d.him.state === 'beaten') later(0.24 + Math.random() * 0.12, () => d.lunge(d.opening)); else later(0.3, () => {}); } }
    else if (k.spam) { d.input.walk = 1; if (d.inReach && d.me.state === 'guard') d.lunge(1); }
    else {
      const wary = d.him.state === 'prep' || d.him.state === 'lunge';
      d.input.walk = d.flee > d.time ? -1 : d.gap > 2.45 ? 0.8 : d.gap > REACH - 0.05 && !wary && Math.random() < 0.3 ? 0.5 : d.gap < 2.15 ? -0.6 : 0;
      if (!q.length && !wary && d.inReach && d.me.state === 'guard' && Math.random() < k.drive) {
        const s = -Math.sign(d.him.g) || 1;
        if (Math.random() < k.smart) { d.sweep(-s); later(0.22, () => d.lunge(d.opening)); } else d.lunge(Math.random() < 0.5 ? 1 : -1);
      }
    }
    d.step(1 / 120); time += 1 / 120;
    for (const e of [...q]) if ((e[0] -= 1 / 120) <= 0) { q.splice(q.indexOf(e), 1); e[1](); }
  }
  return [d.score[0] > d.score[1], time];
}
test('équilibrage : la lecture du jeu paie, foncer ne paie pas', () => {
  const rate = (f, k) => { let w = 0, s = 0; for (let i = 0; i < 250; i++) { const [a, b] = bout(f, k); w += a; s += b; } return [Math.round(w / 2.5), Math.round(s / 250)]; };
  const rows = FOES.map((f) => { const a = rate(f, { react: 0.36, jit: 0.2, err: 0.18, drive: 0.01, smart: 0.3 }), b = rate(f, { react: 0.25, jit: 0.1, err: 0.05, drive: 0.012, smart: 0.85 }); return { nom: f.name, debutant: a[0], secondes: a[1], bon: b[0], fonceur: rate(f, { spam: true })[0], balayeur: rate(f, { sweep: true })[0] }; });
  console.table(rows);
  assert.ok(rows[0].debutant > 60); assert.ok(rows[4].debutant < 65); assert.ok(rows[4].bon > 30); for (const x of rows.slice(1)) assert.ok(x.fonceur < 45, x.nom); for (const x of rows.slice(2)) assert.ok(x.balayeur < 85, x.nom);
});
