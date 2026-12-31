// Les essais : la lame suit la main, les règles tiennent, et taper au hasard ne gagne jamais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PISTES } from '../src/pistes.js';
import { Tuto } from '../src/tuto.js';
import { poignet } from '../src/thumb.js';
import { CAST } from '../src/foes.js';
const lui = CAST.find((f) => f.id === 'anselme'), DT = 1 / 60;
const jouer = (P, f, max = 60) => { const d = new P.C(lui, () => {}); for (let t = 0; t < max && Math.max(...d.score) < 5; t += DT) { if (d.over) d.enGarde(); f(d, t); d.tick(DT); } return d; };
const chaque = (t, n) => Math.floor(t * n) !== Math.floor((t - DT) * n);

test('la pointe va où va le pouce, dans toutes les directions', () => {
  const P = PISTES.find((p) => p.id === 'double'), ou = {};
  for (const [n, x, y] of [['g', -0.9, 0], ['d', 0.9, 0], ['h', 0, 0.9], ['b', 0, -0.9]]) { const d = new P.C(lui, () => {}); d.think = () => {}; for (let i = 0; i < 40; i++) { d.input.x = x; d.input.y = y; d.tick(DT); } ou[n] = { t: [...d.me.sword.t], h: [...d.me.sword.h] }; }
  assert.ok(ou.d.t[0] - ou.g.t[0] > 0.6, 'gauche-droite'); assert.ok(ou.h.t[1] - ou.b.t[1] > 0.6, 'haut-bas'); assert.ok(ou.h.h[1] - ou.b.h[1] < 0.3, 'en bas, c’est la pointe qui descend, pas la main');
});
test('taper au hasard perd, sur chaque piste', () => {
  for (const p of PISTES.filter((p) => p.id !== 'traits')) { let n = 0; for (let i = 0; i < 4; i++) { const d = jouer(p, (d, t) => { if (chaque(t, 5)) d.double ? d.double(false) : d.lunge(); }); n += d.score[0] > d.score[1]; } assert.ok(n <= 1, `${p.id} : ${n} sur 4`); }
});
test('la double tape : un pas de loin, la touche de près, un bond en bas', () => {
  const P = PISTES[0], d = new P.C(lui, () => {}); d.think = () => {}; const loin = d.gap; assert.ok(loin > d.portee); d.double(false); assert.equal(d.me.state, 'dash'); for (let i = 0; i < 40; i++) d.tick(DT); assert.ok(d.gap < loin - 0.7);
  d.double(true); assert.equal(d.me.state, 'dash'); for (let i = 0; i < 40; i++) d.tick(DT); d.me.z = d.him.z - 2.6; d.double(false); assert.equal(d.me.state, 'lunge');
});
test('parer puis esquiver gagne ; ne faire que reculer perd', () => {
  const P = PISTES[0], joue = (alterne) => { let k = 0, w = false; return (d) => { if (d.threat && !w) k++; w = d.threat; if (d.threat) { if (!alterne || k % 2) { if (d.him.t > 0.15) d.double(true); } else { d.input.x = d.him.o[0] * 0.95; d.input.y = d.him.o[1] * 0.95; } } else if (d.atoi) d.double(false); }; };
  let a = 0, b = 0; for (let i = 0; i < 15; i++) { const u = jouer(P, joue(true)), v = jouer(P, joue(false)); a += u.score[0] > u.score[1]; b += v.score[0] > v.score[1]; } assert.ok(a > b, `alterné ${a}, recul seul ${b}`); assert.ok(b <= 5, `recul seul : ${b}`);
});
test('le temps ne se fige que lorsque sa pointe va toucher, d’un coup, et jamais longtemps', () => {
  const essai = (pare) => { const P = PISTES.find((p) => p.id === 'jambes'), d = new P.C(lui, () => {}); let lent = 0, n = 0, was = false, fond = 1, tot = 0, long = 0, l = 0;
    for (let t = 0; t < 30; t += DT) { if (d.over) d.enGarde(); if (pare && d.threat && d.him.t > 0.12) { d.input.x = d.him.o[0] * 0.95; d.input.y = d.him.o[1] * 0.95; } d.tick(DT); if (d.cours < 0.6 && d.bulle && !d.over) { lent += DT; l += DT; long = Math.max(long, l); fond = Math.min(fond, d.cours); if (!was) { n++; if (d.pointe > 0.46 || !d.threat) tot++; } was = true; } else { was = false; l = 0; } } return { lent, n, fond, tot, long }; };
  const passif = essai(false), actif = essai(true); assert.ok(passif.n > 0 && passif.fond < 0.32, `fond ${passif.fond}`); assert.equal(passif.tot, 0, 'trop tôt'); assert.ok(passif.long < 0.85, `durée ${passif.long}`); assert.ok(actif.lent < 1.5, `bien pare, le temps court : ${actif.lent}`);
});
const lecon = (id, geste, max = 60) => { const P = PISTES.find((p) => p.id === id), d = new P.C(lui, () => {}), vu = []; let fini = 0; const T = new Tuto(d, id, { montre: (e, n, k, ph) => vu.push([e[0], ph]), jauge() {}, encore: () => d.enGarde(), fini: () => { fini = 1; } }); let t = 0; for (; t < max && !fini; t += DT) { geste(d, T, t); T.tick(DT); d.tick(DT); } return { d, T, vu, fini, t }; };
test('le mini tuto : le vrai geste valide chaque étape, on a le temps de lire', () => {
  for (const id of ['double', 'lame', 'jambes']) {
    const r = lecon(id, (d, T, t) => { const { k } = T, i = d.input; i.walk = 0; if (k === 'lame') { i.x = Math.cos(t * 4); i.y = Math.sin(t * 4); } else if (k === 'avant' || k === 'arriere') { const s = k === 'avant' ? 1 : -1; if (id === 'double') { if (chaque(t, 2)) d.double(s < 0); } else i.walk = s; } else if (k === 'bond') { if (d.him.state === 'prep') d.rompre(); } else if (d.threat && d.him.t > 0.25) { i.x = d.him.o[0] * 0.95; i.y = 0.1; } else if (k !== 'pare' && d.atoi && chaque(t, 4)) d.double ? d.double(false) : d.lunge(); });
    assert.ok(r.fini && r.t < 52, `${id} : ${r.t.toFixed(1)} s, resté sur ${r.T.k} ${r.T.phase}`); assert.equal(r.vu.filter(([, p]) => p === 'bravo').length, { lame: 4, double: 6, jambes: 7 }[id]); assert.ok(r.t > 16, 'trop vite pour lire');
  }
});
test('le mini tuto ne valide rien pour un doigt posé sans rien faire, ni pour des tapes au hasard', () => {
  const pose = lecon('jambes', (d) => { d.input.x = 0.1; d.input.y = 0.2; }, 25); assert.equal(pose.T.k, 'lame'); const tape = lecon('jambes', (d, T, t) => { if (chaque(t, 4)) d.lunge(); }, 25); assert.equal(tape.T.k, 'lame');
});
test('balancer sa lame gauche-droite en tapotant ne gagne pas', () => {
  for (const id of ['double', 'lame', 'jambes']) { const P = PISTES.find((p) => p.id === id); let n = 0, w = 0; for (const v of [6, 7, 8, 14]) { const d = jouer(P, (d, t) => { d.input.x = Math.sin(t * v); d.input.y = 0.2; if (chaque(t, 4)) d.double ? d.double(false) : d.lunge(); }); w += d.score[0] > d.score[1]; n++; } assert.ok(w <= 1, `${id} : ${w} sur ${n}`); }
});
test('une attaque basse se pare en tirant simplement le pouce vers le bas', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), l = Math.hypot(0.8, 0.6);
  for (const c of [-1, 1]) { const d = new P.C(lui, () => {}); let pare = false; d.think = () => {}; d.me.z = d.him.z - 2.6; for (let i = 0; i < 20; i++) d.tick(DT); d.attack('fente'); Object.assign(d.him, { o: [c * 0.8 / l, -0.6 / l], line: c, lx: c, tours: 0, fake: false, chain: 0 }); for (let t = 0; t < 4 && !d.over && !pare; t += DT) { if (d.threat) { d.input.x = 0; d.input.y = -1; } d.tick(DT); pare = d.him.state === 'parried'; } assert.ok(pare, c < 0 ? 'bas gauche' : 'bas droite'); }
});
test('lever sa lame ne colle pas à lui, et un appui tenu en garde chasse la sienne', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), d = new P.C(lui, () => {}); let pire = 9; d.think = () => {}; for (let t = 0; t < 4; t += DT) { d.input.y = 0.9; d.input.walk = 1; d.tick(DT); pire = Math.min(pire, d.gap); } assert.ok(pire > 2.2, `écart ${pire}`);
  let n = 0; for (let i = 0; i < 12; i++) { let ok = 0, c = 0; const e = new P.C(lui, (k) => { if (k === 'ecarte') ok = 1; }); e.attack = () => {}; e.me.z = e.him.z - 2.75; for (let t = 0; t < 2.5 && !ok; t += DT) { if (t > 0.3) { c ||= Math.sign(e.him.sword.t[0] - e.me.sword.t[0]) || 1; e.input.x = Math.max(-1, Math.min(1, e.input.x + c * 0.05)); e.input.y = e.him.y * 0.8; } e.tick(DT); } n += ok; } assert.ok(n >= 6, `chassée ${n} sur 12`);
});
test('le coup de main finit un geste, il ne choisit pas le côté', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), essai = (o, x, y) => { const d = new P.C(lui, () => {}); d.think = () => {}; d.me.z = d.him.z - 2.6; for (let i = 0; i < 20; i++) { d.input.x = 0; d.input.y = 0.2; d.tick(DT); } d.attack('fente'); Object.assign(d.him, { o, line: Math.sign(o[0]), lx: Math.sign(o[0]), tours: 0, fake: false, chain: 0 }); for (let t = 0; t < 4 && !d.over; t += DT) { if (d.threat && d.him.t > 0.12) { d.input.x = x; d.input.y = y; } d.tick(DT); if (d.him.state === 'parried') return true; } return false; };
  for (const s of [-1, 1]) for (const o of [[s * 0.995, 0.1], [s * 0.707, 0.707]]) { assert.ok(essai(o, s * 0.55, 0), 'geste court, bon côté'); assert.ok(essai(o, s * 0.6, 0.75) , 'geste trop haut, bon côté'); assert.ok(!essai(o, -s * 0.9, 0), 'mauvais côté'); assert.ok(!essai(o, 0, 0.2), 'sans rien faire'); }
});
test('ta lame est sous la sienne, tu la remontes : la sienne monte avec ; dessus, tu l’abaisses', () => {
  for (const s of [1, -1]) {
    const P = PISTES.find((p) => p.id === 'jambes'), d = new P.C({ ...lui, cran: 0 }, () => {}); d.enGarde(); d.calm = false; d.think = () => {}; d.me.z = d.him.z - 2.6; Object.assign(d.input, { held: true, x: 0, y: -0.8 * s }); for (let i = 0; i < 60; i++) d.tick(DT);
    d.attack('fente'); Object.assign(d.him, { o: [0.1, 0.995 * s], line: 1, lx: 1, tours: 0, fake: false, chain: 0 }); let vu = 0, y0 = 0, but = 0, max = 0;
    for (let i = 0; i < 900 && !d.over && but < 12; i++) { d.tick(DT); if (d.bulle && !vu) { vu = 1; y0 = d.him.sword.t[1]; } if (vu) d.input.y = Math.max(-0.95, Math.min(0.95, d.input.y + 0.09 * s)); if (vu) max = Math.max(max, (d.him.sword.t[1] - y0) * s); if (d.him.state === 'parried') but++; }
    assert.ok(vu && d.him.state === 'parried', `sens ${s} : ${d.him.state}, touché ${d.over}`); assert.ok(max > (s > 0 ? 0.15 : 0.08), `sens ${s} : bougé de ${max.toFixed(2)} m`);      // en bas, sa pointe rase déjà le sol
  }
});

test('une lame prise ne touche plus jamais, et il ne change pas de côté pendant que tu la tiens', () => {
  const P = PISTES.find((p) => p.id === 'jambes'); let prises = 0;
  for (let k = 0; k < 60; k++) {
    const vus = [], d = new P.C(lui, (e, x) => vus.push([e, x])), a = k * 0.7; d.enGarde(); d.me.z = d.him.z - 2.6; Object.assign(d.input, { held: true, x: Math.cos(a), y: Math.sin(a) }); for (let i = 0; i < 30; i++) d.tick(DT); d.attack('fente'); d.him.tours = 1; d.him.fake = false;
    for (let i = 0; i < 300 && !d.over && d.him.state !== 'parried' && d.him.state !== 'recover'; i++) { if (d.bulle || d.him.t > 0.3) { d.input.x += (d.him.o[0] - d.input.x) * 0.3; d.input.y += (d.him.o[1] - d.input.y) * 0.3; } d.tick(DT); }
    const r = vus.findIndex(([e]) => e === 'rompt'); if (r < 0) continue; prises++; const suite = vus.slice(r).map(([e]) => e); assert.ok(!suite.includes('change'), 'il change de côté, lame prise'); assert.ok(!vus.slice(r).some(([e, x]) => e === 'touch' && x.him), 'touché, lame prise');
  }
  assert.ok(prises > 30, `${prises} prises`);
});
test('tirer un instant vers le bas baisse la lame sans faire reculer ; tenir en bas fait reculer', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), d = new P.C(lui, () => {}); d.think = () => {}; d.enGarde(); d.me.z = d.him.z - 3.2; const z = d.me.z; d.input.held = true; d.input.y = -1; d.input.walk = -1; for (let i = 0; i < 10; i++) d.tick(DT); assert.ok(z - d.me.z < 0.03, `reculé de ${(z - d.me.z).toFixed(2)}`); for (let i = 0; i < 50; i++) d.tick(DT); assert.ok(z - d.me.z > 0.5);
});
test('après ta parade : riposte vive, elle touche ; molle du côté qu’il a refermé, il la pare ; molle de l’autre côté, elle touche', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), joue = (attend, cote) => { let n = 0; for (let k = 0; k < 20; k++) {
    let ref = 0; const d = new P.C({ ...lui, cran: 0 }, (e) => { if (e === 'referme') ref++; }); d.think = () => {}; d.enGarde(); d.me.z = d.him.z - 2.4; d.input.held = true;
    d.attack('fente'); Object.assign(d.him, { o: [0.9, 0.2], line: 1, lx: 1, tours: 0, fake: false, chain: 0 }); for (let i = 0; i < 400 && d.him.state !== 'lunge'; i++) d.tick(DT);
    d.go(d.him, 'recover', 1); d.him.o = [0.9, 0.2]; d.chasse1('riposte', d.beant, [1, 0], 1); for (let i = 0; i < 600 && d.him.t < attend; i++) { d.input.x = cote * 0.9; d.input.y = 0.3; d.tick(DT); }
    d.lunge(); for (let i = 0; i < 300 && !d.over && !['parried', 'recover'].includes(d.me.state); i++) d.tick(DT); if (d.over && d.score[0]) n++; } return n; };
  assert.ok(joue(0.2, 1) >= 18, 'vive'); assert.ok(joue(0.68, 1) <= 2, 'molle, côté refermé'); assert.ok(joue(0.68, -1) >= 18, 'molle, côté ouvert');
});
test('il apprend : toujours la même riposte, le fort l’attend et laisse l’autre côté ouvert ; le débutant n’apprend pas', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), va = (id, n, cote) => {
    const d = new P.C(CAST.find((f) => f.id === id), () => {}); d.think = () => {}; Object.defineProperty(d, 'couvert', { value: 0 }); for (let i = 0; i < 60; i++) d.tick(DT); let ok = false;
    for (let k = 0; k < n; k++) { const c = k === n - 1 ? cote : 1; d.go(d.him, 'guard'); d.go(d.me, 'guard'); d.over = false; d.him.z = d.me.z + 2.4; Object.assign(d.input, { x: 0.9, y: 0 }); d.me.x = 0.9; d.me.y = 0; d.chasse1('riposte', 1, [1, 0], 0.5); d.input.x = d.me.x = 0.9 * c; for (let i = 0; i < 18; i++) d.tick(DT); ok = !d.referme; d.lunge(); }
    return ok;
  };
  assert.ok(va('gaston', 4, 1)); assert.ok(va('antonin', 2, 1)); assert.ok(!va('antonin', 3, 1)); assert.ok(va('antonin', 3, -1)); assert.ok(!va('corbeau', 2, 1)); assert.ok(va('corbeau', 2, -1));
});
test('sa feinte prend celui qui se jette ; qui la voit et la suit en 0,3 s la pare toujours ; le débutant ne feinte pas', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), va = (cran, reaction) => {
    let feintes = 0, pares = 0; for (let k = 0; k < 24; k++) {
      let ch = -1, o = null, n = 0; const a = k * 0.7, d = new P.C({ ...lui, cran }, (e) => { if (e === 'change') { ch = d.clock; n++; } }); d.enGarde(); d.me.z = d.him.z - 2.6; Object.assign(d.input, { held: true, x: Math.cos(a), y: Math.sin(a) }); for (let i = 0; i < 30; i++) d.tick(DT); d.attack('fente'); d.him.fake = false; d.him.tours = cran ? 1 : 0;
      for (let i = 0; i < 300 && !d.over && !['parried', 'recover'].includes(d.him.state); i++) { if (ch < 0 || d.clock - ch >= reaction) o = [...d.him.o]; if (d.bulle || d.him.t > 0.3) { d.input.x += (o[0] - d.input.x) * 0.3; d.input.y += (o[1] - d.input.y) * 0.3; } d.tick(DT); }
      if (cran && !n) continue; feintes += n; if (!d.over) pares++; else pares -= 100;
    } return [feintes, pares]; };
  for (const cran of [1, 2, 3, 4]) { for (const r of [0, 0.3]) { const [f, p] = va(cran, r); assert.ok(f > 14 && p === f, `niveau ${cran}, réaction ${r} : ${p} parées sur ${f}`); } assert.ok(va(cran, 9)[1] < 0, `niveau ${cran} : rester de l'autre côté ne pare pas`); }
  const facile = new P.C({ ...lui, cran: 0 }, () => {}); for (let i = 0; i < 60; i++) { facile.attack('fente'); assert.equal(facile.him.tours, 0); }
});
test('il ne reste jamais figé en fente : lame prise puis lâchée, l’attaque se finit toujours', () => {
  const P = PISTES.find((p) => p.id === 'jambes'); let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const cran of [0, 1, 2, 3, 4]) for (let k = 0; k < 12; k++) {
    const d = new P.C({ ...lui, cran }, () => {}); d.lecon = {}; let c = 0, X = 0, Y = 0, nx = 0;
    for (let t = 0; t < 40; t += DT) { if (d.over) { d.enGarde(); c = d.clock; } if (t > nx) { nx = t + 0.1 + rnd() * 0.5; const a = rnd() * 6.28; X = Math.cos(a); Y = Math.sin(a); } Object.assign(d.input, { held: true, x: d.input.x + (X - d.input.x) * 0.4, y: d.input.y + (Y - d.input.y) * 0.4 }); d.tick(DT); if (d.him.state !== 'lunge') c = d.clock; assert.ok(d.clock - c < 3.2, `niveau ${cran} : figé`); }
  }
});
const croisees = (A, B) => { const s = (a, b) => a.map((v, i) => v - b[i]), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], p = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], u = s(A.t, A.h), v = s(B.t, B.h), w = s(A.h, B.h), n = x(u, v), l = Math.hypot(...n), a = p(u, u), b = p(u, v), c = p(v, v), d = p(u, w), e = p(v, w), D = a * c - b * b, i = (b * e - c * d) / D, j = (a * e - b * d) / D; return l > 1e-4 && i > 0.02 && i < 1 && j > 0.02 && j < 1 ? p(w, n) / l : null; };
test('les lames sont solides : même pendant ses feintes, elles ne se traversent pas', () => {
  const P = PISTES.find((p) => p.id === 'jambes'); let n = 11, fois = 0, feintes = 0; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const cran of [1, 2, 3, 4]) for (let k = 0; k < 6; k++) {
    const d = new P.C({ ...lui, cran }, (e) => { if (e === 'change') feintes++; }); d.lecon = {}; let av = null, nx = 0, X = 0, Y = 0;
    for (let t = 0; t < 40; t += DT) { if (d.over) { d.enGarde(); av = null; } const m = d.him; if (t > nx) { nx = t + 0.3 + rnd() * 0.4; const s = m.state === 'lunge' || m.state === 'prep'; X = s ? m.o[0] : rnd() * 2 - 1; Y = s ? m.o[1] : rnd() * 1.6 - 0.8; } Object.assign(d.input, { held: true, x: d.input.x + (X - d.input.x) * 0.35, y: d.input.y + (Y - d.input.y) * 0.35 }); d.tick(DT); const c = croisees(d.me.sword, d.him.sword); if (av !== null && c !== null && Math.sign(av) !== Math.sign(c) && Math.abs(av - c) < 0.6) fois++; av = c; }
  }
  assert.ok(feintes > 100, `trop peu de feintes : ${feintes}`); assert.ok(fois <= feintes * 0.03, `${fois} traversées pour ${feintes} feintes`);
});
test('sa lame basse se soulève : passer dessous et lever l’emporte, doucement ou vite', () => {
  const P = PISTES.find((p) => p.id === 'jambes');
  for (const v of [4, 9, 18]) { let ok = false; const d = new P.C({ ...lui, cran: 2 }, (e) => { if (e === 'ecarte') ok = true; }), m0 = d.main1; d.lecon = {}; d.input.held = true; d.think = () => {}; d.main1 = function (dt) { const h = this.him; if (h.state === 'guard') Object.assign(h, { x: 0, y: -0.7, b: 0, hi: -0.56 }); else m0.call(this, dt); };
    for (let t = 0; t < 0.6; t += DT) d.tick(DT); d.input.x = 0; d.input.y = -1; d.croise = d.contact = () => {}; for (let t = 0; t < 0.5; t += DT) { d.him.z = d.me.z + 2.7; d.tick(DT); } delete d.croise; delete d.contact; const y0 = d.him.sword.t[1]; let haut = 0; for (let t = 0; t < 0.6; t += DT) { d.input.y = Math.min(0.9, d.input.y + v * DT); d.tick(DT); haut = Math.max(haut, d.him.sword.t[1] - y0); } assert.ok(ok && haut > 0.4, `pouce ${v} : ${haut.toFixed(2)} m`); }
});
test('un vrai coup dans sa lame arrête toujours l’attaque, même pendant une feinte', () => {
  const P = PISTES.find((p) => p.id === 'jambes'); let n = 5, coups = 0, passe = 0; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const cran of [2, 3, 4]) for (let g = 0; g < 8; g++) {
    let franc = false, see = 0, k = '', X = 0, Y = 0; const d = new P.C({ ...lui, cran }, (e, x) => { if (e === 'foeLunge') franc = false; if (e === 'touch' && x.him && franc && !d.folle) passe++; }); d.lecon = {};
    for (const f of ['contact', 'effleure']) { const f0 = d[f].bind(d); d[f] = (c, h) => { if (c && d.him.state === 'lunge' && d.me.state === 'guard') { const l = Math.hypot(c.n[0], c.n[1]); if (l > 0.3 && (d.me.vx * -c.n[0] + d.me.vy * -c.n[1]) / l > 2.7) { franc || coups++; franc = true; } } f0(c, h); }; }
    for (let t = 0; t < 45; t += DT) { if (d.over) d.enGarde(); const m = d.him, at = m.state === 'lunge' || m.state === 'prep', s = at ? 'a' + m.o : m.state; if (s !== k) { k = s; see = t + 0.3 + rnd() * 0.15; } if (at && t > see) [X, Y] = m.o; const u = X - d.input.x, w = Y - d.input.y, l = Math.hypot(u, w) || 1, q = Math.min(1, 0.27 / l); Object.assign(d.input, { held: true, x: d.input.x + u * q, y: d.input.y + w * q }); d.tick(DT); }
  }
  assert.ok(coups > 60, `trop peu de coups : ${coups}`); assert.ok(passe <= coups * 0.02, `${passe} touches malgré ${coups} vrais coups`);
});
test('le bond arrière demandé pendant qu’il arme part avec son bras, et l’attaque fend l’air ; deux de suite, il suit', () => {
  const P = PISTES.find((p) => p.id === 'jambes'); let bonds = 0, esq = 0; const d = new P.C({ ...lui, cran: 3 }, (e, x) => { if (e === 'dash') { bonds++; if (x.esquive) esq++; } }); d.lecon = {}; d.think = () => {};
  const va = () => { d.me.z = d.him.z - 2.6; d.attack('fente'); Object.assign(d.him, { fake: false, tours: 0 }); d.rompre(); for (let t = 0; t < 1.2 && !d.over; t += DT) { if (d.him.state === 'prep') d.rompre(); d.tick(DT); } };
  for (let i = 0; i < 20; i++) d.tick(DT); va(); assert.deepEqual([bonds, esq, d.over || false], [1, 1, false]); assert.equal(d.him.state, 'recover'); for (let t = 0; t < 2; t += DT) d.tick(DT); va(); assert.equal(esq, 2, 'la deuxième passe encore'); if (!d.over) { for (let t = 0; t < 2; t += DT) d.tick(DT); va(); assert.equal(esq, 2, 'la troisième de suite est suivie'); }
});
test('une tape un peu trop tôt n’est pas perdue : elle part dès que sa lame est écartée', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), d = new P.C({ ...lui, cran: 1 }, () => {}); d.lecon = {}; d.think = () => {}; d.me.z = d.him.z - 2.6; for (let i = 0; i < 20; i++) d.tick(DT); d.attack('fente'); Object.assign(d.him, { fake: false, tours: 0 }); let tap = false, part = false;
  for (let t = 0; t < 4 && !d.over; t += DT) { if (d.threat) { [d.input.x, d.input.y] = d.him.o; if (d.him.lu && !tap) { tap = true; d.lunge(); } } d.tick(DT); if (d.me.state === 'lunge') { part = true; break; } } assert.ok(tap && part);
});
const pouce = (attaque = true) => {      // un vrai pouce sur un faux écran
  Object.assign(globalThis, { innerWidth: 375, innerHeight: 714 }); const h = {}, I = { x: 0, y: 0 }, vu = [], etat = { attaque, envie: 'base' }; let T = 1000;
  poignet({ addEventListener: (t, f) => { h[t] ??= f; }, setPointerCapture() {} }, { mode: () => 'jambes', input: () => I, doigt() {}, tap: () => vu.push('tape'), dash: () => vu.push('bond sec'), rompre: () => vu.push('bond'), presse: () => etat.attaque, envie: () => (etat.attaque ? etat.envie : ''), basse: () => false });
  const ev = (type, x, y) => h[type]({ type, pointerId: 1, clientX: x, clientY: y, timeStamp: T, stopImmediatePropagation() {} });
  return { vu, etat, tape(y, apres = 110) { ev('pointerdown', 190, y); T += 60; ev('pointerup', 190, y); T += apres; }, glisse(y0, y1, ms) { ev('pointerdown', 190, y0); for (let i = 1; i <= 12; i++) { T += ms / 12; ev('pointermove', 190, y0 + (y1 - y0) * i / 12); } T += 20; ev('pointerup', 190, y1); T += 400; } };
};
test('une tape pendant son attaque : un bond arrière, tout de suite ; la seconde tape d’une vieille habitude ne compte pas', () => {
  const p = pouce(); p.tape(450); assert.deepEqual(p.vu, ['bond']); p.tape(450, 600); assert.deepEqual(p.vu, ['bond']); p.etat.attaque = false; p.tape(450); assert.deepEqual(p.vu, ['bond', 'tape'], 'il n’attaque plus : la tape touche');
});
test('au milieu, ou quand il n’attaque pas, taper attaque ; une rafale n’esquive rien ; baisser sa lame ne fait jamais bondir', () => {
  const p = pouce(); p.tape(300); assert.deepEqual(p.vu, ['tape']); const q = pouce(false); q.tape(600); q.tape(600); assert.deepEqual(q.vu, ['tape', 'tape']);
  const f = pouce(false); f.tape(480); f.tape(480); f.etat.attaque = true; for (let i = 0; i < 6; i++) f.tape(480); assert.ok(!f.vu.includes('bond'));
  const r = pouce(); for (const [a, b, ms] of [[430, 640, 120], [400, 680, 90], [480, 560, 200], [380, 600, 300]]) r.glisse(a, b, ms); assert.deepEqual(r.vu, []);
});
test('la limite devine : son bras part, c’est une esquive ; je viens d’attaquer, c’est une attaque', () => {
  for (const [envie, y, veut] of [['sur', 360, true], ['base', 360, false], ['base', 450, true], ['doute', 450, false], ['doute', 500, true], ['sur', 300, false]]) { const p = pouce(); p.etat.envie = envie; p.tape(y); assert.equal(p.vu.includes('bond'), veut, `${envie} à ${y}`); }
});
test('après une attaque parée : retaper sur place n’esquive pas, descendre le pouce esquive', () => {
  const p = pouce(false); p.tape(450); p.etat.attaque = true; p.etat.envie = 'doute'; p.tape(455); assert.ok(!p.vu.includes('bond')); p.tape(530); assert.ok(p.vu.includes('bond'));
});
test('une esquive au tout dernier instant compte encore', () => {
  const P = PISTES.find((p) => p.id === 'jambes'); let vus = 0;
  for (let k = 0; k < 12; k++) { let mal = false; const d = new P.C({ ...lui, cran: 1 + k % 4 }, (e, x) => { if (e === 'touch' && x.him) mal = true; }); d.lecon = {}; d.input.held = true; let e = null; for (let t = 0; t < 30; t += DT) { if (e === null && d.hits.some((h) => h.who === 1) && !d.over) { d.retraite = 0; d.rompre(); e = t; vus++; } if (d.over || e !== null && t - e > 0.8) break; d.tick(DT); } assert.ok(e === null || !mal, `essai ${k}`); }
  assert.ok(vus > 3, `${vus} cas`);
});
test('une esquive réussie ne se paie jamais : riposter tout de suite ne jette pas sur sa pointe', () => {
  const P = PISTES.find((p) => p.id === 'jambes');
  for (const cran of [1, 2, 3, 4]) for (const quand of [0.05, 0.3, 0.6]) for (const rip of [0.1, 0.25, 0.4]) { let mal = false, e = null, r = false; const d = new P.C({ ...lui, cran }, (k, x) => { if (k === 'touch' && x.him) mal = true; }); d.lecon = {}; d.input.held = true;
    for (let t = 0; t < 30; t += DT) { if (e === null && d.threat && !d.him.vide && !d.him.lu && d.him.t > d.him.dur * quand) { if (d.over) break; d.retraite = false; d.rompre(); e = t; } if (e !== null && !r && t - e > rip) { d.lunge(); r = true; } if (e !== null && t - e > 1 || d.over) break; d.tick(DT); } assert.ok(e === null || !mal, `cran ${cran}, à ${quand}, riposte ${rip}`); }
});
test('leçon : « avancer » part toujours d’une lame au milieu, et dit quoi faire si le geste est trop court', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), d = new P.C(lui, () => {}), dits = []; const T = new Tuto(d, 'jambes', { montre() {}, jauge() {}, encore: () => d.enGarde(), dit: (m) => dits.push(m), fini() {} });
  T.doigt = false; T.suivante(); assert.equal(T.k, 'avant'); d.input.x = -0.7; d.input.y = -0.9; T.tick(DT); assert.deepEqual([d.input.x, d.input.y], [0, 0]);
  T.doigt = true; d.input.y = 0.6; for (let t = 0; t < 5; t += DT) { T.tick(DT); d.tick(DT); } assert.ok(dits.length >= 1 && dits[0].includes('plus haut')); assert.ok(T.resume('passée').includes('plus haut'));
});
test('lame et jambes : après son changement, traverser du bon côté suffit pour une ligne haute ; le mauvais côté, jamais', () => {
  const P = PISTES.find((p) => p.id === 'jambes'), d = new P.C({ ...lui, cran: 4 }, () => {}); Object.assign(d.him, { deux: true, state: 'lunge', o: [0.71, 0.71] }); d.me.state = 'guard'; d.traverse = d.clock;
  d.me.x = 0.7; d.me.y = -0.6; assert.ok(d.place); d.me.x = -0.7; assert.ok(!d.place); d.me.x = 0.7; d.traverse = -9; assert.ok(!d.place); d.traverse = d.clock; d.him.o = [0.71, -0.71]; assert.ok(!d.hausse);
});
