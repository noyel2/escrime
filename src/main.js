import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { Fencer, fist, epee, BLADE } from './fencer.js';
import { Limb, V, vinyl } from './shapes.js';
import { Duel, TARGET, REACH, PISTE } from './duel.js';
import { FOES } from './foes.js';
import { thumb } from './thumb.js';
import { sfx, unlock, setMuted, muted } from './audio.js';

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
  Object.assign(foe, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, cheer: 0, bend: 0 });
  foe.root.visible = true;
  world.setLight(FOES[i].light);
}

// Le bras du joueur, à la première personne
const me = { hand: fist(vinyl('#f1e4cb'), '#2456c9'), blade: epee('#2456c9'), lunge: 0, parry: 0, off: 0, feint: 0, bend: 0, side: 1, shake: 0, walk: 0, dip: 0 };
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
const glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: '#fff3b0', depthTest: false, transparent: true }));
glint.renderOrder = 9; scene.add(glint);

// --- Interface -----------------------------------------------------------
let slow = 1, slowT = 0;
const slowmo = (k, t) => { slow = k; slowT = t; };
function call(text, kind = '', d = 1) {
  const el = $('#call');
  el.textContent = text; el.className = kind; el.style.setProperty('--d', d + 's');
  void el.offsetWidth; el.classList.add('on');
}
function pips() {
  [0, 1].forEach((k) => { $('#s' + k).innerHTML = Array.from({ length: TARGET }, (_, i) => `<span class="${i < duel.score[k] ? 'on' : ''}"></span>`).join(''); });
}
const show = (id) => { for (const s of ['menu', 'end']) $('#' + s).hidden = s !== id; };
const timers = new Set();
const after = (s, f) => { const t = { t: s, f }; timers.add(t); return t; };

// --- Déroulement ---------------------------------------------------------
let duel = null, mode = 'menu', lesson = -1, edge = 0, edgeSide = 1;
const parade = (s) => (s < 0 ? 'Parade de quarte !' : 'Parade de sixte !');
const CALLS = { attaque: 'Touché !', riposte: 'Riposte !', arret: "Coup d'arrêt !", double: 'Coup double !', sortie: 'Hors piste !' };

function events(type, x = {}) {
  const pan = x.side || 0;
  if (type === 'lunge') { sfx.stomp(); sfx.whoosh(0, 0.4); }
  else if (type === 'swing') sfx.whoosh(pan, 0.25);
  else if (type === 'hop') { sfx.stomp(); me.dip = 1; }
  else if (type === 'feint') { sfx.step(); sfx.whoosh(pan, 0.15); }
  else if (type === 'fooled') { call('Il mord !', 'small', 0.7); if (lesson >= 0) slowmo(0.35, 0.9); }
  else if (type === 'wind') { sfx.warn(pan); edge = 1; edgeSide = x.side; glint.userData.t = 0; }
  else if (type === 'foeLunge') { sfx.stomp(); sfx.whoosh(pan, 0.4); if (lesson >= 0) slowmo(0.13, 2.2); }
  else if (type === 'parry') {
    slowT = 0;
    sfx.clash(pan, x.perfect ? 1.3 : 1); buzz(x.perfect ? [18, 30, 30] : 22);
    burst(clash(), ['#fff', '#ffe28a', '#ffb52e'], x.perfect ? 16 : 9, x.perfect ? 2.6 : 1.7);
    me.shake = 0.5; slowmo(x.perfect ? 0.22 : 0.45, x.perfect ? 0.3 : 0.16);
    call(x.perfect ? 'Parade parfaite !' : parade(x.side), 'small', 0.8);
  } else if (type === 'blocked') {
    sfx.clash(pan, 0.9); buzz(15); burst(clash(), ['#fff', '#cfe3ff'], 8, 1.5); me.shake = 0.4; me.off = pan;
    if (duel.exchange === 1) call('Parée', 'small', 0.6);
  } else if (type === 'short') call(duel.gap - REACH > 0.25 ? 'Trop loin' : 'Trop court', 'small', 0.6);
  else if (type === 'dodge') { call('Dans le vide !', 'small', 0.8); slowmo(0.5, 0.2); }
  else if (type === 'touch') touched(x);
  teach(type, x);
}
const clash = () => new THREE.Vector3(0, 0, BLADE * 0.7).applyMatrix4(me.hand.matrixWorld);

function touched(x) {
  world.lamp(x.me, x.him);
  if (x.me) {
    foe.hurt = x.how === 'sortie' ? 0.4 : 1; me.bend = x.how === 'sortie' ? 0 : 1; world.joy = 1;
    if (x.how !== 'sortie') burst(aimPoint(me.side), ['#ffcf3f', '#fff', '#d8452a', '#ff8a5c'], 20, 2.4);
    sfx.cheer();
  }
  if (x.him) { $('#hurt').style.opacity = 0.9; me.shake = 1.3; if (x.how !== 'sortie') foe.bend = 1; buzz([50, 40, 50]); } else buzz(45);
  sfx.buzzer(x.me);
  slowmo(x.end ? 0.12 : 0.22, x.end ? 0.75 : 0.4);
  call(x.annulled ? 'Double : on rejoue !' : x.him && !x.me && x.how !== 'sortie' ? 'Touché...' : CALLS[x.how], x.me ? 'good' : 'bad', 1.4);
  $('#aim').hidden = true;
  if (lesson >= 0) return;
  pips();
  after(1.75, () => (x.end ? finish(x.won) : salute(true)));
}

function salute(quick) {
  duel.reset(); mode = 'ready'; world.lamp(false, false);
  me.side = duel.p.side; foe.side = duel.o.side;
  if (!quick) call(`En garde !`, '', 0.95); else call(`${duel.score[0]} à ${duel.score[1]}`, '', 0.95);
  sfx.ready();
  after(0.95, () => { call('Prêts ?', '', 0.6); sfx.ready(); });
  after(1.6, () => { call('Allez !', 'good', 0.6); sfx.go(); mode = 'fight'; $('#aim').hidden = false; });
}

function start(i) {
  timers.clear(); index = i; lesson = -1; showFoe(i); show(null); fpv(true);
  $('#lesson').hidden = true; $('#board').hidden = false; $('#foeName').textContent = FOES[i].name;
  duel = new Duel(FOES[i], events); pips(); salute(false);
}

function finish(won) {
  mode = 'end'; fpv(false); world.lamp(false, false); $('#board').hidden = true;
  const f = FOES[index], best = store.get().open || 0;
  if (won) { store.set({ open: Math.max(best, index + 1) }); world.joy = 3; sfx.win(); sfx.cheer(); } else { foe.cheer = 1; sfx.lose(); }
  const last = index === FOES.length - 1;
  $('#etitle').textContent = won ? (last ? 'Champion !' : 'Victoire !') : 'Battu...';
  $('#quote').textContent = `${f.name} : « ${won ? f.win : f.lose} »`.replace(/ ([?!:»])/g, '\u00a0$1').replace('« ', '«\u00a0');
  $('#e1').textContent = duel.stats.parades; $('#e2').textContent = duel.stats.ripostes; $('#e3').textContent = duel.stats.arrets;
  $('#again').textContent = won && !last ? `Affronter ${FOES[index + 1].name}` : 'Revanche !';
  $('#again').onclick = () => { sfx.tap(); start(won && !last ? index + 1 : index); };
  show('end');
}

function menu(i = index) {
  timers.clear(); mode = 'menu'; lesson = -1; index = i; duel = null; showFoe(i); fpv(false); world.lamp(false, false);
  $('#board').hidden = $('#lesson').hidden = $('#aim').hidden = true;
  const open = store.get().open || 0, locked = i > open, f = FOES[i];
  $('#who h2').textContent = f.name; $('#kind').textContent = f.title;
  $('#tip').textContent = locked ? `Bats ${FOES[i - 1].name} pour l'affronter.` : f.tip;
  $('#go').disabled = locked; $('#go').textContent = locked ? 'Pas encore' : 'En garde !';
  $('#prev').disabled = !i; $('#next').disabled = i === FOES.length - 1;
  $('#learn').hidden = !store.get().taught;
  show('menu');
}

// --- La leçon ------------------------------------------------------------
const STEPS = [
  { text: 'Pose le pouce, glisse vers le haut et maintiens pour avancer.', g: 'hold' },
  { text: 'Tu es à distance ! Balaye vite vers le haut : la fente.', g: 'up' },
  { text: 'À lui d’attaquer. Regarde de quel côté vient sa lame...', g: 'left', need: 2 },
  { text: 'Pare encore. Dès que les lames claquent, balaye vers le haut : la riposte !', g: 'up' },
  { text: "Il se fend ? Balaye vers le bas : bond en arrière, il frappe dans le vide.", g: 'down' },
  { text: "Il pare tout ? Tape à gauche de l'écran pour feinter, puis fente vers la droite.", g: 'tap' },
];
let count = 0, passed = false;
function startLesson() {
  timers.clear(); index = 0; showFoe(0); show(null); fpv(true); $('#board').hidden = true; $('#lesson').hidden = false;
  step(0);
}
function step(n) {
  timers.clear(); passed = false; count = 0;
  if (n >= STEPS.length) { store.set({ taught: true }); call('Tu sais te battre !', 'good', 1.6); sfx.win(); $('#lesson').hidden = true; mode = 'ready'; after(1.7, () => start(0)); return; }
  lesson = n; mode = 'fight';
  const f = { ...FOES[0], parry: 0, cover: 0, bite: 1, dance: 0, riposte: 0 };
  if (n === 5) f.parry = f.cover = 1;
  duel = new Duel(f, events); arrange();
  $('#ltext').textContent = STEPS[n].text || ''; $('#ghost').className = STEPS[n].g;
  if (n >= 2 && n <= 4) after(1, drill);
}
function arrange() {
  duel.reset(); duel.passive = true; duel.nextSwitch = 1e9;
  const g = lesson === 0 ? 3.7 : 2.45;
  duel.pz = -g / 2; duel.oz = g / 2;
  duel.foe.dist = lesson === 0 ? 2.4 : g; duel.foe.speed = lesson === 0 ? 0 : 0.9;
  world.lamp(false, false); $('#aim').hidden = false; mode = 'fight';
}
function drill() {
  if (lesson < 2 || lesson > 4 || passed || duel.over) return;
  if (duel.o.state === 'guard' && duel.p.state === 'guard') {
    const s = lesson === 2 ? (count % 2 ? 1 : -1) : duel.any();
    if (lesson === 2) { $('#ltext').textContent = `Il attaque à ${s < 0 ? 'gauche' : 'droite'} ! Balaye vers la ${s < 0 ? 'gauche' : 'droite'} pour parer.`; $('#ghost').className = s < 0 ? 'left' : 'right'; }
    duel.attack(s, true);
  }
  after(2.4, drill);
}
function teach(type, x) {
  if (lesson < 0 || passed) return;
  const ok = (d = 1.3) => { passed = true; slowmo(1, 0); sfx.go(); after(d, () => step(lesson + 1)); };
  if (type === 'touch') {
    const good = (lesson === 1 && x.me) || (lesson === 3 && x.how === 'riposte') || (lesson === 5 && x.me);
    if (good) return ok(1.6);
    after(1.3, () => { arrange(); if (lesson >= 2 && lesson <= 4) after(0.8, drill); });
  } else if (type === 'parry' && lesson === 2 && ++count >= STEPS[2].need) ok();
  else if (type === 'dodge' && lesson === 4) ok();
}

// --- Commandes -----------------------------------------------------------
const act = (t, s) => { if (mode === 'fight' && duel) { duel.act(t, s); } };
let pushing = 0;
thumb($('#c'), {
  move: (v) => { pushing = v; },
  aim: (s) => { if (mode === 'fight') duel.aim(s); },
  tap: (s) => act('feint', s),
  flick: (d, lean) => { if (d === 'up') act('lunge', lean); else if (d === 'down') act('hop'); else act('parry', d === 'left' ? -1 : 1); },
  touch: (p) => { const e = $('#dot'); e.hidden = !p || mode === 'menu' || mode === 'end'; if (p) e.style.transform = `translate(${p[0]}px,${p[1]}px)`; },
});
const keyDown = new Set();
addEventListener('keydown', (e) => {
  if (mode !== 'fight' || e.repeat || e.target.closest?.('button')) return;
  const k = e.code; keyDown.add(k);
  if (k === 'ArrowUp') act('lunge'); else if (k === 'ArrowDown') act('hop');
  else if (k === 'ArrowLeft') act('parry', -1); else if (k === 'ArrowRight') act('parry', 1);
  else if (k === 'Space') act('feint'); else if (k === 'KeyA') duel.aim(-1); else if (k === 'KeyD') duel.aim(1); else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => keyDown.delete(e.code));
addEventListener('blur', () => keyDown.clear());
addEventListener('pointerdown', unlock, true); addEventListener('pointerup', unlock, true); addEventListener('keydown', unlock, true);
$('#mute').onclick = () => { setMuted(!muted); $('#mute').setAttribute('aria-pressed', muted); store.set({ muted }); };
$('#prev').onclick = () => { sfx.tap(); menu(index - 1); };
$('#next').onclick = () => { sfx.tap(); menu(index + 1); };
$('#go').onclick = (e) => { e.currentTarget.blur(); sfx.tap(); if (index === 0 && !store.get().taught) startLesson(); else start(index); };
$('#learn').onclick = () => { sfx.tap(); startLesson(); };
$('#skip').onclick = () => { store.set({ taught: true }); start(0); };
$('#home').onclick = () => { sfx.tap(); menu(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && (mode === 'fight' || mode === 'ready') && lesson < 0 && !duel.over) { timers.clear(); $('#aim').hidden = true; salute(true); } });

// --- Mise en scène de chaque image ---------------------------------------
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const aimPoint = (s) => { const l = foe.o; return V(-s * 0.13 * l.w, FLOOR + 0.53 * l.leg + 0.34 * l.h + 0.03, foe.root.position.z - 0.24 * l.w); };
const R = V(), U = V(), F = V(), eye = V(0, 1.6, -3), look = V(0, 1, 2);
let stepAcc = 0;

function animateFoe(dt, time) {
  if (duel) {
    const o = duel.o, up = o.state === 'lunge';
    foe.wind = ease(foe.wind, o.state === 'wind' ? 1 : 0, up ? 30 : 13, dt);
    foe.lunge = up ? Math.max(foe.lunge, 1 - (1 - clamp(o.t / 0.15, 0, 1)) ** 2) : ease(foe.lunge, 0, o.state === 'recover' && o.t < 0.15 ? 1.5 : 9, dt);
    foe.stun = ease(foe.stun, o.state === 'stun' ? 1 : 0, 16, dt);
    foe.parry = ease(foe.parry, o.state === 'parry' ? 1 : 0, 26, dt);
    foe.side = ease(foe.side, up || o.state === 'wind' ? o.atk : o.side, 15, dt);
    const dash = clamp(Math.min(duel.gap - 0.32, duel.foe.reach - 0.3) - 2.14, 0, 1.1);
    const z = duel.oz - dash * foe.lunge, moved = Math.abs(duel.oz - (foe.lastZ ?? duel.oz));
    foe.lastZ = duel.oz;
    foe.root.position.set(0, FLOOR, z);
    foe.step += moved * 1.7;
    if (moved < 0.002) foe.step = ease(foe.step, Math.round(foe.step), 12, dt);
    foe.target.set((up || o.state === 'wind' ? o.atk : o.side) * 0.12, 1.12, z - duel.pz + 0.1);
  } else { foe.root.position.set(0, FLOOR, 1.1); foe.side = Math.sin(time * 0.7) > 0 ? ease(foe.side, 1, 5, dt) : ease(foe.side, -1, 5, dt); foe.target.set(0, 1.2, 3); }
  if (mode !== 'end' || foe.cheer) foe.hurt = ease(foe.hurt, 0, duel?.over ? 1.1 : 5, dt);
  foe.bend = ease(foe.bend, 0, 3, dt);
  foe.update(time);
}

function animateMe(dt, time) {
  if (!duel || !me.hand.visible) return;
  const p = duel.p;
  const l = p.state === 'lunge' ? (p.t < 0.13 ? 1 - (1 - p.t / 0.13) ** 2 : p.t < 0.3 || duel.over ? 1 : 1 - clamp((p.t - 0.3) / 0.26, 0, 1)) : 0;
  me.lunge = p.state === 'lunge' ? l : ease(me.lunge, 0, 12, dt);
  me.parry = ease(me.parry, p.state === 'parry' ? 1 : 0, p.state === 'parry' ? 34 : 11, dt);
  me.side = ease(me.side, p.side, 20, dt);
  me.off = ease(me.off, 0, p.state === 'stun' ? 3 : 10, dt);
  me.feint = p.state === 'feint' ? Math.sin(Math.min(1, p.t / 0.22) * Math.PI) : ease(me.feint, 0, 14, dt);
  me.bend = ease(me.bend, 0, duel.over ? 1.6 : 6, dt);
  me.dip = ease(me.dip, 0, 9, dt);
  me.shake = ease(me.shake, 0, 8, dt);
}

function placeCamera(dt, time) {
  const tall = innerHeight > innerWidth, l = foe.o, chest = FLOOR + 0.53 * l.leg + 0.4 * l.h;
  let fov = tall ? 58 : 48;
  if (mode === 'menu' || mode === 'end' || !duel) {
    const z = foe.root.position.z, a = Math.sin(time * 0.35) * 0.22, d = tall ? 3.1 : 3.4;
    const e = V(Math.sin(a) * d, 1.25, z - Math.cos(a) * d), t = V(tall ? 0 : 0, chest - (tall ? 0.22 : 0.1), z);
    eye.lerp(e, 1 - Math.exp(-5 * dt)); look.lerp(t, 1 - Math.exp(-5 * dt)); fov = tall ? 52 : 46;
  } else {
    const reach = clamp(duel.gap - 0.24 - 1.98, 0.12, 0.72);
    me.fwd = me.lunge * reach + me.feint * 0.12;
    const step = Math.sin(me.walk * Math.PI);
    const want = V(0.02 + step * 0.012, 1.46 - 0.12 * me.lunge - 0.09 * me.dip + Math.abs(step) * 0.022 + Math.sin(time * 2.1) * 0.005, duel.pz + me.fwd);
    const k = mode === 'ready' ? 1 - Math.exp(-7 * dt) : 1;
    eye.lerp(want, k);
    look.lerp(V(0, chest - 0.03, duel.oz), mode === 'ready' ? k : 1 - Math.exp(-14 * dt));
    if (duel.over) fov -= 6;
  }
  camera.position.copy(eye);
  if (!calm && me.shake > 0.01) camera.position.add(V((Math.random() - 0.5) * 0.05 * me.shake, (Math.random() - 0.5) * 0.05 * me.shake, 0));
  camera.lookAt(look);
  if (!calm) camera.rotateZ(-0.05 * me.off - 0.03 * me.parry * me.side);
  camera.fov = ease(camera.fov, fov, 6, dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

function placeArm(time) {
  if (!duel || !me.hand.visible) return;
  camera.matrixWorld.extractBasis(R, U, F); F.negate();
  const pos = (x, y, z) => camera.position.clone().addScaledVector(R, x).addScaledVector(U, y).addScaledVector(F, z);
  const s = me.side, L = me.lunge, Q = me.parry * (1 - L), sway = Math.sin(time * 2.1) * 0.006;
  const h = pos(0.15 + 0.05 * s, -0.36 + sway, 0.78 + 0.2 * me.feint);
  h.lerp(pos(0.06 + 0.04 * s, -0.24, 1.0 + 0.06 * me.bend), L).lerp(pos(0.03 + 0.19 * s, -0.3, 0.8), Q);
  h.addScaledVector(R, me.off * 0.12);
  const target = aimPoint(s), dir = target.clone().sub(h).normalize();
  dir.addScaledVector(U, 0.1 * (1 - L)).addScaledVector(R, (0.1 * s + 0.12 * me.feint * s) * (1 - L)).normalize();
  const guard = V().addScaledVector(R, 0.42 * s).addScaledVector(U, 0.62).addScaledVector(F, 0.72).normalize();
  dir.lerp(guard, Q).addScaledVector(R, me.off * 0.7).addScaledVector(U, Math.abs(me.off) * 0.3).normalize();
  me.hand.position.copy(h);
  me.hand.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
  me.blade.setBend(me.bend * 0.17 + me.off * 0.05, me.bend * 0.06);
  me.hand.updateMatrixWorld();
  const wrist = h.clone().addScaledVector(dir, -0.06);
  me.arm.set(pos(0.3, -0.62, 0.12), wrist, V().addScaledVector(R, 0.7).addScaledVector(U, -0.7));
}

function overlay(dt) {
  edge = duel && (duel.o.state === 'wind' || duel.o.state === 'lunge') && !duel.over ? edge : ease(edge, 0, 14, dt);
  const k = edge * (lesson >= 0 ? 0.85 : duel?.foe.assist ? 0.55 : 0);
  $('#edgeL').style.opacity = edgeSide < 0 ? k : 0; $('#edgeR').style.opacity = edgeSide > 0 ? k : 0;
  const hu = $('#hurt'), op = +hu.style.opacity || 0;
  if (op) hu.style.opacity = op < 0.02 ? 0 : ease(op, 0, 3, dt);
  if (duel && !$('#aim').hidden) {
    const v = aimPoint(duel.p.side).project(camera), a = $('#aim'), near = duel.inReach;
    const covered = duel.o.state !== 'stun' && duel.o.state !== 'recover' && duel.o.side === duel.p.side;
    a.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) scale(${near ? 1 : 0.7})`;
    a.className = near ? (covered ? 'near' : 'open') : '';
  }
  // Éclat sur la pointe adverse au départ de l'attaque
  const g = glint.userData; g.t = (g.t ?? 9) + dt;
  glint.visible = !!duel && g.t < 0.3;
  if (glint.visible) { glint.position.set(0, 0, BLADE).applyMatrix4(foe.handR.matrixWorld); const q = Math.sin(g.t / 0.3 * Math.PI); glint.scale.set(0.7 * q, 2.6 * q, 0.7 * q); glint.rotation.z = g.t * 6; }
}

function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

let last = performance.now(), time = 0, heavy = 0, warned = false;
function frame(now) {
  const real = Math.min((now - last) / 1000, 0.05); last = now;
  // Téléphone à la peine : on baisse la définition plutôt que la fluidité
  heavy = real > 0.024 ? heavy + 1 : Math.max(0, heavy - 1);
  if (heavy > 50 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); heavy = 0; resize(); }
  if (slowT > 0) slowT -= real; else slow = 1;
  const dt = real * slow; time += dt;
  for (const t of [...timers]) if ((t.t -= real) <= 0 && timers.delete(t)) t.f();

  if (duel && mode === 'fight') {
    duel.move = keyDown.has('KeyW') ? 1 : keyDown.has('KeyS') ? -1 : pushing;
    const z0 = duel.pz;
    for (let r = dt; r > 0; r -= 1 / 120) duel.step(Math.min(r, 1 / 120));
    const d = Math.abs(duel.pz - z0);
    me.walk += d * 2; stepAcc += d;
    if (stepAcc > 0.5) { stepAcc = 0; if (duel.p.state === 'guard') sfx.step(); }
    if (duel.pz < -PISTE + 1.3 && !warned && !duel.over) { warned = true; call('Bout de piste !', 'small', 0.9); }
    if (duel.pz > -PISTE + 2.5) warned = false;
    if (lesson === 0 && !passed && duel.inReach) { passed = true; sfx.go(); after(0.5, () => step(1)); }
  }
  for (const m of bits) if (m.visible) {
    const u = m.userData; u.t += dt; u.v.y -= 5 * dt; m.position.addScaledVector(u.v, dt);
    m.scale.setScalar(Math.max(0.01, 1.5 * (1 - u.t / u.life))); if (u.t > u.life) m.visible = false;
  }
  animateFoe(dt, time); animateMe(dt, time); placeCamera(dt, time); placeArm(time); overlay(real);
  world.update(time, dt, (foe.root.position.z + eye.z) / 2 + 0.5);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

if (store.get().muted) { setMuted(true); $('#mute').setAttribute('aria-pressed', true); }
resize();
menu(Math.min(store.get().open || 0, FOES.length - 1));
if (import.meta.env.DEV || location.hash === '#test') window.__game = { get duel() { return duel; }, get mode() { return mode; }, get lesson() { return lesson; }, start, menu, step, startLesson, renderer, me, get foe() { return foe; } };
requestAnimationFrame(frame);
