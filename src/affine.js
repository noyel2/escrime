import * as THREE from 'three';
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier';

// L'allègement : tout ce que l'œil ne peut pas voir, la carte graphique n'a pas à le dessiner.
let pret = false; export const affine = S.supported ? S.ready.then(() => { pret = true; }, () => {}) : Promise.resolve();
const colle = (T, a, b) => { const o = new T(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

/** Les triangles d'une forme et, à la suite, ceux de son ombre : la même silhouette en bien moins de morceaux. Rend [triangles, nombre pour l'image]. */
export function ombrer(i, p, ecart = 0.0016) {
  if (!pret || i.length < 900) return [i, i.length];
  const [o] = S.simplify(new Uint32Array(i), p, 3, 0, ecart, ['ErrorAbsolute', 'Prune']); return o.length && o.length < i.length * 0.8 ? [colle(i.constructor, i, o), i.length] : [i, i.length];
}
/** Au moment de peindre les ombres, on ne montre que la silhouette ; pour l'image, toute la forme. */
export const silhouette = (g, n) => { if (g.index.count > n) { g.setDrawRange(0, n); g.userData.net = n; } return g; };
THREE.Mesh.prototype.onBeforeShadow = function (r, o, c, s, g) { const n = g.userData.net; if (n) { g.drawRange.start = n; g.drawRange.count = g.index.count - n; } };
THREE.Mesh.prototype.onAfterShadow = function (r, o, c, s, g) { const n = g.userData.net; if (n) { g.drawRange.start = 0; g.drawRange.count = n; } };
/** La même chose à la volée, pour une pièce montée sur place : les points voisins de moins d'un centimètre n'en font qu'un. */
export function grossir(g, pas = 0.009) {
  if (!g.index || g.userData.net || g.userData.shared || g.groups.length || g.index.count < 3000) return; const i = g.index.array, p = g.attributes.position.array, n = p.length / 3, m = new Map(), r = new Uint32Array(n), o = [];
  for (let v = 0; v < n; v++) { const k = (Math.round(p[v * 3] / pas) + 512) * 1048576 + (Math.round(p[v * 3 + 1] / pas) + 512) * 1024 + Math.round(p[v * 3 + 2] / pas) + 512; let q = m.get(k); if (q === undefined) m.set(k, q = v); r[v] = q; }
  for (let t = 0; t < i.length; t += 3) { const a = r[i[t]], b = r[i[t + 1]], c = r[i[t + 2]]; if (a !== b && b !== c && a !== c) o.push(a, b, c); } if (!o.length || o.length > i.length * 0.75) return;
  g.setIndex(new THREE.BufferAttribute(colle(i.constructor, i, o), 1)); silhouette(g, i.length);
}

/** Un badaud, sans les détails plus fins qu'un pixel à la distance où il se tient. Les plis, les teintes et les articulations restent en place. */
export function alleger(g, ecart) {
  if (!pret) return g; const p = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aP.array, n = p.length / 3, at = new Float32Array(n * 7), e = ecart;
  for (let v = 0; v < n; v++) { for (let q = 0; q < 3; q++) at[v * 7 + q] = N[v * 3 + q]; for (let q = 0; q < 4; q++) at[v * 7 + 3 + q] = A[v * 4 + q]; }
  const [o] = S.simplifyWithAttributes(new Uint32Array(g.index.array), p, 3, at, 7, [e * 4, e * 4, e * 4, e * 20, e * 7, e * 7, e * 7], null, 0, e, ['ErrorAbsolute']); return garder(g, o);
}
/** Ne garde que les points dont on se sert encore. */
function garder(g, i) {
  const n = g.attributes.position.count, r = new Int32Array(n).fill(-1), l = []; const o = new (n > 65535 ? Uint32Array : Uint16Array)(i.length); for (let t = 0; t < i.length; t++) { const v = i[t]; if (r[v] < 0) { r[v] = l.length; l.push(v); } o[t] = r[v]; }
  const q = new THREE.BufferGeometry(); q.setIndex(new THREE.BufferAttribute(o, 1)); for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, w = new a.array.constructor(l.length * s); l.forEach((v, j) => { for (let c = 0; c < s; c++) w[j * s + c] = a.array[v * s + c]; }); q.setAttribute(k, new THREE.BufferAttribute(w, s, a.normalized)); } return q;
}

// Tous les endroits d'où le jeu regarde : au fil du duel, et de côté pour le ralenti et le salut
const VUES = [[-4.2, 0.7, -11.5, 2.8, 3.2, 7.5], [-7.8, 0.9, -9.5, -5, 1.8, 9.5]];
/** Un décor vu d'un seul côté : les faces qui tournent le dos à tous ces endroits ne serviront jamais. */
export function devant(d) {
  const { p, i, c, u } = d, n = p.length / 3, r = new Int32Array(n).fill(-1), o = new Uint32Array(i.length); let k = 0, m = 0;
  for (let t = 0; t < i.length; t += 3) {
    const a = i[t] * 3, b = i[t + 1] * 3, e = i[t + 2] * 3, x = p[a], y = p[a + 1], z = p[a + 2], ux = p[b] - x, uy = p[b + 1] - y, uz = p[b + 2] - z, vx = p[e] - x, vy = p[e + 1] - y, vz = p[e + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (!VUES.some((B) => nx * (B[nx > 0 ? 3 : 0] - x) + ny * (B[ny > 0 ? 4 : 1] - y) + nz * (B[nz > 0 ? 5 : 2] - z) > 0)) continue;
    for (let j = 0; j < 3; j++) { const v = i[t + j]; if (r[v] < 0) r[v] = m++; o[k++] = r[v]; }
  }
  const P = new Float32Array(m * 3), K = new Uint8Array(m * 4), U = new Int16Array(m * 2); for (let v = 0; v < n; v++) { const w = r[v]; if (w < 0) continue; for (let j = 0; j < 3; j++) P[w * 3 + j] = p[v * 3 + j]; for (let j = 0; j < 4; j++) K[w * 4 + j] = c[v * 4 + j]; U[w * 2] = u[v * 2]; U[w * 2 + 1] = u[v * 2 + 1]; }
  return { ...d, p: P, c: K, u: U, i: o.slice(0, k) };
}
