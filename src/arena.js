import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, mesh } from './shapes.js';

// Le soir de la finale : une nef de verre, des tribunes pleines, un écran géant et des drapeaux.
const { PI, sin, cos, floor } = Math, FLOOR = -0.75, WHITE = new THREE.Color('#fff'), NIGHT = new THREE.Color('#141a3c');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (a) => a[floor(rnd() * a.length)];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const fit = (x, text, w, size, weight = 800) => { do { x.font = `${weight} ${size}px Rubik,sans-serif`; size -= 4; } while (x.measureText(text).width > w && size > 12); };

// ---------------------------------------------------------------- Spectateurs
// Une seule silhouette par famille de coiffure ; la carte graphique colore, assoit, fait lever les bras.
const SKIN = ['#f3c4a2', '#e8ac86', '#d18f64', '#a96a42', '#7c4a2d', '#f7d3b8'], HAIR = ['#2a1c17', '#4b2f20', '#7a4a28', '#c98b43', '#e3c07a', '#1c1a22', '#a33d20', '#c9c4bd'];
const SHIRT = ['#f2eee4', '#ffcf4a', '#ff7a59', '#4fb7a5', '#6f8df0', '#e85d75', '#8b6fd6', '#f29f3d', '#35507f', '#7fc8e8'];
function person(style, near) {
  const parts = [], S = near ? [11, 7] : [7, 5];
  const add = (g, part, arm = 0) => { g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); g.setAttribute('aArm', new THREE.BufferAttribute(new Float32Array(n).fill(arm), 1)); parts.push(g); };
  const ball = (r, a = S[0], b = S[1]) => new THREE.SphereGeometry(r, a, b);
  add(new THREE.LatheGeometry((near ? [[0.17, 0], [0.185, 0.14], [0.19, 0.32], [0.15, 0.43], [0.06, 0.48]] : [[0.18, 0.05], [0.19, 0.32], [0.06, 0.48]]).map(([x, y]) => new THREE.Vector2(x, y)), near ? 9 : 5).scale(1.08, 1, 0.78), 1);
  add(ball(0.155).scale(0.98, 1.08, 1).translate(0, 0.64, 0.01), 0);
  if (near) {
    for (const s of [-1, 1]) { add(ball(0.018, 5, 3).translate(s * 0.052, 0.655, 0.152), 3); add(ball(0.085, 7, 4).scale(1, 1, 2).translate(s * 0.095, 0.05, 0.17), 4); }
    add(ball(0.026, 5, 3).translate(0, 0.625, 0.165), 0);
  }
  // Coiffures
  const cap = (k, a) => new THREE.SphereGeometry(0.17 * k, S[0], near ? 5 : 3, 0, PI * 2, 0, a).rotateX(-0.42);
  if (style === 0) add(cap(1, 1.6).translate(0, 0.655, 0), 2);
  if (style === 1) { add(cap(1.05, 1.75).translate(0, 0.655, 0), 2); add(ball(0.13).scale(1.25, 1.35, 0.7).translate(0, 0.55, -0.09), 2); }
  if (style === 2) { add(new THREE.SphereGeometry(0.172, S[0], near ? 4 : 2, 0, PI * 2, 0, 1.45).translate(0, 0.68, 0), 5); add(new THREE.CylinderGeometry(0.1, 0.1, 0.018, near ? 12 : 7).scale(1, 1, 1.1).translate(0, 0.705, 0.14), 5); }
  // Bras pendus à l'épaule, prêts à se lever
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.05, 0.043, 0.36, near ? 6 : 3, 1, true).translate(0, -0.17, 0), 1, s); add(ball(0.052, near ? 6 : 4, near ? 4 : 2).translate(0, -0.38, 0), 0, s); }
  return mergeGeometries(parts);
}
const crowdU = { uTime: { value: 0 }, uMe: { value: 0 }, uHim: { value: 0 }, uHush: { value: 0 }, uWave: { value: 0 }, uFoe: { value: new THREE.Color() }, uDim: { value: 0.62 } };
function crowdMaterial() {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, crowdU);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aPart, aArm; attribute vec3 iSkin, iShirt, iHair; attribute vec4 iLife; uniform float uTime, uMe, uHim, uHush, uWave; uniform vec3 uFoe; varying vec3 vTint;
      mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}`)
      .replace('#include <beginnormal_vertex>', `
      // iLife : phase, camp (0 bleu, 1 adverse), énergie, place dans la ola
      float ph = iLife.x, ola = pow(max(0., cos(iLife.w - uTime*1.9)), 14.)*uWave;
      float duty = step(-1., iLife.z); float joy = clamp(mix(uMe, uHim, iLife.y)*(.55+iLife.z*.7) - ph*.03, 0., 1.); joy = max(smoothstep(0., .75, joy), ola)*duty;
      float beat = uTime*(6.5+max(0.,iLife.z)*2.5)+ph, idle = (1.-joy)*(1.-uHush*.85);
      float hop = joy*abs(sin(beat*.62))*.13 + joy*.2, sway = (sin(uTime*.9+ph)*.05 + sin(uTime*2.3+ph*3.)*.015)*idle + sin(beat*.5)*.09*joy, nod = .1*uHush + .05*sin(uTime*1.3+ph*2.)*idle;
      float clap = joy*step(.45, iLife.z), up = mix(.75, mix(2.75+.25*sin(beat), 1.75, clap), joy), out1 = mix(.12, mix(.42+.15*sin(beat+ph), .32*sin(beat*1.6), clap), joy);
      mat3 A = mat3(1.); if (aArm != 0.) A = rz(aArm*out1)*rx(-up); mat3 B = rz(sway)*rx(nod); vec3 objectNormal = B*A*vec3(normal);`)
      .replace('#include <begin_vertex>', `
      vec3 transformed = position; if (aArm != 0.) transformed = A*transformed + vec3(aArm*.185, .385, .02); if (aPart > 3.5 && aPart < 4.5) transformed.y -= 0.; transformed = B*transformed; transformed.y += aPart > 3.5 && aPart < 4.5 ? hop*.5 : hop;
      vTint = aPart < .5 ? iSkin : aPart < 1.5 ? mix(iShirt, uFoe, step(.5, iLife.y)*step(.35, fract(ph*7.3))) : aPart < 2.5 ? iHair : aPart < 3.5 ? vec3(.02,.02,.04) : aPart < 4.5 ? iHair*.35+vec3(.03,.04,.09) : mix(iShirt, vec3(.03,.1,.6), .5);
      vTint *= .72 + .28*smoothstep(-.05, .55, position.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;uniform float uDim;').replace('#include <color_fragment>', 'diffuseColor.rgb = vTint*uDim;');
  };
  return m;
}

// ---------------------------------------------------------------- Drapeaux
const NATIONS = ['v#1f3fae,#ffffff,#e2293b', 'v#149954,#ffffff,#d8283a', 'h#20202a,#dd2433,#f7c531', 'h#ce2b3b,#ffffff,#3f7a4c', 'v#20202a,#f7d13d,#e2293b', 'o#ffffff,#d3243d', 'h#ffffff,#ffffff,#d8283a', 'h#2a67c9,#2a67c9,#f9d33c', 'c#2067ad,#f7cd35', 'c#d8283a,#ffffff', 'h#e2293b,#ffffff,#2a4fa8', 'v#149954,#ffffff,#f08a2c'];
function nations() {
  const [c, x] = canvas(1024, 512);
  NATIONS.forEach((n, i) => {
    const X = (i % 4) * 256, Y = floor(i / 4) * 170, W = 256, H = 170, k = n[0], q = n.slice(1).split(','); x.fillStyle = q[0]; x.fillRect(X, Y, W, H);
    if (k === 'v') q.forEach((f, j) => { x.fillStyle = f; x.fillRect(X + j * W / 3, Y, W / 3 + 1, H); }); if (k === 'h') q.forEach((f, j) => { x.fillStyle = f; x.fillRect(X, Y + j * H / 3, W, H / 3 + 1); });
    x.fillStyle = q[1]; if (k === 'o') { x.beginPath(); x.arc(X + W / 2, Y + H / 2, 50, 0, 7); x.fill(); } if (k === 'c') { x.fillRect(X + 76, Y, 30, H); x.fillRect(X, Y + 70, W, 30); }
  });
  return texture(c);
}
function flags(list, map) {
  const g = new THREE.PlaneGeometry(1, 0.66, 8, 3).translate(0.5, 0, 0), m = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
  g.setAttribute('iFlag', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((f) => [f.n, f.ph, f.hang ? 1 : 0, f.fan ?? 0])), 4));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, crowdU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iFlag;uniform float uTime,uMe,uHim;varying float vFold;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vec2(mod(iFlag.x,4.), 2.-floor(iFlag.x/4.)) + vec2(uv.x, uv.y))*vec2(.25,.332)+vec2(0.,.004);')
      .replace('#include <begin_vertex>', `vec3 transformed = position; float w = position.x*6.-uTime*(iFlag.z>.5?1.6:6.)+iFlag.y, amp = iFlag.z>.5 ? .05 : .11; vFold = cos(w)*position.x;
        transformed.z += sin(w)*amp*position.x; if (iFlag.z<.5) { float joy = mix(uMe,uHim,iFlag.w), a = sin(uTime*(2.+joy*5.)+iFlag.y)*(.22+joy*.35)+.25; transformed.y += .55; transformed.xy = mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.xy; transformed.y += joy*.25; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFold;uniform float uDim;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= (.66 + .16*vFold)*(.3+uDim*.85);');
  };
  const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((f, i) => o.setMatrixAt(i, f.m)); o.frustumCulled = false; return o;
}

// ---------------------------------------------------------------- L'arène
export function buildArena(scene, small) {
  const root = new THREE.Group(); scene.add(root); const dye = [], still = (m) => { m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); return m; };
  /** Matière teintée aux couleurs du tour : k vers la nuit, w vers le blanc. */
  const tint = (m, k, w = 0) => { dye.push([m, k, w]); return m; };
  const box = (w, h, d, m, x, y, z, r) => still(mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, root, V(x, y, z)));

  // Parquet et podium
  const wood = tint(new THREE.MeshLambertMaterial(), 0.42), dark = tint(new THREE.MeshLambertMaterial(), 0.62), step = tint(new THREE.MeshLambertMaterial(), 0.5), pale = tint(new THREE.MeshLambertMaterial(), 0.12, 0.25);
  still(mesh(new THREE.PlaneGeometry(60, 60), wood, root, V(0, FLOOR, 4), [-PI / 2, 0, 0])).receiveShadow = true;
  box(5.6, 0.5, 17.4, pale, 0, -0.42, 0, 0.09).receiveShadow = true; box(7, 0.28, 18.8, dark, 0, -0.62, 0, 0.09);

  // Bandeaux lumineux qui défilent
  const [lc, lx] = canvas(2048, 128), ledT = texture(lc); ledT.wrapS = THREE.RepeatWrapping;
  const led = new THREE.MeshBasicMaterial({ map: ledT, fog: false }), panel = (w, h, x, y, z, ry, u = w / 9) => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * u); return still(mesh(g, led, root, V(x, y, z), [0, ry, 0])); };
  panel(17, 0.26, -2.81, -0.4, 0, -PI / 2, 4.4);
  panel(21, 0.72, 5.18, -0.33, 1.2, -PI / 2); box(0.12, 0.8, 21.1, dark, 5.26, -0.35, 1.2);
  panel(16, 0.72, -2.3, -0.33, 11.38, PI); box(16.2, 0.8, 0.12, dark, -2.3, -0.35, 11.46);
  panel(10, 0.72, -9.88, -0.33, 6.4, PI / 2); box(0.12, 0.8, 10.1, dark, -9.96, -0.35, 6.4);

  // Tribunes : trois gradins qui se rejoignent dans les angles
  const ROWS = 9, DEEP = 0.82, RISE = 0.43, seats = [];
  for (let r = 0; r < ROWS; r++) {
    const y = -0.5 + r * RISE, d = r * DEEP, mat = r % 2 ? dark : step;
    box(DEEP, y - FLOOR + 0.12, 21.5 + d, mat, 6.1 + d, (y + FLOOR) / 2 - 0.05, 1.2 + d / 2); box(16.6 + d * 2, y - FLOOR + 0.12, DEEP, mat, -2.2, (y + FLOOR) / 2 - 0.05, 12.1 + d); box(DEEP, y - FLOOR + 0.12, 10.8 + d, mat, -10.5 - d, (y + FLOOR) / 2 - 0.05, 6.4 + d / 2);
    for (let z = -8.9; z < 11.2 + d; z += 0.68) seats.push({ s: 0, r, x: 6.05 + d, y, z: z + (r % 2) * 0.34, a: -PI / 2, t: z / 11 });
    for (let x = -9.6 - d; x < 5.6 + d; x += 0.68) seats.push({ s: 1, r, x: x + (r % 2) * 0.34, y, z: 12.05 + d, a: PI, t: 1.1 + (5.6 - x) / 11 });
    for (let z = 1.6; z < 11.2 + d; z += 0.68) seats.push({ s: 2, r, x: -10.45 - d, y, z: z + (r % 2) * 0.34, a: PI / 2, t: 2.6 + (11 - z) / 11 });
  }
  const crew = [-0.15, 0.95].map((z) => ({ s: 0, r: 0, x: 4.72, y: -0.52, z, a: -PI / 2, t: 0, crew: 1 }));
  const holders = [], people = seats.filter((q) => { const stair = q.s === 0 ? Math.abs(q.z - 5.9) < 0.42 || Math.abs(q.z + 4.6) < 0.42 : q.s === 1 ? Math.abs(q.x + 5.6) < 0.42 || Math.abs(q.x - 3.4) < 0.42 : false; return !stair && rnd() > 0.05; }).concat(crew);
  people.forEach((q) => { if (q.crew) return Object.assign(q, { fan: 0, style: 0, ph: q.z }); q.fan = rnd() < 0.42 ? 1 : 0; q.style = pick([0, 0, 1, 1, 2]); q.ph = rnd() * 6.28; if (rnd() < 0.075) holders.push(q); });
  const mat = crowdMaterial(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), crowd = [];
  for (let s = 0; s < 3; s++) for (const near of [true, false]) for (let style = 0; style < 3; style++) {
    const l = people.filter((q) => q.s === s && q.style === style && (q.r < 2) === near).sort(() => rnd() - 0.5); if (!l.length) continue;
    const g = person(style, near), o = new THREE.InstancedMesh(g, mat, l.length), at = (n, k, f) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(l.flatMap(f)), k)), c = new THREE.Color();
    at('iSkin', 3, () => c.set(pick(SKIN)).toArray()); at('iShirt', 3, (q) => c.set(q.crew ? '#262c4a' : q.fan === 0 && rnd() < 0.45 ? '#2f6bff' : pick(SHIRT)).toArray()); at('iHair', 3, () => c.set(pick(HAIR)).toArray()); at('iLife', 4, (q) => [q.ph, q.fan, q.crew ? -9 : rnd(), q.t * 2.1]);
    l.forEach((q, i) => { const k = 0.98 + rnd() * 0.2; o.setMatrixAt(i, M.compose(V(q.x, q.y + 0.03, q.z), Q.setFromAxisAngle(UP, q.a + (rnd() - 0.5) * 0.35), V(k, k, k))); });
    o.computeBoundingSphere(); o.boundingSphere.radius += 0.6; root.add(o); crowd.push(o);
  }
  // Tableau de marque et officiels, au bord de la piste
  box(0.7, 0.62, 2.6, pale, 4.15, -0.44, 0.4, 0.05); const lampM = [0, 1].map((i) => { const m = new THREE.MeshBasicMaterial({ color: '#445' }); still(mesh(new THREE.SphereGeometry(0.085, 16, 12), m, root, V(4.05, -0.02, 0.22 + i * 0.36))); return m; }); box(0.2, 0.1, 0.8, dark, 4.05, -0.1, 0.4, 0.03);

  // Drapeaux agités dans le public, et grandes couleurs suspendues sous la verrière
  const map = nations(), list = holders.map((q) => ({ n: q.fan ? 1 + floor(rnd() * 11) : 0, ph: q.ph, fan: q.fan, m: M.clone().compose(V(q.x, q.y + 0.95, q.z), Q.setFromAxisAngle(UP, q.a), V(0.62, 0.62, 0.62)) }));
  for (let i = 0; i < 12; i++) { const n = [0, 5, 1, 8, 2, 3, 7, 9, 4, 11, 10, 6][i], f = (x, y, z, a) => list.push({ n, ph: i, hang: 1, m: M.clone().compose(V(x, y, z), Q.setFromEuler(new THREE.Euler(0, a, -PI / 2, 'YXZ')), V(1.7, 1.55, 1)) }); f(-9.3 + i * 1.3, 7.15, 19.3, PI); if (i % 6 > 1 || i > 9) f(13.4, 7.15, -9 + i * 1.75, -PI / 2); }
  root.add(flags(list, map));

  // Écran géant : le score en direct
  const [sc, sx] = canvas(1024, 512), screenT = texture(sc), screenM = new THREE.MeshBasicMaterial({ map: screenT, fog: false });
  for (const [x, y, z, a, w] of [[12.9, 6.5, -1.4, -PI / 2, 5.4], [13.2, 0, 0, 0, 0]]) if (w) { still(mesh(new THREE.PlaneGeometry(w, w / 2), screenM, root, V(x, y, z), [0, a, 0])); box(0.3, w / 2 + 0.24, w + 0.24, dark, x + 0.18, y, z, 0.08); }

  // La nef : verrière en berceau et grande rosace au fond
  const steel = (c, w) => { c.lineWidth = w; c.stroke(); }, ink = '#5d6690';
  const [vc, vx] = canvas(256, 256); let gr = vx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#f4f8ff'); gr.addColorStop(1, '#dbe5fa'); vx.fillStyle = gr; vx.fillRect(0, 0, 256, 256); vx.strokeStyle = ink;
  for (let i = 0; i <= 4; i++) { vx.beginPath(); vx.moveTo(i * 64, 0); vx.lineTo(i * 64, 256); steel(vx, i % 4 ? 5 : 14); vx.beginPath(); vx.moveTo(0, i * 64); vx.lineTo(256, i * 64); steel(vx, i % 4 ? 5 : 30); }
  const vaultT = texture(vc); vaultT.wrapS = vaultT.wrapT = THREE.RepeatWrapping; vaultT.repeat.set(9, 7);
  const glass = tint(new THREE.MeshBasicMaterial({ map: vaultT, side: THREE.BackSide, fog: false }), 0, 0.3), CX = -2.1, CY = 4.6, RR = 17;
  still(mesh(new THREE.CylinderGeometry(RR, RR, 40, 64, 1, true, PI / 2, PI).rotateX(PI / 2).rotateZ(PI), glass, root, V(CX, CY, 2.2)));
  const [gc, gx] = canvas(1024, 512); gr = gx.createRadialGradient(512, 512, 30, 512, 512, 512); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#eef3ff'); gr.addColorStop(1, '#cfdcf6'); gx.fillStyle = gr; gx.fillRect(0, 0, 1024, 512); gx.strokeStyle = ink;
  for (const [r, w] of [[505, 16], [430, 5], [340, 10], [245, 5], [150, 10]]) { gx.beginPath(); gx.arc(512, 512, r, PI, 0); steel(gx, w); }
  for (let i = 0; i <= 24; i++) { const a = PI + i / 24 * PI, r0 = i % 2 ? 245 : 150; gx.beginPath(); gx.moveTo(512 + cos(a) * r0, 512 + sin(a) * r0); gx.lineTo(512 + cos(a) * 505, 512 + sin(a) * 505); steel(gx, i % 4 ? 4 : 9); }
  gx.beginPath(); gx.moveTo(0, 508); gx.lineTo(1024, 508); steel(gx, 14);
  const gt = texture(gc); gt.repeat.set(1, 1); const gg = new THREE.CircleGeometry(RR, 72, 0, PI), gu = gg.attributes.uv; for (let i = 0; i < gu.count; i++) gu.setY(i, (gu.getY(i) - 0.5) * 2);
  still(mesh(gg, tint(new THREE.MeshBasicMaterial({ map: gt, fog: false }), 0.16, 0.05), root, V(CX, CY, 21.4), [0, PI, 0]));
  const wall = tint(new THREE.MeshBasicMaterial({ fog: false }), 0.4);
  box(RR * 2, CY - FLOOR, 0.4, wall, CX, (CY + FLOOR) / 2, 21.4); for (const s of [-1, 1]) box(0.4, CY - FLOOR, 40, wall, CX + s * RR, (CY + FLOOR) / 2, 2.2);
  box(RR * 2, 0.22, 0.5, dark, CX, CY, 21.1);

  // Rampes de projecteurs et faisceaux
  const lampG = new THREE.SphereGeometry(0.13, 12, 8), lamps = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ color: '#fffdf2', fog: false }), 20);
  for (let i = 0; i < 20; i++) lamps.setMatrixAt(i, M.makeTranslation(i % 2 ? 3.1 : -3.1, 6.86, -7 + floor(i / 2) * 1.75)); root.add(lamps);
  for (const s of [-1, 1]) box(0.16, 0.16, 18.4, dark, s * 3.1, 7.02, 0.8);
  const beamG = new THREE.CylinderGeometry(0.1, 1.5, 7.2, 28, 1, true).translate(0, -3.6, 0), ba = beamG.attributes.uv, bc = new Float32Array(ba.count * 3); for (let i = 0; i < ba.count; i++) bc.fill(ba.getY(i) ** 1.6, i * 3, i * 3 + 3); beamG.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const beamM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), beams = [];
  for (const [x, z] of [[3.1, 7], [-3.1, 7], [3.1, 1.75], [3.1, -3.5]]) { const b = mesh(beamG, beamM, root, V(x, 6.86, z)); b.castShadow = b.receiveShadow = false; beams.push(b); }

  // Flashs des photographes
  const [fc, fxx] = canvas(64, 64); gr = fxx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); fxx.fillStyle = gr; fxx.fillRect(0, 0, 64, 64);
  const FN = 16, fg = new THREE.BufferGeometry(), fl = new Float32Array(FN); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3)); fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(FN * 3), 3));
  const pts = new THREE.Points(fg, new THREE.PointsMaterial({ size: 1.1, map: texture(fc), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); pts.frustumCulled = false; root.add(pts);
  let pops = 0, calm = 0, house = 1; const joy = [0, 0], c = new THREE.Color(), t = new THREE.Color();
  const pop = () => { const i = floor(Math.random() * FN), q = people[floor(Math.random() * people.length)]; fg.attributes.position.setXYZ(i, q.x, q.y + 0.75, q.z); fg.attributes.position.needsUpdate = true; fl[i] = 1; };

  let shown = '';
  return {
    root,
    round(f, foe) {
      crowdU.uFoe.value.set(foe); const words = [[(f.round || 'Finale').toUpperCase(), '#ffffff'], ['◆', f.light], ['ÉPÉE', f.light], ['◆', '#ffffff']], font = '800 74px Rubik,sans-serif'; lx.font = font; const w = words.map(([t]) => lx.measureText(t).width + 46), all = Math.ceil(w.reduce((n, v) => n + v, 0));
      ledT.dispose(); ledT.repeat.x = 800 / all; lc.width = all * 2; lx.fillStyle = '#10142e'; lx.fillRect(0, 0, all * 2, 128); lx.font = font; lx.textBaseline = 'middle'; let x = 23; for (let i = 0; i < 8; i++) { lx.fillStyle = words[i % 4][1]; lx.fillText(words[i % 4][0], x, 68); x += w[i % 4]; } ledT.needsUpdate = true;
    },
    score(name, a, b, col) {
      const k = [name, a, b].join(); if (k === shown) return; shown = k; const x = sx, live = a !== null; x.fillStyle = '#0f1330'; x.fillRect(0, 0, 1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#2f6bff'; x.fillRect(0, 0, 512, 130); x.fillStyle = col; x.fillRect(512, 0, 512, 130); x.fillStyle = '#fff'; fit(x, 'FRANCE', 440, 80); x.fillText('FRANCE', 256, 70); fit(x, name.toUpperCase(), 440, 80); x.fillText(name.toUpperCase(), 768, 70);
      if (live) { x.font = '800 330px Rubik,sans-serif'; x.fillText(a, 256, 338); x.fillText(b, 768, 338); x.fillRect(480, 322, 64, 18); } else { fit(x, 'EN GARDE', 900, 190); x.fillText('EN GARDE', 512, 330); }
      screenT.needsUpdate = true;
    },
    /** Le public prend parti : who 0 = toi, 1 = lui. */
    cheer(who, k = 1) { joy[who] = Math.max(joy[who], k * 1.6); pops = Math.max(pops, 1.2 * k); },
    lamps(me, him) { lampM[0].color.set(me ? '#3f7bff' : '#3a3f58'); lampM[1].color.set(him ? '#ff3344' : '#3a3f58'); },
    /** Téléphone à la peine : un spectateur sur deux s'en va, partout à la fois. */
    lighten() { for (const o of crowd) o.count = Math.ceil(o.count * 0.55); beams.forEach((b) => { b.visible = false; }); },
    update(time, dt, bg, mode) {
      const party = mode === 'menu' || mode === 'salute' || mode === 'end';
      // Pendant l'échange, la salle s'assombrit et la piste reste seule en lumière ; une touche rallume tout
      house += ((party || Math.max(...joy) > 0.35 ? 1 : mode === 'fight' ? 0.3 : mode === 'replay' ? 0.12 : mode === 'slow' || mode === 'bind' ? 0 : 0.6) - house) * Math.min(1, dt * 3); crowdU.uDim.value = 0.27 + 0.36 * house;
      for (const [m, k, w] of dye) m.color.copy(bg).lerp(WHITE, w * (0.35 + 0.65 * house)).lerp(NIGHT, k + (1 - k) * 0.42 * (1 - house)); crowdU.uTime.value += dt; crowdU.uWave.value += ((party ? 1 : 0) - crowdU.uWave.value) * Math.min(1, dt * 2);
      calm += ((mode === 'slow' || mode === 'bind' ? 1 : 0) - calm) * Math.min(1, dt * 6); crowdU.uHush.value = calm;
      for (let i = 0; i < 2; i++) { joy[i] = Math.max(0, joy[i] - dt * 0.55); const u = i ? crowdU.uHim : crowdU.uMe; u.value += (Math.min(1, joy[i]) - u.value) * Math.min(1, dt * 7); }
      ledT.offset.x = (time * 0.035) % 1; beamM.opacity = 0.085 + 0.02 * sin(time * 0.7); beams.forEach((b, i) => { b.rotation.z = (i % 2 ? -1 : 1) * (b.position.x > 0 ? -1 : 1) * 0.0 + (b.position.x > 0 ? -0.42 : 0.42) + 0.05 * sin(time * 0.4 + i * 2); });
      pops = Math.max(0, pops - dt); if (Math.random() < dt * (pops > 0 ? 22 : party ? 1.6 : 0)) pop(); const fcol = fg.attributes.color; let on = false; for (let i = 0; i < FN; i++) { fl[i] = Math.max(0, fl[i] - dt * 7); on ||= fl[i] > 0; const v = fl[i] ** 2; fcol.setXYZ(i, v, v, v); } fcol.needsUpdate = true; pts.visible = on;
      return c.copy(bg).lerp(NIGHT, 0.5 * (1 - house));
    },
  };
}
