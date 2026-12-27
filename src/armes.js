import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cloth, vinyl } from './shapes.js';

// Ce qui n'est pas une épée : une hache, un sabre courbe, un espadon, une lance. De vraies armes, à leur vraie taille.
// Repère de la main : z le long de l'arme, la poignée en 0, la pointe en L ; y vers le pouce ; le tranchant regarde vers -y.
const { sin, cos, PI, max, min, abs, sqrt } = Math;
/** Où la main libre vient se poser sur le manche : [en garde, au plus près de l'autre, quand il frappe]. Sur un long manche, elle glisse. */
export const PRISES = { hache: [-0.4, -0.12, -0.2], espadon: [-0.15, -0.105, -0.15], lance: [-0.44, -0.125, -0.3] };
/** Ce qui dépasse derrière la main : assez pour deux mains, trop peu pour rentrer dans le ventre. */
export const TALONS = { hache: 0.55, espadon: 0.29, lance: 0.6 };
export const LONGUEURS = { hache: 0.86, cimeterre: 0.98, espadon: 1.2, lance: 1.52 };
const metal = (c, r = 0.26, m = 0.72) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side: THREE.DoubleSide, envMapIntensity: 2 });
function grille(f, n, m) { const g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(max(0, min(1, p.getX(i) + 0.5)), max(0, min(1, 0.5 - p.getY(i))))); g.computeVertexNormals(); return g; }
/** Un manche, une poignée : le long de z, de a à b, épais de r0 puis r1. */
const manche = (a, b, r0, r1 = r0, n = 14, plat = 1) => new THREE.CylinderGeometry(r1, r0, b - a, n, max(2, Math.round((b - a) / 0.05))).rotateX(PI / 2).scale(plat, 1, 1).translate(0, 0, (a + b) / 2);
const anneau = (r, t, z, sx = 1) => new THREE.TorusGeometry(r, t, 8, 30).scale(sx, 1, 1).translate(0, 0, z), bille = (r, x, y, z, s = [1, 1, 1]) => new THREE.SphereGeometry(r, 18, 12).scale(...s).translate(x, y, z);
/** Les deux faces d'une lame : p(t) → [z, y du dos, y du tranchant, épaisseur] ; v court du dos au tranchant, `plat` : où commence le biseau. */
function lame(p, n, coupe) { const l = []; for (const s of [-1, 1]) for (let i = 1; i < coupe.length; i++) { const [v0, e0] = coupe[i - 1], [v1, e1] = coupe[i]; l.push(grille((u, v) => { const [z, a, b, e] = p(v), q = v0 + (v1 - v0) * u, k = e0 + (e1 - e0) * u; return [s * e * k, a + (b - a) * q, z]; }, 1, n)); } return mergeGeometries(l); }
const tresse = (a, b, r, n, t = 0.0022, plat = 1) => { const l = []; for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: n * 8 + 1 }, (_, i) => { const q = i / (n * 8), w = s * q * n * PI * 2; return new THREE.Vector3(sin(w) * r * plat, cos(w) * r, a + (b - a) * q); })); l.push(new THREE.TubeGeometry(c, n * 14, t, 5)); } return mergeGeometries(l); };

/** La cambrure du sabre à la distance z de la main : droit au départ, la pointe revient dans l'axe. */
const courbe = (z, L) => { const t = max(0, min(1, (z - 0.088) / (L - 0.088))); return -0.115 * sin(PI * t ** 1.42) ** 1.12; };
/** De combien la lame s'écarte de l'axe de la main, à la distance z : ce que la lumière doit suivre. */
export const cambre = (K, z, L) => (K === 'cimeterre' ? courbe(z, L) : 0);
/** L'acier de Damas : des veines d'eau prises dans le métal, dessinées au calcul, nettes de tout près. */
function damas(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDa;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDa = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDa;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 q = vec2(vDa.z*26., vDa.y*95.); q += .55*vec2(sin(q.y*1.3+q.x*.7), sin(q.x*1.9)); q += .35*vec2(sin(q.y*2.7-q.x), sin(q.x*3.1+q.y)); float w = q.y*2.1+1.4*sin(q.x*1.15), a = abs(fract(w)-.5)*2., f = fwidth(w)*2.; float v = smoothstep(.42-f,.62+f,a); diffuseColor.rgb *= mix(vec3(.36,.43,.52), vec3(1.05), mix(v,.5,clamp(f-.5,0.,1.))); }');
  }; m.customProgramCacheKey = () => 'damas'; return m;
}

const FORGE = {
  hache(L, o) {
    // Une grande hache de guerre à deux fers : acier noir veiné, larges tranchants polis, entrelacs d'or, manche ferré long comme une jambe
    const bois = vinyl(o.grip || '#4a2c1a', { roughness: 0.5 }), fer = damas(metal(o.cup || '#59626e', 0.34, 0.8)), sombre = metal('#343a42', 0.38, 0.85), vif = metal(o.blade || '#eef4f8', 0.13, 0.6), cuir = cloth('#2c1c14', { roughness: 0.8 }), or = metal(o.rim || '#c8963e', 0.24, 0.88);
    const zc = L - 0.2, eye = 0.062, corps = [], bord = [], ors = [], fins = (l) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)));
    for (const [cote, k] of [[-1, 1], [1, 0.8]]) {      // le grand fer devant, son jumeau plus court derrière
      const H = 0.228 * k, P = 0.262 * k, prof = (u, v) => { const q = 2 * u - 1, h = eye + (H - eye) * v ** 2.1, y = 0.016 + (P - 0.016 + 0.05 * k * (1 - q * q)) * v; return [zc + q * h, cote * y]; }, ep = (v) => 0.021 * (1 - v) ** 1.5 + 0.0042;
      for (const s of [-1, 1]) {
        corps.push(grille((u, v) => { const q = v * 0.83, [z, y] = prof(u, q); return [s * ep(q), y, z]; }, 26, 16)); bord.push(grille((u, v) => { const [z, y] = prof(u, 0.83 + 0.17 * v); return [s * ep(0.83) * (1 - v), y, z]; }, 26, 3));
        const trait = (f, n, t) => ors.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => { const [u, v] = f(i / (n - 1)), [z, y] = prof(u, v); return new THREE.Vector3(s * (ep(v) + 0.0006), y, z); })), n * 2, t, 5));
        trait((q) => [q, 0.815], 24, 0.0022); for (const u of [0.07, 0.93]) trait((q) => [u, 0.16 + 0.65 * q], 14, 0.0017);
        for (const f of [0, 1]) trait((q) => { const a = q * PI * 4 + f * PI; return [0.5 + sin(a) * (0.13 + 0.16 * q), 0.2 + 0.5 * q]; }, 40, 0.002);      // deux brins qui se croisent
        trait((q) => [0.5 + 0.09 * cos(q * PI * 2), 0.73 + 0.035 * sin(q * PI * 2)], 18, 0.0016);
      }
    }
    const boite = (x, y, z, X, Y, Z) => new THREE.BoxGeometry(X, Y, Z, 2, 2, 2).translate(x, y, z), clous = []; for (const s of [-1, 1]) for (const z of [zc - 0.15, zc - 0.215, zc - 0.28]) clous.push(bille(0.0062, s * 0.0205, 0, z, [0.6, 1, 1]));
    return [[manche(-0.53, L - 0.12, 0.0188, 0.0172, 18, 0.86), bois], [fins([manche(-0.09, 0.085, 0.0205, 0.0205, 18, 0.88), manche(-0.5, -0.17, 0.0205, 0.0205, 18, 0.88)]), cuir],
      [fins([tresse(-0.09, 0.085, 0.0211, 4, 0.0024, 0.88), tresse(-0.5, -0.17, 0.0211, 7, 0.0024, 0.88), ...[-0.505, -0.165, -0.095, 0.09].map((z) => anneau(0.0212, 0.0042, z)), anneau(0.026, 0.0052, zc - eye - 0.012), anneau(0.026, 0.0052, zc + eye + 0.012), new THREE.ConeGeometry(0.0175, 0.085, 16).rotateX(PI / 2).translate(0, 0, zc + eye + 0.058), bille(0.0215, 0, 0, zc + eye + 0.02, [1, 1, 0.7]), ...clous, ...ors]), or],
      [fins([...corps]), fer], [fins([boite(0, 0, zc, 0.05, 0.05, eye * 2 + 0.012), manche(zc - eye - 0.02, zc + eye + 0.02, 0.0265, 0.0265, 18), ...[-1, 1].map((s) => boite(s * 0.0175, 0, zc - 0.19, 0.005, 0.02, 0.24)), manche(-0.535, -0.508, 0.022, 0.0225, 18), bille(0.027, 0, 0, -0.545, [1, 1, 0.9])]), sombre], [fins(bord), vif]];
  },
  cimeterre(L, o) {
    // Un kilij d'apparat : lame droite au départ, qui s'ouvre et se cambre au dernier tiers, acier de Damas, rinceaux d'or, garde en croissants, tête d'aigle
    const or = metal(o.cup || '#e8b84c', 0.2, 0.88), acier = damas(metal(o.blade || '#eaf2f6', 0.17, 0.66)), fil = metal('#ffffff', 0.08, 0.5), poignee = vinyl('#f1e6cf', { roughness: 0.32 }), j = vinyl(o.rim || '#c8202c', { roughness: 0.06, emissive: o.rim || '#c8202c', emissiveIntensity: 0.45 }), nuit = vinyl('#1f7f8c', { roughness: 0.1, emissive: '#1f7f8c', emissiveIntensity: 0.25 }), A = 0.088;
    const s = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, z = (t) => A + (L - A) * t;
    const dos = (t) => (0.0165 + 0.0085 * s(0.63, 0.68, t)) * (1 - max(0, (t - 0.68) / 0.32) ** 1.25) + 0.0004, tranchant = (t) => (0.02 + 0.006 * t + 0.014 * s(0.5, 0.8, t)) * (1 - max(0, (t - 0.8) / 0.2) ** 2.2) + 0.0004;
    const p = (t) => { const y = courbe(z(t), L); return [z(t), y + dos(t), y - tranchant(t), 0.0046 * (1 - 0.7 * t)]; };
    const face = (t, v, k, d = 0.0005) => { const [zz, a, b, e] = p(t); return new THREE.Vector3(k * (e * (v < 0.72 ? 1 : (1 - v) / 0.28) + d), a + (b - a) * v, zz); };
    const trait = (f, n, r, k) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => face(...f(i / (n - 1)), k))), n * 2, r, 5), ors = [];
    for (const k of [-1, 1]) {
      ors.push(trait((q) => [0.02 + 0.58 * q, 0.13], 24, 0.00105, k), trait((q) => [0.02 + 0.4 * q, 0.62], 18, 0.0009, k));      // deux filets d'or encadrent le rinceau
      ors.push(trait((q) => [0.03 + 0.37 * q, 0.375 + 0.14 * sin(q * PI * 7) * (1 - 0.5 * q)], 60, 0.0012, k));
      for (let i = 0; i < 7; i++) { const c = 0.03 + 0.37 * (i + 0.5) / 7, h = i % 2 ? 1 : -1; ors.push(trait((q) => { const a = q * PI * 3.2, R = 1 - 0.75 * q; return [c + 0.017 * R * cos(a), 0.375 - h * 0.03 + 0.12 * R * sin(a) * h]; }, 16, 0.0009, k)); }
      const m = face(0.5, 0.4, k); ors.push(new THREE.TorusGeometry(0.0085, 0.0011, 6, 24).rotateY(PI / 2).translate(m.x, m.y, m.z));      // la lune, au bout du rinceau
    }
    const tube = (l, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((q) => new THREE.Vector3(...q))), n, r, 9), fin = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; }));
    const garde = []; for (const k of [1, -1]) { garde.push(tube([[0, 0, 0.062], [0, k * 0.036, 0.061], [0, k * 0.07, 0.066], [0, k * 0.098, 0.082], [0, k * 0.104, 0.104], [0, k * 0.09, 0.117]], 0.0068, 30), bille(0.0098, 0, k * 0.086, 0.118), bille(0.0088, 0, k * 0.052, 0.0625, [0.95, 1.4, 0.95])); }
    for (const k of [1, -1]) garde.push(new THREE.ConeGeometry(0.0115, 0.062, 14).rotateX(PI / 2).scale(0.42, 1, 1).translate(k * 0.0078, 0, 0.1), new THREE.ConeGeometry(0.0115, 0.036, 14).rotateX(-PI / 2).scale(0.42, 1, 1).translate(k * 0.0122, 0, 0.038), new THREE.TorusGeometry(0.0125, 0.0022, 8, 26).rotateY(PI / 2).translate(k * 0.0165, 0, 0.063));
    garde.push(bille(0.0185, 0, 0, 0.063, [0.95, 1.3, 0.95]), anneau(0.0178, 0.0032, 0.042, 0.88), anneau(0.017, 0.0028, -0.082, 0.88));
    garde.push(tube([[0, 0.001, -0.08], [0, -0.004, -0.102], [0, -0.018, -0.122], [0, -0.036, -0.131]], 0.0165, 18), bille(0.0205, 0, -0.03, -0.127, [0.86, 1.1, 0.95]), new THREE.ConeGeometry(0.0105, 0.034, 14).rotateX(PI + 0.55).scale(0.8, 1, 1).translate(0, -0.055, -0.119));
    for (const k of [1, -1]) for (let i = 0; i < 3; i++) garde.push(tube([[k * 0.0135, 0.006 - i * 0.004, -0.084 - i * 0.008], [k * 0.0162, -0.004 - i * 0.005, -0.1 - i * 0.007], [k * 0.0155, -0.016 - i * 0.005, -0.11 - i * 0.006]], 0.0017, 10));      // les plumes du cou
    const bijoux = [], bleus = []; for (const k of [1, -1]) { bijoux.push(bille(0.0098, k * 0.0155, 0, 0.063, [0.7, 1, 1]), bille(0.0036, k * 0.0165, -0.034, -0.131)); const m = face(0.5, 0.4, k); bijoux.push(bille(0.0056, m.x, m.y, m.z, [0.4, 1, 1])); bleus.push(bille(0.0052, k * 0.0078, 0.052, 0.0625), bille(0.0052, k * 0.0078, -0.052, 0.0625)); }
    const lisere = []; for (const k of [-1, 1]) lisere.push(grille((u, v) => { const t = 0.02 + 0.98 * v, a = face(t, 0.8 + 0.2 * u, k, 0.0003); return [a.x, a.y, a.z]; }, 1, 60));
    const pied = (t) => { const l = p(max(0, t * 1.03 - 0.03)); if (t < 0.03 / 1.03) l[0] = 0.06 + (A - 0.06) * t * 1.03 / 0.03; return l; };
    return [[lame(pied, 90, [[0, 0.55], [0.06, 1], [0.72, 1], [1, 0]]), acier], [mergeGeometries(lisere), fil], [fin([...ors, ...garde, tresse(-0.08, 0.04, 0.0168, 4, 0.0011, 0.86)]), or], [mergeGeometries([manche(-0.09, 0.046, 0.0158, 0.0152, 18, 0.86)]), poignee], [mergeGeometries(bijoux), j], [mergeGeometries(bleus), nuit]];
  },
  espadon(L, o) {
    const or = metal(o.rim || '#e6c060', 0.22, 0.85), fer = metal(o.cup || '#d6dde6', 0.24, 0.75), acier = metal(o.blade || '#f0f5fa', 0.14, 0.6), cuir = cloth(o.grip || '#24386a', { roughness: 0.7 }), A = 0.078;
    const p = (t) => { const w = t < 0.12 ? 0.0165 : t < 0.9 ? 0.0262 - 0.0085 * (t - 0.12) / 0.78 : 0.0177 * (1 - ((t - 0.9) / 0.1) ** 1.7) + 0.0006; return [A + (L - A) * t, w, -w, 0.0046 * (1 - 0.6 * t)]; };
    const branche = (s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0.064], [0, s * 0.07, 0.066], [0, s * 0.135, 0.078], [0, s * 0.172, 0.098]].map((q) => new THREE.Vector3(...q))), 26, 0.0075, 9), dent = (s) => { const g = new THREE.ConeGeometry(0.011, 0.05, 10).scale(0.5, 1, 1); return g.rotateX(s > 0 ? -0.5 : PI + 0.5).translate(0, s * 0.036, A + (L - A) * 0.135 - 0.004); };
    const gorge = []; for (const s of [-1, 1]) for (const d of [-1, 1]) gorge.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = 0.14 + 0.42 * i / 8, [z, , , e] = p(t); return new THREE.Vector3(s * (e * 0.98), d * 0.0045, z); })), 24, 0.0011, 5));
    return [[lame(p, 60, [[0, 0], [0.24, 0.72], [0.5, 1], [0.76, 0.72], [1, 0]]), acier], [mergeGeometries([branche(1), branche(-1), dent(1), dent(-1), new THREE.TorusGeometry(0.034, 0.0042, 8, 26).rotateY(PI / 2).translate(0.034, 0, 0.066), new THREE.TorusGeometry(0.034, 0.0042, 8, 26).rotateY(PI / 2).translate(-0.034, 0, 0.066)]), fer],
      [mergeGeometries([bille(0.0145, 0, 0.176, 0.102), bille(0.0145, 0, -0.176, 0.102), bille(0.021, 0, 0, 0.066, [1, 1.3, 0.8]), anneau(0.0185, 0.0035, 0.048), anneau(0.0185, 0.0035, -0.075), anneau(0.0175, 0.0035, -0.228), bille(0.029, 0, 0, -0.258), bille(0.009, 0, 0, -0.29), ...gorge]), or], [manche(-0.23, 0.055, 0.0155, 0.0175, 16, 0.88), cuir]];
  },
  lance(L, o) {
    const laque = vinyl(o.grip || '#8a1e22', { roughness: 0.28 }), or = metal(o.cup || '#e0b04a', 0.24, 0.85), acier = metal(o.blade || '#f0f6fa', 0.14, 0.6), crin = cloth(o.rim || '#d8282c', { roughness: 0.85, side: THREE.DoubleSide, emissive: o.rim || '#d8282c', emissiveIntensity: 0.12 }), A = L - 0.265;
    const p = (t) => { const w = t < 0.34 ? 0.0085 + 0.0215 * sin(t / 0.34 * PI / 2) ** 1.4 : 0.03 * (1 - ((t - 0.34) / 0.66) ** 1.35) + 0.0005; return [A + 0.02 + (L - A - 0.02) * t, w, -w, 0.0062 * (1 - 0.65 * t)]; };
    // La houppe de crin rouge, juste sous le fer
    const poils = []; let s0 = 9; const r = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const a = i * 2.39996, l = 0.1 + 0.05 * r(), e = 0.03 + 0.022 * r(), c = cos(a), q = sin(a); poils.push(grille((u, v) => { const w = (u - 0.5) * 0.007 * (1 - v * 0.7), R = 0.0145 + e * sin(v * PI * 0.62); return [c * R - q * w, q * R + c * w, A - 0.012 - l * v]; }, 1, 5)); }
    return [[manche(-0.57, A + 0.01, 0.0148, 0.0132, 14), laque], [mergeGeometries([manche(A - 0.03, A + 0.045, 0.0172, 0.0095, 14), anneau(0.0165, 0.0036, A - 0.028), anneau(0.0145, 0.0026, A + 0.018), anneau(0.0158, 0.0028, -0.55), anneau(0.0152, 0.0028, 0.2), anneau(0.0152, 0.0028, 0.62), new THREE.ConeGeometry(0.0168, 0.07, 14).rotateX(-PI / 2).translate(0, 0, -0.6)]), or], [lame(p, 40, [[0, 0], [0.5, 1], [1, 0]]), acier], [mergeGeometries(poils), crin]];
  },
};
/** Les pièces d'une grande arme, longue de L : [forme, matière][]. */
export const forger = (K, L, o) => FORGE[K](L, o);
export const grande = (K) => K in FORGE;
