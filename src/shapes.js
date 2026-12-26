import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Matière « figurine » : douce, légèrement satinée. */
export function vinyl(color, o = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.62, sheen: 0.5, sheenRoughness: 0.5,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.35), ...o,
  });
}

export function mesh(geo, mat, parent, pos, rot, scale) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  if (pos) m.position.copy(pos);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  parent?.add(m);
  return m;
}

/** Sphère déformée par une fonction direction -> point, sans couture. */
export function blob(fn, seg = 64) {
  let g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-5);
  const p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) {
    fn(v.fromBufferAttribute(p, i).normalize());
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Solide de révolution lissé à partir de quelques points [rayon, hauteur]. */
export function lathe(pts, depth = 1, phi0 = 0, phi = Math.PI * 2) {
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const q = c.getPoints(26);
  q.forEach((a) => { a.x = Math.max(a.x, 0); });
  return new THREE.LatheGeometry(q, 44, phi0, phi).scale(1, 1, depth);
}

const UP = V(0, 1, 0);
/** Membre souple en deux segments : épaule-coude-main ou hanche-genou-pied. */
export class Limb {
  constructor(parent, matA, matB, rA, rJ, rB, len, split = 1) {
    this.len = len;
    const seg = (r0, r1, m) => mesh(new THREE.CylinderGeometry(r1, r0, 1, 22, 1, true), m, parent);
    const ball = (r, m) => mesh(new THREE.SphereGeometry(r, 22, 16), m, parent);
    this.a = seg(rA, rJ, matA);
    this.b = seg(rJ * 0.95, rB, matB);  // un cheveu plus fin : pas de scintillement au raccord
    this.s = ball(rA, matA);
    this.j = ball(rJ, split ? matA : matB);
    this.e = ball(rB, matB);
  }
  set(from, to, pole) {
    const d = from.distanceTo(to), h = Math.sqrt(Math.max(0.0004, (this.len ** 2 - d * d) / 4));
    const mid = from.clone().add(to).multiplyScalar(0.5).addScaledVector(pole, h);
    this.put(this.a, from, mid);
    this.put(this.b, mid, to);
    this.s.position.copy(from);
    this.j.position.copy(mid);
    this.e.position.copy(to);
  }
  put(m, p, q) {
    const d = q.clone().sub(p), l = d.length();
    m.position.copy(p).addScaledVector(d, 0.5);
    m.scale.y = l;
    m.quaternion.setFromUnitVectors(UP, d.divideScalar(l));
  }
}
