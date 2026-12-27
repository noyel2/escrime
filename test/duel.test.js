import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, REACH, TOUCHES, PISTE } from '../src/duel.js';
import { BLADE, Sword, cross, closest, len, sub } from '../src/steel.js';
import { FOES, CAST, soften } from '../src/foes.js';
import { bots, bout } from './bots.js';

const suit = (d) => { if (d.estoc && d.estoc.t < 0.02 && !d.mou) d.lunge(); };      // un doigt qui tape juste, sur chaque cercle
const make = (o = {}, rng = () => 0.5) => { const ev = [], d = new Duel({ ...FOES[2], chain: 0, trick: 0, slip: 0, follow: 0, ...o }, (t, x) => ev.push([t, x || {}]), rng); d.calm = true; d.guard = 0; return [d, ev]; };
const at = (d, gap) => { d.me.z = -gap / 2; d.him.z = gap / 2; run(d, 0.25); };
const run = (d, s, f) => { for (let t = 0; t < s; t += 1 / 60) { f?.(d); suit(d); d.tick(1 / 60); } };
const has = (ev, n) => ev.some((e) => e[0] === n), last = (ev) => ev.findLast((e) => e[0] === 'touch')?.[1];
const until = (d, f, max = 4) => { for (let t = 0; t < max && !f(); t += 1 / 60) { suit(d); d.tick(1 / 60); } assert.ok(f(), 'attendu : ' + f); };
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
const engage = (o = {}, push = 1) => { const [d, ev] = make({ evade: 0, ruse: 0, ...o }); left(d); at(d, 2.3); run(d, 0.4); until(d, () => { hold(d, push); return d.bind; }); return [d, ev]; };
test('battre sa lame la choque et desserre sa main', () => { let low = 1; const [d, ev] = make({ evade: 0 }); left(d); at(d, 2.2); run(d, 0.4); hold(d, 1); run(d, 0.3, () => { low = Math.min(low, d.him.sword.grip); }); assert.ok(Math.max(0, ...ev.filter((e) => e[0] === 'clash').map((e) => e[1].k)) > 2.5); assert.ok(low < 0.9, 'poigne ' + low); });
test('la garde choisie tient toute seule, doigt levé, sans avancer', () => { for (const x of [1, -1]) for (const y of [1, 0, -1]) { const [d] = make(); at(d, 3.4); const z = d.me.z; run(d, 0.15, () => { hold(d, x); d.input.high = y; d.input.blade = true; }); hold(d, 0); d.input.blade = false; run(d, 1.5); assert.equal(d.me.gx, x); assert.equal(d.me.gy, y); assert.ok(d.me.b * x > 0.4 && Math.abs(d.me.hi - y) < 0.1); assert.equal(d.me.z, z); } });
test('marcher un peu de travers ne change pas la garde', () => { const [d] = make(); const g = d.me.gx; run(d, 0.8, () => { d.input.walk = 1; hold(d, -g * 0.5); }); assert.equal(d.me.gx, g); });
test('rester appuyé sur sa lame lie les fers ; un simple coup, non', () => { const [d, ev] = make({ evade: 0 }); left(d); at(d, 2.3); run(d, 0.4); hold(d, 1); run(d, 0.08); hold(d, 0); run(d, 0.8); assert.ok(has(ev, 'clash') && !has(ev, 'lien')); assert.ok(engage()[0].bind); });
test('lames liées : pousser ouvre un faible, ne rien faire se paie', () => { const [d, ev] = engage({ fer: [0.2, 0.3] }); until(d, () => (hold(d, 1), !d.bind)); assert.equal(ev.findLast((e) => e[0] === 'delie')[1].how, 'gagne'); d.guard = undefined; hold(d, 0); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me && !last(ev).him); assert.equal(last(ev).botte, 'fer'); const [q, e2] = engage({ fer: [0.8, 1.4] }); until(q, () => (hold(q, 0), !q.bind)); assert.equal(e2.findLast((e) => e[0] === 'delie')[1].how, 'perdu'); });
test('se dérober quand il pousse le jette dans le vide ; trop tôt, non', () => { const [d, ev] = engage({ fer: [0.5, 1.2] }); until(d, () => (hold(d, 1), d.bind.heave > 0 && d.bind.heave < 0.45)); hold(d, -1); d.tick(1 / 60); assert.equal(ev.findLast((e) => e[0] === 'delie')[1].how, 'derobe'); run(d, 0.12); hold(d, 0); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me); assert.equal(last(ev).botte, 'derobe'); const [q, e2] = engage(); run(q, 0.2, () => hold(q, 1)); hold(q, -1); q.tick(1 / 60); assert.equal(e2.findLast((e) => e[0] === 'delie')[1].how, 'lache'); });
test('la même lame reste affichée du bon côté pendant toute la lutte', () => { const [d] = engage({ fer: [0.55, 0.6] }); for (let t = 0; t < 1 && d.bind; t += 1 / 60) { hold(d, 1); const s = d.bind.s; d.tick(1 / 60); if (d.bind) assert.equal(d.side(d.me.sword, d.him.sword), s); } });
test('pouce au repos, il tient sa distance', () => { const [d] = make(); d.calm = false; d.next = 1e9; d.foe.speed = 0; d.foe.dance = 0; d.me.z = -2; d.him.z = 2; run(d, 2); assert.ok(d.gap < 3.1); d.me.z = -0.9; d.him.z = 0.9; run(d, 2); assert.ok(d.gap > 2.1); });
test('sortir de la piste donne la touche', () => { const [d, ev] = make(); d.me.z = -PISTE + 0.1; d.him.z = -PISTE + 4; d.input.walk = -1; run(d, 0.6); assert.ok(last(ev).him); });
test('à quatre partout, le double est annulé', () => { const [d, ev] = make(); d.calm = false; d.score = [4, 4]; d.touch(true, true); assert.ok(last(ev).annulled); assert.deepEqual(d.score, [4, 4]); });

const aimAt = (d, x, y) => { hold(d, x); d.input.high = y; d.input.blade = true; };
test('la tape part à la hauteur de la lame : masque, corps, jambe', () => { for (const [y, z] of [[1, 'tete'], [0, 'corps'], [-1, 'jambe']]) { const [d, ev] = make(); at(d, 2.3); run(d, 0.4, () => aimAt(d, 0.8, y)); d.lunge(); run(d, 1.2, () => aimAt(d, 0.8, y)); assert.equal(last(ev)?.hits[0].zone, z); } });
test('un glissé de travers pare quand même, et une parade ouvre toujours', () => { for (const line of [1, -1]) for (const y of [0.8, -0.8]) { const [d, ev] = make({ chain: 0.9 }); at(d, 2.6); d.me.gx = -line; attack(d, line); d.him.chain = 2; run(d, 0.3); run(d, 0.25, () => aimAt(d, line, y)); until(d, () => has(ev, 'parade') || d.over); assert.ok(has(ev, 'parade')); assert.equal(d.him.state, 'parried'); run(d, 0.3); assert.equal(d.him.state, 'parried'); } });
test('une attaque basse passe sous une lame haute, et se pare en bas', () => { for (const line of [1, -1]) for (const [y, ok] of [[-1, true], [1, false]]) { const [d, ev] = make(); at(d, 2.6); run(d, 0.6, () => aimAt(d, line, y)); at(d, 2.6); d.slowWait = 99; d.attack('fente', 1, line, 0); d.him.hiW = -0.75; run(d, 2.4, () => aimAt(d, line, y)); assert.equal(has(ev, 'parade'), ok, `ligne ${line} hauteur ${y}`); } });
test('tenir sa lame du bon côté dès le départ protège, ligne et distance comprises', () => { for (const line of [1, -1]) for (const g of [2.1, 2.5, 2.9]) { const [d, ev] = make(); at(d, g); d.slowWait = 99; attack(d, line); hold(d, line); run(d, 1.5, () => hold(d, line)); assert.ok(has(ev, 'parade'), `ligne ${line} écart ${g}`); } });
test('le moment de vérité : le temps se fige à chaque attaque, le bon geste le relance et pare', () => {
  for (const line of [1, -1]) { const [d, ev] = make(); at(d, 2.6); attack(d, line); until(d, () => d.slowT > 0); run(d, 0.12); assert.ok(d.tick(1 / 60) < 0.0028, 'le temps se fige'); run(d, 0.1); assert.ok(d.slowT > 0); hold(d, line); d.tick(1 / 60); assert.equal(d.slowT, 0); run(d, 0.05); assert.ok(d.tick(1 / 60) > 0.005, 'le temps se relance'); run(d, 1.2); assert.ok(has(ev, 'parade')); assert.ok(d.tick(1 / 60) > 0.016, 'vitesse réelle après le choc'); }
  let slow = 0, n = 0; for (const f of CAST) { const q = new Duel(f, (t, x) => { slow += t === 'slow' && x.on; n += t === 'foeLunge'; }); for (let k = 0; k < 3600; k++) { q.tick(1 / 60); if (q.over) q.enGarde(); } } assert.ok(slow > n * 0.75, `${slow} moments pour ${n} attaques`);
});
test('le bon geste, fait à temps, pare toujours : toute distance, toute hauteur, toute garde', () => {
  let bad = 0, n = 0; for (const f of CAST) for (const line of [1, -1]) for (const g of [1.9, 2.4, 3]) for (const hi of [-0.7, 0, 0.7]) for (const gy of [0, 1, -1]) for (const kind of ['fente', 'fleche']) { const [d, ev] = make({ ...f, chain: 0, trick: 0 }); at(d, g); Object.assign(d.me, { gx: -line, gy, b: -0.5 * line }); run(d, 0.3); d.attack(kind, 1, line, 0); d.him.hiW = hi; until(d, () => d.slowT > 0); run(d, d.slowFull * 0.6); hold(d, line); run(d, 0.15, () => hold(d, line)); hold(d, 0); run(d, 0.8); n++; bad += !has(ev, 'parade') || !!last(ev)?.him; } assert.ok(bad <= n * 0.005, bad + ' ratés sur ' + n);
});
test('pendant le moment, rompre à temps esquive et ouvre la riposte ; trop tard, non', () => {
  for (const f of CAST) for (const line of [1, -1]) for (const kind of ['fente', 'fleche']) for (const [w, ok] of [[0.1, true], [0.6, true], [0.93, false]]) { const [d, ev] = make({ ...f, chain: 0, trick: 0 }); at(d, 2.5); d.me.gx = -line; d.attack(kind, 1, line, 0); until(d, () => d.slowT > 0); const end = d.slowFull * (1 - w); while (d.slowT > end) d.tick(1 / 120); d.dash(-1); until(d, () => has(ev, 'foeShort') || d.over); assert.equal(!d.over, ok, `${f.name} ${kind} ${w}`); if (!ok) continue; run(d, 0.2); d.lunge(); run(d, 1.4); assert.ok(last(ev)?.me && !last(ev).him, f.name + ' riposte'); assert.equal(last(ev).botte, 'esquive'); }
});
test('un mauvais geste presse le temps sans tout perdre ; une tape partie trop tôt ne gâche rien ; lame agitée, pas de ralenti', () => {
  const [d, ev] = make(); at(d, 2.6); attack(d, 1); until(d, () => d.slowT > 0); assert.equal(d.lunge(), false); const t = d.slowT; hold(d, -1); d.tick(1 / 60); assert.ok(d.slowT > 0 && d.slowT < t * 0.5 && has(ev, 'faux')); hold(d, 1); run(d, 1); assert.ok(has(ev, 'parade'));
  const [q, e2] = make(); at(q, 2.6); attack(q, 1); q.wild = 5; run(q, 1.2); assert.ok(!has(e2, 'slow'));
});
test('garde tombée, l’attaque passe ; garde fermée, il l’attend', () => { const rate = (hi) => { let n = 0; for (let k = 0; k < 120; k++) { const d = new Duel({ ...FOES[4], slip: 0 }); d.him.hi = hi; d.him.want = d.him.b; d.me.state = 'lunge'; d.plan(); n += !!d.him.plan; } return n / 120; }; assert.ok(rate(-0.7) < 0.45); assert.ok(rate(0) > 0.75); });

test('équilibrage : lire les lames paie, marteler ne paie pas', () => {
  const N = +process.env.N || 60, LIST = process.env.SOLO ? CAST.filter((_, i) => i % 2 === +process.env.SOLO % 2) : FOES, rows = LIST.map((f) => { const o = { nom: f.name }; for (const [n, b] of Object.entries(bots)) { const g = Array.from({ length: N }, () => bout(f, b)), sum = (k) => g.reduce((a, x) => a + (x[k] || 0), 0); o[n] = Math.round(g.filter((x) => x.won).length * 100 / N); if (n === 'bon') Object.assign(o, { secParTouche: +(sum('t') / sum('n')).toFixed(1), chocs: +(sum('ex') / sum('n')).toFixed(1), parades: +(sum('par') / sum('n')).toFixed(2), doubles: +(sum('dbl') / sum('n')).toFixed(2), liens: +(sum('lien') / sum('n')).toFixed(2), gagnes: +((sum('gagne') + sum('derobe')) / sum('lien')).toFixed(2), perdus: +((sum('perdu') + sum('ruse')) / sum('lien')).toFixed(2) }); } return o; });
  console.table(rows); if (process.env.SOLO) return;
  assert.ok(rows[0].debutant > 60, 'Gaston accueille'); assert.ok(rows[4].debutant < 94 && rows[4].debutant < rows[0].debutant, 'Anselme résiste');
  for (const x of rows) assert.ok(x.bon > 60, x.nom + ' : un bon joueur gagne');
  for (const x of rows.slice(2)) { assert.ok(x.fonceur < 50, x.nom + ' : foncer'); assert.ok(x.balayeur < 82 && x.balayeur < x.bon - 10, x.nom + ' : marteler'); }
});

test('le coup de haut : lever la lame pare, aller vers sa lame aussi ; lever contre un coup de côté est une erreur', () => {
  const coup = (haut, geste) => { const [d, ev] = make(); at(d, 2.5); d.me.gx = -1; run(d, 0.2); d.attack('fente', 1, 1, 0); if (haut) Object.assign(d.him, { haut: true, hiW: 0.95, want: 0.12 }); until(d, () => d.slowT > 0); run(d, 0.2); geste(d); run(d, 1.2); return ev; };
  assert.ok(has(coup(true, (d) => d.haut()), 'parade'), 'lever pare'); assert.ok(has(coup(true, (d) => hold(d, 1)), 'parade'), 'de côté aussi');
  const ev = coup(false, (d) => d.haut()); assert.ok(has(ev, 'faux')); const [d] = make(); assert.equal(d.haut(), false, 'hors du moment, rien');
});

const passe = (f, geste, attente = 0.25) => { const [d, ev] = make(f); d.guard = 1; at(d, f.gap || 2.5); d.him.hi = d.him.hiW = 0; assert.ok(d.lunge()); until(d, () => d.libre); run(d, attente); assert.ok(d.libre); geste(d); return [d, ev]; };
test('ton attaque : quand il ferme sa garde, le temps se fige ; glisser du côté libre fait passer la pointe', () => {
  let ok = 0, n = 0; for (const f of CAST) for (const gap of [2.3, 2.5, 2.7]) for (const attente of [0.1, 0.25, 0.4]) { const [d, ev] = passe({ ...f, chain: 0, trick: 0, slip: 0, gap }, (q) => { q.guard = 0; hold(q, q.libre); }, attente); n++; run(d, 2.5); assert.ok(ev.some(([t, x]) => t === 'degage' && x.vu)); ok += +!!(last(ev)?.me && !last(ev).him); } assert.ok(ok > n * 0.85, `${ok}/${n}`);
});
test('ton attaque : foncer dans sa lame est une erreur, tirer vers soi fait renoncer sans risque, et à qui agite sa lame le temps ne s’arrête pas', () => {
  const [d, ev] = passe(FOES[0], (q) => hold(q, -q.libre)); d.tick(1 / 60); assert.ok(has(ev, 'faux') && !has(ev, 'degage'));
  const [e, ev2] = passe(FOES[0], (q) => assert.ok(q.dash(-1))); assert.equal(e.me.state, 'dash'); assert.equal(e.slowT, 0); assert.ok(!e.him.vide); run(e, 1); assert.ok(!has(ev2, 'touch'));
  const w = new Duel(FOES[0]); w.calm = true; w.guard = 1; at(w, 2.5); w.wild = 3; w.lunge(); run(w, 0.4, () => { w.wild = 3; assert.equal(w.libre, 0); });
});
test('ton attaque : le côté libre est toujours à l’opposé de la garde qu’il ferme, et il n’en change pas en route', () => {
  for (const f of CAST) for (const want of [1, -1, 0.55, -0.55]) for (const gx of [1, -1]) { const [d] = make(f); d.guard = 1; d.me.gx = gx; at(d, 2.5); run(d, 0.3, (q) => { q.next = 9; }); d.him.want = d.him.b = want; d.him.hi = d.him.hiW = 0; d.lunge(); for (let i = 0; i < 90; i++) { d.tick(1 / 60); if (d.libre) assert.ok(d.him.want * d.libre < 0, `${f.name} ${d.him.want} ${d.libre}`); } }
});
const vise = (f, gap, o = {}) => { const [d, ev] = make(f); d.mou = true; d.guard = 0; d.firstE = o.premier; at(d, gap); d.next = 9; d.lunge(); until(d, () => d.estoc || d.over); return [d, ev]; };
test('le cercle : toute attaque qui arrive au corps se valide, et taper juste touche toujours', () => {
  for (const f of CAST) for (const gap of [1.8, 2.2, 2.6, 3, 3.6]) for (const quand of [0.12, 0.02, -0.12]) { const [d, ev] = vise(f, gap); assert.ok(d.estoc, `${f.name} ${gap}`); assert.ok(d.reste[0] < 0.14); assert.ok(!d.lunge(), 'la tape qui a lancé l’attaque ne compte pas'); until(d, () => d.estoc.t < quand); assert.ok(!d.over); assert.ok(d.lunge()); run(d, 0.6); assert.ok(last(ev)?.me && !last(ev).him, `${f.name} ${gap} ${quand}`); assert.equal(last(ev).plein, quand === 0.02); }
});
test('le cercle : trop tôt, trop tard ou pas du tout, la pointe glisse et personne n’est touché', () => {
  for (const f of CAST) for (const gap of [2, 2.6, 3.2]) for (const quand of [0.3, -9]) { const [d, ev] = vise(f, gap); for (let i = 0; i < 120; i++) { if (d.estoc && d.estoc.t < quand) d.lunge(); d.tick(1 / 60); } assert.ok(!last(ev), `${f.name} ${gap}`); assert.equal(ev.find((e) => e[0] === 'missed')[1].cercle, quand > 0 ? 'tot' : 'tard'); assert.equal(d.me.state, 'guard'); }
});
test('le cercle : un seul par attaque, le temps y est presque arrêté, le premier est plus lent et plus large', () => {
  const [a] = vise(CAST[3], 2.5), [b] = vise(CAST[3], 2.5, { premier: true }); assert.ok(b.estoc.full > a.estoc.full * 1.4 && b.estoc.marge > 1); const t = a.time; run(a, 0.5); assert.ok(a.time - t < 0.05, `${a.time - t}`);
  for (const f of CAST) for (const line of [1, -1]) { const [d, ev] = make({ ...f, chain: 0, trick: 0, slip: 0, follow: 0 }); d.slowWait = 99; at(d, 2.4); attack(d, line); run(d, 0.15); until(d, () => (hold(d, line), has(ev, 'parade'))); hold(d, 0); const k = ev.length; d.lunge(); run(d, 2.2); assert.ok(last(ev)?.me); assert.equal(ev.slice(k).filter((e) => e[0] === 'vise' && e[1].on).length, 1); }
});
test('le temps ralentit et repart sans à-coup', () => {
  const [d] = make(); at(d, 2.6); attack(d, 1); let p = 1, saut = 0; for (let i = 0; i < 400 && !d.over; i++) { d.tick(1 / 120); saut = Math.max(saut, Math.abs(d.cours - p)); p = d.cours; if (d.slowT > 0 && d.slowT < d.slowFull * 0.5) hold(d, 1); } assert.ok(saut < 0.35, `${saut}`);
});
