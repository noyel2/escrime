import * as THREE from 'three';
import { V, mesh } from './shapes.js';

// Cinq salles, une même règle : la pénombre autour, la lumière sur la piste. Les murs sont peints, lumière comprise : ils ne coûtent rien à l'image.
const { PI, sin, cos, abs, floor } = Math, FLOOR = -0.75;
const rad = (x, cx, cy, r, stops) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); stops.forEach(([t, c]) => g.addColorStop(t, c)); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
const down = (x, y0, y1, stops, X, W) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => g.addColorStop(t, c)); x.fillStyle = g; x.fillRect(X, y0, W, y1 - y0); };
/** Halo chaud d'une applique : la lumière s'ajoute à ce qui est déjà peint. */
const halo = (x, cx, cy, r, c = '255,176,92', k = 1) => { x.save(); x.globalCompositeOperation = 'lighter'; rad(x, cx, cy, r, [[0, `rgba(${c},${0.62 * k})`], [0.18, `rgba(${c},${0.26 * k})`], [0.5, `rgba(${c},${0.08 * k})`], [1, `rgba(${c},0)`]]); x.restore(); };
/** Un mur peint, répété sur toute sa longueur. */
function wall(k, W, H, paint, list) {
  const [c, x] = k.canvas(W, H); paint(x, W, H); const map = k.texture(c); map.wrapS = THREE.RepeatWrapping;
  for (const [w, h, pos, ry, n, clear] of list) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * n); k.still(mesh(g, new THREE.MeshBasicMaterial({ map, fog: false, transparent: !!clear }), k.root, V(...pos), [0, ry, 0])); }
}
const around = (k, h, y, n, clear) => { const e = 6.6 + k.RE * 0.82, z = 12.6 + k.RN * 0.82, w = -(11 + k.RW * 0.82), L = z + 13, D = e - w; return [[D, h, [(e + w) / 2, y, z], PI, D / n, clear], [L, h, [e, y, z - L / 2], -PI / 2, L / n, clear], [L, h, [w, y, z - L / 2], PI / 2, L / n, clear]]; };
/** Flammes et ampoules : des points de lumière qui respirent. */
function glowers(k, list, size, color, wild = 0) {
  const [c, x] = k.canvas(64, 64); rad(x, 32, 32, 32, [[0, '#fff'], [0.2, 'rgba(255,255,255,.75)'], [0.45, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]);
  const g = new THREE.BufferGeometry(), col = new THREE.Color(color), C = new Float32Array(list.length * 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.flat()), 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  const o = new THREE.Points(g, new THREE.PointsMaterial({ size, map: k.texture(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); o.frustumCulled = false; k.root.add(o);
  return (t, house) => { for (let i = 0; i < list.length; i++) { const f = (0.62 + 0.38 * house) * (1 - wild * (0.5 + 0.25 * sin(t * 9 + i * 5) + 0.25 * sin(t * 14.3 + i * 2.1))); C[i * 3] = col.r * f; C[i * 3 + 1] = col.g * f; C[i * 3 + 2] = col.b * f; } g.attributes.color.needsUpdate = true; };
}
const arch = (x, cx, y0, w, h) => { x.beginPath(); x.moveTo(cx - w / 2, y0); x.lineTo(cx - w / 2, y0 - h + w / 2); x.arc(cx, y0 - h + w / 2, w / 2, PI, 0); x.lineTo(cx + w / 2, y0); x.closePath(); };

// ---------------------------------------------------------------- La salle d'armes : boiseries, lames au mur, lampes basses
function club(k) {
  wall(k, 1024, 768, (x, W, H) => {
    down(x, 0, H, [[0, '#0a0807'], [0.3, '#1d1612'], [1, '#2b1f17']], 0, W);
    // Lambris bas et panneaux moulurés
    x.fillStyle = '#23150d'; x.fillRect(0, 470, W, H - 470); x.fillStyle = '#4a2f1c'; x.fillRect(0, 462, W, 9); x.fillStyle = '#120a06'; x.fillRect(0, 471, W, 4);
    for (let i = 0; i < 8; i++) { x.fillStyle = '#1a0f09'; x.fillRect(i * 128 + 14, 494, 100, 240); x.strokeStyle = '#3c2616'; x.lineWidth = 3; x.strokeRect(i * 128 + 18, 498, 92, 232); }
    // Grande fenêtre cintrée, la nuit derrière
    x.save(); arch(x, 256, 452, 190, 380); x.fillStyle = '#0c1526'; x.fill(); x.clip(); down(x, 72, 452, [[0, '#1a2a48'], [1, '#0b1220']], 150, 220); rad(x, 300, 150, 90, [[0, 'rgba(180,205,255,.4)'], [1, 'rgba(180,205,255,0)']]); x.restore();
    x.strokeStyle = '#3a2617'; x.lineWidth = 11; arch(x, 256, 452, 190, 380); x.stroke(); x.lineWidth = 5; x.beginPath(); for (const v of [208, 256, 304]) { x.moveTo(v, 90); x.lineTo(v, 452); } for (const v of [180, 270, 360]) { x.moveTo(162, v); x.lineTo(350, v); } x.stroke();
    // Râtelier : une rangée d'épées pendues
    x.fillStyle = '#38220f'; x.fillRect(560, 205, 400, 16); for (let i = 0; i < 9; i++) { const X = 590 + i * 42; x.fillStyle = '#c4ccd6'; x.fillRect(X - 1.5, 232, 3, 200); x.fillStyle = i % 3 ? '#aeb6c2' : '#c79a4a'; x.beginPath(); x.arc(X, 232, 13, 0, PI); x.fill(); x.fillStyle = '#1b1210'; x.fillRect(X - 3, 210, 6, 22); }
    // Deux lames croisées au-dessus
    x.strokeStyle = '#d9dee6'; x.lineWidth = 3.5; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(760 - s * 92, 178); x.lineTo(760 + s * 92, 92); x.stroke(); } x.fillStyle = '#8d2430'; x.beginPath(); x.arc(760, 135, 25, 0, 7); x.fill(); x.strokeStyle = '#c79a4a'; x.stroke();
    for (const X of [70, 470]) { x.fillStyle = '#c08a45'; x.fillRect(X - 4, 268, 8, 34); halo(x, X, 258, 240); x.fillStyle = '#ffe2ad'; x.beginPath(); x.ellipse(X, 256, 11, 17, 0, 0, 7); x.fill(); } halo(x, 760, 60, 330, '255,170,90', 0.7);
    down(x, 0, 150, [[0, 'rgba(6,5,5,.95)'], [1, 'rgba(6,5,5,0)']], 0, W);
  }, around(k, 7.2, 2.85, 9.6));
  // Suspensions d'opaline au-dessus de la piste
  const at = []; for (const z of [-2.5, 2, 6.5]) for (const s of [-1, 1]) { at.push([s * 3.5, 4.6, z]); k.box(0.012, 3, 0.012, k.wire2 || k.wire, s * 3.5, 6.25, z); mesh(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffdca6', fog: false }), k.root, V(s * 3.5, 4.6, z)).castShadow = false; }
  return glowers(k, at, 2.1, '#a86a30');
}

// ---------------------------------------------------------------- La cour du château : pierre, torches, étoiles
function chateau(k) {
  // Ciel
  const [c, x] = k.canvas(1024, 512); down(x, 0, 512, [[0, '#050916'], [0.6, '#0e1a34'], [1, '#22304c']], 0, 1024); for (let i = 0; i < 420; i++) { const a = k.rnd() ** 3; x.fillStyle = `rgba(220,230,255,${0.2 + 0.8 * a})`; const r = 0.6 + a * 1.4; x.fillRect(k.rnd() * 1024, k.rnd() * 430, r, r); }
  rad(x, 680, 150, 150, [[0, 'rgba(210,225,255,.5)'], [0.3, 'rgba(180,205,255,.13)'], [1, 'rgba(180,205,255,0)']]); x.fillStyle = '#f2f1e6'; x.beginPath(); x.arc(680, 150, 24, 0, 7); x.fill(); x.fillStyle = 'rgba(190,195,205,.5)'; for (const [a, b, r] of [[672, 144, 6], [688, 158, 5], [684, 140, 3]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  k.still(mesh(new THREE.SphereGeometry(33, 32, 16, 0, PI * 2, 0, PI * 0.62), new THREE.MeshBasicMaterial({ map: k.texture(c), side: THREE.BackSide, fog: false }), k.root, V(0, -2, 2), [0, 2.6, 0]));
  wall(k, 1024, 768, (x, W, H) => {
    x.clearRect(0, 0, W, H); const top = 150; x.fillStyle = '#20242e'; x.fillRect(0, top, W, H - top); for (let i = 0; i < 8; i++) x.fillRect(i * 128 + 20, top - 66, 76, 70);
    x.save(); x.globalCompositeOperation = 'source-atop'; for (let r = 0; r < 24; r++) for (let i = -1; i < 14; i++) { const v = k.rnd(), X = (i + (r % 2) / 2) * 78; x.fillStyle = `rgb(${34 + v * 20},${37 + v * 19},${46 + v * 18})`; x.fillRect(X + 1.5, 82 + r * 29, 75, 26.5); }
    // Arcades sombres
    for (const X of [256, 768]) { arch(x, X, H, 210, 400); x.fillStyle = '#0a0c12'; x.fill(); x.lineWidth = 20; x.strokeStyle = '#3e434f'; x.stroke(); x.lineWidth = 2; x.strokeStyle = '#1b1e26'; x.stroke(); halo(x, X, H - 30, 150, '255,150,70', 0.5); }
    // Bannières
    for (const [X, a, b] of [[0, '#7a1626', '#d8b04a'], [512, '#1d3a7a', '#d8b04a'], [1024, '#7a1626', '#d8b04a']]) { x.fillStyle = a; x.beginPath(); x.moveTo(X - 44, 205); x.lineTo(X + 44, 205); x.lineTo(X + 44, 480); x.lineTo(X, 445); x.lineTo(X - 44, 480); x.fill(); x.fillStyle = b; x.fillRect(X - 46, 200, 92, 6); x.fillRect(X - 5, 262, 10, 120); x.fillRect(X - 26, 300, 52, 10); }
    for (const X of [128, 384, 640, 896]) halo(x, X, 330, 250, '255,140,58', 1.05); down(x, top - 70, H, [[0, 'rgba(5,8,18,.55)'], [0.45, 'rgba(5,8,18,0)']], 0, W); x.restore();
  }, around(k, 8.4, 3.45, 11.2, true));
  const e = 6.45 + k.RE * 0.82, z = 12.45 + k.RN * 0.82, w = -(10.85 + k.RW * 0.82), at = [], D = e + 0.15 - w + 0.15, L = z + 13.15;
  for (let i = 0.125; i < D / 11.2; i += 0.25) at.push([e + 0.15 - i * 11.2, 4.05, z]); for (let i = 0.125; i < L / 11.2; i += 0.25) { at.push([e, 4.05, z + 0.15 - L + i * 11.2]); at.push([w, 4.05, z + 0.15 - i * 11.2]); }
  // Braseros au bord du podium
  for (const [X, Z] of [[-3.6, 7.6], [3.6, 7.6], [3.6, -4.4]]) { k.box(0.08, 0.9, 0.08, k.wire2 || new THREE.MeshLambertMaterial({ color: '#15171d' }), X, -0.3, Z); k.still(mesh(new THREE.CylinderGeometry(0.24, 0.13, 0.2, 18), new THREE.MeshLambertMaterial({ color: '#1b1d24' }), k.root, V(X, 0.2, Z))); at.push([X, 0.45, Z], [X + 0.05, 0.62, Z]); }
  return glowers(k, at, 1.7, '#ff9440', 0.42);
}

// ---------------------------------------------------------------- L'opéra : velours, dorures, loges
function opera(k) {
  const e = 6.6 + k.RE * 0.82, z = 12.6 + k.RN * 0.82, w = -(11 + k.RW * 0.82);
  wall(k, 1024, 768, (x, W, H) => {                          // le rideau
    for (let i = 0; i < W; i++) { const a = 0.5 + 0.5 * sin(i / W * PI * 2 * 16 + 0.8 * sin(i / W * PI * 6)), v = 0.16 + 0.84 * a ** 1.4; x.fillStyle = `rgb(${120 * v},${10 * v},${20 * v})`; x.fillRect(i, 0, 1, H); }
    down(x, 0, H, [[0, 'rgba(4,2,4,.8)'], [0.35, 'rgba(4,2,4,.12)'], [0.85, 'rgba(4,2,4,.25)'], [1, 'rgba(4,2,4,.6)']], 0, W);
    for (let i = 0; i < 4; i++) { const X = i * 256 + 128, g = x.createRadialGradient(X, 0, 60, X, 0, 190); g.addColorStop(0, '#4e0710'); g.addColorStop(0.7, '#8a1220'); g.addColorStop(1, '#5a0914'); x.fillStyle = g; x.beginPath(); x.ellipse(X, 0, 134, 170, 0, 0, PI); x.fill(); x.lineWidth = 9; x.strokeStyle = '#c8963f'; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#f0cd80'; x.stroke(); }
    x.fillStyle = '#b98434'; x.fillRect(0, H - 60, W, 12); halo(x, 512, 420, 520, '255,150,90', 0.5);
  }, [[17, 8.4, [-2, 3.5, z], PI, 1.7]]);
  wall(k, 1024, 768, (x, W, H) => {                          // trois étages de loges
    down(x, 0, H, [[0, '#120a0a'], [1, '#24100f']], 0, W);
    for (let f = 0; f < 3; f++) { const y = 230 + f * 230; for (let i = 0; i < 4; i++) { const X = i * 256 + 128; arch(x, X, y, 176, 176); x.save(); x.clip(); down(x, y - 176, y, [[0, '#3a0d10'], [1, '#6e2019']], X - 90, 180); halo(x, X, y - 128, 120, '255,190,110', 1.1); x.fillStyle = '#120708'; for (const [dx, r] of [[-42, 19], [4, 21], [46, 18]]) { x.beginPath(); x.arc(X + dx, y - 58, r, 0, 7); x.fill(); x.beginPath(); x.ellipse(X + dx, y - 6, r * 1.9, 40, 0, 0, 7); x.fill(); } x.restore(); x.lineWidth = 7; x.strokeStyle = '#a8782f'; arch(x, X, y, 176, 176); x.stroke(); }
      down(x, y, y + 46, [[0, '#d9a850'], [0.12, '#7c5420'], [0.5, '#5c1416'], [0.9, '#7c5420'], [1, '#2a1208']], 0, W); x.fillStyle = '#e8bd68'; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(i * 64 + 32, y + 24, 6, 0, 7); x.fill(); } for (let i = 0; i < 4; i++) halo(x, i * 256, y - 60, 130, '255,196,120', 0.9); }
    down(x, 0, 120, [[0, 'rgba(6,3,4,.9)'], [1, 'rgba(6,3,4,0)']], 0, W);
  }, [[z + 13, 8.4, [e, 3.5, (z - 13) / 2], -PI / 2, (z + 13) / 11.2], [z + 13, 8.4, [w, 3.5, (z - 13) / 2], PI / 2, (z + 13) / 11.2], [e + 2 - 6.4, 8.4, [e - (e - 4.4) / 2 + 0.9, 3.5, z - 0.02], PI, 0.6], [5, 8.4, [w + 2.1, 3.5, z - 0.02], PI, 0.45]]);
  // Le lustre
  const at = [], gold = new THREE.MeshBasicMaterial({ color: '#a87a34', fog: false }), y = 5.5, Z = 8.2; for (const [r, h, n] of [[1.5, 0, 16], [0.95, 0.5, 10], [0.4, 0.95, 6]]) { mesh(new THREE.TorusGeometry(r, 0.03, 8, 48), gold, k.root, V(0, y + h, Z), [PI / 2, 0, 0]).castShadow = false; for (let i = 0; i < n; i++) at.push([cos(i / n * PI * 2) * r, y + h + 0.13, Z + sin(i / n * PI * 2) * r]); } k.box(0.03, 3, 0.03, gold, 0, y + 2.4, Z);
  return glowers(k, at, 0.62, '#ffcf8a', 0.1);
}

// ---------------------------------------------------------------- La verrière : fer et verre, la ville dort au-dessus
function verriere(k) {
  const e = 6.6 + k.RE * 0.82, z = 12.6 + k.RN * 0.82, w = -(11 + k.RW * 0.82), cx = (e + w) / 2, R = (e - w) / 2;
  const glass = (x, W, H, n, m) => { down(x, 0, H, [[0, '#16294a'], [0.5, '#1b3354'], [1, '#101c30']], 0, W); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { x.fillStyle = `rgba(150,190,240,${0.03 + 0.11 * k.rnd() ** 2})`; x.fillRect(i * W / n, j * H / m, W / n, H / m); } x.fillStyle = '#0a1310'; for (let i = 0; i <= n; i++) x.fillRect(i * W / n - 2.5, 0, 5, H); for (let j = 0; j <= m; j++) x.fillRect(0, j * H / m - 2, W, 4); };
  // La voûte, puis les grands arcs de fer
  const [c, x] = k.canvas(1024, 512); glass(x, 1024, 512, 32, 12); rad(x, 620, 170, 260, [[0, 'rgba(200,220,255,.32)'], [1, 'rgba(200,220,255,0)']]); const map = k.texture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 2);
  const L = z + 14, H0 = 3.2, squash = 0.62; k.still(mesh(new THREE.CylinderGeometry(R, R, L, 40, 1, true, -PI / 2, PI).rotateX(-PI / 2).scale(1, squash, 1), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false, color: '#9fb2cc' }), k.root, V(cx, H0, z - L / 2)));
  const iron = new THREE.MeshBasicMaterial({ color: '#16241f', fog: false }), rivet = new THREE.MeshBasicMaterial({ color: '#2f4a40', fog: false });
  for (let q = z - 0.4; q > -10; q -= 4.4) for (const [r, t, m] of [[R - 0.15, 0.13, iron], [R - 0.75, 0.07, rivet]]) k.still(mesh(new THREE.TorusGeometry(r, t, 6, 48, PI).scale(1, squash, 1), m, k.root, V(cx, H0, q)));
  for (let i = 1; i < 8; i++) { const a = i / 8 * PI; k.box(0.09, 0.09, L, iron, cx + cos(a) * (R - 0.1), H0 + sin(a) * (R - 0.1) * squash, z - L / 2); }
  // Le pignon : un soleil de fer et de verre
  wall(k, 1024, 768, (x, W, H) => {
    glass(x, W, H, 16, 9); const cy = H * 0.66; x.fillStyle = '#0d1916'; x.fillRect(0, cy, W, 16); x.strokeStyle = '#20352e'; for (const r of [150, 290, 430]) { x.lineWidth = 12; x.beginPath(); x.arc(W / 2, cy, r, PI, 0); x.stroke(); } x.lineWidth = 8; for (let i = 0; i <= 12; i++) { const a = PI + i / 12 * PI; x.beginPath(); x.moveTo(W / 2 + cos(a) * 150, cy + sin(a) * 150); x.lineTo(W / 2 + cos(a) * 560, cy + sin(a) * 560); x.stroke(); }
    halo(x, W / 2, cy - 20, 330, '190,215,255', 0.65); for (let i = 0; i < 6; i++) halo(x, i * 205, H - 80, 170, '255,196,130', 0.8);
  }, [[R * 2, 11, [cx, 4.7, z], PI, 1]]);
  wall(k, 1024, 512, (x, W, H) => { down(x, 0, H, [[0, '#13231e'], [1, '#0b1312']], 0, W); for (let i = 0; i < 4; i++) { arch(x, i * 256 + 128, H - 40, 190, 420); x.fillStyle = '#152a45'; x.fill(); x.lineWidth = 10; x.strokeStyle = '#2c463c'; x.stroke(); halo(x, i * 256, 190, 190, '255,196,130', 1); } }, [[L, 4.6, [e, 1.3, z - L / 2], -PI / 2, L / 9], [L, 4.6, [w, 1.3, z - L / 2], PI / 2, L / 9]]);
  const at = []; for (let q = z - 2.6; q > -6; q -= 4.4) for (const s of [-1, 1]) at.push([cx + s * (R - 2.6), 5.1, q]); return glowers(k, at, 1.5, '#ffd9a0');
}

const base = { rows: [9, 9, 9], fill: 0.95, flags: 1, loud: 1, glow: 0, night: '#07080c', fog: [12, 34], wood: ['#7c583f', '#936d50'], wire: '#ffe9c8', tier: ['#0d0f15', '#12141b'], warm: '#ffe7c4', key: '#fff3e0', rim: '#cfe0ff', rim2: '#ffe2bd', sky: '#cfd9f5' };
/** rows : gradins [droite, fond, gauche] ; fill : part de sièges pris ; loud : ampleur du public. */
export const HALLS = {
  club: { ...base, n: 'La salle d’armes', rows: [2, 1, 1], fill: 0.6, flags: 0, loud: 0.45, glow: 0.12, night: '#0a0706', wood: ['#7c5030', '#9a6840'], tier: ['#2a1a10', '#331f13'], rail: '#6a4427', warm: '#ffcf96', key: '#fff0d8', rim: '#c4d4f5', rim2: '#ffc689', sky: '#f0d9bb', rig: false, decor: club },
  chateau: { ...base, n: 'La cour du château', rows: [3, 2, 2], fill: 0.85, flags: 2, loud: 0.7, glow: 0.07, night: '#070b16', fog: [16, 46], stone: true, wood: ['#565c68', '#70757f'], tier: ['#1d1a1a', '#262120'], rail: '#4a3626', warm: '#ffc489', key: '#ffeed8', rim: '#a9c4ff', rim2: '#ffa45c', sky: '#a8bdf0', rig: false, decor: chateau },
  opera: { ...base, n: 'L’opéra', rows: [3, 1, 3], fill: 0.97, flags: 0.4, loud: 0.85, glow: 0.05, night: '#0a0405', wood: ['#6b3a24', '#874c30'], tier: ['#2a0d10', '#341115'], rail: '#a87a34', warm: '#ffd9a4', key: '#fff1dc', rim: '#ffd2a8', rim2: '#ff9d7a', sky: '#f5d2c4', rig: false, decor: opera },
  verriere: { ...base, n: 'La verrière', rows: [6, 5, 4], fill: 0.93, loud: 0.9, night: '#0b1524', fog: [18, 52], wood: ['#75685a', '#8d7f6e'], tier: ['#101815', '#16201c'], rail: '#2f4a40', panels: true, rig: true, warm: '#fff0d8', key: '#fff6e8', rim: '#bcd4ff', rim2: '#ffe0b4', sky: '#c3d6f8', decor: verriere },
  arene: { ...base, n: 'L’arène', fRim: 1.45, rig: true, panels: true, screen: true, beams: true },
};
