import * as THREE from 'three';
import { cloth, vinyl } from './shapes.js';
import { metal, grille, manche, anneau, bille, lame, tresse, damas, tuyau, fondre, decoupe, FILS } from './etabli.js';

// Quatre armes venues de loin : la massue cloutée du colosse, le glaive et le bouclier de l'hoplite, l'épée-ruban, et les deux épées sœurs, lune et soleil.
const { sin, cos, PI, max, min, abs, sqrt, hypot, exp } = Math;
const s1 = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const joyau = (c, k = 0.45) => vinyl(c, { roughness: 0.06, emissive: c, emissiveIntensity: k });
const rond = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * PI * 2; return [cos(a) * r, sin(a) * r]; });

/** Une épée fine et droite, à arête : celle des deux sœurs. Leur garde seule les distingue. */
function fine(L, o, garde) {
  const or = metal(o.cup, 0.17, 0.86), acier = metal(o.blade || '#f0f6fc', 0.13, 0.62), cuir = vinyl(o.grip || '#1c2350', { roughness: 0.42 }), j = joyau(o.rim), A = 0.075;
  const p = (t) => { const w = (0.0118 - 0.0052 * t) * (1 - max(0, (t - 0.93) / 0.07) ** 1.8) + 0.0003; return [A + (L - A) * t, w, -w, 0.0046 * (1 - 0.6 * t)]; }, g = garde();
  return [[lame(p, 40, [[0, 0], [0.5, 1], [1, 0]]), acier], [manche(-0.082, 0.05, 0.0132, 0.0152, 18, 0.88), cuir],
    [fondre([...g.or, tresse(-0.078, 0.046, 0.0152, 5, 0.0012, 0.88), anneau(0.016, 0.003, 0.05), anneau(0.0148, 0.0028, -0.084), bille(0.0185, 0, 0, -0.104, [1, 1, 0.9]), bille(0.0062, 0, 0, -0.125)]), or], ...(g.acier ? [[fondre(g.acier), acier]] : []), [fondre([...g.j, bille(0.0075, 0, 0, -0.13)]), j]];
}
export const SUITE = {
  massue(L, o) {
    // Le kanabō : un fût de fer à huit pans qui s'épaissit jusqu'au bout, des rangs de clous taillés en pointe, des frettes d'or, des vagues incrustées ; la poignée est lacée de soie rouge
    const fer = damas(metal(o.blade || '#5c6472', 0.33, 0.82)), clou = metal('#c3ccd8', 0.17, 0.85), or = metal(o.cup || '#e2b04c', 0.21, 0.88), soie = cloth(o.grip || '#a01c24', { roughness: 0.75 }), raie = vinyl('#efe4cc', { roughness: 0.6 }), laque = vinyl('#14151c', { roughness: 0.2 }), j = joyau(o.rim || '#e03428', 0.35);
    const Z0 = 0.13, R = (z) => 0.0285 + 0.041 * s1(Z0 - 0.02, L * 0.92, z) ** 0.85, oct = (a) => { const q = ((a % (PI / 4)) + PI / 4) % (PI / 4) - PI / 8; return cos(PI / 8) / cos(q); };
    const fut = grille((u, v) => { const a = u * PI * 2, q = v < 0.94 ? v / 0.94 : 1, z = Z0 + (L - 0.03 - Z0) * q, e = v < 0.94 ? 0 : (v - 0.94) / 0.06, r = R(z) * oct(a) * cos(e * PI / 2 * 0.98); return [cos(a) * r, sin(a) * r, z + 0.03 * sin(e * PI / 2)]; }, 64, 44).toNonIndexed(); fut.computeVertexNormals();
    const clous = [], ors = [], lit = []; const face = (i, x, z, h = 0) => { const a = PI / 8 + i * PI / 4, r = R(z) * cos(PI / 8) + h; return [cos(a) * r - sin(a) * x, sin(a) * r + cos(a) * x, z]; };
    for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; for (let k = 0; k < 9; k++) { const z = 0.35 + k * 0.066 + (i % 2) * 0.033; if (z > L - 0.075 || abs(z - 0.52) < 0.02 || abs(z - 0.75) < 0.02) continue; const s = 0.55 + 0.55 * s1(0.3, 0.9, z), g = new THREE.ConeGeometry(0.0155 * s, 0.021 * s, 4, 1).rotateY(PI / 4).rotateZ(-PI / 2).rotateZ(a).translate(...face(i, 0, z, 0.0095 * s)); clous.push(g); lit.push(new THREE.CylinderGeometry(0.0165 * s, 0.0185 * s, 0.004, 14).rotateZ(-PI / 2).rotateZ(a).translate(...face(i, 0, z, 0.001))); }
      // Sur chaque pan, une vague d'or
      ors.push(tuyau(Array.from({ length: 24 }, (_, q) => { const t = q / 23; return face(i, 0.0075 * sin(t * PI * 5 + i), 0.155 + 0.16 * t, 0.0006); }), 0.0013, 46, 5)); }
    const frette = (z, e, w = 0.014) => grille((u, v) => { const a = u * PI * 2, q = v * 2 - 1, r = (R(z) + e * (1 - q ** 4)) * oct(a); return [cos(a) * r, sin(a) * r, z + q * w]; }, 64, 8);
    for (const [z, w] of [[Z0 + 0.012, 0.012], [0.335, 0.01], [0.52, 0.013], [0.75, 0.014], [L - 0.052, 0.018]]) { ors.push(frette(z, 0.0055, w)); for (let i = 0; i < 8; i++) ors.push(bille(0.0052, ...face(i, 0, z, 0.0055))); }
    // Le bout : un blason d'or à trois virgules
    ors.push(new THREE.TorusGeometry(0.027, 0.0032, 8, 34).translate(0, 0, L + 0.001)); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; ors.push(tuyau(Array.from({ length: 9 }, (_, q) => { const t = q / 8, r = 0.009 + 0.0115 * t; return [cos(a + t * 2.4) * r, sin(a + t * 2.4) * r, L + 0.0015]; }), 0.0034, 18, 6), bille(0.0062, cos(a) * 0.009, sin(a) * 0.009, L + 0.001, [1, 1, 0.5])); }
    FILS.massue = Array.from({ length: 15 }, (_, i) => { const z = 0.36 + (L - 0.37) * i / 14; return [0, -R(z) - 0.012, z]; });
    // La poignée, longue pour deux mains de géant ; un gland de soie au pommeau
    const g0 = -0.37, brins = []; for (let i = 0; i < 26; i++) { const a = i * 2.39996, r = 0.013 * sqrt(i / 26); brins.push(tuyau([[cos(a) * r * 0.4, sin(a) * r * 0.4, -0.415], [cos(a) * r, sin(a) * r - 0.012, -0.445], [cos(a) * r * 1.25, sin(a) * r * 1.2 - 0.035, -0.478]], 0.0021, 8, 5)); }
    return [[fut, fer], [fondre(clous), clou], [fondre(lit), laque], [fondre([...ors, anneau(0.0305, 0.0052, Z0 - 0.012), anneau(0.0245, 0.0044, 0.092), anneau(0.0245, 0.0046, g0), bille(0.0265, 0, 0, g0 - 0.018, [1, 1, 0.8]), new THREE.TorusGeometry(0.0135, 0.0036, 8, 22).rotateY(PI / 2).translate(0, 0, g0 - 0.04)]), or],
      [manche(g0, 0.09, 0.0212, 0.0222, 20), raie], [manche(0.085, Z0, 0.0225, 0.0285, 20), laque], [fondre([tresse(g0 + 0.004, 0.088, 0.0232, 13, 0.0046), ...brins, bille(0.0115, 0, 0, -0.415)]), soie], [fondre([...[0, 1, 2, 3].map((i) => bille(0.0055, cos(i * PI / 2) * 0.0285, sin(i * PI / 2) * 0.0285, 0.112))]), j]];
  },
  xiphos(L, o) {
    // Le glaive de bronze et d'acier : une feuille de laurier, serrée à la taille, large aux deux tiers, une nervure au milieu
    const br = metal(o.cup || '#d89a4a', 0.2, 0.86), acier = metal(o.blade || '#eef4f8', 0.13, 0.64), fil = metal('#ffffff', 0.07, 0.5), ivoire = vinyl(o.grip || '#f0e4cc', { roughness: 0.3 }), j = joyau(o.rim || '#2a86c8', 0.4), A = 0.078;
    const w = (t) => (0.0265 - 0.0085 * s1(0, 0.26, t) + 0.0175 * s1(0.24, 0.66, t)) * (1 - max(0, (t - 0.66) / 0.34) ** 1.75) + 0.0004, p = (t) => [A + (L - A) * t, w(t), -w(t), 0.0066 * (1 - 0.62 * t)];
    const nerv = [], lis = []; for (const s of [-1, 1]) { nerv.push(tuyau(Array.from({ length: 14 }, (_, i) => { const t = 0.0 + 0.86 * i / 13, q = p(t); return [s * (q[3] + 0.0008), 0, q[0]]; }), 0.0025, 30, 6)); for (const d of [-1, 1]) { nerv.push(tuyau(Array.from({ length: 12 }, (_, i) => { const t = 0.02 + 0.6 * i / 11, q = p(t); return [s * (q[3] * 0.62 + 0.0005), d * w(t) * 0.36, q[0]]; }), 0.0011, 26, 5)); lis.push(grille((u, v) => { const q = p(v); return [s * q[3] * 0.24 * (1 - u) + s * 0.0002, d * q[1] * (0.76 + 0.24 * u), q[0]]; }, 1, 40)); } }
    FILS.xiphos = Array.from({ length: 15 }, (_, i) => { const t = 0.12 + 0.86 * i / 14; return [0, -w(t), A + (L - A) * t]; });
    const garde = [decoupe([[-0.017, -0.052], [0.017, -0.052], [0.019, -0.02], [0.022, 0], [0.019, 0.02], [0.017, 0.052], [-0.017, 0.052], [-0.019, 0.02], [-0.022, 0], [-0.019, -0.02]], 0.016, 0.054, [], 0.003)]; for (const s of [-1, 1]) garde.push(bille(0.0125, 0, s * 0.055, 0.063, [1, 0.9, 1]), tuyau([[0, s * 0.02, 0.07], [0, s * 0.036, 0.082], [0, s * 0.034, 0.1], [0, s * 0.024, 0.106]], 0.0042, 18));
    return [[lame(p, 60, [[0, 0], [0.12, 0.24], [0.5, 1], [0.88, 0.24], [1, 0]]), acier], [fondre(lis), fil], [fondre([...garde, ...nerv, anneau(0.0185, 0.0036, 0.048), anneau(0.0178, 0.0034, -0.06), bille(0.0265, 0, 0, -0.082, [1.1, 1.1, 0.62]), new THREE.TorusGeometry(0.0225, 0.0032, 8, 28).translate(0, 0, -0.083)]), br], [fondre([manche(-0.062, 0.05, 0.0162, 0.0172, 20, 0.86), bille(0.019, 0, 0, -0.006, [0.92, 1.05, 1.2])]), ivoire], [fondre([bille(0.0085, 0.0215, 0, 0.063, [0.6, 1, 1]), bille(0.0085, -0.0215, 0, 0.063, [0.6, 1, 1]), bille(0.0095, 0, 0, -0.098, [1, 1, 0.6])]), j]];
  },
  urumi(L, o) {
    // L'épée-ruban : ici, seulement sa poignée de laiton, une coquille en fleur de lotus, un arceau. La lame, souple, vit sa vie à côté
    const or = metal(o.cup || '#e8b54c', 0.18, 0.88), cuir = cloth(o.grip || '#7a1838', { roughness: 0.65 }), j = joyau(o.rim || '#18b09a', 0.5), acier = metal(o.blade || '#eef6fa', 0.12, 0.62), P = [];
    for (const [n, r, w, z, a0] of [[8, 0.062, 0.021, 0.056, 0], [8, 0.043, 0.017, 0.066, PI / 8]]) for (let i = 0; i < n; i++) { const a = a0 + i * PI * 2 / n; P.push(grille((u, v) => { const q = v, W = w * sin(PI * min(1, 0.08 + q * 0.92)) ** 0.7 * (u * 2 - 1), R0 = 0.014 + (r - 0.014) * q; return [cos(a) * R0 - sin(a) * W, sin(a) * R0 + cos(a) * W, z + 0.012 * q * q - 0.006 * (1 - (u * 2 - 1) ** 2)]; }, 8, 10)); }
    return [[fondre([...P, tuyau([[0, -0.03, 0.055], [0, -0.062, 0.02], [0, -0.064, -0.035], [0, -0.03, -0.075], [0, -0.006, -0.086]], 0.0046, 40), anneau(0.0168, 0.0032, 0.046), anneau(0.0158, 0.003, -0.078), bille(0.02, 0, 0, -0.096), tresse(-0.074, 0.042, 0.0158, 5, 0.0013), manche(0.055, 0.105, 0.0155, 0.0088, 18)]), or], [manche(-0.08, 0.046, 0.0142, 0.0156, 18, 0.9), cuir], [fondre([bille(0.0095, 0, 0, -0.112), ...rond(8, 0.03).map(([x, y]) => bille(0.0036, x, y, 0.071))]), j], [grille((u, v) => [(u - 0.5) * 0.0016, (u - 0.5) * 0.017, 0.09 + 0.08 * v], 1, 3), acier]];
  },
  lune(L, o) {
    return fine(L, o, () => {      // un croissant d'argent devant la main, trois étoiles pendues dans son creux
      const R = 0.079, q = 0.064, d = 0.029, c = []; for (let i = 0; i <= 44; i++) { const a = -2.28 + 4.56 * i / 44; c.push([-cos(a) * R, sin(a) * R]); } const e = c.at(-1), b0 = Math.atan2(e[1], -(e[0] - d)); for (let i = 1; i < 44; i++) { const b = b0 * (1 - 2 * i / 44); c.push([-cos(b) * q + d, sin(b) * q]); }
      const etoile = (x, y, r) => decoupe(rond(10, 1).map(([a, b], i) => [x + a * r * (i % 2 ? 0.42 : 1), y + b * r * (i % 2 ? 0.42 : 1)]), 0.003, 0.062, [], 0.0012);
      return { or: [decoupe(c, 0.006, 0.058, [], 0.0024), tuyau([[-0.05, 0, 0.06], [-0.026, 0, 0.063], [0, 0, 0.064]], 0.0062, 14), tuyau([[0, 0.012, 0.064], [0, 0.034, 0.063], [-0.006, 0.05, 0.061]], 0.0042, 14), tuyau([[0, -0.012, 0.064], [0, -0.034, 0.063], [-0.006, -0.05, 0.061]], 0.0042, 14), bille(0.0175, 0, 0, 0.066, [1, 1, 0.8]), etoile(0.05, 0, 0.0145), etoile(0.036, 0.034, 0.0095), etoile(0.036, -0.034, 0.0095), tuyau([[0.012, 0, 0.064], [0.04, 0, 0.063]], 0.0026, 8), tuyau([[0.01, 0.01, 0.064], [0.03, 0.028, 0.063]], 0.0024, 8), tuyau([[0.01, -0.01, 0.064], [0.03, -0.028, 0.063]], 0.0024, 8), tuyau([[-0.066, 0, 0.056], [-0.07, 0, 0.0], [-0.05, 0, -0.07], [-0.014, 0, -0.1]], 0.0044, 34)], j: [bille(0.0085, 0, 0, 0.079, [1, 1, 0.7]), bille(0.0062, -0.0715, 0, 0.067, [1, 1, 0.7]), bille(0.0046, -0.055, 0.045, 0.067), bille(0.0046, -0.055, -0.045, 0.067)] };
    });
  },
  soleil(L, o) {
    return fine(L, o, () => {      // un soleil d'or : un disque bombé, seize rayons, un sur deux ondule comme une flamme
      const l = [new THREE.SphereGeometry(0.041, 34, 18).scale(1, 1, 0.34).translate(0, 0, 0.062), new THREE.TorusGeometry(0.041, 0.0044, 8, 44).translate(0, 0, 0.062), new THREE.TorusGeometry(0.0275, 0.0022, 8, 40).translate(0, 0, 0.072)];
      for (let i = 0; i < 16; i++) { const a = i * PI / 8, o2 = i % 2, len = o2 ? 0.044 : 0.034; l.push(grille((u, v) => { const w = (o2 ? 0.0078 : 0.0092) * (1 - v) ** 0.8 * (u * 2 - 1), x = 0.04 + len * v, y = w + (o2 ? 0.0062 * sin(v * 7.5) * v ** 0.4 : 0); return [cos(a) * x - sin(a) * y, sin(a) * x + cos(a) * y, 0.0655 - 0.008 * v + 0.0045 * (1 - (u * 2 - 1) ** 2) * (1 - v)]; }, 4, 14)); }
      l.push(tuyau([[-0.062, 0, 0.058], [-0.07, 0, 0.0], [-0.05, 0, -0.07], [-0.014, 0, -0.1]], 0.0044, 34)); return { or: l, j: [bille(0.0115, 0, 0, 0.076, [1, 1, 0.6]), ...rond(8, 0.034).map(([x, y]) => bille(0.0034, x, y, 0.069))] };
    });
  },
};

/** L'aspis : le grand bouclier rond de bronze. Centre en 0, face vers +z, `o` : bronze, fond (laque), relief, bord. */
export const ASPIS = 0.415;
export function aspis(o = {}) {
  const g = new THREE.Group(), br = metal(o.cup || '#d89a4a', 0.22, 0.86), vif = metal(o.vif || '#f4d08a', 0.14, 0.86), laque = vinyl(o.fond || '#16365c', { roughness: 0.24, side: THREE.DoubleSide }), cuir = cloth('#5a3220', { roughness: 0.75, side: THREE.DoubleSide }), add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); return q; }, R = ASPIS;
  const h = (r) => { const q = r / R; return q < 0.84 ? 0.086 * (1 - (q / 0.84) ** 2.6) + 0.012 : 0.012; }, tour = (r0, r1, d, n = 5, m = 88) => grille((u, v) => { const a = u * PI * 2, r = r0 + (r1 - r0) * v; return [cos(a) * r, sin(a) * r, h(r) + d]; }, m, n);
  add(tour(0.001, R * 0.835, 0, 18), laque); add(tour(R * 0.83, R * 0.985, 0.001, 3), br); add(tour(0.001, R * 0.98, -0.012, 18), cuir);
  const vifs = [new THREE.TorusGeometry(R * 0.985, 0.0088, 10, 110).translate(0, 0, 0.009), new THREE.TorusGeometry(R * 0.836, 0.0058, 8, 96).translate(0, 0, 0.0155), new THREE.TorusGeometry(R * 0.575, 0.0036, 8, 84).translate(0, 0, h(R * 0.575) + 0.001)], S = (x, y, d = 0.0025) => [x, y, h(hypot(x, y)) + d];
  // Le bord : une grecque qui fait le tour
  const N = 22; for (let i = 0; i < N; i++) { const a0 = i / N * PI * 2, w = PI * 2 / N, pt = (u, v) => { const a = a0 + u * w, r = R * (0.862 + 0.098 * v); return [cos(a) * r, sin(a) * r, 0.0155]; }, l = [[0, 0], [0.84, 0], [0.84, 1], [0.22, 1], [0.22, 0.36], [0.55, 0.36], [0.55, 0.68]]; vifs.push(tuyau(l.flatMap(([u, v], j) => (j ? [0.34, 0.67, 0.985].map((q) => pt(l[j - 1][0] + (u - l[j - 1][0]) * q, l[j - 1][1] + (v - l[j - 1][1]) * q)) : [pt(u, v)])), 0.0023, 44, 5)); }
  // Entre les deux cercles, une couronne de laurier
  for (let i = 0; i < 40; i++) { const s = i < 20 ? 1 : -1, k = i % 20, a = -PI / 2 + s * (0.16 + (k + 0.5) * 0.142), r = R * (0.705 + (k % 2 ? 0.052 : -0.052)), b = a + s * (PI / 2 + (k % 2 ? -0.5 : 0.5)); vifs.push(new THREE.SphereGeometry(1, 10, 7).scale(0.027, 0.0088, 0.0036).rotateZ(b).translate(...S(cos(a) * r, sin(a) * r, 0.0015))); }
  for (const s of [-1, 1]) vifs.push(tuyau(Array.from({ length: 26 }, (_, i) => { const a = -PI / 2 + s * (0.1 + 2.86 * i / 25); return S(cos(a) * R * 0.705, sin(a) * R * 0.705, 0.0012); }), 0.0026, 50, 6));
  const noirs = [], yeux = [], plumes = [];
  // La chouette, au centre : de face, les yeux grands ouverts, un rameau d'olivier à côté d'elle
  const S0 = S, KH = 1.3; { const S = (x, y, d) => { const q = S0(x * KH, y * KH + 0.012, 0); return [q[0], q[1], q[2] + (d ?? 0.0025) * 1.15]; };
  const V = (l, r, n = 22) => vifs.push(tuyau(l.map(([x, y]) => S(x, y, 0.004)), r, n, 7)), B = (x, y, a, b, d = 0.004, ry = 0) => vifs.push(new THREE.SphereGeometry(1, 18, 12).scale(a * KH, b * KH, 0.0125).rotateZ(ry).translate(...S(x, y, d)));
  B(0, -0.045, 0.066, 0.105, 0.001); B(0, 0.078, 0.07, 0.056, 0.004); for (const s of [-1, 1]) { B(s * 0.055, -0.045, 0.033, 0.092, 0.006, s * 0.16); vifs.push(tuyau([[s * 0.064, 0.118], [s * 0.04, 0.114], [s * 0.012, 0.094], [0, 0.074]].map(([x, y]) => S(x, y, 0.013)), 0.0055, 18, 7)); for (let i = 0; i < 3; i++) vifs.push(tuyau([[s * 0.016, -0.156], [s * (0.008 + i * 0.012), -0.176], [s * (0.006 + i * 0.015), -0.184]].map(([x, y]) => S(x, y, 0.004)), 0.0042, 8, 6)); }
  for (const s of [-1, 1]) { vifs.push(new THREE.TorusGeometry(0.035, 0.0045, 8, 34).translate(...S(s * 0.0315, 0.078, 0.0125))); yeux.push(new THREE.SphereGeometry(0.0285, 22, 14).scale(1, 1, 0.42).translate(...S(s * 0.0315, 0.078, 0.0105))); noirs.push(new THREE.SphereGeometry(0.0105, 14, 10).scale(1, 1, 0.5).translate(...S(s * 0.0315, 0.078, 0.0178))); }
  for (let r = 0; r < 6; r++) for (let i = 0; i < 5 - (r % 2); i++) { const x = (i - (4 - (r % 2)) / 2) * 0.0225, y = 0.02 - r * 0.024; plumes.push(tuyau([[x - 0.0085, y + 0.005], [x, y - 0.0065], [x + 0.0085, y + 0.005]].map(([a, b]) => S(a, b, 0.011)), 0.0021, 10, 5)); } vifs.push(new THREE.ConeGeometry(0.0112, 0.034, 12).rotateX(PI).scale(1, 1, 0.8).translate(...S(0, 0.055, 0.017)));
  V([[-0.09, -0.02], [-0.13, 0.04], [-0.145, 0.11]], 0.0034); for (const [x, y, a] of [[-0.118, 0.0, 0.3], [-0.106, 0.045, 2.4], [-0.152, 0.052, 0.75], [-0.124, 0.098, 2.2], [-0.162, 0.108, 1.1]]) vifs.push(new THREE.SphereGeometry(1, 10, 7).scale(0.0215, 0.0072, 0.0036).rotateZ(a).translate(...S(x, y, 0.003))); for (const [x, y] of [[-0.142, 0.018], [-0.112, 0.074]]) vifs.push(bille(0.0065, ...S(x, y, 0.005))); }
  add(fondre(vifs), vif); add(fondre(plumes), br); add(fondre(yeux), br); add(fondre(noirs), vinyl('#0c1018', { roughness: 0.1 }));
  // Au dos : le brassard de bronze, la poignée de corde
  add(fondre([grille((u, v) => { const a = (u - 0.5) * PI * 1.05; return [0.03 + (v - 0.5) * 0.11, sin(a) * 0.066, -0.012 - cos(a) * 0.075]; }, 20, 3)]), br); add(tuyau([[-0.3, 0.05, -0.012], [-0.272, 0.03, -0.055], [-0.268, 0, -0.064], [-0.272, -0.03, -0.055], [-0.3, -0.05, -0.012]], 0.0085, 26), cuir); return g;
}

/** Le ruban d'acier : trois lames souples et minces qui suivent la main. `tour` : l'angle du tournoiement, `serre` : ramassé (1) ou large (0), `tendu` : lancé droit devant (1). */
export class Fouet {
  constructor(o = {}) {
    const n = this.n = 46, B = this.B = 3, V = n * 2 * B, idx = []; this.L = o.L || 1.36; this.x = Array.from({ length: B }, () => new Float32Array(n * 3)); this.neuf = true;
    this.geo = new THREE.BufferGeometry(); const uv = new Float32Array(V * 2); for (let b = 0; b < B; b++) for (let i = 0; i < n; i++) for (const s of [0, 1]) uv.set([s, i / (n - 1)], (b * n * 2 + i * 2 + s) * 2); for (let b = 0; b < B; b++) for (let i = 0; i < n - 1; i++) { const a = (b * n + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(idx);
    const m = new THREE.MeshStandardMaterial({ color: o.blade || '#eef6fa', metalness: 0.62, roughness: 0.16, side: THREE.DoubleSide, envMapIntensity: 2.4 }); this.eclat = { value: 0 };
    m.onBeforeCompile = (s) => { s.uniforms.uE = this.eclat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;uniform float uE;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float e = abs(vR.x-.5)*2.; float w = fwidth(e); diffuseColor.rgb *= mix(.62,1.,smoothstep(.55-w,.62+w,e)); totalEmissiveRadiance += vec3(1.,.95,.86)*(.17+.7*smoothstep(.6-w,.72+w,e)*(.35+uE)); }'); }; m.customProgramCacheKey = () => 'urumi';
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  /** main, dir : la poignée ; bout : la pointe voulue quand la lame est tendue ; axe : le corps, autour duquel elle tourne. */
  update(dt, { main, dir, bout, axe, tour, sens = 1, serre = 0, tendu = 0, repos = 0 }) {
    const { n, B, x } = this, P = this.geo.attributes.position.array, Q = this.geo.attributes.normal.array, tir = tendu * tendu * (3 - 2 * tendu), g = new Float32Array(3), t0 = this.t = (this.t || 0) + dt;
    for (let b = 0; b < B; b++) {
      const X = x[b], ph = b * 0.42, Lt = (2.7 - 0.55 * serre - b * 0.16) * (1 - tir) * (1 - 0.42 * repos) + this.L * tir, R = (0.92 - 0.34 * serre) * (1 - 0.05 * b);
      for (let i = 0; i < n; i++) {
        const s = i / (n - 1), l = s * Lt, k = i * 3;
        // Elle tourne : du poing levé, le ruban s'écarte, puis descend en vis autour d'elle
        const a = tour - sens * (l * (1.72 + 0.7 * serre) + ph), r = R * (1 - exp(-l * 2.3)) * (0.86 + 0.2 * s), H = main.y + 0.05 * sin(l * 4 + b) * s - (0.5 + 0.2 * serre) * l ** 1.25 * 0.72;
        const e = 1 - exp(-l * 3.4), wx = main.x * (1 - e) + (axe.x + sin(a) * r) * e, wz = main.z * (1 - e) + (axe.z + cos(a) * r) * e, wy = max(0.16 + 0.05 * b, H);
        // Lancée : droit vers la cible, avec une onde qui s'éteint
        const on = 0.085 * sin(s * 9 - t0 * 26 + b * 1.3) * s * (1 - s) * (2.2 - 1.6 * tir), tx = main.x + (bout.x - main.x) * s + on * 0.6 * (b - 1), ty = main.y + (bout.y - main.y) * s + on + 0.02 * (b - 1) * s, tz = main.z + (bout.z - main.z) * s;
        // Au repos : elle pend du poing et s'enroule au sol
        const c = max(0, l - (main.y - 0.05)), A = c * 5.2 + b * 0.9, rr = 0.17 * min(1, c * 4), px = main.x + dir.x * 0.12 * min(1, l * 6) + (cos(A) - 1) * rr * (c > 0) + 0.02 * b * s, py = max(0.022 + 0.008 * b + 0.006 * sin(A), main.y - l), pz = main.z + dir.z * 0.12 * min(1, l * 6) + sin(A) * rr * (c > 0);
        for (let q = 0; q < 3; q++) { const w = [wx, wy, wz][q], p = [px, py, pz][q]; let v = w + (p - w) * repos; v += ([tx, ty, tz][q] - v) * tir; g[q] = v; }
        const f = this.neuf || i === 0 ? 1 : 1 - exp(-(95 - 62 * s + 60 * tir) * dt); X[k] += (g[0] - X[k]) * f; X[k + 1] += (g[1] - X[k + 1]) * f; X[k + 2] += (g[2] - X[k + 2]) * f;
      }
      const seg = Lt / (n - 1) * 1.12; for (let i = 1; i < n; i++) { const k = i * 3, j = k - 3, dx = X[k] - X[j], dy = X[k + 1] - X[j + 1], dz = X[k + 2] - X[j + 2], d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (d > seg) { const q = seg / d; X[k] = X[j] + dx * q; X[k + 1] = X[j + 1] + dy * q; X[k + 2] = X[j + 2] + dz * q; } }
      for (let i = 0; i < n; i++) { // la largeur du ruban : debout, en travers de sa course
        const k = i * 3, a = max(0, i - 1) * 3, c = min(n - 1, i + 1) * 3; let tx = X[c] - X[a], ty = X[c + 1] - X[a + 1], tz = X[c + 2] - X[a + 2]; const tl = sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl; let ux = -tx * ty, uy = 1 - ty * ty, uz = -tz * ty; const ul = sqrt(ux * ux + uy * uy + uz * uz); if (ul < 0.15) { ux = 1 - tx * tx; uy = -tx * ty; uz = -tx * tz; } const u2 = sqrt(ux * ux + uy * uy + uz * uz) || 1, w = 0.0125 * min(1, (n - 1 - i) / 5 + 0.12) / u2; ux *= w; uy *= w; uz *= w;
        const nx = uy * tz - uz * ty, ny = uz * tx - ux * tz, nz = ux * ty - uy * tx, nl = sqrt(nx * nx + ny * ny + nz * nz) || 1, o = (b * n * 2 + i * 2) * 3; for (const [s, m] of [[-1, 0], [1, 3]]) { P[o + m] = X[k] + ux * s; P[o + m + 1] = X[k + 1] + uy * s; P[o + m + 2] = X[k + 2] + uz * s; Q[o + m] = nx / nl; Q[o + m + 1] = ny / nl; Q[o + m + 2] = nz / nl; }
      }
    }
    this.neuf = false; this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  /** Le milieu et le bout de la première lame, dans le repère du tireur. */
  point(s) { const k = Math.round(s * (this.n - 1)) * 3, X = this.x[0]; return new THREE.Vector3(X[k], X[k + 1], X[k + 2]); }
}
