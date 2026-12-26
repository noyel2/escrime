import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { Fencer, BLADE } from './fencer.js';
import { V } from './shapes.js';
import { Duel, REACH, PISTE, PERFECT, BOTTES } from './duel.js';
import { FOES } from './foes.js';
import { thumb } from './thumb.js';
import { sfx, unlock, setMuted, muted } from './audio.js';

const $ = (s) => document.querySelector(s), { clamp } = THREE.MathUtils;
const coarse = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = {
  get() { try { return JSON.parse(localStorage.getItem('touche')) || {}; } catch { return {}; } },
  set(o) { try { localStorage.setItem('touche', JSON.stringify({ ...this.get(), ...o })); } catch { /* stockage refusé */ } },
};
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* indisponible */ } };

// --- Rendu ---------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, coarse ? 1.75 : 2);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;
await Promise.race([Promise.all(['800', '600'].map((w) => document.fonts?.load(w + ' 40px "Rubik"'))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
const world = buildWorld(scene, coarse), FLOOR = 0.1;

const HERO = { build: { leg: 0.92, tor: 0.54, sw: 0.198, cw: 0.184, cd: 0.13, ww: 0.138, wd: 0.108, hw: 0.15, hd: 0.125, arm: 0.066, fore: 0.053, thigh: 0.093, calf: 0.063, neck: 0.06, pec: 0.06, head: 0.98, jaw: 0.083 }, skin: '#efb493', hair: '#4a2c1c', style: 'meche', brow: 1.05, color: '#2563eb', trim: '#142a63', eye: '#5a3a22', back: 'FRA' };
const hero = new Fencer(HERO); scene.add(hero.root);
const models = []; let foe = null, index = 0;
const model = (i) => models[i] ||= (() => { const f = new Fencer(FOES[i].look); f.root.rotation.y = Math.PI; f.root.visible = false; scene.add(f.root); f.pep = FOES[i].bounce; return f; })();
function calmBody(f) { Object.assign(f, { lunge: 0, arm: 0, wind: 0, hurt: 0, stun: 0, parry: 0, cheer: 0, bend: 0, beat: 1, reach: 1, salute: 0, stand: 0, masked: true, kick: 0, fly: 0, flyT: 0, glide: 0, sag: 0, lock: 0, shove: 0, dip: 0, fleche: 0, gz: undefined }); f.rest0(); for (const s of Object.values(f.springs)) s.x = s.v = 0; }
function showFoe(i) {
  if (foe) foe.root.visible = false;
  foe = model(i);
  calmBody(foe); foe.root.visible = true; if (foeTrail) foeTrail.f = foe; else trails.push(foeTrail = new Trail(foe, '#ffb39a')); foeTrail.pts.length = 0; world.setRound(FOES[i]);
}
// Étincelles au contact des lames
const bits = Array.from({ length: 60 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff' })); m.visible = false; m.userData = { v: V(), t: 1, life: 0.3, r: 0.01 }; scene.add(m); return m; });
let nextBit = 0;
function burst(p, n, colors, r, speed, life) { for (let i = 0; i < n; i++) { const m = bits[nextBit++ % bits.length]; m.position.copy(p); m.visible = true; m.material.color.set(colors[i % colors.length]); Object.assign(m.userData, { t: 0, life: life * (0.6 + Math.random() * 0.8), r: r * (0.5 + Math.random()) }); m.userData.v.randomDirection().multiplyScalar(speed * (0.35 + Math.random())); m.userData.v.y += speed * 0.25; } }
function sparks(p, k = 1) { ringAt(p, 0.7 + 0.5 * k); burst(p, Math.round(12 * k), ['#ffffff', '#fff0a0', '#ffd23a'], 0.013, 2.4 * k, 0.28); }
// Onde de choc : le coup se lit d'un regard
const rings = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthTest: false, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 9; m.userData = { t: 1, k: 1 }; scene.add(m); return m; });
function ringAt(p, k = 1) { const m = rings.find((q) => !q.visible) || rings[0]; m.position.copy(p); m.visible = true; m.userData = { t: 0, k }; }
// Sillage : seule une lame rapide en laisse un
const TR = 12;
class Trail {
  constructor(f, color) {
    this.f = f; this.pts = []; const g = this.geo = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TR * 6), 3));
    for (let i = 0; i < TR - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx); this.c = new THREE.Color(color); this.k = 0;
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; scene.add(this.m);
  }
  update(dt) {
    const w = this.f.handR.matrixWorld, tip = V(0, 0, BLADE).applyMatrix4(w), mid = V(0, 0, BLADE * 0.8).applyMatrix4(w), last = this.pts[0];
    const v = last && dt > 0 ? tip.distanceTo(last[0]) / dt : 0; if (v > 40) this.pts.length = 0;
    this.pts.unshift([tip, mid, clamp((v - 2.5) / 7, 0, 1)]); if (this.pts.length > TR) this.pts.pop();
    const p = this.geo.attributes.position, c = this.geo.attributes.color; let any = 0;
    for (let i = 0; i < TR; i++) { const [a, b, k] = this.pts[Math.min(i, this.pts.length - 1)], q = k * (1 - i / (TR - 1)) * 0.38; any += q; p.setXYZ(i * 2, a.x, a.y, a.z); p.setXYZ(i * 2 + 1, b.x, b.y, b.z); c.setXYZ(i * 2, this.c.r * q, this.c.g * q, this.c.b * q); c.setXYZ(i * 2 + 1, 0, 0, 0); }
    p.needsUpdate = c.needsUpdate = true; this.m.visible = any > 0.02 && this.f.root.visible;
  }
}
const trails = [new Trail(hero, '#7fb0ff')]; let foeTrail = null;
// La mesure : jusqu'où porte ta fente
const measure = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.4, depthWrite: false }));
measure.renderOrder = 2; scene.add(measure);

// --- Interface -----------------------------------------------------------
let slows = []; const slowmo = (...l) => { slows = l; };
function call(text, d = 1) { const e = $('#call'); e.textContent = text; e.className = ''; e.style.setProperty('--d', d + 's'); void e.offsetWidth; e.className = 'on'; }
const hint = (t) => { const e = $('#hint'); if (e.textContent !== t) e.textContent = t; e.classList.toggle('on', !!t); };
const hush = () => { $('#call').className = ''; };
const board = () => [0, 1].forEach((i) => { const e = $('#s' + i), n = String(duel.score[i]); if (e.textContent === n) return; e.textContent = n; e.classList.remove('bump'); void e.offsetWidth; if (n !== '0') e.classList.add('bump'); });
const show = (id) => { for (const s of ['menu', 'end']) $('#' + s).hidden = s !== id; };
const timers = new Set(), after = (s, f) => { timers.add({ t: s, f }); };
const nb = (t) => t.replace(/ ([?!:»])/g, '\u00a0$1').replace('« ', '«\u00a0');

// --- Déroulement ---------------------------------------------------------
let kickX = 0, punch = 0, flash = null, veil = 0, pop = 0, overT = 0;
let duel = null, mode = 'menu', lesson = 0, passed = false, shake = 0, glint = 0, tape = [], reel = null, lastTouch = null, saluteT = 0, star = null;

const tipOf = (f) => V(0, 0, BLADE - 0.03).applyMatrix4(f.handR.matrixWorld);
const meet = () => { const a = V(0, 0, BLADE * 0.7).applyMatrix4(hero.handR.matrixWorld), b = V(0, 0, 0.3).applyMatrix4(foe.handR.matrixWorld); return a.lerp(b, 0.4); };
/** Le choc des lames : son, étincelles, main qui encaisse. Il monte avec l'échange. */
function clang(k, line) { const n = Math.min(7, duel.phrase); sparks(meet(), k); sfx.clash(line, 0.8 + k * 0.35, n); buzz(k > 1.4 ? [15, 20, 45] : 18); shake = Math.max(shake, 0.4 * k); kickX = line * 0.09 * k; punch = Math.max(punch, 0.25 * k); if (duel.phrase > 2) pop = 1; }
function events(type, x = {}) {
  const X = x.line || 1;
  if (type === 'lunge') { sfx.stomp(); sfx.whoosh(0.25); buzz(12); hint(''); }
  else if (type === 'dash' || type === 'foeDash') { const f = type === 'dash' ? hero : foe; f.leap(x.dir); sfx.whoosh(type === 'dash' ? 0.2 : 0.1); sfx.step(1.3); after(0.2, () => sfx.step(1.6)); if (type === 'dash') buzz(10); }
  else if (type === 'prepare') { hint(''); glint = 1; sfx.whoosh(0.1); sfx.step(1.4); if (x.kind === 'fleche') call('Flèche !', 0.8); }
  else if (type === 'foeLunge') { sfx.stomp(); sfx.slow(X); buzz(14); }
  else if (type === 'change') { glint = 1; foe.dip = 1; sfx.touchBlades(); sfx.whoosh(0.15); }
  else if (type === 'guarding') { foe.parry = 1; hero.dipDir = x.dir; sfx.slow(x.dir, 1.3); }
  else if (type === 'degage') { hero.dip = 1; hero.springs.yaw.v -= X * 4; sfx.whoosh(0.3); sfx.touchBlades(); buzz(12); punch = 0.4; }
  else if (type === 'parade') {
    foe.beat = X; foe.stun = 1; hero.parry = 1; foe.springs.yaw.v += X * (x.perfect ? 11 : 7); foe.springs.lean.v -= x.perfect ? 4 : 2; hero.springs.yaw.v -= X * 3;
    clang(x.perfect ? 2 : 1.3, X); if (x.perfect) { ringAt(meet(), 2.4); burst(meet(), 14, ['#ffd23a', '#fff'], 0.02, 3, 0.45); sfx.bell(); }
    slowmo([0.03, x.perfect ? 0.13 : 0.07]); call(x.perfect ? 'Parade parfaite !' : x.more ? 'Encore !' : 'Parade !', 0.7); if (!x.more && duel.foe.assist && !lesson) hint('Tape !');
  } else if (type === 'beat' || type === 'clack' || type === 'grind') { hero.parry = Math.max(hero.parry, 0.75); foe.beat = X; foe.springs.yaw.v += X * 5; foe.springs.lean.v -= 1; hero.springs.yaw.v -= X * 2; clang(type === 'grind' ? 0.7 : 1, X); if (type === 'beat') slowmo([0.06, 0.035]); }
  else if (type === 'swish') { hero.parry = 0.8; sfx.whoosh(0.09); }
  else if (type === 'wrong') { hero.parry = 1; sfx.whoosh(0.2); }
  else if (type === 'evade') { hero.parry = 0.8; foe.dip = 1; sfx.whoosh(0.22); foe.springs.tilt.v += 4; foe.springs.yaw.v -= X * 4; call('Esquivé', 0.5); }
  else if (type === 'foeBeat') { foe.parry = 1; hero.springs.yaw.v += X * 6; hero.springs.lean.v -= 1.5; clang(1, X); }
  else if (type === 'parried') { hero.beat = -X; hero.stun = 0.9; foe.parry = 1; hero.springs.yaw.v += X * 6; clang(1.4, X); slowmo([0.04, 0.07]); call('Paré', 0.5); }
  else if (type === 'broken') { foe.stun = 1; foe.springs.lean.v -= 6; foe.fly = 0; ringAt(meet(), 3); sfx.crack(); shake = 1.2; punch = 1; slowmo([0.05, 0.12], [0.4, 0.2]); call('Garde brisée !', 0.9); if (!lesson) hint('Tape !'); }
  else if (type === 'bind') { call('Corps à corps !', 0.9); hint('Gauche, droite !'); clang(1.6, 1); }
  else if (type === 'unbind') { hint(x.won && !lesson ? 'Tape !' : ''); sfx.stomp(); sfx.crack(); shake = 1.1; punch = 0.8; (x.won ? foe : hero).springs.lean.v -= 6; (x.won ? foe : hero).leap(-1); call(x.won ? 'Repoussé !' : 'Il te repousse !', 0.7); }
  else if (type === 'short') call(x.slip ? 'Il a rompu' : 'Trop loin', 0.5);
  else if (type === 'failed') { hero.stun = 0.6; }
  else if (type === 'foeShort') { call('Dans le vide !', 0.8); if (x.perfect) slowmo([0.15, 0.12]); if (duel.foe.assist && !lesson) hint('Tape !'); }
  else if (type === 'touch') touched(x);
  teach(type, x);
}

const known = () => Object.keys(store.get().bottes || {}).length;
function touched(x) {
  lastTouch = x; overT = 0; world.lamp(x.me, x.him); hint(''); const out = duel.reason === 'sortie';
  if (!out) {
    for (const [on, a, b, col, c2] of [[x.me, hero, foe, '#2f6bff', '#7fb0ff'], [x.him, foe, hero, '#ff2d3f', '#ff97a0']]) if (on) { const p = tipOf(a), k = a === hero ? 1 : 0.8; b.jolt(1.5 * k, a === hero ? duel.me.zone : 'corps'); b.hurt = 0.85 * k; b.fly = 0.62 * k; b.flyT = 0; a.bend = 1; ringAt(p, 3.2 * k); ringAt(p, 1.8); burst(p, 28, [col, c2, '#ffffff'], 0.032, 3.2, 0.7); flash = { t: 0, p, c: col }; }
    sfx.hit(); shake = 1.5; punch = 1.4;
  }
  sfx.buzzer(x.me); buzz([30, 30, 70]); slowmo([0.02, 0.13], [0.16, 0.34], [0.5, 0.2]);
  if (!out) call(x.me && x.him ? 'Double !' : x.me ? nb(BOTTES[x.botte] + ' !') : 'Touché…', 1.1);
  if (lesson) return;
  let fresh = 0; if (x.botte) { const b = store.get().bottes || {}; if (!b[x.botte]) { store.set({ bottes: { ...b, [x.botte]: 1 } }); fresh = known(); } }
  after(0.3, () => sfx.crowd(x.me ? Math.min(1.5, 0.7 + x.n * 0.12) : 0.35)); after(0.45, board);
  const note = x.annulled ? 'Quatre partout : la prochaine touche décide.' : fresh ? `Nouvelle botte ${fresh}/${Object.keys(BOTTES).length} : ${BOTTES[x.botte]}` : !x.me || out || x.him ? duel.why(x) : x.n > 3 ? `Échange de ${x.n} actions` : '';
  if (note) after(0.65, () => info(nb(note)));
  const film = !out && tape.length > 20 && (x.end || (x.me && !x.him && x.n >= 5));      // on ne revoit que les belles phrases
  after(note && !x.me ? 2.1 : note ? 1.7 : 1.25, () => { if (mode !== 'fight') return; if (!film) return next(); hush(); info(''); reel = { t: 0, from: tape[0].t, to: tape.at(-1).t }; mode = 'replay'; call('Ralenti', 0.9); after(2.7, next); });
}
const info = (t) => { const e = $('#info'); if (t) e.textContent = t; e.classList.toggle('on', !!t); };
function next() {
  if (mode !== 'replay' && mode !== 'fight') return;
  const film = mode === 'replay'; timers.clear(); info('');
  if (!film && !lastTouch.end) { world.lamp(false, false); return enGarde(true); }
  mode = 'cut'; $('#fade').classList.add('on');
  after(0.2, () => { $('#fade').classList.remove('on'); reel = null; world.lamp(false, false); if (lastTouch.end) finish(lastTouch.won); else enGarde(); });
}
function enGarde(smooth) {
  const was = [hero.root.position.z, foe.root.position.z]; duel.enGarde(); tape = []; mode = 'ready'; hint(''); info(''); let far = 0;
  if (smooth) [hero, foe].forEach((f, i) => { f.glide = was[i] - (i ? duel.him.z : duel.me.z); f.kick = f.fly = 0; far = Math.max(far, Math.abs(f.glide)); }); else { calmBody(hero); calmBody(foe); cut = true; }
  if (Math.max(...duel.score) === 4) { sfx.heart(); after(0.7, () => sfx.heart()); }
  call(Math.max(...duel.score) === 4 ? 'Touche décisive' : 'En garde', 0.7); after(Math.max(0.8, Math.min(1.5, far / 2.6)), () => { call('Allez !', 0.5); sfx.tap(); mode = 'fight'; });
}
function start(i) {
  timers.clear(); slowmo(); cue = null; reel = null; lesson = 0; index = i; showFoe(i); calmBody(hero); show(null); info(''); $('#lesson').hidden = true; $('#board').hidden = false; $('#foeName').textContent = FOES[i].name;
  duel = new Duel(FOES[i], events); board(); world.lamp(false, false); salute();
}
function salute() {
  const f = FOES[index]; mode = 'salute'; cut = true; for (const m of [hero, foe]) { Object.assign(m, { stand: 1, masked: false }); m.rest0(); } saluteT = 0; $('#verdict').dataset.who = '';
  $('#verdict h2').textContent = f.name; $('#verdict p').textContent = f.style; $('#why').textContent = nb(f.tip); $('#skipr').hidden = true; $('#verdict').classList.add('on');
  after(0.35, () => sfx.whoosh(0.08)); after(2.4, begin);
}
function begin() { if (mode !== 'salute') return; timers.clear(); $('#verdict').classList.remove('on'); hero.masked = foe.masked = true; enGarde(true); }
function finish(won) {
  mode = 'end'; hush(); $('#board').hidden = true; const f = FOES[index], last = index === FOES.length - 1, st = duel.stats, s = store.get();
  if (won) { store.set({ rank: Math.max(s.rank || 0, index + 1) }); sfx.crowd(1.4); }
  $('#etitle').textContent = won ? (last ? 'Champion' : 'Victoire') : 'Défaite';
  $('#final').textContent = `${duel.score[0]} – ${duel.score[1]}`;
  $('#quote').textContent = nb(`${f.name} : « ${won ? f.win : f.lose} »`);
  $('#stats').innerHTML = [[st.parfaites, 'parades parfaites'], [st.echange, 'plus long échange'], [`${known()}/${Object.keys(BOTTES).length}`, 'bottes trouvées']].map(([v, a]) => `<span><b>${v}</b>${a}</span>`).join('');
  $('#again').textContent = won && !last ? `${FOES[index + 1].round} : ${FOES[index + 1].name}` : 'Revanche';
  $('#again').onclick = () => { sfx.tap(); start(won && !last ? index + 1 : index); };
  calmBody(foe); calmBody(hero); star = won ? hero : foe; cut = true; show('end');
}
function menu(i = index) {
  hush(); info(''); hint('');
  timers.clear(); $('#verdict').classList.remove('on'); star = null; slide = i === index ? 0 : Math.sign(i - index); mode = 'menu'; lesson = 0; reel = null; index = i; duel = null; showFoe(i); world.lamp(false, false); cut = true;
  $('#board').hidden = $('#lesson').hidden = true;
  const s = store.get(), f = FOES[i], locked = i > (s.rank || 0);
  $('#round').textContent = f.round; $('#pick h2').textContent = f.name;
  $('#tip').textContent = nb(locked ? `Bats ${FOES[i - 1].name} pour l'affronter.` : `${f.style}. ${f.tip}`);
  $('#go').disabled = locked; $('#go').textContent = locked ? 'Pas encore qualifié' : 'En garde';
  $('#prev').disabled = !i; $('#next').disabled = i === FOES.length - 1; $('#path').innerHTML = FOES.map((_, n) => `<i class="${n < (s.rank || 0) ? 'won' : ''}${n === i ? ' here' : ''}"></i>`).join(''); $('#learn').hidden = !s.bases4; show('menu');
}

// --- Les bases : le temps se fige jusqu'au bon geste, impossible de rater ------
const LAST = 6; let cue = null;
const say = (t, c) => { $('#ltext').innerHTML = t; cue = c; };
function bases() { timers.clear(); index = 0; showFoe(0); show(null); $('#board').hidden = true; $('#lesson').hidden = false; $('#verdict').classList.remove('on'); step(1); }
function step(n) {
  if (n > LAST) { store.set({ bases4: true }); $('#lesson').hidden = true; lesson = 0; cue = null; mode = 'ready'; call('À toi de jouer !', 1.2); after(1.3, () => start(0)); return; }
  lesson = n; setup();
}
function setup() {
  timers.clear(); slowmo(); passed = false; tape = []; world.lamp(false, false); calmBody(hero); calmBody(foe); hint('');
  duel = new Duel({ ...FOES[0], counter: 0, follow: 0, trick: 0, chain: 0, slip: 0, evade: 0, solid: 9, window: 1.1 }, events); duel.calm = true;
  const g = lesson === 1 ? 4.4 : lesson === 6 ? 3.75 : 2.32; duel.me.z = -g / 2; duel.him.z = g / 2; duel.force.guard = lesson === 4 ? 1 : 0;
  $('#dots').innerHTML = Array.from({ length: LAST }, (_, i) => `<i class="${i < lesson ? 'on' : ''}"></i>`).join(''); mode = 'fight'; cue = null;
  if (lesson === 1) say('<b>Pousse vers le haut</b> pour avancer. Garde le doigt posé.', 'walk');
  if (lesson === 2) say('À portée ! <b>Tape</b> n’importe où pour attaquer.', 'tap');
  if (lesson === 3 || lesson === 5) { say(lesson === 3 ? 'Attention, il attaque…' : 'Il attaque encore…', null); duel.coach = 'parade'; after(0.7, () => duel.prepare('fente', 1, 1)); }
  if (lesson === 4) say('Cette fois il va parer. <b>Tape</b> quand même.', 'tap');
  if (lesson === 6) say('Trop loin ! <b>Coup de pouce rapide vers le haut</b> : tu bondis.', 'jump');
}
function teach(type, x) {
  if (!lesson || passed) return;
  if (type === 'foeLunge') { if (lesson === 3) say('Le temps ralentit. <b>Glisse dans le sens de la flèche</b> !', x.line > 0 ? 'right' : 'left'); else say('<b>Coup de pouce rapide vers le bas</b> : bondis en arrière !', 'back'); }
  else if (type === 'guarding') { duel.coach = 'degage'; say('Il ferme ce côté ! <b>Glisse vers l’autre</b>, ta lame passe dessous.', x.dir > 0 ? 'right' : 'left'); }
  else if (type === 'parade') { duel.coach = 'touche'; say('Parade ! Il est à découvert. <b>Tape</b> !', 'tap'); }
  else if (type === 'foeShort') { duel.coach = 'touche'; say('Dans le vide ! <b>Tape</b> !', 'tap'); }
  else if (type === 'dash' && lesson === 6) say('Et maintenant <b>tape</b> !', 'tap');
  else if (type === 'touch' && x.me) { passed = true; cue = null; sfx.tap(); $('#ltext').innerHTML = '<b>Touché !</b>'; after(1.2, () => step(lesson + 1)); }
  else if (type === 'touch' || type === 'short' || type === 'parried') after(0.9, () => { if (!passed) setup(); });
}

// --- Commandes -----------------------------------------------------------
let stick = null; let press = ['', 0]; const keys = new Set();
const strike = () => { if (mode === 'fight' && !duel.over && !(lesson && cue !== 'tap')) duel.lunge(); };
const sweep = (d) => { if (mode === 'fight' && !(lesson && cue !== (d < 0 ? 'left' : 'right') && !(lesson === 3 && (cue === 'left' || cue === 'right')))) duel.sweep(d); };
const dash = (d) => { if (mode !== 'fight' || duel.over) return; if (lesson && cue !== (d > 0 ? 'jump' : 'back')) return; duel.dash(d); };
thumb($('#c'), {
  stick(walk, hand, a, p, R) {
    stick = a ? { a, p, R } : null;
    if (!duel || mode !== 'fight') return;
    duel.input.walk = walk; if (hand !== null) duel.input.hand = hand;
  },
  sweep, dash, tap: strike,
});
$('#c').addEventListener('pointerdown', () => { if (mode === 'replay') next(); else if (mode === 'fight' && duel?.over && !lesson && overT > 0.45 && !lastTouch.end) next(); else if (mode === 'salute' && saluteT > 0.4) begin(); });
addEventListener('keydown', (e) => {
  if (e.repeat || !duel || mode === 'menu' || mode === 'end' || e.target.closest?.('button')) return;
  keys.add(e.code); if (e.code === 'Space') strike(); else if (!e.code.startsWith('Arrow')) return; else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') sweep(e.code === 'ArrowLeft' ? -1 : 1); else { const n = performance.now(); if (press[0] === e.code && n - press[1] < 260) dash(e.code === 'ArrowUp' ? 1 : -1); press = [e.code, n]; }
  e.preventDefault();
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (duel && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) duel.input.walk = 0; });
addEventListener('blur', () => { keys.clear(); if (duel) duel.input.walk = 0; });
for (const n of ['pointerdown', 'pointerup', 'keydown']) addEventListener(n, unlock, true);
$('#mute').onclick = () => { setMuted(!muted); $('#mute').setAttribute('aria-pressed', muted); store.set({ muted }); };
$('#prev').onclick = () => { sfx.tap(); menu(index - 1); }; $('#next').onclick = () => { sfx.tap(); menu(index + 1); };
$('#go').onclick = () => { sfx.tap(); if (!store.get().bases4) bases(); else start(index); };
$('#learn').onclick = () => { sfx.tap(); bases(); };
$('#skip').onclick = () => { store.set({ bases4: true }); start(0); };
$('#home').onclick = () => { sfx.tap(); menu(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'fight' && !lesson && !duel.over) { timers.clear(); enGarde(); } });

// --- Mise en scène ---------------------------------------------------------
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
let slide = 0, baseFov = 50;
const eye = V(0, 1.6, -3), look = V(0, 1, 2); let cut = true;
const chest = (f) => f.chestY, smooth = (a, b, x) => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };

/** Traduit l'état du duel en intentions du corps ; les ressorts et les appuis font le reste. */
function pose(f, other, z, zo, st, dt, time) {
  const zone = st.zone || 'corps', dir = f === hero ? 1 : -1, over = duel?.over;
  f.glide = f.glide ? Math.sign(f.glide) * Math.max(0, Math.abs(f.glide) - 2.6 * dt) : 0;
  if (f.fly) { f.flyT += dt; if (f.flyT > 0.04) { f.kick = ease(f.kick, f.fly, 5, dt); other.bend = Math.min(other.bend, Math.max(0, 1 - f.kick * 5)); } } else f.kick = ease(f.kick, 0, 7, dt);
  const base = z + f.glide - dir * f.kick, gap = Math.abs(zo + other.glide - base) - f.kick * 0 - ({ main: 0.42, jambe: 0.12 }[zone] || 0) * st.lunge, full = clamp(gap - 2.52, -0.45, 0.4), lean = full * st.lunge;
  f.reach = clamp((gap - full - 1.8) / 0.72, 0.3, 1); f.lunge = st.lunge; f.arm = st.arm; f.fleche = ease(f.fleche, st.fleche || 0, 16, dt);
  f.wind = ease(f.wind, st.prep || 0, 13, dt); f.stun = st.stun ? Math.max(f.stun, st.stun) : ease(f.stun, 0, 5, dt); f.lock = ease(f.lock, st.lock || 0, 12, dt); f.shove = ease(f.shove, st.shove || 0, 8, dt);
  f.parry = ease(f.parry, st.guard || 0, 4.5, dt); f.hurt = ease(f.hurt, 0, over ? 1.6 : 5, dt); f.bend = ease(f.bend, 0, over ? 1 : 6, dt); f.dip = ease(f.dip, 0, 9, dt); f.side = st.side;
  f.cheer = ease(f.cheer, st.cheer || 0, 7, dt); f.sag = ease(f.sag, st.sag || 0, 4, dt); f.salute = ease(f.salute, st.salute || 0, 9, dt); f.stand = ease(f.stand, st.stand || 0, 7, dt);
  const was = f.gz ?? base; f.gz = base; if (dt > 1e-5) f.vz = ease(f.vz, clamp((base - was) * dir / dt, -3.5, 3.5), 14, dt);
  f.root.rotation.y = dir > 0 ? 0 : Math.PI; f.root.position.set(0, FLOOR, base + dir * lean); f.s = dir * base + lean; f.base = dir * base; f.fwd = lean;
  f.target.set(st.line * 0.13, zone === 'tete' ? other.head.position.y : zone === 'jambe' ? 0.5 : chest(other) + (zone === 'main' ? -0.05 : 0.02), gap - lean - 0.2);
  f.swing(dt); f.update(time, dt); f.root.updateMatrixWorld(true);
}
/** Fente : le bras d'abord, la jambe arrière pousse, le pied avant se pose. Puis on revient en garde. */
function lungeOf(f, m, dt, hold) {
  if (m.state === 'lunge') { const q = clamp(m.t / m.dur, 0, 1); return [Math.max(smooth(0, 0.55, q), Math.min(f.arm, 0.98)), Math.max(smooth(0.12, 1, q), Math.min(f.lunge, 0.9))]; }
  if (duel.over) { const k = overT < 0.2 ? 0 : 5; return [ease(f.arm, 0, k * 1.2, dt), ease(f.lunge, 0, k, dt)]; }
  if (m.state === 'parried') return [ease(f.arm, 0.15, 16, dt), Math.min(f.lunge, 1 - 0.35 * smooth(0, 0.3, m.t / m.dur) - 0.65 * smooth(0.5, 1, m.t / m.dur))];
  if (m.state === 'recover') { const q = smooth(hold, 1, m.t / m.dur); return [Math.min(f.arm, 1 - smooth(hold * 0.5, 0.7, m.t / m.dur)), Math.min(f.lunge, 1 - q)]; }
  return [ease(f.arm, 0, 14, dt), ease(f.lunge, 0, 11, dt)];
}
function animate(dt, time) {
  if (reel) return playback();
  if (!duel || mode === 'end' || mode === 'menu') {
    const m = star || foe; hero.root.visible = m === hero; foe.root.visible = m === foe; slide = ease(slide, 0, 9, dt);
    Object.assign(m, { wind: 0, side: 0, lunge: 0, arm: 0, stand: 1, masked: false, s: 0, base: 0, fwd: 0, vz: 0, cheer: ease(m.cheer, m === hero ? 1 : 0, 6, dt) });
    m.root.rotation.y = Math.PI + 0.12 - slide * 1.4; m.root.position.set(-slide * 1.6, FLOOR, 1); m.target.set(0.3, 1.3, 3); m.swing(dt); m.update(time, dt); m.root.updateMatrixWorld(true); return;
  }
  hero.root.visible = foe.root.visible = true;
  const { me, him } = duel;
  if (mode === 'salute') {
    saluteT += dt; const st = { lunge: 0, arm: 0, side: 0, line: 1, stand: 1, salute: saluteT > 0.35 && saluteT < 1.7 ? 1 : 0 };
    pose(hero, foe, me.z, him.z, st, dt, time); pose(foe, hero, him.z, me.z, st, dt, time); return;
  }
  if (duel.over) overT += dt;
  const [ma, ml] = lungeOf(hero, me, dt, 0.15), [ha, hl] = lungeOf(foe, him, dt, him.state === 'recover' ? 0.5 : 0.3), T = duel.over && mode === 'fight' ? lastTouch : null, joy = overT > 0.42 ? 1 : 0;
  // Côté : +x local vaut gauche écran pour le héros, droite écran pour l'adversaire
  pose(hero, foe, me.z, him.z, { arm: ma, lunge: ml, line: -me.line, side: -me.b, zone: me.zone, lock: me.state === 'bind' ? 1 : 0, shove: duel.bind, cheer: T?.me && !T.him ? joy * 0.85 : 0, sag: T?.him && !T.me ? joy * 0.7 : 0 }, dt, time);
  pose(foe, hero, him.z, me.z, { arm: ha, lunge: hl, line: him.line, side: him.g, prep: him.state === 'prep' ? smooth(0, 0.6, him.t / him.dur) : 0, stun: him.state === 'stagger' ? 0.95 : him.state === 'parried' ? 0.75 : 0, fleche: him.kind === 'fleche' && (him.state === 'lunge' || him.state === 'recover') ? 1 : 0, lock: him.state === 'bind' ? 1 : 0, shove: -duel.bind, cheer: T?.him && !T.me ? joy * 0.85 : 0, sag: T?.me && !T.him ? joy * 0.7 : 0 }, dt, time);
  if (mode === 'fight' && !lesson && overT < 0.6) { tape.push({ t: time, h: hero.capture(), f: foe.capture() }); while (tape.length > 260 || (tape.length && time - tape[0].t > 1.7)) tape.shift(); }
}
function playback() {
  const t = Math.min(reel.to, reel.from + reel.t * (reel.to - reel.from) / 2.3); let i = tape.findIndex((x) => x.t >= t); if (i < 1) i = i < 0 ? tape.length - 1 : 1;
  const a = tape[i - 1], b = tape[i], k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1); hero.replay(a.h, b.h, k); foe.replay(a.f, b.f, k); hero.root.updateMatrixWorld(true); foe.root.updateMatrixWorld(true);
}
function shoot(dt, time) {
  const tall = innerHeight > innerWidth, e = V(), l = V(); let fov = tall ? 50 : 40, k = 7;
  if (reel) {
    const m = (hero.root.position.z + foe.root.position.z) / 2, d = tall ? 6.2 : 4.9, a = 0.1 + reel.t * 0.05;
    e.set(-d * Math.cos(a), 1.35, m - d * Math.sin(a)); l.set(0, tall ? 0.72 : 0.8, m); fov = tall ? 62 : 38; if (reel.t < 0.05) cut = true;
  } else if (mode === 'salute') {
    const a = 0.04 + 0.05 * saluteT, d = tall ? 7.2 : 6; e.set(-d * Math.cos(a), 1.3, -d * Math.sin(a)); l.set(0, tall ? 0.45 : 0.8, 0); fov = tall ? 64 : 36; k = 4;
  } else if (!duel || mode === 'menu' || mode === 'end') {
    const a = Math.sin(time * 0.25) * 0.12 - 0.1, d = 5; e.set(Math.sin(a) * d, 1.5, 1 - Math.cos(a) * d); l.set(tall ? 0 : 0.75, tall ? 0.9 : 0.98, 1); fov = tall ? 41 : 28; k = 3; if (star === hero && tall) { l.y = 0.98; fov = 45; }
  } else {
    // De dos, par-dessus l'épaule armée : on lit la distance et sa lame
    const hz = hero.gz ?? duel.me.z, fz = foe.gz ?? duel.him.z, m = hz * 0.35 + fz * 0.65, p = hero.lunge, a = duel.ask, grip = hero.lock, d = a?.dir || 0;
    e.set((tall ? -1.42 : -1.35) - 0.5 * grip, 2.1 - 0.12 * p - 0.3 * grip, hz - 2.4 + 0.3 * p); l.set(tall ? 0.16 + 0.26 * clamp(fz - hz - 2.3, 0, 1.2) : 0.05, tall ? 1.08 : 0.92, m); if (tall) fov = 52; fov += clamp(hero.vz, -2.8, 2.5) * 1.3 - 4 * p - 5 * grip; k = 11;
    if (a?.type === 'parade' || a?.type === 'degage') { fov -= 6; e.x += d * 0.1; e.z += 0.25; l.y += 0.08; }
    if (duel.over && lastTouch && mode === 'fight') { e.x -= 0.5 * smooth(0.1, 0.9, overT); fov -= 4; }
  }
  const cut0 = cut;
  if (cut) { eye.copy(e); look.copy(l); camera.fov = fov; cut = false; } else { const q = 1 - Math.exp(-k * dt); eye.lerp(e, q); look.lerp(l, q); }
  camera.position.copy(eye); kickX = ease(kickX, 0, 11, dt); punch = ease(punch, 0, 6, dt); if (!still && !reel) camera.position.x -= kickX; shake = ease(shake, 0, 9, dt);
  if (!still && shake > 0.02) camera.position.add(V((Math.random() - 0.5) * 0.04 * shake, (Math.random() - 0.5) * 0.04 * shake, 0));
  camera.lookAt(look); if (!still && !reel) camera.rotateZ(kickX * 0.14); baseFov = cut0 ? fov : ease(baseFov, fov, 6, dt); camera.fov = baseFov - (still || reel ? 0 : punch * 5); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

// --- Calque 2D : le strict nécessaire --------------------------------------
const fx = $('#fx'), g = fx.getContext('2d'); let fxr = 1;
const toScreen = (v) => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
const stroke = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
/** Ce que le jeu attend : une flèche, un anneau qui se ferme, un temps qui s'étire. */
function prompt(dt, now, u) {
  const a = duel.ask, slow = a && a.type !== 'bind' ? 1 - duel.pace : 0; veil = ease(veil, clamp(slow * 1.2, 0, 1), 14, dt);
  if (veil > 0.02) { const W = innerWidth, H = innerHeight, q = g.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.32, W / 2, H * 0.42, Math.max(W, H) * 0.66); q.addColorStop(0, 'rgba(14,18,48,0)'); q.addColorStop(1, `rgba(14,18,48,${0.62 * veil})`); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  if (a && (a.type === 'parade' || a.type === 'degage')) {
    const p = toScreen(V(0, FLOOR + chest(foe) - 0.02, foe.root.position.z - 0.3)), gold = a.type === 'parade' && a.q >= PERFECT && !a.feint, c = a.type === 'degage' ? '#2f6bff' : gold ? '#ffc21a' : '#ff2d3f', d = a.dir, hot = gold ? 1.12 : 1;
    if (!(lesson === 5)) for (let i = 0; i < 3; i++) {
      const w = (now / 300 - i * 0.22) % 1, cx = p[0] + d * (30 + i * 30 + 7 * Math.sin((now / 120) - i)) * u, h = 34 * u * hot; g.globalAlpha = 0.65 + 0.35 * Math.abs(Math.sin(w * Math.PI)); g.beginPath(); g.moveTo(cx - d * h * 0.36, p[1] - h); g.lineTo(cx + d * h * 0.36, p[1]); g.lineTo(cx - d * h * 0.36, p[1] + h);
      if (a.feint) { stroke('#1b2140', 17 * u); stroke('#fff', 10 * u); stroke('#1b2140', 3 * u); } else { stroke('#fff', 19 * u * hot); stroke(c, 12 * u * hot); }
    }
    g.globalAlpha = 1; const r = (26 + 60 * (1 - a.q)) * u; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); stroke('rgba(255,255,255,.9)', 7 * u); stroke(c, 3.5 * u);
  } else if (a?.type === 'touche' && (duel.foe.assist || lesson || duel.riposteT > 0)) { const p = toScreen(V(0, FLOOR + chest(foe), foe.root.position.z - 0.2)), r = (24 + 4 * Math.sin(now / 80)) * u; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); stroke('#fff', 10 * u); stroke('#12b868', 6 * u); }
  else if (a?.type === 'bind') {
    const W = Math.min(innerWidth * 0.72, 330), x = innerWidth / 2 - W / 2, y = innerHeight * (innerWidth > innerHeight ? 0.8 : 0.7), q = clamp((duel.bind + 1) / 2, 0, 1), bar = (x1, x2, c, w) => { g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); stroke(c, w); };
    bar(x, x + W, '#fffaf0', 30 * u); bar(x, x + W, '#ff2d3f', 20 * u); bar(x, x + W * Math.max(0.01, q), '#2f6bff', 20 * u); g.beginPath(); g.arc(x + W * q, y, 17 * u, 0, 7); g.fillStyle = '#fff'; g.fill(); stroke('#1b2140', 4 * u);
  }
  pop = Math.max(0, pop - dt * 3.5);
  if (duel.phrase > 2 && duel.quiet < 1.2) { const n = duel.phrase; g.save(); g.translate(innerWidth - 20 * u, innerHeight * (innerWidth > innerHeight ? 0.42 : 0.2)); g.rotate(-0.06); g.scale(1 + pop * 0.45, 1 + pop * 0.45); g.textAlign = 'right'; g.font = `800 ${44 * u}px Rubik,sans-serif`; g.lineWidth = 9 * u; g.strokeStyle = '#1b2140'; g.fillStyle = n > 5 ? '#ffc21a' : '#fff'; g.strokeText('×' + n, 0, 0); g.fillText('×' + n, 0, 0); g.restore(); }
}
function overlay(dt, now) {
  g.setTransform(fxr, 0, 0, fxr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.lineCap = g.lineJoin = 'round';
  const fight = duel && mode === 'fight' && !duel.over, u = Math.min(innerWidth, 460) / 390;
  measure.visible = !!duel && (mode === 'fight' || mode === 'ready') && !duel?.over;
  if (measure.visible) { const near = duel.inReach; measure.position.set(0, 0.104, duel.me.z + REACH - 0.12); measure.material.opacity = near ? 0.95 : 0.5; measure.material.color.set(near ? '#19d97c' : '#8f98ad'); }
  glint = Math.max(0, glint - dt * 3.2);
  if (flash && (flash.t += dt * 2.6) < 1 && !still) {      // la touche explose à l'écran
    const p = toScreen(flash.p), q = flash.t, D = Math.hypot(innerWidth, innerHeight); g.globalAlpha = (1 - q) ** 1.5 * 0.95; g.fillStyle = '#fff';
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + (i * 7 % 5) * 0.05, w = 0.018 + (i * 13 % 7) * 0.006, r0 = (0.16 + q * 0.4 + (i * 11 % 5) * 0.03) * D; g.beginPath(); g.moveTo(p[0] + Math.cos(a) * r0, p[1] + Math.sin(a) * r0); g.lineTo(p[0] + Math.cos(a - w) * D, p[1] + Math.sin(a - w) * D); g.lineTo(p[0] + Math.cos(a + w) * D, p[1] + Math.sin(a + w) * D); g.fill(); }
    g.globalAlpha = (1 - q) * 0.9; g.lineWidth = 26 * u * (1 - q); g.strokeStyle = flash.c; g.strokeRect(0, 0, innerWidth, innerHeight); g.globalAlpha = 1;
  }
  if (!fight) return;
  prompt(dt, now, u);
  if (glint > 0) { const p = toScreen(V(0, 0, BLADE).applyMatrix4(foe.handR.matrixWorld)), r = 26 * u * Math.sin(glint * Math.PI); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(p[0] - r, p[1]); g.lineTo(p[0] + r, p[1]); g.moveTo(p[0], p[1] - r); g.lineTo(p[0], p[1] + r); stroke('#fff', 2); g.globalAlpha = 1; }
  if (stick) {
    const { a, p, R } = stick; g.beginPath(); g.arc(a[0], a[1], R * 1.12, 0, 7); g.fillStyle = 'rgba(27,33,64,.3)'; g.fill(); stroke('rgba(255,255,255,.85)', 2.5);
    for (const [x, y] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const on = (p[0] - a[0]) * x + (p[1] - a[1]) * y > R * 0.24, q = R * 0.82, w = 7 * u, cx = a[0] + x * q, cy = a[1] + y * q; g.beginPath(); g.moveTo(cx - x * w * 0.6 - y * w, cy - y * w * 0.6 - x * w); g.lineTo(cx + x * w * 0.4, cy + y * w * 0.4); g.lineTo(cx - x * w * 0.6 + y * w, cy - y * w * 0.6 + x * w); stroke(on ? '#fff' : 'rgba(255,255,255,.5)', on ? 5 * u : 3 * u); }
    g.beginPath(); g.arc(p[0], p[1], 23 * u, 0, 7); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill();
  }
  if (cue && !stick) {                  // le pouce fantôme montre le geste
    const wide = innerWidth > innerHeight, x = innerWidth * (wide ? 0.8 : 0.5), y = innerHeight * (wide ? 0.62 : 0.8), L = 58 * u;
    const thumbAt = (px, py, r, al) => { g.globalAlpha = al; g.beginPath(); g.arc(px, py, r, 0, 7); g.fillStyle = '#fff'; g.fill(); stroke('#1b2140', 3.5); g.globalAlpha = 1; };
if (cue === 'tap') { const q = (now % 900) / 900, d = q < 0.35 ? 1 : 0; if (!d) { g.globalAlpha = 1 - (q - 0.35) / 0.65; g.beginPath(); g.arc(x, y, (24 + 60 * (q - 0.35)) * u, 0, 7); stroke('#1b2140', 5 * u); g.globalAlpha = 1; } thumbAt(x, y, (d ? 21 : 27) * u, 0.95); return; }
    const d = { walk: [0, -1], back: [0, 1], left: [-1, 0], right: [1, 0], jump: [0, -1] }[cue], fast = cue !== 'walk', T = fast ? 950 : 1700, q = (now % T) / T, m = clamp((q - 0.18) / (fast ? 0.16 : 0.34), 0, 1), e = m * m * (3 - 2 * m), al = Math.min(1, q * 9, (1 - q) * 6), f = fast ? 1 : 0;
    const x0 = x - d[0] * L * f, y0 = y - d[1] * L * f, px = x0 + d[0] * L * (1 + f) * e, py = y0 + d[1] * L * (1 + f) * e;
    g.globalAlpha = 0.55 * al; g.beginPath(); g.moveTo(x0, y0); g.lineTo(px, py); stroke('#1b2140', 14 * u); g.globalAlpha = 1; thumbAt(px, py, 25 * u, 0.96 * al);
  }
}
function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  fxr = Math.min(devicePixelRatio, 2); fx.width = innerWidth * fxr; fx.height = innerHeight * fxr; cut = true;
}
addEventListener('resize', resize);

let last = performance.now(), time = 0, heavy = 0, paces = [0, 0];
let manual = false;
function frame(now) {
  if (manual) return;
  const real = clamp((now - last) / 1000, 0, 0.05); last = now;
  advance(real, now); renderer.render(scene, camera); requestAnimationFrame(frame);
}
function advance(real, now) {
  heavy = real > 0.024 ? heavy + 1 : Math.max(0, heavy - 1);
  if (heavy > 50 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); heavy = 0; resize(); }   // la fluidité avant la définition
  let slow = 1; if (slows.length) { slow = slows[0][0]; if ((slows[0][1] -= real) <= 0) slows.shift(); }
  const dt = duel && mode === 'fight' ? duel.tick(real * slow) : real * slow; time += dt; if (reel) reel.t += real;
  for (const t of [...timers]) if ((t.t -= real) <= 0 && timers.delete(t)) t.f();
  if (duel && mode === 'fight') {
    if (keys.size) { const i = duel.input; if (keys.has('ArrowUp')) i.walk = 1; else if (keys.has('ArrowDown')) i.walk = -1; if (keys.has('ArrowLeft')) i.hand = -1; else if (keys.has('ArrowRight')) i.hand = 1; }
    if (lesson === 5 && cue === 'back' && duel.input.walk < 0 && duel.ask?.q > 0.45) duel.dash(-1);     // tirer lentement marche aussi
    if (lesson === 6 && cue === 'jump' && duel.gap < 2.7) say('À portée. <b>Tape</b> !', 'tap');
    const e = $('#garde'); e.firstChild.style.transform = `scaleX(${duel.balance})`; e.classList.toggle('low', duel.balance < 0.35);
    if (lesson === 1 && !passed && duel.gap < 2.45) { passed = true; duel.input.walk = 0; sfx.tap(); after(0.2, () => step(2)); }
  }
  for (const m of bits) if (m.visible) { const u = m.userData; u.t += Math.max(dt, real * 0.35); u.v.y -= 6 * dt; m.position.addScaledVector(u.v, Math.max(dt, real * 0.35)); m.scale.setScalar(u.r * Math.max(0.01, 1 - (u.t / u.life) ** 3)); if (u.t > u.life) m.visible = false; }
  for (const m of rings) if (m.visible) { const q = m.userData; q.t += real * 3.2; m.scale.setScalar((0.05 + 0.32 * (1 - (1 - q.t) ** 3)) * q.k); m.material.opacity = (1 - q.t) * 0.95; m.quaternion.copy(camera.quaternion); if (q.t >= 1) m.visible = false; }
  animate(dt, time); for (const f of [hero, foe]) if (f.land) { if (mode !== 'menu') sfx.step(f === hero ? 0.9 : 0.55); f.land = null; }
  shoot(real, time); overlay(real, now);
  world.update(time, dt, (foe.root.position.z + (hero.root.visible ? hero.root.position.z : foe.root.position.z)) / 2);
  for (const t of trails) t.update(dt);
}
if (store.get().muted) { setMuted(true); $('#mute').setAttribute('aria-pressed', true); }
resize(); menu(Math.min(store.get().rank || 0, FOES.length - 1));
if (import.meta.env.DEV || location.hash === '#test') window.__game = { get duel() { return duel; }, get mode() { return mode; }, get lesson() { return lesson; }, get cue() { return cue; }, get reel() { return reel; }, start, menu, bases, step, strike, sweep, dash, setup, camera, scene, get foe() { return foe; }, hero,
  tick(sec, until) { manual = true; for (let i = 0; i < sec * 60; i++) { advance(1 / 60, last += 1000 / 60); if (until?.()) break; } renderer.render(scene, camera); return mode; }, store, renderer };
requestAnimationFrame(frame);
// Les adversaires suivants se sculptent pendant qu'on regarde le premier
let later = 0; const prep = () => { if (later < FOES.length && !manual) { if (mode === 'menu') model(later++); setTimeout(prep, 400); } }; setTimeout(prep, 900);
