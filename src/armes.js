import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cloth, vinyl } from './shapes.js';

// Ce qui n'est pas une épée : une hache, un sabre courbe, un espadon, une lance. De vraies armes, à leur vraie taille.
// Repère de la main : z le long de l'arme, la poignée en 0, la pointe en L ; y vers le pouce ; le tranchant regarde vers -y.
const { sin, cos, PI, max, min, abs, sqrt } = Math;
/** Où la main libre vient se poser : [d'habitude, au plus loin, au plus près]. */
export const PRISES = { hache: [-0.3, -0.42, -0.14], espadon: [-0.128, -0.15, -0.11], lance: [-0.36, -0.46, -0.16] };
export const LONGUEURS = { hache: 0.86, cimeterre: 0.98, espadon: 1.2, lance: 1.52 };
const metal = (c, r = 0.26, m = 0.72) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side: THREE.DoubleSide, envMapIntensity: 2 });
function grille(f, n, m) { const g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(max(0, min(1, p.getX(i) + 0.5)), max(0, min(1, 0.5 - p.getY(i))))); g.computeVertexNormals(); return g; }
/** Un manche, une poignée : le long de z, de a à b, épais de r0 puis r1. */
const manche = (a, b, r0, r1 = r0, n = 14, plat = 1) => new THREE.CylinderGeometry(r1, r0, b - a, n, max(2, Math.round((b - a) / 0.05))).rotateX(PI / 2).scale(plat, 1, 1).translate(0, 0, (a + b) / 2);
const anneau = (r, t, z, sx = 1) => new THREE.TorusGeometry(r, t, 8, 30).scale(sx, 1, 1).translate(0, 0, z), bille = (r, x, y, z, s = [1, 1, 1]) => new THREE.SphereGeometry(r, 18, 12).scale(...s).translate(x, y, z);
/** Les deux faces d'une lame : p(t) → [z, y du dos, y du tranchant, épaisseur] ; v court du dos au tranchant, `plat` : où commence le biseau. */
function lame(p, n, coupe) { const l = []; for (const s of [-1, 1]) for (let i = 1; i < coupe.length; i++) { const [v0, e0] = coupe[i - 1], [v1, e1] = coupe[i]; l.push(grille((u, v) => { const [z, a, b, e] = p(v), q = v0 + (v1 - v0) * u, k = e0 + (e1 - e0) * u; return [s * e * k, a + (b - a) * q, z]; }, 1, n)); } return mergeGeometries(l); }
const tresse = (a, b, r, n, t = 0.0022, plat = 1) => { const l = []; for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: n * 8 + 1 }, (_, i) => { const q = i / (n * 8), w = s * q * n * PI * 2; return new THREE.Vector3(sin(w) * r * plat, cos(w) * r, a + (b - a) * q); })); l.push(new THREE.TubeGeometry(c, n * 14, t, 5)); } return mergeGeometries(l); };

const FORGE = {
  hache(L, o) {
    const bois = vinyl(o.grip || '#6a4426', { roughness: 0.55 }), fer = metal(o.cup || '#5c6470', 0.42, 0.75), vif = metal(o.blade || '#eef4f8', 0.16, 0.6), cuir = cloth('#2c1c14', { roughness: 0.8 }), or = metal(o.rim || '#c8963e', 0.28, 0.85), z0 = L - 0.165, eye = 0.078, bas = -0.205, prof = (u, v) => { const zt = z0 - 0.005 + eye * u, ze = z0 - 0.125 + 0.29 * u, w = v ** 1.7, ye = bas + 0.036 * (2 * u - 1) ** 2 + 0.01 * u; return [zt + (ze - zt) * w * (u < 0.5 ? 1 : 0.82 + 0.18 * w), -0.012 + (ye + 0.012) * v]; };
    const corps = [], bord = []; for (const s of [-1, 1]) { corps.push(grille((u, v) => { const q = v * 0.84, [z, y] = prof(u, q); return [s * (0.0165 * (1 - q) ** 1.6 + 0.0034), y, z]; }, 18, 12)); bord.push(grille((u, v) => { const q = 0.84 + 0.16 * v, [z, y] = prof(u, q); return [s * (0.0034 + 0.0165 * 0.16 ** 1.6) * (1 - v), y, z]; }, 18, 3)); }
    // Le motif gravé : un nœud d'entrelacs doré sur la joue
    const grav = []; for (const s of [-1, 1]) for (const k of [0, 1]) grav.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => { const q = i / 20, a = q * PI * 3 + k * PI, [z, y] = prof(0.5 + 0.2 * sin(a) * (0.35 + 0.65 * q), 0.16 + 0.56 * q); return new THREE.Vector3(s * (0.0165 * (1 - (0.16 + 0.56 * q)) ** 1.6 + 0.0042), y, z); })), 50, 0.0017, 5));
    return [[mergeGeometries([manche(-0.47, L + 0.012, 0.0158, 0.0146, 16, 0.82)]), bois], [mergeGeometries([manche(-0.05, 0.06, 0.0185, 0.0185, 16, 0.86), manche(-0.4, -0.2, 0.0182, 0.0182, 16, 0.86)]), cuir], [mergeGeometries([tresse(-0.05, 0.06, 0.019, 3, 0.0022, 0.86), tresse(-0.4, -0.2, 0.0187, 5, 0.0022, 0.86), anneau(0.0185, 0.004, -0.468), anneau(0.0205, 0.0036, z0 - 0.018), anneau(0.0205, 0.0036, z0 + eye + 0.008), ...grav]), or],
      [mergeGeometries([...corps, new THREE.BoxGeometry(0.036, 0.05, eye + 0.004, 3, 3, 3).translate(0, 0.012, z0 + eye / 2 - 0.003), new THREE.BoxGeometry(0.03, 0.02, eye * 0.72).translate(0, 0.044, z0 + eye / 2 - 0.003), new THREE.BoxGeometry(0.031, 0.008, 0.16).translate(0, -0.011, z0 - 0.08)].map((g) => g.index ? g.toNonIndexed() : g)), fer], [mergeGeometries(bord), vif]];
  },
  cimeterre(L, o) {
    const or = metal(o.cup || '#e0b04a', 0.24, 0.85), acier = metal(o.blade || '#eaf2f6', 0.15, 0.6), cuir = cloth(o.grip || '#1c2c5a', { roughness: 0.7 }), j = vinyl(o.rim || '#c8323c', { roughness: 0.15 }), arc = (t) => -0.085 * sin(PI * t ** 1.05) * (1 - 0.15 * t), A = 0.085;
    const p = (t) => { const w = t < 0.62 ? 0.0155 + 0.006 * (t / 0.62) ** 2 : 0.0215 * (1 - ((t - 0.62) / 0.38) ** 2.1) + 0.0008, y = arc(t), haut = y + w * (t < 0.62 ? 0.72 : 0.72 - 0.5 * ((t - 0.62) / 0.38)); return [A + (L - A) * t, haut, y - w * 1.05 * (1 - 0.06 * t), 0.0036 * (1 - 0.72 * t)]; };
    const gorge = []; for (const s of [-1, 1]) gorge.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => { const t = 0.03 + 0.52 * i / 15, [z, a, , e] = p(t); return new THREE.Vector3(s * (e + 0.0004), a - 0.008, z); })), 40, 0.0013, 5));
    const quillon = (s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0.062], [0, s * 0.045, 0.064], [0, s * 0.082, 0.072 + 0.008 * s], [0, s * 0.1, 0.09]].map((q) => new THREE.Vector3(...q))), 22, 0.0062, 8);
    return [[lame(p, 60, [[0, 1], [0.34, 1], [1, 0]]), acier], [mergeGeometries([...gorge, quillon(1), quillon(-1), bille(0.011, 0, 0.101, 0.094), bille(0.011, 0, -0.101, 0.094), bille(0.02, 0, 0, 0.064, [0.9, 1.25, 0.9]), anneau(0.0195, 0.0035, 0.045), anneau(0.0185, 0.0035, -0.09), new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.012, -0.1], [0, -0.035, -0.118], [0, -0.045, -0.142], [0, -0.028, -0.158]].map((q) => new THREE.Vector3(...q))), 20, 0.0135, 10), bille(0.0165, 0, -0.026, -0.158)].map((g) => g.index ? g.toNonIndexed() : g)), or], [mergeGeometries([manche(-0.1, 0.05, 0.0165, 0.0165, 16, 0.86)]), cuir], [mergeGeometries([bille(0.0085, 0.0165, 0, 0.064), bille(0.0085, -0.0165, 0, 0.064)]), j]];
  },
  espadon(L, o) {
    const or = metal(o.rim || '#e6c060', 0.22, 0.85), fer = metal(o.cup || '#d6dde6', 0.24, 0.75), acier = metal(o.blade || '#f0f5fa', 0.14, 0.6), cuir = cloth(o.grip || '#24386a', { roughness: 0.7 }), A = 0.078;
    const p = (t) => { const w = t < 0.12 ? 0.0165 : t < 0.9 ? 0.0262 - 0.0085 * (t - 0.12) / 0.78 : 0.0177 * (1 - ((t - 0.9) / 0.1) ** 1.7) + 0.0006; return [A + (L - A) * t, w, -w, 0.0046 * (1 - 0.6 * t)]; };
    const branche = (s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0.064], [0, s * 0.07, 0.066], [0, s * 0.135, 0.078], [0, s * 0.172, 0.098]].map((q) => new THREE.Vector3(...q))), 26, 0.0075, 9), dent = (s) => { const g = new THREE.ConeGeometry(0.011, 0.05, 10).scale(0.5, 1, 1); return g.rotateX(s > 0 ? -0.5 : PI + 0.5).translate(0, s * 0.036, A + (L - A) * 0.135 - 0.004); };
    const gorge = []; for (const s of [-1, 1]) for (const d of [-1, 1]) gorge.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = 0.14 + 0.42 * i / 8, [z, , , e] = p(t); return new THREE.Vector3(s * (e * 0.98), d * 0.0045, z); })), 24, 0.0011, 5));
    return [[lame(p, 60, [[0, 0], [0.24, 0.72], [0.5, 1], [0.76, 0.72], [1, 0]]), acier], [mergeGeometries([branche(1), branche(-1), dent(1), dent(-1), new THREE.TorusGeometry(0.034, 0.0042, 8, 26).rotateY(PI / 2).translate(0.034, 0, 0.066), new THREE.TorusGeometry(0.034, 0.0042, 8, 26).rotateY(PI / 2).translate(-0.034, 0, 0.066)]), fer],
      [mergeGeometries([bille(0.0145, 0, 0.176, 0.102), bille(0.0145, 0, -0.176, 0.102), bille(0.021, 0, 0, 0.066, [1, 1.3, 0.8]), anneau(0.0185, 0.0035, 0.048), anneau(0.0185, 0.0035, -0.066), anneau(0.0175, 0.0035, -0.188), bille(0.0265, 0, 0, -0.216), bille(0.008, 0, 0, -0.246), ...gorge]), or], [manche(-0.19, 0.055, 0.0148, 0.017, 16, 0.88), cuir]];
  },
  lance(L, o) {
    const laque = vinyl(o.grip || '#8a1e22', { roughness: 0.28 }), or = metal(o.cup || '#e0b04a', 0.24, 0.85), acier = metal(o.blade || '#f0f6fa', 0.14, 0.6), crin = cloth(o.rim || '#d8282c', { roughness: 0.85, side: THREE.DoubleSide, emissive: o.rim || '#d8282c', emissiveIntensity: 0.12 }), A = L - 0.265;
    const p = (t) => { const w = t < 0.34 ? 0.0085 + 0.0215 * sin(t / 0.34 * PI / 2) ** 1.4 : 0.03 * (1 - ((t - 0.34) / 0.66) ** 1.35) + 0.0005; return [A + 0.02 + (L - A - 0.02) * t, w, -w, 0.0062 * (1 - 0.65 * t)]; };
    // La houppe de crin rouge, juste sous le fer
    const poils = []; let s0 = 9; const r = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const a = i * 2.39996, l = 0.1 + 0.05 * r(), e = 0.03 + 0.022 * r(), c = cos(a), q = sin(a); poils.push(grille((u, v) => { const w = (u - 0.5) * 0.007 * (1 - v * 0.7), R = 0.0145 + e * sin(v * PI * 0.62); return [c * R - q * w, q * R + c * w, A - 0.012 - l * v]; }, 1, 5)); }
    return [[manche(-0.5, A + 0.01, 0.0142, 0.0128, 14), laque], [mergeGeometries([manche(A - 0.03, A + 0.045, 0.0172, 0.0095, 14), anneau(0.0165, 0.0036, A - 0.028), anneau(0.0145, 0.0026, A + 0.018), anneau(0.0152, 0.0028, -0.17), anneau(0.0152, 0.0028, 0.2), anneau(0.0152, 0.0028, 0.62), new THREE.ConeGeometry(0.0168, 0.07, 14).rotateX(-PI / 2).translate(0, 0, -0.53)]), or], [lame(p, 40, [[0, 0], [0.5, 1], [1, 0]]), acier], [mergeGeometries(poils), crin]];
  },
};
/** Les pièces d'une grande arme, longue de L : [forme, matière][]. */
export const forger = (K, L, o) => FORGE[K](L, o);
export const grande = (K) => K in FORGE;
