import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, REACH, TOUCHES, PISTE } from '../src/duel.js';
import { FOES } from '../src/foes.js';

const make = (o = {}, rng = () => 0.5) => { const ev = [], d = new Duel({ ...FOES[2], ...o }, (t, x) => ev.push([t, x || {}]), rng); d.calm = true; return [d, ev]; };
const at = (d, gap, g = 0.7) => { d.me.z = -gap / 2; d.him.z = gap / 2; d.him.g = d.him.want = g; };
const run = (d, s, f) => { for (let t = 0; t < s; t += 1 / 60) { f?.(d); d.tick(1 / 60); } };
const has = (ev, n) => ev.some((e) => e[0] === n), last = (ev) => ev.findLast((e) => e[0] === 'touch')?.[1];
const until = (d, f, max = 4) => { for (let t = 0; t < max && !f(); t += 1 / 120) d.tick(1 / 120); assert.ok(f(), 'attendu : ' + f); };

test('avancer et reculer ne lancent jamais d’attaque', () => { const [d, ev] = make(); d.input.walk = 1; run(d, 1); d.input.walk = -1; run(d, 1); d.dash(1); run(d, 0.6); d.dash(-1); run(d, 0.6); assert.ok(!has(ev, 'lunge')); });
test('à portée, garde ouverte : la fente touche', () => { const [d, ev] = make(); d.force.guard = 0; at(d, 2.3); d.lunge(); run(d, 0.6); assert.ok(last(ev).me); assert.equal(last(ev).botte, 'fente'); });
test('le temps figé par l’apprentissage ne retient pas la touche', () => { const [d, ev] = make({ chain: 0, trick: 0 }); at(d, 2.35); d.coach = 'parade'; d.prepare('fente', 1, 1, 0); until(d, () => d.ask?.type === 'parade'); d.sweep(1); d.coach = 'touche'; run(d, 0.3); d.force.guard = 0; assert.ok(d.lunge()); run(d, 0.7); assert.ok(last(ev)?.me); });
test('de trop loin, une tape suffit : il avance puis touche', () => { for (const gap of [3, 3.9, 5]) { const [d, ev] = make(); d.force.guard = 0; at(d, gap); d.lunge(); run(d, 1.6); assert.ok(last(ev)?.me, 'écart ' + gap); } });
test('bond avant puis tape : attaque bondie', () => { const [d, ev] = make(); d.force.guard = 0; at(d, 3.6); d.dash(1); run(d, 0.28); d.lunge(); run(d, 0.8); assert.equal(last(ev).botte, 'bond'); });
test('pouce au repos, il tient sa distance', () => { const [d] = make(); d.auto = true; at(d, 4); run(d, 2); assert.ok(d.gap < 3); at(d, 1.9); run(d, 2); assert.ok(d.gap > 2.2); });
test('une tape part toujours en moins d’une seconde, même s’il recule', () => { for (const f of FOES) for (let i = 0; i < 40; i++) { const ev = [], d = new Duel({ ...f, slip: 0 }, (t) => ev.push(t)); d.auto = true; d.next = 1e9; for (let k = 0; k < 60 + i * 5; k++) d.tick(1 / 60); d.force.guard = 0; d.lunge(); for (let k = 0; k < 60 && !ev.includes('touch'); k++) d.tick(1 / 60); assert.ok(ev.includes('touch'), f.name); assert.notEqual(d.reason, 'sortie'); } });
test('il ferme : le temps s’étire, et changer de côté touche', () => { const [d, ev] = make(); d.force.guard = 1; at(d, 2.3); d.lunge(); until(d, () => d.ask?.type === 'degage'); d.tick(1 / 120); assert.ok(d.pace < 0.5); const a = d.ask; assert.ok(d.sweep(a.dir)); run(d, 1); assert.equal(last(ev).botte, 'uneDeux'); });
test('il ferme et on ne fait rien : paré', () => { const [d, ev] = make(); d.force.guard = 1; at(d, 2.3); d.lunge(); run(d, 1.6); assert.ok(has(ev, 'parried')); assert.ok(!last(ev)); });
test('changer du mauvais côté ne sert à rien', () => { const [d] = make(); d.force.guard = 1; at(d, 2.3); d.lunge(); until(d, () => d.ask?.type === 'degage'); assert.ok(!d.sweep(-d.ask.dir)); });
test('son attaque ralentit le temps, la parade dans le bon sens ouvre la riposte', () => { const [d, ev] = make({ chain: 0, trick: 0, counter: 0 }); at(d, 2.4); d.prepare('fente', 1, -1); until(d, () => d.ask?.type === 'parade'); d.tick(1 / 120); assert.ok(d.pace < 0.6); assert.ok(d.sweep(-1)); assert.ok(d.him.open); d.lunge(); run(d, 1); assert.ok(last(ev).me && !last(ev).him); assert.equal(last(ev).botte, 'riposte'); });
test('la parade tardive est parfaite et coupe l’enchaînement', () => { for (const [q, ok] of [[0.1, false], [0.7, true]]) { const [d, ev] = make({ trick: 0 }); at(d, 2.4); d.prepare('fente', 1, 1, 2); until(d, () => d.ask?.type === 'parade' && d.ask.q > q); d.sweep(1); assert.equal(ev.findLast((e) => e[0] === 'parade')[1].perfect, ok); assert.equal(d.him.open, ok); assert.equal(d.him.state, ok ? 'parried' : 'prep'); } });
test('du mauvais côté, on est touché ; l’adversaire facile pardonne', () => { const [d, ev] = make({ trick: 0 }); at(d, 2.4); d.prepare('fente', 1, 1, 0); until(d, () => d.ask?.type === 'parade'); assert.ok(!d.sweep(-1)); assert.ok(!d.sweep(1)); run(d, 1.2); assert.ok(last(ev).him); const [e] = make({ trick: 0, assist: true }); at(e, 2.4); e.prepare('fente', 1, 1, 0); until(e, () => e.ask?.type === 'parade'); assert.ok(e.sweep(-1)); });
test('feinte : parer trop tôt le fait changer de côté, et on peut encore parer', () => { const [d, ev] = make({ chain: 0 }); at(d, 2.4); d.prepare('fente', 1, 1, 0); d.him.trick = true; until(d, () => d.ask?.type === 'parade'); assert.ok(d.ask.feint); assert.ok(!d.sweep(1)); assert.ok(has(ev, 'change')); assert.equal(d.ask.dir, -1); assert.ok(d.sweep(-1)); });
test('le bond arrière esquive une fente, pas une flèche', () => { for (const [k, ok] of [['fente', true], ['fleche', false]]) { const [d, ev] = make({ trick: 0 }); at(d, 2.5); d.prepare(k, 1, 1, 0); until(d, () => d.ask?.type === 'parade'); assert.ok(d.dash(-1)); run(d, 1); assert.equal(has(ev, 'foeShort'), ok, k); assert.equal(!!last(ev)?.him, !ok, k); if (ok) { d.lunge(); run(d, 0.8); assert.equal(last(ev).botte, 'esquive'); } } });
test('la flèche se pare', () => { const [d, ev] = make({ trick: 0 }); at(d, 4); d.prepare('fleche', 1, 1); until(d, () => d.ask?.type === 'parade'); assert.ok(d.sweep(1)); assert.ok(has(ev, 'parade')); });
test('battre sa lame : toujours possible, dans les deux sens, et sa garde finit par céder', () => { const [d, ev] = make({ evade: 0, solid: 1 }); at(d, 2.3); let k = 0; while (!has(ev, 'broken') && k < 30) { assert.ok(d.sweep(k++ % 2 ? 1 : -1)); run(d, 0.12); } assert.ok(k > 5 && k < 20, 'coups : ' + k); assert.ok(d.him.open); });
test('corps à corps : alterner vite repousse, ne rien faire perd', () => { for (const go of [true, false]) { const [d, ev] = make(); d.calm = false; d.next = 99; at(d, 1.75); d.startBind(); let k = 0; run(d, 2.6, () => { if (go && k++ % 8 === 0) d.sweep(k % 16 < 8 ? 1 : -1); }); assert.equal(ev.find((e) => e[0] === 'unbind')[1].won, go); } });
test('taper pendant son attaque : très tôt elle touche, ensuite la parade reste possible', () => { for (const [w, ok] of [[0.02, true], [0.8, false]]) { const [d, ev] = make({ stop: 1, trick: 0 }); at(d, 2.35); d.prepare('fente', 1.6, 1, 0); until(d, () => d.him.t >= d.him.dur * w); assert.equal(d.lunge(), ok); if (ok) { run(d, 1.2); assert.ok(last(ev).me); } else { until(d, () => d.ask?.type === 'parade'); assert.ok(!d.lunge()); assert.ok(d.sweep(1)); } } });
test('feinte voulue : changer de côté dès le départ', () => { const [d, ev] = make({ follow: 0 }, () => 0.9); d.force.guard = 1; at(d, 2.3); d.lunge(); d.tick(1 / 60); assert.ok(d.sweep(-d.me.line)); run(d, 0.8); assert.equal(last(ev).botte, 'uneDeux'); });
test('sortir de la piste donne la touche', () => { const [d, ev] = make(); d.me.z = -PISTE + 0.1; d.him.z = -PISTE + 4; d.input.walk = -1; run(d, 0.6); assert.ok(last(ev).him); });
test('à quatre partout, le double est annulé', () => { const [d, ev] = make(); d.calm = false; d.score = [4, 4]; d.touch(true, true); assert.ok(last(ev).annulled); assert.deepEqual(d.score, [4, 4]); });

// Quatre joueurs simulés, en temps réel, contre chacun
const bots = {
  debutant: { react: [0.36, 0.8], right: 0.75, plan: (d, r) => (r < 0.75 ? d.lunge() : d.sweep(r < 0.88 ? 1 : -1)), every: [0.6, 1.4] },
  bon: { react: [0.24, 0.46], right: 0.92, plan: (d, r) => (r < 0.35 ? d.sweep(r < 0.18 ? 1 : -1) : d.gap < REACH + 0.3 ? d.lunge() : r < 0.8 ? d.dash(1) : 0), every: [0.4, 0.9] },
  fonceur: { mash: (d) => d.lunge(), every: [0.12, 0.2] },
  balayeur: { mash: (d, r) => (r < 0.75 ? d.sweep(r < 0.375 ? 1 : -1) : d.lunge()), every: [0.1, 0.16] },
};
function bout(foe, bot) {
  const d = Object.assign(new Duel(foe), { auto: true }), R = Math.random, dt = 1 / 60, rnd = ([a, b]) => a + R() * (b - a); let t = 0, next = 0.3, seen = '', wait = 0, act = null, last = 1; const st = { n: 0, ex: 0, asks: 0 };
  d.emit = (k, x) => { if (k === 'touch') { st.n++; st.ex += x.n; } };
  while (t < 400) {
    if (d.over) { if (Math.max(...d.score) >= TOUCHES) break; d.enGarde(); next = t + 0.3; seen = ''; act = null; }
if (bot.mash) { if (t > next) { bot.mash(d, R()); next = t + rnd(bot.every); } }
    else {
      const a = d.ask, key = a ? a.type + (a.dir || '') + (a.feint ? 'f' : '') : '';
      if (key !== seen) { seen = key; act = null; if (a) { st.asks++; wait = t + rnd(bot.react); act = a; } }
      if (act?.type === 'bind') { if (t > wait) { d.sweep(last = -last); wait = t + (bot.react[0] < 0.25 ? 0.14 : 0.2); } }
      else if (act && t >= wait) { const right = R() < bot.right; if (act.type === 'touche') d.lunge(); else if (act.feint && right) { act = null; continue; } else d.sweep(right ? act.dir : -act.dir); act = null; next = t + 0.25; }
      else if (!a && t > next && !['prep'].includes(d.him.state)) { bot.plan(d, R()); next = t + rnd(bot.every); }
    }
    d.tick(dt); t += dt;
  }
  return { won: d.score[0] > d.score[1], t, ...st };
}
test('équilibrage : lire le jeu paie, marteler ne paie pas', () => {
  const rows = FOES.map((f) => { const o = { nom: f.name }; for (const [n, b] of Object.entries(bots)) { const g = Array.from({ length: 100 }, () => bout(f, b)); o[n] = g.filter((x) => x.won).length; if (n === 'bon') { const touches = g.reduce((a, x) => a + x.n, 0); o.secParTouche = +(g.reduce((a, x) => a + x.t, 0) / touches).toFixed(1); o.echange = +(g.reduce((a, x) => a + x.ex, 0) / touches).toFixed(1); o.gestesDemandes = +(g.reduce((a, x) => a + x.asks, 0) / touches).toFixed(1); } } return o; });
  console.table(rows);
  assert.ok(rows[0].debutant > 65, 'Gaston accueille'); assert.ok(rows[4].debutant < 35, 'Anselme résiste');
  for (const x of rows) assert.ok(x.bon > 60, x.nom + ' : un bon joueur gagne');
  for (const x of rows.slice(2)) assert.ok(x.fonceur < 30, x.nom + ' : foncer');
  for (const x of rows.slice(3)) assert.ok(x.balayeur < 50, x.nom + ' : marteler');      // Momo pardonne encore un peu
});
