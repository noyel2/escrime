import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { Fencer, fist, epee, BLADE } from './fencer.js';
import { Limb, V, vinyl } from './shapes.js';
import { Duel, LIVES } from './duel.js';
import { FOES } from './foes.js';
import { sfx, music, unlock, setMuted, muted } from './audio.js';

const $ = (s) => document.querySelector(s);
const { clamp, lerp } = THREE.MathUtils;
const coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = {
  get() { try { return JSON.parse(localStorage.getItem('touche')) || {}; } catch { return {}; } },
  set(o) { try { localStorage.setItem('touche', JSON.stringify({ ...this.get(), ...o })); } catch { /* stockage refusé */ } },
};
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* indisponible */ } };

// --- Rendu ---------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, coarse ? 1.75 : 2);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, 1, 0.05, 160);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;
await Promise.race([document.fonts?.load('800 40px "Baloo 2"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
const world = buildWorld(scene, coarse);

const FLOOR = 0.1;
const models = [];
let foe = null, index = 0;
function showFoe(i) {
  if (foe) foe.root.visible = false;
  foe = models[i] ||= (() => { const f = new Fencer(FOES[i].look); f.root.rotation.y = Math.PI; scene.add(f.root); return f; })();
  Object.assign(foe, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, cheer: 0, bend: 0, fall: 0, glow: 0, push: 0, vel: 0, up: 0, fly: 0 });
  for (const q of Object.values(foe.springs)) q.x = q.v = 0;
  foe.root.visible = true;
  world.setLight(FOES[i].light);
}

// Le bras du joueur, à la première personne
const me = { hand: fist(vinyl('#f1e4cb'), '#2456c9'), blade: epee('#2456c9'), lunge: 0, bend: 0, shake: 0, roll: 0, punch: 0, jab: 9, x: 0.25, y: -0.1, goal: null, z: -1.15 };
me.hand.scale.setScalar(0.86);
me.hand.add(me.blade);
me.blade.scale.setScalar(1 / 0.86);
scene.add(me.hand);
const sleeve = vinyl('#f7efdf');
me.arm = new Limb(scene, sleeve, sleeve, 0.088, 0.068, 0.048, 0.5);
const fpv = (v) => { me.hand.visible = v; for (const k of 'absje') me.arm[k].visible = v; };

// Éclats
const bits = Array.from({ length: 64 }, () => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }));
  m.visible = false; m.userData = { v: V(), t: 1, life: 1 }; scene.add(m); return m;
});
let bitN = 0;
function burst(p, colors, n, power) {
  for (let i = 0; i < n; i++) {
    const m = bits[bitN++ % bits.length];
    m.position.copy(p); m.visible = true;
    m.material.color.set(colors[i % colors.length]);
    m.userData.v.randomDirection().multiplyScalar(power * (0.5 + Math.random()));
    m.userData.t = 0; m.userData.life = 0.3 + Math.random() * 0.3;
  }
}

// --- Interface -----------------------------------------------------------
let slows = [];                       // file de ralentis [vitesse, durée réelle]
const slowmo = (...list) => { slows = list; };
function pop(el, text, cls = '') { el.textContent = text; el.className = cls; void el.offsetWidth; el.classList.add('on'); }
function call(text, kind = '', d = 1) { $('#call').style.setProperty('--d', d + 's'); pop($('#call'), text, kind); }
const hint = (t) => { const h = $('#hint'); if (t) h.textContent = t; h.classList.toggle('on', !!t); };
function rally() { const n = duel?.streak || 0; if (n > 1) pop($('#rally'), '×' + n); else $('#rally').className = ''; }
let shownMe = -1, shownHim = -1, shownFury = -1;
function hud() {
  if (duel.me !== shownMe) { shownMe = duel.me; $('#s0').innerHTML = Array.from({ length: LIVES }, (_, i) => `<span class="${i < duel.me ? 'on' : ''}"></span>`).join(''); }
  if (duel.him !== shownHim) { shownHim = duel.him; for (const e of document.querySelectorAll('.bar>*')) e.style.transform = `scaleX(${Math.max(0, duel.him) / duel.foe.life})`; }
  const f = duel.o.state === 'rush' ? 1 - duel.o.t / duel.o.dur : duel.fury;
  if (f !== shownFury) { shownFury = f; $('#fury s').style.transform = `scaleX(${f})`; $('#fury').classList.toggle('full', f >= 1 || duel.o.state === 'rush'); }
}
// Onomatopées, étoiles d'impact et lignes de vitesse, dessinées sur le calque 2D
const words = [], stars2 = []; let speed = 0, flash = 0;
const pick = (l) => l[Math.floor(Math.random() * l.length)];
function boom(at, text, size = 1, color = '#ffcf3f') {
  stars2.push({ at: at.slice(), t: 0, size, color, rot: Math.random() * 3 });
  if (text) words.push({ at: [clamp(at[0] + (Math.random() - 0.5) * 90, 80, innerWidth - 80), Math.max(150, at[1] - 62 * size)], t: 0, text, size, color, rot: (Math.random() - 0.5) * 0.5 });
}
const starsHtml = (n) => '★'.repeat(n) + `<span>${'★'.repeat(3 - n)}</span>`;
const show = (id) => { for (const s of ['menu', 'end']) $('#' + s).hidden = s !== id; };
const timers = new Set();
const after = (s, f) => { timers.add({ t: s, f }); };

// --- Déroulement ---------------------------------------------------------
let duel = null, mode = 'menu', intro = 0, frozen = false, target = null, won = false, aimAt = V(), jabs = 0;
const PAF = ['TCHAC !', 'PAF !', 'TOC !', 'POC !'], CLING = ['CLING !', 'TCHING !', 'CLANG !'];
const LINK = ['', '', 'Doublé !', 'Triplé !'];

/** Un coup qui porte : arrêt sur image, recul, caméra, éclats, son. */
function impact(spot, k, word) {
  const at = toScreen(aimAt);
  foe.jolt(spot, k); foe.hurt = 1; foe.vel += 2.6 * k; foe.beat = Math.random() < 0.5 ? -1 : 1;
  me.bend = 1; me.punch = Math.min(1.6, me.punch + k); me.shake = 0.7 * k; me.roll = (Math.random() - 0.5) * 1.6 * k;
  speed = Math.max(speed, k); flash = 0.35 * k; world.joy = Math.min(2.5, world.joy + 0.35 * k);
  burst(aimAt, ['#ffcf3f', '#fff', '#d8452a', '#ff8a5c'], Math.round(14 * k), 2.6 + k); boom(at, word, 0.75 + 0.3 * k);
  sfx.punch(Math.min(1, 0.7 * k), duel.streak % 13); buzz(Math.round(28 * k));
}

function events(type, x = {}) {
  if (type === 'open') { target = { spot: x.spot, t: 0 }; sfx.go(); }
  else if (type === 'closed') target = null;
  else if (type === 'wind') { target = null; foe.side = -duel.o.side; if (x.burst) call('Rafale !', 'small', 0.6); }
  else if (type === 'fake') { call('Feinte !', 'small', 0.5); sfx.whoosh(0, 0.3); foe.jolt(9, 0.3); }
  else if (type === 'strike') { sfx.warn(duel.o.side * 0.7); sfx.stomp(); foe.glow = 1; if (tr.length) from = [...tr.at(-1)]; }
  else if (type === 'clash') {
    foe.beat = x.dir; foe.springs.yaw.v += x.dir * 9; foe.springs.tilt.v -= x.dir * 4; foe.vel += 0.7;
    me.shake = 0.9; me.roll = x.dir * 1.4; me.punch += 0.35; trail.gold = 1; flash = 0.16;
    sfx.clash(x.dir, 1.2, duel.streak % 9); buzz(25); burst(cross, ['#fff', '#ffe28a', '#ffb52e'], 14, 3);
    boom(toScreen(cross), pick(CLING), x.late ? 1.15 : 0.85, '#fff');
    slowmo([0.01, x.late ? 0.11 : 0.065], [x.late ? 0.25 : 0.5, x.late ? 0.28 : 0.1]);
    if (x.late) call('In extremis !', 'small', 0.7);
  } else if (type === 'slip') { call('Esquivé !', 'small', 0.5); sfx.whoosh(x.dir, 0.35); }
  else if (type === 'early') { call('Trop tôt', 'small', 0.45); sfx.whoosh(0, 0.2); }
  else if (type === 'thrust') { sfx.stomp(); sfx.whoosh(0, 0.45); me.jab = 0; }
  else if (type === 'saved') {
    foe.parry = 1; me.roll = -1.4; me.shake = 0.8; target = null; sfx.clash(0, 1, duel.streak % 9); buzz(18);
    burst(cross, ['#fff', '#cfe3ff'], 12, 2.2); boom(toScreen(cross), pick(CLING), 0.85, '#fff'); slowmo([0.01, 0.06]);
    if (!x.bind) call('Il pare !', 'small', 0.5);
  } else if (type === 'bind') { hint('Frotte fort !'); sfx.rise(); foe.beat = 1; }
  else if (type === 'shoved') { hint(); foe.vel += 5; foe.jolt(2, 1); me.punch = 1; speed = 1; sfx.punch(0.9, 5); buzz(40); slowmo([0.02, 0.07]); call('Dégage !', 'good', 0.7); }
  else if (type === 'miss') { call('À côté', 'small', 0.45); me.jab = 9; }
  else if (type === 'hit') {
    target = null; world.lamp(true, false); after(0.4, () => world.lamp(false, false));
    if (x.ko) return knockout();
    const k = 0.85 + 0.2 * Math.min(x.combo, 4);
    impact(x.spot, k, pick(PAF)); sfx.buzzer(true); slowmo([0.01, 0.07 + 0.015 * x.combo], [0.45, 0.09]);
    if (x.combo > 1) call(LINK[Math.min(3, x.combo)], 'good', 0.7);
  } else if (type === 'rush') {
    target = null; call('ASSAUT !', 'good', 1); hint('Frappe partout !'); sfx.rise(); sfx.cheer(); speed = 1.4; flash = 0.5; world.joy = 2; jabs = 0;
    slowmo([0.02, 0.1], [0.3, 0.3]);
  } else if (type === 'flail') {
    me.jab = 0; if (x.ko) return knockout();
    impact(jabs++ % 5, x.last ? 1.7 : 0.75, x.last ? 'BAM !' : x.n % 2 ? '' : pick(PAF)); slowmo(x.last ? [0.01, 0.16] : [0.05, 0.03]);
    if (x.last) hint();
  } else if (type === 'rushEnd') hint();
  else if (type === 'hurt') {
    target = null; hint(); world.lamp(false, true); after(0.6, () => world.lamp(false, false));
    foe.bend = 1; me.shake = 2; me.punch = -1.3; me.roll = 2.2 * duel.o.side; flash = 0.3; $('#hurt').style.opacity = 1;
    sfx.punch(1, 0); sfx.buzzer(false); buzz([60, 40, 60]); slowmo([0.01, 0.12], [0.4, 0.2]);
    call(x.ko ? 'Vaincu...' : 'Aïe !', 'bad', x.ko ? 1.4 : 0.7);
    if (x.ko) { me.dead = true; after(1.6, () => finish(false)); }
  }
  rally(); teach(type);
}

function knockout() {
  won = true; hint(); target = null; world.lamp(true, false);
  impact(3, 2.1, 'BAM !'); foe.fly = 0.0001; foe.vel += 3; sfx.ko(); sfx.cheer(); world.joy = 3; buzz([80, 30, 120]);
  burst(aimAt, ['#ffcf3f', '#fff', '#d8452a', '#5fb8ff', '#2fe07a'], 40, 4);
  slowmo([0.01, 0.2], [0.13, 1.1], [0.5, 0.4]); call('TOUCHÉ !', 'good', 1.9); rally();
  after(2.7, () => finish(true));
}

function start(i) {
  timers.clear(); frozen = false; index = i; showFoe(i); show(null); fpv(true); won = false; me.dead = false; slows = []; target = null; hint();
  $('#board').hidden = false; $('#foeName').textContent = FOES[i].name;
  duel = new Duel(FOES[i], events); shownMe = shownHim = shownFury = -1; hud(); $('#fury').hidden = false; world.lamp(false, false); mode = 'ready'; rally();
  intro = store.get().intro2 ? 0 : 1;
  call('En garde !', '', 0.8); sfx.ready();
  after(0.85, () => { call('Allez !', 'good', 0.5); sfx.go(); mode = 'fight'; if (intro) teachNext(); });
}

function finish(won) {
  timers.clear(); slows = [];
  mode = 'end'; fpv(false); world.lamp(false, false); $('#board').hidden = $('#fury').hidden = true; $('#rally').className = ''; me.dead = false;
  const f = FOES[index], old = store.get(), last = index === FOES.length - 1, st = old.stars || {};
  if (won) { st[index] = Math.max(st[index] || 0, duel.stars); store.set({ open: Math.max(old.open || 0, index + 1), stars: st }); world.joy = 3; sfx.win(); sfx.cheer(); } else { foe.cheer = 1; sfx.lose(); }
  store.set({ serie: Math.max(old.serie || 0, duel.best) });
  $('#etitle').textContent = won ? (last ? 'Champion !' : 'Victoire !') : 'Battu...';
  $('#estars').innerHTML = starsHtml(duel.stars);
  $('#quote').textContent = `${f.name} : « ${won ? f.win : f.lose} »`.replace(/ ([?!:»])/g, '\u00a0$1').replace('« ', '«\u00a0');
  $('#record').textContent = duel.best > 1 ? `Plus belle série : ×${duel.best}` + (duel.best > (old.serie || 0) ? ', ton record !' : '') : '';
  $('#again').textContent = won && !last ? `Affronter ${FOES[index + 1].name}` : 'Revanche !';
  $('#again').onclick = () => { sfx.tap(); start(won && !last ? index + 1 : index); };
  show('end');
}

function menu(i = index) {
  timers.clear(); mode = 'menu'; index = i; duel = null; target = null; hint(); rally(); showFoe(i); fpv(false); world.lamp(false, false);
  $('#board').hidden = $('#fury').hidden = true;
  const s = store.get(), locked = i > (s.open || 0), f = FOES[i];
  $('#who h2').textContent = f.name; $('#kind').textContent = f.title;
  $('#stars').innerHTML = starsHtml(s.stars?.[i] || 0);
  $('#tip').textContent = locked ? `Bats ${FOES[i - 1].name} pour l'affronter.` : f.tip;
  $('#go').disabled = locked; $('#go').textContent = locked ? 'Pas encore' : 'En garde !';
  $('#prev').disabled = !i; $('#next').disabled = i === FOES.length - 1;
  show('menu');
}

// --- Prise en main : les deux premières touches, le temps s'arrête et attend le bon geste
function teachNext() { duel.script = true; if (intro === 1) duel.open(); else duel.attack(); }
function teach(type) {
  if (!intro) return;
  if (type === 'open') { frozen = 'tap'; hint('Pique la cible !'); }
  else if (type === 'strike') after(0.22, () => { if (duel.o.state === 'strike') { frozen = 'swipe'; hint('Balaye sa lame !'); } });
  else if (type === 'clash' || type === 'thrust') { frozen = false; hint(); }
  else if (type === 'hit') {
    if (++intro === 2) after(0.8, teachNext);
    else { intro = 0; duel.script = false; store.set({ intro2: true }); hint('À toi de jouer !'); after(1.4, () => hint()); }
  }
}

// --- Le pouce : l'épée le suit ; un geste vif balaye, un appui pique ------
const cv = $('#c'), trail = { pts: [], gold: 0 };
let id = null, down = null, from = null, tr = [], lastSwipe = 0, hot = false;
const unit = () => clamp(Math.min(innerWidth, innerHeight * 0.62) / 390, 0.7, 1.7);
const cross = V();
const toScreen = (v) => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
const bladeLine = () => [toScreen(foe.handR.getWorldPosition(V())), toScreen(V(0, 0, BLADE).applyMatrix4(foe.handR.matrixWorld))];
function distSeg([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const follow = (x, y) => { me.goal = [x / innerWidth * 2 - 1, 1 - y / innerHeight * 2]; };
function world3(x, y, z) { // point du plan de l'adversaire sous le doigt
  const v = V(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  return camera.position.clone().addScaledVector(v, (z - camera.position.z) / v.z);
}
function onTarget(x, y) {
  if (!target || duel.o.state !== 'open') return false;
  const p = toScreen(foe.spot(target.spot));
  return Math.hypot(p[0] - x, p[1] - y) < 74 * unit();
}
cv.addEventListener('pointerdown', (e) => {
  if (id !== null || mode !== 'fight') return;
  const x = e.clientX, y = e.clientY;
  id = e.pointerId; try { cv.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
  down = [x, y, e.timeStamp]; tr = [[x, y, e.timeStamp]]; hot = false; from = [x, y, e.timeStamp]; trail.pts = [[x, y, performance.now()]];
  follow(x, y);
  if (duel.o.state === 'rush') return flailAt(x, y);
  if (duel.o.state === 'bind') return;
  // Sur la cible : on pique dès l'appui, sans attendre
  if (onTarget(x, y)) { hot = true; aimAt.copy(foe.spot(target.spot)); duel.tap(true); }
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId !== id) return;
  const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
  follow(x, y); trail.pts.push([x, y, performance.now()]); tr.push([x, y, t]);
  while (tr.length > 2 && t - tr[0][2] > 120) tr.shift();
  if (duel?.o.state === 'bind') { const q = tr.at(-2); if (q) { const m = Math.hypot(x - q[0], y - q[1]) / u; duel.shove(Math.min(m, 60) / 1500); if (Math.random() < 0.4) { sfx.grind(); burst(cross.copy(world3(innerWidth / 2 + (x - innerWidth / 2) * 0.2, innerHeight * 0.5, foe.root.position.z - 0.8)), ['#fff', '#ffcf3f'], 2, 1.8); } } down = null; return; }
  if (duel?.o.state === 'rush') { if (Math.hypot(x - from[0], y - from[1]) > 46 * u) { from = [x, y, t]; flailAt(x, y); } down = null; return; }
  if (hot && down && t - down[2] > 180) { hot = false; tr = [[x, y, t]]; }   // après une pique, on peut balayer sans lever le pouce
  // Quand sa lame brille, tout mouvement compte, même lent : pas de seuil de vitesse
  const strike = duel?.o.state === 'strike', [ax, ay, at] = strike ? from : tr[0], d = Math.hypot(x - ax, y - ay);
  if (hot || d < 28 * u || (!strike && d / Math.max(8, t - at) < 0.22 * u) || (!strike && t - lastSwipe < 240) || mode !== 'fight') return;
  lastSwipe = t; hot = false; down = null; from = [x, y, t];
  const [p, q] = bladeLine(), near = Math.min(distSeg([x, y], p, q), distSeg([ax, ay], p, q), distSeg([(x + ax) / 2, (y + ay) / 2], p, q)) < 105 * u;
  const m = world3((x + ax) / 2, (y + ay) / 2, foe.root.position.z - 0.9); cross.copy(m);
  sfx.whoosh((x / innerWidth) * 2 - 1, 0.22);
  if (frozen === 'tap') return;
  duel.swipe(Math.abs(x - ax) > 4 ? Math.sign(x - ax) : 1, near);
});
function flailAt(x, y) {
  const c = toScreen(foe.spot(2)), w = 95 * unit();
  aimAt.copy(world3(clamp(x, c[0] - w, c[0] + w), clamp(y, c[1] - 260 * unit(), c[1] + 60 * unit()), foe.root.position.z - 0.28)); cross.copy(aimAt); duel.tap(true);
}
function release(e) {
  if (e.pointerId !== id) return;
  if (e.type === 'pointerup' && down && !hot && mode === 'fight' && !frozen && e.timeStamp - down[2] < 280 && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 16 * unit()) {
    aimAt.copy(world3(e.clientX, e.clientY, foe.root.position.z - 0.25)); cross.copy(aimAt); duel.tap(false);
  }
  id = null; me.goal = null;
}
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, release);
addEventListener('pointerdown', unlock, true); addEventListener('pointerup', unlock, true);
$('#mute').onclick = () => { setMuted(!muted); $('#mute').setAttribute('aria-pressed', muted); store.set({ muted }); };
$('#prev').onclick = () => { sfx.tap(); menu(index - 1); };
$('#next').onclick = () => { sfx.tap(); menu(index + 1); };
$('#go').onclick = () => { sfx.tap(); start(index); };
$('#home').onclick = () => { sfx.tap(); menu(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'fight' && !duel.over && !intro) { target = null; hint(); duel.calm(); duel.o.dur = 1.2; call('On reprend', 'small', 0.8); } });

// --- Mise en scène de chaque image ---------------------------------------
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const R = V(), U = V(), F = V(), eye = V(0, 1.6, -3), look = V(0, 1, 2);
let ground = 0;                       // le terrain gagné ou perdu sur la piste

function animateFoe(dt, time) {
  const f = foe;
  if (duel && mode !== 'end') {
    const o = duel.o, st = o.state === 'strike', k = st ? o.t / o.dur : 0, bind = o.state === 'bind' && !duel.over, rush = o.state === 'rush';
    f.wind = ease(f.wind, o.state === 'wind' ? 1 : 0, st ? 24 : 18, dt);
    const hold = me.dead || (o.state === 'idle' && o.t < 0.14 && f.bend > 0.4);     // il vient de nous toucher
    f.lunge = st ? Math.max(f.lunge, 0.42 * Math.min(1, o.t / 0.14) + 0.58 * k ** 2.6) : hold ? 1 : ease(f.lunge, bind ? 0.75 : 0, 13, dt);
    f.stun = ease(f.stun, o.state === 'open' || o.state === 'stagger' || rush || won ? 1 : 0, 22, dt);
    f.parry = ease(f.parry, 0, 7, dt); f.glow = ease(f.glow, st ? 1 : 0, 20, dt);
    f.side = ease(f.side, bind ? 0.4 : st || o.state === 'wind' ? -o.side * 1.3 : Math.sin(time * 1.9 + f.seed) > 0 ? 1 : -1, 10, dt);
    // Recul physique : les coups le repoussent, il revient
    f.vel += (-f.push * 26 - f.vel * 6.5) * dt; f.push = clamp(f.push + f.vel * dt, -0.3, 1.1);
    const lively = o.state === 'idle' ? 1 : 0.4, danse = (Math.sin(time * 2.7) * 0.16 + Math.sin(time * 4.3 + 1) * 0.07) * lively;
    const z = 1.12 + ground + danse + f.push + (bind ? (duel.bind - 0.5) * 0.5 : 0) + (won ? 0.5 : 0);
    const reach = clamp(z - me.z - (bind ? 0.75 : 0.35) - 2.14, -0.3, 0.9), zz = ease(f.root.position.z, z - reach * f.lunge, 17, dt);
    f.step += Math.abs(zz - f.root.position.z) * 1.7;
    f.root.position.set(ease(f.root.position.x, won ? -0.55 : Math.sin(time * 1.6 + f.seed) * 0.17 * lively, 5, dt), FLOOR + 0.2 * f.fall, zz);
    // En attaque la lame traverse l'écran en diagonale : facile à voir, facile à balayer
    f.target.set(bind ? 0.1 + Math.sin(time * 40) * 0.03 : st || o.state === 'wind' || hold ? o.side * 0.34 : 0.05, o.low && !bind ? 0.82 : 1.22, zz - me.z + 0.1);
    f.fall = ease(f.fall, won ? 1 : 0, 3.4, dt);
    f.cheer = me.dead ? ease(f.cheer, 1, 3, dt) : 0;
  } else {
    f.root.position.set(0, FLOOR, 1.1 + (mode === 'end' ? ground : 0)); f.side = ease(f.side, Math.sin(time * 0.7) > 0 ? 1 : -1, 5, dt); f.target.set(0, 1.2, 3);
    f.stun = f.lunge = f.wind = f.glow = 0; f.fall = ease(f.fall, 0, 6, dt);
  }
  // Au menu et à la fin, masque relevé : on voit sa tête
  f.up = ease(f.up, mode === 'menu' || (mode === 'end' && !f.fly) ? 1 : 0, 9, dt);
  f.hurt = ease(f.hurt, 0, won && mode !== 'end' ? 0.5 : 7, dt); f.bend = ease(f.bend, 0, 3, dt);
  f.swing(dt); f.update(time); f.root.updateMatrixWorld(true);
}

function placeCamera(dt, time) {
  const tall = innerHeight > innerWidth, l = foe.o, chest = FLOOR + 0.53 * l.leg + 0.4 * l.h;
  let fov = tall ? 58 : 48;
  if (mode === 'menu' || mode === 'end' || !duel) {
    const z = foe.root.position.z, a = Math.sin(time * 0.35) * 0.22, d = tall ? 3.1 : 3.4, k = 1 - Math.exp(-5 * dt);
    eye.lerp(V(Math.sin(a) * d, 1.25, z - Math.cos(a) * d), k); look.lerp(V(0, chest - (tall ? 0.22 : 0.1), z), k); fov = tall ? 52 : 46;
  } else {
    ground = ease(ground, clamp((1 - duel.him / duel.foe.life) * 2.2 - (LIVES - duel.me) * 0.3, -1.5, 2.2), 1.5, dt);
    const bind = duel.o.state === 'bind', rush = duel.o.state === 'rush';
    me.z = ease(me.z, -1.15 + ground + Math.sin(time * 2.7 - 0.6) * 0.15 + (rush ? 0.3 : 0) - (won && time - me.koAt > 0.12 ? 1.1 : 0) - (me.dead ? 0.5 : 0), 9, dt);
    // Fente : éclair à l'aller, retour souple
    me.jab += dt; const j = me.jab;
    me.lunge = won ? Math.max(0, 1 - Math.max(0, time - (me.koAt ??= time) - 0.06) * 9) : j < 0.08 ? 1 - (1 - j / 0.08) ** 3 : j < 0.15 ? 1 : ease(me.lunge, 0, rush ? 22 : 13, dt);
    if (!won) me.koAt = null;
    const k = mode === 'ready' ? 1 - Math.exp(-7 * dt) : 1, kw = won ? clamp((time - me.koAt) * 1.3, 0, 1) : 0, foeX = foe.root.position.x;
    eye.lerp(V((me.x - 0.1) * 0.09 + foeX * (won ? 0 : 0.35) + Math.sin(time * 1.35) * 0.05 + kw * 0.2, 1.42 - 0.13 * me.lunge - 0.5 * (me.dead ? 1 : 0) + Math.abs(Math.sin(time * 5.4)) * 0.018 + kw * 0.3, me.z + me.lunge * 0.42 + 0.16 * me.punch), k);
    look.lerp(V(foeX * (won ? 0.1 : 0.7), chest - 0.05 - kw * 0.5 + (me.dead ? 0.5 : 0), 1.12 + ground + foe.push * 0.5), mode === 'ready' ? k : 1 - Math.exp(-9 * dt));
    fov += (won ? -6 : rush ? 7 : bind ? -9 : 0) - 7 * me.punch - Math.min(duel.streak, 12) * 0.35;
  }
  me.punch = ease(me.punch, 0, 9, dt); speed = ease(speed, duel?.o.state === 'rush' && !duel.over ? 0.75 : 0, 6, dt); flash = ease(flash, 0, 16, dt);
  me.shake = ease(me.shake, 0, 8, dt); me.roll = ease(me.roll, 0, 9, dt); me.bend = ease(me.bend, 0, won ? 1.6 : 9, dt);
  camera.position.copy(eye);
  if (!calm && me.shake > 0.01) camera.position.add(V((Math.random() - 0.5) * 0.075 * me.shake, (Math.random() - 0.5) * 0.075 * me.shake, 0));
  camera.lookAt(look);
  if (!calm) camera.rotateZ(-0.05 * me.roll);
  camera.fov = ease(camera.fov, fov, 16, dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

function placeArm(dt, time) {
  if (!duel || !me.hand.visible) return;
  // La pointe colle au pouce (juste au-dessus, pour rester visible)
  const g = me.goal, k = g ? 38 : 6;
  me.x = ease(me.x, g ? g[0] : 0.28 + Math.sin(time * 1.7) * 0.05, k, dt);
  me.y = ease(me.y, g ? g[1] + 0.09 : -0.12 + Math.sin(time * 2.3) * 0.04, k, dt);
  camera.matrixWorld.extractBasis(R, U, F); F.negate();
  const pos = (x, y, z) => camera.position.clone().addScaledVector(R, x).addScaledVector(U, y).addScaledVector(F, z);
  const L = me.lunge, ty = Math.tan(camera.fov * Math.PI / 360), tx = ty * camera.aspect, D = 1.72;
  const h = pos(clamp(0.15 + me.x * tx * 0.42, -0.24, 0.42), -0.4 + me.y * ty * 0.3, 0.76);
  const tip = pos(me.x * tx * D, me.y * ty * D, D);
  let dir = tip.sub(h).normalize();
  if (duel.o.state === 'bind' && !duel.over) { const q = pos((duel.bind - 0.45) * 0.25 + Math.sin(time * 47) * 0.008, -0.26 + 0.05 * duel.bind, 0.85); h.lerp(q, 0.85); dir.lerp(V().addScaledVector(R, 0.12).addScaledVector(U, 0.75).addScaledVector(F, 0.65), 0.85).normalize(); }
  if (L > 0.01) {
    const th = pos(0.07, -0.25, 0.95), to = aimAt.clone().sub(th), n = to.length(); to.normalize();
    th.addScaledVector(to, Math.max(-0.2, n - BLADE + 0.05 + 0.03 * me.bend));  // la pointe arrive pile sur la cible
    h.lerp(th, L); dir.lerp(aimAt.clone().sub(h).normalize(), L).normalize();
  }
  me.hand.position.copy(h);
  me.hand.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
  me.blade.setBend(me.bend * 0.2 + me.roll * 0.06, me.bend * 0.07);
  me.arm.set(pos(0.3, -0.62, 0.12), h.clone().addScaledVector(dir, -0.06), V().addScaledVector(R, 0.7).addScaledVector(U, -0.7));
}

// --- Calque 2D : traînée du doigt, lame à balayer, cible --------------------
const fx = $('#fx'), g2 = fx.getContext('2d');
let fxr = 1;
function line(a, b, w, c) { g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); g2.moveTo(...a); g2.lineTo(...b); g2.stroke(); }
function overlay(dt, now) {
  g2.setTransform(fxr, 0, 0, fxr, 0, 0); g2.clearRect(0, 0, innerWidth, innerHeight); g2.lineCap = g2.lineJoin = 'round';
  const u = unit(), hu = $('#hurt'), op = +hu.style.opacity || 0;
  if (op) hu.style.opacity = op < 0.02 ? 0 : ease(op, 0, 3, dt);
  trail.gold = Math.max(0, trail.gold - dt * 2);
  trail.pts = trail.pts.filter((p) => now - p[2] < 170);
  for (let i = 1; i < trail.pts.length; i++) {
    const k = 1 - (now - trail.pts[i][2]) / 170;
    line(trail.pts[i - 1], trail.pts[i], 15 * k * u, trail.gold ? `rgba(255,207,63,${k})` : `rgba(255,255,255,${0.75 * k})`);
  }
  const W = innerWidth, H = innerHeight;
  if (speed > 0.05 && !calm) {          // lignes de vitesse
    const n = 26, R0 = Math.hypot(W, H) / 2;
    g2.fillStyle = `rgba(255,255,255,${Math.min(0.75, speed * 0.6)})`;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.random() * 0.2, r = R0 * (1.02 - 0.42 * Math.min(1, speed) * (0.4 + Math.random() * 0.6)), w = 0.012 + Math.random() * 0.018;
      g2.beginPath(); g2.moveTo(W / 2 + Math.cos(a) * r, H * 0.45 + Math.sin(a) * r); g2.lineTo(W / 2 + Math.cos(a - w) * R0 * 1.3, H * 0.45 + Math.sin(a - w) * R0 * 1.3); g2.lineTo(W / 2 + Math.cos(a + w) * R0 * 1.3, H * 0.45 + Math.sin(a + w) * R0 * 1.3); g2.fill();
    }
  }
  if (flash > 0.02) { g2.fillStyle = `rgba(255,255,255,${calm ? flash * 0.3 : flash})`; g2.fillRect(0, 0, W, H); }
  for (let i = stars2.length; i--;) {   // étoile d'impact
    const e = stars2[i]; e.t += dt; if (e.t > 0.2) { stars2.splice(i, 1); continue; }
    const q = e.t / 0.2, r = 95 * u * e.size * (0.55 + 0.45 * Math.sqrt(q));
    for (const [c, z] of [['#3a2418', 1.1], [e.color, 1], ['#fff', 0.6]]) {
      g2.fillStyle = c; g2.globalAlpha = 1 - q ** 3; g2.beginPath();
      for (let j = 0; j < 20; j++) { const a = e.rot + j / 20 * 6.283, l = r * z * (j % 2 ? 0.42 + 0.5 * q * (z < 0.7 ? -0.5 : 0) : 0.8 + 0.3 * Math.sin(j * 7.3)); g2.lineTo(e.at[0] + Math.cos(a) * l, e.at[1] + Math.sin(a) * l); }
      g2.fill();
    }
    g2.globalAlpha = 1;
  }
  for (let i = words.length; i--;) {
    const e = words[i]; e.t += dt; if (e.t > 0.55) { words.splice(i, 1); continue; }
    const q = e.t / 0.55, z = q < 0.12 ? 0.4 + q / 0.12 * 0.85 : 1.25 - 0.25 * Math.min(1, (q - 0.12) / 0.15);
    g2.save(); g2.translate(e.at[0], e.at[1] - 26 * q * u); g2.rotate(e.rot); g2.scale(z, z); g2.globalAlpha = Math.min(1, (1 - q) * 3.5);
    g2.font = `800 ${46 * u * e.size}px "Baloo 2",system-ui,sans-serif`; g2.textAlign = 'center'; g2.lineWidth = 10 * u; g2.strokeStyle = '#3a2418'; g2.strokeText(e.text, 0, 0); g2.fillStyle = e.color; g2.fillText(e.text, 0, 0); g2.restore();
  }
  if (!duel || duel.over || mode !== 'fight') return;
  const o = duel.o;
  if (o.state === 'bind') {             // jauge de poussée
    const w = Math.min(W * 0.72, 380), x0 = (W - w) / 2, y0 = H * 0.24, v = clamp(duel.bind, 0, 1), y1 = y0 + (Math.random() - 0.5) * 3;
    line([x0, y1], [x0 + w, y1], 34 * u, '#3a2418'); line([x0, y1], [x0 + w, y1], 22 * u, '#1f9a5c'); if (v > 0.01) line([x0, y1], [x0 + w * v, y1], 22 * u, '#d8452a');
    g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(x0 + w * v, y1, 19 * u, 0, 7); g2.fill(); g2.lineWidth = 5 * u; g2.strokeStyle = '#3a2418'; g2.stroke();
  }
  if (o.state === 'strike') {
    const [a, b] = bladeLine(), k = o.t / o.dur, pulse = 1 + 0.25 * Math.sin(now / 45);
    g2.globalCompositeOperation = 'lighter';
    line(a, b, 38 * u * pulse, 'rgba(255,150,0,.28)'); line(a, b, 20 * u, 'rgba(255,190,40,.55)');
    g2.globalCompositeOperation = 'source-over';
    line(a, b, 7 * u, k > 0.7 ? '#fff' : '#ffe27a');
    if (frozen === 'swipe' || duel.foe.assist) {   // flèche en travers de la lame
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; let nx = b[1] - a[1], ny = a[0] - b[0]; const n = Math.hypot(nx, ny) || 1, s = nx < 0 ? -1 : 1; nx *= s / n; ny *= s / n;
      const t = frozen ? (now / 850) % 1 : 0.62, L = 78 * u, at = (q) => [mx + nx * L * q, my + ny * L * q];
      const e = at(-1 + 2 * t), w = 20 * u;
      for (const [c, z] of [['#3a2418', 17], ['#fff', 9]]) {
        line(at(-1), e, z * u, c);
        line([e[0] - nx * w - ny * w * 0.8, e[1] - ny * w + nx * w * 0.8], e, z * u, c); line([e[0] - nx * w + ny * w * 0.8, e[1] - ny * w - nx * w * 0.8], e, z * u, c);
      }
    }
  }
  if (target && o.state === 'open') {
    target.t += dt;
    const [x, y] = toScreen(foe.spot(target.spot)), left = 1 - o.t / o.dur, inn = Math.min(1, target.t / 0.12), r = 36 * u * (1.5 - 0.5 * inn) * (1 + 0.06 * Math.sin(now / 70));
    const disc = (q, c) => { g2.fillStyle = c; g2.beginPath(); g2.arc(x, y, q, 0, 7); g2.fill(); };
    disc(r + 5 * u, '#3a2418'); disc(r, '#ffcf3f'); disc(r * 0.66, '#fff8ea'); disc(r * 0.34, '#d8452a');
    g2.lineCap = 'butt'; g2.strokeStyle = left < 0.35 ? '#ff5a3c' : '#fff'; g2.lineWidth = 7 * u; g2.beginPath(); g2.arc(x, y, r + 13 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g2.stroke();
    if (frozen === 'tap') { const q = (now / 800) % 1; g2.strokeStyle = `rgba(255,255,255,${1 - q})`; g2.lineWidth = 8 * u; g2.beginPath(); g2.arc(x, y, r + 20 * u + 55 * u * q, 0, 7); g2.stroke(); }
  }
}

function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  fxr = Math.min(devicePixelRatio, 2); fx.width = innerWidth * fxr; fx.height = innerHeight * fxr;
}
addEventListener('resize', resize);

let last = performance.now(), time = 0, heavy = 0;
function frame(now) {
  const real = clamp((now - last) / 1000, 0, 0.05); last = now;
  // Téléphone à la peine : on baisse la définition plutôt que la fluidité
  heavy = real > 0.024 ? heavy + 1 : Math.max(0, heavy - 1);
  if (heavy > 50 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); heavy = 0; resize(); }
  let slow = 1;
  if (slows.length) { slow = slows[0][0]; if ((slows[0][1] -= real) <= 0) slows.shift(); }
  const dt = real * slow; time += dt;
  for (const t of [...timers]) if ((t.t -= real) <= 0 && timers.delete(t)) t.f();
  if (duel && mode === 'fight' && !frozen) for (let r = dt; r > 0; r -= 1 / 120) duel.step(Math.min(r, 1 / 120));
  if (duel && mode !== 'end') hud();
  if (mode === 'fight' || mode === 'ready') music(duel.o.state === 'rush' ? 5 : Math.min(4, Math.floor(duel.streak / 3)));
  for (const m of bits) if (m.visible) {
    const u = m.userData; u.t += dt; u.v.y -= 5 * dt; m.position.addScaledVector(u.v, dt);
    m.scale.setScalar(Math.max(0.01, 1.7 * (1 - u.t / u.life))); if (u.t > u.life) m.visible = false;
  }
  if (won && me.hand.visible && me.koAt && time - me.koAt > 0.04) fpv(false);   // la caméra recule pour admirer la chute
  animateFoe(dt, time); placeCamera(dt, time); placeArm(real, time); overlay(real, now);
  world.update(time, dt, (foe.root.position.z + eye.z) / 2 + 0.5);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

if (store.get().muted) { setMuted(true); $('#mute').setAttribute('aria-pressed', true); }
resize();
menu(Math.min(store.get().open || 0, FOES.length - 1));
if (import.meta.env.DEV || location.hash === '#test') window.__game = { get duel() { return duel; }, get mode() { return mode; }, get frozen() { return frozen; }, get target() { return target && toScreen(foe.spot(target.spot)); }, get blade() { return bladeLine(); }, start, menu, store };
requestAnimationFrame(frame);
