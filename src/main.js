import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { Fencer, BLADE } from './fencer.js';
import { RONDE } from './legende.js';
import { V } from './shapes.js';
import { bruit, jeu } from './arena.js';
import { closest, mix } from './steel.js';
import { Duel, BOTTES, REACH, TOUCHES } from './duel.js';
import { FOES, CAST, soften, durcir, forme, castOf, droitier } from './foes.js';
import TAILLES from './affiches/tailles.json';
import { BOSS, bossOf } from './boss.js';
import { BossDuel } from './legende.js';
import { Career, fencer } from './career.js';
import { lookOf, tune, RAYONS } from './gear.js';
import { hub, gains, nb } from './ui.js';
import { studio } from './thumbs.js';
import * as forge from './forge.js';
import { thumb, poignet } from './thumb.js';
import { Carnet } from './carnet.js';
import { PISTES } from './pistes.js';
import { BETA, Beta, DOUX, FINALE, MAITRE, PISTE } from './beta.js';
import { Tuto, tutoPour } from './tuto.js';
import { sfx, unlock, setMuted, muted } from './audio.js';

const $ = (s) => document.querySelector(s), { clamp } = THREE.MathUtils;
const coarse = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const qui = (id) => castOf(id) || bossOf(id);
const store = {
  get() { try { return JSON.parse(localStorage.getItem('touche')) || {}; } catch { return {}; } },
  set(o) { try { localStorage.setItem('touche', JSON.stringify({ ...this.get(), ...o })); } catch { /* stockage refusé */ } },
};
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* indisponible */ } };

// --- Démarrage : le menu répond avant même que la 3D soit là -----------------
const breathe = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); });
const career = new Career(store), key = (l) => JSON.stringify(l);
/** Ce que les menus veulent voir. La scène s'en approche dès qu'elle est prête, sans jamais retenir un clic. */
const want = { look: null, key: '', foe: null, face: 'hero', view: 'corps', hall: 'club', since: 0 }; let live = false, sync = false, aided = store.get().aide !== false;
/** Le logo du studio attend une touche. Touché pendant le chargement, il reste là et s'efface dès que le jeu est prêt. */
const lancer = $('#lancer'), entrer = () => { if (lancer.hidden || lancer.classList.contains('part')) return; lancer.classList.add('vu'); if (!live) return; lancer.classList.add('part'); lancer.blur(); setTimeout(() => { lancer.hidden = true; }, 320); };
lancer.onclick = entrer; let rouvert = false; try { rouvert = Date.now() - (+sessionStorage.getItem('perdu') || 0) < 2e4; } catch { /* sans mémoire : le logo, comme au premier jour */ }
if (rouvert || ['#test', '#beta'].includes(location.hash)) lancer.hidden = true; else lancer.focus({ preventScroll: true });      // la page s'est rouverte toute seule : on reprend sans rien demander
let early = null; const when = (f) => { if (live) f(); else { early = f; document.body.classList.add('attend'); } };      // un doigt plus rapide que le chargement : on s'en souvient
const wish = (look) => { want.look = look; want.key = key(look); };
const beta = new Beta(store); if (BETA) document.body.classList.add('beta');
/** Un match du bêta test. */
const affronter = (id) => when(() => start(qui(id), { essai: PISTE, salle: FINALE.includes(id) ? qui(id).monde : 'club', maitre: MAITRE[id], doux: DOUX[id], cran: beta.cran(id), round: beta.niveau(id) }));
const rapportBeta = () => beta.rapport((id) => qui(id).name, `${coarse ? 'téléphone' : 'ordinateur'} ${innerWidth}x${innerHeight}`);
const ui = hub({
  beta, affronter, copier: () => commenter(),
  career, tap: () => sfx.tap(), view(v) { want.view = v; want.face = v === 'foe' ? 'foe' : 'hero'; }, hall(id) { if (want.hall !== id) { want.hall = id; want.since = performance.now(); } },
  hero(x) { wish(!x ? lookOf(career.c) : x.build ? droitier(x) : lookOf({ ...career.c, eq: { ...career.c.eq, ...x } })); }, foe(f) { want.foe = f; }, soon(l) { for (const x of l) forge.ask(x, false); },
  gain(big) { sfx.bell(); buzz(big ? [12, 30, 20] : 10); if (live) { hero.springs.hop.v += 0.5; world.cheer(0, 0.5); } },
  son(flip) { if (flip) son(); return !muted; },
  aide(flip) { if (flip) store.set({ aide: aided = !aided }); return aided; },
  assaut() { const u = career.cup; when(() => start(fencer(u.foe), { tournoi: true, salle: u.salle, round: u.tour })); },
  rapide(d) { when(() => start(qui(d.lui), { salle: d.salle, moi: d.moi === 'moi' ? null : qui(d.moi), round: 'Assaut amical' })); },
  rivalEssai: () => store.get().rivalEssai || 'anselme', choixEssai(id) { store.set({ rivalEssai: id }); },
  essai(i) { when(() => start(qui(store.get().rivalEssai || 'anselme'), { essai: +i, salle: 'club', round: PISTES[i].n })); },
  legende(id) { const f = bossOf(id); when(() => start(f, { salle: f.monde, legende: true, round: 'Légende' })); }, approche(l) { if (live) for (const f of l) { forge.ask(f.look, false); forge.monde(f.monde); tirage(f); } },
});
if (store.get().muted) { setMuted(true); $('#son2').setAttribute('aria-checked', false); }
$('#menu').hidden = false; ui.draw(); forge.open(); const body0 = forge.ask(want.look), fonts = Promise.race([Promise.all(['800', '600'].map((w) => document.fonts?.load(w + ' 40px "Rubik"'))), new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
await breathe();

// --- Rendu ---------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
const full = Math.min(devicePixelRatio, coarse ? 1.75 : 2); let ratio = Math.min(full, store.get().nettete || 9);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.16;
await breathe(); await fonts;
const world = buildWorld(scene, coarse, want.hall), FLOOR = 0.1; world.mood();
// Les deux tireurs et tout ce qui naît de leurs lames : un seul groupe, qui peut tourner d'une pièce autour du joueur
const duo = new THREE.Group(); duo.matrixAutoUpdate = false; scene.add(duo);
if (import.meta.env.MODE === 'vignettes') Object.assign(window, { __studio: studio(renderer, scene.environment), __rayons: RAYONS });

/** Compile les matières à l'avance, par petits bouts, et les garde : la première image d'un costume ou d'une salle ne coince plus. */
const pinned = new WeakSet();
async function warm(root) {
  const { todo } = root.userData; while (todo?.length && !sync) { todo.shift()(); await breathe(); }
  if (sync) return; const seen = new Set(), l = []; root.traverse((o) => { for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); l.push(o); } });
  let t = performance.now(); for (const o of l) { if (o.children.length) continue; renderer.compile(o, camera, scene); if (performance.now() - t > 5) { await breathe(); t = performance.now(); } }
  await Promise.race([renderer.compileAsync(root, camera, scene), new Promise((r) => setTimeout(r, 2500))]);
  for (const m of seen) { const p = renderer.properties.get(m).currentProgram; if (p && !pinned.has(p)) { pinned.add(p); p.usedTimes++; } }
}
/** Un escrimeur complet : formes de l'atelier, puis matières, puis seulement la scène. */
async function raise(look) { if (!sync) await forge.ask(look); const f = new Fencer(look); if (!sync) await warm(f.root); return f; }

await body0; let worn = want.key, hero = new Fencer(want.look); duo.add(hero.root);
/** Ton escrimeur change de tenue. */
function wear(f, k) { worn = k; const old = hero; hero = f; duo.add(hero.root); hero.root.visible = old.root.visible; hero.root.position.copy(old.root.position); hero.root.rotation.copy(old.root.rotation); trails[0].f = hero; trails[0].pts.length = 0; old.dispose(); }
function dress(look = lookOf(career.c)) { const k = key(look); if (k !== worn) wear(new Fencer(look), k); }
// Les adversaires : cinq sculptures gardées sous la main, les plus anciennes rendent leur mémoire
const models = new Map(), coming = new Map(); let foe = new Fencer(want.look), rival = FOES[0]; foe.root.visible = false; duo.add(foe.root); const extra = foe; let twin = null;      // la sœur, quand ils sont deux
function enrol(o, f) {
  f.root.rotation.y = Math.PI; f.root.visible = false; duo.add(f.root); f.pep = f.pep0 = o.bounce; models.set(o.id, f);
  if (models.size > 5) for (const [id, m] of models) if (m !== foe && m !== twin && m !== f) { models.delete(id); m.dispose(); break; }
  return f;
}
function model(o) { const f = models.get(o.id); if (!f) return enrol(o, new Fencer(o.look)); models.delete(o.id); models.set(o.id, f); return f; }
function invite(o) { return o.jumelle ? Promise.all([inviter(o), inviter(o.jumelle)]) : inviter(o); }
function inviter(o) { if (models.has(o.id)) return Promise.resolve(); let p = coming.get(o.id); if (!p) { p = raise(o.look).then((f) => { coming.delete(o.id); if (models.has(o.id)) f.dispose(); else enrol(o, f); }); coming.set(o.id, p); } return p; }
function calmBody(f) { Object.assign(f, { lunge: 0, arm: 0, wind: 0, hurt: 0, stun: 0, parry: 0, cheer: 0, beat: 1, reach: 1, salute: 0, stand: 0, coil: 0, brace: 0, open: 0, winT: 0, kick: 0, fly: 0, flyT: 0, glide: 0, retour: null, sag: 0, steel: 0, fleche: 0, gz: undefined }); f.rest0(); for (const s of Object.values(f.springs)) s.x = s.v = 0; }
function showFoe(o, round = 'Assaut') {
  foe.root.visible = false; if (twin) twin.root.visible = false; if (foe === extra) extra.dispose();
  rival = o; twin = null; foe = model(o); if (o.jumelle) { twin = model(o.jumelle); calmBody(twin); twin.root.visible = true; for (const f of [foe, twin]) f.root.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && (m.material.metalness > 0.5 || m.geometry.index?.count > 12000 && m.material.color?.getHSL({}).l > 0.5)) m.castShadow = false; });      /* à deux, les galons et les plumets se passent d'ombre */ Object.assign(DUO, { z: 2.4, p: 1 }); }
  calmBody(foe); foe.root.visible = true; if (foeTrail) foeTrail.f = foe; else trails.push(foeTrail = new Trail(foe, '#ffb39a')); foeTrail.pts.length = 0; world.setRound(o, round);
}
// Étincelles au contact des lames
const bits = (() => { const geo = new THREE.CylinderGeometry(0.12, 1, 1, 6, 1).rotateX(Math.PI / 2); return Array.from({ length: 60 }, () => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.scale.setScalar(1e-5); m.userData = { v: V(), t: 1, life: 0.3, r: 0.01 }; duo.add(m); return m; }); })();
let nextBit = 0, near = 0;                // near : le moment de vérité, la caméra tout près des lames
/** Donne sa taille à une étincelle, dès sa naissance. Tout contre l'œil, elle s'efface au lieu de remplir l'écran. */
const at0 = V(); 
const pres = (p, a, b) => clamp((p.distanceTo(camera.position) - a) / (b - a), 0, 1);
function trait(m, q) { const u = m.userData, k = pres(m.position, 0.25, 0.8); m.lookAt(at0.copy(m.position).add(u.v)); m.scale.set(u.r * k + 1e-5, u.r * k + 1e-5, (0.012 + u.v.length() * 0.034 * q) * k + 1e-5); m.material.opacity = Math.min(1, q * 1.8) * k; }
/** Une gerbe d'étincelles : des traits fins, couleur d'acier chaud, qui filent et s'éteignent. */
function burst(p, n, r, speed, life, dir = null, tons = ['#fff6e0', '#ffd9a0', '#ffb765']) {
  r *= 1 - 0.5 * near; for (let i = 0; i < n; i++) { const m = bits[nextBit++ % bits.length], u = m.userData; m.position.copy(p); m.visible = true; m.material.color.set(tons[i % tons.length]); Object.assign(u, { t: 0, life: life * (0.5 + Math.random() * 0.9), r: r * (0.6 + 0.6 * Math.random()) }); u.v.randomDirection().multiplyScalar(speed * (0.35 + Math.random())); u.v.y += speed * 0.2; if (dir) u.v.addScaledVector(dir, speed * 0.7); trait(m, 1); }
}
// Un éclat à sa pointe quand il arme : on le voit venir sans qu'on te le dise
let nextBulle = 0; const bulles = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: '#c8fff4', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.userData = { t: 9 }; duo.add(m); return m; });
function bulle(p) { const m = bulles[nextBulle++ % bulles.length]; m.position.copy(p).add(V((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.3)); Object.assign(m.userData, { t: 0, r: 0.008 + 0.016 * Math.random(), p: Math.random() * 6, life: 0.7 + 0.7 * Math.random() }); m.visible = true; }
function monter(dt) { for (const m of bulles) if (m.visible) { const u = m.userData; if ((u.t += dt) > u.life) { m.visible = false; continue; } const q = u.t / u.life; m.position.y += (0.35 + 0.7 * q) * dt; m.position.x += Math.sin(u.t * 7 + u.p) * 0.12 * dt; m.scale.setScalar(u.r * Math.min(1, q * 6) * pres(m.position, 0.3, 1)); m.material.opacity = 0.42 * (1 - q); } }
/** L'acrobate : sa pirouette et son salto s'ajoutent à l'image, d'un bloc ; la simulation, elle, n'en sait rien. */
/** Au repos, les grandes armes se portent haut : c'est là qu'on les voit. */
const LEVE = { leila: 0.42 };
let saltoT = 0, tourT = 0, plieT = 0, plieS = 1, penche = 0, monte = 0, monteV = 0; const GIVRE = ['#ffffff', '#cfeeff', '#9ad8ff'], M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4();
let gravT = 0;
/** La cavalière tourne autour de toi : le duel reste droit dans la simulation, et tout le groupe pivote à l'image, l'œil avec lui. C'est le monde qui défile. */
const RM = new THREE.Matrix4(), RQ = new THREE.Quaternion();
function ronde(on) {
  if (!on) { duo.matrix.identity(); duo.matrixWorld.identity(); hero.root.updateMatrixWorld(true); foe.root.updateMatrixWorld(true); camera.position.copy(ronde.p); camera.quaternion.copy(ronde.q); camera.updateMatrixWorld(); return false; }
  const th = duel?.theta || 0; if (Math.abs(th) < 1e-4 || mode === 'menu' || mode === 'end') return false; const z = hero.root.position.z; (ronde.p ??= V()).copy(camera.position); (ronde.q ??= new THREE.Quaternion()).copy(camera.quaternion);
  duo.matrix.makeTranslation(0, 0, z).multiply(RM.makeRotationY(-th)).multiply(RM.makeTranslation(0, 0, -z)); duo.matrixWorldNeedsUpdate = true; camera.position.applyMatrix4(duo.matrix); camera.quaternion.premultiply(RQ.setFromRotationMatrix(duo.matrix)); camera.updateMatrixWorld(); return true;
}
/** Les jumelles : l'une se bat, l'autre attend au bord du tapis, sur son côté. Quand elles échangent, les deux sautent, et se croisent en l'air. */
const DUO = { z: 2.4, p: 1, dx: 0, dy: 0, dz: 0, ry: 0 }, coteDe = (m) => (m.o.jeu === 'mila' ? 1 : -1);
function place(m, k, p) { const e = k * k * (3 - 2 * k), y = p < 1 ? Math.sin(Math.PI * p) : 0; return [coteDe(m) * 1.62 * (1 - e), 0.42 * y, 0.62 * (1 - e), -coteDe(m) * 0.5 * (1 - e) + (p < 1 ? coteDe(m) * 0.5 * y : 0)]; }
function jumeler(dt, time, hail) {
  if (!twin) { DUO.dx = DUO.dy = DUO.dz = DUO.ry = 0; return; } const d = duel, on = d.echange > 0 && !hail, p = DUO.p = on ? 1 - d.echange / d.echangeD : 1, avant = on && d.echange > d.echangeD * 0.5, k = avant ? 1 - p : p, w = d.over && mode === 'fight' && lastTouch && overT > 0.36 ? lastTouch.me && !lastTouch.him ? 'perd' : lastTouch.him && !lastTouch.me ? 'gagne' : '' : '';
  [DUO.dx, DUO.dy, DUO.dz, DUO.ry] = place(foe, on ? k : 1, p); const [x, y, z, r] = place(twin, on ? 1 - k : 0, p); DUO.z = on ? d.him.z : ease(DUO.z, d.him.z, 5, dt); twin.root.visible = true;
  pose(twin, DUO.z, { lunge: 0, arm: 0, side: 0, stand: 1, free: true, acte: hail ? 'salut' : w || (on ? '' : 'repos') }, dt, time); twin.sword = null; twin.arms(time, dt); twin.root.position.x = hail ? x * 0.62 : x; twin.root.position.y = FLOOR + y; twin.root.position.z += z; twin.root.rotation.y = Math.PI + r; twin.root.updateMatrixWorld(true); twin.root.rotation.y = Math.PI; twin.root.position.z -= z; twin.root.matrixAutoUpdate = false;
}
function voltige() {
  const jx = twin && !reel && (Math.abs(DUO.dx) > 1e-3 || DUO.dy > 1e-3) && mode === 'fight'; const v = duel?.vrille || tourT, s = saltoT, pl = plieT ? Math.sin(Math.PI * plieT ** 0.7) * 0.34 * plieS : 0; const gx = foe.patins && foe.gl ? -foe.gl.x : 0; if (!v && !s && !pl && Math.abs(gx) < 0.002 && Math.abs(penche) < 0.004 && Math.abs(monte) < 0.002 && !jx || reel) return false; const r = foe.root, q = v * v * (3 - 2 * v), e = s * s * (3 - 2 * s); r.updateMatrix(); M1.copy(r.matrix);
  if (v) M1.premultiply(M0.makeTranslation(-r.position.x, 0, -r.position.z)).premultiply(M0.makeRotationY(-q * Math.PI * 2 * (duel?.volteS ?? 1))).premultiply(M0.makeTranslation(r.position.x, 0.07 * Math.sin(v * Math.PI), r.position.z));
  if (s) { const y = 0.98; M1.premultiply(M0.makeTranslation(0, -y, -r.position.z)).premultiply(M0.makeRotationX(e * Math.PI * 2)).premultiply(M0.makeTranslation(0, y + 0.62 * Math.sin(s * Math.PI), r.position.z)); }
  // Tout d'une pièce, autour de ses pieds : la patineuse se couche dans sa vitesse, le sage ploie comme un bambou, les fils soulèvent la marionnette
  if (pl || penche || monte || gx) M1.premultiply(M0.makeTranslation(0, -FLOOR, -r.position.z)).premultiply(M0.makeRotationX(-penche)).premultiply(M0.makeRotationZ(pl + monte * 0.7 * plieS + gx * 0.62)).premultiply(M0.makeTranslation(gx, FLOOR + Math.max(0, monte), r.position.z));
  if (jx) M1.premultiply(M0.makeTranslation(0, 0, -r.position.z)).premultiply(M0.makeRotationY(DUO.ry)).premultiply(M0.makeTranslation(DUO.dx, DUO.dy, r.position.z + DUO.dz));
  r.matrixAutoUpdate = false; r.matrix.copy(M1); r.updateMatrixWorld(true); return true;
}
const glint = (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 60); gr.addColorStop(0, '#fff'); gr.addColorStop(0.16, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; for (const a of [0, Math.PI / 2]) { x.save(); x.translate(64, 64); x.rotate(a); x.scale(1, 0.07); x.translate(-64, -64); x.fillRect(0, 0, 128, 128); x.restore(); } x.globalAlpha = 0.5; x.translate(64, 64); x.scale(0.35, 0.35); x.translate(-64, -64); x.fillRect(0, 0, 128, 128);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false })); m.visible = false; m.renderOrder = 8; m.userData.t = 9; duo.add(m); return m; })();
// Le fer contre le fer : une étoile brève, là où les lames se croisent vraiment
const star2 = new THREE.Sprite(glint.material.clone()); star2.visible = false; star2.renderOrder = 8; star2.userData = { t: 9, k: 1 }; duo.add(star2);
function flare(p, k = 1) { star2.visible = false; k *= 1 - 0.4 * near; star2.position.copy(p); Object.assign(star2.userData, { t: 0, k }); star2.material.rotation = Math.random() * 0.8; }
// Sillage : seule une lame rapide en laisse un
const TR = 12;
class Trail {
  constructor(f, color) {
    this.f = f; this.pts = []; const g = this.geo = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TR * 6), 3));
    for (let i = 0; i < TR - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx); this.c = new THREE.Color(color); this.k = 0;
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; duo.add(this.m);
  }
  update(dt) {
    const G = !!this.f.dagS, arme = G ? this.f.outil : this.f.weapon, w = G ? arme.matrixWorld : this.f.handR.matrixWorld; if (G !== this.G) { this.G = G; this.pts.length = 0; } const fo = !G && this.f.fouet, tip = fo ? tipOf(this.f) : V(0, 0, arme.L).applyMatrix4(w), mid = fo ? fo.point(0.8).applyMatrix4(this.f.root.matrixWorld) :  V(0, 0, arme.L * (G ? 0.6 : 0.8)).applyMatrix4(w), last = this.pts[0];
    const v = last && dt > 0 ? tip.distanceTo(last[0]) / dt : 0; if (v > 40) this.pts.length = 0;
    this.pts.unshift([tip, mid, clamp((v - 2.5) / 7, 0, 1)]); if (this.pts.length > TR) this.pts.pop();
    const p = this.geo.attributes.position, c = this.geo.attributes.color; let any = 0;
    for (let i = 0; i < TR; i++) { const [a, b, k] = this.pts[Math.min(i, this.pts.length - 1)], q = k * (1 - i / (TR - 1)) * 0.38; any += q; p.setXYZ(i * 2, a.x, a.y, a.z); p.setXYZ(i * 2 + 1, b.x, b.y, b.z); c.setXYZ(i * 2, this.c.r * q, this.c.g * q, this.c.b * q); c.setXYZ(i * 2 + 1, 0, 0, 0); }
    if (!G && this.f.fouet) any = 0; p.needsUpdate = c.needsUpdate = true; this.m.visible = any > 0.02 && this.f.root.visible;
  }
}
const trails = [new Trail(hero, '#7dffb0')]; let foeTrail = null;
// --- Interface -----------------------------------------------------------
let stickY = 0.6, tuto = null, slows = []; const slowmo = (...l) => { slows = l; };
function call(text, d = 1, qui = '') { if (tuto) return; const e = $('#call'); e.textContent = text; e.dataset.qui = qui; e.className = ''; e.style.setProperty('--d', d + 's'); void e.offsetWidth; e.className = 'on'; }
const hush = () => { $('#call').className = ''; };
/** Le duel en cours, noté à chaque touche : si le téléphone ferme la page, on le retrouve au même score. */
const noter = () => { if (duel.aLaMain) return; const { o, tournoi, bag, bottes } = bout; if (Math.max(...duel.score) < TOUCHES) store.set({ duel: { t: Date.now(), lui: rival.id, tournoi, legende: !!o.legende, moi: o.moi?.id, salle: o.salle, round: o.round, score: duel.score, stats: duel.stats, bag, bottes } }); }, effacer = () => { if (store.get().duel) store.set({ duel: null }); };
function reprendre() {
  const d = store.get().duel, f = d && (d.tournoi ? fencer : qui)(d.lui); if (!f || Date.now() - d.t > 18e5 || (d.tournoi && career.cup?.foe !== d.lui) || (d.moi && !qui(d.moi))) return effacer();
  start(f, { ...(d.tournoi && { tournoi: true }), ...(d.legende && { legende: true }), salle: d.salle, moi: d.moi ? qui(d.moi) : null, round: d.round, reprise: d });
}
const board = () => { noter(); world.score(rival.name, ...duel.score, rival.light); scores(); }, scores = () => [0, 1].forEach((i) => { const e = $('#s' + i), n = String(duel.score[i]); if (e.textContent === n) return; e.textContent = n; e.classList.remove('bump'); void e.offsetWidth; if (n !== '0') e.classList.add('bump'); });
const show = (id) => { for (const s of ['menu', 'end']) $('#' + s).hidden = s !== id; };
const timers = new Set(), after = (s, f) => { timers.add({ t: s, f }); };


// --- Déroulement ---------------------------------------------------------
/** La touche reste accrochée au corps : il recule, l'image recule avec lui. */
let plaie = null;
const accroche = (p, zone) => { const b = foe.bones[zone === 'main' || zone === 'bras' ? 3 : 1]; plaie = { b, l: b.worldToLocal(p.clone()) }; }, saignee = () => { const q = plaie.b.localToWorld(plaie.l.clone()), t = tipOf(hero); return t.distanceTo(q) < 0.22 ? t : q; };
bruit.sur = (n, k) => { if (document.hidden || mode === 'menu') return; if (n === 'rail') sfx.rail(k); else if (n === 'bambou') sfx.bambou(); else if (n === 'tonnerre') sfx.tonnerre(); else if (n === 'croise') { sfx.croise(); world.secoue(0.6); shake = Math.max(shake, 0.35); } else { sfx.stomp(); shake = Math.max(shake, 0.25); } };
let figeT = 0, eclair = 0, croiseT = 0, braise = 0, ooh = 0, kickX = 0, punch = 0, flash = null, veil = 0, alerte = 0, overT = 0;
const contact = V(); let duel = null, mode = 'menu', shake = 0, tape = [], reel = null, lastTouch = null, saluteT = 0, star = null;

/** Le temps se retient : sa pointe arrive, ou la tienne cherche le passage. */
const lent = () => !!duel && !duel.aLaMain && (duel.slowT > 0 || !!duel.lis?.on);
const tipOf = (f) => f.fouet && !f.dagS ? f.fouet.point(1).applyMatrix4(f.root.matrixWorld) : f.dagS ? V(0, 0, f.outil.L).applyMatrix4(f.outil.matrixWorld) : V(0, 0, f.weapon.L - 0.005 - (f.bow?.[1] || 0)).applyMatrix4(f.handR.matrixWorld);
const spot = (p) => V(-p[0], p[1] + FLOOR, p[2]);         // un point de la simulation, dans la scène
/** Le choc des lames, à l'endroit et à la force où il a vraiment lieu. */
function clang({ p, k, line, la, lb }) {
  const f = clamp((k - 1) / 7, 0, 1), q = spot(p), mou = ['fouet', 'baton'].includes(sfx.arme); burst(q, mou ? 1 + Math.round(3 * f) : 3 + Math.round(16 * f), 0.0028 + 0.002 * f, 1.6 + 3.2 * f, 0.18 + 0.16 * f);
  contact.copy(q); if (f > 0.35 && !mou) flare(q, 0.35 + 0.6 * f);
  sfx.clash(line, 0.25 + 1.1 * f, Math.min(5, duel.phrase)); if (duel.phrase > 3 && duel.phrase !== ooh) { ooh = duel.phrase; if (ooh % 2 === 0) sfx.ooh(Math.min(1.6, ooh / 5)); } buzz(f > 0.45 ? [14, 14, 26] : 8 + 14 * f);
  shake = Math.max(shake, 0.75 * f); kickX = line * 0.12 * f * (la > lb ? 1 : -1); punch = Math.max(punch, 0.4 * f);
  hero.springs.yaw.v -= line * k * la * 1.1; foe.springs.yaw.v -= line * k * lb * 1.1; foe.springs.lean.v -= k * lb * 0.35;
}
/** Un conseil, jamais deux fois de suite, et trois fois au plus par partie. */
const dits = {}; function conseil(k, t) { const d = dits[k] ||= { n: 0, t: -99 }, m = performance.now() / 1000; if (d.n > 2 || m - d.t < 8) return; d.n++; d.t = m; info(t); after(1.8, () => { if ($('#info').textContent === t) info(''); }); }
/** Les essais ont leurs propres mots, et presque pas : ce sont les lames qui parlent. */
let presseT = 0;
const carnet = new Carnet();
function essais(type, x) {
  carnet.fait(type, ...(type === 'touch' ? [x.me ? 1 : 0, x.him ? 1 : 0, duel.reason || '', duel.him.choc || 0] : type === 'missed' ? [duel.reason || ''] : []));
  if (type === 'temps') { sfx.fige(x.on); if (x.on) buzz([14, 22, 10, 26, 8]); if (!x.on) { punch = Math.max(punch, 1); shake = Math.max(shake, 0.7); eclair = 1; } }
  else if (type === 'scrape') { const f = clamp(0.2 + x.k / 8, 0.2, 1); sfx.scrape(f); burst(spot(x.p), 1, 0.0025, 1.5, 0.18); shake = Math.max(shake, 0.1); if (time - presseT > 0.09) { presseT = time; buzz(4); } }
  else if (type === 'ecarte') { sfx.clash(x.line, 1.2, 3); sfx.whoosh(0.3); punch = Math.max(punch, 0.7); shake = Math.max(shake, 0.6); buzz([18, 14, 34]); foe.springs.yaw.v -= x.line * 8; foe.springs.lean.v -= 3; hero.springs.yaw.v -= x.line * 3; }
  else if (type === 'arme') { sfx.whoosh(0.12); sfx.step(1.3); foe.springs.yaw.v += x.line * 5; glint.userData.t = 0; }
  else if (type === 'derobe') { sfx.whoosh(0.2); foe.springs.sink.v -= 0.8; }
  else if (type === 'bond') { sfx.stomp(); sfx.whoosh(0.4); buzz([10, 8, 20]); punch = Math.max(punch, 0.5); hero.springs.lean.v += 3; }
  else if (type === 'trait') { sfx.whoosh(0.45); hero.springs.yaw.v -= x.x * 7; hero.springs.tilt.v += x.x * 4; }
  else if (type === 'tot') { sfx.whoosh(0.2); hero.springs.yaw.v += 3; }
  else if (type === 'foeShort') { sfx.whoosh(0.3); foe.springs.lean.v += 4; }
  else if (type === 'parade') { if (x.late) sfx.tranche(); flare(contact, x.late ? 1.5 : 1.05); foe.springs.sink.v -= 0.9; foe.springs.nod.v += 3; foe.springs.yaw.v -= x.line * 9; hero.springs.yaw.v += x.line * 3; kickX = x.line * 0.07; punch = 0.8; shake = Math.max(shake, 0.6); buzz(x.late ? [24, 12, 44] : [18, 12, 30]); }
  else if (type === 'parried') { shake = Math.max(shake, 0.7); buzz([22, 18, 34]); hero.springs.lean.v -= 3; hero.springs.yaw.v -= x.line * 6; foe.springs.yaw.v += x.line * 2; if (x.bat) { sfx.clash(x.line, 1.2, 3); } if (duel.me.ferme && duel.him.sait0) conseil('lu', 'Ta riposte était attendue : change de côté.'); }
  else return false; return true;
}
function events(type, x = {}) {
  if (duel?.aLaMain && essais(type, x)) return;
  if (type === 'clash') clang(x);
  else if (type === 'scrape') { const f = clamp(x.k / 8, 0.15, 1); sfx.scrape(f); if (Math.random() < 0.6) burst(spot(x.p), 1, 0.0025, 1.4, 0.16); }
  else if (type === 'garde') { sfx.garde(x.line, 0); buzz(6); hero.springs.yaw.v -= x.line * 2.4; hero.springs.tilt.v += x.line * 1.8; hero.springs.sink.v -= 0.7; }
  else if (type === 'lien') { sfx.lien(); buzz([12, 20, 12]); punch = Math.max(punch, 0.3); }
  else if (type === 'frotte') { sfx.scrape(clamp(0.2 + x.k * 0.4, 0.2, 1)); burst(spot(x.p), 1 + Math.round(x.k * 2), 0.0028, 1.7, 0.2); buzz(5); shake = Math.max(shake, 0.12 + 0.1 * x.k); }
  else if (type === 'pousse') { sfx.stomp(); buzz(22); foe.springs.lean.v += 3.2; shake = Math.max(shake, 0.4); }
  else if (type === 'feinte') { if (duel.don === 'zephyrin') { sfx.tambourin(); foe.springs.hop.v += 0.5; foe.springs.tilt.v += (Math.random() - 0.5) * 9; } sfx.file(0.5); sfx.step(1.2); foe.springs.lean.v -= 1; }
  else if (type === 'delie') { const w = x.how; if (w === 'rompu' || w === 'lache') { sfx.whoosh(0.15); return; } const mine = w === 'gagne' || w === 'derobe'; sfx.clash(x.line, 1.3, 3); sfx.whoosh(0.3); punch = Math.max(punch, mine ? 0.9 : 0.3); shake = Math.max(shake, 0.7); buzz(mine ? [20, 20, 40] : 30);
    if (w === 'derobe') foe.springs.lean.v += 5; else if (mine) { foe.springs.lean.v -= 4; foe.springs.yaw.v -= x.line * 9; } else hero.springs.lean.v -= 3; if (mine) call(w === 'gagne' ? 'Ouvert !' : 'Dans le vide !', 0.6); }
  else if (type === 'lunge') { sfx.stomp(); sfx.whoosh(0.25); buzz(12); info(''); }
  else if (type === 'dash' || type === 'foeDash') { const f = type === 'dash' ? hero : foe; if (f === foe && duel.don === 'hojin' && x.dir < 0) { plieT = 0.001; plieS = Math.random() < 0.5 ? 1 : -1; sfx.bambou(); } f.leap(x.dir); sfx.whoosh(type === 'dash' ? 0.2 : 0.1); sfx.step(1.3); after(0.2, () => sfx.step(1.6)); if (type === 'dash') buzz(x.esquive ? [16, 30, 16] : 10); if (x.esquive) nearT = 0.3; }
  else if (type === 'rompt') { sfx.step(1.5); hero.springs.sink.v -= 0.8; hero.springs.lean.v -= 1.2; }
  else if (type === 'prepare') { sfx.whoosh(0.06); sfx.step(1.4); if (duel.don !== 'devika' || duel.him.gauche) sfx.arma(); if (!['fouet', 'massue', 'baton'].includes(sfx.arme)) glint.userData.t = 0; }
  else if (type === 'foeLunge') { sfx.stomp(); sfx.file(); buzz(14); }
  else if (type === 'faux') { buzz(40); sfx.whoosh(0.12); shake = Math.max(shake, 0.25); }
  else if (type === 'slow') { sfx.time(x.on); $('#c').classList.toggle('slow', x.on); if (x.on) buzz([10, 60, 10]); else punch = Math.max(punch, 0.5); }
  else if (type === 'baisse') { sfx.open(); buzz(8); foe.springs.sink.v += 0.7; foe.springs.lean.v -= 0.8; }
  else if (type === 'ferme') { if (!['fouet', 'massue', 'baton'].includes(sfx.arme)) sfx.garde(1, 0); }
  else if (type === 'pique') { sfx.whoosh(0.35); punch = Math.max(punch, 0.6); hero.springs.lean.v += 4; }
  else if (type === 'repris') call(duel.him.tard ? 'Un peu tard' : 'Il se referme', 0.5);
  else if (type === 'martele') conseil('tape', 'Une tape à la fois : attends ton moment.');
  else if (type === 'agite') conseil('main', 'Ta lame s’agite : un seul geste, le bon.');
  else if (type === 'missed') { if (!x.parried) call('Trop court', 0.5); }
  else if (type === 'change' || type === 'degage' || type === 'evade') { sfx.whoosh(0.25); if (type === 'change') { glint.userData.t = -0.1; foe.springs.yaw.v += x.line * 1.5; } if (type === 'degage') { buzz(12); punch = 0.4; hero.springs.yaw.v -= x.line * 3; } }
  else if (type === 'parade') { call(x.late ? 'Parade éclair !' : 'Parade !', 0.6); if (x.late) sfx.tranche(); else sfx.open(); slowmo([0.075, 0.04]); flare(contact, x.late ? 1.5 : 1.1); hero.springs.sink.v -= 1.1; foe.springs.sink.v -= 0.9; foe.springs.nod.v += 3; kickX = x.line * 0.07; punch = Math.max(punch, x.late ? 0.9 : 0.6); foe.springs.lean.v += 2.4; foe.springs.yaw.v -= x.line * 5; hero.springs.yaw.v -= x.line * 3.2; hero.springs.lean.v -= 1.6; }
  else if (type === 'parried') { if (x?.dague) return; call('Paré', 0.5); shake = Math.max(shake, 0.7); buzz([22, 18, 34]); punch = Math.max(punch, 0.5); hero.springs.lean.v -= 3.4; hero.springs.yaw.v -= x.line * 6; foe.springs.lean.v += 1.8; foe.springs.yaw.v += x.line * 2; const n = store.get().fermee || 0; if (n < 3) { store.set({ fermee: n + 1 }); info('Il a paré. Regarde où va sa lame, passe de l’autre côté.'); after(1.8, () => info('')); } }
  else if (type === 'foeShort') { call('Esquivé !', 0.6); sfx.open(); slowmo([0.12, 0.12]); }
  else if (type === 'don') don(x);
  else if (type === 'touch') touched(x);
}

const BRAISES = ['#fff0c0', '#ffb04a', '#ff6a2a'], NEIGE = ['#ffffff', '#e4f0ff', '#bcd4f4'], SABLE = ['#ffe0a8', '#e0ac68', '#fff0cc'], VERRE = ['#ffe9a8', '#8ec4ff', '#ff9a8a'];
/** L'armure de lumière du paladin : une rosace de vitrail qui flotte devant lui, éclat par éclat. Brisée, chaque morceau s'en va de son côté. */
const rosace = (() => {
  const P = [], C = [], K = [], N = 16, R = [0.0, 0.13, 0.25, 0.4, 0.53, 0.6], pt = (r, a) => [r * Math.sin(a), r * Math.cos(a), 0.16 * (0.36 - r * r)];
  for (let i = 1; i < R.length; i++) { const n = i < 3 ? 8 : N; for (let j = 0; j < n; j++) { const a0 = j / n * Math.PI * 2, a1 = (j + 1) / n * Math.PI * 2, m = pt((R[i - 1] + R[i]) / 2, (a0 + a1) / 2), rnd = Math.sin(i * 91.7 + j * 47.3) * 43758.5 % 1, S = i < 3 ? 6 : 4; for (let s = 0; s < S; s++) { const b0 = a0 + (a1 - a0) * s / S, b1 = a0 + (a1 - a0) * (s + 1) / S, q = [pt(R[i - 1], b0), pt(R[i], b0), pt(R[i], b1), pt(R[i - 1], b1)]; for (const v of [0, 1, 2, 0, 2, 3]) { P.push(...q[v]); C.push(...m); K.push(Math.abs(rnd)); } } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('c', new THREE.Float32BufferAttribute(C, 3)); geo.setAttribute('k', new THREE.Float32BufferAttribute(K, 1));
  const U = { uT: { value: 0 }, uK: { value: 0 }, uB: { value: 0 }, uP: { value: new THREE.Vector2() }, uN: { value: 1 } }, m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec3 c;attribute float k;uniform float uB,uN,uT;uniform vec2 uP;varying vec2 q;varying float vk,vr;
      mat3 tourne(vec3 a,float s){float co=cos(s),si=sin(s),o=1.-co;return mat3(o*a.x*a.x+co,o*a.x*a.y+a.z*si,o*a.x*a.z-a.y*si,o*a.x*a.y-a.z*si,o*a.y*a.y+co,o*a.y*a.z+a.x*si,o*a.x*a.z+a.y*si,o*a.y*a.z-a.x*si,o*a.z*a.z+co);}
      void main(){q=position.xy;vk=k;vec3 p=position;float r=length(c.xy);float n=smoothstep(r*1.1,r*1.1+.35,uN*1.05);p=c+(p-c)*n;p*=mix(.86,1.,n);
      float d=length(c.xy-uP),b=max(0.,uB-d*.12);vec3 ax=normalize(vec3(sin(k*40.),cos(k*23.),sin(k*71.)+.2));p=c+tourne(ax,b*(5.+9.*k))*(p-c)*(1.-.5*min(1.,b));vec2 o=normalize(c.xy-uP+vec2(.001));p+=vec3(o*(.5+1.1*k),.35-1.2*k)*b*(1.4-.45*b);p.y-=1.7*b*b;
      vr=1.-smoothstep(.25,.85,b);vr*=n;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uT,uK,uB;varying vec2 q;varying float vk,vr;
      void main(){float r=length(q),a=atan(q.x,q.y),n=r<.25?8.:16.;float s=abs(fract(a/6.2832*n)-.5)*2.;
      float w=fwidth(r)*1.1+.0035;float pl=0.;for(int i=0;i<4;i++){float R=i==0?.13:i==1?.25:i==2?.4:.53;pl=max(pl,1.-smoothstep(0.,w,abs(r-R)));}pl=max(pl,1.-smoothstep(0.,w*1.3,abs(r-.594)));
      float ray=1.-smoothstep(0.,w*1.1,(1.-s)*r*3.1416/n);pl=max(pl,ray*step(.045,r));
      float pet=r<.4?length(vec2((s)*r*3.1416/n,(r-.325)*.62))-.034:length(vec2(s*r*3.1416/n,r-.465))-.034;if(r<.25)pet=length(vec2(s*r*3.1416/n,(r-.19)*.8))-.03;float arc=(1.-smoothstep(0.,w,abs(pet)))*step(.13,r)*step(r,.53);
      vec3 or=vec3(1.,.8,.42),bl=vec3(.24,.5,1.),ro=vec3(1.,.26,.22),ve=vec3(.2,.85,.65);vec3 t=r<.13?or:r<.25?mix(ro,or,step(0.,pet)):r<.4?mix(bl,ro*.7,step(0.,pet)):r<.53?mix(or,bl,step(0.,pet)):mix(ve,bl,step(.5,fract(a/6.2832*8.)));
      float so=.75+.25*sin(uT*1.7+vk*20.)+.35*pow(max(0.,sin(a+uT*.55)),10.);float hal=smoothstep(.6,.0,r);
      vec3 c=t*.2*so+or*(pl*.72+arc*.4)*(.8+.4*so)+or*exp(-r*r*90.)*.5;float d=1.+2.2*exp(-max(0.,uB)*5.)*step(.0001,uB);gl_FragColor=vec4(c*uK*vr*d*(.55+.45*smoothstep(0.,.6,r)),1.);}` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.rotation.y = Math.PI; duo.add(m);
  return { m, casse(p) { U.uB.value = 0.0002; U.uP.value.set(clamp(-(p.x), -0.5, 0.5), clamp(p.y - m.position.y, -0.5, 0.5)); }, nait() { U.uB.value = 0; U.uN.value = 0; },
    va(dt, t, on) { const vif = !!on && (duel.egide || U.uB.value > 0); m.visible = vif && U.uB.value < 1.1; if (!vif) { U.uB.value = 0; U.uK.value = 0; return; } U.uT.value = t; U.uN.value = Math.min(1.4, U.uN.value + dt * 1.6); if (U.uB.value > 0) { U.uB.value += dt * 1.35; if (duel.egide) U.uB.value = 0; } U.uK.value = ease(U.uK.value, duel.over ? 0 : mode === 'salute' || mode === 'end' || mode === 'replay' ? 0 : near > 0.3 ? 0.3 : U.uN.value < 1.4 ? 0.95 : duel.him.state === 'pray' ? 0.8 : 0.46, 5, dt); if (!(U.uB.value > 0)) m.position.set(0, FLOOR + 1.16 + 0.012 * Math.sin(t * 1.3), foe.root.position.z - 0.62 - 0.35 * foe.lunge); m.scale.setScalar(1 + 0.01 * Math.sin(t * 2.1)); } };
})();
/** Ce qui rend une légende unique se voit et s'entend, un instant avant de se jouer. */
let mot = '', vuDuo = false; const OR = ['#fff4d0', '#ffd070', '#ff9a3a'];
function don(x) {
  if (x.fixe !== undefined) { foe.pep = x.fixe ? 0 : 1.7; if (x.fixe) { sfx.heart(); buzz(8); } return; }
  if (x.debut) {
    foe.pep = x.don === 'champion' ? 1.7 : foe.pep0;
    if (x.maitre) { world.teinte(x.maitre.light); mot = x.maitre.titre; foe.springs.hop.v += 0.4; sfx.time(true); after(0.25, () => sfx.time(false)); }
    else if (x.rage) { world.teinte('#ff5a2a'); mot = 'Rage !'; foe.springs.hop.v += 1.2; foe.springs.lean.v += 4; sfx.stomp(); shake = Math.max(shake, 0.6); world.cheer(1, 1.4); } else if (x.don === 'viking') world.teinte();
    if (x.cran) { world.cheer(1, 0.6 + 0.35 * x.cran); sfx.crowd(0.5 + 0.2 * x.cran); if (!x.maitre) mot = x.cran > 2 ? 'L’arène gronde' : ''; }
  } else if (x.nuit !== undefined) { world.eclipse(x.nuit ? 0 : 1); if (x.nuit) { sfx.heart(); buzz([10, 40, 10]); } else sfx.spot(); }
  else if (x.lueur) { glint.userData.t = -0.12; sfx.glint(); buzz(8); }
  else if (x.tire) { sfx.bell(); }
  else if (x.deux) { sfx.whoosh(0.3); glint.userData.t = 0; }
  else if (x.temps) { foe.springs.hop.v += x.temps === 1 ? 0.55 : 0.28; foe.springs.yaw.v += x.temps === 2 ? 1.6 : x.temps === 3 ? -1.6 : 0; sfx.valse(x.temps); }
  else if (x.entend) { foe.springs.tilt.v += 5; foe.springs.nod.v -= 2; sfx.cloche(); buzz(10); }
  else if (x.retient) { foe.springs.hop.v += 0.5; foe.springs.tilt.v += 3; sfx.scratch(); }
  else if (x.part) { sfx.whoosh(0.3); }
  else if (x.reflet) { glint.userData.t = -0.05; sfx.miroir(0.6); }
  else if (x.eclat) { glint.userData.t = -0.1; foe.springs.yaw.v += x.eclat * 2; if (x.don === 'zephyrin') sfx.cymbale(); else sfx.miroir(1); buzz(8); }
  else if (x.crisse) { sfx.crisse(); buzz(7); world.secoue(0.35); }
  else if (x.secousse) { sfx.attelage(); buzz([18, 30, 12]); world.secoue(1); shake = Math.max(shake, 0.85); punch = Math.max(punch, 0.25); for (const f of [hero, foe]) { f.springs.hop.v += 0.8; f.springs.sink.v += 0.9; f.springs.tilt.v += (Math.random() - 0.5) * 3; } glint.userData.t = 0; }
  else if (x.flot) { sfx.bulles(x.flot); foe.springs.tilt.v += x.flot % 2 ? 2.4 : -2.4; foe.springs.hop.v += 0.25; for (let i = 0; i < 3 + 3 * x.flot; i++) bulle(tipOf(foe)); }
  else if (x.chaud !== undefined) { if (x.chaud) { sfx.enclume(x.chaud); burst(tipOf(foe), 5 + 5 * x.chaud, 0.0034, 2.4, 0.4); } else { sfx.trempe(); foe.springs.nod.v += 3; } }
  else if (x.blanc) { sfx.enclume(4); sfx.heart(); buzz([10, 40, 10]); glint.userData.t = -0.05; }
  else if (x.brule) { sfx.trempe(); sfx.stomp(); hero.springs.lean.v -= 5; hero.springs.sink.v += 1.4; shake = Math.max(shake, 0.7); buzz(40); burst(contact, 20, 0.004, 3.4, 0.4); call('Trop chaud !', 0.55); }
  else if (x.vrille) { sfx.roulement(); foe.springs.hop.v += 0.5; buzz(7); }
  else if (x.salto) { saltoT = 0.001; sfx.whoosh(0.16); after(0.36, () => sfx.tambourin()); }
  else if (x.elan) { if (foe.gl) foe.gl.ph = Math.PI * 0.95; sfx.patin(1.1); buzz(7); }
  else if (x.pousse) { sfx.patin(0.8); burst(V(0, FLOOR + 0.03, foe.root.position.z - 0.3), 7, 0.0026, 1.3, 0.3, V(0, 0.2, -0.5), GIVRE); }
  else if (x.freine) { sfx.freine(); if (foe.gl) foe.gl.arret = 1; for (const q of [-0.16, 0.16]) burst(V(q, FLOOR + 0.03, foe.root.position.z - 0.35), 15, 0.0036, 2.5, 0.46, V(q * 2, 0.7, -0.7), GIVRE); buzz([8, 20, 8]); }
  else if (x.suspend) { sfx.silence(); foe.pep = 0; buzz(9); }
  else if (x.pleut) { sfx.goutte(); buzz(6); }
  else if (x.fils || x.pantin) { sfx[x.fils ? 'fils' : 'bois'](); plieS = Math.random() < 0.5 ? 1 : -1; monteV += 1.7; foe.springs.nod.v += 3; foe.springs.tilt.v += plieS * 4; if (x.fils) buzz(8); }
  else if (x.eblouit) { sfx.lentille(); if (Math.random() < 0.3) sfx.corne(); buzz(7); }
  else if (x.arme) { if (x.arme === 'haut') { sfx.effort(); foe.springs.lean.v -= 2.4; foe.springs.hop.v += 0.35; buzz([8, 40, 8]); } else { sfx.fauche(); foe.springs.sink.v -= 1.2; buzz(10); } glint.userData.t = -0.05; }
  else if (x.fiche) { const p = spot(x.p); jeu.choc = time; sfx.terre(); buzz([50, 20, 20]); shake = Math.max(shake, 1.7); punch = Math.max(punch, 0.7); burst(p, 34, 0.0048, 3, 0.6, V(0, 1.1, 0), NEIGE); burst(p, 14, 0.0034, 4.4, 0.42, V(0, 0.6, -0.5), NEIGE); hero.springs.hop.v += 0.7; foe.springs.nod.v += 5; foe.springs.sink.v -= 1.6; }
  else if (x.arrache) { sfx.whoosh(0.16); foe.springs.hop.v += 0.5; foe.springs.lean.v -= 2.2; burst(V(0, FLOOR + 0.05, foe.root.position.z - 0.8), 9, 0.0034, 1.8, 0.4, V(0, 1, 0), x.don === 'torvald' ? NEIGE : undefined); }
  else if (x.frappe) { sfx.terre(0.7); shake = Math.max(shake, 1); buzz(30); burst(V(0, FLOOR + 0.04, foe.root.position.z - 1.1), 20, 0.0038, 3, 0.4, V(0, 0.8, 0)); }
  else if (x.lourd) { sfx.stomp(); shake = Math.max(shake, 0.8); buzz(35); hero.springs.lean.v -= 4.5; hero.springs.sink.v -= 1.5; info(x.don === 'mei' ? 'Bien tenu. En entrant dans sa garde, tu l’ouvrirais.' : 'Bien tenu. En reculant, tu l’ouvrirais.'); after(1.7, () => info('')); }
  else if (x.volte) { if (x.volte > 1) { sfx.sable(0.9); foe.springs.hop.v += 0.35; } else sfx.sable(0.5); foe.springs.tilt.v += x.cote * 3; for (let i = 0; i < 2; i++) burst(V((i - 0.5) * 0.3, FLOOR + 0.03, foe.root.position.z), 8, 0.003, 1.6, 0.5, V(-x.cote * 0.9, 0.5, 0), SABLE); glint.userData.t = -0.04; }
  else if (x.brise) { const p = spot(x.p); sfx.vitrail(); rosace.casse(p); if (x.tour) call('Armure brisée !', 0.7); punch = Math.max(punch, 1); shake = Math.max(shake, 1.1); buzz([40, 20, 30]); slowmo([0.06, 0.08], [0.45, 0.18]); flare(p, 1.3); burst(p, 18, 0.0036, 3, 0.5, V(0, 0.2, -0.6), VERRE); world.cheer(0, 0.7); }
  else if (x.prie) { sfx.choeur(); buzz(8); foe.springs.sink.v -= 1.4; }
  else if (x.egide) { sfx.choeur(0.7, 1); rosace.nait(); buzz([10, 30, 10]); glint.userData.t = -0.05; }
  // La dague : elle prend ta lame ; ou elle s'écarte, et c'est le moment
  else if (x.croise) { croiseT = 0.17; sfx.dague(); after(0.09, () => { if (duel?.don !== 'triana') return; const p = V(0, 0, 0.36).applyMatrix4(foe.weapon.matrixWorld); burst(p, 9, 0.003, 2.2, 0.3); flare(p, 0.5); }); buzz(12); }
  else if (x.tcha) { const vite = x.tcha > 1; sfx.whoosh(vite ? 0.3 : 0.2); if (vite) sfx.canne(); if (x.dague) { sfx.glint(); glint.userData.t = vite ? 0 : -0.06; } foe.springs.yaw.v += x.cote * -2.4; foe.springs.tilt.v += x.cote * 1.4; foe.springs.sink.v -= vite ? 0.9 : 0.7; if (vite) foe.springs.hop.v += 0.22; buzz(9); }
  else if (x.chasse) { const p = spot(x.p); sfx.dague(); burst(p, 12, 0.0032, 2.6, 0.35); flare(p, 0.7); shake = Math.max(shake, 0.4); buzz(16); }
  else if (x.piege) { const p = spot(x.p); sfx.dague(); burst(p, 16, 0.0036, 3, 0.4); flare(p, 0.9); shake = Math.max(shake, 0.9); buzz([25, 20, 12]); hero.springs.yaw.v += 3; foe.springs.lean.v += 2.4; call('Prise !', 0.6); info('Sa dague était devant. Attends qu’elle l’écarte.'); after(1.8, () => info('')); }
  else if (x.ecarte) { sfx.glint(); foe.springs.yaw.v -= 1.4; }
  // Le bâton de feu : un bout, puis l'autre
  else if (x.bout) { foe.vireS = x.cote; if (x.bout > 1) foe.vire = 0.001; sfx.feu(x.bout > 1 ? 1 : 0.7); foe.springs.yaw.v += x.cote * 1.6; if (x.bout === 1) foe.springs.sink.v -= 0.8; for (const f of foe.weapon.feux || []) burst(at0.setFromMatrixPosition(f.matrixWorld).clone(), 5, 0.0028, 1.5, 0.45, V(0, 0.7, 0), BRAISES); buzz(7); }
  // La canne : trois petits bruits, et l'on sait tout
  else if (x.degaine) { sfx.degaine(); glint.userData.t = -0.06; foe.springs.nod.v += 1.6; buzz(9); }
  else if (x.clic) { sfx.clic(); foe.springs.nod.v += 1.2; }
  else if (x.range) sfx.rengaine(x.range);
  else if (x.toc) { if (mode === 'fight') sfx.canne(); }
  // La faux : elle se lève, elle passe derrière ta lame, elle tire
  else if (x.croc) { sfx.fauche(); foe.springs.sink.v -= 1; foe.springs.yaw.v -= x.croc * 1.8; glint.userData.t = -0.05; buzz(10); }
  else if (x.croche) { x.don === 'devika' ? sfx.enroule() : sfx.crochet(); jeu.choc = time; shake = Math.max(shake, 0.9); buzz([30, 20, 50]); hero.springs.lean.v += 3.5; foe.springs.lean.v -= 3; burst(contact, 12, 0.0034, 2.6, 0.36); }
  else if (x.libre) { sfx.whoosh(0.2); sfx.glint(); jeu.choc = time; hero.springs.lean.v -= 3; foe.springs.lean.v += 4; foe.springs.tilt.v += 3; call('Dégagé !', 0.6); world.cheer(0, 0.7); buzz(16); burst(contact, 14, 0.0034, 3, 0.4); }
  else if (x.moisson) { sfx.stomp(); jeu.choc = time; shake = Math.max(shake, 0.8); buzz(40); hero.springs.lean.v += 5; info(x.don === 'devika' ? 'Quand le fouet te tient, glisse de l’autre côté.' : 'Quand elle te tire, glisse de l’autre côté.'); after(1.8, () => info('')); }
  else if (x.fauchee) { sfx.fauche(); foe.springs.yaw.v -= x.fauchee * 1.6; }
  // Les jumelles : la boîte à musique, le saut, et l'autre est là
  else if (x.echange) { sfx.boite(x.cote > 0 ? 0 : 1); sfx.whoosh(0.12); foe.springs.sink.v -= 1; buzz([8, 30, 8]); if (!vuDuo) { vuDuo = true; info('Elles changent : elle frappera du côté d’où elle saute.'); after(2, () => info('')); } }
  else if (x.voici !== undefined) { if (!twin) return; const out = foe; foe = twin; twin = out; twin.root.matrixAutoUpdate = foe.root.matrixAutoUpdate = true; twin.sword = null; twin.winT = 0; foe.glide = foe.kick = foe.fly = 0; foe.gz = twin.gz; foe.relay(); if (foeTrail) { foeTrail.f = foe; foeTrail.pts.length = 0; } plaie = null; after(0.16, () => { sfx.stomp(); foe.springs.sink.v -= 1.8; glint.userData.t = 0; }); }
  // Le fouet
  else if (x.large) foe.springs.sink.v -= 0.6;
  else if (x.sol) { cuir.sol = 0.34; cuir.solS = Math.random() < 0.5 ? 1 : -1; sfx.vole(0.8); after(0.2, () => { if (duel?.don !== 'devika') return; sfx.fouet(0.6); const p = foe.root.localToWorld(V(cuir.solS * 0.5, 0.03, 1.05)); burst(p, 9, 0.003, 1.6, 0.35, V(0, 0.8, 0), OR); shake = Math.max(shake, 0.3); buzz(12); }); foe.springs.sink.v -= 1.2; foe.springs.yaw.v += 2; }
  else if (x.entre) { sfx.traine(); buzz(7); }
  else if (x.serre) { sfx.vole(1); foe.springs.yaw.v += 2; }
  else if (x.lasso) { for (const [t, k] of [[0, 0.7], [0.22, 0.9], [0.4, 1.1]]) after(t, () => { if (duel?.him.coupe === 'croc') sfx.vole(k); }); foe.springs.sink.v -= 1; buzz([8, 40, 8]); }
  else if (x.claque) { foe.springs.yaw.v += x.cote * 2.6; foe.springs.sink.v -= 0.8; sfx.vole(0.9); buzz(9); }
  else if (x.couteau) { foe.springs.yaw.v += x.cote * -2.4; foe.springs.sink.v -= 0.9; sfx.degaine(); glint.userData.t = -0.04; buzz(9); }
  else if (x.balaye) { const p = spot(x.p); cuir.tire = 0.42; cuir.solS = x.balaye; sfx.enroule(); burst(p, 8, 0.003, 2, 0.35, V(0, 0, 0), OR); shake = Math.max(shake, 0.9); buzz([25, 20, 40]); hero.springs.yaw.v -= x.balaye * 5; hero.springs.lean.v += 3; foe.springs.lean.v -= 2.5; call('Pris au fouet !', 0.6); info('Son fouet tournait. Entre quand il retombe.'); after(1.8, () => info('')); }
  // L'aspis : elle épaule, elle cogne, et tout le bronze sonne
  else if (x.epaule) { sfx.effort(); foe.springs.sink.v -= 1.4; foe.springs.lean.v -= 1.6; buzz([8, 40, 8]); }
  else if (x.gong || x.bouscule) { const p = spot(x.p); sfx.gong(); sfx.stomp(); burst(p, x.gong ? 24 : 14, 0.004, 3.4, 0.42, V(0, 0.3, -1.2), OR); flare(p, x.gong ? 1.2 : 0.8); shake = Math.max(shake, 1.2); punch = Math.max(punch, 0.5); buzz([45, 20, 20]); hero.springs.lean.v -= 6; hero.springs.sink.v -= 1.6; hero.springs.nod.v -= 3; foe.springs.lean.v += 3; call(x.gong ? 'Sur le bronze !' : 'Bousculé !', 0.6); info(x.gong ? 'Son bouclier est fermé. Laisse-la frapper, et pare.' : 'Quand elle épaule, recule.'); after(1.8, () => info('')); }
  else if (x.emporte) { foe.springs.lean.v += 5; foe.springs.yaw.v += 5; sfx.step(1.6); }
  // Le colosse : la jambe monte, la terre tremble, et tu glisses
  else if (x.leve) { sfx.taiko(0.45); foe.springs.nod.v -= 1; }
  else if (x.terre) { jeu.choc = time; sfx.terre(); sfx.taiko(); buzz([60, 20, 30]); shake = Math.max(shake, 1.9); punch = Math.max(punch, 0.7); const z = foe.root.position.z; for (const s of [-1, 1]) burst(V(s * 0.42, FLOOR + 0.04, z - 0.1), 18, 0.0046, 3, 0.6, V(s * 0.6, 1, -0.5), NEIGE); hero.springs.hop.v += 0.9; hero.springs.lean.v -= 4; info('Frappe pendant que sa jambe est en l’air.'); after(1.6, () => info('')); }
  else if (x.glisse) { sfx.taiko(0.6); hero.springs.lean.v -= 3.4; hero.springs.sink.v -= 1.2; shake = Math.max(shake, 0.7); buzz(30); burst(V(0, FLOOR + 0.03, hero.root.position.z + 0.2), 12, 0.0036, 2, 0.45, V(0, 0.7, -0.4), NEIGE); }
  else if (x.connu) { call('Déjà vu', 0.5); sfx.glint(); }
}
let lastWin = null;
const ROSTER = [...FOES, ...CAST.filter((f) => !FOES.includes(f)), ...BOSS];
let slide = 0, bout = null;
function touched(x) {
  lastTouch = x; plaie = null; overT = 0; for (const f of [hero, foe]) { f.win = f === lastWin?.[0] ? (lastWin[1] + 1 + Math.floor(Math.random() * 2)) % 3 : Math.floor(Math.random() * 3); f.winT = 0; } if (x.me !== x.him) { const f = x.me ? hero : foe; lastWin = [f, f.win]; } world.lamp(x.me, x.him); const out = duel.reason === 'sortie';
  if (!out) {
    for (const t of x.hits) {                               // le choc part de la pointe, là où elle s'est plantée
      const mine = !t.who, b = mine ? foe : hero, p = spot(t.p), k = clamp(0.55 + t.into * 0.11, 0.7, 1.4), small = t.zone === 'main' ? 0.45 : 1;
      b.jolt(1.3 * k * small, t.zone); b.springs.yaw.v += (t.p[0] * (mine ? 1 : -1)) * 26 * k; b.hurt = 0.75 * k * small; b.fly = 0.62 * k * small; b.flyT = 0;
      burst(p, 22, 0.0042, 3.4 * k, 0.42, V(0, 0.1, mine ? -1 : 1)); flare(p, 1.5 * k); flash = { t: 0, p, mine }; if (mine) accroche(p, t.zone);
    }
    sfx.hit(x.me && x.plein, x.him && !x.me); shake = x.me && x.plein ? 2 : 1.5; punch = 1.4;
  }
  world.strike(x.me, x.him, x.hits[0] ? spot(x.hits[0].p).z : 0, x.end ? 1.8 : 1.15); sfx.buzzer(x.me); buzz(x.me && x.plein ? [60, 30, 40, 30, 120] : [30, 30, 70]); if (x.me) world.cheer(0, x.end ? 2.6 : 0.8 + Math.min(1, x.n * 0.12)); if (x.him) world.cheer(1, x.end ? 2.2 : 0.8); if (x.end) slowmo([0.02, 0.1], [0.14, 0.8]); else if (duel.aLaMain && x.him && !x.me && !out) slowmo([0.03, 0.1], [0.1, 0.7]); else slowmo([0.03, 0.07], [0.4, 0.22]);      // un choc bref, et ça repart
  if (!out) call(x.me && x.him ? 'Double !' : x.me ? nb((BOTTES[x.botte] || 'Touché') + ' !') : 'Touché…', 1.1, x.me === x.him ? '' : x.me ? 'moi' : 'lui');
  let fresh = null; if (x.me && !x.him) for (const h of x.hits) if (!h.who) bout.bag[h.zone] = 1; if (x.faille) bout.bag.faille = 1; if (x.botte) { bout.bag[x.botte] = 1; if (bout.moi) { fresh = career.botte(x.botte); if (fresh) bout.bottes.push(fresh); } }
  after(0.3, () => sfx.crowd((x.me ? Math.min(1.5, 0.7 + x.n * 0.12) : 0.35) * world.loud)); after(0.45, board);
  const note = x.annulled ? 'Quatre partout : la prochaine touche décide.' : fresh ? `${fresh.medaille === 1 ? 'Nouvelle botte' : fresh.medaille === 2 ? 'Botte en argent' : 'Botte en or'} : ${BOTTES[x.botte]}` : !x.me || out || x.him ? duel.why(x) : x.n > 4 ? `Échange de ${x.n} actions` : '';
  if (note) after(0.65, () => info(nb(note)));
  const film = !out && tape.length > 20 && x.end;      // seule la dernière touche se revoit
  after(x.end ? 1.85 : note && !x.me ? 1.9 : note ? 1.6 : 1.3, () => { if (mode !== 'fight') return; if (!film) return next(); hush(); info(''); reel = { t: 0, from: tape[0].t, to: tape.at(-1).t }; mode = 'replay'; call('Ralenti', 0.9); after(2.7, next); });
}
const info = (t) => { const e = $('#info'); if (t) e.textContent = t; e.classList.toggle('on', !!t); };
function next() {
  if (tuto || mode !== 'replay' && mode !== 'fight') return;
  const film = mode === 'replay'; timers.clear(); info('');
  if (!film && !lastTouch?.end) { world.lamp(false, false); return enGarde(true); }
  mode = 'cut'; $('#fade').classList.add('on');
  after(0.2, () => { $('#fade').classList.remove('on'); reel = null; world.lamp(false, false); if (lastTouch?.end) finish(lastTouch.won); else enGarde(); });
}
function enGarde(smooth) {
  const was = [hero.root.position.z, foe.root.position.z]; duel.milieu = smooth && duel.aLaMain ? clamp((was[0] + was[1]) / 2, -2.3, 2.3) : 0; duel.enGarde(); tape = []; mode = 'ready'; info(''); let far = 0;
  if (smooth) [hero, foe].forEach((f, i) => { f.relay(); f.glide = was[i] - (i ? duel.him.z : duel.me.z); f.kick = f.fly = 0; const d = Math.abs(f.glide); f.retour = d > 0.02 ? { g: f.glide, t: 0, d: clamp(0.4 + d / 1.05, 0.55, 2.8) } : null; far = Math.max(far, f.retour?.d || 0); }); else { calmBody(hero); calmBody(foe); if (twin) calmBody(twin); cut = true; } cutSteel = !smooth; overT = 0;
  if (Math.max(...duel.score) === 4) { if (world.loud > 0.6 && !world.roule) sfx.chant(); sfx.heart(); after(0.7, () => sfx.heart()); }
  call(mot || (Math.max(...duel.score) === 4 ? 'Touche décisive' : 'En garde'), mot ? 0.95 : 0.7); mot = ''; after(Math.max(0.8, far + 0.15), () => { call('Allez !', 0.5); sfx.tap(); mode = 'fight'; if (duel.aLaMain && dire.length) { info(dire[0]); after(4.5, () => { if (dire.length) info(dire[1] || ''); after(5.5, () => info('')); dire = []; }); } if (!store.get().vu) store.set({ vu: true }); });
}
/** Les trois gestes s'apprennent en les faisant : la première fois, le temps attend ton doigt. */
const LECON = { passe: 'Il pare : glisse du côté libre', pare: 'Sa lame arrive : glisse vers elle', riposte: 'Sa garde est ouverte : tape', baisse: 'Sa lame baisse : à toi, tape', esquive: 'Il charge : tire vers le bas pour esquiver', dedans: 'Elle fauche : tire vers le haut pour entrer dans sa garde' }, lecon = () => { const su = store.get().su || {}; return Object.fromEntries(Object.keys(LECON).map((k) => [k, !su[k]])); };
let dit = '';
function apprend() {
  const l = duel.lecon, n = duel.over || mode !== 'fight' ? '' : duel.lis?.on ? 'passe' : duel.slowT > 0 ? duel.leconDe : { riposte: 'riposte', faille: 'baisse' }[duel.atoi] || '', k = l[n] ? n : ''; if (k === dit) return;
  if (dit && !l[dit]) store.set({ su: { ...store.get().su, [dit]: true } }); if (k) info(LECON[k]); else if ($('#info').textContent === LECON[dit]) info(''); dit = k;
}
/** `o` : { tournoi, salle, moi (un autre escrimeur que le tien), round }. */
let going = 0, dire = [];
/** Quand c'est toi qui l'incarnes, son arme prend la longueur de la tienne : le jeu reste le même. */
const tenue = (f) => f.allonge ? { ...droitier(f.look), sword: { ...f.look.sword, L: BLADE } } : droitier(f.look);
function start(f, o = {}) {
  if (typeof f === 'number') f = ROSTER[f]; if (sync) return launch(f, o);
  const id = ++going, look = o.moi ? tenue(o.moi) : lookOf(career.c), k = key(look), hall = o.salle || world.hall; forge.rest(false); $('#fade').classList.add('on', 'long'); mode = 'menu'; show(null);
  Promise.all([new Promise((r) => setTimeout(r, 170)), k === worn ? 0 : raise(look), invite(f), hall === world.hall ? 0 : Promise.all([forge.monde(hall), new Promise((r) => setTimeout(r, 170))]).then(() => warm(world.prepare(hall)))]).then(([, suit]) => {
    if (id !== going) return suit && suit.dispose(); if (suit) wear(suit, k); launch(f, o); $('#fade').classList.remove('on', 'long');
  });
}
/** Le premier essai commence par quelques secondes de gestes ; puis le vrai duel, à zéro. */
const finTuto = () => { tuto = null; $('#tuto').hidden = true; $('#doigt').className = ''; };
function apprendre(f, o, id, seul = false) {
  const e = $('#tuto'), [h, p, i] = ['h2', 'p', 'i'].map((q) => e.querySelector(q)), doigt = $('#doigt'), fini = (passe) => { if (BETA && tuto) beta.lecon(tuto.resume(passe === true ? 'passée' : 'finie')); store.set({ gestes: { ...store.get().gestes, [id]: true, tapeEsquive: true } }); world.lamp(false, false); finTuto(); launch(f, o); }; dire = []; e.hidden = false; let mot1 = 0;
  tuto = new Tuto(duel, id, {
    montre([, titre, geste, oui, demo], n, k, phase) {
      clearTimeout(mot1); const ok = phase === 'bravo'; h.textContent = nb(ok ? oui : titre); p.textContent = ok ? '' : nb(geste); e.classList.toggle('oui', ok); if (phase !== 'faire' || i.childElementCount !== k) i.innerHTML = Array.from({ length: k }, (_, j) => `<u style="--p:${j < n || ok && j === n ? 1 : 0}"></u>`).join('');
      doigt.className = ok ? '' : demo; if (ok && !duel.over) { sfx.gain?.(); sfx.tap(); buzz([12, 40, 20]); }
    },
    jauge(q) { i.children[tuto?.n ?? 0]?.style.setProperty('--p', q); },
    touche(x) { touched({ ...x, end: false, botte: null, faille: false }); },      // la même fête qu'en match ; rien n'est compté
    dit(m) { p.textContent = nb(m); },
    encore(m) { world.lamp(false, false); enGarde(true); if (m) { clearTimeout(mot1); mot1 = setTimeout(() => { if (tuto) h.textContent = nb(m); }, 0); } }, fini,
  }, seul);
  e.querySelector('button').onclick = () => { sfx.tap(); fini(true); };
}
function launch(f, o) {
  finTuto();
  posted = false; $('#affiche').classList.remove('on');
  bout = { bag: {}, bottes: [], tournoi: !!o.tournoi, moi: !o.moi, o }; const { reprise } = o; delete o.reprise; paused(false); forge.rest(true);
  timers.clear(); world.gold(false); slowmo(); $('#c').classList.remove('slow'); sfx.time(false, true); reel = null; star = null; if (o.salle) world.setHall(o.salle); dress(o.moi ? tenue(o.moi) : undefined); showFoe(f, o.round); calmBody(hero); show(null); info(''); $('#board').hidden = false; { const n = $('#foeName'); n.textContent = f.court || f.name; n.classList.toggle('long', n.textContent.length > 7); } $('#me b').textContent = o.moi ? o.moi.name : career.c.nom || 'Toi';
  world.teinte(); world.eclipse(1); mot = ''; const q = o.moi ? {} : career.qualites, mise = (x) => tune(x, q), lui = mise(durcir(soften(f, store.get().lost?.[f.id]), store.get().forme));
  const piste = PISTES[o.essai]; if (!!store.get().essais !== !!piste) store.set({ essais: !!piste }); if (piste) { effacer(); duel = new piste.C({ ...f, ...o.doux, ...(o.maitre && { maitre: o.maitre }), ...(o.cran !== undefined && { cran: o.cran }) }, events); duel.rendered = true; duel.lecon = {}; piste.dit.forEach((t, i) => (i ? dire.push(t) : (dire = [t]))); duel.enGarde(); board(); world.lamp(false, false); if (tutoPour(piste.id) && !store.get().gestes?.[piste.id]) apprendre(f, o, piste.id); else if (piste.id === 'jambes' && !store.get().gestes?.tapeEsquive) apprendre(f, o, piste.id, true); else carnet.debut(piste.id, f.id); return enGarde(); }
  duel = f.boss ? new BossDuel(Object.assign(lui, { mise, ...(f.id === 'pirate' && world.hall === f.monde && { houle: () => world.roulis }) }), events) : new Duel(lui, events); duel.rendered = true; duel.lecon = lecon(); if (reprise) { duel.score = [...reprise.score]; Object.assign(duel.stats, reprise.stats); bout.bag = reprise.bag; bout.bottes = reprise.bottes; } duel.enGarde(); board(); world.lamp(false, false); if (reprise) { enGarde(); for (let i = 0; i < 20; i++) advance(1 / 60, performance.now()); pauser(); } else if (!store.get().vu) enGarde(); else salute();
}
function salute() {
  sfx.seul = world.roule; const f = rival; mode = 'salute'; cut = true; saltoT = tourT = plieT = penche = monte = monteV = 0; if (f.id === 'oksana') after(0.9, () => sfx.patin(1.2)); if (f.id === 'lucrece') for (const t of [0.8, 1.4, 1.95]) after(t, () => sfx.fils()); if (f.id === 'hojin') after(0.2, () => sfx.bambou()); if (f.id === 'gaspard') after(0.3, () => sfx.corne()); if (f.id === 'zephyrin') after(0.95, () => { tourT = 0.001; sfx.roulement(); after(0.5, () => sfx.cymbale()); }); for (const m of [hero, foe]) { m.stand = 1; m.rest0(); } saluteT = 0; $('#verdict').dataset.who = '';
  $('#verdict h2').textContent = f.name; $('#verdict p').textContent = f.titre || f.style; $('#why').textContent = nb(bout.tournoi ? `Défi : ${career.cup.defiTxt}` : f.tip); $('#skipr').hidden = true; $('#verdict').classList.add('on');
  world.dark(true, true); sfx.heart(); after(0.75, () => { world.dark(false); sfx.spot(); world.cheer(0, 0.45); world.cheer(1, 0.45); }); after(foe.o.jeu ? 3.1 : 2.3, begin);
}
function begin() { if (mode !== 'salute') return; timers.clear(); world.dark(false); $('#verdict').classList.remove('on'); enGarde(true); }
/** Copie le rapport ; si le téléphone refuse, il l'affiche tout sélectionné. */
async function copier(b, t = carnet.rapport) {
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { /* refusé : l'ancienne manière */ }
  if (!ok) { const z = document.createElement('textarea'); z.value = t; z.readOnly = true; z.className = 'rapport'; b.after(z); z.focus(); z.select(); z.setSelectionRange(0, t.length); try { ok = document.execCommand('copy'); } catch { /* refusé */ } if (ok) z.remove(); }
  b.textContent = ok ? (BETA ? 'Copié ! Colle-le dans un message' : 'Copié ! Colle-le dans la conversation') : 'Appuie sur le texte pour le copier';
}
$('#gains').addEventListener('click', (e) => { const b = e.target.closest('#rapport'); if (b) { sfx.tap(); BETA ? commenter() : copier(b); } if (e.target.closest('#arret')) { sfx.tap(); lobby('jouer', 'beta'); } });
/** Avant de copier : un commentaire, si on veut. Il part en tête du rapport, avec tous les matchs. */
function commenter() {
  const e = $('#mot'), z = e.querySelector('textarea'), b = $('#motok'); e.querySelector('.rapport')?.remove(); z.value = beta.mot; b.textContent = 'Copier le rapport'; e.hidden = false;
  b.onclick = () => { sfx.tap(); z.blur(); beta.dire(z.value); copier(b, rapportBeta()); }; $('#motnon').onclick = () => { sfx.tap(); z.blur(); beta.dire(z.value); e.hidden = true; };
}
/** Fin d'un match du bêta test. Perdu : la revanche. Gagné : le suivant, ou rejouer. Le rapport de tous les matchs est toujours là. */
function finBeta(won) {
  mode = 'end'; hush(); $('#board').hidden = true; if (won) sfx.crowd(1.2 * world.loud); const id = rival.id, leg = FINALE.includes(id), s = beta.suivant(id), nom = (x) => qui(x).court || qui(x).name, go = $('#again'), home = $('#home'), menu = () => lobby('jouer', 'beta');
  carnet.fin([...duel.score]); beta.note(id, duel.score, true, carnet.dure, carnet.court); const n = beta.l.length;
  $('#etitle').textContent = won ? 'Victoire' : 'Défaite'; $('#final').textContent = `${duel.score[0]} – ${duel.score[1]}`; $('#quote').textContent = nb(won && leg ? 'Bravo, tu es allé au bout. Copie ton rapport et envoie-le.' : leg ? `Légende : ${nom(id)}` : `Adversaire ${beta.e.indexOf(id) + 1} sur 5 : ${nom(id)}`);
  $('#gains').innerHTML = `<div class="deux"><button id="rapport" class="big sombre">Copier le rapport</button><button id="arret" class="big sombre">Menu</button></div>`;
  go.textContent = !won ? 'Revanche' : leg ? 'Rejouer' : s === 'legende' ? 'Choisir ta légende' : `Suivant : ${nom(s)}`; go.onclick = () => { sfx.tap(); if (won && s === 'legende') menu(); else affronter(won && s || id); };
  home.hidden = !won && !leg; home.textContent = leg ? 'Autre légende' : 'Rejouer'; home.onclick = () => { sfx.tap(); if (leg) menu(); else affronter(id); }; if (won && s && s !== 'legende') forge.ask(qui(s).look, false);
  calmBody(foe); calmBody(hero); star = won ? hero : foe; spin = 0; world.cheer(won ? 0 : 1, 3); world.eclipse(1); cut = true; show('end');
}
function finish(won) {
  if (BETA) return finBeta(won);
  if (duel.aLaMain) {      // un essai ne compte pas : on recommence, ou on passe au suivant
    mode = 'end'; hush(); $('#board').hidden = true; const { o } = bout, i = o.essai, j = (i + 1) % PISTES.length, go = $('#again'), home = $('#home'); if (won) sfx.crowd(1.2 * world.loud);
    $('#etitle').textContent = PISTES[i].n; $('#final').textContent = `${duel.score[0]} – ${duel.score[1]}`; $('#quote').textContent = nb(`Essai ${i + 1} sur ${PISTES.length}. Il te donne envie d’en refaire un ?`); { const q = $('#quote'), t = q.textContent; carnet.fin([...duel.score]).then((ok) => { if (ok && mode === 'end' && q.textContent === t) q.textContent = t + ' Rapport envoyé.'; }); } if (carnet.rapport) $('#gains').innerHTML = '<button id="rapport" class="plain">Copier le rapport</button>'; else $('#gains').innerHTML = ''; go.textContent = 'Rejouer'; home.hidden = false; home.textContent = `Essayer : ${PISTES[j].n}`;
    go.onclick = () => { sfx.tap(); start(rival, o); }; home.onclick = () => { sfx.tap(); start(rival, { ...o, essai: j, round: PISTES[j].n }); };
    calmBody(foe); calmBody(hero); star = won ? hero : foe; spin = 0; world.cheer(won ? 0 : 1, 3); world.eclipse(1); cut = true; return show('end');
  }
  mode = 'end'; effacer(); hush(); $('#board').hidden = true; const f = rival, st = duel.stats, s = store.get(), { o } = bout;
  store.set({ forme: forme(s.forme, ...duel.score), lost: { ...s.lost, [f.id]: won ? 0 : (s.lost?.[f.id] || 0) + 1 } }); if (won) sfx.crowd(1.4 * world.loud);
  const r = bout.tournoi ? career.encaisse(career.resultat(won, { parades: st.parades, echange: st.echange, recu: duel.score[1], bag: bout.bag })) : o.legende ? career.legende(won, f.id) : career.rapide(won); r.bottes = bout.bottes;
  $('#etitle').textContent = r.titre ? 'Titre !' : r.legende ? 'Légendaire' : won ? 'Victoire' : r.repechage ? 'Repêchage' : 'Défaite';
  $('#final').textContent = `${duel.score[0]} – ${duel.score[1]}`;
  $('#quote').textContent = nb(r.repechage ? 'Une seconde chance : gagne le repêchage et tu restes en course.' : `${f.name} : « ${won ? f.win : f.lose} »`);
  $('#gains').innerHTML = gains(career, r); const go = $('#again'), home = $('#home'), suite = bout.tournoi && career.cup;
  go.textContent = suite ? career.cup.tour : bout.tournoi ? 'Continuer' : 'Revanche'; home.textContent = bout.tournoi ? 'Menu' : o.legende ? 'Légendes' : 'Changer'; home.hidden = bout.tournoi && !suite;
  go.onclick = () => { sfx.tap(); if (suite) lobby('jouer', 'tableau'); else if (bout.tournoi) lobby('jouer', 'accueil'); else start(f, o); };
  home.onclick = () => { sfx.tap(); lobby('jouer', bout.tournoi ? 'accueil' : o.legende ? 'legendes' : 'rapide'); };
  calmBody(foe); calmBody(hero); if (twin) calmBody(twin); star = won ? hero : foe; spin = 0; world.cheer(won ? 0 : 1, 3); world.eclipse(1); world.gold(r.titre || r.legende || r.niveau); if (r.titre || r.legende) after(0.6, () => { sfx.bell(); sfx.crowd(1.6); }); cut = true; show('end');
}
/** Le hall : ton escrimeur, ou l'adversaire que tu regardes, et les menus par-dessus. */
let shown = 'hero', view = 'corps', spin = 0;
function lobby(tab, page) {
  finTuto();  going++; effacer(); forge.rest(false); hush(); info(''); timers.clear(); paused(false); $('#fade').classList.remove('on', 'long'); $('#verdict').classList.remove('on'); star = null; mode = 'menu'; duel = null; reel = null; slowmo(); $('#c').classList.remove('slow'); sfx.time(false, true); world.dark(false, true); world.eclipse(1); world.teinte(); world.gold(false); world.lamp(false, false); $('#board').hidden = true; cut = true; show('menu');
  ui.go({ tab: tab || ui.S.tab, page: page || ui.S.page }); if (sync) settle();
}
const face = (n) => { if (shown === n) return; shown = n; slide = n === 'foe' ? (posted ? 0 : 1) : -1; spin = 0; }, frameAs = (v) => { if (view !== v) spin = v === 'epee' || v === 'masque' || v === 'coiffe' ? 0.35 : 0; view = v; };
let sewing = '', moving = '', posted = false, bercer = 0;
// Les photos des Légendes, nettes, prises exactement sous l'angle du menu : quand le vrai monde arrive dessous, rien ne bouge
// Elles voyagent à part, une par une, pendant que le jeu tourne déjà ; en mémoire, on ne garde ouvertes que les dernières regardées
const tirages = new Map(), pellicule = new Map(), adresse = (f) => `./affiches/${f.id}.webp`;
const negatif = (f) => { let p = pellicule.get(f.id); if (!p) pellicule.set(f.id, p = fetch(adresse(f)).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => URL.createObjectURL(b)).catch(() => { pellicule.delete(f.id); return adresse(f); })); return p; };
function tirage(f) {
  let p = tirages.get(f.id); if (p) { tirages.delete(f.id); tirages.set(f.id, p); return p; }
  const im = new Image(); im.alt = ''; tirages.set(f.id, p = negatif(f).then((u) => { im.src = u; return im.decode(); }).catch(() => { tirages.delete(f.id); }).then(() => im));
  if (tirages.size > 6) tirages.delete(tirages.keys().next().value); return p;
}
async function provision() { for (const f of BOSS) { while (duel || document.hidden) await new Promise((r) => setTimeout(r, 1500)); await negatif(f); } }
const CLICHE = { w: 3.2, h: 3.76, bas: -0.86 };      // ce que couvre une photo, en mètres
function placer(f) {
  const tall = innerHeight > innerWidth, { cy, V0, ly } = cadrer(TAILLES[f.id]?.[0] || 1.6, 'foe', tall), m = innerHeight / V0, s = $('#affiche').style, x = innerWidth / 2 + (tall ? 0 : V0 * decale() * m), haut = innerHeight / 2 - (CLICHE.bas + CLICHE.h - ly) * m, cle = [m, x, haut].map(Math.round).join();
  s.backgroundColor = TAILLES[f.id]?.[1] || ''; if (placer.cle === cle) return; placer.cle = cle; s.setProperty('--w', CLICHE.w * m + 'px'); s.setProperty('--h', CLICHE.h * m + 'px'); s.setProperty('--x', x - CLICHE.w * m / 2 + 'px'); s.setProperty('--y', haut + 'px');
}
/** Le cadre du menu : milieu, hauteur vue, et hauteur visée, dans la place laissée libre au-dessus du panneau. */
const decale = () => ((ui.S.droite + 1) / 2 - 0.5) * innerWidth / innerHeight;      // écran large : le personnage au milieu de la place que laisse le panneau
function cadrer(hy, view, tall) {
  const [cy, size, least] = { masque: [hy + 0.13, 0.66, 0.3], coiffe: [hy + 0.2, 0.92, 0.3], epee: [hy - 0.16, 1.05, 0.3], buste: [hy - 0.22, 1.12, 0.3] }[view] || [(hy + 0.42) / 2, hy + 0.36, 0.43], a0 = 66 / innerHeight, a1 = tall ? Math.max(ui.S.top, a0 + least) : 0.96, V0 = size / (a1 - a0);
  return { cy, V0, ly: cy + ((a0 + a1) / 2 - 0.5) * V0 };
}
/** Au moment de choisir sa légende : les trois, et leurs décors, se préparent pendant qu'on lit l'écran. Passer de l'une à l'autre ne coûte plus rien. */
let avance = false;
async function devance() { avance = true; world.garde = 4; for (const f of [want.foe, ...FINALE.map(qui).filter((x) => x !== want.foe)]) { if (mode !== 'menu') break; await invite(f); await forge.monde(f.monde); if (mode !== 'menu') break; await warm(world.prepare(f.monde)); await breathe(); } avance = mode === 'menu'; }
/** À chaque image du menu : si ce qu'on veut voir est prêt, on le montre ; sinon on le commande, et l'écran continue de vivre. */
function settle() {
  if (BETA && !avance && !sync && !moving && beta.rang >= 4 && want.foe?.boss && world.hall === want.hall) devance();
  { const f = want.foe, on = want.face === 'foe' && !!f?.boss && want.hall === f.monde && (world.hall !== f.monde || rival !== f || shown !== 'foe' || !!moving), a = $('#affiche'); if (on) { bercer = time; placer(f); if (a.dataset.id !== f.id) { a.dataset.id = f.id; tirage(f).then((im) => { if (a.dataset.id !== f.id) return; a.replaceChildren(im); a.classList.toggle('on', posted); }); } else if (!posted && a.firstChild) a.classList.add('on'); } else if (posted) a.classList.remove('on'); posted = on; }
  if (want.face === 'foe') {
    const o = want.foe; if (o.boss && !sync && want.hall === o.monde && world.hall !== want.hall) invite(o);      // la légende n'apparaît que chez elle
    else if (rival !== o || shown !== 'foe') { if (!sync && !(models.has(o.id) && (!o.jumelle || models.has(o.jumelle.id)))) invite(o); else { shown = shown === 'foe' ? '' : shown; showFoe(o); face('foe'); } } if (shown === 'foe' && rival === o) frameAs('foe');
  } else {
    if (want.key !== worn && sync) dress(want.look);
    if (want.key !== worn && sewing !== want.key) { const k = sewing = want.key; raise(want.look).then((f) => { if (sewing === k) sewing = ''; if (want.key === k && mode === 'menu' && worn !== k) wear(f, k); else f.dispose(); }); }
    if (want.key === worn || shown === 'hero') { face('hero'); frameAs(want.view); }
  }
  if (want.hall !== world.hall && !moving && (sync || performance.now() - want.since > 220)) {
    const id = moving = want.hall, enter = () => { world.setHall(id); world.setRound(rival, 'Assaut'); moving = ''; }; if (sync) return enter();
    // On ne tire le rideau que lorsque tout est prêt derrière
    const me = going, lost = () => { if (me === going && want.hall === id) return false; moving = ''; if (me === going) $('#fade').classList.remove('on'); return true; }, f = want.foe;
    Promise.all([forge.monde(id), want.face === 'foe' && f?.boss && f.monde === id ? invite(f) : 0]).then(async () => { if (lost()) return; await warm(world.prepare(id)); if (lost()) return; if (!posted) { $('#fade').classList.add('on'); await new Promise((r) => setTimeout(r, 170)); } if (lost()) return; enter(); await breathe(); await breathe(); if (me === going) $('#fade').classList.remove('on'); });
  }
}
// Le doigt fait tourner le personnage
{ let px = null; $('#c').addEventListener('pointerdown', (e) => { px = mode === 'menu' ? e.clientX : null; }); $('#c').addEventListener('pointermove', (e) => { if (px !== null && mode === 'menu') { spin += (e.clientX - px) * 0.011; px = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) $('#c').addEventListener(n, () => { px = null; }); }
// La pause : reprendre, ou partir
let hold = false; function paused(v) { hold = v; $('#pause').hidden = !v; }
const pauser = () => { $('#quit').textContent = bout?.tournoi ? 'Abandonner l’assaut' : 'Quitter l’assaut'; paused(true); }; $('#stop').onclick = () => { sfx.tap(); pauser(); }; $('#resume').onclick = () => { sfx.tap(); paused(false); };
$('#gestes').onclick = () => { sfx.tap(); store.set({ su: {}, fermee: 0 }); if (duel?.aLaMain) { const { [PISTES[bout.o.essai].id]: _, ...t } = store.get().gestes || {}; if (BETA && tuto) beta.lecon(tuto.resume('recommencée')); store.set({ gestes: t }); carnet.fin([...duel.score], false); paused(false); return launch(rival, bout.o); } if (duel) duel.lecon = lecon(); paused(false); };
$('#quit').onclick = () => { sfx.tap(); paused(false); if (duel?.aLaMain) carnet.fin([...duel.score], false); if (BETA) { if (tuto) beta.lecon(tuto.resume('quittée')); if (!tuto && carnet.dure > 3) beta.note(rival.id, duel.score, false, carnet.dure, carnet.court); return lobby('jouer', 'beta'); } if (bout.tournoi) { career.encaisse(career.resultat(false)); lobby('jouer', career.cup ? 'tableau' : 'accueil'); } else lobby('jouer', bout.o.essai >= 0 ? 'essais' : bout.o.legende ? 'legendes' : 'rapide'); };

// --- Commandes : la lame suit le pouce ------------------------------------------
let coiled = false, stick = null, press = ['', 0]; const keys = new Set();
const fighting = () => mode === 'fight' && !duel.over;
const strike = () => { if (fighting()) duel.lunge(); };
const dash = (d) => { if (fighting()) duel.dash(d); };
const steer = (x, held = true) => { if (!duel || duel.aLaMain) return; const i = duel.input; i.held = held; if (held) { i.hand = x; i.idle = 0; } };
// Au clavier : flèche de côté tenue, haut et bas règlent la hauteur de la lame ; seuls, ils font marcher
const arrows = () => [keys.has('ArrowRight') - keys.has('ArrowLeft'), keys.has('ArrowUp') - keys.has('ArrowDown')];
const aimKeys = () => { const [x] = arrows(); steer(x, !!x); if (duel) duel.input.walk = 0; };
poignet($('#c'), {      // avant l'autre : pendant un essai, le pouce tient l'épée
  mode: () => fighting() && duel.aLaMain && PISTES[bout.o.essai].pouce, input: () => duel?.input || {}, doigt(p) { stick = p; if (p) stickY = p[1] / innerHeight; }, tap() { tuto?.geste(false, stickY); carnet.fait('tape', duel?.atoi || ''); strike(); }, dash(k) { carnet.fait('coup-sec', k); dash(k); }, rompre() { if (fighting() && duel.rompre) { tuto?.geste(true, stickY); carnet.fait('esquive'); duel.rompre(); } }, double(bas) { carnet.fait('double', bas ? 1 : 0); if (fighting()) duel.double(bas); }, trait(x, y) { if (fighting()) duel.trait(x, y); traces2.push({ p: [], t: 0 }); }, envie: () => duel.envie?.() || '', presse: () => duel.threat || duel.him.state === 'prep', basse: () => duel.threat && duel.him.o[1] < -0.3 || ['parried', 'recover'].includes(duel.him.state),      // il attaque en bas, ou sa lame est chassée : descendre le pouce, c'est l'épée
});
thumb($('#c'), {
  stick(walk, hand, p, coup) { stick = p; if (!duel || mode !== 'fight') return; duel.input.walk = walk; duel.input.coup = coup || 0; steer(hand, !!p); },
  keen: () => !!duel && (duel.threat || duel.him.state === 'prep' || lent()), open: () => fighting() && !!duel.atoi,
  moment: () => fighting() && lent(), sens: () => duel?.sens ?? -1,
  dash, tap: strike, press(on) { coiled = on && mode === 'fight'; },
});
$('#c').addEventListener('pointerdown', () => { if (mode === 'replay') next(); else if (mode === 'fight' && duel?.over && overT > 0.45 && !lastTouch?.end) next(); else if (mode === 'salute' && saluteT > 0.4) begin(); });
addEventListener('keydown', (e) => {
  if (e.repeat || !duel || mode === 'menu' || mode === 'end' || e.target.closest?.('button')) return;
  keys.add(e.code); if (e.code === 'Space') strike(); else if (!e.code.startsWith('Arrow')) return;
  else if (arrows()[0] && e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') aimKeys();
  else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') aimKeys(); else { const n = performance.now(); if (press[0] === e.code && n - press[1] < 260 || e.code === (duel.sens > 0 ? 'ArrowUp' : 'ArrowDown') && duel.slowT > 0) dash(e.code === 'ArrowUp' ? 1 : -1); press = [e.code, n]; }
  e.preventDefault();
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (duel && e.code.startsWith('Arrow')) aimKeys(); });
addEventListener('blur', () => { keys.clear(); if (duel) duel.input.walk = 0; });
for (const n of ['pointerdown', 'pointerup', 'keydown']) addEventListener(n, unlock, true);
const son = () => { setMuted(!muted); store.set({ muted }); $('#son2').setAttribute('aria-checked', !muted); return muted; }; $('#son2').onclick = () => { son(); sfx.tap(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && duel && ['fight', 'ready', 'salute'].includes(mode) && !duel.over) pauser(); });

// --- Mise en scène ---------------------------------------------------------
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
let baseFov = 50, cutSteel = true;
const eye = V(0, 1.6, -3), look = V(0, 1, 2); let cut = true;
const chest = (f) => f.chestY, smooth = (a, b, x) => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };

/** En garde, quand rien ne presse, une légende ne reste pas de marbre : elle a ses manies, de la main libre et de la tête. */
let manieT = 3;
function manie(f, st, dt) {
  const sage = st.calme && !coiled; if (!sage) { manieT = Math.max(manieT, 1.4); return ''; } if (f.acte?.n === 'tic') return 'tic';
  if ((manieT -= dt) > 0) return ''; manieT = 4 + 5 * Math.random(); return 'tic';
}
/** Traduit l'état du duel en intentions du corps ; les ressorts et les appuis font le reste. */
function pose(f, z, st, dt, time) {
  const dir = f === hero ? 1 : -1, over = duel?.over;
  if (f.glide && f.retour) { f.retour.t += dt; const q = clamp(f.retour.t / f.retour.d, 0, 1); f.glide = q < 1 ? f.retour.g * (1 - q * q * (3 - 2 * q)) : 0; if (q >= 1) f.retour = null; } else { f.glide = 0; f.retour = null; }
  if (f.fly) { f.flyT += dt; if (f.flyT > 0.07) f.kick = ease(f.kick, f.fly, 5, dt); } else f.kick = ease(f.kick, 0, 7, dt);
  const base = z + f.glide - dir * f.kick;
  f.lunge = st.lunge; f.arm = st.arm; f.full = st.full || 0; f.tired = st.tired || 0; f.wind = st.prep || 0; f.fleche = ease(f.fleche, st.fleche || 0, 16, dt); f.stun = ease(f.stun, st.stun || 0, 9, dt);
  f.parry = ease(f.parry, st.guard || 0, 9, dt); f.hurt = ease(f.hurt, 0, over ? 1.6 : 5, dt); f.side = ease(f.side, st.side, 14, dt);
  f.cheer = ease(f.cheer, st.cheer || 0, st.cheer ? 7 : 4.5, dt); f.sag = ease(f.sag, Math.max(st.sag || 0, 0.4 * Math.max(0, (st.tired || 0) - 0.25)), 4, dt); f.salute = ease(f.salute, st.salute || 0, 9, dt); f.stand = ease(f.stand, st.stand || 0, 7, dt);
  f.coil = ease(f.coil, st.coil || 0, st.coil ? 26 : 9, dt); f.brace = ease(f.brace, st.brace || 0, 11, dt); f.open = ease(f.open, st.open || 0, st.open ? 16 : 6, dt); if (st.cheer || st.sag) f.winT += dt;
  f.steel = st.free ? 0 : 1; if (f.o.jeu) f.joue(st.acte || manie(f, st, dt));
  const was = f.gz ?? base; f.gz = base; if (dt > 1e-5) f.vz = ease(f.vz, clamp((base - was) * dir / dt, -3.5, 3.5), 14, dt);
  f.root.rotation.y = dir > 0 ? 0 : Math.PI; f.root.position.set(0, FLOOR, base); f.s = f.base = dir * base; f.fwd = 0;
  f.target.set(0, 1.2, 2.2); f.swing(dt); f.trunk(time, dt);
}
/** Ce que fait le fouet à cet instant : il tourne, il s'arme, il claque, il s'enroule sur ta lame, ou il traîne au sol. */
const cuir = { sol: 0, solS: 1, tire: 0, u: 0 };
function fouetter(dt, d, h, vif) {
  const G = !!h.gauche, prep = vif && h.state === 'prep' && !G, coup = vif && h.state === 'lunge' && !G, lasso = prep && h.coupe === 'croc', t = h.t / Math.max(0.01, h.dur), but = foe.sword ? foe.sword.h.clone().addScaledVector(foe.sword.d, foe.weapon.L) : undefined, tenu = vif && (d.bind?.croc || cuir.tire > 0);
  cuir.sol = Math.max(0, cuir.sol - dt); cuir.tire = Math.max(0, cuir.tire - dt); const m = d.me.sword, versMoi = (p) => foe.root.worldToLocal(spot(p)); let w = {};
  if (!coup) cuir.u = 0; if (tenu) { if (d.bind?.croc && (cuir.g = (cuir.g || 0) + dt) > 0.55) { cuir.g = 0; sfx.grince(); } const a = versMoi(m.h), b = versMoi(m.t); w = { prise: 1, cote: d.bind?.s || cuir.solS, force: 1, lame: { h: a, d: b.sub(a).normalize() } }; }
  else if (lasso) w = t < 0.84 ? { vol: 1, lasso: 1, v: 10 + 7 * t, sens: -h.line, cote: h.line } : { jet: 1, u: clamp((t - 0.84) / 0.16, 0, 1), cote: h.line, bout: versMoi([0, 1, 2].map((i) => m.h[i] + (m.t[i] - m.h[i]) * 0.6)) };
  else if (prep) w = t < 0.84 ? { arme: smooth(0, 0.3, t), cote: h.line } : { jet: 1, u: 0.34 * (t - 0.84) / 0.16, cote: h.line, bout: but };
  else if (coup) { const u = 0.34 + 0.66 * smooth(0, 0.4, t); if (u > 0.93 && cuir.u <= 0.93 && !h.met) { sfx.fouet(0.9, h.line); burst(but.clone().applyMatrix4(foe.root.matrixWorld), 5, 0.0026, 1.8, 0.25, V(0, 0, 0), OR); } cuir.u = u; w = { jet: h.met ? 0 : 1, u, cote: h.line, bout: but }; }
  else if (d.over && mode === 'fight' && overT < 0.16 && !G && h.state === 'lunge') w = { jet: 1, u: 1, cote: h.line, bout: but };
  else if (cuir.sol > 0) w = { jet: 1, u: smooth(0, 0.6, 1 - cuir.sol / 0.34), cote: cuir.solS, bout: V(cuir.solS * 0.5, 0.03, 1.05) };
  else if (vif && d.siffle) w = { vol: 1, v: 5.4, sens: 1 };
  else if (mode === 'ready') w = {}; else if (mode === 'salute' || d.over && overT > 0.36) w = {}; else w = { vol: 0 };
  foe.whip = w; foe.couteau = ease(foe.couteau || 0, vif && (d.bind?.croc ? clamp(d.bind.t / d.bind.W, 0, 1) : cuir.tire > 0 ? 0.8 : 0), 12, dt); foe.fouet.eclat.value = ease(foe.fouet.eclat.value, coup || lasso ? 1 : 0.25, 12, dt);
}
function animate(dt, time) {
  if (reel) return playback();
  if (!duel || mode === 'end' || mode === 'menu') {
    const m = star || (shown === 'foe' ? foe : hero), up = !star && view === 'epee' && m === hero ? 1 : 0; hero.root.visible = m === hero; foe.root.visible = m === foe; const paire = twin && m === foe ? 0.46 : 0; if (twin) { twin.root.visible = !!paire; twin.root.matrixAutoUpdate = true; } slide = ease(slide, 0, 9, dt);
    Object.assign(m, { wind: 0, side: 0, lunge: 0, arm: 0, steel: 0, stand: 1, s: 0, base: 0, fwd: 0, vz: 0, cheer: ease(m.cheer, star === hero ? 1 : 0, 6, dt), salute: ease(m.salute, up, 6, dt) });
    if (m.o.jeu) m.joue(star === m ? 'gagne' : 'repos');
    m.root.rotation.y = Math.PI + 0.12 - slide * 1.4 + spin; m.root.position.set(-slide * 1.6 - paire * coteDe(m) * -1, FLOOR, 1); m.target.set(0.3, 1.3, 3); m.swing(dt); m.update(time, dt); m.root.updateMatrixWorld(true);
    if (paire) { const t = twin; Object.assign(t, { wind: 0, side: 0, lunge: 0, arm: 0, steel: 0, stand: 1, s: 0, base: 0, fwd: 0, vz: 0, cheer: 0, sword: null }); t.joue(star === m ? 'gagne' : 'repos'); t.root.rotation.y = m.root.rotation.y; t.root.position.set(-slide * 1.6 + paire * coteDe(t), FLOOR, 1.12); t.target.set(-0.3, 1.3, 3); t.swing(dt); t.update(time + 1.7, dt); t.root.updateMatrixWorld(true); }
    return;
  }
  hero.root.visible = foe.root.visible = true; sfx.arme = duel.him.gauche ? 'dague' : foe.o.sword?.kind || '';
  { const h = duel.him; foe.tranche = duel.don === 'seraphine' && duel.bind?.croc ? (duel.bind.s > 0 ? 1.9 : 4.28) : duel.don === 'seraphine' && h.coupe && ['prep', 'lunge'].includes(h.state) ? (h.line > 0 ? -0.6 : h.state === 'prep' ? 3.88 : 4.6) : h.coupe && h.coupe !== 'haut' && ['prep', 'lunge'].includes(h.state) ? -h.line * Math.PI / 2 : duel.foe.deux === 'faux' ? 1.35 : duel.foe.deux === 'hache' ? (h.state === 'guard' ? 1.35 * (h.leve ?? 1) : h.state === 'prep' ? 0.85 : h.plante ? 0.75 : 0.45) : 0; const lv = LEVE[duel.don] && mode === 'fight' && !duel.over && h.state === 'guard' && duel.me.state !== 'lunge' && !duel.bind && !(h.hi < -0.3) && !h.baisse ? LEVE[duel.don] : 0; foe.leve = ease(foe.leve || 0, lv, lv > (foe.leve || 0) ? 5 : 16, dt); foe.lat = (duel.thetaV || 0) * Math.max(1.2, h.z - duel.me.z); }
  { const d = duel, h = d.him, vif = !d.over && mode === 'fight';
    if (foe.bouclier) { foe.couvre = vif ? (d.couvert ? 1 : 0) : mode === 'ready' ? 1 : foe.couvre ?? 1; foe.heurt = ease(foe.heurt || 0, vif && h.coupe === 'heurt' ? (h.state === 'lunge' ? 1 : 0.12) : 0, h.state === 'lunge' ? 22 : 9, dt); }
    if (foe.o.jeu === 'goro') { const up = vif && h.baisse > 0 && h.state === 'guard' ? 1 : 0; if (up) foe.shikoS = d.shiko || 1; foe.shiko = up ? ease(foe.shiko || 0, 1, 11, dt) : Math.max(0, (foe.shiko || 0) - dt * 8.5); }
    if (foe.fouet) fouetter(dt, d, h, vif); }
  const { me, him } = duel, hail = mode === 'salute'; if (hail) saluteT += dt; else if (duel.over) overT += dt;
  const T = duel.over && mode === 'fight' ? lastTouch : null, joy = overT > 0.36 ? 1 : 0, wins = [T?.me && !T.him, T?.him && !T.me];
  { const d = duel, h = d.him; foe.dagO = ease(foe.dagO || 0, d.ecarte ? 1 : 0, 13, dt); foe.nue = d.nue ? 1 : 0; foe.serie = !d.over && d.don === 'triana' && d.vague > 0; foe.vivace = d.don === 'triana' && !d.over && h.state === 'guard' && !h.baisse ? 1 : 0; croiseT = Math.max(0, croiseT - dt); foe.gauche = !h.gauche || d.over && overT > 0.4 ? 0 : h.state === 'prep' ? 0.35 : h.state === 'lunge' ? 1 : 0.6; foe.saisit = d.travers > 0.4; foe.range = d.range > 0 && h.baisse > 0 ? 1 - clamp(h.baisse / d.range, 0, 1) : undefined; { const c = d.bind?.croc, { h: a, t: b } = me.sword; foe.recul = c ? clamp(Math.hypot(...a.map((v, i) => v + (b[i] - v) * 0.66 - h.sword.h[i])) - 1.16, -0.6, 0.15) : 0; } if (d.prisT > 0) { const { h: a, t: b } = me.sword; foe.dagP = foe.root.worldToLocal(spot(a.map((v, i) => v + (b[i] - v) * 0.62))); } else if (croiseT > 0 && d.don === 'triana' && !h.gauche) foe.dagP = V(0, 0, 0.34).applyMatrix4(foe.weapon.matrixWorld).applyMatrix4(foe.root.matrixWorld.clone().invert()); else foe.dagP = null; }
  // Le corps d'abord, puis l'acier entre ces deux corps, puis les bras qui tiennent l'acier
  if (foe.root.matrixAutoUpdate === false) foe.root.matrixAutoUpdate = true;
  [[hero, me], [foe, him]].forEach(([f, p], i) => pose(f, p.z, hail ? { lunge: 0, arm: 0, side: 0, stand: 1, free: true, acte: 'salut', salute: saluteT > 0.3 && saluteT < 1.4 && !f.o.jeu ? 1 : 0 } : {
    arm: p.A, lunge: p.L, full: p.state === 'lunge' ? p.full : 0, prep: p.W, side: (i ? foe.mx : -1) * p.b * 0.6, guard: p.A < 0.2 ? Math.min(1, Math.abs(p.sword.vh[0]) * 0.45) : 0, coil: !i && coiled && p.state === 'guard' ? 1 : 0, brace: !duel.over && p.state === 'guard' && (i ? me.state === 'lunge' : duel.threat) ? 1 : 0, open: !duel.over && p.state === 'parried' && p.t < p.dur * 0.6 ? 1 : 0, stun: (1 - p.sword.grip) * 0.7, fleche: p.kind === 'fleche' && (p.state === 'lunge' || p.state === 'recover') ? 1 : 0,
    cheer: wins[i] ? joy * 0.85 : 0, sag: wins[1 - i] ? joy * 0.7 : i && duel.prie === 2 ? 0.75 : 0, tired: 1 - p.stam, free: joy && T && (wins[0] || wins[1]), ...(i && f.o.jeu && { calme: mode === 'fight' && !duel.over && !duel.threat && !duel.bind && him.state === 'guard' && me.state === 'guard' && !(duel.noirT > 0), acte: joy && wins[1] ? 'gagne' : joy && wins[0] ? 'perd' : '', stand: joy && (wins[0] || wins[1]) ? 1 : duel.don === 'edmund' && !duel.over ? 0.85 * duel.pied : 0 }) }, dt, time));
  const bodies = [hero.body(), foe.body(him.gauche)];
  if (cutSteel || hail) { duel.bodies = bodies; for (const [i, p] of [me, him].entries()) p.sword.set(...duel.intent(p, i)); duel.mem = {}; cutSteel = false; } else duel.steel(dt, bodies);
  for (const [f, p] of [[hero, me], [foe, him]]) { f.wield(p.sword, p.gauche); f.arms(time, dt); f.root.updateMatrixWorld(true); }
  if (['triana', 'devika'].includes(duel.don)) duel.mains = { G: foe.tient(true), R: foe.tient(false) };
  jumeler(dt, time, hail);
  if (mode === 'fight' && overT < 0.6) { tape.push({ t: time, h: hero.capture(), f: foe.capture(), F: foe, ...(twin && { g: twin.capture(), G: twin, d: [DUO.dx, DUO.dy, DUO.dz, DUO.ry], e: [twin.root.position.x, twin.root.position.y, 0] }) }); while (tape.length > 260 || (tape.length && time - tape[0].t > 1.7)) tape.shift(); }
}
function playback() {
  const t = Math.min(reel.to, reel.from + reel.t * (reel.to - reel.from) / 2.3); let i = tape.findIndex((x) => x.t >= t); if (i < 1) i = i < 0 ? tape.length - 1 : 1;
  const a = tape[i - 1], b = tape[i], k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1); hero.replay(a.h, b.h, k); if (!twin) foe.replay(a.f, b.f, k); else for (const [m, x, o] of [[a.F, a.f, a.d], [a.G, a.g, a.e]]) { const bf = b.F === m, y = bf ? b.f : b.g, p = bf ? b.d : b.e; m.root.matrixAutoUpdate = true; m.replay(x, y, k); m.root.position.x = o[0] + (p[0] - o[0]) * k; m.root.position.y = (m === a.F ? FLOOR : 0) + o[1] + (p[1] + (bf ? FLOOR : 0) - o[1] - (m === a.F ? FLOOR : 0)) * k; m.root.updateMatrixWorld(true); }
  hero.root.updateMatrixWorld(true); foe.root.updateMatrixWorld(true);
}
const VUE = { x: -0.72, y: 2.1, z: 0.46, lx: 0.17, ly: 0.98, fov: 71 }, HAUT = V(0, 1, 0), QA = new THREE.Quaternion();
let lean = 0, tight = 0, tour = 0, nearT = 0, filme = false;
/** Sa lame arrive : l'œil passe au-dessus de ta garde. Trois hauteurs, une seule lecture : ta lame d'un côté, la sienne de l'autre, le sol nu derrière. */
const CADRES = [
  { y: 2.4, z: 0.1, ly: 0.92, lz: 1.35, fov: 74, dy: -0.1, dz: 0.05, roll: 0 },
  { y: 2.2, z: 0.05, ly: 0.98, lz: 1.4, fov: 78, dy: -0.06, dz: 0.1, roll: 0 },
  { y: 2.55, z: 0.02, ly: 0.88, lz: 1.3, fov: 72, dy: -0.12, dz: 0.08, roll: 0 },
];
const plan = { n: 0, t: 0, fin: -9, cadre: CADRES[0], roll: 0 };
function choisir() { const l = [0, 1, 2].filter((n) => n !== plan.n); plan.n = plan.force ?? l[Math.floor(Math.random() * l.length)]; plan.t = 0; plan.cadre = CADRES[plan.n]; plan.roll = plan.cadre.roll * duel.him.line; }
const TETE = new THREE.Vector3();
function shoot(dt, time) {
  const tall = innerHeight > innerWidth, e = V(), l = V(); let fov = tall ? 50 : 40, k = 7;
  if (reel) {
    const m = (hero.root.position.z + foe.root.position.z) / 2, d = tall ? 6.2 : 4.9, a = 0.1 + reel.t * 0.05;
    e.set(-d * Math.cos(a), 1.35, m - d * Math.sin(a)); l.set(0, tall ? 0.72 : 0.8, m); fov = tall ? 62 : 38; if (reel.t < 0.05) cut = true;
  } else if (mode === 'salute' && foe.o.jeu) {
    // Une légende se présente de près : on la découvre en pied, puis la caméra s'approche à mesure qu'elle joue son entrée
    const q = smooth(0, 3, saluteT), z = foe.root.position.z, d = (tall ? 4.7 : 3.8) - 0.45 * q, a = 0.46 - 0.2 * q; e.set(-d * Math.sin(a), 1.12 + 0.2 * q, z - d * Math.cos(a)); l.set(0, tall ? 0.66 + 0.05 * q : 0.95, z); fov = tall ? 50 : 40; k = 5;
  } else if (mode === 'salute') {
    const a = 0.04 + 0.05 * saluteT, d = tall ? 7.2 : 6; e.set(-d * Math.cos(a), 1.3, -d * Math.sin(a)); l.set(0, tall ? 0.45 : 0.8, 0); fov = tall ? THREE.MathUtils.clamp(2 * Math.atan(2.45 / (7.2 * camera.aspect)) * 57.3, 50, 74) : 36; k = 4;      // les deux tireurs en entier, quel que soit l'écran
  } else if (!duel || mode === 'menu' || mode === 'end') {
    const a = Math.sin((time - bercer) * 0.25) * (world.monde ? 0.06 : 0.12) - (world.monde ? 0.33 : 0.1), d = 5; e.set(Math.sin(a) * d, 1.5, 1 - Math.cos(a) * d); l.set(tall ? 0 : 0.75, tall ? 0.9 : 0.98, 1); fov = tall ? 41 : 28; k = 3; if (star && tall) { l.y = 0.5; fov = 52; }
    if (!star) {                                            // les menus occupent le bas : le personnage se tient au-dessus
      // cadre : milieu et taille de ce qu'on montre, dans la place laissée libre au-dessus du panneau
      const hy = (view === 'foe' ? foe : hero).head.position.y || 1.6, { cy, V0, ly } = cadrer(hy, view, tall);
      k = 6; fov = Math.atan(V0 / 10) * 114.6; if (view === 'epee') e.x += 0.9; e.y = cy + 0.3; l.set(tall ? 0 : V0 * decale(), ly, 1); }
  } else {
    const hz = hero.gz ?? duel.me.z, fz = foe.gz ?? duel.him.z, p = hero.lunge;
    if (duel.aLaMain) {      // un seul cadre, du début à la fin : au-dessus de ta garde, les deux lames au milieu
      const c = clamp(fz - hz - 2.5, -0.6, 1.4); near = tour = 0;
      e.set(VUE.x, VUE.y - 0.06 * p, hz - VUE.z + 0.2 * p - 0.16 * c); l.set(VUE.lx, VUE.ly, hz * 0.4 + fz * 0.6); fov = tall ? VUE.fov : 46; k = 11; tight = ease(tight, duel.ralenti ? 1 : 0, duel.ralenti ? 20 : 14, dt); fov -= 3.5 * tight;
    } else {
    // De dos, par-dessus l'épaule armée : on lit la distance et sa lame
    const m = hz * 0.35 + fz * 0.65;
    // Par-dessus la main armée : le croisement des lames est au centre de l'image
    lean += (Math.max(0, -duel.me.b) - lean) * Math.min(1, dt * 5); e.set((tall ? -1.3 : -1.5) - 0.42 * lean, 2 - 0.08 * p, hz - (tall ? 1.7 : 1.95) + 0.25 * p); l.set(tall ? 0.02 + 0.2 * clamp(fz - hz - 2.5, 0, 1.2) : -0.1, tall ? 1.08 : 1, m); fov = (tall ? 54 : 42) + clamp(hero.vz, -2.8, 2.5) * 1.3 - 3 * p; k = 11;
    // Le moment de vérité : l'œil vient se placer derrière ta garde. Les deux lames, en grand, et le côté d'où vient la sienne
    near = ease(near, lent() ? 1 : duel.him.lu && duel.threat || nearT > 0 ? 0.94 : 0, lent() || duel.me.state === 'parried' ? 9 : 5, dt); nearT = lent() ? 0.32 : duel.me.state === 'parried' && !duel.over ? Math.max(nearT, 0.4) : nearT - dt;
    tight = ease(tight, duel.bind ? 1 : mode === 'fight' && !duel.over && duel.him.state === 'parried' ? 0.6 : duel.face && mode === 'fight' ? 0.55 : 0, 7, dt); fov -= 8 * tight; if (duel.bind) e.x += duel.bind.s * duel.bind.k * 0.12;
    // À toi : l'œil s'avance vers lui, son buste au centre. Le même mouvement à chaque fois : on apprend à le reconnaître
    tour = ease(tour, mode === 'fight' && duel.atoi ? 1 : 0, duel.atoi ? 7 : 5, dt); if (tour > 0.01) { e.lerp(V(tall ? -0.62 : -0.85, 1.72, hz - 0.5), 0.4 * tour); l.lerp(V(0, tall ? 0.92 : 1, fz), tour);  }
    const cle = lent() ? 'pare' : ''; if (cle && cle !== filme && time - plan.fin > 0.9) choisir(); if (cle) { filme = cle; plan.fin = time; plan.t += dt; } else if (time - plan.fin > 0.9) filme = '';      // un échange, un seul cadre
    if (near > 0.01) {
      // Droit devant, sans suivre sa lame : à gauche de l'image elle vient de gauche, à droite elle vient de droite
      const c = plan.cadre, q = 1 - Math.exp(-1.6 * plan.t), av = 0.1 + 0.72 * hero.lunge;      // fendu, le corps s'avance : l'œil aussi
       e.lerp(V((c.x || 0) * duel.him.line, c.y + c.dy * q, hz + c.z + c.dz * q + av), near); l.lerp(V(0, c.ly, hz + c.lz + av * 0.8), near); fov += (c.fov + (c.df || 0) * q - (tall ? 0 : 26) - fov) * near; k = 11 + 15 * near;
    }
    }
    // La touche, vue de trois quarts, sans couper ni s'arrêter : les deux tireurs, la piste, et la salle qui s'allume
    if (duel.over && lastTouch && mode === 'fight') { const h = duel.aLaMain && lastTouch.him && !lastTouch.me ? 0.08 : 0, q = smooth(h, h + 0.7, overT), m = (hz + fz) / 2; e.lerp(V(tall ? -2.5 : -3, 1.75, m - (tall ? 3.5 : 3)), q); l.lerp(V(0, tall ? 1.05 : 1, m + 0.25), q); fov += ((tall ? 60 : 44) - fov) * q; k = 6; }
  }
  const cut0 = cut;
  if (cut) { eye.copy(e); look.copy(l); camera.fov = fov; cut = false; } else { const q = 1 - Math.exp(-k * dt); eye.lerp(e, q); look.lerp(l, q); }
  hero.head.visible = !(near > 0.12 && eye.z > hero.head.getWorldPosition(TETE).z - 0.42) || mode !== 'fight';      // on regarde par son masque : il s'efface
  camera.position.copy(eye); kickX = ease(kickX, 0, 11, dt); punch = ease(punch, 0, 6, dt); if (!still && !reel) camera.position.x -= kickX; shake = ease(shake, 0, 9, dt);
  if (!still && shake > 0.02) camera.position.add(V((Math.random() - 0.5) * 0.04 * shake, (Math.random() - 0.5) * 0.04 * shake, 0));
  camera.lookAt(look); if (duel?.theta && !reel && mode !== 'menu' && mode !== 'end') { const a = duel.theta * 0.42 * (1 - 0.75 * near), p = camera.position, z = hero.root.position.z; p.z -= z; p.applyAxisAngle(HAUT, a); p.z += z; camera.quaternion.premultiply(QA.setFromAxisAngle(HAUT, a)); }
  if (!still && !reel) camera.rotateZ(kickX * 0.14 + plan.roll * near + world.roulis * 0.035), !still && !reel && duel && camera.rotateX(-(duel.houle ?? 0) * 0.045); baseFov = cut0 ? fov : ease(baseFov, fov, 6, dt); camera.fov = baseFov - (still || reel ? 0 : punch * 5); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

// --- Calque 2D : on lit les lames, et une aide discrète montre le geste ------
const ghost = { t: 0, k: 0, key: '', side: 0 };
/** Le geste attendu maintenant : un côté vers lequel glisser (-1, +1), « tape », ou rien. */
function gesture() {
  if (duel.bind) return duel.bind.heave > 0 ? -duel.bind.s : duel.bind.s;
  if (duel.lis) return duel.lis.on ? -duel.lis.c : 0;
  const h = duel.him; if (h.state === 'lunge' && (h.vide || h.lu) || h.coupe === 'croc' && h.state === 'prep') return 0; if (duel.slowT > 0 || duel.threat && h.t < h.dur * 0.7 || h.state === 'prep' && !h.fake && !duel.flou && h.t > h.dur * 0.25) return duel.dedans ? 'haut' : duel.charge ? 'bas' : h.line;
  return duel.atoi ? 'tape' : 0;
}
/** Un doigt fantôme : il glisse du bon côté, ou bat sur place quand il faut taper. */
function helper(dt, u) {
  const want = aided && duel && !duel.aLaMain && mode === 'fight' && !duel.over ? gesture() : 0;
  if (want && String(want) !== ghost.key) Object.assign(ghost, { key: String(want), side: want, t: 0 }); ghost.t += dt; ghost.k = ease(ghost.k, want ? 1 : 0, want ? 22 : 12, dt); if (!want && ghost.k < 0.02) { ghost.k = 0; ghost.key = ''; return; }
  // Un trait de lumière blanc, fin, juste au-dessus du pouce ; une ombre légère le détache des tenues claires
  const run = 150 * u, m = run / 2 + 16 * u, x = Math.max(m, Math.min(innerWidth - m, stick ? stick[0] : innerWidth / 2)), y = stick ? Math.max(innerHeight * 0.45, stick[1] - 74 * u) : innerHeight * 0.72, tape = ghost.side === 'tape', [bx, by] = tape && duel.bodies ? toScreen(spot(mix(duel.bodies[1].parts[0][1], duel.bodies[1].parts[0][2], 0.6))) : [], q = still ? 0.6 : (ghost.t / (tape ? 0.55 : 0.75)) % 1;
  const glow = (c, b) => { g.shadowColor = c; g.shadowBlur = b * u * fxr; };
  const ball = (px, r, a, py = y) => { g.globalAlpha = a * ghost.k; g.fillStyle = '#fff'; for (const [c, b] of [['rgba(8,10,26,.8)', 7], ['rgba(190,215,255,1)', 14]]) { glow(c, b); g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); } glow('transparent', 0); };
  if (tape) { g.beginPath(); g.arc(bx, by, (8 + 20 * q) * u, 0, 7); g.globalAlpha = (1 - q) * 0.9 * ghost.k; glow('rgba(190,215,255,.9)', 8); stroke('#fff', 2 * u); ball(bx, (still ? 7 : 6.5 + Math.cos(q * 6.283)) * u, 1, by); g.beginPath(); g.arc(bx, by, 9.5 * u, 0, 7); g.globalAlpha = 0.45 * ghost.k; stroke('#0a0c1c', 2 * u); }
  else {
    // Le geste se lit là où sont les yeux : un trait de lumière part de ta lame et file jusqu'à la sienne. S'il charge, il descend vers toi
    const haut = ghost.side === 'haut', bas = haut || ghost.side === 'bas', s = bas ? 1 : ghost.side, W = innerWidth, H = innerHeight, pt = (f, k) => toScreen(V(0, 0, f.weapon.L * k).applyMatrix4(f.handR.matrixWorld)), gros = lent() ? 1 : 0.55;
    let ax, ay, bx2, by2; if (bas) { ax = bx2 = W / 2; ay = H * (haut ? 0.7 : 0.42); by2 = H * (haut ? 0.42 : 0.7); } else { const a = pt(hero, 0.45)[0], c = W / 2; ax = clamp(a, 40 * u, W - 40 * u); if ((c - ax) * s < 20 * u) ax = c - s * 70 * u; bx2 = c + s * Math.min(W * 0.38, 190 * u); ay = by2 = H * 0.5; }
    const p = still ? 1 : 1 - (1 - Math.min(1, q * 1.5)) ** 3, fin = Math.min(1, (1 - q) * 6), vu = !bas && duel.me.gx === s ? 0.5 : 1, X = ax + (bx2 - ax) * p, Y = ay + (by2 - ay) * p, L = (c, w, a, x1, y1) => { g.globalAlpha = a * ghost.k * vu; g.beginPath(); g.moveTo(ax, ay); g.lineTo(x1, y1); stroke(c, w); };
    g.lineCap = 'round'; glow('rgba(6,8,20,.9)', 8); L('rgba(255,255,255,.35)', 2 * u, gros, bx2, by2);      // le chemin, toujours visible
    const gr = g.createLinearGradient(ax, ay, X + 0.1, Y + 0.1); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, '#fff'); for (const [c, b] of [['rgba(6,8,20,.9)', 7], ['rgba(200,225,255,1)', 14]]) { glow(c, b); L(gr, 6 * u, fin * gros, X, Y); } glow('transparent', 0);
    ball(X, 9 * u, fin * gros * vu, Y);
  }
  g.globalAlpha = 1;
}
const fx = $('#fx'), g = fx.getContext('2d'); let fxr = 1;
const toScreen = (v) => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
const stroke = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
/** La touche : un éclat blanc, un filet de lumière qui traverse l'image, et la salle prend un instant la couleur de la lampe. */
function touche(q, [x, y], u) {
  const W = innerWidth, k = still ? 0.4 : 1; g.save(); g.globalCompositeOperation = 'lighter';
  const r = (50 + 120 * Math.sqrt(q)) * u, h = g.createRadialGradient(x, y, 0, x, y, r), a = (1 - q) ** 3 * k; h.addColorStop(0, `rgba(255,250,238,${a})`); h.addColorStop(0.25, `rgba(255,226,180,${0.4 * a})`); h.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = h; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  const l = W * (0.25 + 0.6 * Math.sqrt(q)); for (const [w, o] of [[7 * u, 0.22], [1.6 * u, 0.95]]) { const s = g.createLinearGradient(x - l, 0, x + l, 0); s.addColorStop(0, 'rgba(255,240,215,0)'); s.addColorStop(0.5, `rgba(255,248,235,${o * a})`); s.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = s; g.fillRect(x - l, y - w * (1 - q) / 2, 2 * l, w * (1 - q)); }
  g.restore();
}
/** Le bord de l'écran rougeoie du côté d'où vient le coup. */
function danger(k) {
  const W = innerWidth, H = innerHeight, h = duel.him, x = h.line > 0 ? W : 0, gr = duel.dedans ? g.createLinearGradient(0, H * 0.94, 0, H * 0.6) : duel.charge ? g.createLinearGradient(0, H * 0.06, 0, H * 0.4) : g.createLinearGradient(x, 0, x - h.line * W * 0.5, 0);
  gr.addColorStop(0, `rgba(255,70,40,${0.5 * k})`); gr.addColorStop(1, 'rgba(255,80,45,0)'); g.fillStyle = gr; g.fillRect(0, H * 0.075, W, H * 0.85);
}
/** Une lame qui luit, plus large là où elle est plus proche de l'œil. */
function lueur(f, halo, coeur, k, u, gros = 1) {
  if (f.o.sword?.kind === 'massue' || f.fouet && !f.dagS) return;      // une massue, un fouet : rien à souligner
  const arme = f.dagS ? f.outil : f.weapon, w = arme.matrixWorld, { L, fil } = arme, bas = { lance: L - 0.36, baton: L - 0.2 }[f.o.sword?.kind] || 0.1, pts = []; for (let i = 1; i <= 14; i++) { const [, y0, z] = fil ? fil[i] : [0, 0, bas + i / 14 * (L - bas)], q = clamp((z - 0.1) / (L - 0.1), 0, 1), c = Math.sin(Math.PI * q ** 1.15), [up = 0, squash = 0, side = 0] = f.dagS ? [] : f.bow || [], v = V(side * c, up * c + (fil ? y0 : arme.cambre?.(z) || 0), z - q * squash).applyMatrix4(w), d = -v.clone().applyMatrix4(camera.matrixWorldInverse).z; if (d < 0.14) break; pts.push([...toScreen(v), clamp(5.2 / d, 2.6, 13) * u * (1 - 0.35 * i / 14)]); }
  if (pts.length < 2) return; g.globalAlpha = veil * k; g.lineCap = 'round';
  for (const [m, c, blur] of [[1.5, `rgba(${halo},${gros > 1 ? 0.6 : 0.4})`, 22], [0.75, `rgba(${coeur},.95)`, 8]]) { g.shadowColor = `rgba(${halo},1)`; g.shadowBlur = blur * u * fxr; g.fillStyle = c; g.beginPath(); const side = (s) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - s * (b[1] - a[1]) / l * p[2] * m * gros / 2, p[1] + s * (b[0] - a[0]) / l * p[2] * m * gros / 2]; }); [...side(1), ...side(-1).reverse()].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.fill(); }
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.globalAlpha = 1;
}
/** Le chemin des deux pointes, juste avant la touche. Quand c'est toi qui la reçois, il reste allumé un instant : on voit par où il est passé, et où tu étais. */
const sillage = []; let chemin = null;
function suivi(dt, fight, u) {
  if (fight) { chemin = null; sillage.push([time, tipOf(hero), tipOf(foe)]); while (sillage.length && time - sillage[0][0] > 0.42) sillage.shift(); return; }
  if (!(duel.over && mode === 'fight' && lastTouch)) { sillage.length = 0; chemin = null; return; }
  if (!lastTouch.him || lastTouch.me || duel.reason === 'sortie') return; chemin ||= { l: sillage.splice(0), t: 0 }; const a = 1 - THREE.MathUtils.smoothstep(chemin.t += dt, 0.85, 1.35); if (a <= 0) return;
  for (const [k, c, w] of [[1, '43,255,148', 3], [2, '255,62,40', 5]]) { const p = chemin.l.map((q) => toScreen(q[k])); g.shadowColor = `rgba(${c},1)`; g.shadowBlur = 12 * u * fxr; for (let i = 1; i < p.length; i++) { const q = i / p.length; g.globalAlpha = a * q * q; g.beginPath(); g.moveTo(...p[i - 1]); g.lineTo(...p[i]); stroke(`rgb(${c})`, w * u * (0.35 + 0.65 * q)); } } g.shadowBlur = 0; g.globalAlpha = 1;
}
/** Les essais : rien ne dit où aller. Les deux lames luisent, plus fort quand le temps se retient ; sous le pouce, la main et la résistance qu'elle rencontre. */
const traces2 = []; let allumees = null;
function acier(dt, fight, u) {
  veil = ease(veil, !fight ? 0 : duel.ralenti ? 1 : 0.42, duel.ralenti ? 34 : 16, dt);   allumees = [hero, foe]; if (mode === 'fight' && !duel.over) carnet.image(dt, duel, stick); const fin = duel.over && lastTouch && mode === 'fight' && overT < 1.1 && duel.reason !== 'sortie' ? (1 - overT / 1.1) ** 0.6 : 0;
  // Le temps se fige : la salle s'éteint d'un coup, les deux lames restent allumées. Il repart : tout se rallume plus fort, puis se pose
  figeT = duel.ralenti ? ease(figeT, 1, 40, dt) : ease(figeT, 0, 30, dt); eclair = ease(eclair, 0, 7, dt); renderer.toneMappingExposure = 1 - 0.62 * figeT + 0.3 * eclair * (1 - figeT);
  for (const [f, c, m] of [[hero, '#2bff94', lastTouch?.me], [foe, '#ff2a18', lastTouch?.him]]) f.weapon.luire?.(Math.max(fight ? 0.35 + 0.65 * veil + 1.9 * figeT : 0, m ? fin * 1.3 : f === hero && chemin ? fin * 0.9 : 0), c);
  suivi(dt, fight, u); if (!fight) { traces2.length = 0; return; }
  const p = PISTES[bout.o.essai].pouce;
  if (p === 'trait') { if (stick && !traces2.length) traces2.push({ p: [], t: 0 }); if (stick) traces2.at(-1).p.push([...stick, 0]); for (const T of traces2) { for (const q of T.p) q[2] += dt; T.p = T.p.filter((q) => q[2] < 0.28); g.shadowColor = 'rgba(190,215,255,.9)'; g.shadowBlur = 10 * u * fxr; for (let i = 1; i < T.p.length; i++) { const a = T.p[i - 1], b = T.p[i], k = 1 - b[2] / 0.28; g.globalAlpha = k * 0.9; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); stroke('#fff', (1 + 4 * k) * u); } g.shadowBlur = 0; g.globalAlpha = 1; } while (traces2.length > 1 && !traces2[0].p.length) traces2.shift(); return; }
  if (!stick) return; const [x, y] = stick; g.beginPath(); g.arc(x, y, 26 * u, 0, 7); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); stroke('rgba(255,255,255,.5)', 1.5 * u);
}
function overlay(dt, now) {
  if (allumees && !duel?.aLaMain) { figeT = eclair = 0; renderer.toneMappingExposure = 1; for (const f of allumees) f.weapon?.luire?.(0, '#000'); allumees = null; } if (fx.hidden !== !duel) fx.hidden = !duel; if (!duel) return;
  g.setTransform(fxr, 0, 0, fxr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.lineCap = g.lineJoin = 'round';
  const fight = duel && mode === 'fight' && !duel.over, u = Math.min(innerWidth, 460) / 390;
  if (flash && (flash.t += dt * 1.5) < 1) touche(flash.t, toScreen(flash.mine && plaie ? saignee() : flash.p), u);
  if (duel.aLaMain) return acier(dt, fight, u);
  veil = ease(veil, !fight ? 0 : lent() ? 1 : duel.him.lu && duel.threat && !duel.him.met ? 0.7 : 0, 22, dt);
  if (veil > 0.02) {                                        // le ralenti se voit : deux bandes noires, l'image se vide de ses couleurs
    const W = innerWidth, H = innerHeight, h = H * 0.075 * veil; g.fillStyle = '#0c0f26'; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h);
    if (lent()) { const k = duel.lis?.on ? duel.lis.t / duel.lis.full : duel.slowT / duel.slowFull; g.fillStyle = '#fff'; g.fillRect(W / 2 - W * 0.3 * k, H - h - 3, W * 0.6 * k, 3); }
  }
  { const h = duel.him; alerte = ease(alerte, !fight || h.lu || h.vide ? 0 : duel.slowT > 0 ? 1 : h.state === 'prep' && !h.fake && !duel.flou ? 0.6 : 0, 14, dt); if (alerte > 0.02) danger(alerte); }
  if (braise > 0.05 && fight) { const v = veil, k = Math.min(1, braise / 3); veil = Math.min(1, 0.45 + 0.55 * k) * Math.min(1, braise); lueur(foe, k > 0.9 ? '255,176,70' : `255,${Math.round(70 + 90 * k)},20`, k > 0.9 ? '255,252,240' : k > 0.6 ? '255,214,130' : '255,140,70', 1.1 + 0.8 * k, u, 1.15 + 0.75 * k); veil = v; }      // le fer rouge éclaire
  if (veil > 0.02 && fight && (duel.him.state === 'lunge' || duel.lis?.on)) { lueur(hero, '50,225,130', '220,255,235', 0.75, u, 0.6); lueur(foe, '255,70,40', '255,226,205', 0.9, u, 0.6); }
  if (duel.over && lastTouch && mode === 'fight' && overT < 1.1 && duel.reason !== 'sortie') { const v = veil, a = (1 - overT / 1.1) ** 0.6; veil = a; if (lastTouch.me) lueur(hero, '50,225,130', '220,255,235', 1, u, 0.7); if (lastTouch.him) lueur(foe, '255,70,40', '255,226,205', 1, u, 0.7); veil = v; }      // la lame qui a touché reste allumée
  if (mode === 'fight') apprend();
  helper(dt, u);
  if (!fight) return;
  if (stick) { g.beginPath(); g.arc(stick[0], stick[1], 30 * u, 0, 7); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); stroke('rgba(255,255,255,.85)', 3 * u); }
}
function resize() {
  fit(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  fxr = Math.min(devicePixelRatio, 2); fx.width = innerWidth * fxr; fx.height = innerHeight * fxr; cut = true;
}
addEventListener('resize', () => { resize(); if (mode === 'menu') ui.draw(true); });

let last = performance.now(), time = 0, beat = 0;
/** Au menu, les ombres se contentent d'une image sur deux. */
function draw() { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = mode !== 'menu' || beat++ % 2 === 0 || cut; const v = voltige(), o = ronde(true); tendre(); graver(Math.min(0.05, time - gravT)); gravT = time; renderer.render(scene, camera); if (o) ronde(false); if (v) { foe.root.matrixAutoUpdate = true; foe.root.updateMatrix(); foe.root.updateMatrixWorld(true); } }
// La fluidité avant la définition : on mesure par paquets, on baisse d'un cran, on garde le réglage pour la prochaine fois
let gaps = [], lite = false, before = 0, tries = 0, floor = 1;
function pace(gap) {
  if (mode === 'menu' && (posted || moving || sewing || time < 6)) { gaps = []; return; }      // un monde se construit : ce n'est pas le rythme du jeu
  if (gap > 120 || document.hidden || hold || ratio <= floor && lite) return; gaps.push(gap); if (gaps.length < 45) return;
  const mid = gaps.sort((a, b) => a - b)[22]; gaps = []; if (mid < 18.5) { before = 0; return; }
  if (before && mid > before * 0.93 && ++tries > 1) { floor = 9; lite = true; ratio = Math.min(full, 1.5); store.set({ nettete: ratio }); return fit(); }      // écran bridé à 30 images : inutile de sacrifier la netteté
  before = mid; if (ratio > floor) { ratio = Math.max(floor, ratio * 0.84); store.set({ nettete: Math.max(1, ratio) }); fit(); } else { lite = true; world.lighten(); }
}
const fit = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); };
let manual = false, was = false;
function frame(now) {
  if (manual) return;
  const gap = now - last, real = clamp(gap / 1000, 0, 0.05); last = now; pace(gap); if (!document.hidden && hold !== was) { was = hold; $('#stop').hidden = hold; }
  if (mode === 'menu' && !$('#menu').hidden) settle(); if (!hold) advance(real, now); draw(); requestAnimationFrame(frame);
}
/** Les fils de la marionnettiste : trois traits d'or, tendus vers les cintres. */
const fils = (() => { const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); g0.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 0.82, 0.5, 0.05, 0.03, 0.01, 1, 0.82, 0.5, 0.05, 0.03, 0.01, 1, 0.82, 0.5, 0.05, 0.03, 0.01]), 3)); const m = new THREE.LineSegments(g0, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; m.visible = false; duo.add(m); return m; })();
/** Ce que le duel raconte au décor : la pluie qui se fige, l'ombre sur la toile, le tour du phare. */
let noirci = 1, auBord = false;
function conte(dt, real, now) {
  const d = duel && (mode === 'fight' || mode === 'ready') ? duel : null, don = d?.don;
  jeu.tourne = d?.echange > 0 ? 1 : 0; jeu.bord = ease(jeu.bord || 0, don === 'goro' && !d.over ? clamp((-d.me.z - 3.7) / 2.8, 0, 1) : 0, 6, real); if (don === 'goro' && mode === 'fight' && !d.over) { const pres = d.me.z < -5; if (pres && !auBord) { auBord = true; sfx.taiko(0.7); after(0.32, () => sfx.taiko(0.9)); buzz([20, 60, 30]); info('Le bord est tout près : riposte !'); after(1.6, () => info('')); } else if (d.me.z > -4.3) auBord = false; }
  jeu.pluie = don === 'hojin' && d.suspens > 0 ? 0 : 1; jeu.ombre = don === 'lucrece' && mode === 'fight' ? d.ombre : null; jeu.phare = don === 'gaspard' ? d.faisceau : null;
  foe.patins = foe.o.jeu === 'oksana'; foe.droite = !d || d.me.state === 'lunge' || d.him.baisse > 0 || !!d.atoi || d.over; if (foe.coup) { if (d && !d.over) { sfx.patin(0.5 + 0.4 * foe.gl.A); at0.setFromMatrixPosition(foe.lames[foe.coup > 0 ? 'R' : 'L'].matrixWorld); burst(V(at0.x, FLOOR + 0.02, at0.z), 5, 0.0024, 1, 0.28, V(-0.4 * foe.coup, 0.15, 0.3 * Math.sign(foe.gl.D)), GIVRE); } foe.coup = 0; } penche = ease(penche, d && don === 'oksana' && d.him.state === 'guard' ? 0.05 * d.patine : 0, 4, dt);
  monteV += (-monte * 170 - monteV * 15) * Math.min(dt, 0.03); monte += monteV * Math.min(dt, 0.03);
  rosace.va(Math.max(dt, real * 0.4), now * 0.001, d && don === 'aldric'); jeu.grace = ease(jeu.grace, d?.prie ? 1 : 0, 3, real);
  if (don === 'hojin' && d.suspens <= 0) foe.pep = ease(foe.pep, foe.pep0, 3, dt);
  // Entre deux passages du faisceau, la nuit se referme : il ne reste que son fanal
  if (don === 'gaspard') { const f = (d.faisceau * 2) % 1, e = Math.min(f, 1 - f), v = 0.5 + 0.5 * Math.exp(-((e / 0.13) ** 2)); noirci = ease(noirci, d.over ? 1 : v, 9, real); world.eclipse(noirci); } else if (don === 'hojin' && d.suspens > 0) { noirci = ease(noirci, 0.62, 12, real); world.eclipse(noirci); } else if (noirci < 1) { noirci = Math.min(1, noirci + real * 5); world.eclipse(noirci); }
  if (foe.lampe) foe.lampe.userData.halo.scale.setScalar((0.85 + 0.5 * (1 - noirci)) * (1 + 0.03 * Math.sin(now * 0.017) + 0.02 * Math.sin(now * 0.041)));
}
/** Ses lames écrivent sur la glace : deux traits clairs qui s'effacent. */
const traces = (() => { const N = 72, g0 = new THREE.BufferGeometry(), P = new Float32Array(N * 18), A = new Float32Array(N * 6); g0.setAttribute('position', new THREE.BufferAttribute(P, 3)); g0.setAttribute('a', new THREE.BufferAttribute(A, 1));
  const m = new THREE.Mesh(g0, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(.93,.98,1.,v*.62);}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 2; duo.add(m); return { m, P, A, N, i: 0, age: new Float32Array(N).fill(9), last: { R: null, L: null } }; })();
function graver(dt) {
  const T = traces, on = T.m.visible = !!(foe.patins && foe.lames && foe.root.visible && !reel && ['fight', 'ready', 'salute'].includes(mode)); if (!on) { if (T.last.R) { T.last.R = T.last.L = null; T.age.fill(9); T.A.fill(0); } return; }
  for (const k of ['R', 'L']) { const v = at0.set(0, 0, 0.03).applyMatrix4(foe.lames[k].matrixWorld), l = T.last[k]; if (foe.feet[k].y > 0.02) { T.last[k] = null; continue; } if (!l) { T.last[k] = [v.x, v.z]; continue; } const dx = v.x - l[0], dz = v.z - l[1], n = Math.hypot(dx, dz); if (n < 0.055) continue; if (n > 0.9) { T.last[k] = [v.x, v.z]; continue; }
    const j = T.i++ % T.N, w = 0.0075, nx = -dz / n * w, nz = dx / n * w, y = FLOOR + 0.004, q = [l[0] + nx, l[1] + nz, l[0] - nx, l[1] - nz, v.x - nx, v.z - nz, v.x + nx, v.z + nz]; [0, 1, 2, 0, 2, 3].forEach((c, h) => T.P.set([q[c * 2], y, q[c * 2 + 1]], j * 18 + h * 3)); T.age[j] = 0; T.last[k] = [v.x, v.z]; }
  for (let j = 0; j < T.N; j++) { T.age[j] += dt; T.A.fill(Math.max(0, 1 - T.age[j] / 2.2) ** 1.5, j * 6, j * 6 + 6); } T.m.geometry.attributes.position.needsUpdate = T.m.geometry.attributes.a.needsUpdate = true;
}
function tendre() { const on = fils.visible = foe.o.jeu === 'lucrece' && foe.root.visible && !reel && !(duel?.over && lastTouch?.end && lastTouch.me); if (!on) return; const p = fils.geometry.attributes.position, h = foe.root.position; [[foe.handR, -0.2 * foe.mx], [foe.handL, 0.2 * foe.mx], [foe.head, 0]].forEach(([o, x], i) => { const v = o.getWorldPosition(at0); if (o === foe.head) v.y += 0.36; p.setXYZ(i * 2, v.x, v.y, v.z); p.setXYZ(i * 2 + 1, h.x + x, 4.2, h.z); }); p.needsUpdate = true; }
function advance(real, now) {
  let slow = 1; if (slows.length) { slow = slows[0][0]; if ((slows[0][1] -= real) <= 0) slows.shift(); }
  if (tuto && duel && mode === 'fight') { tuto.doigt = !!stick; $('#doigt').classList.toggle('pose', !!stick); tuto.tick(real); }
  const dt = duel && mode === 'fight' ? duel.tick(real * slow) : real * slow; time += dt; if (reel) reel.t += real;
  for (const t of [...timers]) if ((t.t -= real) <= 0 && timers.delete(t)) t.f();
  if (duel && mode === 'fight') {
    if (keys.size && duel.aLaMain) { const i = duel.input, [x, y] = arrows(), p = PISTES[bout.o.essai].pouce; if (p === 'pas') i.walk = y; else if (x || y) { i.x = clamp(i.x + x * real * 7, -1, 1); i.y = clamp(i.y + y * real * 7, -1, 1); } }
    else if (keys.size) { const i = duel.input; const [x, y] = arrows(); if (x) aimKeys(); else i.walk = y; }
  }
  for (const m of bits) if (m.visible) { const u = m.userData, h = Math.max(dt, real * 0.35), q = 1 - (u.t += h) / u.life; if (q <= 0) { m.visible = false; continue; } u.v.y -= 7 * h; u.v.multiplyScalar(Math.exp(-2.2 * h)); m.position.addScaledVector(u.v, h); trait(m, q); }
  if (saltoT && (saltoT += dt / 0.5) >= 1) saltoT = 0; if (tourT && (tourT += dt / 0.55) >= 1) tourT = 0; if (plieT && (plieT += dt / 0.46) >= 1) plieT = 0; conte(dt, real, now); monter(Math.max(dt, real * 0.3));
  { const c = duel && mode !== 'menu' && mode !== 'end' ? duel.blanc ? 3.4 + 0.5 * Math.sin(now * 0.03) : duel.chaud || 0 : 0; braise = ease(braise, c, 7, real); if (foe.o.jeu && (braise > 0.01 || foe.braise)) { foe.braise = braise > 0.01; foe.weapon.chauffe?.(foe.braise ? braise : 0); } }
  animate(dt, time); for (const f of [hero, foe]) if (f.land) { if (mode !== 'menu') sfx.step(f === hero ? 0.9 : 0.55); f.land = null; }
  { const u = glint.userData; u.t += Math.max(dt, real * 0.4); const q = u.t / 0.34; glint.visible = q > 0 && q < 1 && mode === 'fight'; if (glint.visible) { const l = Math.sin(Math.sqrt(q) * Math.PI); glint.position.copy(tipOf(foe)); glint.scale.setScalar((0.02 + 0.62 * l) * (0.12 + 0.88 * pres(glint.position, 0.3, 2.2))); glint.material.rotation = q * 0.9; glint.material.opacity = Math.min(1, l * 1.4); } }
  { const u = star2.userData; u.t += real; const q = u.t / 0.16; star2.visible = q < 1; if (star2.visible) { if (plaie && duel?.over && overT < 0.32) star2.position.copy(saignee()); star2.scale.setScalar(1.15 * u.k * (0.35 + 0.65 * Math.sqrt(q)) * (0.1 + 0.9 * pres(star2.position, 0.3, 2))); star2.material.opacity = (1 - q) ** 1.5; } }
  shoot(real, time); overlay(real, now);
  { const seul = star || (!duel || mode === 'menu' ? (foe.root.visible && !hero.root.visible ? foe : hero) : null), a = (seul || hero).root.position, b = (seul || foe).root.position; world.vise(a.x, a.z, b.z, Math.max(dt, real * 0.5)); }
  world.update(time, mode === 'fight' && lent() ? dt : Math.max(dt, real * 0.5), (foe.root.position.z + (hero.root.visible ? hero.root.position.z : foe.root.position.z)) / 2, mode === 'fight' ? (lent() ? 'slow' : duel?.bind ? 'bind' : 'fight') : mode, mode === 'fight' && duel?.open ? foe.root.position.z : null);
  for (const t of trails) t.update(dt);
}
resize(); world.setRound(rival, 'Assaut'); foeTrail = new Trail(foe, '#ffb39a'); trails.push(foeTrail); calmBody(hero);
if (import.meta.env.DEV || location.hash === '#test' || location.hash === '#beta') window.__game = { VUE, CLICHE, sfx, unlock, plan, cast: ROSTER, gesture, want, forge, get duel() { return duel; }, get mode() { return mode; }, get reel() { return reel; }, set sync(v) { sync = v; }, get ratio() { return ratio; }, start(...a) { sync = true; start(...a); }, lobby(...a) { sync = true; lobby(...a); }, ui, career, world, menu: (i) => { sync = true; lobby(); ui.S.duel.lui = ROSTER[i].id; ui.S.vise = null; ui.go({ tab: 'jouer', page: 'rapide' }); settle(); }, strike, dash, steer, camera, scene, get foe() { return foe; }, get hero() { return hero; },
  pas(dt) { manual = true; if (sync && mode === 'menu') settle(); advance(dt, last += dt * 1000); },
  tick(sec, until) { manual = true; for (let i = 0; i < sec * 60; i++) { if (sync && mode === 'menu') settle(); advance(1 / 60, last += 1000 / 60); if (until?.()) break; } draw(); return mode; }, store, renderer };
await warm(scene); live = true; last = performance.now(); mode = 'menu'; settle(); if (!early) { if (BETA) { effacer(); lobby('jouer', 'beta'); } else if (store.get().essais) { effacer(); lobby('jouer', 'essais'); } else reprendre(); } document.body.classList.remove('attend'); early?.(); requestAnimationFrame(frame); requestAnimationFrame(() => { document.body.classList.add('prete'); if (lancer.classList.contains('vu')) entrer(); });
// Tout le monde prend une avance pendant que tu regardes les menus
for (const f of [...CAST].reverse()) forge.ask(f.look, false); ui.stock().forEach((l) => forge.ask(l, false)); { const f = BOSS.find((x) => !career.c.legendes[x.id]) || BOSS[0]; forge.ask(f.look, false); setTimeout(() => forge.monde(f.monde), 1500); }
if (!BETA) setTimeout(provision, 2500);
// La carte graphique a tout oublié (trop longtemps en arrière-plan) : on rouvre la page, et le duel reprend où il en était
$('#c').addEventListener('webglcontextlost', () => { const go = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', go); let n = 0; try { n = +sessionStorage.getItem('perdu') || 0; sessionStorage.setItem('perdu', Date.now()); } catch { /* sans mémoire, une seule fois */ } if (Date.now() - n > 2e4) location.reload(); }; document.addEventListener('visibilitychange', go); setTimeout(go, 400); });
