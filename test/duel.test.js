import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, REACH, TOUCHES, PISTE } from '../src/duel.js';
import { BLADE, Sword, cross, closest, len, sub } from '../src/steel.js';
import { FOES, CAST, soften, durcir, forme } from '../src/foes.js';
import { JOUEURS, MASHERS, bout } from './bots.js';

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
test('après deux défaites, il laisse plus de temps ; jamais avant', () => { assert.equal(soften(FOES[2], 1), FOES[2]); assert.ok(soften(FOES[2], 3).tell > FOES[2].tell); assert.ok(soften(FOES[2], 99).tell < FOES[2].tell * 1.35); });
test('il pare pour de vrai : sa lame rencontre la mienne et ma pointe sort de la ligne', () => { const [d, ev] = make(); at(d, 2.5); d.guard = 1; d.lunge(); run(d, 2.5); assert.ok(has(ev, 'clash')); assert.ok(has(ev, 'parried')); assert.ok(!last(ev)); });
test('bond arrière : sa pointe ne trouve que le vide', () => { const [d, ev] = make(); at(d, 2.7); attack(d, 1); d.dash(-1); run(d, 0.6); d.input.walk = -1; until(d, () => has(ev, 'foeShort')); assert.ok(!last(ev)); });
test('la garde choisie tient toute seule, doigt levé, sans avancer', () => { for (const x of [1, -1]) { const [d] = make(); at(d, 3.4); const z = d.me.z; run(d, 0.15, () => hold(d, x)); hold(d, 0); run(d, 1.5); assert.equal(d.me.gx, x); assert.ok(d.me.b * x > 0.4 && Math.abs(d.me.hi) < 0.1); assert.equal(d.me.z, z); } });
test('marcher un peu de travers ne change pas la garde', () => { const [d] = make(); const g = d.me.gx; run(d, 0.8, () => { d.input.walk = 1; hold(d, -g * 0.5); }); assert.equal(d.me.gx, g); });
test('pouce au repos, il tient sa distance', () => { const [d] = make(); d.calm = false; d.next = 1e9; d.foe.speed = 0; d.foe.dance = 0; d.me.z = -2; d.him.z = 2; run(d, 2); assert.ok(d.gap < 3.1); d.me.z = -0.9; d.him.z = 0.9; run(d, 2); assert.ok(d.gap > 2.1); });
test('sortir de la piste donne la touche', () => { const [d, ev] = make(); d.me.z = -PISTE + 0.1; d.him.z = -PISTE + 4; d.input.walk = -1; run(d, 0.6); assert.ok(last(ev).him); });
test('à quatre partout, le double est annulé', () => { const [d, ev] = make(); d.calm = false; d.score = [4, 4]; d.touch(true, true); assert.ok(last(ev).annulled); assert.deepEqual(d.score, [4, 4]); });

test('le tireur pique où il a choisi : masque, corps, jambe', () => { for (const [y, z] of [[1, 'tete'], [0, 'corps'], [-1, 'jambe']]) { const [d, ev] = make(); at(d, 2.3); d.ou = y; d.lunge(); run(d, 1.2); assert.equal(last(ev)?.hits[0].zone, z); } });
test('le pouce ne vise pas : quelle que soit sa hauteur, surtout le corps, rarement la jambe, jamais deux fois de suite', () => {
  const z = {}; let avant = 0; const d = new Duel(FOES[0]); d.me.z = -1.2; d.him.z = 1.2; for (let k = 0; k < 600; k++) { d.input.high = -1; d.input.blade = true; d.me.state = 'guard'; d.him.state = 'guard'; d.tapAt = -9; assert.ok(d.lunge()); const g = d.me.gy; z[g] = (z[g] || 0) + 1; assert.ok(!(g < 0 && avant < 0)); avant = g; } assert.ok(z[0] > 330 && z[1] > 90 && z[-1] < 90, JSON.stringify(z));
});


test('la touche part d’un seul élan : une tape suffit, à toutes les distances, et le temps ne s’arrête pas', () => {
  for (const f of CAST) for (const gap of [1.8, 2.2, 2.6, 3, 3.6]) { const [d, ev] = make(f); d.guard = 0; at(d, gap); d.next = 9; assert.ok(d.lunge()); let n = 0, lent = 1; while (!d.over && n++ < 240) { d.tick(1 / 60); lent = Math.min(lent, d.cours); } assert.ok(last(ev)?.me && !last(ev).him, `${f.name} ${gap}`); assert.ok(n < 75, `${f.name} ${gap} : ${n} images`); assert.ok(lent > 0.5, `${lent}`); }
});

// --- La règle : lame devant lame, c'est paré ; lame ailleurs, ça touche ------------------------------------------
/** Un adversaire vrai, mais qui n'attaque pas de lui-même et garde la même mémoire. */
const vrai = (f, o = {}) => { const ev = [], d = new Duel({ ...f, chain: 0, trick: 0, feinte: 0, ...o }, (t, x) => ev.push([t, x || {}])); d.me.z = -1.25; d.him.z = 1.25; d.next = d.ouvT = d.moodT = 99; return [d, ev]; };
const pose = (d) => { d.next = d.ouvT = d.moodT = 99; };
const glisse = (d, c) => { hold(d, c); d.tick(1 / 60); hold(d, 0); };
/** Il part, sans pouvoir changer de côté. */
const part = (d, kind = 'fente') => { d.attack(kind, 1, 0, 0); Object.assign(d.him, { tours: 0, fake: false }); until(d, () => d.him.state === 'lunge'); };

test('il attaque toujours du côté que ta lame ne garde pas', () => { for (const f of CAST) for (const c of [1, -1]) { const [d] = vrai(f); d.me.gx = c; d.attack('fente', 1, 0, 0); assert.equal(d.him.line, -c, f.name); } });
test('parer : ma lame devant la sienne, à toute distance, à toute hauteur ; sans geste, je suis touché', () => {
  for (const f of CAST) for (const c of [1, -1]) for (const g of [2, 2.5, 3]) for (const hi of [-0.7, 0, 0.7]) for (const kind of ['fente', 'fleche']) for (const ok of [true, false]) { const [d, ev] = vrai(f); at(d, g); pose(d); d.me.gx = -c; part(d, kind); d.him.hiW = hi; run(d, 0.05); if (ok) glisse(d, c); run(d, 1.3, pose); assert.equal(has(ev, 'parade'), ok, `${f.name} ${c} ${g} ${hi} ${kind} ${ok}`); assert.equal(!!last(ev)?.him, !ok, `${f.name} ${c} ${g} ${hi} ${kind} ${ok} touche`); }
});
test('on peut parer tard, jusqu’à la moitié du vol, contre tout le monde', () => { for (const f of CAST) for (const c of [1, -1]) { const [d, ev] = vrai(f); d.me.gx = -c; part(d); while (d.him.t < d.him.dur * 0.5) d.tick(1 / 120); glisse(d, c); run(d, 1, pose); assert.ok(has(ev, 'parade') && !last(ev), f.name); } });
test('une parade ouvre toujours, et la riposte touche', () => { for (const f of CAST) for (const c of [1, -1]) for (const w of [0.02, 0.2, 0.35]) { const [d, ev] = vrai(f); d.me.gx = -c; part(d); run(d, 0.15); glisse(d, c); until(d, () => has(ev, 'parade')); d.tick(1 / 60); assert.equal(d.him.state, 'parried'); run(d, w); assert.equal(d.atoi, 'riposte', `${f.name} ${w}`); assert.ok(d.lunge()); run(d, 1); assert.ok(last(ev)?.me && !last(ev).him, `${f.name} ${c} ${w}`); assert.match(last(ev).botte, /iposte|parfaite/); } });
test('attaquer dans son attaque : tu es touché, jamais lui', () => { for (const f of CAST) for (const w of [0.05, 0.15, 0.3]) { const [d, ev] = vrai(f); part(d); run(d, w); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.him && !last(ev).me, `${f.name} ${w}`); assert.match(d.why({ him: true }), /pendant son attaque/); } });
test('la même attaque sur la même garde donne toujours la même chose : rien n’est tiré au sort', () => {
  for (const f of CAST) for (const ferme of [true, false]) { const r = new Set(); for (let k = 0; k < 12; k++) { const [d, ev] = vrai(f); d.me.gx = 1; d.garde1 = ferme ? 1 : -1; d.suite = []; assert.equal(d.atoi, ferme ? '' : 'ligne', f.name); assert.ok(d.lunge()); run(d, 0.62, pose); r.add(!!last(ev)?.me); assert.equal(has(ev, 'parried'), ferme, f.name); } assert.deepEqual([...r], [!ferme], f.name); }
});
test('sa garde suit ta lame avec le retard de ses réflexes : tout de suite ça passe, trop tard il pare', () => {
  for (const f of CAST) for (const [w, ok] of [[0.02, true], [1.2, false]]) { const [d, ev] = vrai(f); run(d, 0.3, pose); d.garde1 = d.me.gx; d.suite = []; glisse(d, -d.me.gx); run(d, w, pose); d.lunge(); run(d, 0.62, pose); assert.equal(!!last(ev)?.me, ok, `${f.name} ${w}`); }
});
test('dégager : passer sous sa parade une fois qu’elle est partie touche ; trop tôt, il suit', () => {
  for (const f of CAST) for (const tot of [true, false]) { const [d, ev] = vrai(f); d.garde1 = d.me.gx; d.lunge(); assert.ok(has(ev, 'guarding')); run(d, tot ? 0.03 : d.engage1 + 0.02, pose); assert.equal(!!d.passage, !tot); glisse(d, -d.me.line); run(d, 0.9, pose); assert.equal(!!last(ev)?.me, !tot, `${f.name} ${tot}`); if (tot) assert.ok(has(ev, 'suit')); }
});
test('au dernier moment, il ne peut plus changer de côté ; attendu trop tôt, un maître change', () => {
  for (const f of CAST) { const [a, ea] = vrai(f); a.attack('fente', 1, 0, 0); Object.assign(a.him, { tours: 1, fake: false }); glisse(a, a.him.line); run(a, 0.4, pose); assert.ok(has(ea, 'change'), f.name); assert.equal(a.him.line, -a.me.gx);
    const [b, eb] = vrai(f); b.attack('fente', 1, 0, 0); Object.assign(b.him, { tours: 1, fake: false }); until(b, () => b.him.state === 'lunge' && b.him.t > b.him.dur * 0.46); glisse(b, b.him.line); run(b, 1, pose); assert.ok(!has(eb, 'change') && has(eb, 'parade'), f.name); }
});
test('après un changement, on a toujours le temps de le suivre', () => { for (const f of CAST) for (let k = 0; k < 4; k++) { const [d, ev] = vrai(f); d.attack('fente', 1, 0, 0); Object.assign(d.him, { tours: 1, fake: false }); until(d, () => d.him.state === 'lunge'); glisse(d, d.him.line); until(d, () => has(ev, 'change')); run(d, 0.3, pose); glisse(d, d.him.line); run(d, 1, pose); assert.ok(has(ev, 'parade') && !last(ev), f.name); } });
test('reculer à temps l’envoie dans le vide et l’ouvre ; deux fois de suite, un maître te suit', () => {
  for (const f of CAST) { const [d, ev] = vrai(f); part(d); run(d, 0.12); assert.ok(d.dash(-1)); until(d, () => has(ev, 'foeShort')); assert.ok(!last(ev), f.name); run(d, 0.05); assert.equal(d.atoi, 'esquive', f.name); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me && !last(ev).him, f.name + ' riposte'); }
  const f = CAST.find((x) => x.id === 'corbeau'), [d, ev] = vrai(f); d.recule = true; part(d); run(d, 0.12); d.dash(-1); run(d, 1.2); assert.ok(last(ev)?.him); assert.match(d.why({ him: true }), /reculs/);
});
test('un maître ne tombe pas deux fois sur le même coup ; le premier adversaire, si', () => { const f = CAST.find((x) => x.id === 'corbeau'); for (const [x, ok] of [[f, false], [FOES[0], true]]) { const [d, ev] = vrai(x); d.appris = ['ligne']; d.garde1 = -d.me.gx; d.lunge(); run(d, 0.62, pose); assert.equal(!!last(ev)?.me, ok, x.name); } assert.deepEqual((() => { const [d] = vrai(f); d.appris = ['riposte', 'ligne', 'degage']; return d.mefiance; })(), ['ligne', 'degage']); });
test('agiter la lame dans tous les sens la fait trembler : elle ne tient plus rien, puis elle se pose', () => { const [d, ev] = vrai(FOES[2]); for (let i = 0; i < 6; i++) { glisse(d, -d.me.gx); run(d, 0.12, pose); } assert.ok(d.agite && has(ev, 'agite')); assert.equal(d.atoi, ''); assert.ok(!d.devant); run(d, 3, pose); assert.ok(!d.agite && has(ev, 'calme')); });
test('deux gestes utiles ne font jamais trembler la lame', () => { for (const f of CAST) { const [d] = vrai(f); for (let k = 0; k < 6; k++) { const w = d.wild; d.enGarde(); d.wild = w; d.me.z = -1.25; d.him.z = 1.25; pose(d); part(d); run(d, 0.15); glisse(d, d.him.line); run(d, 0.7, pose); d.lunge(); run(d, 1.2, pose); assert.ok(!d.agite, f.name); } } });
test('il ouvre sa garde régulièrement, assez longtemps pour le voir et taper', () => { for (const f of CAST) { let n = 0, on = 0, long = 0; const d = new Duel(f, (e) => { n += e === 'baisse'; }); for (let i = 0; i < 60 * 120; i++) { if (d.over) d.enGarde(); hold(d, d.threat ? d.him.line : 0); d.tick(1 / 60); on += d.atoi === 'faille'; } assert.ok(n > 3, `${f.name} ${n}`); assert.ok(on / 60 / n > 0.35, `${f.name} ${on / 60 / n}`); } });
test('le point ne ment jamais : quand il est allumé, taper touche, chez tous les adversaires', () => {
  const vus = {}; for (const f of CAST) { let n = 0; for (let k = 0; k < 24; k++) { let x = null, dit = 0, cle = ''; const d = new Duel(f, (e, y) => { if (e === 'touch') x = y; }); d.appris = [['ligne', 'faille'], ['riposte'], ['degage']][k % 3].slice(); for (let i = 0; i < (cle ? 60 * 22 : 60 * 20) && !d.over; i++) { if (!cle) { if (d.threat && d.him.t > 0.2) hold(d, d.him.line); else if (k % 4 === 1 && i % 90 === 0) hold(d, -d.me.gx); else if (i % 90 === 8) hold(d, 0); if (d.atoi) { if (++dit > k % 14) { cle = d.atoi; hold(d, 0); assert.ok(d.lunge()); } } else dit = 0; } d.tick(1 / 60); } if (cle) { n++; vus[cle] = (vus[cle] || 0) + 1; assert.ok(x?.me && !x.him, `${f.name} ${cle} après ${dit} images`); } } assert.ok(n > 12, `${f.name} ${n}`); }
  assert.ok(vus.riposte > 20 && vus.ligne > 20 && vus.faille > 20, JSON.stringify(vus));
});
test('tout va à vitesse réelle ; seule la toute première fois, le temps attend', () => {
  for (const f of CAST) { const d = new Duel(f); for (let i = 0; i < 900; i++) { if (d.over) d.enGarde(); assert.ok(Math.abs(d.tick(1 / 60) - 1 / 60) < 1e-9); } }
  const d = new Duel(FOES[0], () => {}); d.lecon = { pare: true, riposte: true, baisse: true }; d.enGarde(); const go = (f, m = 1500) => { let i = 0; while (!f() && i++ < m) d.tick(1 / 60); assert.ok(f(), String(f)); }, attend = () => { for (let i = 0; i < 500; i++) d.tick(1 / 60); assert.ok(d.attend && !d.over); };
  go(() => d.attend); assert.ok(d.threat); attend(); assert.equal(d.lunge(), false); glisse(d, d.him.line); go(() => d.him.state === 'parried'); assert.equal(d.lecon.pare, false); go(() => d.attend); attend(); assert.equal(d.atoi, 'riposte'); assert.ok(d.lunge()); go(() => d.over); assert.deepEqual(d.score, [1, 0]); assert.equal(d.lecon.riposte, false);
});
test('une tape un peu tôt n’est pas perdue : elle part dès que c’est possible', () => { const [d, ev] = vrai(FOES[2]); d.me.gx = -1; part(d); run(d, 0.15); glisse(d, 1); until(d, () => d.him.lu); until(d, () => d.him.t > d.him.dur - 0.05); d.lunge(); run(d, 1.2); assert.ok(last(ev)?.me); });
test('cliquer partout, glisser dans tous les sens, reculer sans cesse : ça ne gagne plus', () => { for (const f of CAST.filter((f) => f.window < 0.95)) for (const [nom, j] of Object.entries(MASHERS)) { let won = 0; for (let k = 0; k < 8; k++) won += bout(f, j).won; assert.ok(won <= 4, `${f.name} ${nom} : ${won}/8`); } });
test('le jeu suit ta forme : écraser le durcit, perdre le détend, et il reste jouable', () => {
  assert.equal(forme(0, 5, 0), 3); assert.equal(forme(0, 5, 3), 1); assert.equal(forme(2, 5, 4), 2); assert.equal(forme(3, 2, 5), 1); assert.equal(forme(20, 5, 0), 20); assert.equal(forme(-5, 0, 5), -5); assert.equal(forme(undefined, 0, 5), -2);
  for (const f of CAST) { const d = durcir(f, 5), m = durcir(f, -3); assert.ok(d.dur > 0 && d.tell < f.tell && d.tempo[0] > 0); assert.ok(m.dur < 0 && m.tell > f.tell && m.trick >= 0); assert.deepEqual(durcir(f, 0), f); }
  const f = CAST.find((x) => x.id === 'odile'), gagne = (n, j) => Array.from({ length: 20 }, () => bout(durcir(f, n), j)).filter((x) => x.won).length; assert.ok(gagne(12, JOUEURS.expert) > 8, 'au plus dur, un expert gagne encore'); assert.ok(gagne(-4, JOUEURS.moyen) > gagne(16, JOUEURS.moyen) + 2);
});
test('équilibrage : lire les lames paie', () => {
  const N = +process.env.N || 16, L = process.env.PART ? CAST.filter((_, i) => i % 3 === +process.env.PART) : CAST, rows = L.map((f) => { const o = { nom: f.name }; for (const [n, j] of Object.entries(JOUEURS)) { const g = Array.from({ length: N }, () => bout(f, j)); o[n] = Math.round(g.filter((x) => x.won).length * 100 / N); } return o; });
  console.table(rows); for (const x of rows) { assert.ok(x.bon >= 45, x.nom + ' : un bon joueur gagne'); assert.ok(x.bon >= x.debutant - 10, x.nom + ' : mieux jouer paie'); }
});
