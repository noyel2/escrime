import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { Fencer, fist, epee, BLADE } from './fencer.js';
import { Limb, V, vinyl } from './shapes.js';
import { Duel, TARGET } from './duel.js';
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
  Object.assign(foe, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, cheer: 0, bend: 0, fall: 0, squash: 0, glow: 0, push: 0 });
  foe.root.visible = true;
  world.setLight(FOES[i].light);
}

// Le bras du joueur, à la première personne
const me = { hand: fist(vinyl('#f1e4cb'), '#2456c9'), blade: epee('#2456c9'), lunge: 0, bend: 0, shake: 0, roll: 0, x: 0.25, y: -0.1, goal: null, z: -1.15 };
me.hand.scale.setScalar(0.86);
me.hand.add(me.blade);
me.blade.scale.setScalar(1 / 0.86);
scene.add(me.hand);
const sleeve = vinyl('#f7efdf');
me.arm = new Limb(scene, sleeve, sleeve, 0.088, 0.068, 0.048, 0.5);
const fpv = (v) => { me.hand.visible = v; for (const k of 'absje') me.arm[k].visible = v; };

// Éclats
const bits = Array.from({ length: 34 }, () => {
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
function rally() { const n = duel?.rally || 0; if (n > 1) pop($('#rally'), '×' + n); else $('#rally').className = ''; }
function pips() {
  [0, 1].forEach((k) => { $('#s' + k).innerHTML = Array.from({ length: TARGET }, (_, i) => `<span class="${i < duel.score[k] ? 'on' : ''}"></span>`).join(''); });
}
const starsHtml = (n) => '★'.repeat(n) + `<span>${'★'.repeat(3 - n)}</span>`;
const show = (id) => { for (const s of ['menu', 'end']) $('#' + s).hidden = s !== id; };
const timers = new Set();
const after = (s, f) => { timers.add({ t: s, f }); };

// --- Déroulement ---------------------------------------------------------
let duel = null, mode = 'menu', intro = 0, frozen = false, target = null, struck = 0, aimAt = V();
const WHERE = ['Touché !', 'Touché !', 'Dans le bidon !', 'En plein masque !', 'À la jambe !'];

function events(type, x) {
  if (type === 'open') { target = { spot: x.spot, t: 0 }; sfx.go(); }
  else if (type === 'closed') { target = null; rally(); }
  else if (type === 'wind') { target = null; foe.side = -duel.o.side; }
  else if (type === 'fake') { call('Feinte !', 'small', 0.6); sfx.whoosh(0, 0.3); }
  else if (type === 'strike') { sfx.warn(duel.o.side * 0.7); sfx.stomp(); foe.glow = 1; if (tr.length) from = [...tr.at(-1)]; }
  else if (type === 'clash') {
    foe.beat = x.dir; me.shake = 0.7; me.roll = x.dir;
    sfx.clash(x.dir, 1.1, duel.rally); buzz(25); burst(cross, ['#fff', '#ffe28a', '#ffb52e'], 12, 2.3);
    slowmo([0.02, 0.06], [0.45, 0.16]); rally();
    if (x.parry) call(x.again ? 'Encore !' : x.late ? 'In extremis !' : duel.rally > 3 ? 'Quel échange !' : 'Parade !', 'small', 0.6);
    trail.gold = 1;
  } else if (type === 'slip') { call('Esquivé !', 'small', 0.6); sfx.whoosh(x.dir, 0.35); }
  else if (type === 'early') { call('Trop tôt', 'small', 0.5); sfx.whoosh(0, 0.2); }
  else if (type === 'thrust') { sfx.stomp(); sfx.whoosh(0, 0.45); }
  else if (type === 'saved') { foe.parry = 1; me.roll = -1; me.shake = 0.6; target = null; sfx.clash(0, 1, duel.rally); burst(cross, ['#fff', '#cfe3ff'], 10, 1.8); slowmo([0.02, 0.05], [0.5, 0.12]); call('Il pare !', 'small', 0.6); rally(); }
  else if (type === 'miss') call('À côté', 'small', 0.5);
  else if (type === 'touch') touched(x);
  teach(type);
}

function touched({ who, spot, rally: n, end }) {
  target = null; hint();
  world.lamp(!who, who); sfx.buzzer(!who); pips();
  if (!who) {
    foe.hurt = 1; foe.squash = 1; foe.push = 1; me.bend = 1; me.shake = 0.6; world.joy = 1 + n * 0.25; struck = end ? 2 : 1;
    burst(aimAt, ['#ffcf3f', '#fff', '#d8452a', '#ff8a5c', '#5fb8ff'], 26, 2.8); sfx.cheer(); buzz(45);
    call(n > 3 ? `Échange de ${n} !` : WHERE[spot], 'good', 1.3);
  } else { foe.bend = 1; foe.push = -0.6; me.shake = 1.4; $('#hurt').style.opacity = 0.9; buzz([50, 40, 50]); call('Aïe !', 'bad', 1.1); }
  slowmo([0.02, 0.09], [end ? 0.14 : 0.3, end ? 0.8 : 0.35]);
  after(end ? 2.3 : 1.35, () => (end ? finish(!who) : resume()));
}
function resume() { duel.reset(); world.lamp(false, false); struck = 0; rally(); if (intro) teachNext(); }

function start(i) {
  timers.clear(); frozen = false; index = i; showFoe(i); show(null); fpv(true); struck = 0; target = null; hint();
  $('#board').hidden = false; $('#foeName').textContent = FOES[i].name;
  duel = new Duel(FOES[i], events); pips(); world.lamp(false, false); mode = 'ready'; rally();
  intro = store.get().intro2 ? 0 : 1;
  call('En garde !', '', 0.8); sfx.ready();
  after(0.85, () => { call('Allez !', 'good', 0.5); sfx.go(); mode = 'fight'; if (intro) teachNext(); });
}

function finish(won) {
  mode = 'end'; fpv(false); world.lamp(false, false); $('#board').hidden = true; rally(); $('#rally').className = '';
  const f = FOES[index], old = store.get(), last = index === FOES.length - 1, st = old.stars || {};
  if (won) { st[index] = Math.max(st[index] || 0, duel.stars); store.set({ open: Math.max(old.open || 0, index + 1), stars: st }); world.joy = 3; sfx.win(); sfx.cheer(); } else { foe.cheer = 1; sfx.lose(); }
  store.set({ best: Math.max(old.best || 0, duel.best) });
  $('#etitle').textContent = won ? (last ? 'Champion !' : 'Victoire !') : 'Battu...';
  $('#estars').innerHTML = starsHtml(duel.stars);
  $('#quote').textContent = `${f.name} : « ${won ? f.win : f.lose} »`.replace(/ ([?!:»])/g, '\u00a0$1').replace('« ', '«\u00a0');
  $('#record').textContent = duel.best > 1 ? `Plus bel échange : ${duel.best} lames` + (duel.best > (old.best || 0) ? ', ton record !' : '') : '';
  $('#again').textContent = won && !last ? `Affronter ${FOES[index + 1].name}` : 'Revanche !';
  $('#again').onclick = () => { sfx.tap(); start(won && !last ? index + 1 : index); };
  show('end');
}

function menu(i = index) {
  timers.clear(); mode = 'menu'; index = i; duel = null; target = null; hint(); rally(); showFoe(i); fpv(false); world.lamp(false, false);
  $('#board').hidden = true;
  const s = store.get(), locked = i > (s.open || 0), f = FOES[i];
  $('#who h2').textContent = f.name; $('#kind').textContent = f.title;
  $('#stars').innerHTML = starsHtml(s.stars?.[i] || 0);
  $('#tip').textContent = locked ? `Bats ${FOES[i - 1].name} pour l'affronter.` : f.tip;
  $('#go').disabled = locked; $('#go').textContent = locked ? 'Pas encore' : 'En garde !';
  $('#prev').disabled = !i; $('#next').disabled = i === FOES.length - 1;
  show('menu');
}

// --- Prise en main : les deux premières touches, le temps s'arrête et attend le bon geste
function teachNext() {
  duel.script = true;
  if (intro === 1) duel.open(); else duel.attack();
}
function teach(type) {
  if (!intro) return;
  if (type === 'open') { frozen = 'tap'; hint('Pique la cible !'); }
  else if (type === 'strike') after(0.22, () => { if (duel.o.state === 'strike') { frozen = 'swipe'; hint('Balaye sa lame !'); } });
  else if (type === 'clash' || type === 'thrust') { frozen = false; hint(); }
  else if (type === 'touch' && ++intro > 2) { intro = 0; duel.script = false; store.set({ intro2: true }); after(1.4, () => { hint('À toi de jouer !'); after(1.3, () => hint()); }); }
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
  // Sur la cible : on pique dès l'appui, sans attendre
  if (onTarget(x, y)) { hot = true; aimAt.copy(foe.spot(target.spot)); duel.tap(true); }
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId !== id) return;
  const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
  follow(x, y); trail.pts.push([x, y, performance.now()]); tr.push([x, y, t]);
  while (tr.length > 2 && t - tr[0][2] > 120) tr.shift();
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
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'fight' && !duel.over && !intro) { duel.reset(); target = null; call('On reprend', 'small', 0.8); } });

// --- Mise en scène de chaque image ---------------------------------------
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const R = V(), U = V(), F = V(), eye = V(0, 1.6, -3), look = V(0, 1, 2);
let ground = 0;                       // le terrain gagné ou perdu sur la piste

function animateFoe(dt, time) {
  const f = foe, l = f.o;
  if (duel) {
    const o = duel.o, st = o.state === 'strike', k = st ? o.t / o.dur : 0;
    f.wind = ease(f.wind, o.state === 'wind' ? 1 : 0, st ? 22 : 14, dt);
    const hold = duel.over && !struck;    // il vient de nous toucher : il reste fendu
    f.lunge = st ? Math.max(f.lunge, 0.42 * Math.min(1, o.t / 0.16) + 0.58 * k ** 2.6) : hold ? 1 : ease(f.lunge, 0, 12, dt);
    f.stun = ease(f.stun, o.state === 'open' ? 1 : 0, 20, dt);
    f.parry = ease(f.parry, 0, 7, dt);
    f.glow = ease(f.glow, st ? 1 : 0, 18, dt);
    f.side = ease(f.side, st || o.state === 'wind' ? -o.side * 1.3 : Math.sin(time * 1.3 + f.seed) > 0 ? 1 : -1, 9, dt);
    const danse = Math.sin(time * 1.9) * 0.13, z = 1.12 + ground + danse + f.push * 0.55 * (duel.over ? 1 : 0);
    const reach = clamp(z - me.z - 0.35 - 2.14, 0, 0.9);
    const zz = ease(f.root.position.z, z - reach * f.lunge, 14, dt);
    f.step += Math.abs(zz - f.root.position.z) * 1.5; f.root.position.set(0, FLOOR, zz);
    // En attaque la lame traverse l'écran en diagonale : facile à voir, facile à balayer
    f.target.set(st || o.state === 'wind' || hold ? o.side * 0.34 : 0.05, o.low ? 0.82 : 1.22, zz - me.z + 0.1);
    f.push = ease(f.push, 0, duel.over ? 0.6 : 5, dt);
    f.fall = ease(f.fall, struck === 2 ? 1 : 0, struck === 2 ? 5 : 9, dt);
  } else { f.root.position.set(0, FLOOR, 1.1); f.side = ease(f.side, Math.sin(time * 0.7) > 0 ? 1 : -1, 5, dt); f.target.set(0, 1.2, 3); }
  if (mode === 'end') { f.stun = f.lunge = f.wind = f.glow = 0; f.fall = ease(f.fall, 0, 6, dt); f.root.position.z = 1.1 + ground; }
  f.hurt = ease(f.hurt, 0, duel?.over && mode !== 'end' ? 0.8 : 6, dt);
  f.squash = ease(f.squash, 0, 5, dt); f.bend = ease(f.bend, 0, 3, dt);
  f.update(time);
  f.root.updateMatrixWorld(true);
}

function placeCamera(dt, time) {
  const tall = innerHeight > innerWidth, l = foe.o, chest = FLOOR + 0.53 * l.leg + 0.4 * l.h;
  let fov = tall ? 58 : 48;
  if (mode === 'menu' || mode === 'end' || !duel) {
    const z = foe.root.position.z, a = Math.sin(time * 0.35) * 0.22, d = tall ? 3.1 : 3.4, k = 1 - Math.exp(-5 * dt);
    eye.lerp(V(Math.sin(a) * d, 1.25, z - Math.cos(a) * d), k); look.lerp(V(0, chest - (tall ? 0.22 : 0.1), z), k); fov = tall ? 52 : 46;
  } else {
    ground = ease(ground, clamp((duel.score[0] - duel.score[1]) * 0.55, -2.2, 2.2), 1.5, dt);
    me.z = ease(me.z, -1.15 + ground + Math.sin(time * 1.9 - 0.5) * 0.13, 10, dt);
    const p = duel.p, on = p.state === 'thrust' || (duel.over && struck);
    const l2 = on ? (p.t < 0.11 ? 1 - (1 - p.t / 0.11) ** 2 : duel.over ? 1 : 1 - clamp((p.t - 0.16) / 0.16, 0, 1)) : 0;
    me.lunge = on ? l2 : ease(me.lunge, 0, 14, dt);
    const k = mode === 'ready' ? 1 - Math.exp(-7 * dt) : 1;
    eye.lerp(V((me.x - 0.1) * 0.05, 1.42 - 0.12 * me.lunge + Math.abs(Math.sin(time * 3.8)) * 0.014, me.z + me.lunge * 0.42), k);
    look.lerp(V(0, chest - 0.05, 1.12 + ground), mode === 'ready' ? k : 1 - Math.exp(-10 * dt));
    if (duel.over) fov -= struck ? 9 : 0;
    fov -= Math.min(duel.rally, 6) * 0.8;     // l'image se resserre quand l'échange dure
  }
  me.shake = ease(me.shake, 0, 8, dt); me.roll = ease(me.roll, 0, 9, dt); me.bend = ease(me.bend, 0, duel?.over ? 1.2 : 6, dt);
  camera.position.copy(eye);
  if (!calm && me.shake > 0.01) camera.position.add(V((Math.random() - 0.5) * 0.06 * me.shake, (Math.random() - 0.5) * 0.06 * me.shake, 0));
  camera.lookAt(look);
  if (!calm) camera.rotateZ(-0.045 * me.roll);
  camera.fov = ease(camera.fov, fov, 7, dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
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
  if (L > 0) {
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
  if (!duel || duel.over || mode !== 'fight') return;
  const o = duel.o;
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
  if (mode === 'fight' || mode === 'ready') music(duel.rally > 2 ? 2 + Math.min(duel.rally - 2, 3) : duel.rally || Math.max(...duel.score) > 3 ? 1 : 0);
  for (const m of bits) if (m.visible) {
    const u = m.userData; u.t += dt; u.v.y -= 5 * dt; m.position.addScaledVector(u.v, dt);
    m.scale.setScalar(Math.max(0.01, 1.7 * (1 - u.t / u.life))); if (u.t > u.life) m.visible = false;
  }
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
