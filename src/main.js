import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { Fencer, BLADE, STRIDE } from './fencer.js';
import { V } from './shapes.js';
import { Duel, REACH, PISTE } from './duel.js';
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
const model = (i) => models[i] ||= (() => { const f = new Fencer(FOES[i].look); f.root.rotation.y = Math.PI; f.root.visible = false; scene.add(f.root); return f; })();
function calmBody(f) { Object.assign(f, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, cheer: 0, bend: 0, beat: 1, reach: 1, salute: 0, step: 0, stand: 0, masked: true, vz: 0, kick: 0, fly: 0, gz: undefined }); for (const s of Object.values(f.springs)) s.x = s.v = 0; }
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
let kickX = 0, punch = 0, flash = null, aim = null;
let duel = null, mode = 'menu', lesson = 0, passed = false, shake = 0, glint = 0, tape = [], reel = null, lastTouch = null, saluteT = 0, star = null;

const tipOf = (f) => V(0, 0, BLADE - 0.03).applyMatrix4(f.handR.matrixWorld);
function events(type, x = {}) {
  if (type === 'lunge') { sfx.stomp(); sfx.whoosh(0.25); buzz(12); hint(''); }
  else if (type === 'prepare') { glint = 1; sfx.whoosh(0.1); sfx.step(1.4); }
  else if (type === 'change') { glint = 1; sfx.touchBlades(); }
  else if (type === 'foeLunge') { sfx.stomp(); sfx.whoosh(0.28); }
  else if (type === 'beat' || type === 'clack' || type === 'parade') {
    const big = type === 'parade';
    foe.beat = x.line; hero.parry = 1; foe.springs.yaw.v += x.line * (big ? 8 : 5); foe.springs.lean.v -= big ? 3 : 1.4; foe.kick = Math.max(foe.kick, big ? 0.2 : 0.07);
    sparks(meet(), big ? 1.8 : 1); sfx.clash(x.line, big ? 1.4 : 1, Math.min(6, duel.beats)); buzz(big ? [15, 25, 45] : 18); shake = big ? 1 : 0.45; kickX = x.line * (big ? 0.16 : 0.09); punch = big ? 0.6 : 0.22;
    if (big) { slowmo([0.03, 0.1], [0.35, 0.28]); call('Parade !', 0.7); if (duel.foe.assist && !lesson) hint('Tape !'); } else slowmo([0.06, 0.04]);
  } else if (type === 'swish') { hero.parry = 0.8; sfx.whoosh(0.09); }
  else if (type === 'foeBeat') { foe.parry = 1; hero.springs.yaw.v += x.line * 5; sparks(meet(), 1); sfx.clash(-x.line, 0.9); buzz(18); shake = 0.45; kickX = x.line * 0.08; }
  else if (type === 'parried' || type === 'shell') { hero.beat = -(x.line || 1); foe.parry = 1; hero.springs.yaw.v += (x.line || 1) * 5; sparks(meet(), 1.3); sfx.clash(x.line, 1.1); buzz(25); shake = 0.7; punch = 0.3; slowmo([0.04, 0.07]); call(type === 'shell' ? 'Sur la coquille' : 'Bloqué', 0.6); }
  else if (type === 'legOut') { foe.springs.hop.v += 1.6; sfx.whoosh(0.2); call('Raté !', 0.6); }
  else if (type === 'evade') { hero.parry = 0.8; sfx.whoosh(0.22); foe.springs.tilt.v += 4; foe.springs.yaw.v -= x.line * 4; call('Esquivé', 0.5); }
  else if (type === 'short') call('Trop loin', 0.6);
  else if (type === 'foeShort') { call('Dans le vide !', 0.8); slowmo([0.5, 0.3]); if (duel.foe.assist && !lesson) hint('Tape !'); }
  else if (type === 'touch') touched(x);
  teach(type, x);
}
const meet = () => { const a = V(0, 0, BLADE * 0.7).applyMatrix4(hero.handR.matrixWorld), b = V(0, 0, 0.25).applyMatrix4(foe.handR.matrixWorld); return a.lerp(b, 0.4); };

function touched(x) {
  lastTouch = x; world.lamp(x.me, x.him); hint('');
  const out = duel.log[0]?.[1] === 'sortie';
  if (!out) { if (x.me) { const p = tipOf(hero); foe.jolt(1.5, duel.me.zone); foe.hurt = 0.85; foe.fly = 0.6; hero.bend = 1; ringAt(p, 3.2); ringAt(p, 1.8); burst(p, 30, ['#2f6bff', '#7fb0ff', '#ffffff'], 0.032, 3.2, 0.7); flash = { t: 0, p, c: '#2f6bff' }; punch = 1.4; } if (x.him) { const p = tipOf(foe); hero.jolt(1.4); hero.hurt = 0.7; hero.fly = 0.4; foe.bend = 1; ringAt(p, 2); burst(p, 16, ['#ff2d3f', '#ffffff'], 0.026, 2.6, 0.6); if (!x.me) flash = { t: 0, p, c: '#ff2d3f' }; punch = Math.max(punch, 0.8); buzz([40, 40, 60]); } sfx.hit(); shake = 1.5; }
  sfx.buzzer(x.me); buzz([30, 30, 70]); slowmo([0.02, 0.13], [0.16, 0.45], [0.5, 0.3]);
  if (!out) call(x.me && x.him ? 'Double !' : x.me ? { tete: 'En pleine tête !', main: 'À la main !', jambe: 'À la jambe !' }[duel.me.zone] || 'Touché !' : 'Aïe !', 0.9);
  if (lesson) return;
  after(0.35, () => sfx.crowd(x.me ? 1 : 0.4));
  after(0.9, () => {
    hush(); board(); $('#verdict h2').textContent = x.annulled ? 'Double, on rejoue' : x.me && x.him ? 'Coup double' : x.me ? 'Touché !' : `Touche pour ${FOES[index].name}`; $('#verdict').dataset.who = x.me && x.him ? 'two' : x.me ? 'me' : 'him';
    $('#verdict p').textContent = ''; $('#why').textContent = x.annulled ? 'Quatre partout : la prochaine touche décide.' : duel.why(x); $('#skipr').hidden = !!store.get().seen; store.set({ seen: true }); $('#verdict').classList.add('on');
    if (!out && tape.length > 20) reel = { t: 0, from: tape[0].t, to: tape.at(-1).t }; mode = 'replay';
    after(out ? 2 : 3, next);
  });
}
function next() {
  if (mode !== 'replay') return;
  mode = 'cut'; timers.clear(); $('#fade').classList.add('on');
  after(0.2, () => {
    $('#verdict').classList.remove('on'); $('#fade').classList.remove('on'); reel = null; world.lamp(false, false);
    if (lastTouch.end) finish(lastTouch.won); else enGarde();
  });
}
function enGarde(smooth) {
  duel.enGarde(); calmBody(hero); calmBody(foe); tape = []; mode = 'ready'; cut = !smooth; hint('');
  if (Math.max(...duel.score) === 4) { sfx.heart(); after(0.9, () => sfx.heart()); }
  call('En garde', 0.7); after(0.8, () => { call('Allez !', 0.5); sfx.tap(); mode = 'fight'; });
}
function start(i) {
  timers.clear(); slowmo(); cue = null; reel = null; lesson = 0; index = i; showFoe(i); show(null); $('#lesson').hidden = true; $('#board').hidden = false; $('#foeName').textContent = FOES[i].name;
  duel = new Duel(FOES[i], events); board(); world.lamp(false, false); salute();
}
function salute() {
  const f = FOES[index]; mode = 'salute'; cut = true; for (const m of [hero, foe]) Object.assign(m, { stand: 1, masked: false }); saluteT = 0; $('#verdict').dataset.who = '';
  $('#verdict h2').textContent = f.name; $('#verdict p').textContent = f.style; $('#why').textContent = nb(f.tip); $('#skipr').hidden = true; $('#verdict').classList.add('on');
  after(0.35, () => sfx.whoosh(0.08)); after(2.4, begin);
}
function begin() { if (mode !== 'salute') return; timers.clear(); $('#verdict').classList.remove('on'); enGarde(true); }
function finish(won) {
  mode = 'end'; hush(); $('#board').hidden = true; const f = FOES[index], last = index === FOES.length - 1, st = duel.stats, s = store.get();
  if (won) { store.set({ rank: Math.max(s.rank || 0, index + 1) }); sfx.crowd(1.4); }
  $('#etitle').textContent = won ? (last ? 'Champion' : 'Victoire') : 'Défaite';
  $('#final').textContent = `${duel.score[0]} – ${duel.score[1]}`;
  $('#quote').textContent = nb(`${f.name} : « ${won ? f.win : f.lose} »`);
  $('#stats').innerHTML = [[st.parades, 'parades'], [st.ripostes, 'ripostes'], [st.battements, 'coups de lame']].map(([v, a]) => `<span><b>${v}</b>${a}</span>`).join('');
  $('#again').textContent = won && !last ? `${FOES[index + 1].round} : ${FOES[index + 1].name}` : 'Revanche';
  $('#again').onclick = () => { sfx.tap(); start(won && !last ? index + 1 : index); };
  calmBody(foe); calmBody(hero); star = won ? hero : foe; cut = true; show('end');
}
function menu(i = index) {
  hush();
  timers.clear(); $('#verdict').classList.remove('on'); star = null; slide = i === index ? 0 : Math.sign(i - index); mode = 'menu'; lesson = 0; reel = null; index = i; duel = null; showFoe(i); world.lamp(false, false); cut = true;
  $('#board').hidden = $('#lesson').hidden = true;
  const s = store.get(), f = FOES[i], locked = i > (s.rank || 0);
  $('#round').textContent = f.round; $('#pick h2').textContent = f.name;
  $('#tip').textContent = nb(locked ? `Bats ${FOES[i - 1].name} pour l'affronter.` : `${f.style}. ${f.tip}`);
  $('#go').disabled = locked; $('#go').textContent = locked ? 'Pas encore qualifié' : 'En garde';
  $('#prev').disabled = !i; $('#next').disabled = i === FOES.length - 1; $('#path').innerHTML = FOES.map((_, n) => `<i class="${n < (s.rank || 0) ? 'won' : ''}${n === i ? ' here' : ''}"></i>`).join(''); $('#learn').hidden = !s.bases3; show('menu');
}

// --- Les bases : le jeu attend le geste, impossible de rater -----------------
const LAST = 5; let turns = 0, cue = null;
const say = (t, c) => { $('#ltext').innerHTML = t; cue = c; };
function bases() { timers.clear(); index = 0; showFoe(0); show(null); $('#board').hidden = true; $('#lesson').hidden = false; $('#verdict').classList.remove('on'); turns = 0; step(1); }
function step(n) {
  if (n > LAST) { store.set({ bases3: true }); $('#lesson').hidden = true; lesson = 0; cue = null; mode = 'ready'; call('À toi de jouer !', 1.2); after(1.3, () => start(0)); return; }
  lesson = n; turns = 0; setup();
}
function setup() {
  timers.clear(); slowmo(); passed = false; tape = []; world.lamp(false, false); calmBody(hero); calmBody(foe); hint('');
  duel = new Duel({ ...FOES[0], reflex: 0, change: 0, track: 0, evade: 0, counter: 0, reach: 2.4, tell: 0.8 }, events); duel.calm = true; duel.shift = 1e9;
  const g = lesson === 1 ? 3.8 : 2.32; duel.me.z = -g / 2; duel.him.z = g / 2; duel.him.g = duel.him.want = -0.75; duel.input.hand = duel.me.b = lesson === 1 || lesson === 2 ? 0.6 : 0;
  $('#dots').innerHTML = Array.from({ length: LAST }, (_, i) => `<i class="${i < lesson ? 'on' : ''}"></i>`).join(''); mode = 'fight'; cue = null;
  if (lesson === 1) say('<b>Pousse vers le haut</b> pour avancer. Garde le doigt posé.', 'walk');
  if (lesson === 2) say('À portée ! <b>Tape sur lui</b>, là où tu veux toucher.', 'tap');
  if (lesson === 3) say('<b>Glisse à gauche, à droite</b> pour frapper sa lame.', 'beat');
  if (lesson === 4) { say('Il attaque ! <b>Glisse d’un côté</b> pour chasser sa lame.', 'beat'); duel.hold = () => false; after(0.6, () => duel.prepare(1, 'attaque', turns % 2 ? 1 : -1)); }
  if (lesson === 5) { say('Il prépare un gros coup. <b>Tire vers le bas</b> pour reculer.', 'back'); duel.hold = () => duel.gap > 2.85; after(0.6, () => duel.prepare(1, 'attaque', -1)); }
}
function teach(type, x) {
  if (!lesson || passed) return;
  const wait = () => slowmo([0.05, 0.07], [0.02, 60]);        // le temps s'arrête jusqu'à la tape
  if (type === 'lunge') { slowmo(); return; }
  if (lesson === 3 && type === 'beat') {
    if (++turns < 4) $('#ltext').innerHTML = `<b>${['Encore !', 'Dans l’autre sens !', 'Une dernière !'][turns - 1]}</b> Tu peux le faire quand tu veux.`;
    else { duel.him.dur = 99; say(`Sa lame est partie à ${x.line < 0 ? 'gauche' : 'droite'}. <b>Tape du côté ouvert</b> !`, 'tap'); wait(); }
  } else if (lesson === 4 && type === 'parade') { say('Dévié ! Il est à découvert. <b>Tape</b> !', 'tap'); wait(); }
  else if (lesson === 5 && type === 'foeShort') { say('Il a frappé dans le vide. <b>Tape</b> !', 'tap'); wait(); }
  else if (type === 'touch' && x.me) { passed = true; cue = null; sfx.tap(); $('#ltext').innerHTML = '<b>Touché !</b>'; after(1.2, () => { step(lesson + 1); }); }
  else if (type === 'touch' || type === 'short' || type === 'parried') after(0.9, () => { if (!passed) setup(); });
}

// --- Commandes -----------------------------------------------------------
let stick = null; const keys = new Set();
// Où veut-il toucher ? On compare la tape au corps de l'adversaire, à l'écran.
const spotOf = (zone, line) => { const z = foe.root.position.z, y = chest(foe); return zone === 'tete' ? foe.head.getWorldPosition(V()) : zone === 'main' ? foe.handR.getWorldPosition(V()) : zone === 'jambe' ? V(0.05, 0.55, z - 0.26) : V(-line * 0.13, FLOOR + y, z - 0.2); };
function pick(x, y) {
  const at = (zone, line) => toScreen(spotOf(zone, line)), body = at('corps', 0), head = at('tete'), hand = at('main'), leg = at('jambe'), H = Math.max(60, leg[1] - head[1]), far = (p) => Math.hypot(x - p[0], y - p[1]);
  const low = y > leg[1] + H * 0.45 || Math.abs(x - body[0]) > H * 0.8;          // tape loin du corps : seul le côté compte
  if (low) return { zone: 'corps', line: duel.foe.assist ? duel.opening : x < innerWidth / 2 ? -1 : 1 };
  const line = Math.abs(x - body[0]) < H * 0.07 ? duel.opening : x < body[0] ? -1 : 1;   // en plein milieu : le côté ouvert
  if (far(hand) < H * 0.13) return { zone: 'main', line: Math.sign(duel.him.g) || 1 };
  if (y < head[1] + H * 0.16) return { zone: 'tete', line: Math.abs(x - head[0]) < H * 0.07 ? duel.opening : x < head[0] ? -1 : 1 };
  if (y > leg[1] - H * 0.26) return { zone: 'jambe', line };
  return { zone: 'corps', line };
}
const strike = (x, y) => {
  if (mode !== 'fight' || duel.over) return; if (lesson && cue !== 'tap') return;
  const q = lesson || x === undefined ? { zone: 'corps', line: duel.opening } : pick(x, y);
  if (duel.lunge(q.line, q.zone)) aim = { ...q, t: 0 };
};
const sweep = (d) => { if (mode === 'fight' && !(lesson && cue !== 'beat')) duel.sweep(d); };
thumb($('#c'), {
  stick(walk, hand, a, p, R) {
    stick = a ? { a, p, R } : null;
    if (!duel || mode !== 'fight') return;
    duel.input.walk = walk; if (hand !== null) duel.input.hand = hand;
  },
  sweep, tap: strike,
});
$('#c').addEventListener('pointerdown', () => { if (mode === 'replay') next(); else if (mode === 'salute' && saluteT > 0.4) begin(); });
addEventListener('keydown', (e) => {
  if (e.repeat || !duel || mode === 'menu' || mode === 'end' || e.target.closest?.('button')) return;
  keys.add(e.code); if (e.code === 'Space') strike(); else if (!e.code.startsWith('Arrow')) return; else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') sweep(e.code === 'ArrowLeft' ? -1 : 1);
  e.preventDefault();
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (duel && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) duel.input.walk = 0; });
addEventListener('blur', () => { keys.clear(); if (duel) duel.input.walk = 0; });
for (const n of ['pointerdown', 'pointerup', 'keydown']) addEventListener(n, unlock, true);
$('#mute').onclick = () => { setMuted(!muted); $('#mute').setAttribute('aria-pressed', muted); store.set({ muted }); };
$('#prev').onclick = () => { sfx.tap(); menu(index - 1); }; $('#next').onclick = () => { sfx.tap(); menu(index + 1); };
$('#go').onclick = () => { sfx.tap(); if (!store.get().bases3) bases(); else start(index); };
$('#learn').onclick = () => { sfx.tap(); bases(); };
$('#skip').onclick = () => { store.set({ bases3: true }); start(0); };
$('#home').onclick = () => { sfx.tap(); menu(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'fight' && !lesson && !duel.over) { timers.clear(); enGarde(); } });

// --- Mise en scène ---------------------------------------------------------
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
let slide = 0, baseFov = 50;
const eye = V(0, 1.6, -3), look = V(0, 1, 2); let cut = true;
const chest = (f) => f.chestY;

/** Règle l'allonge pour que la pointe s'arrête sur la veste d'en face. */
function pose(f, other, z, zo, state, dt, time) {
  const zone = state.zone || 'corps', gap = Math.abs(zo - z) - ({ main: 0.42, jambe: 0.12 }[zone] || 0) * state.lunge, { lunge, line, side, prep, open, parried } = state;
  const full = clamp(gap - 2.52, -0.45, 0.4), dash = full * lunge;   // bras tendu : c'est le corps qui s'ajuste
  f.reach = clamp((gap - full - 1.8) / 0.72, 0.3, 1);
  f.lunge = lunge; f.wind = ease(f.wind, prep, 14, dt); f.stun = ease(f.stun, open && parried ? 0.75 : 0, 13, dt);
  f.parry = ease(f.parry, 0, 6, dt); f.hurt = ease(f.hurt, 0, duel?.over ? 1 : 5, dt); f.bend = ease(f.bend, 0, duel?.over ? 1 : 6, dt); f.side = side;
  const dir = f === hero ? 1 : -1, was = f.gz ?? z; f.gz = z; f.salute = ease(f.salute, state.salute || 0, 9, dt); f.root.rotation.y = f === hero ? 0 : Math.PI;
  if (f.fly) { f.flyT = (f.flyT || 0) + dt; if (f.flyT > 0.05) { f.kick = ease(f.kick, f.fly, 6, dt); other.bend = Math.min(other.bend, Math.max(0, 1 - f.kick * 5)); } } else { f.flyT = 0; f.kick = ease(f.kick, 0, 7, dt); } f.root.position.set(0, FLOOR, z + dir * (dash - f.kick));
  const moved = (z - was) * dir; f.vz = ease(f.vz, dt > 0 ? clamp(moved / dt, -3, 3) : f.vz, 10, dt); if (Math.abs(moved) < 1) f.step += moved / STRIDE; if (Math.abs(moved) < 0.0015) f.step = ease(f.step, Math.round(f.step), 14, dt);
  f.target.set(line * 0.13, zone === 'tete' ? other.head.position.y : zone === 'jambe' ? 0.5 : chest(other) + (zone === 'main' ? -0.05 : 0.02), gap - dash - 0.2);
  f.stand = ease(f.stand, state.stand || 0, 10, dt); f.swing(dt); f.update(time); f.root.updateMatrixWorld(true);
}
function animate(dt, time) {
  if (reel) return playback();
  if (!duel || mode === 'end' || mode === 'menu') {
    const m = star || foe; hero.root.visible = m === hero; foe.root.visible = m === foe; slide = ease(slide, 0, 9, dt);
    Object.assign(m, { wind: 0, side: 0, lunge: 0, stand: 1, masked: false, cheer: ease(m.cheer, m === hero ? 1 : 0, 6, dt) });
    m.root.rotation.y = Math.PI + 0.12 - slide * 1.4; m.root.position.set(-slide * 1.6, FLOOR, 1); m.target.set(0.3, 1.3, 3); m.swing(dt); m.update(time); m.root.updateMatrixWorld(true); return;
  }
  hero.root.visible = foe.root.visible = true;
  const { me, him } = duel;
  if (mode === 'salute') {
    saluteT += dt; const st = { lunge: 0, side: 0, line: 1, prep: 0, stand: 1, salute: saluteT > 0.35 && saluteT < 1.7 ? 1 : 0 };
    pose(hero, foe, me.z, him.z, st, dt, time); pose(foe, hero, him.z, me.z, st, dt, time); return;
  }
  const ml = me.state === 'lunge' ? 1 - (1 - clamp(me.t / (me.travel || 0.17), 0, 1)) ** 2 : duel.over && (lastTouch?.me || hero.lunge > 0.8) ? hero.lunge : ease(hero.lunge, 0, me.state === 'recover' && me.t < 0.12 ? 2 : 9, dt);
  const hl = him.state === 'lunge' ? Math.max(foe.lunge, 1 - (1 - clamp(him.t / 0.15, 0, 1)) ** 2) : duel.over && foe.lunge > 0.8 ? foe.lunge : ease(foe.lunge, 0, him.state === 'recover' && him.t < 0.35 ? 1 : 9, dt);
  // Côté : +x local vaut gauche écran pour le héros, droite écran pour l'adversaire
  pose(hero, foe, me.z, him.z, { lunge: ml, line: -(me.state === 'lunge' ? me.line : duel.side), side: -me.b, zone: me.zone, prep: 0, open: me.state === 'recover' && me.dur === 0.3, parried: true }, dt, time);
  const prep = him.state === 'prep';
  pose(foe, hero, him.z, me.z, { lunge: hl, line: prep || him.state === 'lunge' ? him.line : Math.sign(him.g), side: him.g, prep: prep ? clamp(him.t / 0.12, 0, 1) * 0.55 : 0, open: him.open || him.state === 'beaten', parried: him.state === 'parried' || him.state === 'beaten' }, dt, time);
  if (mode === 'fight' && !lesson) {
    tape.push({ t: time, h: snap(hero), f: snap(foe) });
    while (tape.length && time - tape[0].t > 1.5) tape.shift();
  }
}
const KEYS = ['lunge', 'wind', 'stun', 'parry', 'hurt', 'bend', 'side', 'step', 'beat', 'reach', 'vz'];
const snap = (f) => [f.root.position.z, f.target.x, f.target.y, f.target.z, f.springs.yaw.x, f.springs.lean.x, ...KEYS.map((k) => f[k])];
function playback() {
  const t = Math.min(reel.to, reel.from + reel.t * 0.6); let i = tape.findIndex((x) => x.t >= t); if (i < 1) i = i < 0 ? tape.length - 1 : 1;
  const a = tape[i - 1], b = tape[i], k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1);
  for (const [f, x, y] of [[hero, a.h, b.h], [foe, a.f, b.f]]) {
    const v = x.map((q, j) => q + (y[j] - q) * k);
    f.root.position.set(0, FLOOR, v[0]); f.target.set(v[1], v[2], v[3]); f.springs.yaw.x = v[4]; f.springs.lean.x = v[5]; KEYS.forEach((n, j) => { f[n] = v[6 + j]; });
    f.update(t); f.root.updateMatrixWorld(true);
  }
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
    const { me, him } = duel, m = me.z * 0.35 + him.z * 0.65, p = hero.lunge;
    e.set(tall ? -1.42 : -1.35, 2.1 - 0.12 * p, me.z - 2.4 + 0.3 * p); l.set(tall ? 0.1 : 0.05, tall ? 1.08 : 0.92, m); if (tall) fov = 52; fov += clamp(me.v, -2.8, 2.5) * 1.1 - 4 * p; k = 11;
    if (him.state === 'prep' || him.state === 'lunge') fov -= 1.5;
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
  // Lisible d'un coup d'œil : d'où vient sa lame, et quand la voie est libre
  const h = duel.him, danger = h.state === 'prep' || h.state === 'lunge';
  if (danger) { const p = toScreen(foe.handR.getWorldPosition(V())), q = clamp(h.t / h.dur, 0, 1); g.beginPath(); g.arc(p[0], p[1], (46 - 18 * q) * u, 0, 7); stroke('#fff', 9 * u); stroke('#ff2d3f', 5 * u); }
  else if ((duel.foe.assist || lesson > 1) && duel.inReach && duel.me.state === 'guard' && cue !== 'beat') { const p = toScreen(spotOf('corps', duel.opening)), r = (17 + 2.5 * Math.sin(now / 110)) * u; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); stroke('#fff', 8 * u); stroke('#12b868', 4.5 * u); }
  if (aim && (aim.t += dt) < 0.3) { const p = toScreen(spotOf(aim.zone, aim.line)), q = aim.t / 0.3; g.globalAlpha = 1 - q; g.beginPath(); g.arc(p[0], p[1], (34 - 20 * q) * u, 0, 7); stroke('#fff', 7 * u); stroke('#2f6bff', 4 * u); g.globalAlpha = 1; }
  if (glint > 0) { const p = toScreen(V(0, 0, BLADE).applyMatrix4(foe.handR.matrixWorld)), r = 26 * u * Math.sin(glint * Math.PI); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(p[0] - r, p[1]); g.lineTo(p[0] + r, p[1]); g.moveTo(p[0], p[1] - r); g.lineTo(p[0], p[1] + r); stroke('#fff', 2); g.globalAlpha = 1; }
  if (stick) {
    const { a, p, R } = stick; g.beginPath(); g.arc(a[0], a[1], R * 1.12, 0, 7); g.fillStyle = 'rgba(27,33,64,.3)'; g.fill(); stroke('rgba(255,255,255,.85)', 2.5);
    for (const [x, y] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const on = (p[0] - a[0]) * x + (p[1] - a[1]) * y > R * 0.24, q = R * 0.82, w = 7 * u, cx = a[0] + x * q, cy = a[1] + y * q; g.beginPath(); g.moveTo(cx - x * w * 0.6 - y * w, cy - y * w * 0.6 - x * w); g.lineTo(cx + x * w * 0.4, cy + y * w * 0.4); g.lineTo(cx - x * w * 0.6 + y * w, cy - y * w * 0.6 + x * w); stroke(on ? '#fff' : 'rgba(255,255,255,.5)', on ? 5 * u : 3 * u); }
    g.beginPath(); g.arc(p[0], p[1], 23 * u, 0, 7); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill();
  }
  if (cue && !stick) {                  // le pouce fantôme montre le geste
    const wide = innerWidth > innerHeight, onHim = cue === 'tap' ? toScreen(spotOf('corps', duel.opening)) : null, x = onHim ? onHim[0] + 14 * u : innerWidth * (wide ? 0.8 : 0.5), y = onHim ? onHim[1] + 14 * u : innerHeight * (wide ? 0.62 : 0.8), L = 58 * u;
    const thumbAt = (px, py, r, al) => { g.globalAlpha = al; g.beginPath(); g.arc(px, py, r, 0, 7); g.fillStyle = '#fff'; g.fill(); stroke('#1b2140', 3.5); g.globalAlpha = 1; };
    if (cue === 'beat') { const q = Math.sin(now / 150); g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); stroke('#1b2140', 14 * u); g.globalAlpha = 1; thumbAt(x + q * L, y, 25 * u, 0.96); return; }
    if (cue === 'tap') { const q = (now % 900) / 900, d = q < 0.35 ? 1 : 0; if (!d) { g.globalAlpha = 1 - (q - 0.35) / 0.65; g.beginPath(); g.arc(x, y, (24 + 60 * (q - 0.35)) * u, 0, 7); stroke('#1b2140', 5 * u); g.globalAlpha = 1; } thumbAt(x, y, (d ? 21 : 27) * u, 0.95); return; }
    const d = { walk: [0, -1], back: [0, 1], left: [-1, 0], right: [1, 0] }[cue], fast = false, T = fast ? 950 : 1700, q = (now % T) / T, m = clamp((q - 0.18) / (fast ? 0.16 : 0.34), 0, 1), e = m * m * (3 - 2 * m), al = Math.min(1, q * 9, (1 - q) * 6), f = fast ? 1 : 0;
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
  const dt = real * slow; time += dt; if (reel) reel.t += real;
  for (const t of [...timers]) if ((t.t -= real) <= 0 && timers.delete(t)) t.f();
  if (duel && mode === 'fight') {
    if (keys.size) { const i = duel.input; if (keys.has('ArrowUp')) i.walk = 1; else if (keys.has('ArrowDown')) i.walk = -1; if (keys.has('ArrowLeft')) i.hand = -1; else if (keys.has('ArrowRight')) i.hand = 1; }
    if (lesson === 5 && duel.gap > 2.95) duel.input.walk = Math.max(0, duel.input.walk);
    for (let r = dt; r > 0; r -= 1 / 120) duel.step(Math.min(r, 1 / 120));
    [hero, foe].forEach((f, i) => { const n = Math.floor(f.step); if (n !== paces[i]) { paces[i] = n; sfx.step(i ? 0.6 : 1); } });
    if (lesson === 1 && !passed && duel.gap < 2.3) { passed = true; duel.input.walk = 0; sfx.tap(); after(0.2, () => step(2)); }
  }
  for (const m of bits) if (m.visible) { const u = m.userData; u.t += Math.max(dt, real * 0.35); u.v.y -= 6 * dt; m.position.addScaledVector(u.v, Math.max(dt, real * 0.35)); m.scale.setScalar(u.r * Math.max(0.01, 1 - (u.t / u.life) ** 3)); if (u.t > u.life) m.visible = false; }
  for (const m of rings) if (m.visible) { const q = m.userData; q.t += real * 3.2; m.scale.setScalar((0.05 + 0.32 * (1 - (1 - q.t) ** 3)) * q.k); m.material.opacity = (1 - q.t) * 0.95; m.quaternion.copy(camera.quaternion); if (q.t >= 1) m.visible = false; }
  animate(dt, time); shoot(real, time); overlay(real, now);
  world.update(time, dt, (foe.root.position.z + (hero.root.visible ? hero.root.position.z : foe.root.position.z)) / 2);
  for (const t of trails) t.update(dt);
}
if (store.get().muted) { setMuted(true); $('#mute').setAttribute('aria-pressed', true); }
resize(); menu(Math.min(store.get().rank || 0, FOES.length - 1));
if (import.meta.env.DEV || location.hash === '#test') window.__game = { get duel() { return duel; }, get mode() { return mode; }, get lesson() { return lesson; }, get cue() { return cue; }, get reel() { return reel; }, start, menu, bases, step, strike, pick, at: (z, l) => toScreen(spotOf(z, l)), get foe() { return foe; }, hero,
  tick(sec, until) { manual = true; for (let i = 0; i < sec * 60; i++) { advance(1 / 60, last += 1000 / 60); if (until?.()) break; } renderer.render(scene, camera); return mode; }, store, renderer };
requestAnimationFrame(frame);
// Les adversaires suivants se sculptent pendant qu'on regarde le premier
let later = 0; const prep = () => { if (later < FOES.length && !manual) { if (mode === 'menu') model(later++); setTimeout(prep, 400); } }; setTimeout(prep, 900);
