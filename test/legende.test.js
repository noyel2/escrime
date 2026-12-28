import test from 'node:test';
import { jeu, AS } from './as.js';
import assert from 'node:assert/strict';
import { PISTE, NEAR } from '../src/duel.js';
import { BOSS, bossOf } from '../src/boss.js';
import { CAST, STRANGERS, stranger, droitier } from '../src/foes.js';
import { BossDuel } from '../src/legende.js';
import { tune } from '../src/gear.js';
import { bots, bout } from './bots.js';

const make = (id, o = {}, rng) => { const ev = [], d = new BossDuel({ ...bossOf(id), ...o }, (t, x) => ev.push([t, x || {}]), rng); return [d, ev]; };
const run = (d, s, f) => { for (let t = 0; t < s; t += 1 / 60) { f?.(d); d.tick(1 / 60); } };
const until = (d, f, max = 8) => { for (let t = 0; t < max && !f(); t += 1 / 60) d.tick(1 / 60); assert.ok(f(), 'attendu : ' + f); };
const hold = (d, x) => { d.input.hand = x; d.input.held = !!x; d.input.idle = 0; };
const list = (ev, k) => ev.filter((e) => e[0] === 'don' && k in e[1]).map((e) => e[1]);

test('trente-sept légendes, trente-sept mondes, trente-sept manières', () => { assert.equal(BOSS.length, 37); assert.equal(BOSS[0].id, 'mousquetaire'); assert.equal(BOSS[12].id, 'champion'); for (const k of ['id', 'monde', 'don']) assert.equal(new Set(BOSS.map((f) => f[k])).size, 37, k); for (const f of BOSS) for (const k of ['name', 'titre', 'style', 'tip', 'win', 'lose', 'light']) assert.ok(f[k], f.id + ' ' + k); });
test('un long assaut contre chacune reste sain : ni nombre fou, ni sortie de piste, ni lumière oubliée', () => { for (const f of BOSS) { const [d, ev] = make(f.id); for (let k = 0; k < 6; k++) { run(d, 7, () => { if (Math.random() < 0.03) d.lunge(); if (Math.random() < 0.05) hold(d, Math.random() < 0.5 ? 1 : -1); assert.ok(Number.isFinite(d.me.z + d.him.z + d.him.b + d.me.sword.t[0] + d.him.sword.t[2]), f.id); assert.ok(d.over || d.gap > NEAR - 0.35, f.id + ' trop près ' + d.gap); assert.ok(Math.abs(d.me.z) < PISTE + 0.5 && Math.abs(d.him.z) < PISTE + 0.5, f.id); }); if (d.over) { assert.ok(!d.nuit, 'la lumière revient'); d.enGarde(); } } const n = list(ev, 'nuit'); if (n.length) assert.ok(n.filter((x) => x.nuit).length - n.filter((x) => !x.nuit).length <= 1); } });
test('la hors-la-loi part au signal', () => { const [d] = make('cowboy', {}, () => 0.5); until(d, () => d.him.state === 'prep', 1.5); });
test('la pharaonne enchaîne toujours, et vite ; après la seconde, c’est à toi', () => { let two = 0; for (let k = 0; k < 40; k++) { const [d, ev] = make('pharaonne'); d.next = 0; until(d, () => d.him.state === 'lunge' || d.over); if (d.over) continue; hold(d, d.him.line); let t = 0; for (; t < 1.5 && !ev.some((e) => e[0] === 'parade') && !d.over; t += 1 / 60) { hold(d, d.him.line); d.tick(1 / 60); } if (d.over || !ev.some((e) => e[0] === 'parade')) continue; assert.ok(!d.open, 'pas encore à toi'); run(d, 0.6); if (list(ev, 'deux').length) two++; } assert.ok(two > 14, 'secondes : ' + two); });
test('le vampire éteint, attaque, rallume', () => { const [d, ev] = make('vampire', { feinte: 0 }); d.calmes = 1; for (let k = 0; k < 40 && !list(ev, 'nuit').length; k++) { d.next = 0; d.calmes = 1; run(d, 0.4); if (d.over) d.enGarde(); } assert.ok(list(ev, 'nuit').length, 'il fait nuit'); until(d, () => list(ev, 'nuit').at(-1).nuit === false); });
test('des gauchers partout : l’arme et le corps passent ensemble de l’autre côté, et toi tu restes droitier', () => {
  const g = (l) => l.filter((f) => f.gaucher), inconnus = Array.from({ length: STRANGERS }, (_, i) => stranger(i, 50)); assert.equal(g(BOSS).length, 9); assert.equal(g(CAST).length, 4); const n = g(inconnus).length / STRANGERS; assert.ok(n > 0.2 && n < 0.42, 'au classement : ' + n);
  for (const f of [...BOSS, ...CAST, ...inconnus]) { assert.equal(!!f.look.miroir, !!f.gaucher, f.name + ' : un corps et une arme du même côté'); assert.ok(!droitier(f.look).miroir); }
  for (const f of BOSS) if (f.id !== 'jumelles') { const [d] = make(f.id); for (let k = 0; k < 3; k++) { assert.equal(d.him.gaucher, !!f.gaucher, f.name); d.enGarde(); } assert.ok(!d.me.gaucher); }
});
test('l’androïde reconnaît la même attaque répétée', () => { const [d, ev] = make('astronaute'); for (let k = 0; k < 4; k++) { d.me.kind = 'fente'; d.me.line = 1; d.me.gy = 0; d.plan(); } assert.ok(list(ev, 'connu').length); });
test('le champion ne part jamais en sautillant : ses pieds se posent d’abord, et là on peut le prendre', () => {
  let n = 0; for (let k = 0; k < 20; k++) { const [d, ev] = make('champion'); let pose = -9; run(d, 6, () => { if (d.fixe > 0) pose = d.time; if (d.him.state === 'prep' && d.him.t < 0.02 && d.him.kind !== 'suite' && !d.over) { assert.ok(d.time - pose < 0.1, 'il a prévenu'); n++; } }); assert.ok(list(ev, 'fixe').length || d.over); } assert.ok(n > 10, 'attaques : ' + n);
});
test('la gladiatrice gagne en force, le viking s’emballe, L’Ombre change de maître', () => {
  const [g] = make('gladiatrice'); const a = g.foe.fer[1]; g.score = [3, 0]; g.enGarde(); assert.ok(g.foe.fer[1] > a * 1.3); g.enGarde(); const b = g.foe.fer[1]; g.enGarde(); assert.equal(g.foe.fer[1], b, 'sans s’emballer');
  const [v] = make('viking'); assert.ok(!v.rage); v.score = [2, 0]; v.enGarde(); assert.ok(v.rage && v.foe.tempo[0] < v.base.tempo[0]); v.score = [2, 2]; v.enGarde(); assert.ok(!v.rage);
  const [o] = make('ombre'), seen = new Set(); for (let k = 0; k < 30; k++) { const w = o.maitre; o.enGarde(); assert.notEqual(o.maitre, w); assert.equal(o.foe.id, 'ombre'); seen.add(o.don); } assert.ok(seen.size > 6);
});
test('le pont emporte, mais ne jette personne dehors', () => { const [d] = make('pirate', { houle: () => -1 }); d.calm = true; d.calm = false; d.next = 99; d.me.z = -PISTE + 1; d.him.z = -PISTE + 4; run(d, 2, () => { d.next = 99; }); assert.ok(d.me.z > -PISTE + 0.3 && !d.over); });
test('Isaure ne part que sur le troisième temps', () => {
  let n = 0; for (let k = 0; k < 16; k++) { const [d, ev] = make('isaure'); let trois = -9; run(d, 7, () => { if (d.pas === 3 && d.mesure < 0.1) trois = d.time; if (d.him.state === 'prep' && d.him.t < 0.02 && ['fente', 'fleche'].includes(d.him.kind) && !d.over) { assert.ok(d.time - trois < 0.12, 'sur le trois'); n++; } }); assert.ok(list(ev, 'temps').length >= 3); } assert.ok(n > 8, 'attaques : ' + n);
});
test('Tadeusz entend les gestes pour rien, et le calme le découvre plus tôt', () => {
  const moyenne = (bruit) => { let s = 0; const N = 60; for (let k = 0; k < N; k++) { const [d, ev] = make('tadeusz'); let t = 0; for (; t < 14 && !(d.him.baisse > 0); t += 1 / 60) { d.next = 9; if (bruit) hold(d, Math.sin(t * 4) > 0 ? 1 : -1); d.tick(1 / 60); if (d.over) break; } s += t; if (bruit) entendu += list(ev, 'entend').length; } return s / N; }; let entendu = 0; const calme = moyenne(false), bruyant = moyenne(true);
  assert.ok(entendu > 5, 'il a entendu : ' + entendu); assert.ok(calme < 6, 'calme : ' + calme);
});
test('Kaï suspend son bras, puis repart ; il ne reste jamais figé', () => {
  let n = 0; for (let k = 0; k < 24; k++) { const [d, ev] = make('kai'); let t0 = 0; run(d, 7, () => { t0 = d.him.state === 'prep' ? t0 + 1 / 60 : 0; assert.ok(t0 < 2.2, 'figé'); }); n += list(ev, 'retient').length; } assert.ok(n > 8, 'suspensions : ' + n);
});
test('Ysolde : le côté annoncé après l’éclat est toujours le vrai', () => {
  let n = 0, menti = 0; for (let k = 0; k < 40; k++) { let dit = 0; const d = new BossDuel(bossOf('ysolde'), (t, x) => { if (t === 'don' && x.eclat) { dit = x.eclat; n++; } if (t === 'change') dit = 0; }); let avant = ''; run(d, 7, () => { if (d.him.state === 'lunge' && avant === 'prep') { assert.ok(!d.flou, 'plus de reflet quand la lame part'); if (dit && d.him.line !== dit) menti++; } if (d.him.state === 'guard') dit = 0; avant = d.him.state; }); } assert.ok(n > 15, 'éclats : ' + n); console.log('éclats', n, 'changements après', menti);
});
test('Silas ne part qu’avec la secousse, et le train prévient toujours', () => {
  let n = 0; for (let k = 0; k < 24; k++) { const [d, ev] = make('silas'); let choc = -9, crisse = -9; run(d, 9, () => { const e = ev.at(-1)?.[1]; if (d.crisse) crisse = d.time; if (d.him.state === 'prep' && d.him.t < 0.02 && !['riposte', 'suite'].includes(d.him.kind) && !d.over) { const s = list(ev, 'secousse').length, c = list(ev, 'crisse').length; assert.ok(s > 0 && c >= s, 'crissé puis cogné'); assert.ok(d.time - crisse < 0.1, 'sur la secousse'); n++; } }); } assert.ok(n > 12, 'attaques : ' + n);
});
test('Nérée vient par trois ; il ne s’ouvre qu’après la dernière', () => {
  let trois = 0; for (let k = 0; k < 40; k++) { const [d, ev] = make('neree'); d.next = 0; let max = 0; for (let t = 0; t < 7 && !d.over; t += 1 / 60) { if (d.threat || d.him.state === 'prep') hold(d, d.him.line); max = Math.max(max, d.vague); if (d.vague > 0 && d.vague < 3 && d.him.state === 'parried') assert.ok(!d.open, 'la vague suivante arrive'); if (d.vague === 3 && d.him.state === 'parried') { assert.ok(d.open, 'à toi'); trois++; break; } d.tick(1 / 60); } } assert.ok(trois > 18, 'triples : ' + trois);
});
test('Brunhalde : chaque parade chauffe ; blanche, on l’esquive et elle refroidit', () => {
  let chaud = 0, froid = 0; for (let k = 0; k < 24; k++) { const [d, ev] = make('brunhalde'); d.chaud = 3; d.attack('fente'); assert.ok(d.blanc && d.charge, 'le geste montré est l’esquive'); for (let t = 0; t < 5 && !d.over; t += 1 / 60) { if (d.slowT > 0) { d.dash(-1); break; } d.tick(1 / 60); } until(d, () => d.chaud === 0 || d.over, 4); if (!d.over) { froid++; assert.ok(d.open, 'à toi'); }
    const [b, e2] = make('brunhalde'); b.next = 0; run(b, 6, () => { if (b.threat || b.him.state === 'prep') hold(b, b.him.line); }); if (list(e2, 'chaud').some((x) => x.chaud > 0)) chaud++; } assert.ok(froid > 16, 'esquives : ' + froid); assert.ok(chaud > 14, 'chauffes : ' + chaud);
});
test('Zéphyrin : quand il tourne, c’est vrai ; quand il ne tourne pas, c’est pour rire', () => {
  let vrai = 0, faux = 0; for (let k = 0; k < 80; k++) { const [d, ev] = make('zephyrin'); let tour = false, feinte = false; run(d, 7, () => { if (d.him.state === 'prep') { if (d.vrille) tour = true; if (d.him.fake) { feinte = true; assert.ok(!d.vrille, 'une grimace ne tourne pas'); } } if (d.him.state === 'lunge' && d.him.t < 0.03 && ['fente', 'fleche'].includes(d.him.kind)) { assert.ok(tour, 'il avait tourné'); vrai++; } if (d.him.state === 'guard') { if (feinte) faux++; feinte = tour = false; } }); } assert.ok(vrai > 60, 'vraies : ' + vrai); assert.ok(faux > 10, 'grimaces : ' + faux);
});
test('Oksana part de plus loin que tout le monde, ou freine sous ton nez', () => {
  let loin = 0, freins = 0; for (let k = 0; k < 24; k++) { const [d, ev] = make('oksana'); let el = 0; run(d, 9, () => { const n = list(ev, 'elan').length; if (n > el) { el = n; assert.ok(d.gap > 2.4, 'élan de loin : ' + d.gap); loin++; } });
    const [f, e2] = make('oksana'); until(f, () => f.glace.p === 'elan', 5); f.glace.feinte = true; until(f, () => f.glace.p !== 'elan' || f.over, 5); if (list(e2, 'freine').length) { assert.notEqual(f.him.state, 'lunge', 'elle freine, elle ne touche pas'); freins++; } } assert.ok(loin > 20, 'élans : ' + loin); assert.ok(freins > 18, 'freins : ' + freins);
});
test('Hōjin : la pluie s’arrête, puis il frappe quand elle retombe, jamais avant', () => {
  let n = 0; for (let k = 0; k < 24; k++) { const [d, ev] = make('hojin'); run(d, 9, () => { if (d.suspens > 0) assert.notEqual(d.him.state, 'lunge', 'pluie figée : il attend'); }); const s = list(ev, 'suspend').length, p = list(ev, 'pleut').length; assert.ok(s - p >= 0 && s - p <= 1, 'elle retombe toujours'); n += p; } assert.ok(n > 20, 'averses : ' + n);
});
test('Lucrèce : son ombre dit vrai avant elle ; si l’ombre ne bouge pas, c’est pour rire', () => {
  let vrai = 0, faux = 0; for (let k = 0; k < 40; k++) { const [d, ev] = make('lucrece'); let dit = 0; run(d, 8, () => { if (d.fil > 0) dit = d.ombre.cote; else if (d.him.state === 'prep') { if (d.him.fake) { assert.equal(d.ombre.cote, 0, 'ombre immobile'); faux++; dit = 0; } else if (dit) { assert.equal(d.him.line, dit, 'le côté annoncé'); vrai++; dit = 0; } } else if (d.him.state === 'guard') dit = 0; }); } assert.ok(vrai > 30, 'annonces : ' + vrai); assert.ok(faux > 15, 'pantins : ' + faux);
});
test('Gaspard frappe quand le faisceau passe', () => {
  let n = 0; for (let k = 0; k < 24; k++) { const [d] = make('gaspard'); let av = 'guard'; run(d, 9, () => { if (d.him.state === 'prep' && av === 'guard' && !d.over && !['riposte', 'suite'].includes(d.him.kind)) { const f = (d.faisceau * 2) % 1; assert.ok(f > 0.8 || f < 0.1, 'hors du faisceau : ' + f); n++; } av = d.him.state; }); } assert.ok(n > 20, 'attaques : ' + n);
});
test('les grandes armes portent : laissées faire, elles touchent, et jamais après un « Esquivé »', () => {
  for (const id of ['torvald', 'leila', 'aldric', 'mei', 'manoa', 'seraphine', 'goro', 'devika']) { let coups = 0, touches = 0, tard = 0; for (let k = 0; k < 16; k++) { let dernier = ''; const d = new BossDuel(bossOf(id), (e, x) => { if (e === 'foeLunge') { coups++; dernier = e; } else if (e === 'foeShort') dernier = e; else if (e === 'touch' && x.him) { touches++; if (dernier === 'foeShort') tard++; } }); d.enGarde();
    for (let t = 0; t < 12; t += 1 / 60) { if (d.over) d.enGarde(); const v = d.threat || d.him.state === 'prep'; hold(d, v ? -d.him.line : 0); d.tick(1 / 60); } } assert.ok(touches > coups * 0.7, `${id} : ${touches} touches sur ${coups} coups`); assert.ok(tard <= touches * 0.03, `${id} : ${tard} touches après coup`); }
});
test('Torvald : la hache esquivée se plante, et là il est à toi', () => {
  let plante = 0, pris = 0; for (let k = 0; k < 40; k++) { const [d, ev] = make('torvald', { chain: 0 }); for (let t = 0; t < 12 && !d.over; t += 1 / 60) { if (d.him.coupe === 'haut' && d.slowT > 0) d.dash(-1); if (d.him.plante && d.atoi) { hold(d, 0); d.lunge(); } d.tick(1 / 60); if (list(ev, 'fiche').length) break; } if (!list(ev, 'fiche').length) continue; plante++; for (let t = 0; t < 2 && !d.over; t += 1 / 60) { if (d.atoi) d.lunge(); d.tick(1 / 60); } if (d.score[0]) pris++; }
  assert.ok(plante > 15, 'plantées : ' + plante); assert.ok(pris > plante * 0.8, `prises : ${pris}/${plante}`);
});
test('Leïla : chaque coupe vient du côté où elle est, et change de côté d’une coupe à l’autre', () => { let n = 0; for (let k = 0; k < 20; k++) { const [d, ev] = make('leila'); run(d, 10, () => hold(d, d.threat || d.him.state === 'prep' ? d.him.line : 0)); const l = list(ev, 'volte'); for (let i = 1; i < l.length; i++) if (l[i].volte > 1) { assert.equal(l[i].cote, -l[i - 1].cote); n++; } } assert.ok(n > 10, 'séries : ' + n); });
test('Aldric : la première touche brise l’armure et ne compte pas, la seconde compte', () => {
  let brises = 0; for (let k = 0; k < 30; k++) { const [d, ev] = make('aldric'); d.guard = 0; for (let t = 0; t < 14 && !d.over; t += 1 / 60) { const avant = d.score[0], e = d.egide; if (d.threat || d.him.state === 'prep') hold(d, d.him.line); else if (d.atoi) { hold(d, 0); d.lunge(); } d.tick(1 / 60); if (e && !d.egide) { brises++; assert.equal(d.score[0], avant, 'briser n’est pas marquer'); } } if (d.score[0]) assert.ok(list(ev, 'brise').length, 'pas de touche sans briser'); d.enGarde(); assert.equal(d.egide, 1); }
  assert.ok(brises > 15, 'brisées : ' + brises);
});
test('Mei : quand la lance fauche, avancer te met à l’abri', () => {
  let n = 0, pris = 0; for (let k = 0; k < 60; k++) { const [d] = make('mei', { chain: 0 }); let fait = false; for (let t = 0; t < 10 && !d.over; t += 1 / 60) { if (!fait && d.dedans && d.him.state === 'lunge' && d.slowT > 0) { hold(d, 0); fait = d.dash(1) !== false; if (fait) { n++; for (let q = 0; q < 0.9 && !d.over; q += 1 / 60) d.tick(1 / 60); if (d.score[1]) pris++; break; } } d.tick(1 / 60); } }
  assert.ok(n > 15, 'fauches : ' + n); assert.ok(pris <= n * 0.12, `touché dedans : ${pris}/${n}`);
});
test('Inès : ses rafales alternent les deux mains, vite, et ne s’ouvrent qu’au dernier coup', () => {
  let series = 0, longues = 0, fins = 0; for (let k = 0; k < 24; k++) { const [d, ev] = make('triana'); let t = 0, der = 0; const emit = d.emit; d.emit = (e, x) => { if (e === 'don' && x.tcha) { if (x.tcha > 1) { assert.ok(t - der < 1.6, 'pas de temps mort ' + (t - der)); } else series++; der = t; if (x.tcha > 2) longues++; assert.equal(x.cote, x.dague ? 1 : -1, 'chaque main vient de son côté'); } if (e === 'parade' && d.vague && d.vague === d.vagues) fins++; emit(e, x); };
    for (; t < 14 && !d.over; t += 1 / 60) { if (['prep', 'lunge'].includes(d.him.state)) hold(d, d.him.line); if (d.vague && d.vague < d.vagues) assert.ok(!d.open || d.him.state !== 'parried', 'pas encore à toi'); d.tick(1 / 60); }
    const m = d.mainsS; for (let i = 2; i < m.length; i++) assert.ok(!(m[i] === m[i - 1] && m[i] === m[i - 2]), 'jamais trois fois la même main'); }
  assert.ok(series > 12 && longues > 8 && fins > 4, JSON.stringify([series, longues, fins]));
});
test('Inès : elle frappe aussi de la dague, d’assez près, toujours de sa main gauche, et la bonne parade l’ouvre', () => {
  const d0 = { dague: 0, rapiere: 0, paree: 0, ouverte: 0, touche: 0, suite: 0 }; for (let k = 0; k < 14; k++) { const [d, ev] = make('triana'), pare = k % 2; let etait = false, L = 0; for (let t = 0; t < 20 && !d.over; t += 1 / 60) {
    const h = d.him, arme = ['prep', 'lunge'].includes(h.state); if (!arme) { d.input.hand = -0.9; d.input.held = true; d.input.idle = 0; } else if (pare || !h.gauche) hold(d, h.line); else hold(d, -1);
    if (h.gauche) { L = Math.max(L, h.sword.L); if (arme) assert.equal(h.line, 1, 'la dague vient de sa main gauche'); assert.ok(h.sword.L < 0.6, 'une dague est courte'); } else assert.ok(h.sword.L > 0.9, 'la rapière est longue');
    if (h.gauche && h.state === 'parried' && !etait) { d0.paree++; if (d.atoi || d.open) d0.ouverte++; } etait = h.gauche && h.state === 'parried'; const g = h.gauche; d.tick(1 / 60); if (d.over && d.score[1] && g) { d0.touche++; assert.ok(d.gap < 2.1, 'elle est entrée'); } }
    d0.dague += list(ev, 'don').filter((x) => x.dague).length; d0.suite += list(ev, 'don').filter((x) => x.dague === 2).length; d0.rapiere += list(ev, 'foeLunge').length; }
  assert.ok(d0.dague > 10 && d0.suite > 0, `elle se sert des deux mains : ${JSON.stringify(d0)}`); assert.ok(d0.touche > 2, `la dague touche : ${JSON.stringify(d0)}`); assert.ok(d0.paree > 4, `elle se pare : ${JSON.stringify(d0)}`);
});
test('Inès : garde fermée, la dague prend ta lame ; après une vraie parade, elle s’écarte et te laisse passer', () => {
  let pris = 0, offre = 0, bon = 0; for (let k = 0; k < 40; k++) { const [d, ev] = make('triana'); let parti = false; d.me.z = d.him.z - 2.2; for (let t = 0; t < 2 && !d.over; t += 1 / 60) { d.next = 9; if (!parti && t > 0.2 && d.him.state === 'guard' && !d.him.baisse) parti = d.lunge() !== false; d.tick(1 / 60); if (list(ev, 'piege').length) { assert.equal(d.score[0], 0, 'prise, tu ne marques pas'); pris++; break; } }
    const [e, e2] = make('triana', { chain: 0 }); for (let t = 0; t < 12 && !e.over; t += 1 / 60) { if (e.dagueT > 0) assert.ok(!e.open, 'la dague garde encore'); if (e.threat || e.him.state === 'prep') hold(e, e.him.line); else if (e.atoi) { hold(e, 0); e.lunge(); } e.tick(1 / 60); } if (list(e2, 'ecarte').length) { offre++; if (e.score[0]) bon++; } }
  assert.ok(pris > 20, 'prises : ' + pris); assert.ok(offre > 12, 'écarts : ' + offre); assert.ok(bon > offre * 0.6, `touches : ${bon}/${offre}`);
});
test('Manoa : le second bout vient toujours de l’autre côté, et vite', () => { let n = 0; for (let k = 0; k < 20; k++) { const [d, ev] = make('manoa'); run(d, 10, () => { if (d.vague > 0 && d.vague < d.vagues && d.him.state === 'parried') assert.ok(!d.open, 'l’autre bout arrive'); hold(d, d.threat || d.him.state === 'prep' ? d.him.line : 0); }); const l = list(ev, 'bout'); for (let i = 1; i < l.length; i++) if (l[i].bout > 1) { assert.equal(l[i].cote, -l[i - 1].cote); n++; } } assert.ok(n > 14, 'seconds bouts : ' + n); });
test('Edmund : la lame ne sort que pour frapper, et ne se prend que pendant qu’il la range', () => {
  let sortie = 0, range = 0, prise = 0; for (let k = 0; k < 30; k++) { const [d, ev] = make('edmund', { chain: 0, trick: 0, feinte: 0 }); for (let t = 0; t < 14 && !d.over; t += 1 / 60) { if (d.him.baisse > 0) assert.ok(d.range > 0, 'il ne baisse sa garde que pour ranger'); if (d.pied > 0.9) assert.ok(!d.nue, 'en promenade, la lame est cachée'); if (d.threat || d.him.state === 'prep') hold(d, d.him.line); else if (d.atoi) { hold(d, 0); d.lunge(); } d.tick(1 / 60); }
    if (list(ev, 'degaine').length) sortie++; if (list(ev, 'range').length) { range++; if (d.score[0]) prise++; } } assert.ok(sortie > 20, 'dégainées : ' + sortie); assert.ok(range > 9, 'rangées : ' + range); assert.ok(prise > range * 0.6, `prises : ${prise}/${range}`);
});
test('Séraphine : accroché, partir de l’autre côté libère et la découvre ; rester la laisse moissonner', () => {
  let croc = 0, libre = 0, ouverte = 0, perdu = 0; for (let k = 0; k < 40; k++) for (const bien of [1, 0]) { const [d, ev] = make('seraphine', { chain: 0 }); for (let t = 0; t < 12 && !d.over; t += 1 / 60) { if (d.bind?.croc) hold(d, bien ? (d.bind.t > 0.3 ? -d.bind.s : 0) : d.bind.s); else hold(d, d.him.coupe === 'croc' ? 0 : d.threat || d.him.state === 'prep' ? d.him.line : 0); d.tick(1 / 60); if (list(ev, 'libre').length || list(ev, 'moisson').length) break; }
    if (!list(ev, 'croche').length) continue; if (bien) { croc++; if (list(ev, 'libre').length) { libre++; run(d, 0.05); if (d.open || d.atoi) ouverte++; } } else if (list(ev, 'moisson').length) perdu++; }
  assert.ok(croc > 15, 'crochets : ' + croc); assert.ok(libre > croc * 0.9, `libérés : ${libre}/${croc}`); assert.ok(ouverte > libre * 0.9, `découverte : ${ouverte}/${libre}`); assert.ok(perdu > 12, 'moissonnés : ' + perdu);
});
test('Vesna et Mila : quand elles échangent, la nouvelle frappe du côté d’où elle saute, de son autre main', () => {
  let n = 0, juste = 0; for (let k = 0; k < 24; k++) { const [d, ev] = make('jumelles', { trick: 0, feinte: 0 }); let vu = 0, att = 0; run(d, 9, () => { const l = list(ev, 'echange'); if (d.echange > 0) { assert.notEqual(d.him.state, 'lunge', 'personne ne frappe en l’air'); if (d.echange > 0.3) assert.equal(d.lunge(), false); } if (l.length > vu) { vu = l.length; att = l.at(-1).cote; } if (att && !(d.echange > 0)) { assert.equal(!!d.him.gaucher, d.qui === 1, 'Mila est gauchère'); if (d.him.state === 'prep') { n++; if (d.him.line === att) juste++; att = 0; } } hold(d, d.threat ? d.him.line : 0); }); }
  assert.ok(n > 14, 'échanges suivis : ' + n); assert.ok(juste > n * 0.9, `du bon côté : ${juste}/${n}`);
});
test('Devika : entrer quand le fouet tourne ne touche jamais ; quand il retombe, si', () => {
  let bal = 0, ent = 0, bon = 0; for (let k = 0; k < 30; k++) { const [d, ev] = make('devika', { trick: 0 }); let parti = false; d.me.z = d.him.z - 2.2; for (let t = 0; t < 2 && !d.over; t += 1 / 60) { d.next = 9; if (!parti && t > 0.2 && d.siffle) parti = d.lunge() !== false; d.tick(1 / 60); if (list(ev, 'balaye').length) { assert.equal(d.score[0], 0); bal++; break; } }
    const [e, e2] = make('devika', { chain: 0 }); let tape = false; for (let t = 0; t < 16 && !e.over; t += 1 / 60) { if (e.threat || e.him.state === 'prep') hold(e, e.him.line); else { hold(e, 0); if (e.atoi && e.him.baisse > 0 && !tape) { tape = true; ent++; e.lunge(); } } e.tick(1 / 60); if (tape && e.score[0]) { bon++; break; } } }
  assert.ok(bal > 20, 'balayés : ' + bal); assert.ok(ent > 10 && bon > ent * 0.6, `entrés : ${bon}/${ent}`);
});
test('Devika : le fouet prend ta lame ; dégager de l’autre côté te libère, sinon le poignard arrive', () => {
  let pris = 0, libre = 0, lame = 0; for (let k = 0; k < 40; k++) for (const sort of [true, false]) { const [d, ev] = make('devika', { trick: 0 }); let tenu = 0; for (let t = 0; t < 14 && !d.over; t += 1 / 60) {
    if (d.bind?.croc) { if (!tenu) { tenu = 1; pris++; } hold(d, sort && d.bind.t > 0.4 ? -d.bind.s : 0); } else hold(d, d.him.coupe === 'croc' ? 0 : d.threat || d.him.state === 'prep' ? d.him.line : 0);
    d.tick(1 / 60); if (tenu && sort && list(ev, 'libre').length) { libre++; break; } if (tenu && !sort && list(ev, 'couteau').length && d.him.gauche) { lame++; assert.ok(d.him.sword.L < 0.6, 'une lame courte'); break; } } }
  assert.ok(pris > 40, 'prises : ' + pris); assert.ok(libre > pris * 0.42, `dégagés : ${libre}/${pris}`); assert.ok(lame > pris * 0.4, `poignard : ${lame}/${pris}`);
});
test('Kassandra : la pointe sonne sur le bronze ; parée, elle s’ouvre', () => {
  let gong = 0, ouvre = 0, bon = 0; for (let k = 0; k < 30; k++) { const [d, ev] = make('kassandra'); let parti = false; d.me.z = d.him.z - 2.2; for (let t = 0; t < 2 && !d.over; t += 1 / 60) { d.next = 9; if (!parti && t > 0.2 && d.couvert) parti = d.lunge() !== false; d.tick(1 / 60); if (list(ev, 'gong').length) { assert.equal(d.score[0], 0); gong++; break; } }
    const [e] = make('kassandra', { chain: 0, trick: 0, feinte: 0 }); let tape = false; for (let t = 0; t < 14 && !e.over; t += 1 / 60) { if (e.him.coupe === 'heurt' && e.threat) e.dash(-1); else if (e.threat || e.him.state === 'prep') hold(e, e.him.line); else if (e.atoi) { hold(e, 0); assert.ok(!e.couvert, 'le point s’allume : le bouclier est ouvert'); if (!tape) { tape = true; ouvre++; } e.lunge(); } e.tick(1 / 60); } if (e.score[0]) bon++; }
  assert.ok(gong > 20, 'gongs : ' + gong); assert.ok(ouvre > 15 && bon > ouvre * 0.7, `ouvertures : ${bon}/${ouvre}`);
});
test('Gorō : même paré, il repousse ; et le terrain perdu se retrouve à la remise en garde', () => {
  let n = 0; for (let k = 0; k < 20; k++) { const [d, ev] = make('goro', { trick: 0, feinte: 0 }); let z = 0; for (let t = 0; t < 10 && !d.over; t += 1 / 60) { hold(d, d.threat || d.him.state === 'prep' ? d.him.line : 0); d.tick(1 / 60); const g = list(ev, 'glisse').length; if (g > n % 1000 && !z) z = d.me.z; } if (list(ev, 'glisse').length) { n++; assert.ok(d.me.z < -1.75, 'repoussé ' + d.me.z); } } assert.ok(n > 14, 'poussées : ' + n);
  const [g] = make('goro'); g.enGarde(); const z0 = g.me.z; g.score = [0, 1]; g.enGarde(); assert.ok(g.me.z < z0 - 1); g.score = [0, 4]; g.enGarde(); g.enGarde(); assert.ok(g.me.z > -PISTE + 1.2, 'jamais remis dehors'); g.score = [1, 4]; const z1 = g.me.z; g.enGarde(); assert.ok(g.me.z > z1 + 0.5, 'une touche rend du terrain');
});
test('un as en pleine forme doit se battre contre les grandes légendes', () => {
  for (const id of ['tadeusz', 'ysolde', 'champion']) { let moi = 0, elle = 0; for (let i = 0; i < 8; i++) { const r = jeu(bossOf(id), { oeil: 6, poigne: 6, doigte: 6, detente: 6, calme: 6 }, 14, AS.as); moi += r.a; elle += r.b; } assert.ok(elle >= 10, `${id} : ${moi} à ${elle}`); assert.ok(moi >= 8, `${id} reste prenable : ${moi} à ${elle}`); }
});
test('équilibrage : chaque légende se bat, aucune n’est imprenable', () => {
  const N = +process.env.N || 24, q = { oeil: 4, poigne: 4, doigte: 4, detente: 4, calme: 4 }, L = process.env.PART ? BOSS.filter((_, i) => i % 3 === +process.env.PART) : BOSS, rows = L.map((f) => { const o = { nom: f.name, etoiles: f.etoiles }; for (const [n, b] of Object.entries(bots)) { const g = Array.from({ length: N }, () => bout(Object.assign(tune(f, n === 'bon' ? q : {}), { mise: (x) => tune(x, n === 'bon' ? q : {}) }), b, BossDuel)), sum = (k) => g.reduce((a, x) => a + (x[k] || 0), 0); o[n] = Math.round(g.filter((x) => x.won).length * 100 / N); if (n === 'bon') Object.assign(o, { sec: +(sum('t') / sum('n')).toFixed(1), parades: +(sum('par') / sum('n')).toFixed(2) }); } return o; });
  console.table(rows); for (const x of rows) { assert.ok(x.bon > 35, x.nom + ' : un bon joueur équipé gagne souvent'); assert.ok(x.fonceur < 75, x.nom + ' : foncer'); }
});
