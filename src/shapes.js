import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Tissu : mat, avec un duvet de lumière sur les bords. */
export function cloth(color, o = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.88, sheen: 0.35, sheenRoughness: 0.7, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.2), ...o });
}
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

/** Solide de révolution lissé à partir de quelques points [rayon, hauteur]. */
export function lathe(pts, depth = 1, phi0 = 0, phi = Math.PI * 2) {
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const q = c.getPoints(26);
  q.forEach((a) => { a.x = Math.max(a.x, 0); });
  return new THREE.LatheGeometry(q, 44, phi0, phi).scale(1, 1, depth);
}
