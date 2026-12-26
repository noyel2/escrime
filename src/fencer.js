import * as THREE from 'three';
import { V, vinyl, mesh, lathe } from './shapes.js';
import { limb, ball, melt, smin, smax, skin, weigh } from './sculpt.js';

const { lerp, clamp } = THREE.MathUtils;
const CREAM = '#fbf6ec';
export const BLADE = 1.06, STRIDE = 0.56;      // de la main à la pointe ; longueur d'un pas

/** Matière dont les motifs sont peints à partir de la pose de repos (vRest) : nets à toute distance. */
function painted(color, paint, uniforms = {}, o = {}) {
  const m = vinyl(color, o);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    const decl = Object.entries(uniforms).map(([k, u]) => `uniform ${u.value.isTexture ? 'sampler2D' : u.value.isColor ? 'vec3' : u.value.isVector4 ? 'vec4' : 'float'} ${k};`).join('\n');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;\n${decl}\nfloat edge(float d){float w=fwidth(d)*.7+1e-5;return smoothstep(-w,w,d);}\nfloat line(float d,float r){return 1.-edge(abs(d)-r);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p = vRest; vec3 c = diffuseColor.rgb; ${paint} diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => paint;
  return m;
}
const col = (c) => ({ value: new THREE.Color(c) });

// ---------------------------------------------------------------- Épée
const N = 22;
export function epee(color) {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#eef3f7', metalness: 0.55, roughness: 0.2, side: THREE.DoubleSide });
  mesh(lathe([[0.012, 0.03], [0.05, 0.026], [0.075, 0], [0.081, -0.028]]), steel, g, V(0, 0, 0.085), [Math.PI / 2, 0, 0]);
  mesh(new THREE.TorusGeometry(0.081, 0.004, 8, 40), vinyl(color), g, V(0, 0, 0.057));
  const geo = new THREE.CylinderGeometry(0.0065, 0.013, 1, 10, N).translate(0, 0.5, 0).rotateX(Math.PI / 2), rest = geo.attributes.position.clone();
  const blade = mesh(geo, steel, g); blade.frustumCulled = false;
  const tip = mesh(new THREE.SphereGeometry(0.016, 14, 10), vinyl(color), g);
  mesh(new THREE.CapsuleGeometry(0.016, 0.15, 6, 14), vinyl('#23262f'), g, V(0, 0, -0.02), [Math.PI / 2, 0, 0]);
  const L = BLADE - 0.1;
  g.setBend = (h, squash = 0) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.max(0, rest.getZ(i)); p.setXYZ(i, rest.getX(i), rest.getY(i) + h * Math.sin(Math.PI * t ** 1.25), 0.1 + t * (L - squash)); }
    p.needsUpdate = true; tip.position.set(0, 0, 0.1 + L - squash);
  };
  g.setBend(0);
  return g;
}

// ---------------------------------------------------------------- Tête
const HR = 0.01;       // finesse de sculpture de la tête
function makeHead(o) {
  const g = new THREE.Group(), b = o.build, J = b.jaw, F = o.femme ? 1 : 0, parts = { lids: [], brows: [], eyes: [] };
  const face = melt([
    [ball([0, 0.045, -0.012], 0.112, 0.118, 0.128), 0.01],
    [ball([0, -0.052, 0.03], J, 0.07, 0.082), 0.07], [ball([0, -0.098, 0.066], J * 0.42, 0.026, 0.03), 0.045],
    [ball([-0.056, -0.028, 0.07], 0.036, 0.032, 0.03), 0.04], [ball([0.056, -0.028, 0.07], 0.036, 0.032, 0.03), 0.04],
    [limb([-0.06, 0.052, 0.092], [0.06, 0.052, 0.092], 0.016 - 0.006 * F, 0.016 - 0.006 * F), 0.04],
    [limb([0, 0.022, 0.112], [0, -0.016, 0.137], 0.01, 0.0185 - 0.004 * F), 0.018],
    [ball([-0.015, -0.02, 0.126], 0.011, 0.009, 0.011), 0.01], [ball([0.015, -0.02, 0.126], 0.011, 0.009, 0.011), 0.01],
    [limb([-0.017, -0.066, 0.106], [0.017, -0.066, 0.106], 0.0075, 0.0075), 0.014],
    [ball([-0.115, 0.012, -0.012], 0.014, 0.032, 0.022), 0.012], [ball([0.115, 0.012, -0.012], 0.014, 0.032, 0.022), 0.012],
    [limb([0, -0.02, -0.025], [0, -0.25, -0.03], b.neck * 0.95, b.neck * 1.08), 0.05],
  ]);
  const tone = new THREE.Color(o.skin), warm = tone.clone().lerp(new THREE.Color('#e2523c'), 0.3), lip = tone.clone().lerp(new THREE.Color('#b8323a'), F ? 0.6 : 0.32);
  mesh(skin(face, [-0.15, -0.21, -0.17], [0.15, 0.19, 0.18], HR), painted(o.skin, `
    float ax = abs(p.x);
    c = mix(c, uWarm, .55 * exp(-(pow(ax-.06,2.)+pow(p.y+.028,2.))/.0009) * step(0.,p.z) + .5*exp(-(p.x*p.x+pow(p.y+.016,2.))/.0005)*step(.1,p.z) + .4*smoothstep(.108,.125,ax));
    c = mix(c, uLip, (1.-smoothstep(.75,1.05,length(vec2(p.x/.034,(p.y+.067-ax*ax*9.)/.0075))))*step(.07,p.z)); c *= 1.-.55*line(p.y+.066-ax*ax*9.,.0011)*(1.-edge(ax-.036))*step(.07,p.z);`, { uWarm: { value: warm }, uLip: { value: lip } }, { roughness: 0.55 }), g);

  const white = new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.18, clearcoat: 1 }), iris = vinyl(o.eye, { roughness: 0.25, sheen: 0 }), black = new THREE.MeshStandardMaterial({ color: '#0d0a0a', roughness: 0.1 }), shine = new THREE.MeshBasicMaterial({ color: '#fff' });
  const hair = vinyl(o.hair, { roughness: 0.7 }), lidm = vinyl(tone.clone().lerp(warm, 0.25));
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.044, 0.021, 0.0885); e.scale.setScalar(1.24); g.add(e);
    const look = new THREE.Group(); look.rotation.y = s * 0.05; e.add(look); parts.eyes.push(look);
    mesh(new THREE.SphereGeometry(0.0225, 26, 20), white, e);
    mesh(new THREE.SphereGeometry(0.0225, 24, 12, 0, 7, 0, 0.66), iris, look, V(0, 0, 0.0007), [Math.PI / 2, 0, 0]);
    mesh(new THREE.SphereGeometry(0.0225, 20, 10, 0, 7, 0, 0.36), black, look, V(0, 0, 0.0013), [Math.PI / 2, 0, 0]);
    mesh(new THREE.SphereGeometry(0.0032, 10, 8), shine, look, V(0.0065, 0.0075, 0.0215));
    const lid = mesh(new THREE.SphereGeometry(0.0243, 26, 14, 0, 7, 0, 1.32), lidm, e); parts.lids.push(lid);
    if (F) mesh(new THREE.TorusGeometry(0.0243, 0.0019, 6, 24, Math.PI * 0.9), black, lid, V(0, 0.006, 0), [Math.PI / 2, 0, 0.16]);
    const br = new THREE.CatmullRomCurve3([V(-0.026, -0.004, 0), V(-0.006, 0.004, 0.006), V(0.014, 0.003, 0.002), V(0.028, -0.006, -0.012)].map((q) => { q.x *= s; return q; }));
    const bw = mesh(new THREE.TubeGeometry(br, 18, 0.0068 * o.brow, 10), hair, g, V(s * 0.047, 0.066, 0.108), null, [1, 1, 0.75]); bw.userData.s = s; parts.brows.push(bw);
    for (const t of [0, 1]) mesh(new THREE.SphereGeometry(0.0067 * o.brow, 10, 8), hair, bw, br.getPoint(t));
  }

  // Cheveux, moustache, barbe
  const crown = ball([0, 0.052, -0.018], 0.124, 0.123, 0.137), top = [];
  const line = (x, y, z) => { const ax = Math.abs(x); return 0.075 - 0.012 * F + 0.25 * ax - y + Math.max(0, z + 0.02) * 0.55 - Math.max(0, -z) * 1.7; };   // implantation
  const S = o.style;
  if (S === 'court') for (let i = -2; i <= 2; i++) top.push([limb([i * 0.032, 0.15, -0.03], [i * 0.036, 0.148, 0.07], 0.026, 0.02), 0.03]);
  if (S === 'meche') for (let i = 0; i < 6; i++) top.push([limb([-0.075 + i * 0.027, 0.13, -0.05], [-0.05 + i * 0.031, 0.178 - i * 0.006, 0.075 + (i % 2) * 0.012], 0.032, 0.014), 0.014]);
  if (S === 'arriere') for (let i = 0; i < 7; i++) { const x = -0.084 + i * 0.028; top.push([limb([x * 0.85, 0.138 - x * x * 5, 0.075], [x * 0.9, 0.12, -0.125], 0.021, 0.026), 0.01]); }
  if (S === 'boucles') for (let i = 0; i < 46; i++) { const y = 1 - i / 45 * 1.0, a = i * 2.4, r = Math.sqrt(1 - y * y), q = [Math.cos(a) * r * 0.112, 0.062 + y * 0.115, -0.018 + Math.sin(a) * r * 0.122]; if (!(q[2] > 0.055 && q[1] < 0.115)) top.push([ball(q, 0.03), 0.009]); }
  if (S === 'queue') top.push([limb([0, 0.12, -0.12], [0, 0.13, -0.175], 0.034, 0.03), 0.02], [limb([0, 0.13, -0.18], [0, -0.08, -0.225], 0.042, 0.016, 0.012, 0.4), 0.02], [limb([0.03, 0.15, 0.06], [-0.1, 0.085, 0.062], 0.022, 0.017), 0.03], [limb([-0.1, 0.085, 0.062], [-0.115, -0.02, 0.045], 0.016, 0.008), 0.02], [limb([0.03, 0.15, 0.06], [0.104, 0.08, 0.058], 0.022, 0.014), 0.03], [limb([0.104, 0.08, 0.058], [0.115, -0.02, 0.045], 0.014, 0.007), 0.02]);
  if (S === 'carre') for (const s of [-1, 1]) top.push([limb([s * 0.1, 0.07, 0.0], [s * 0.112, -0.075, 0.018], 0.036, 0.032), 0.04], [limb([s * 0.05, 0.05, -0.1], [s * 0.055, -0.085, -0.085], 0.05, 0.04), 0.05], [limb([-0.045, 0.145, 0.055], [s * 0.088, 0.09, 0.066], 0.022, 0.02), 0.03]);
  const locks = top.length ? melt(top) : () => 9, cap = S === 'boucles' ? 0.004 : 0;
  const wig = (l) => mesh(skin((x, y, z) => smin(smax(crown(x, y, z) - cap, line(x, y, z), 0.014), l(x, y, z), 0.022), [-0.18, -0.16, -0.29], [0.18, 0.24, 0.14], HR), hair, g);
  parts.free = wig(locks); parts.under = wig(S === 'queue' ? melt(top.slice(0, 2)) : S === 'carre' ? melt([top[1], top[4]]) : S === 'boucles' ? melt(top.filter((_, i) => i > 12)) : () => 9);   // tassés sous le masque
  if (o.barbe) {
    const chin = melt([[ball([0, -0.06, 0.03], J + 0.012, 0.074, 0.088), 0.02], [ball([0, -0.125, 0.07], 0.042, 0.05, 0.036), 0.05]]);
    mesh(skin((x, y, z) => { const mouth = ball([0, -0.062, 0.115], 0.031, 0.0145, 0.03)(x, y, z); return smax(smax(chin(x, y, z), y + 0.034 - Math.max(0, Math.abs(x) - 0.052) * 1.6, 0.012), -mouth, 0.008); }, [-0.13, -0.2, -0.03], [0.13, 0.06, 0.15], HR), hair, g);
  }
  if (o.moustache) mesh(skin(melt([-1, 1].flatMap((s) => [[limb([s * 0.006, -0.043, 0.127], [s * 0.043, -0.052, 0.112], 0.0135, 0.0105), 0.01], [limb([s * 0.043, -0.052, 0.112], [s * 0.071, -0.036, 0.091], 0.0105, 0.004), 0.008]])), [-0.09, -0.08, 0.07], [0.09, -0.01, 0.155], 0.006), hair, g);
  const mask = makeMask(o); g.add(mask); parts.mask = mask;
  g.scale.setScalar(b.head * 1.06); g.userData = parts;
  return g;
}

// ---------------------------------------------------------------- Masque
let wire;
function wireTexture() {
  if (wire) return wire;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = 'rgba(20,23,32,.2)'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#20232d'; x.fillRect(0, 0, 64, 15); x.fillRect(0, 0, 15, 64); x.fillStyle = '#939cb0'; x.fillRect(15, 4, 49, 5); x.fillRect(4, 15, 5, 49);
  wire = new THREE.CanvasTexture(c); wire.wrapS = wire.wrapT = THREE.RepeatWrapping; wire.colorSpace = THREE.SRGBColorSpace; wire.anisotropy = 8;
  return wire;
}
/** Masque : dôme grillagé, bourrelet, bavette matelassée, sangle. */
function makeMask(o) {
  const m = new THREE.Group(), T = 1.62, tilt = -0.2, up = new THREE.Matrix4().makeRotationX(Math.PI / 2 + tilt);
  const shape = (v) => { v.set(v.x * 0.147, v.y * (v.y > 0 ? 0.172 : 0.165), v.z * (v.z > 0 ? 0.192 : 0.16)); v.z -= Math.abs(v.x) * 0.1; v.y += 0.012; v.z += 0.004; return v; };
  const geo = new THREE.SphereGeometry(1, 56, 36, 0, Math.PI * 2, 0, T), p = geo.attributes.position, uv = geo.attributes.uv, v = V();
  for (let i = 0; i < p.count; i++) { shape(v.fromBufferAttribute(p, i).applyMatrix4(up)); p.setXYZ(i, v.x, v.y, v.z); uv.setXY(i, Math.atan2(v.x, v.z + 0.06) * 13, v.y * 74); }
  geo.computeVertexNormals();
  mesh(geo, new THREE.MeshStandardMaterial({ map: wireTexture(), transparent: true, roughness: 0.35, metalness: 0.4, side: THREE.FrontSide }), m).castShadow = true;
  const ring = (k, dz) => new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2; shape(v.set(Math.sin(T) * Math.cos(a), Math.cos(T), Math.sin(T) * Math.sin(a)).applyMatrix4(up)); return V(v.x * k, (v.y - 0.012) * k + 0.012, v.z + dz); }), true);
  mesh(new THREE.TubeGeometry(ring(1, 0), 90, 0.0145, 12, true), vinyl(o.color), m);
  mesh(new THREE.TubeGeometry(ring(1.0, 0.024), 90, 0.007, 10, true), vinyl(CREAM), m);
  const outer = melt([[ball([0, -0.135, 0.062], 0.13, 0.075, 0.115), 0.01], [ball([0, -0.205, 0.07], 0.095, 0.075, 0.075), 0.05]]);
  mesh(skin((x, y, z) => smax(smax(outer(x, y, z), y + 0.098 + z * 0.12, 0.016), -z - 0.015, 0.02), [-0.16, -0.31, -0.05], [0.16, -0.07, 0.21], 0.009), painted(CREAM, 'float q = length(vec2(p.x/.105,(p.y+.13)/.142)); c = mix(c, uA, edge(q-.86)*(1.-edge(p.y+.128))); c *= 1.-.18*line(q-.7,.012)*(1.-edge(p.y+.128));', { uA: col(o.color) }), m);
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -0.7, 0, 0.7, 1].map((t) => V(t * 0.134, 0.03, -0.01 - Math.sqrt(1 - t * t) * 0.152))), 40, 0.0085, 8), vinyl('#2b2f3a'), m, null, null, [1, 1, 1]);
  return m;
}

// ---------------------------------------------------------------- Mains
function glove(mat, side) {
  const f = [[ball([0, 0.002, -0.006], 0.034, 0.038, 0.044), 0.01]];
  for (let i = 0; i < 4; i++) { const z = 0.036 - i * 0.0225, r = 0.0125 - (i === 3 ? 0.0015 : 0); f.push([limb([side * 0.03, 0.014, z], [side * 0.036, -0.02, z + 0.002], r, r), 0.006], [limb([side * 0.036, -0.02, z + 0.002], [side * 0.002, -0.036, z + 0.004], r, r * 0.9), 0.008]); }
  f.push([limb([-side * 0.026, 0.012, -0.012], [-side * 0.012, 0.031, 0.045], 0.0165, 0.012), 0.012]);
  return new THREE.Mesh(skin(melt(f), [-0.07, -0.07, -0.07], [0.07, 0.07, 0.08], 0.0062), mat);
}
function openHand(mat, side) {
  const f = [[ball([0, -0.045, 0], 0.036, 0.046, 0.019), 0.01], [limb([0, 0.02, 0], [0, -0.03, 0], 0.026, 0.03), 0.02]];
  for (let i = 0; i < 4; i++) { const x = side * (0.027 - i * 0.018), l = [0.038, 0.045, 0.042, 0.032][i]; f.push([limb([x, -0.078, 0], [x * 1.1, -0.078 - l * 0.7, 0.006], 0.0108, 0.01), 0.008], [limb([x * 1.1, -0.078 - l * 0.7, 0.006], [x * 1.05, -0.078 - l * 1.25, 0.026], 0.01, 0.0085), 0.006]); }
  f.push([limb([side * 0.03, -0.03, 0.004], [side * 0.052, -0.075, 0.022], 0.0145, 0.0105), 0.014]);
  return new THREE.Mesh(skin(melt(f), [-0.08, -0.17, -0.05], [0.08, 0.05, 0.06], 0.0062), mat);
}

// ---------------------------------------------------------------- Corps
const BONES = ['pelvis', 'chest', 'armR', 'foreR', 'armL', 'foreL', 'thighR', 'shinR', 'thighL', 'shinL', 'footR', 'footL'];
const A = (v) => [v.x, v.y, v.z];
/** Repère d'un os : y le long de l'os, z vers `ref`. */
function frame(a, b, ref, out = new THREE.Matrix4()) {
  const y = b.clone().sub(a).normalize(), z = ref.clone().addScaledVector(y, -ref.dot(y)).normalize();
  return out.makeBasis(new THREE.Vector3().crossVectors(y, z), y, z).setPosition(a);
}
/** Coude ou genou : deux longueurs, un sens de flexion. */
function bend(a, c, l1, l2, pole) {
  const d = c.clone().sub(a), D = clamp(d.length(), 0.05, (l1 + l2) * 0.9995); d.normalize();
  const x = (D * D + l1 * l1 - l2 * l2) / (2 * D), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return [a.clone().addScaledVector(d, x).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - x * x))), a.clone().addScaledVector(d, D), side];
}

function rig(b) {
  const H = b.leg, y = (k) => H + b.tor * k, R = { H };
  R.up = b.tor * 0.545; R.fore = b.tor * 0.49; R.thigh = (H - 0.085) * 0.52; R.shin = (H - 0.085) * 0.5;
  R.waist = V(0, y(0.24), 0); R.neck = V(0, y(1), -0.01);
  for (const [k, s] of [['R', -1], ['L', 1]]) {
    const sh = R['sh' + k] = V(s * b.sw, y(0.86), -0.005), d = V(s * 0.72, -0.69, 0).normalize();
    R['el' + k] = sh.clone().addScaledVector(d, R.up); R['wr' + k] = R['el' + k].clone().addScaledVector(d, R.fore);
    const hp = R['hp' + k] = V(s * b.hw * 0.56, H - 0.03, 0), kd = V(s * 0.1, -1, 0).normalize();
    R['kn' + k] = hp.clone().addScaledVector(kd, R.thigh); R['an' + k] = R['kn' + k].clone().addScaledVector(kd, R.shin);
  }
  return R;
}

export class Fencer {
  constructor(o) {
    this.o = o; this.root = new THREE.Group(); const b = o.build, R = this.R = rig(b), root = this.root;
    Object.assign(this, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, side: -1, step: 0, cheer: 0, bend: 0, beat: 1, stand: 0, masked: true, reach: 1, salute: 0, vz: 0, seed: Math.random() * 9 });
    this.target = V(0, 1.2, 2.5);
    this.springs = Object.fromEntries(Object.entries({ lean: [170, 10], yaw: [190, 10], nod: [240, 10], tilt: [230, 8], hop: [120, 9] }).map(([n, [k, d]]) => [n, { x: 0, v: 0, k, d }]));
    this.chestY = (b.leg * 0.86 + b.tor * 0.62);
    const y = (k) => b.leg + b.tor * k, F = o.femme ? 1 : 0, G = 0.0155;

    // Squelette à plat : chaque os reçoit directement son repère
    const bk = V(0, 0, -1), fw = V(0, 0, 1);
    this.rest = { pelvis: frame(V(0, R.H, 0), R.waist, fw), chest: frame(R.waist, R.neck, fw) };
    for (const k of ['R', 'L']) { this.rest['arm' + k] = frame(R['sh' + k], R['el' + k], bk); this.rest['fore' + k] = frame(R['el' + k], R['wr' + k], bk); this.rest['thigh' + k] = frame(R['hp' + k], R['kn' + k], fw); this.rest['shin' + k] = frame(R['kn' + k], R['an' + k], fw); this.rest['foot' + k] = new THREE.Matrix4().setPosition(R['an' + k]); }
    this.bones = BONES.map(() => { const q = new THREE.Bone(); q.matrixAutoUpdate = false; root.add(q); return q; });
    this.skeleton = new THREE.Skeleton(this.bones, BONES.map((n) => this.rest[n].clone().invert()));
    const wear = (geo, mat, segs) => { const m = new THREE.SkinnedMesh(weigh(geo, BONES, segs), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(this.skeleton, new THREE.Matrix4()); root.add(m); return m; };
    const S = {}; for (const k of ['R', 'L']) Object.assign(S, { ['arm' + k]: [[A(R['sh' + k]), A(R['el' + k])]], ['fore' + k]: [[A(R['el' + k]), A(R['wr' + k])]], ['thigh' + k]: [[A(R['hp' + k]), A(R['kn' + k])]], ['shin' + k]: [[A(R['kn' + k]), A(R['an' + k])]] });
    const trunk = { pelvis: [[[-b.hw * 0.5, y(-0.02), 0], [b.hw * 0.5, y(-0.02), 0]], [[0, y(0), 0], [0, y(0.16), 0]]], chest: [[[0, y(0.36), 0], [0, y(1), 0]], [[-b.sw * 0.62, y(0.84), 0], [b.sw * 0.62, y(0.84), 0]], [[-b.cw * 0.5, y(0.6), 0], [b.cw * 0.5, y(0.6), 0]]] };

    // Veste : cage, pectoraux, dorsaux, épaules et manches fondus d'un seul tenant
    const jac = [
      [ball([0, y(0.62), -0.004], b.cw, b.tor * 0.4, b.cd), 0.05], [ball([0, y(0.24), 0.004], b.ww, b.tor * 0.36, b.wd), 0.09], [ball([0, y(-0.05), -0.004], b.hw * 1.04, b.tor * 0.26, b.hd * 1.05), 0.07],
      [limb([-b.sw * 0.7, y(0.87), -0.012], [b.sw * 0.7, y(0.87), -0.012], b.arm * 0.95), 0.07], [limb([0, y(0.84), -0.02], [0, y(1.08), -0.014], b.neck * 1.45, b.neck * 1.12), 0.06],
    ];
    for (const [k, s] of [['R', -1], ['L', 1]]) jac.push(
      [ball([s * b.cw * 0.45, y(0.69 - 0.05 * F), b.cd * 0.72], b.pec * 1.12, b.pec * (0.8 + 0.1 * F), b.pec * (0.62 + 0.32 * F)), 0.045], [ball([s * b.cw * 0.62, y(0.55), -b.cd * 0.38], b.cw * 0.42, b.tor * 0.24, b.cd * 0.62), 0.06],
      [ball([s * (b.sw + 0.008), y(0.855), -0.005], b.arm * 1.2, b.arm * 1.16, b.arm * 1.16), 0.05], [limb(A(R['sh' + k]), A(R['el' + k]), b.arm, b.arm * 0.76, b.arm * 0.16, 0.48), 0.035], [limb(A(R['el' + k]), A(R['wr' + k]), b.arm * 0.78, b.fore * 0.74, b.fore * 0.24, 0.26), 0.03]);
    const jacket = melt(jac), cutN = y(1.13), cutH = y(-0.22);
    const folds = (x, yy, z) => 0.0028 * Math.sin(yy * 95 + x * 30 + Math.sin(z * 40)) * Math.exp(-(((yy - y(0.2)) / 0.07) ** 2)) * (Math.abs(x) < b.hw * 1.3 ? 1 : 0);
    const back = this.back(o), X = b.cw + b.arm + b.tor * 0.8;
    wear(skin((x, yy, z) => { let d = jacket(x, yy, z) + folds(x, yy, z); d = smax(d, yy - cutN, 0.012); return smax(d, cutH - yy + Math.min(x * x, 0.05) * 1.1, 0.014); }, [-X, y(-0.36), -0.26], [X, y(1.2), 0.3], G),
      painted(CREAM, `
        float ax = abs(p.x), yoke = p.y - (uY.x - ax*.32 + (p.z>0. ? .0 : .012)), sleeve = ax - uY.z;
        float al = (ax-uY.z)*.72 - (p.y-uSh.x)*.69, arm = step(uY.z*.98,ax)*step(0.,al), z1 = max(edge(yoke), arm)*(1.-edge(al-uSh.y));
        c = mix(c, uA, z1*(1.-edge(p.y-uY.w))); c = mix(c, uB, line(al-uSh.y-.016,.0055)*step(uY.z,ax));
        c = mix(c, uB, line(yoke+.017,.0042)*(1.-arm));
        c = mix(c, uA, edge(uY.y+.014+min(p.x*p.x,.05)*1.1-p.y));
        float zip = p.x - .052 - (p.y-uY.x)*.05; if (p.z>0.) { c *= 1.-.3*line(zip,.0016)*(1.-edge(yoke+.02)); c = mix(c, uB, line(zip-.007,.0022)*(1.-edge(yoke+.02))*step(uY.y+.03,p.y)); }
        c *= 1.-.13*line(ax-uY.z*.72+(uY.x-p.y)*.14,.0014)*(1.-edge(yoke+.02));
        if (p.z<0.) { vec2 q = vec2(.5-p.x/.24*.5*1.6, (p.y-uBackY)/.13+.5); if (q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) c = mix(c, uA, texture2D(uBack,q).a); }`,
      { uA: col(o.color), uB: col(o.trim), uY: { value: new THREE.Vector4(y(0.83), cutH, b.sw, cutN - 0.012) }, uSh: { value: new THREE.Vector4(y(0.86), R.up * 0.62, 0, 0) }, uBack: { value: back }, uBackY: { value: y(0.47) } }), { ...trunk, armR: S.armR, foreR: S.foreR, armL: S.armL, foreL: S.foreL });

    // Culotte, bas et chaussures
    const br = [[ball([0, y(-0.06), -0.005], b.hw * 0.98, b.tor * 0.24, b.hd), 0.05]], so = [], feet = [];
    for (const [k, s] of [['R', -1], ['L', 1]]) {
      const h = R['hp' + k], n = R['kn' + k], a = R['an' + k], low = n.clone().lerp(a, 0.24);
      br.push([ball([h.x * 1.02, y(-0.13), -b.hd * 0.5], b.hw * 0.56, b.tor * 0.17, b.hd * 0.68), 0.05], [limb(A(h), A(n), b.thigh, b.calf * 1.08, b.thigh * 0.1, 0.32), 0.035], [limb(A(n), A(low), b.calf * 1.1, b.calf * 1.04), 0.03]);
      so.push([limb([n.x, n.y, n.z], A(a), b.calf * 0.9, b.calf * 0.58), 0.004], [limb([lerp(n.x, a.x, 0.2), lerp(n.y, a.y, 0.2), -b.calf * 0.28], [lerp(n.x, a.x, 0.52), lerp(n.y, a.y, 0.52), -b.calf * 0.14], b.calf * 0.78, b.calf * 0.55), 0.05]);
      feet.push([limb([a.x, 0.047, -0.045], [a.x + s * 0.012, 0.04, 0.125], 0.047, 0.043), 0.02], [limb([a.x, 0.055, -0.018], [a.x, 0.105, -0.012], 0.047, b.calf * 0.7 + 0.008), 0.03], [limb([a.x, 0.075, 0.03], [a.x + s * 0.006, 0.048, 0.09], 0.036, 0.036), 0.03]);
    }
    const W = b.hw + 0.16, kn = R.knR.y;
    wear(skin(melt(br), [-W, kn - R.shin * 0.42, -0.24], [W, y(0.22), 0.2], G), painted(CREAM, `
        float ax = abs(p.x), cuff = p.y - uK; c = mix(c, uA, 1.-edge(cuff)); c *= 1.-.2*line(cuff-.012,.0014);
        float st = p.z - .004; c = mix(c, uA, line(st,.0125)*edge(ax-uW-(uK2-p.y)*.06)*edge(cuff)); c = mix(c, uB, line(abs(st)-.018,.0022)*edge(ax-uW-(uK2-p.y)*.06)*edge(cuff));`,
      { uA: col(o.color), uB: col(o.trim), uK: { value: lerp(kn, R.anR.y, 0.24) - b.calf * 0.72 }, uK2: { value: R.H }, uW: { value: b.hw * 0.62 } }), { pelvis: trunk.pelvis, thighR: S.thighR, shinR: S.shinR, thighL: S.thighL, shinL: S.shinL });
    wear(skin(melt(so), [-W - 0.04, 0.03, -0.18], [W + 0.04, kn + 0.07, 0.14], 0.011), painted(o.color, 'c = mix(c, uB, line(p.y-uK,.008)); c = mix(c, vec3(1.,.97,.92), line(p.y-uK+.022,.0045));', { uB: col(o.trim), uK: { value: lerp(kn, R.anR.y, 0.42) } }), { shinR: S.shinR, shinL: S.shinL });
    wear(skin((x, yy, z) => smax(melt(feet)(x, yy, z), 0.002 - yy, 0.012), [-W - 0.06, -0.02, -0.13], [W + 0.06, 0.18, 0.2], 0.0095), painted('#ffffff', `
        float t = p.z - p.y*.5; c = mix(c, uA, line(t-.012,.0085)+line(t+.02,.0085)); c = mix(c, uA, edge(p.y-.118)); c = mix(c, uB, 1.-edge(p.y-.02));`, { uA: col(o.color), uB: col(o.trim) }), { footR: [[[R.anR.x, 0.03, -0.05], [R.anR.x, 0.03, 0.13]]], footL: [[[R.anL.x, 0.03, -0.05], [R.anL.x, 0.03, 0.13]]] });

    this.head = makeHead(o); root.add(this.head);
    const hs = 0.92 + b.fore * 3;
    this.handR = new THREE.Group(); const gl = glove(vinyl(CREAM), 1), wp = this.weapon = epee(o.color); gl.scale.setScalar(hs); this.handR.add(gl, wp); gl.castShadow = gl.receiveShadow = true;
    this.handL = openHand(vinyl(o.skin), 1); this.handL.scale.setScalar(hs); this.handL.castShadow = true;
    // Crispin du gant, aligné sur l'avant-bras
    this.cuff = new THREE.Group(); this.cuff.matrixAutoUpdate = false; const f = b.fore;
    mesh(lathe([[f * 0.98, -0.125], [f * 1.0, -0.12], [f * 0.86, -0.05], [f * 0.76, 0.015]]), vinyl(o.color, { side: THREE.DoubleSide }), this.cuff);
    mesh(new THREE.TorusGeometry(f * 0.985, 0.005, 8, 36), vinyl(o.trim), this.cuff, V(0, -0.121, 0), [Math.PI / 2, 0, 0]);
    root.add(this.handR, this.handL, this.cuff);
    this.held = makeMask(o); this.held.scale.setScalar(b.head * 1.06); root.add(this.held);
  }
  back(o) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 220;
    if (o.back) { let s = 200; do { x.font = `800 ${s}px Rubik,sans-serif`; s -= 6; } while (x.measureText(o.back).width > 480); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.back, 256, 118); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  jolt(k = 1, zone = 'corps') {
    const s = this.springs, r = Math.random() < 0.5 ? -1 : 1;
    if (zone === 'tete') { s.nod.v -= 9 * k; s.tilt.v += 5 * r * k; } if (zone === 'jambe') { s.lean.v += 10 * k; s.hop.v += 1.6 * k; } if (zone === 'main') s.yaw.v -= 9 * k;
    s.lean.v -= 5 * k; s.yaw.v += 3 * r * k; s.nod.v -= 4 * k; s.tilt.v += 3 * r * k; s.hop.v += 0.5 * k;
  }
  swing(dt) {
    for (let n = 2; n--;) for (const s of Object.values(this.springs)) { s.v += (-s.k * s.x - s.d * s.v) * dt / 2; s.x += s.v * dt / 2; }
    this.springs.hop.x = Math.max(0, this.springs.hop.x);
  }
  put(name, a, b, ref) { const m = this.bones[BONES.indexOf(name)].matrix; frame(a, b, ref, m); m.multiply(NONE); }

  /** Pose complète. Regarde vers +z local ; side : -1 couvre sa droite, +1 sa gauche. */
  update(time) {
    const { o, R, lunge: L, wind: W, hurt: h, stun: S, side: sd, cheer: C, parry: Q, beat: B, salute: G, stand: T } = this, b = o.build, sp = this.springs;
    const w = time * 3 + this.seed, calm = (1 - L) * (1 - W), rest = 1 - T, live = rest * calm * (1 - G) * (1 - S), beat2 = time * 6.8 + this.seed, spring = Math.abs(Math.sin(beat2)) * live, bob = Math.sin(w) * 0.003 * T + (spring - 0.5) * 0.045 * live;   // toujours sur les pointes
    const ph = this.step - Math.floor(this.step), foot = (from) => { const k = clamp((ph - from) / 0.42, 0, 1); return [(k * k * (3 - 2 * k) - ph) * STRIDE, Math.sin(k * Math.PI) * 0.05]; };
    const [fz, fy] = foot(0.04), [bz, by] = foot(0.5), up = Math.max(T, G), walk = Math.abs(Math.sin(this.step * Math.PI * 2)) * 0.014 + sp.hop.x;

    // Appuis : garde fléchie, fente, ou debout au repos
    const toe = Math.max(0, spring - 0.45) * 0.045, an = 0.085, ar = V(-0.07, an + fy + toe, 0.25 + 0.72 * L + fz).lerp(V(-b.hw * 0.72, an, 0.05), up), al = V(0.09, an + by + toe * 0.7, -0.27 - 0.05 * L + bz).lerp(V(b.hw * 0.8, an, -0.03), up);
    const hip = V(0.02 + 0.018 * T * Math.sin(time * 0.9 + this.seed), lerp(lerp(R.H * 0.86, R.H * 0.66, L) - 0.03 * W, R.H * 0.985, up) + bob + walk, (0.36 * L - 0.07 * W - 0.1 * h + 0.03 * live * Math.sin(beat2) + 0.028 * this.vz * rest) * (1 - up));
    const yaw = lerp(0.72 + 0.12 * L - 0.1 * W, 0.12, T) * (1 - 0.6 * G * rest) + sp.yaw.x * 0.5, lean = (0.06 + 0.2 * L - 0.05 * W - 0.4 * h - 0.14 * S + 0.045 * this.vz) * (1 - up) - 0.02 * T + sp.lean.x;
    const eP = new THREE.Euler(lean * 0.4, yaw, 0.02 * T, 'YXZ'), eC = new THREE.Euler(0, yaw * 0.82 + sp.yaw.x * 0.5, 0, 'YXZ');
    const pel = new THREE.Matrix4().makeRotationFromEuler(eP).setPosition(hip), P = (v) => v.clone().sub(V(0, R.H, 0)).applyMatrix4(pel);
    const tip = new THREE.Matrix4().makeRotationX(lean).multiply(new THREE.Matrix4().makeRotationFromEuler(eC)), waist = P(R.waist);
    tip.setPosition(waist); const K = (v) => v.clone().sub(R.waist).applyMatrix4(tip);
    const zP = V(0, 0, 1).transformDirection(pel), zC = V(0, 0, 1).transformDirection(tip), neck = K(R.neck);
    this.put('pelvis', hip, waist, zP); this.put('chest', waist, neck, zC);
    const breathe = 1 + 0.008 * Math.sin(w * 0.8) * T; this.bones[1].matrix.scale(V(breathe, 1, breathe));

    // Jambes
    for (const [k, a, pole, turn] of [['R', ar, V(-0.12 - 0.1 * T, 0.1, 1), -0.12 * T], ['L', al, V(lerp(1, 0.18, up), 0.1, lerp(0.35, 1, up)), lerp(1.35, 0.3, up)]]) {
      const hp = P(R['hp' + k]), [kn, end, ref] = bend(hp, a, R.thigh, R.shin, pole);
      this.put('thigh' + k, hp, kn, ref); this.put('shin' + k, kn, end, ref);
      const m = this.bones[BONES.indexOf('foot' + k)].matrix, roll = k === 'R' ? -0.5 * 4 * L * (1 - L) : 0.35 * L;
      m.makeRotationFromEuler(new THREE.Euler(k === 'R' ? roll : 0, turn, k === 'L' ? -0.25 * L : 0, 'YXZ')).setPosition(end);
    }

    // Main armée
    const sh = hip.y + b.tor * 0.84, hr = V(-0.1 + 0.17 * sd, sh - 0.17, 0.5);
    hr.lerp(V(0.27 * sd - 0.05, sh - 0.02, 0.33), W); hr.lerp(V(-0.06 + 0.1 * sd, sh + (this.target.y - sh) * 0.3, 0.48 + 0.72 * this.reach), L);
    hr.lerp(V(-0.08 + 0.4 * sd, sh - 0.06, 0.56), Q * (1 - L)); hr.lerp(V(-0.08 + 0.48 * B, sh + 0.06, 0.3), Math.max(S * 0.95, h * 0.7) * (1 - L));
    hr.lerp(V(-0.07, sh + 0.08, 0.3), G); hr.lerp(V(-b.sw - 0.11, R.H + 0.0, 0.17), T); hr.lerp(V(-b.sw - 0.1, sh + 0.5, 0.1), C);
    hr.y += bob;
    const sR = K(R.shR), dir = this.target.clone().sub(hr);
    if (W < 1 && L < 1) dir.normalize().lerp(V(0.08 - 0.12 * sd, 0.42, 0.9).normalize(), (1 - Math.max(W, L)) * 0.5);
    dir.normalize().lerp(V(0.5 * sd, 0.7, 0.75), Q * (1 - L) * 0.85).lerp(V(0.85 * B, 0.5, 0.3), Math.max(S, h * 0.7) * (1 - L)).lerp(V(0, 1, 0.06), G).lerp(V(-0.32, -0.62, 0.6), T).lerp(V(-0.12, 1, 0.12), C).normalize();
    const grip = hr.clone().addScaledVector(dir, -0.045), [eR, wR, pR] = bend(sR, grip, R.up, R.fore, V(-0.75, -0.75, -0.25).lerp(V(-0.8, 0, -0.6), C));
    this.put('armR', sR, eR, pR); this.put('foreR', eR, wR, pR); frame(wR, wR.clone().add(wR).sub(eR), pR, this.cuff.matrix);
    this.handR.position.copy(wR).addScaledVector(dir, 0.045);
    this.handR.quaternion.setFromUnitVectors(Z, dir); this.weapon.setBend(this.bend * 0.09, this.bend * 0.04);

    // Bras arrière : levé en garde, tendu en fente, masque sous le bras au repos
    const hl = V(0.33, sh + 0.03, -0.36).lerp(V(0.26, sh - 0.12, -0.62), L); hl.y += bob * 1.5 + 0.12 * h;
    hl.lerp(V(b.sw + 0.1, R.H + 0.06, 0.02), G); hl.lerp(V(b.sw + 0.07, R.H + 0.06, 0.15), T); hl.lerp(V(b.sw + 0.12, sh + 0.46, 0.04), C);
    const sL = K(R.shL), [eL, wL, pL] = bend(sL, hl, R.up, R.fore, V(0.6, -0.8, -0.2).lerp(V(0.85, -0.1, -0.7), T).lerp(V(0.8, 0, -0.6), C));
    this.put('armL', sL, eL, pL); this.put('foreL', eL, wL, pL);
    const fl = wL.clone().sub(eL).normalize(), curl = V(0, 1, 0).lerp(fl, 0.75 + 0.25 * Math.max(L, C, T)).normalize();
    this.handL.position.copy(wL).addScaledVector(fl, 0.004); this.handL.quaternion.setFromRotationMatrix(frame(V(), curl.negate(), V(0.3, 0.2, 1), new THREE.Matrix4()));

    // Tête et regard
    const hd = this.head, u = hd.userData; hd.position.copy(neck).add(V(0, b.tor * 0.15 + 0.1 * b.head, 0.012 + 0.03 * L));
    hd.rotation.set(0.02 + 0.03 * L + 0.2 * h + sp.nod.x * 0.6 + 0.02 * Math.sin(w * 0.4) * T, yaw * 0.12 * rest + 0.06 * Math.sin(time * 0.5 + this.seed) * T, 0.1 * h + sp.tilt.x * 0.5 + 0.03 * T * Math.sin(time * 0.7), 'YXZ');
    const blink = (time + this.seed) % 3.6 < 0.11 ? 1 : 0, effort = Math.max(W, L, 0.35 * rest), joy = C;
    u.lids.forEach((l) => { l.rotation.x = lerp(lerp(-0.42, -0.2, effort), 0.6, Math.max(blink, joy * 0.3, h)); });
    u.brows.forEach((q) => { const s = q.userData.s; q.rotation.z = s * (0.3 * effort - 0.14 * joy - 0.3 * h); q.position.y = 0.066 - 0.006 * effort + 0.008 * joy; });
    u.mask.visible = u.under.visible = this.masked; u.free.visible = !this.masked; this.held.visible = !this.masked && T > 0.5 && C < 0.3;
    if (this.held.visible) { this.held.position.set(b.sw + 0.045, R.H + 0.17, 0.09); this.held.rotation.set(0.15, 0.75, 0.12); }
  }
}
const NONE = new THREE.Matrix4(), Z = V(0, 0, 1);
