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
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.16;
await Promise.race([Promise.all(['700', '600'].map((w) => document.fonts?.load(w + ' 40px "Barlow Condensed"'))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
const world = buildWorld(scene, coarse), FLOOR = 0.1;

const HERO = { w: 0.78, h: 1.14, leg: 1.3, arm: 0.84, head: 0.63, skin: '#e8ae92', hair: '#3a2418', brow: 0.1, color: '#2f5fd0', back: 'FRA', shoes: '#e9e4da' };
const hero = new Fencer(HERO); scene.add(hero.root);
const models = []; let foe = null, index = 0;
function calmBody(f) { Object.assign(f, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, cheer: 0, bend: 0, glow: 0, fall: 0, beat: 1, reach: 1, air: 0, salute: 0, step: 0 }); for (const s of Object.values(f.springs)) s.x = s.v = 0; }
function showFoe(i) {
  if (foe) foe.root.visible = false;
  foe = models[i] ||= (() => { const f = new Fencer(FOES[i].look); f.root.rotation.y = Math.PI; scene.add(f.root); return f; })();
  calmBody(foe); foe.root.visible = true; if (foeTrail) foeTrail.f = foe; else trails.push(foeTrail = new Trail(foe, '#ffb39a')); foeTrail.pts.length = 0; world.setRound(FOES[i]);
}
// Étincelles au contact des lames
const bits = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); m.visible = false; m.userData = { v: V(), t: 1 }; scene.add(m); return m; });
function sparks(p) { for (const m of bits) { m.position.copy(p); m.visible = true; m.userData.v.randomDirection().multiplyScalar(0.8 + Math.random() * 1.8); m.userData.t = 0; } }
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
    const w = this.f.handR.matrixWorld, tip = V(0, 0, BLADE).applyMatrix4(w), mid = V(0, 0, BLADE * 0.6).applyMatrix4(w), last = this.pts[0];
    const v = last && dt > 0 ? tip.distanceTo(last[0]) / dt : 0; if (v > 40) this.pts.length = 0;
    this.pts.unshift([tip, mid, clamp((v - 2.5) / 7, 0, 1)]); if (this.pts.length > TR) this.pts.pop();
    const p = this.geo.attributes.position, c = this.geo.attributes.color; let any = 0;
    for (let i = 0; i < TR; i++) { const [a, b, k] = this.pts[Math.min(i, this.pts.length - 1)], q = k * (1 - i / (TR - 1)) * 0.38; any += q; p.setXYZ(i * 2, a.x, a.y, a.z); p.setXYZ(i * 2 + 1, b.x, b.y, b.z); c.setXYZ(i * 2, this.c.r * q, this.c.g * q, this.c.b * q); c.setXYZ(i * 2 + 1, 0, 0, 0); }
    p.needsUpdate = c.needsUpdate = true; this.m.visible = any > 0.02 && this.f.root.visible;
  }
}
const trails = [new Trail(hero, '#9fc4ff')]; let foeTrail = null;
// La mesure : jusqu'où porte ta fente
const measure = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.045).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.4, depthWrite: false }));
measure.renderOrder = 2; scene.add(measure);

// --- Interface -----------------------------------------------------------
let slows = []; const slowmo = (...l) => { slows = l; };
function call(text, d = 1) { const e = $('#call'); e.textContent = text; e.className = ''; e.style.setProperty('--d', d + 's'); void e.offsetWidth; e.className = 'on'; }
const hush = () => { $('#call').className = ''; };
const board = () => [0, 1].forEach((i) => { const e = $('#s' + i), n = String(duel.score[i]); if (e.textContent === n) return; e.textContent = n; e.classList.remove('bump'); void e.offsetWidth; if (n !== '0') e.classList.add('bump'); });
const show = (id) => { for (const s of ['menu', 'end']) $('#' + s).hidden = s !== id; };
const timers = new Set(), after = (s, f) => { timers.add({ t: s, f }); };
const nb = (t) => t.replace(/ ([?!:»])/g, '\u00a0$1').replace('« ', '«\u00a0');

// --- Déroulement ---------------------------------------------------------
let duel = null, mode = 'menu', lesson = 0, passed = false, shake = 0, glint = 0, tape = [], reel = null, lastTouch = null, saluteT = 0, star = null;

function events(type, x = {}) {
  if (type === 'lunge') { sfx.stomp(); sfx.whoosh(0.25); buzz(12); }
  else if (type === 'bound') { sfx.step(2); sfx.whoosh(0.1); }
  else if (type === 'prepare') { glint = 1; sfx.whoosh(0.08); sfx.step(1.4); }
  else if (type === 'change') { glint = 1; sfx.touchBlades(); }
  else if (type === 'foeLunge') { sfx.stomp(); sfx.whoosh(0.28); if (lesson === 3) slowmo([0.16, 1.6]); }
  else if (type === 'parade') {
    foe.beat = x.line; hero.parry = 1; foe.springs.yaw.v += x.line * 5; sparks(meet()); sfx.clash(x.line, 1); buzz(20); shake = 0.5; slowmo([0.05, 0.05], [0.5, 0.18]);
    call(x.line < 0 ? 'Parade de quarte' : 'Parade de sixte', 0.8);
  } else if (type === 'parried') { hero.beat = -x.line; foe.parry = 1; hero.springs.yaw.v += x.line * 4; sparks(meet()); sfx.clash(x.line, 0.9); buzz(20); shake = 0.4; slowmo([0.05, 0.05]); call('Parée', 0.6); }
  else if (type === 'short') call('Trop court', 0.7);
  else if (type === 'foeShort') { call('Il est à découvert', 0.8); slowmo([0.6, 0.25]); }
  else if (type === 'touch') touched(x);
  teach(type, x);
}
const meet = () => { const a = V(0, 0, BLADE * 0.7).applyMatrix4(hero.handR.matrixWorld), b = V(0, 0, BLADE * 0.7).applyMatrix4(foe.handR.matrixWorld); return a.lerp(b, 0.5); };

function touched(x) {
  lastTouch = x; world.lamp(x.me, x.him);
  const out = duel.log[0]?.[1] === 'sortie';
  if (!out) { if (x.me) { foe.jolt(9, 0.7); foe.hurt = 0.6; hero.bend = 1; } if (x.him) { hero.jolt(9, 0.7); hero.hurt = 0.6; foe.bend = 1; buzz([40, 40, 60]); } sfx.hit(); shake = x.him ? 1 : 0.6; }
  sfx.buzzer(x.me); buzz(40); slowmo([0.03, 0.12], [0.22, 0.5]);
  if (lesson) return;
  if (x.me) { world.joy = x.end ? 1.6 : 0.9; }
  after(0.35, () => sfx.crowd(x.me ? 1 : 0.4));
  after(0.75, () => {
    hush(); board(); $('#verdict h2').textContent = x.annulled ? 'Double, on rejoue' : x.me && x.him ? 'Coup double' : x.me ? 'Touche' : 'Touche contre toi';
    $('#verdict p').textContent = duel.phrase(FOES[index].name); $('#why').textContent = x.annulled ? 'Quatre partout : la prochaine touche décide.' : duel.why(x); $('#skipr').hidden = !!store.get().seen; store.set({ seen: true }); $('#verdict').classList.add('on');
    if (!out && tape.length > 20) reel = { t: 0, from: tape[0].t, to: tape.at(-1).t }; mode = 'replay';
    after(out ? 2.4 : 3.8, next);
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
  duel.enGarde(); calmBody(hero); calmBody(foe); tape = []; mode = 'ready'; cut = !smooth; foe.up = hero.up = smooth ? 1 : 0;
  if (Math.max(...duel.score) === 4) { sfx.heart(); after(0.9, () => sfx.heart()); }
  call('En garde', 0.9); after(0.9, () => call('Prêts ?', 0.6)); after(1.55, () => { call('Allez', 0.6); sfx.tap(); mode = 'fight'; });
}
function start(i) {
  timers.clear(); slowmo(); cue = null; reel = null; lesson = 0; index = i; showFoe(i); show(null); $('#lesson').hidden = true; $('#board').hidden = false; $('#foeName').textContent = FOES[i].name;
  duel = new Duel(FOES[i], events); board(); world.lamp(false, false); salute();
}
function salute() {
  const f = FOES[index]; mode = 'salute'; cut = true; hero.up = foe.up = 1; hero.salute = foe.salute = 0; saluteT = 0;
  $('#verdict h2').textContent = f.name; $('#verdict p').textContent = `${f.round}. ${f.style}`; $('#why').textContent = nb(f.tip); $('#skipr').hidden = true; $('#verdict').classList.add('on');
  after(0.35, () => sfx.whoosh(0.08)); after(3, begin);
}
function begin() { if (mode !== 'salute') return; timers.clear(); $('#verdict').classList.remove('on'); enGarde(true); }
function finish(won) {
  mode = 'end'; hush(); $('#board').hidden = true; const f = FOES[index], last = index === FOES.length - 1, st = duel.stats, s = store.get();
  if (won) { store.set({ rank: Math.max(s.rank || 0, index + 1) }); world.joy = 2; sfx.crowd(1.4); }
  $('#etitle').textContent = won ? (last ? 'Champion' : 'Victoire') : 'Défaite';
  $('#final').textContent = `${duel.score[0]} à ${duel.score[1]}`;
  $('#quote').textContent = nb(`${f.name} : « ${won ? f.win : f.lose} »`);
  const n = (v, a) => `${v} ${a}${v > 1 ? 's' : ''}`; $('#stats').textContent = `${n(st.parades, 'parade')}, ${n(st.ripostes, 'riposte')}, ${n(st.contres, 'contre-attaque')}`;
  $('#again').textContent = won && !last ? `${FOES[index + 1].round} : ${FOES[index + 1].name}` : 'Revanche';
  $('#again').onclick = () => { sfx.tap(); start(won && !last ? index + 1 : index); };
  calmBody(foe); calmBody(hero); star = won ? hero : foe; cut = true; show('end');
}
function menu(i = index) {
  hush();
  timers.clear(); $('#verdict').classList.remove('on'); star = null; slide = i === index ? 0 : Math.sign(i - index); mode = 'menu'; lesson = 0; reel = null; index = i; duel = null; showFoe(i); world.lamp(false, false); cut = true;
  $('#board').hidden = $('#lesson').hidden = true;
  const s = store.get(), f = FOES[i], locked = i > (s.rank || 0);
  $('#round').textContent = `${f.round}. ${f.style}`; $('#pick h2').textContent = f.name;
  $('#tip').textContent = nb(locked ? `Bats ${FOES[i - 1].name} pour l'affronter.` : f.tip);
  $('#go').disabled = locked; $('#go').textContent = locked ? 'Pas encore qualifié' : 'En garde';
  $('#prev').disabled = !i; $('#next').disabled = i === FOES.length - 1; $('#path').innerHTML = FOES.map((_, n) => `<i class="${n < (s.rank || 0) ? 'won' : ''}${n === i ? ' here' : ''}"></i>`).join(''); $('#learn').hidden = !s.bases; show('menu');
}

// --- Les bases : quatre situations, une seule chose à faire à chaque fois --
const STEPS = [null,
  ['Pose le pouce et glisse vers le haut pour avancer.', 'walk'],
  ['Tu es à portée. Coup sec vers le haut : la fente.', 'up'],
  ['', 'side'],
  ['Il est fort de près. Coup sec vers le bas : tu romps, il frappe dans le vide.', 'down'],
];
let turns = 0, cue = null;
function bases() { timers.clear(); index = 0; showFoe(0); show(null); $('#board').hidden = true; $('#lesson').hidden = false; $('#verdict').classList.remove('on'); turns = 0; step(1); }
function step(n) {
  if (n >= STEPS.length) { store.set({ bases: true }); $('#lesson').hidden = true; lesson = 0; mode = 'ready'; call('Tu es prêt', 1.2); after(1.3, () => start(0)); return; }
  lesson = n; turns = 0; setup();
}
function setup() {
  timers.clear(); slowmo(); passed = false; tape = []; world.lamp(false, false); calmBody(hero); calmBody(foe);
  duel = new Duel({ ...FOES[0], reflex: 0, change: 0, track: 0, reach: 2.4, tell: 0.75 }, events); duel.calm = true; duel.shift = 1e9;
  const g = lesson === 1 ? 3.5 : lesson === 2 ? 2.2 : 2.32; duel.me.z = -g / 2; duel.him.z = g / 2; duel.him.g = duel.him.want = -0.75; duel.input.hand = duel.me.b = lesson > 2 ? 0 : 0.6;
  $('#ltext').textContent = STEPS[lesson][0]; cue = STEPS[lesson][1]; mode = 'fight';
  if (lesson === 3) { const s = turns % 2 ? 1 : -1; cue = s < 0 ? 'left' : 'right'; $('#ltext').textContent = `Il attaque à ${s < 0 ? 'gauche' : 'droite'} : glisse vers la ${s < 0 ? 'gauche' : 'droite'} pour écarter sa lame.`; after(1.5, () => { duel.input.hand = duel.me.b = -s * 0.4; duel.prepare(1, 'attaque', s); }); }
  if (lesson === 4) after(1.6, () => duel.prepare(1, 'attaque', -duel.side));
}
function teach(type, x) {
  if (!lesson || passed) return;
  const good = () => { passed = true; cue = null; sfx.tap(); };
  if (lesson === 2 && type === 'touch' && x.me) { good(); after(1.3, () => step(3)); }
  else if (lesson === 3 && type === 'parade') { cue = 'up'; $('#ltext').textContent = 'Il est à découvert. Coup sec vers le haut : la riposte.'; slowmo([0.05, 0.06], [0.12, 6]); }
  else if (lesson === 3 && type === 'lunge') slowmo();
  else if (lesson === 3 && type === 'touch' && x.me) { good(); after(1.3, () => { if (++turns >= 2) step(4); else setup(); }); }
  else if (lesson === 4 && type === 'foeShort') { good(); after(1.3, () => step(5)); }
  else if (type === 'touch' || type === 'short') after(1.1, () => { if (!passed) setup(); });
}

// --- Commandes -----------------------------------------------------------
let stick = null; const keys = new Set();
const flick = (d, lean) => { if (mode !== 'fight') return; if (d === 'up') duel.lunge(lean || undefined); else duel.retreat(); };
thumb($('#c'), {
  stick(walk, hand, a, p, R) {
    stick = a ? { a, p, R } : null;
    if (!duel || mode !== 'fight') return;
    duel.input.walk = walk; if (hand !== null) duel.input.hand = hand;
  },
  flick,
});
$('#c').addEventListener('pointerdown', () => { if (mode === 'replay') next(); else if (mode === 'salute' && saluteT > 0.4) begin(); });
addEventListener('keydown', (e) => {
  if (e.repeat || !duel || mode === 'menu' || mode === 'end' || e.target.closest?.('button')) return;
  keys.add(e.code); if (e.code === 'Space') flick('up'); else if (e.code === 'ShiftLeft') flick('down'); else if (!e.code.startsWith('Arrow')) return;
  e.preventDefault();
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (duel && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) duel.input.walk = 0; });
addEventListener('blur', () => { keys.clear(); if (duel) duel.input.walk = 0; });
for (const n of ['pointerdown', 'pointerup', 'keydown']) addEventListener(n, unlock, true);
$('#mute').onclick = () => { setMuted(!muted); $('#mute').setAttribute('aria-pressed', muted); store.set({ muted }); };
$('#prev').onclick = () => { sfx.tap(); menu(index - 1); }; $('#next').onclick = () => { sfx.tap(); menu(index + 1); };
$('#go').onclick = () => { sfx.tap(); if (!store.get().bases) bases(); else start(index); };
$('#learn').onclick = () => { sfx.tap(); bases(); };
$('#skip').onclick = () => { store.set({ bases: true }); start(0); };
$('#home').onclick = () => { sfx.tap(); menu(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'fight' && !lesson && !duel.over) { timers.clear(); enGarde(); } });

// --- Mise en scène ---------------------------------------------------------
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
let slide = 0;
const eye = V(0, 1.6, -3), look = V(0, 1, 2); let cut = true;
const chest = (f) => 0.53 * f.o.leg + 0.36 * f.o.h;

/** Règle l'allonge pour que la pointe s'arrête sur la veste d'en face. */
function pose(f, other, z, zo, state, dt, time) {
  const gap = Math.abs(zo - z), { lunge, line, side, prep, open, parried } = state;
  const full = clamp(gap - 2.52, -0.45, 0.4), dash = full * lunge;   // bras tendu : c'est le corps qui s'ajuste
  f.reach = clamp((gap - full - 1.8) / 0.72, 0.3, 1);
  f.lunge = lunge; f.wind = ease(f.wind, prep, 14, dt); f.stun = ease(f.stun, open && parried ? 0.75 : 0, 13, dt);
  f.parry = ease(f.parry, 0, 6, dt); f.hurt = ease(f.hurt, 0, duel?.over ? 1 : 5, dt); f.bend = ease(f.bend, 0, duel?.over ? 1 : 6, dt); f.side = side;
  const dir = f === hero ? 1 : -1, was = f.gz ?? z; f.gz = z; f.salute = ease(f.salute, state.salute || 0, 7, dt); f.root.rotation.y = f === hero ? 0 : Math.PI; f.air = state.air || 0;
  f.root.position.set(0, FLOOR, z + dir * dash);
  const moved = (z - was) * dir; if (Math.abs(moved) < 1) f.step += moved / STRIDE * (f.air ? 0.4 : 1); if (Math.abs(moved) < 0.0015) f.step = ease(f.step, Math.round(f.step), 14, dt);
  f.target.set(line * 0.13, chest(other) + 0.02, gap - dash - 0.2);
  f.up = ease(f.up, state.salute !== undefined ? 1 : 0, 9, dt); f.swing(dt); f.update(time); f.root.updateMatrixWorld(true);
}
function animate(dt, time) {
  if (reel) return playback();
  if (!duel || mode === 'end' || mode === 'menu') {
    const m = star || foe; hero.root.visible = m === hero; foe.root.visible = m === foe; slide = ease(slide, 0, 9, dt);
    Object.assign(m, { wind: 0, side: Math.sin(time * 0.5) * 0.4, lunge: 0, up: 1, cheer: ease(m.cheer, m === hero ? 1 : 0, 6, dt) });
    m.root.rotation.y = Math.PI - slide * 0.9; m.root.position.set(-slide * 1.6, FLOOR, 1); m.target.set(0.3, 1.3, 3); m.swing(dt); m.update(time); m.root.updateMatrixWorld(true); return;
  }
  hero.root.visible = foe.root.visible = true;
  const { me, him } = duel;
  if (mode === 'salute') {
    saluteT += dt; const st = { lunge: 0, side: 0, line: 1, prep: 0, salute: saluteT > 0.5 && saluteT < 1.9 ? 1 : 0.35 };
    pose(hero, foe, me.z, him.z, st, dt, time); pose(foe, hero, him.z, me.z, st, dt, time); return;
  }
  const ml = me.state === 'lunge' ? 1 - (1 - clamp(me.t / 0.17, 0, 1)) ** 2 : duel.over && (lastTouch?.me || hero.lunge > 0.8) ? hero.lunge : ease(hero.lunge, 0, me.state === 'recover' && me.t < 0.12 ? 2 : 9, dt);
  const hl = him.state === 'lunge' ? Math.max(foe.lunge, 1 - (1 - clamp(him.t / 0.15, 0, 1)) ** 2) : duel.over && foe.lunge > 0.8 ? foe.lunge : ease(foe.lunge, 0, him.state === 'recover' && him.t < 0.35 ? 1 : 9, dt);
  // Côté : +x local vaut gauche écran pour le héros, droite écran pour l'adversaire
  pose(hero, foe, me.z, him.z, { lunge: ml, line: -(me.state === 'lunge' ? me.line : duel.side), side: -me.b, prep: 0, open: me.state === 'recover' && me.dur === 0.3, parried: true, air: me.state === 'bound' ? Math.sin(clamp(me.t / 0.22, 0, 1) * Math.PI) : 0 }, dt, time);
  const prep = him.state === 'prep';
  pose(foe, hero, him.z, me.z, { lunge: hl, line: prep || him.state === 'lunge' ? him.line : Math.sign(him.g), side: him.g, prep: prep ? clamp(him.t / 0.12, 0, 1) * 0.55 : 0, open: him.open, parried: him.state === 'parried' }, dt, time);
  if (mode === 'fight' && !lesson) {
    tape.push({ t: time, h: snap(hero), f: snap(foe) });
    while (tape.length && time - tape[0].t > 1.5) tape.shift();
  }
}
const KEYS = ['lunge', 'wind', 'stun', 'parry', 'hurt', 'bend', 'side', 'step', 'beat', 'reach', 'air'];
const snap = (f) => [f.root.position.z, f.target.x, f.target.y, f.target.z, f.springs.yaw.x, f.springs.lean.x, ...KEYS.map((k) => f[k])];
function playback() {
  const t = Math.min(reel.to, reel.from + reel.t * 0.5); let i = tape.findIndex((x) => x.t >= t); if (i < 1) i = i < 0 ? tape.length - 1 : 1;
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
    const m = (hero.root.position.z + foe.root.position.z) / 2, d = tall ? 6.4 : 4.6, a = 0.12 + reel.t * 0.05;
    e.set(-d * Math.cos(a), 1.25, m - d * Math.sin(a)); l.set(0, tall ? 0.72 : 0.95, m); fov = tall ? 60 : 40; if (reel.t < 0.05) cut = true;
  } else if (mode === 'salute') {
    const q = clamp(saluteT / 3, 0, 1), a = 0.05 + 0.3 * q, d = tall ? 7.4 : 5.4; e.set(-d * Math.cos(a), 1.55, -d * Math.sin(a) * 0.9); l.set(0, tall ? 0.55 : 0.95, 0.1); fov = tall ? 66 : 36; k = 4;
  } else if (!duel || mode === 'menu' || mode === 'end') {
    const a = Math.sin(time * 0.2) * 0.3 - 0.25, d = tall ? 3.7 : 3.6; e.set(Math.sin(a) * d, 1.45, 1 - Math.cos(a) * d); l.set(tall ? 0 : 0.7, chest(star || foe) + (tall ? 0 : 0.15), 1); fov = tall ? 46 : 36; k = 3;
  } else {
    // De dos, par-dessus l'épaule armée : on lit la distance et sa lame
    const { me, him } = duel, m = me.z * 0.35 + him.z * 0.65;
    e.set(tall ? -1.45 : -1.3, 2.25 - 0.1 * hero.lunge, me.z - 2.5 + 0.3 * hero.lunge); l.set(tall ? 0.24 : 0.1, 0.86, m); if (tall) fov = 54; k = 8;
    if (mode === 'ready') fov += 2; if (him.state === 'prep' || him.state === 'lunge') fov -= 1.5;
  }
  if (cut) { eye.copy(e); look.copy(l); camera.fov = fov; cut = false; } else { const q = 1 - Math.exp(-k * dt); eye.lerp(e, q); look.lerp(l, q); }
  camera.position.copy(eye); shake = ease(shake, 0, 9, dt);
  if (!still && shake > 0.02) camera.position.add(V((Math.random() - 0.5) * 0.04 * shake, (Math.random() - 0.5) * 0.04 * shake, 0));
  camera.lookAt(look); camera.fov = ease(camera.fov, fov, 6, dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

// --- Calque 2D : le strict nécessaire --------------------------------------
const fx = $('#fx'), g = fx.getContext('2d'); let fxr = 1;
const toScreen = (v) => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
const stroke = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
function overlay(dt, now) {
  g.setTransform(fxr, 0, 0, fxr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.lineCap = g.lineJoin = 'round';
  const fight = duel && mode === 'fight' && !duel.over, u = Math.min(innerWidth, 460) / 390;
  measure.visible = !!duel && (mode === 'fight' || mode === 'ready') && !duel?.over;
  if (measure.visible) { const near = duel.inReach; measure.position.set(0, 0.108, duel.me.z + REACH - 0.1); measure.material.opacity = near ? 0.95 : 0.35; measure.material.color.set(near ? '#ffd27a' : '#ffffff'); }
  glint = Math.max(0, glint - dt * 3.2);
  if (!fight) return;
  if (duel.foe.assist || lesson) {
    // Aide des premiers tours : ligne ouverte et lame qui menace
    if (duel.inReach && duel.me.state === 'guard') { const p = toScreen(V(-duel.side * 0.14, FLOOR + chest(foe), foe.root.position.z - 0.25)); g.beginPath(); g.arc(p[0], p[1], 13 * u, 0, 7); stroke(duel.lineOpen ? '#ffd27a' : 'rgba(255,255,255,.35)', duel.lineOpen ? 4 : 2); }
    const h = duel.him; if (h.state === 'prep' || h.state === 'lunge') { const p = toScreen(foe.handR.getWorldPosition(V())); g.beginPath(); g.arc(p[0], p[1], 30 * u, 0, 7); stroke('#ff6a4d', 5 * u); }
  }
  if (glint > 0) { const p = toScreen(V(0, 0, BLADE).applyMatrix4(foe.handR.matrixWorld)), r = 26 * u * Math.sin(glint * Math.PI); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(p[0] - r, p[1]); g.lineTo(p[0] + r, p[1]); g.moveTo(p[0], p[1] - r); g.lineTo(p[0], p[1] + r); stroke('#fff', 2); g.globalAlpha = 1; }
  if (stick) { const { a, p, R } = stick; g.beginPath(); g.arc(a[0], a[1], R, 0, 7); stroke('rgba(255,255,255,.22)', 2); g.beginPath(); g.arc(p[0], p[1], 20 * u, 0, 7); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); }
  else if (cue) {                       // pouce fantôme de la leçon
    const x = innerWidth * (innerWidth > innerHeight ? 0.8 : 0.5), y = innerHeight * (innerWidth > innerHeight ? 0.62 : 0.78), d = { walk: [0, -1], up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[cue]; if (!d) return;
    const T = cue === 'walk' ? 1900 : 1100, q = (now % T) / T, m = clamp((q - 0.2) / (cue === 'walk' ? 0.4 : 0.16), 0, 1), L = 62 * u, fade = Math.min(1, q * 8, (1 - q) * 5);
    const px = x + d[0] * L * (2 * m - 1), py = y + d[1] * L * (2 * m - 1);
    g.globalAlpha = 0.5 * fade; g.beginPath(); g.moveTo(x - d[0] * L, y - d[1] * L); g.lineTo(px, py); stroke('#fff', 8 * u); g.globalAlpha = 0.95 * fade; g.beginPath(); g.arc(px, py, 21 * u, 0, 7); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1;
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
    for (let r = dt; r > 0; r -= 1 / 120) duel.step(Math.min(r, 1 / 120));
    [hero, foe].forEach((f, i) => { const n = Math.floor(f.step); if (n !== paces[i]) { paces[i] = n; sfx.step(i ? 0.6 : 1); } });
    if (lesson === 1 && !passed && duel.gap < 2.25) { passed = true; duel.input.walk = 0; sfx.tap(); after(0.2, () => step(2)); }
  }
  for (const m of bits) if (m.visible) { const u = m.userData; u.t += dt; u.v.y -= 6 * dt; m.position.addScaledVector(u.v, dt); if (u.t > 0.28) m.visible = false; }
  animate(dt, time); shoot(real, time); overlay(real, now);
  world.sign.visible = !!duel && !lesson && mode !== 'end' && innerHeight > innerWidth;
  world.update(time, dt, (foe.root.position.z + (hero.root.visible ? hero.root.position.z : foe.root.position.z)) / 2);
  for (const t of trails) t.update(dt);
}
if (store.get().muted) { setMuted(true); $('#mute').setAttribute('aria-pressed', true); }
resize(); menu(Math.min(store.get().rank || 0, FOES.length - 1));
if (import.meta.env.DEV || location.hash === '#test') window.__game = { get duel() { return duel; }, get mode() { return mode; }, get lesson() { return lesson; }, get cue() { return cue; }, get reel() { return reel; }, start, menu, bases, step, flick,
  tick(sec, until) { manual = true; for (let i = 0; i < sec * 60; i++) { advance(1 / 60, last += 1000 / 60); if (until?.()) break; } renderer.render(scene, camera); return mode; }, store, renderer };
requestAnimationFrame(frame);
