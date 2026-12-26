import * as THREE from 'three';
import { V, vinyl, mesh, blob, lathe, Limb } from './shapes.js';

const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const CREAM = '#f7efdf';
const lerp = THREE.MathUtils.lerp;

/** Tête large et tassée, avec de grosses joues. */
function headShape(v) {
  const k = 2.7, n = (Math.abs(v.x) ** k + Math.abs(v.y) ** k + Math.abs(v.z) ** k) ** (-1 / k);
  v.multiplyScalar(n);
  const low = THREE.MathUtils.smoothstep(-v.y, -0.5, 0.6);
  return v.set(v.x * (0.3 + 0.07 * low), v.y * 0.265, v.z * (0.265 + 0.05 * low));
}
const at = (x, y, z) => headShape(V(x, y, z).normalize());

function makeHead(o) {
  const g = new THREE.Group(), parts = { eyes: [], brows: [] };
  const geo = blob(headShape, 60), skin = new THREE.Color(o.skin);
  const red = skin.clone().lerp(new THREE.Color('#e8604a'), 0.55), c = new THREE.Color();
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const cheek = Math.exp(-((Math.abs(v.x) - 0.23) ** 2 + (v.y + 0.07) ** 2) / 0.012) * (v.z > 0 ? 1 : 0.2);
    c.copy(skin).lerp(red, 0.8 * cheek).toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  mesh(geo, vinyl('#fff', { vertexColors: true, sheen: 0.6, sheenColor: red }), g);
  const nose = vinyl(skin.clone().lerp(red, 0.6)), hair = vinyl(o.hair);
  mesh(new THREE.SphereGeometry(0.047, 28, 20), nose, g, at(0, -0.04, 1).add(V(0, 0, 0.008)), null, [1.15, 0.92, 0.9]);
  const black = new THREE.MeshStandardMaterial({ color: '#17110f', roughness: 0.15 });
  for (const s of [-1, 1]) {
    parts.eyes.push(mesh(new THREE.SphereGeometry(0.031, 22, 16), black, g, at(s * 0.36, 0.17, 1), null, [1, 1.25, 0.6]));
    if (o.lashes) for (const k of [0, 1]) mesh(new THREE.CapsuleGeometry(0.0055, 0.032, 4, 8), black, g, at(s * (0.5 + k * 0.05), 0.26 - k * 0.07, 1).add(V(0, 0, 0.008)), [0, 0, -s * (0.8 + k * 0.4)]);
    const b = mesh(new THREE.CapsuleGeometry(0.0165, 0.07, 8, 16), hair, g, at(s * 0.4, 0.46, 1).add(V(0, 0.005, 0.01)));
    b.userData = { s, y: b.position.y, tilt: o.brow };
    parts.brows.push(b);
    if (o.moustache) {
      const m = mesh(blob((d) => {
        const t = (d.x + 1) / 2;
        d.set(d.x * 0.115, d.y * 0.048 * (1.15 - t * 0.85) + 0.055 * t * t, d.z * 0.045 * (1.15 - t * 0.6) - 0.05 * t * t);
      }, 30), hair, g, at(s * 0.29, -0.36, 1).add(V(0, 0, 0.016)));
      if (s < 0) { m.rotation.y = Math.PI; m.scale.z = -1; }
    }
    if (o.glasses) mesh(new THREE.TorusGeometry(0.068, 0.0085, 10, 36), vinyl('#c9983a', { roughness: 0.3 }), g, at(s * 0.36, 0.15, 1).add(V(0, 0, 0.03)), [0, s * 0.12, 0]);
  }
  if (o.glasses) mesh(new THREE.CapsuleGeometry(0.0075, 0.05, 4, 8), vinyl('#c9983a'), g, at(0, 0.15, 1).add(V(0, 0, 0.036)), [0, 0, Math.PI / 2]);
  if (o.beard) mesh(blob((d) => d.set(d.x * 0.15, d.y * 0.13 - (d.y < 0 ? 0.05 * (1 - d.x * d.x) : 0), d.z * 0.09), 36), hair, g, at(0, -0.75, 0.9).add(V(0, -0.02, 0)));
  parts.mouth = o.moustache
    ? mesh(new THREE.SphereGeometry(0.028, 18, 12), vinyl('#7a3328'), g, at(0, -0.56, 1), null, [1.2, 0.5, 0.4])
    : mesh(new THREE.TorusGeometry(0.052, 0.009, 8, 22, 2), vinyl('#7a3328'), g, at(0, -0.45, 1).add(V(0, 0.055, 0.003)), [-0.1, 0, -Math.PI / 2 - 1]);
  if (o.smile) mesh(new THREE.BoxGeometry(0.03, 0.02, 0.01), vinyl('#fff'), g, at(0, -0.45, 1).add(V(0, 0.002, 0.004)));

  // Masque : coque grillagée ouverte devant, bordure épaisse, visière claire
  const open = (x, y) => (x / 0.285) ** 2 + ((y + 0.01) / 0.205) ** 2;
  const shellPt = (d) => { headShape(d).multiplyScalar(1.13); if (d.z > 0) d.z *= 1.09; d.y += 0.012; return d; };
  const cut = (inside) => {
    const s = blob(shellPt, 64), q = s.attributes.position, ix = s.index.array, keep = [];
    for (let i = 0; i < ix.length; i += 3) {
      const x = (q.getX(ix[i]) + q.getX(ix[i + 1]) + q.getX(ix[i + 2])) / 3, y = (q.getY(ix[i]) + q.getY(ix[i + 1]) + q.getY(ix[i + 2])) / 3;
      if ((q.getZ(ix[i]) > 0 && open(x, y) < 1) === inside) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    }
    s.setIndex(keep);
    return s;
  };
  mesh(cut(false), vinyl('#4a505e', { roughness: 0.45, side: THREE.DoubleSide }), g);
  const rim = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, X = Math.cos(a) * 0.285, Y = Math.sin(a) * 0.205 - 0.01;
    let lo = 0, hi = 1; const d = V();
    for (let k = 0; k < 18; k++) {           // direction dont le point tombe sur le bord
      const m = (lo + hi) / 2;
      shellPt(d.set(X * m * 4, Y * m * 4, 0.35).normalize());
      if (open(d.x, d.y) < 1) lo = m; else hi = m;
    }
    rim.push(d.clone());
  }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 72, 0.024, 10, true), vinyl(o.color), g);
  const visor = mesh(cut(true), new THREE.MeshStandardMaterial({ color: '#dff1ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.09, depthWrite: false }), g);
  visor.castShadow = visor.receiveShadow = false;
  // Bavette
  mesh(lathe([[0.27, 0.02], [0.262, -0.04], [0.22, -0.1], [0.15, -0.13]], 0.92), vinyl(CREAM, { side: THREE.DoubleSide }), g, V(0, -0.2, 0.02));
  if (o.bun) mesh(new THREE.SphereGeometry(0.115, 28, 20), hair, g, V(0, 0.33, -0.12));
  g.userData = parts;
  return g;
}

export function fist(mat, cuff) {
  const g = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.076, 28, 20), mat, g, null, null, [1, 0.95, 1.1]);
  for (let i = 0; i < 4; i++) mesh(new THREE.CapsuleGeometry(0.024, 0.05, 6, 14), mat, g, V(0.055, 0.052 - i * 0.034, 0.03), [Math.PI / 2, 0, 0.25]);
  mesh(new THREE.CapsuleGeometry(0.025, 0.045, 6, 14), mat, g, V(-0.03, 0.065, 0.045), [1.2, 0, -0.5]);
  if (cuff) mesh(lathe([[0.07, 0], [0.085, 0.06], [0.108, 0.15]]), vinyl(cuff, { side: THREE.DoubleSide }), g, V(0, 0, -0.03), [-Math.PI / 2, 0, 0]);
  return g;
}

export const BLADE = 1.06;            // de la main à la pointe
const N = 22;
/** Épée dont la lame plie : setBend(flèche, compression). */
export function epee(color = '#2456c9') {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#dfe6ec', metalness: 0.6, roughness: 0.25, side: THREE.DoubleSide });
  mesh(lathe([[0.012, 0.035], [0.06, 0.03], [0.095, 0], [0.105, -0.035]]), steel, g, V(0, 0, 0.1), [Math.PI / 2, 0, 0]);
  const geo = new THREE.CylinderGeometry(0.0065, 0.014, 1, 10, N).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const rest = geo.attributes.position.clone();
  const blade = mesh(geo, steel, g);
  blade.frustumCulled = false;
  const tip = mesh(new THREE.SphereGeometry(0.018, 14, 10), vinyl(color), g);
  mesh(new THREE.CapsuleGeometry(0.02, 0.17, 6, 14), vinyl(color), g, V(0, 0, -0.03), [Math.PI / 2, 0, 0]);
  const L = BLADE - 0.12;
  g.setBend = (h, squash = 0) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, rest.getZ(i));
      p.setXYZ(i, rest.getX(i), rest.getY(i) + h * Math.sin(Math.PI * t ** 1.25), 0.12 + t * (L - squash));
    }
    p.needsUpdate = true;
    tip.position.set(0, 0, 0.12 + L - squash);
  };
  g.setBend(0);
  const own = steel.clone(); blade.material = own;
  own.emissive.set('#ffb300');
  g.shine = (k) => { own.emissiveIntensity = k * 2.2; blade.scale.x = blade.scale.y = 1 + k * 0.9; };
  g.shine(0);
  return g;
}

const Z = V(0, 0, 1);
export class Fencer {
  constructor(o) {
    this.o = o;
    this.root = new THREE.Group();
    Object.assign(this, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, side: -1, step: 0, cheer: 0, bend: 0, beat: 1, fall: 0, squash: 0, glow: 0, seed: Math.random() * 9 });
    this.target = V(0, 1.2, 2.5);    // ce que vise la pointe, en coordonnées locales
    const cloth = vinyl(CREAM), accent = vinyl(o.color), shoes = vinyl(o.shoes);
    const t = this.torso = new THREE.Group(), b = new THREE.Group();
    b.scale.set(o.w, o.h, o.w);
    t.add(b);
    this.root.add(t);
    mesh(lathe([[0, -0.13], [0.17, -0.12], [0.28, -0.04], [0.31, 0.08], [0.3, 0.17], [0.28, 0.2]], 0.86), cloth, b);
    mesh(lathe([[0.3, 0.06], [0.33, 0.07], [0.335, 0.18], [0.315, 0.34], [0.265, 0.47], [0.19, 0.56], [0, 0.6]], 0.86), cloth, b);
    // Couture, fermeture et écusson de la veste
    mesh(lathe([[0.326, 0.055], [0.342, 0.068], [0.338, 0.085]], 0.862), accent, b);
    const seam = [0.12, 0.22, 0.32, 0.42, 0.5].map((y, i) => V(0.12 - i * 0.008, y, [0.274, 0.273, 0.26, 0.222, 0.178][i] - 0.008 + 0.012));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam), 24, 0.009, 8), accent, b);
    mesh(new THREE.SphereGeometry(0.05, 22, 16), accent, b, V(-0.13, 0.36, 0.215), [-0.35, -0.5, 0], [1, 1.15, 0.25]);
    mesh(new THREE.TorusGeometry(0.17, 0.045, 14, 40), cloth, b, V(0, 0.55, 0), [Math.PI / 2, 0, 0], [1, 0.86, 1]);
    this.head = makeHead(o);
    this.head.scale.setScalar(o.head);
    t.add(this.head);
    const a = o.arm, len = 0.6 * (o.h + o.leg) / 2;
    const arm = () => new Limb(this.root, cloth, cloth, 0.095 * a, 0.082 * a, 0.062 * a, len);
    const leg = () => new Limb(this.root, cloth, accent, 0.148 * a, 0.108 * a, 0.08 * a, 0.52 * o.leg);
    this.armR = arm(); this.armL = arm(); this.legR = leg(); this.legL = leg();
    this.handR = fist(vinyl('#f1e4cb'), o.color);
    this.handL = fist(vinyl(o.skin));
    this.weapon = epee(o.color);
    this.handR.add(this.weapon);
    this.root.add(this.handR, this.handL);
    const shoe = blob((d) => {
      d.set(d.x * 0.082, Math.max(d.y, -0.55) * 0.085, pw(d.z, 0.85) * 0.15);
      if (d.z > 0) d.x *= 1.12;
    }, 36);
    this.footR = mesh(shoe, shoes, this.root);
    this.footL = mesh(shoe, shoes, this.root);
  }

  /** Pose complète. L'escrimeur regarde vers +z local ; side : -1 couvre sa droite, +1 sa gauche. */
  update(time) {
    const { beat: B, fall: K, o, lunge: L, wind: W, hurt: h, stun: S, side: sd, cheer: C, parry: Q } = this;
    const w = time * 4.6 + this.seed, calm = (1 - L) * (1 - W);
    const bob = Math.sin(w) * 0.014 * calm, hop = Math.abs(Math.sin(this.step * Math.PI)) * 0.06 + C * Math.abs(Math.sin(time * 8)) * 0.2;
    const hip = 0.53 * o.leg, t = this.torso, sh = hip + 0.42 * o.h;
    t.position.set(0, hip - 0.1 * L - 0.05 * W + bob + hop * (0.3 + C), 0.36 * L - 0.1 * W - 0.14 * h);
    t.rotation.set(0.05 + 0.24 * L - 0.06 * W - 0.42 * h - 0.12 * S, 0.5 + 0.2 * L - 0.12 * W, -0.05 * sd * Q);
    this.head.position.set(0, 0.6 * o.h + 0.2 * o.head, 0.01);
    this.head.rotation.set(-0.04 - 0.22 * L + 0.05 * W + 0.3 * h, -0.46 - 0.2 * L + 0.12 * W, Math.sin(w * 0.5) * 0.025 + 0.22 * h + 0.12 * S * Math.sin(time * 9));
    t.updateMatrix();
    const pt = (x, y, z) => V(x * o.w, y * o.h, z).applyMatrix4(t.matrix);

    const ar = V(-0.1, 0.1 + hop, 0.24 + 0.7 * L), al = V(0.15, 0.1 + hop * (0.6 + C), -0.24 - 0.08 * L);
    this.footR.position.copy(ar).add(V(0, -0.05, 0.05));
    this.footR.rotation.x = -0.5 * L * (1 - L) * 4;
    this.footL.position.copy(al).add(V(0.045, -0.05, 0));
    this.footL.rotation.y = 1.3;
    this.legR.set(pt(-0.14, -0.02, 0), ar, V(-0.2, 0.35, 1).normalize());
    this.legL.set(pt(0.14, -0.02, 0), al, V(1, 0.3, 0.2).normalize());

    // Main armée : garde, préparation, allonge, parade, désarmée
    const hr = V(-0.13 + 0.17 * sd, sh - 0.1, 0.48);
    hr.lerp(V(0.26 * sd - 0.06, sh + 0.1, 0.3), W);
    hr.lerp(V(-0.08 + 0.1 * sd, sh + 0.04, 1.08), L);
    hr.lerp(V(-0.1 + 0.32 * sd, sh, 0.55), Q * (1 - L));
    hr.lerp(V(-0.08 + 0.52 * B, sh + 0.16, 0.26), Math.max(S * 0.95, h * 0.8) * (1 - L));
    hr.lerp(V(-0.4, sh + 0.75, 0.15), C);
    hr.x += Math.sin(w * 0.5) * 0.012; hr.y += bob;
    this.armR.set(pt(-0.25, 0.42, 0.02), hr, V(-0.7, -0.7, 0).normalize());
    this.handR.position.copy(hr);
    const dir = this.target.clone().sub(hr);
    if (W < 1 && L < 1) dir.lerp(V(0.15 - 0.1 * sd, 0.85, 1.5), (1 - Math.max(W, L)) * 0.45);
    dir.normalize();
    dir.lerp(V(0.55 * sd, 0.75, 0.75), Q * (1 - L) * 0.85).lerp(V(0.85 * B, 0.55, 0.3), Math.max(S, h) * (1 - L)).lerp(V(0, 1, 0.1), C).normalize();
    this.handR.quaternion.setFromUnitVectors(Z, dir);
    this.weapon.setBend(this.bend * 0.16, this.bend * 0.07);

    const hl = V(0.46, sh + 0.2, -0.3).lerp(V(0.48, sh - 0.24, -0.45), L);
    hl.y += bob * 1.5 + 0.2 * h; hl.lerp(V(0.45, sh + 0.7, 0), C);
    this.armL.set(pt(0.25, 0.42, -0.02), hl, V(0.6, -0.7, -0.3).normalize());
    this.handL.position.copy(hl);
    this.handL.rotation.set(-0.8, 0.6, 0.4);

    // Choc élastique et chute en arrière
    const q = this.squash * Math.cos(time * 26);
    this.root.scale.set(1 + 0.09 * q, 1 - 0.11 * q, 1 + 0.09 * q);
    this.root.rotation.x = 1.35 * K;
    this.weapon.shine(this.glow);

    // Visage
    const u = this.head.userData, blink = (time + this.seed) % 3.4 < 0.12 ? 0.12 : 1, sq = Math.max(h, C * 0.9) > 0.3 ? 0.22 : blink * (1 + 0.15 * W);
    u.eyes.forEach((e) => { e.scale.y = 1.25 * sq; });
    u.brows.forEach((b) => {
      const { s, y, tilt } = b.userData, angry = lerp(tilt, 0.45, Math.max(W, L));
      b.rotation.z = Math.PI / 2 + s * lerp(angry, -0.5, Math.max(h, S));
      b.position.y = y + 0.03 * Math.max(h, S) - 0.012 * W;
    });
    const m = u.mouth.scale;
    if (o.moustache) m.y = 0.5 + 1.1 * Math.max(h, L, C);
  }

  /** Centre d'une cible, en coordonnées monde. */
  spot(i) {
    const { w, h } = this.o;
    const p = [V(-0.15 * w, 0.4 * h, 0.23 * w), V(0.16 * w, 0.38 * h, 0.22 * w), V(-0.02, 0.13 * h, 0.29 * w)][i];
    if (p) return this.torso.localToWorld(p);
    if (i === 3) return this.head.localToWorld(V(0, 0.03, 0.31));
    return this.root.localToWorld(this.legR.j.position.clone().add(V(0, 0, 0.1)));
  }
}
