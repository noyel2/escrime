import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, REACH, TOUCHES, PISTE } from '../src/duel.js';
import { BLADE, Sword, cross, closest, len, sub } from '../src/steel.js';
import { FOES, CAST, soften, durcir, forme } from '../src/foes.js';
import { bots, bout } from './bots.js';

const make = (o = {}, rng = () => 0.5) => { const ev = [], d = new Duel({ ...FOES[2], chain: 0, trick: 0, slip: 0, follow: 0, ...o }, (t, x) => ev.push([t, x || {}]), rng); d.calm = true; d.guard = 0; return [d, ev]; };
const at = (d, gap) => { d.me.z = -gap / 2; d.him.z = gap / 2; run(d, 0.25); };
const run = (d, s, f) => { for (let t = 0; t < s; t += 1 / 60) { f?.(d); d.tick(1 / 60); } };
const has = (ev, n) => ev.some((e) => e[0] === n), last = (ev) => ev.findLast((e) => e[0] === 'touch')?.[1];
const until = (d, f, max = 4) => { for (let t = 0; t < max && !f(); t += 1 / 60) { d.tick(1 / 60); } assert.ok(f(), 'attendu : ' + f); };
const hold = (d, x) => { d.input.hand = x; d.input.held = !!x; d.input.idle = 0; };
const attack = (d, line) => { d.me.gx = -line; d.me.b = -0.5 * line; run(d, 0.2); d.attack('fente', 1, line, 0); until(d, () => d.him.state === 'lunge'); };

test('deux lames ne se traversent jamais, même lancées à pleine vitesse', () => {
  for (let k = 0; k < 400; k++) {
    const a = new Sword(), b = new Sword(), mem = {}, v = 2 + k % 13, y = (k % 7) * 0.03; a.set([-0.3, 1, 0], [-0.3, 1.1 + y, BLADE]); b.set([0.1, 1, 1.5], [0.1, 1.2, 1.5 - BLADE]); a.vh = [v, 0, 0]; a.vt = [v, 0, 0]; let side = null;
    for (let i = 0; i < 240; i++) { for (const s of [a, b]) { for (const [x, w] of [[s.h, s.vh], [s.t, s.vt]]) for (let c = 0; c < 3; c++) x[c] += w[c] / 540; s.hold(1 / 540); } cross(a, b, mem); const [s, t, d] = closest(a.h, a.t, b.h, b.t); if (s > 0.02 && s < 0.98 && t > 0.02 && t < 0.98 && len(d) < 0.3) { side ??= Math.sign(d[0]); assert.equal(Math.sign(d[0]), side, 'vitesse ' + v); } else side = null; }
  }
});
test('la lame garde sa longueur : elle ne raccourcit qu’en pliant, pointe plantée', () => { const [d] = make(); at(d, 2.5); let bent = 0; d.lunge(); run(d, 2, () => { const s = d.me.sword, l = len(sub(s.t, s.h)); assert.ok(l < BLADE + 0.004); if (!s.pin && !d.over) assert.ok(l > BLADE - 0.03, String(l)); bent = Math.max(bent, BLADE - l); }); assert.ok(bent > 0.02, 'elle plie à la touche'); });
test('avancer, reculer, bouger la lame ne lancent jamais d’attaque', () => { const [d, ev] = make(); d.input.walk = 1; run(d, 1, () => hold(d, Math.sin(d.time * 20))); d.input.walk = -1; run(d, 1); d.dash(1); run(d, 0.6); d.dash(-1); run(d, 0.6); assert.ok(!has(ev, 'lunge')); assert.ok(!has(ev, 'touch')); });
test('voie libre : la fente touche, à toutes les distances', () => { for (const gap of [1.8, 2.2, 2.5, 2.8, 3, 3.6, 4.4]) { const [d, ev] = make(); at(d, gap); d.lunge(); run(d, 2); assert.ok(last(ev)?.me, 'écart ' + gap); const h = last(ev).hits[0]; assert.ok(h.p[2] < d.him.z + 0.1 && h.into > 0.5); } });
test('une touche, c’est la pointe sur le corps', () => { const [d, ev] = make(); at(d, 2.5); d.lunge(); until(d, () => d.over); const h = last(ev).hits[0], [, a, b, r] = d.bodies[1].parts.find((x) => x[0] === h.zone) || d.forearm(1); assert.ok(Math.abs(len(closest(h.p, [...h.p.slice(0, 2), h.p[2] + 1e-4], a, b)[2]) - r) < 0.06); });
test('pousser sa lame du bon côté l’écarte ; ne rien faire, partir à l’envers ou trop tard ne l’écarte pas', () => {
  for (const line of [1, -1]) for (const [hand, wait, ok] of [[line, 0.1, true], [line, 0.3, true], [-line, 0.1, false], [0, 0, false], [line, 1.5, false]]) { const [d, ev] = make(); at(d, 2.6); attack(d, line); run(d, wait); if (hand) hold(d, hand); run(d, 2); assert.equal(has(ev, 'parade'), ok, `ligne ${line} main ${hand} après ${wait}`); assert.equal(!!last(ev)?.him, !ok); if (ok) assert.ok(has(ev, 'clash')); }
});
test('après la parade, taper riposte et touche', () => { for (const line of [1, -1]) { const [d, ev] = make(); at(d, 2.6); attack(d, line); run(d, 0.25); hold(d, line); until(d, () => has(ev, 'parade')); hold(d, 0); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me && !last(ev).him); assert.match(last(ev).botte, /riposte|parfaite/i); } });
test('de près ou de loin, tout de suite ou un peu après, la riposte a toujours la place de toucher', () => { for (const f of CAST) for (const line of [1, -1]) for (const g of [2, 2.4, 2.9]) for (const w of [0, 0.15, 0.4, 0.7]) { const [d, ev] = make({ ...f, chain: 0, trick: 0, slip: 0, follow: 0 }); d.slowWait = 99; at(d, g); attack(d, line); run(d, 0.15); until(d, () => (hold(d, line), has(ev, 'parade'))); hold(d, 0); run(d, w); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me && !last(ev).him, `${f.name} ligne ${line} écart ${g} attente ${w}`); } });
test('ma lame tenue du bon côté n’est jamais contournée par l’intérieur', () => { for (const f of CAST) for (const line of [1, -1]) for (const b of [1, 0.6]) { const [d, ev] = make({ ...f, chain: 0, trick: 0, slip: 0, follow: 0 }); d.slowWait = 99; at(d, 2.5); d.me.gx = line; hold(d, line); run(d, 0.3, () => hold(d, line)); d.me.b = b * line; d.attack('fente', 1, line, 0); run(d, 1.6, () => hold(d, line)); assert.ok(!last(ev)?.him, `${f.name} ${line} ${b}`); } });
test('une lame immobile n’arrête pas une attaque : la pointe trouve le côté ouvert', () => { for (const f of CAST) for (const mine of [1, -1]) for (const his of [0.55, -0.55]) for (const g of [2.3, 2.6, 2.9, 3.2]) { const [d, ev] = make({ ...f, chain: 0, trick: 0, slip: 0 }); d.moodT = 9; d.him.b = d.him.want = his; d.me.gx = mine; d.me.b = mine * 0.5; at(d, g); d.him.want = his; d.moodT = 9; d.lunge(); run(d, 1.6); assert.ok(last(ev)?.me, `${f.name} moi ${mine} lui ${his} écart ${g}`); } });
test('il ne feinte pas vers une lame qui l’attend déjà', () => { for (const line of [1, -1]) { const [d, ev] = make({ trick: 1 }); d.slowWait = 99; at(d, 2.6); d.me.gx = -line; d.attack('fente', 1, line, 0); run(d, 1.2, () => hold(d, -line)); assert.ok(!has(ev, 'change')); } });
test('après deux défaites, il laisse plus de temps ; jamais avant', () => { assert.equal(soften(FOES[2], 1), FOES[2]); assert.ok(soften(FOES[2], 3).tell > FOES[2].tell); assert.ok(soften(FOES[2], 99).tell < FOES[2].tell * 1.35); });
test('il pare pour de vrai : sa lame rencontre la mienne et ma pointe sort de la ligne', () => { const [d, ev] = make(); at(d, 2.5); d.guard = 1; d.lunge(); run(d, 2.5); assert.ok(has(ev, 'clash')); assert.ok(has(ev, 'parried')); assert.ok(!last(ev)); });
test('passer sous sa parade touche', () => { let n = 0; for (const w of [0.3, -0.3]) for (const wait of [0, 0.05, 0.1]) { const [d, ev] = make(); d.him.want = d.him.b = w; at(d, 2.6); d.guard = 1; d.lunge(); until(d, () => has(ev, 'guarding')); run(d, wait); hold(d, -d.me.line); run(d, 1.5); if (last(ev)?.me) { n++; assert.equal(last(ev).botte, 'uneDeux'); } } assert.ok(n >= 4, n + '/6'); });
test('bond arrière : sa pointe ne trouve que le vide', () => { const [d, ev] = make(); at(d, 2.7); attack(d, 1); d.dash(-1); run(d, 0.6); d.input.walk = -1; until(d, () => has(ev, 'foeShort')); assert.ok(!last(ev)); });
const left = (d) => { d.rest = -0.5; d.enGarde(); };
const engage = (o = {}, push = 1) => { const [d, ev] = make({ evade: 0, ruse: 0, lien: 0.6, ...o }); left(d); at(d, 2.3); run(d, 0.4); until(d, () => { hold(d, push); return d.bind; }); return [d, ev]; };
test('battre sa lame la choque et desserre sa main', () => { let low = 1; const [d, ev] = make({ evade: 0 }); left(d); at(d, 2.2); run(d, 0.4); hold(d, 1); run(d, 0.3, () => { low = Math.min(low, d.him.sword.grip); }); assert.ok(Math.max(0, ...ev.filter((e) => e[0] === 'clash').map((e) => e[1].k)) > 2.5); assert.ok(low < 0.9, 'poigne ' + low); });
test('la garde choisie tient toute seule, doigt levé, sans avancer', () => { for (const x of [1, -1]) { const [d] = make(); at(d, 3.4); const z = d.me.z; run(d, 0.15, () => hold(d, x)); hold(d, 0); run(d, 1.5); assert.equal(d.me.gx, x); assert.ok(d.me.b * x > 0.4 && Math.abs(d.me.hi) < 0.1); assert.equal(d.me.z, z); } });
test('marcher un peu de travers ne change pas la garde', () => { const [d] = make(); const g = d.me.gx; run(d, 0.8, () => { d.input.walk = 1; hold(d, -g * 0.5); }); assert.equal(d.me.gx, g); });
test('rester appuyé sur sa lame lie les fers ; un simple coup, non', () => { const [d, ev] = make({ evade: 0 }); left(d); at(d, 2.3); run(d, 0.4); hold(d, 1); run(d, 0.08); hold(d, 0); run(d, 0.8); assert.ok(has(ev, 'clash') && !has(ev, 'lien')); assert.ok(engage()[0].bind); });
test('lames liées : pousser ouvre un faible, ne rien faire se paie', () => { const [d, ev] = engage({ fer: [0.2, 0.3] }); until(d, () => (hold(d, 1), !d.bind)); assert.equal(ev.findLast((e) => e[0] === 'delie')[1].how, 'gagne'); d.guard = undefined; hold(d, 0); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me && !last(ev).him); assert.equal(last(ev).botte, 'fer'); const [q, e2] = engage({ fer: [0.8, 1.4] }); until(q, () => (hold(q, 0), !q.bind)); assert.equal(e2.findLast((e) => e[0] === 'delie')[1].how, 'perdu'); });
test('se dérober quand il pousse le jette dans le vide ; trop tôt, non', () => { const [d, ev] = engage({ fer: [0.5, 1.2] }); until(d, () => (hold(d, 1), d.bind.heave > 0 && d.bind.heave < 0.45)); hold(d, -1); d.tick(1 / 60); assert.equal(ev.findLast((e) => e[0] === 'delie')[1].how, 'derobe'); run(d, 0.12); hold(d, 0); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me); assert.equal(last(ev).botte, 'derobe'); const [q, e2] = engage(); run(q, 0.2, () => hold(q, 1)); hold(q, -1); q.tick(1 / 60); assert.equal(e2.findLast((e) => e[0] === 'delie')[1].how, 'lache'); });
test('la même lame reste affichée du bon côté pendant toute la lutte', () => { const [d] = engage({ fer: [0.55, 0.6] }); for (let t = 0; t < 1 && d.bind; t += 1 / 60) { hold(d, 1); const s = d.bind.s; d.tick(1 / 60); if (d.bind) assert.equal(d.side(d.me.sword, d.him.sword), s); } });
test('pouce au repos, il tient sa distance', () => { const [d] = make(); d.calm = false; d.next = 1e9; d.foe.speed = 0; d.foe.dance = 0; d.me.z = -2; d.him.z = 2; run(d, 2); assert.ok(d.gap < 3.1); d.me.z = -0.9; d.him.z = 0.9; run(d, 2); assert.ok(d.gap > 2.1); });
test('sortir de la piste donne la touche', () => { const [d, ev] = make(); d.me.z = -PISTE + 0.1; d.him.z = -PISTE + 4; d.input.walk = -1; run(d, 0.6); assert.ok(last(ev).him); });
test('à quatre partout, le double est annulé', () => { const [d, ev] = make(); d.calm = false; d.score = [4, 4]; d.touch(true, true); assert.ok(last(ev).annulled); assert.deepEqual(d.score, [4, 4]); });

test('le tireur pique où il a choisi : masque, corps, jambe', () => { for (const [y, z] of [[1, 'tete'], [0, 'corps'], [-1, 'jambe']]) { const [d, ev] = make(); at(d, 2.3); d.ou = y; d.lunge(); run(d, 1.2); assert.equal(last(ev)?.hits[0].zone, z); } });
test('le pouce ne vise pas : quelle que soit sa hauteur, surtout le corps, rarement la jambe, jamais deux fois de suite', () => {
  const z = {}; let avant = 0; const d = new Duel(FOES[0]); d.me.z = -1.2; d.him.z = 1.2; for (let k = 0; k < 600; k++) { d.input.high = -1; d.input.blade = true; d.me.state = 'guard'; d.him.state = 'guard'; d.tapAt = -9; assert.ok(d.lunge()); const g = d.me.gy; z[g] = (z[g] || 0) + 1; assert.ok(!(g < 0 && avant < 0)); avant = g; } assert.ok(z[0] > 330 && z[1] > 90 && z[-1] < 90, JSON.stringify(z));
});
test('une parade ouvre toujours', () => { for (const line of [1, -1]) { const [d, ev] = make({ chain: 0.9 }); at(d, 2.6); d.me.gx = -line; attack(d, line); d.him.chain = 2; run(d, 0.3); run(d, 0.25, () => hold(d, line)); until(d, () => has(ev, 'parade') || d.over); assert.ok(has(ev, 'parade')); assert.equal(d.him.state, 'parried'); run(d, 0.3); assert.equal(d.him.state, 'parried'); } });
test('haute ou basse, son attaque se pare du même geste de côté', () => { for (const line of [1, -1]) for (const y of [-0.75, 0, 0.75]) { const [d, ev] = make(); at(d, 2.6); d.slowWait = 99; d.attack('fente', 1, line, 0); d.him.hiW = y; run(d, 0.2); run(d, 2.2, () => hold(d, line)); assert.ok(has(ev, 'parade'), `ligne ${line} hauteur ${y}`); } });
test('tenir sa lame du bon côté dès le départ protège, ligne et distance comprises', () => { for (const line of [1, -1]) for (const g of [2.1, 2.5, 2.9]) { const [d, ev] = make(); at(d, g); d.slowWait = 99; attack(d, line); hold(d, line); run(d, 1.5, () => hold(d, line)); assert.ok(has(ev, 'parade'), `ligne ${line} écart ${g}`); } });
test('le moment de vérité : le temps se fige à chaque attaque, le bon geste le relance et pare', () => {
  for (const line of [1, -1]) { const [d, ev] = make(); at(d, 2.6); attack(d, line); until(d, () => d.slowT > 0); run(d, 0.12); assert.ok(d.tick(1 / 60) < 0.0028, 'le temps se fige'); run(d, 0.1); assert.ok(d.slowT > 0); hold(d, line); d.tick(1 / 60); assert.equal(d.slowT, 0); run(d, 0.05); assert.ok(d.tick(1 / 60) > 0.005, 'le temps se relance'); run(d, 1.2); assert.ok(has(ev, 'parade')); assert.ok(d.tick(1 / 60) > 0.016, 'vitesse réelle après le choc'); }
  let slow = 0, n = 0; for (const f of CAST) { const q = new Duel(f, (t, x) => { slow += t === 'slow' && x.on; n += t === 'foeLunge'; }); for (let k = 0; k < 3600; k++) { q.tick(1 / 60); if (q.over) q.enGarde(); } } assert.ok(slow > n * 0.75, `${slow} moments pour ${n} attaques`);
});
test('le bon geste, fait à temps, pare toujours : toute distance, toute hauteur, toute garde', () => {
  let bad = 0, n = 0; for (const f of CAST) for (const line of [1, -1]) for (const g of [1.9, 2.4, 3]) for (const hi of [-0.7, 0, 0.7]) for (const gy of [0, 1, -1]) for (const kind of ['fente', 'fleche']) { const [d, ev] = make({ ...f, chain: 0, trick: 0 }); at(d, g); Object.assign(d.me, { gx: -line, gy, b: -0.5 * line }); run(d, 0.3); d.attack(kind, 1, line, 0); d.him.hiW = hi; until(d, () => d.slowT > 0); run(d, d.slowFull * 0.6); hold(d, line); run(d, 0.15, () => hold(d, line)); hold(d, 0); run(d, 0.8); n++; bad += !has(ev, 'parade') || !!last(ev)?.him; } assert.ok(bad <= n * 0.005, bad + ' ratés sur ' + n);
});
test('pendant le moment, rompre à temps esquive et ouvre la riposte ; trop tard, non', () => {
  for (const f of CAST) for (const line of [1, -1]) for (const kind of ['fente', 'fleche']) for (const [w, ok] of [[0.1, true], [0.6, true], [0.97, false]]) { const [d, ev] = make({ ...f, chain: 0, trick: 0 }); at(d, 2.5); d.me.gx = -line; d.attack(kind, 1, line, 0); until(d, () => d.slowT > 0); const end = d.slowFull * (1 - w); while (d.slowT > end) d.tick(1 / 120); d.dash(-1); until(d, () => has(ev, 'foeShort') || d.over); assert.equal(!d.over, ok, `${f.name} ${kind} ${w}`); if (!ok) continue; run(d, 0.2); d.lunge(); run(d, 1.4); assert.ok(last(ev)?.me && !last(ev).him, f.name + ' riposte'); assert.equal(last(ev).botte, 'esquive'); }
});
test('un seul geste par attaque : le mauvais engage, se reprendre ne sauve plus ; une tape partie trop tôt ne gâche rien', () => {
  const [d, ev] = make(); at(d, 2.6); attack(d, 1); until(d, () => d.slowT > 0); assert.equal(d.lunge(), false); hold(d, -1); d.tick(1 / 60); assert.equal(d.slowT, 0); assert.ok(has(ev, 'faux')); hold(d, 1); run(d, 1); assert.ok(!has(ev, 'parade') && last(ev).him);
  for (const c of [1, -1]) { const [q, e2] = make(); at(q, 2.6); attack(q, 1); until(q, () => q.slowT > 0); q.input.coup = 1; hold(q, 1); run(q, 1); assert.ok(has(e2, 'parade'), 'le bon, d’un coup, pare'); }
});
test('une seule règle : garde fermée, il pare ; lame baissée, ça passe toujours', () => {
  for (const f of FOES) { let ferme = 0; for (let k = 0; k < 150; k++) { const d = new Duel({ ...f, slip: 0 }); d.me.z = -1.2; d.him.z = 1.2; assert.ok(d.lunge()); ferme += !!d.lis; } assert.ok(ferme > 120, `${f.name} fermée ${ferme}/150`); }
  for (const f of CAST) for (let k = 0; k < 12; k++) { const d = new Duel(f, () => {}); d.next = 9; d.moodT = 9; at(d, 2.5); d.next = 9; d.ouvre(); for (let i = 0; i < 90 && !d.faille; i++) d.tick(1 / 60); assert.equal(d.atoi, 'faille', f.name); assert.ok(d.lunge()); assert.ok(!d.lis); run(d, 1.6); assert.deepEqual(d.score, [1, 0], f.name); }
});
test('il baisse sa lame au moins toutes les six attaques, assez longtemps pour le voir et taper, et n’attaque pas pendant', () => {
  for (const f of CAST) { let n = 0, long = 0, on = 0, att = 0, suite = 0, pire = 0; const d = new Duel(f, (e, x) => { if (e === 'prepare' && x.kind !== 'suite') { att += d.him.baisse > 0; pire = Math.max(pire, ++suite); } if (e === 'baisse') suite = 0; }); for (let i = 0; i < 60 * 90; i++) { if (d.over) d.enGarde(); if (d.slowT > 0) hold(d, d.him.line); else hold(d, 0); d.tick(1 / 60); const a = d.atoi === 'faille'; if (a) on++; else if (on) { n++; long += on / 60; on = 0; } } assert.ok(n > 1 && pire <= 7,      /* le tirage au sort peut en ajouter une */ `${f.name} : ${n} ouvertures, ${pire} attaques de suite`); assert.ok(long / n > 0.58, `${f.name} : ${(long / n).toFixed(2)} s`); assert.equal(att, 0); }
});
test('la première fois, le temps attend : parer, riposter, taper quand il baisse', () => {
  const d = new Duel(FOES[0], () => {}); d.lecon = { pare: true, riposte: true, baisse: true }; d.enGarde(); const go = (f, m = 900) => { let i = 0; while (!f() && i++ < m) d.tick(1 / 60); assert.ok(f(), String(f)); }, attend = () => { for (let i = 0; i < 600; i++) d.tick(1 / 60); assert.ok(!d.over); };
  go(() => d.slowT > 0); attend(); assert.ok(d.slowT > 0); hold(d, -d.him.line); d.tick(1 / 60); assert.ok(d.slowT > 0, 'se tromper ne coûte rien'); assert.equal(d.lunge(), false); hold(d, d.him.line); go(() => d.him.state === 'parried'); hold(d, 0); assert.equal(d.lecon.pare, false);
  attend(); assert.equal(d.atoi, 'riposte'); assert.ok(d.lunge()); go(() => d.over); assert.deepEqual(d.score, [1, 0]); d.enGarde(); go(() => d.atoi === 'faille' && d.lecon.baisse, 2000); attend(); assert.equal(d.atoi, 'faille'); assert.ok(d.lunge()); assert.deepEqual(d.lecon, { pare: false, riposte: false, baisse: false });
});
test('sans chercheur de fer, les lames ne se lient jamais', () => { for (const f of CAST.filter((f) => f.lien < 0.45)) { let n = 0; const d = new Duel(f, (e) => { n += e === 'lien'; }); for (let i = 0; i < 3600; i++) { if (d.over) d.enGarde(); hold(d, d.side(d.me.sword, d.him.sword) || 1); d.tick(1 / 60); } assert.equal(n, 0, f.name); } });

test('équilibrage : lire les lames paie, marteler ne paie pas', () => {
  const N = +process.env.N || 30, LIST = process.env.SOLO ? CAST.filter((_, i) => i % 2 === +process.env.SOLO % 2) : FOES, rows = LIST.map((f) => { const o = { nom: f.name }; for (const [n, b] of Object.entries(bots)) { const g = Array.from({ length: N }, () => bout(f, b)), sum = (k) => g.reduce((a, x) => a + (x[k] || 0), 0); o[n] = Math.round(g.filter((x) => x.won).length * 100 / N); if (n === 'bon') Object.assign(o, { secParTouche: +(sum('t') / sum('n')).toFixed(1), chocs: +(sum('ex') / sum('n')).toFixed(1), parades: +(sum('par') / sum('n')).toFixed(2), doubles: +(sum('dbl') / sum('n')).toFixed(2), liens: +(sum('lien') / sum('n')).toFixed(2), gagnes: +((sum('gagne') + sum('derobe')) / sum('lien')).toFixed(2), perdus: +((sum('perdu') + sum('ruse')) / sum('lien')).toFixed(2) }); } return o; });
  console.table(rows); if (process.env.SOLO) return;
  assert.ok(rows[0].debutant > 60, 'Gaston accueille'); assert.ok(rows[4].debutant < 94 && rows[4].debutant < rows[0].debutant, 'Anselme résiste');
  for (const x of rows) assert.ok(x.bon > 60, x.nom + ' : un bon joueur gagne');
  for (const x of rows) { assert.ok(x.fonceur < 20, x.nom + ' : foncer'); assert.ok(x.balayeur < 30, x.nom + ' : marteler'); }
});

test('la touche part d’un seul élan : une tape suffit, à toutes les distances, et le temps ne s’arrête pas', () => {
  for (const f of CAST) for (const gap of [1.8, 2.2, 2.6, 3, 3.6]) { const [d, ev] = make(f); d.guard = 0; at(d, gap); d.next = 9; assert.ok(d.lunge()); let n = 0, lent = 1; while (!d.over && n++ < 240) { d.tick(1 / 60); lent = Math.min(lent, d.cours); } assert.ok(last(ev)?.me && !last(ev).him, `${f.name} ${gap}`); assert.ok(n < 75, `${f.name} ${gap} : ${n} images`); assert.ok(lent > 0.5, `${lent}`); }
});
// Celui qui glisse au hasard et tape sans arrêt : il ne doit gagner contre personne
const MASHERS = {
  partout: (d, t, s) => { const v = d.threat || d.him.state === 'prep'; if (t < s.n) return; if (v) { s.c = -(s.c || 1); hold(d, s.c); s.n = t + 0.2; } else { hold(d, 0); d.lunge(); s.n = t + 0.16; } },
  tape: (d, t, s) => { if (t >= s.n) { d.lunge(); s.n = t + 0.16; } },
  recule: (d, t, s) => { const v = d.slowT > 0; if (v && !s.v) s.a = t + 0.25; s.v = v; if (s.a && t > s.a) { s.a = 0; d.dash(-1); s.n = t + 0.3; } else if (!v && t > s.n) { hold(d, 0); d.lunge(); s.n = t + 0.3; } },
};
test('cliquer partout ne gagne plus : ni glisser au hasard, ni marteler, ni toujours reculer', () => {
  for (const f of CAST) for (const [nom, joue] of Object.entries(MASHERS)) { let won = 0; for (let k = 0; k < 10; k++) { const d = new Duel(f, () => {}), s = { n: 0 }; let t = 0; while (t < 200) { if (d.over) { if (Math.max(...d.score) >= TOUCHES) break; d.enGarde(); } joue(d, t, s); d.tick(1 / 60); t += 1 / 60; } won += d.score[0] > d.score[1]; } assert.ok(won <= 3, `${f.name} ${nom} : ${won}/10`); }
});
test('ton attaque : sa lame ferme un côté ; de l’autre, ça passe, vers elle, il pare et ripostera', () => {
  let pares = 0;
  for (const f of CAST) for (const line of [1, -1]) for (const ok of [true, false]) { const ev = [], d = new Duel({ ...f, slip: 0 }, (e, x) => ev.push([e, x || {}])); at(d, 2.5); d.next = 9; d.ouvT = 9; d.me.gx = line; assert.ok(d.lunge()); let n = 0, vu = null; for (let i = 0; i < 400 && !d.over && !has(ev, 'parried'); i++) { if (d.lis?.on && d.lis !== vu) { vu = d.lis; n++; hold(d, 0); d.input.coup = (d.input.coup || 0) + 1; hold(d, ok ? -vu.c : vu.c); } d.tick(1 / 60); } assert.ok(n > 0); assert.equal(!!last(ev)?.me, ok, `${f.name} ${line} ${ok}`); if (ok) assert.ok(!has(ev, 'parried')); else if (has(ev, 'parried')) pares++; }
  assert.ok(pares > 14, 'parées : ' + pares);
});
test('marteler ne lance qu’une attaque ; une lame qui traîne n’arrête rien, une lame tenue couvre sans ouvrir', () => {
  const [d, ev] = make(); at(d, 4); d.lunge(); for (let i = 0; i < 6; i++) { run(d, 0.1); d.lunge(); } assert.ok(ev.filter((e) => e[0] === 'lunge').length <= 1);
  for (const tenu of [true, false]) { const e2 = [], q = new Duel({ ...FOES[2], follow: 0, trick: 0, feinte: 0, window: 1.1 }, (e, x) => e2.push([e, x || {}]), () => 0.5); at(q, 2.5); q.next = 9; q.ouvT = 9; hold(q, 1); run(q, 0.4, () => hold(q, tenu ? 1 : 0)); q.attack('fente', 1, 1, 0); q.him.voit = false; run(q, 2.5, () => hold(q, tenu ? 1 : 0)); assert.equal(!!last(e2)?.him, !tenu); if (tenu) assert.ok(has(e2, 'repris')); }
});
test('le point ne ment jamais : quand c’est à toi, taper touche, chez tous les adversaires', () => {
  for (const f of CAST) { const vu = { riposte: 0, faille: 0 }; for (let k = 0; k < 14; k++) { let mine = null; const d = new Duel(f, (e, x) => { if (e === 'touch') mine = x; }); d.enGarde(); let tour = '', dit = 0; for (let i = 0; i < 60 * 25 && !d.over; i++) { if (!tour) { hold(d, d.slowT > 0 ? d.him.line : 0); if (d.atoi && ++dit > 1 + k % 12) { hold(d, 0); tour = d.atoi; assert.ok(d.lunge()); } else if (!d.atoi) dit = 0; } d.tick(1 / 60); } if (tour) { vu[tour]++; assert.ok(mine?.me && !mine.him, `${f.name} ${tour} après ${dit} images`); } } assert.ok(vu.riposte + vu.faille > 7, f.name + JSON.stringify(vu)); }
});
test('il charge : reculer esquive presque jusqu’au bout, et la première fois le temps attend', () => {
  for (const f of CAST) for (const part of [0.9, 0.5, 0.15]) { const [d, ev] = make(f); at(d, 3); d.me.gx = -1; d.attack('fleche', 1, 1, 0); assert.ok(d.charge); until(d, () => d.slowT > 0); until(d, () => d.slowT < d.slowFull * part); d.dash(-1); run(d, 1); assert.ok(!last(ev)?.him, `${f.name} ${part}`); }
  const d = new Duel(FOES[1], () => {}); d.lecon = { esquive: true }; d.enGarde(); d.me.z = -1.5; d.him.z = 1.5; d.me.gx = -1; d.attack('fleche', 1, 1, 0); for (let i = 0; i < 700; i++) d.tick(1 / 60); assert.ok(d.slowT > 0 && !d.over); d.dash(-1); for (let i = 0; i < 40; i++) d.tick(1 / 60); assert.ok(!d.over); assert.equal(d.lecon.esquive, false);
});
test('une parade vive l’ouvre, une parade tardive sauve sans plus ; le premier adversaire pardonne', () => {
  const joue = (f, part) => { const [d, ev] = make({ ...f, chain: 0 }); d.calm = false; d.guard = undefined; at(d, 2.5); d.next = 9; d.ouvT = 9; d.me.gx = -1; d.me.b = -0.5; d.attack('fente', 1, 1, 0); Object.assign(d.him, { fake: false, trick: false }); until(d, () => d.slowT > 0); until(d, () => d.slowT < d.slowFull * part); hold(d, 1); until(d, () => has(ev, 'parade') || d.over); hold(d, 0); d.tick(1 / 60); return [d, ev]; };
  const fort = CAST.find((f) => f.id === 'corbeau'), [a] = joue(fort, 0.85), [b, ev] = joue(fort, 0.3), [c] = joue(FOES[0], 0.3); assert.equal(a.atoi, 'riposte'); assert.equal(b.atoi, ''); assert.ok(has(ev, 'repris') && !b.over); assert.equal(c.atoi, 'riposte');
});
test('le jeu suit ta forme : écraser le durcit, perdre le détend, et il reste jouable', () => {
  assert.equal(forme(0, 5, 0), 3); assert.equal(forme(0, 5, 3), 1); assert.equal(forme(2, 5, 4), 2); assert.equal(forme(3, 2, 5), 1); assert.equal(forme(20, 5, 0), 20); assert.equal(forme(-5, 0, 5), -5); assert.equal(forme(undefined, 0, 5), -2);
  for (const f of CAST) { const d = durcir(f, 5), m = durcir(f, -3); assert.ok(d.dur > 0 && d.tell < f.tell && d.tempo[0] > 0); assert.ok(m.dur < 0 && m.tell > f.tell && m.trick >= 0); assert.deepEqual(durcir(f, 0), f); }
  const f = CAST.find((x) => x.id === 'odile'), gagne = (n) => Array.from({ length: 24 }, () => bout(durcir(f, n), bots.expert)).filter((x) => x.won).length; assert.ok(gagne(12) > 7, 'au plus dur, un expert gagne encore');
  const moyen = (n) => Array.from({ length: 24 }, () => bout(durcir(f, n), bots.moyen)).filter((x) => x.won).length; assert.ok(moyen(-4) > moyen(12) + 5);
});
test('le temps ralentit et repart sans à-coup', () => {
  const [d] = make(); at(d, 2.6); attack(d, 1); let p = 1, saut = 0; for (let i = 0; i < 400 && !d.over; i++) { d.tick(1 / 120); saut = Math.max(saut, Math.abs(d.cours - p)); p = d.cours; if (d.slowT > 0 && d.slowT < d.slowFull * 0.5) hold(d, 1); } assert.ok(saut < 0.35, `${saut}`);
});
