import * as THREE from 'three';
import { eclat, ECLAT } from './eclat.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, mesh } from './shapes.js';
import { HALLS } from './halls.js';
import { relief } from './salles.js';
import { reflets } from './lumieres.js';

// Le soir de la finale : une salle noire, un parquet, un public dans la pénombre, et toute la lumière sur la piste.
const { PI, sin, cos, floor } = Math, FLOOR = -0.75;
export const NIGHT = '#07080c';
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (a) => a[floor(rnd() * a.length)];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const fit = (x, text, w, size, weight = 800) => { do { x.font = `${weight} ${size}px Rubik,sans-serif`; size -= 4; } while (x.measureText(text).width > w && size > 12); };

// ---------------------------------------------------------------- Spectateurs
// Une seule silhouette par famille de coiffure ; la carte graphique colore, assoit, fait lever les bras.
const SKIN = ['#f3c4a2', '#e8ac86', '#d18f64', '#a96a42', '#7c4a2d', '#f7d3b8'], HAIR = ['#2a1c17', '#4b2f20', '#7a4a28', '#c98b43', '#e3c07a', '#1c1a22', '#a33d20', '#c9c4bd'];
const SHIRT = ['#e9e4da', '#b9b2a6', '#8a93a6', '#5b6478', '#3c4356', '#7d5a4a', '#a8574c', '#c9a46a', '#46566f', '#2c303c'];      // tenues de soirée, tons sourds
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
export const crowdU = { uVise: { value: new THREE.Vector4(0, 0, 1, 0) }, uTime: { value: 0 }, uMe: { value: 0 }, uHim: { value: 0 }, uHush: { value: 0 }, uWave: { value: 0 }, uFoe: { value: new THREE.Color() }, uDim: { value: 0.2 }, uGlow: { value: new THREE.Color() }, uRim: { value: 0.3 }, uRimC: { value: new THREE.Color(0.62, 0.7, 0.9) }, uSoir: { value: new THREE.Color('#fff') } };
/** `monde` : le peuple des Légendes, avec ses chapeaux, ses jupes et sa propre lumière. */
export function crowdMaterial(monde) {
  const m = new THREE.MeshLambertMaterial({ side: monde ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, crowdU);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${monde ? 'attribute vec3 iHat, iLow;' : ''} attribute float aPart, aArm; attribute vec3 iSkin, iShirt, iHair; attribute vec4 iLife; uniform float uTime, uMe, uHim, uHush, uWave; uniform vec3 uFoe; varying vec3 vTint; varying float vFar;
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
      vTint = aPart < .5 ? iSkin : aPart < 1.5 ? mix(iShirt, uFoe, step(.5, iLife.y)*step(.35, fract(ph*7.3))) : aPart < 2.5 ? iHair : aPart < 3.5 ? vec3(.02,.02,.04) : ${monde ? 'aPart < 4.5 ? iLow*.55 : aPart < 5.5 ? iHat : aPart < 6.5 ? iLow : aPart < 7.5 ? vec3(.8,.82,.86) : aPart < 8.5 ? vec3(.85,.55,.16) : vec3(3.,1.9,.7)' : 'aPart < 4.5 ? iHair*.35+vec3(.03,.04,.09) : mix(iShirt, vec3(.03,.1,.6), .5)'};
      vTint *= ${monde ? 'aPart > 8.5 ? 1. : .5 + .5*smoothstep(-.9, .4, position.y)' : '.6 + .4*smoothstep(-.05, .55, position.y)'};
      vec4 seat = instanceMatrix*vec4(0.,0.,0.,1.); vFar = clamp((seat.y+.5)/3.6, 0., 1.);`);
// Pénombre : la piste éclaire les premiers rangs, un contre-jour dessine les têtes, les touches colorent la salle
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;varying float vFar;uniform float uDim,uRim;uniform vec3 uGlow,uRimC,uSoir;').replace('#include <color_fragment>', monde ? 'diffuseColor.rgb = vTint*uSoir*uDim;' : 'float near1 = mix(1.75, .5, sqrt(vFar)); diffuseColor.rgb = mix(vec3(dot(vTint,vec3(.3,.6,.1))), vTint, .82)*uSoir*uDim*near1;')
      .replace('#include <emissivemap_fragment>', 'float edge1 = pow(1.-abs(dot(normal, normalize(vViewPosition))), 2.2), upw = .35+.65*max(0., (vec4(normal,0.)*viewMatrix).y); totalEmissiveRadiance += (uRimC*uRim + uGlow*(1.1-.5*vFar))*edge1*upw + uGlow*vTint*.22;');
  };
  if (monde) m.customProgramCacheKey = () => 'peuple'; return m;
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFold;uniform float uDim;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= (.66 + .16*vFold)*(.1+uDim*.9);');
  };
  const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((f, i) => o.setMatrixAt(i, f.m)); o.frustumCulled = false; return o;
}

// ---------------------------------------------------------------- Parquet
/** Lames de chêne fumé, vernies : la piste s'y reflète, puis tout se perd dans le noir. */
/** Ce qu'un monde donne à entendre : il le demande ici, le jeu joue le son. */
export const bruit = { sur: null };
/** Ce que le duel raconte à son décor : la pluie (1 tombe, 0 suspendue), l'ombre du théâtre, le faisceau du phare (tours ; null : il tourne seul). */
export const jeu = { pluie: 1, ombre: null, phare: null, choc: -9, grace: 0 };
export const stage = { uCourbe: { value: 0 }, uTunnel: { value: new THREE.Vector2(1e4, 1e4) }, uOn: { value: 1 }, uStripL: { value: new THREE.Color() }, uStripR: { value: new THREE.Color() }, uWave: { value: new THREE.Vector3(0, 9, 0) }, uWaveC: { value: new THREE.Color() }, uSpot: { value: new THREE.Vector2() }, uFoyer: { value: new THREE.Vector2(0, 1) }, uJeu: { value: new THREE.Vector4() } };
const glsl = (c) => { const q = new THREE.Color(c); return `vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`; };
function parquet(near, H, lamps = []) {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, stage, eclat);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform vec2 uFoyer; uniform float uOn; uniform vec3 uStripL,uStripR,uWave,uWaveC; float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} ${ECLAT}
      float gap(float f,float w,float a){return 1.-smoothstep(w,w+a,min(f,1.-f));}`)
      .replace('#include <color_fragment>', `
      ${H.stone ? `
      float row = floor(vW.z/.62), sx = vW.x/.95 + hs(vec2(row,3.)), id = floor(sx); float h = hs(vec2(row,id)); vec2 fw = fwidth(vec2(vW.z/.62, sx)); float far = 1.-smoothstep(.25,.8,fw.x);
      vec3 wood = mix(${glsl(H.wood[0])}, ${glsl(H.wood[1])}, h); wood *= .9+.2*hs(floor(vW.xz*26.))*far; wood *= 1.-.6*far*max(gap(fract(vW.z/.62),.018,fw.x*1.2), gap(fract(sx),.012,fw.y*1.2));` : `
      float row = floor(vW.x/.115), z1 = vW.z/1.5 + hs(vec2(row,3.))*7., id = floor(z1); float h = hs(vec2(row,id));
      vec2 fw = fwidth(vec2(vW.x/.115, z1)); float far = 1.-smoothstep(.25,.8,fw.x);
      vec3 wood = mix(${glsl(H.wood[0])}, ${glsl(H.wood[1])}, h); float grain = sin(vW.x*170.+sin(vW.z*3.+h*20.)*3.+h*50.)*.5+.5; wood *= mix(.92, .84+.16*grain, far);
      wood *= 1.-.5*far*max(gap(fract(vW.x/.115),.012,fw.x*1.2), gap(fract(z1),.0016,fw.y*1.2));
`}
      float d = length(vec2(vW.x/${near ? '2.7' : '4.2'}, max(0.,abs(vW.z)-5.)/3.4)), pool = exp(-d*d*1.3)*(.62+.38*exp(-pow(max(0.,abs(vW.z-uFoyer.x)-uFoyer.y)/3.6,2.)));
      diffuseColor.rgb = wood*(.05+.95*pool)*(.35+.65*uOn); vec3 P = vW, REF = vec3(0.); ${reflets(lamps, H.stone ? 0.5 : 0.85)}`)
      .replace('#include <emissivemap_fragment>', `
      float eP = ecPiste(P); totalEmissiveRadiance += (.06+wood)*uEc*uEk.x*eP*eP*.5; REF = allume(REF, 1.2*ecFront(P)); totalEmissiveRadiance += REF*(.3+wood)*(.75+.5*h)*(.3+.7*uOn); float ends = smoothstep(8.4,7.2,abs(vW.z)), sl = exp(-abs(vW.x+1.15)*${near ? '5.' : '1.1'}), sr = exp(-abs(vW.x-1.15)*${near ? '5.' : '1.1'}); float gloss = .8+.4*h;
      totalEmissiveRadiance += (uStripL*sl + uStripR*sr)*ends*gloss*${near ? '.3' : '.05'};
      float ring = length(vec2(vW.x,vW.z-uWave.x)); totalEmissiveRadiance += uWaveC*uWave.z*exp(-pow((ring-uWave.y)*1.5,2.))*gloss*.55;`);
  };
  m.customProgramCacheKey = () => 'parquet' + near + H.wood + H.stone; return m;
}

// ---------------------------------------------------------------- L'arène
export function buildArena(scene, small, id = 'arene') {
  const H = HALLS[id]; seed = 7; crowdU.uRimC.value.setRGB(0.62, 0.7, 0.9); const root = new THREE.Group(); scene.add(root); const still = (m) => { m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); return m; };
  const box = (w, h, d, m, x, y, z, r) => still(mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, root, V(x, y, z)));
  const black = new THREE.MeshLambertMaterial({ color: H.tier[0] }), tier = new THREE.MeshLambertMaterial({ color: H.tier[1] }), lacquer = new THREE.MeshStandardMaterial({ color: '#0b0c11', roughness: 0.32 }), wire = new THREE.MeshBasicMaterial({ color: H.wire, fog: false });

  const dim = { e: 6.6 + H.rows[0] * 0.82, z: 12.6 + H.rows[1] * 0.82, w: -(11 + H.rows[2] * 0.82) }, vrai = relief(root, id, dim), lampes = vrai?.lamps || [];
  const wire2 = new THREE.MeshLambertMaterial({ color: H.rail || '#3a2a1c' });
  // Parquet de la salle, et podium de parquet cerné d'un fil de lumière
  still(mesh(new THREE.PlaneGeometry(60, 60), parquet(false, H, lampes), root, V(0, FLOOR, 4), [-PI / 2, 0, 0])).receiveShadow = true;
  box(5.6, 0.56, 17.4, lacquer, 0, -0.46, 0, 0.05); still(mesh(new THREE.PlaneGeometry(5.54, 17.34), parquet(true, H, lampes), root, V(0, -0.176, 0), [-PI / 2, 0, 0])).receiveShadow = true;
  for (const x of [-2.82, 2.82]) box(0.018, 0.018, 17.2, wire, x, -0.235, 0); box(5.4, 0.018, 0.018, wire, 0, -0.235, 8.72);
  for (const x of [-2.86, 2.86]) box(0.03, 0.012, 17.2, wire, x, -0.735, 0);

  // Bandeaux sobres : du noir, une fine capitale claire
  const [lc, lx] = canvas(2048, 128), ledT = texture(lc); ledT.wrapS = THREE.RepeatWrapping;
  const led = new THREE.MeshBasicMaterial({ map: ledT, fog: false }), panel = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * w / 9); return still(mesh(g, led, root, V(x, y, z), [0, ry, 0])); };
  if (H.panels) {
    panel(21, 0.6, 5.18, -0.4, 1.2, -PI / 2); box(0.12, 0.68, 21.1, black, 5.26, -0.41, 1.2);
    panel(16, 0.6, -2.3, -0.4, 11.38, PI); box(16.2, 0.68, 0.12, black, -2.3, -0.41, 11.46);
    panel(10, 0.6, -9.88, -0.4, 6.4, PI / 2); box(0.12, 0.68, 10.1, black, -9.96, -0.41, 6.4);
  } else for (const [w, d, x, z] of [[0.09, 21, 5.3, 1.2], [15.2, 0.09, -2.3, 11.4], [0.09, 9.8, -9.9, 6.4]]) { box(w + 0.05, 0.05, d + 0.05, wire2, x, -0.06, z); box(w, 0.62, d, tier, x, -0.42, z); }

  // Tribunes : trois gradins qui se rejoignent dans les angles
  const [RE, RN, RW] = H.rows, ROWS = Math.max(RE, RN, RW), DEEP = 0.82, RISE = 0.43, seats = [], studs = [];
  for (let r = 0; r < ROWS; r++) {
    const y = -0.5 + r * RISE, d = r * DEEP, mat = r % 2 ? black : tier;
    if (r < RE) box(DEEP, y - FLOOR + 0.12, 21.5 + d, mat, 6.1 + d, (y + FLOOR) / 2 - 0.05, 1.2 + d / 2); if (r < RN) box(16.6 + d * 2, y - FLOOR + 0.12, DEEP, mat, -2.2, (y + FLOOR) / 2 - 0.05, 12.1 + d); if (r < RW) box(DEEP, y - FLOOR + 0.12, 10.8 + d, mat, -10.5 - d, (y + FLOOR) / 2 - 0.05, 6.4 + d / 2);
    if (r < RE) for (let z = -8.9; z < 11.2 + d; z += 0.68) seats.push({ s: 0, r, x: 6.05 + d, y, z: z + (r % 2) * 0.34, a: -PI / 2, t: z / 11 });
    if (r < RN) for (let x = -9.6 - d; x < 5.6 + d; x += 0.68) seats.push({ s: 1, r, x: x + (r % 2) * 0.34, y, z: 12.05 + d, a: PI, t: 1.1 + (5.6 - x) / 11 });
    if (r < RW) for (let z = 1.6; z < 11.2 + d; z += 0.68) seats.push({ s: 2, r, x: -10.45 - d, y, z: z + (r % 2) * 0.34, a: PI / 2, t: 2.6 + (11 - z) / 11 });
    if (r < RE) for (const z of [5.9, -4.6]) studs.push([5.68 + d, y - 0.02, z, 0]); if (r < RN) for (const x of [-5.6, 3.4]) studs.push([x, y - 0.02, 11.68 + d, 1]);      // veilleuses des escaliers
  }
  const crew = [-0.15, 0.95].map((z) => ({ s: 0, r: 0, x: 4.72, y: -0.52, z, a: -PI / 2, t: 0, crew: 1 }));
  const holders = [], people = seats.filter((q) => { const stair = q.s === 0 ? Math.abs(q.z - 5.9) < 0.42 || Math.abs(q.z + 4.6) < 0.42 : q.s === 1 ? Math.abs(q.x + 5.6) < 0.42 || Math.abs(q.x - 3.4) < 0.42 : false; return !stair && rnd() < H.fill; }).concat(crew);
  people.forEach((q) => { if (q.crew) return Object.assign(q, { fan: 0, style: 0, ph: q.z }); q.fan = rnd() < 0.42 ? 1 : 0; q.style = pick([0, 0, 0, 1, 1, 1, 2]); q.ph = rnd() * 6.28; if (rnd() < 0.03 * H.flags) holders.push(q); });
  const mat = crowdMaterial(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), crowd = [];
  for (let s = 0; s < 3; s++) for (const near of [true, false]) for (let style = 0; style < 3; style++) {
    const l = people.filter((q) => q.s === s && q.style === style && (q.r < 2) === near).sort(() => rnd() - 0.5); if (!l.length) continue;
    const g = person(style, near), o = new THREE.InstancedMesh(g, mat, l.length), at = (n, k, f) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(l.flatMap(f)), k)), c = new THREE.Color();
    at('iSkin', 3, () => c.set(pick(SKIN)).toArray()); at('iShirt', 3, (q) => c.set(q.crew ? '#262c4a' : q.fan === 0 && rnd() < 0.22 ? '#2f5fd0' : pick(SHIRT)).toArray()); at('iHair', 3, () => c.set(pick(HAIR)).toArray()); at('iLife', 4, (q) => [q.ph, q.fan, q.crew ? -9 : rnd(), q.t * 2.1]);
    l.forEach((q, i) => { const k = 0.98 + rnd() * 0.2; o.setMatrixAt(i, M.compose(V(q.x, q.y + 0.03, q.z), Q.setFromAxisAngle(UP, q.a + (rnd() - 0.5) * 0.35), V(k, k, k))); });
    o.computeBoundingSphere(); o.boundingSphere.radius += 0.6; root.add(o); crowd.push(o);
  }
  const stud = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.5), new THREE.MeshBasicMaterial({ color: '#8a6a3c' }), studs.length); studs.forEach(([x, y, z, t], i) => stud.setMatrixAt(i, M.compose(V(x, y, z), Q.setFromAxisAngle(UP, t * PI / 2), V(1, 1, 1)))); stud.frustumCulled = false; root.add(stud);

  // Table de marque et officiels, au bord de la piste
  box(0.7, 0.62, 2.6, lacquer, 4.15, -0.44, 0.4, 0.04); box(0.012, 0.012, 2.5, wire, 3.795, -0.16, 0.4);
  const lampM = [0, 1].map((i) => { const m = new THREE.MeshBasicMaterial({ color: '#23262f' }); still(mesh(new THREE.SphereGeometry(0.085, 16, 12), m, root, V(4.05, -0.02, 0.22 + i * 0.36))); return m; });
  if (holders.length) root.add(flags(holders.map((q) => ({ n: q.fan ? 1 + floor(rnd() * 11) : 0, ph: q.ph, fan: q.fan, m: M.clone().compose(V(q.x, q.y + 0.95, q.z), Q.setFromAxisAngle(UP, q.a), V(0.55, 0.55, 0.55)) })), nations()));

  // Écran géant suspendu : deux chiffres dans le noir
  const [sc, sx] = canvas(1024, 512), screenT = texture(sc), screenM = new THREE.MeshBasicMaterial({ map: screenT, fog: false });
  if (H.screen) still(mesh(new THREE.PlaneGeometry(5.4, 2.7), screenM, root, V(12.9, 6.5, -1.4), [0, -PI / 2, 0])); if (H.screen) box(0.3, 2.86, 5.56, black, 13.08, 6.5, -1.4, 0.05);

  // Projecteurs : douches blanches sur la piste, éventail au fond de la salle
  if (H.rig) for (const s of [-1, 1]) box(0.1, 0.1, 18.4, black, s * 2.4, 7.02, 0.8);
  const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16), new THREE.MeshBasicMaterial({ color: '#fff6e4', fog: false }), 16), lampes16 = lamps.material; for (let i = 0; i < 16; i++) lamps.setMatrixAt(i, M.makeTranslation(i % 2 ? 2.4 : -2.4, 6.92, -6.2 + floor(i / 2) * 2)); lamps.frustumCulled = false; if (H.rig) root.add(lamps);
  const ray = (r0, r1, len) => { const g = new THREE.CylinderGeometry(r0, r1, len, 24, 1, true).translate(0, -len / 2, 0); return g; };
  const beamM = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#fff') }, o: { value: o } },
    vertexShader: 'varying float t;varying vec3 n,e;void main(){t=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 c;uniform float o;varying float t;varying vec3 n,e;void main(){float f=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(c,o*pow(t,1.35)*f*f);}' });   // bords doux : un vrai faisceau dans la brume
  const showers = [], fan = [], sg = ray(0.12, 1.25, 7), fgeo = ray(0.07, 0.75, 13);
  for (const [x, z] of [[2.4, 5.6], [-2.4, 5.6], [2.4, 0.4], [-2.4, 0.4]]) { const b = mesh(sg, beamM(0.12), root, V(x, 6.9, z), [0, 0, x > 0 ? -0.33 : 0.33]); b.castShadow = b.receiveShadow = false; showers.push(b); }
  if (H.beams) for (let i = 0; i < 9; i++) { const k = i / 4 - 1, b = mesh(fgeo, beamM(0.1), root, V(-2 + k * 9.5, 3.5, 20)); b.castShadow = b.receiveShadow = false; b.userData.k = k; fan.push(b); }
  if (H.beams) for (let i = 0; i < 5; i++) { const k = i / 2 - 1, b = mesh(fgeo, beamM(0.1), root, V(14.4, 3.5, 1 + k * 8.5)); b.castShadow = b.receiveShadow = false; b.userData.k = k; b.userData.side = 1; fan.push(b); }

  const live = H.decor?.({ root, box, still, canvas, texture, rnd, wire, small, RE, RN, RW }) || (() => {});
  const aim = mesh(ray(0.09, 0.8, 7), beamM(0), root, V(0, 6.9, 0)); aim.castShadow = aim.receiveShadow = false; aim.material.uniforms.c.value.set('#ffe9c4');
  // Points de lumière : téléphones dans le public, flashs, paillettes d'or
  const [fc, fxx] = canvas(64, 64); const gr = fxx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); fxx.fillStyle = gr; fxx.fillRect(0, 0, 64, 64);
  const dotT = texture(fc), dots = (n, size, blend = THREE.AdditiveBlending) => { const g = new THREE.BufferGeometry(); for (const a of ['position', 'color']) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dotT, vertexColors: true, transparent: true, blending: blend, depthWrite: false, fog: false })); o.frustumCulled = false; root.add(o); return [o, g.attributes.position, g.attributes.color]; };
  const FN = 16, fl = new Float32Array(FN), [pts, fpos, fcol] = dots(FN, 1.1);
  const PN = 46, [, ppos, pcol] = dots(PN, 0.17); for (let i = 0; i < PN; i++) { const q = people[floor(rnd() * people.length)]; ppos.setXYZ(i, q.x + (q.s === 0 ? -0.25 : q.s === 2 ? 0.25 : 0), q.y + 0.36, q.z - (q.s === 1 ? 0.25 : 0)); }
  const GN = 150, [gold, gpos, gcol] = dots(GN, 0.15), gs = Array.from({ length: GN }, () => [rnd(), rnd(), rnd(), rnd()]); gold.visible = false; let goldT = 0;
  let pops = 0, calm = 0, house = 0, hit = 0, time0 = 0; const joy = [0, 0], c = new THREE.Color(), hue = new THREE.Color('#fff'), WARM = new THREE.Color(H.warm), COLD = new THREE.Color('#aebfe6');
  const pop = () => { const i = floor(Math.random() * FN), q = people[floor(Math.random() * people.length)]; fpos.setXYZ(i, q.x, q.y + 0.75, q.z); fpos.needsUpdate = true; fl[i] = 1; };

  let shown = '';
  return {
    root, H, lampes: lampes,
    /** On quitte la salle : tout ce qui n'était qu'à elle est rendu. */
    dispose() { root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); o.dispose?.(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); },
    round(f, foe) {
      crowdU.uFoe.value.set(foe).lerp(c.set('#20222a'), 0.35);
      const words = [[(f.round || 'Finale').toUpperCase(), '#c9c6bf'], ['ÉPÉE', '#6d6f78']], font = '600 46px Rubik,sans-serif', gap = 420; lx.font = font; const w = words.map(([t]) => lx.measureText(t).width + gap), all = Math.ceil(w[0] + w[1]);
      ledT.dispose(); ledT.repeat.x = 960 / all; lc.width = all * 2; lx.fillStyle = '#08090d'; lx.fillRect(0, 0, all * 2, 128); lx.fillStyle = '#3a3d47'; lx.fillRect(0, 0, all * 2, 3); lx.font = font; lx.textBaseline = 'middle'; let x = gap / 2; for (let i = 0; i < 4; i++) { lx.fillStyle = words[i % 2][1]; lx.fillText(words[i % 2][0], x, 67); x += w[i % 2]; } ledT.needsUpdate = true;
    },
    score(name, a, b, col) {
      const k = [name, a, b].join(); if (k === shown) return; shown = k; const x = sx; x.fillStyle = '#08090d'; x.fillRect(0, 0, 1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#1fd876'; x.fillRect(90, 128, 332, 5); x.fillStyle = col; x.fillRect(602, 128, 332, 5); x.fillStyle = '#d9d6cf'; fit(x, 'FRANCE', 332, 56, 600); x.fillText('FRANCE', 256, 84); fit(x, name.toUpperCase(), 332, 56, 600); x.fillText(name.toUpperCase(), 768, 84);
      x.fillStyle = '#fff'; if (a !== null) { x.font = '600 300px Rubik,sans-serif'; x.fillText(a, 256, 330); x.fillText(b, 768, 330); } x.fillStyle = '#3a3d47'; x.fillRect(510, 70, 4, 372); screenT.needsUpdate = true;
    },
    /** Le public prend parti : who 0 = toi, 1 = lui. */
    cheer(who, k = 1) { joy[who] = Math.max(joy[who], k * 1.6); pops = Math.max(pops, 1.2 * k); },
    /** La touche : une onde court sur le parquet, les faisceaux prennent la couleur du vainqueur et s'ouvrent. */
    strike(col, z, k = 1) { hue.set(col); hit = k; stage.uWave.value.set(z, 0, 1); stage.uWaveC.value.set(col); },
    /** Un projecteur se pose sur celui qui vient de s'ouvrir. */
    focus(z, k) { aim.position.z = z; aim.material.uniforms.o.value = 0.34 * k; aim.visible = k > 0.01; stage.uSpot.value.set(z, k); },
    gold(on) { goldT = on ? 14 : 0; },
    lamps(me, him) { lampM[0].color.set(me ? '#2ff08a' : '#23262f'); lampM[1].color.set(him ? '#ff3344' : '#23262f'); },
    /** Téléphone à la peine : un spectateur sur deux s'en va, partout à la fois. */
    lighten() { for (const o of crowd) o.count = Math.ceil(o.count * 0.55); showers.forEach((b) => { b.visible = false; }); },
    update(dt, mode, on) {
      const party = mode === 'menu' || mode === 'salute' || mode === 'end', still = mode === 'slow' || mode === 'bind'; time0 += dt; const h0 = Math.min(1, hit) ** 1.3; crowdU.uTime.value += dt; live(time0, house); vrai?.vit(time0, house, on, hue, h0); crowdU.uSoir.value.set(H.warm); crowdU.uWave.value += ((mode === 'end' ? 1 : mode === 'menu' ? 0.45 : 0) - crowdU.uWave.value) * Math.min(1, dt * 2);
      calm += ((still ? 1 : 0) - calm) * Math.min(1, dt * 6); crowdU.uHush.value = calm; hit = Math.max(0, hit - dt * 0.62); const h = Math.min(1, hit) ** 1.3;
      for (let i = 0; i < 2; i++) { joy[i] = Math.max(0, joy[i] - dt * 0.55); const u = i ? crowdU.uHim : crowdU.uMe; u.value += (Math.min(1, joy[i]) - u.value) * Math.min(1, dt * 7); }
      house += ((party ? 1 : mode === 'fight' ? 0.62 : still || mode === 'replay' ? 0.12 : 0.7) - house) * Math.min(1, dt * 3);
      crowdU.uDim.value = 0.07 + (0.13 + H.glow) * house * on + 0.1 * h; crowdU.uRim.value = 0.07 + 0.13 * house; crowdU.uGlow.value.copy(hue).multiplyScalar(h * 0.75);
      led.color.setScalar(0.35 + 0.65 * house).lerp(hue, 0.75 * h); wire.color.set(H.wire).lerp(hue, Math.min(1, h * 1.3)); lampes16.color.set('#fff6e4').lerp(hue, Math.min(1, h * 1.3)); stage.uOn.value = on;
      showers.forEach((b, i) => { const u = b.material.uniforms; u.o.value = (0.1 + 0.02 * sin(time0 * 0.6 + i)) * on * (0.55 + 0.45 * house) + 0.1 * h; u.c.value.copy(WARM).lerp(hue, Math.min(1, h * 1.4)); });
      fan.forEach((b, i) => { const { k, side } = b.userData, open = 0.16 + 0.42 * h + 0.05 * sin(time0 * 0.23 + i * 1.7) * (1 - h) + 0.12 * h * sin(time0 * 5 + i), u = b.material.uniforms; if (side) b.rotation.set(PI + k * open * 1.3, 0, -0.12); else b.rotation.set(PI + 0.1, 0, -k * open * 1.3);
        u.o.value = (party ? 0.13 : 0.05 + 0.03 * house) * (1 - calm * 0.8) + 0.42 * h; u.c.value.copy(COLD).lerp(hue, Math.min(1, h * 1.5)); });
      const w = stage.uWave.value; if (w.z > 0) { w.y += dt * 9; w.z = Math.max(0, w.z - dt * 0.75); }
      pops = Math.max(0, pops - dt); if (Math.random() < dt * (pops > 0 ? 20 : party ? 1.1 : 0)) pop(); let any = false; for (let i = 0; i < FN; i++) { fl[i] = Math.max(0, fl[i] - dt * 7); any ||= fl[i] > 0; const v = fl[i] ** 2; fcol.setXYZ(i, v, v, v); } fcol.needsUpdate = true; pts.visible = any;
      for (let i = 0; i < PN; i++) { const v = (0.2 + 0.25 * Math.max(0, sin(time0 * 0.35 + i * 2.4))) * (1 - calm * 0.7); pcol.setXYZ(i, v * 0.85, v * 0.92, v); } pcol.needsUpdate = true;
      gold.visible = goldT > 0; if (goldT > 0) { goldT -= dt; const e = Math.min(1, goldT / 2); gs.forEach(([a, b, d, f], i) => { const y = 6 - ((time0 * (0.42 + 0.3 * f) + b * 6.4) % 6.4), g = e * Math.max(0.12, sin(time0 * (3 + 4 * f) + i)) ; gpos.setXYZ(i, -3.5 + a * 7 + 0.25 * sin(time0 + i), y, -1.8 + d * 7); gcol.setXYZ(i, g * 1.6, g * 1.1, g * 0.45); }); gpos.needsUpdate = gcol.needsUpdate = true; }
      return h;
    },
  };
}
