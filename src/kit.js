import * as THREE from 'three';
import { eclat, ECLAT, ECLAT_LAMPES } from './eclat.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, TAILLE, pile } from './matieres.js';

// La maquette : tout un décor dans un seul objet. La lumière du lieu (ciel, soleil, lanternes) est peinte une fois sur chaque point,
// à la construction ; ensuite, un village entier ne coûte à l'image qu'un seul dessin.
const { PI, sin, cos, sqrt, max, min, abs, floor } = Math;
export const rng = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const C = new THREE.Color(), hex = (c) => { C.set(c); return [C.r, C.g, C.b]; };
const stash = new Map(), shape = (k, make, taille) => { let g = stash.get(k); if (!g) { g = make(); if (g.index) g = g.toNonIndexed(); g = plat(g, taille); stash.set(k, g); } return g; };
/** À plat, avec ses mesures : `u` en mètres, le long puis en travers, pour poser la matière à la bonne échelle. */
function plat(g, taille) { const p = g.attributes.position.array, n = g.attributes.normal.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { const c = i % 3; if (p[i] < lo[c]) lo[c] = p[i]; if (p[i] > hi[c]) hi[c] = p[i]; } let u = null; if (taille) { u = g.attributes.uv.array.slice(); for (let i = 0; i < u.length; i += 2) { u[i] *= taille[0]; u[i + 1] *= taille[1]; } } return { p, n, u, lon: !!taille && taille[1] > taille[0], dim: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]] }; }
/** À défaut d'ordre, la couleur dit la matière : brun, du bois ; gris, de la pierre ; vert en boule, des feuilles. */
const hsl = {}; function deviner(c, grand, rond) { C.set(c).getHSL(hsl, THREE.SRGBColorSpace); const h = hsl.h * 360, { s, l } = hsl; if (h > 62 && h < 175 && s > 0.12) return rond ? MAT.feuille : grand > 2 ? MAT.sable : MAT.peint; if (h > 6 && h < 48 && s > 0.16 && l < 0.44) return MAT.bois; if (s < 0.17 && l > 0.2) return grand > 1.9 ? MAT.bloc : MAT.crepi; if (h > 14 && h < 60 && l >= 0.44 && grand > 2.2) return MAT.crepi; return MAT.peint; }
/** Une boîte à outils de volumes. Couleur, puis options : ry rx rz (rotations), sx sy sz (étirement), glow (brille par lui-même), r (arrondi), jit (nuance d'un objet à l'autre), top (couleur du haut). */
/** Le bout du décor est tourné vers le regard du combat, qui file de biais : tout ce qui se trouve au-delà de z = 8,2 pivote d'un bloc. */
export const FOND = 8.2, PIVOT = [-1.3, -3];
export const bout = (x, z, deg) => { if (!deg || z <= FOND) return [x, z, 0]; const a = deg * PI / 180, X = x - PIVOT[0], Z = z - PIVOT[1]; return [PIVOT[0] + X * cos(a) + Z * sin(a), PIVOT[1] - X * sin(a) + Z * cos(a), a]; };
export const pivot = (deg) => new THREE.Matrix4().makeTranslation(PIVOT[0], 0, PIVOT[1]).multiply(new THREE.Matrix4().makeRotationY(deg * PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-PIVOT[0], 0, -PIVOT[1]));
export function kit(seed = 11, tourne = 0) {
  const P = [], N = [], K = [], G = [], X = [], Y = [], A = [], rnd = rng(seed), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), T = new THREE.Vector3(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let base = new THREE.Matrix4(), fond = 0, no = 0, sc = 1; const B = pivot(tourne), centre = (p) => { let q = 0; for (let i = 2; i < p.length; i += 3) q += p[i]; return q / p.length * 3; };
  function put(geo, x, y, z, color, o = {}) {
    const { p, n, u, dim } = geo; if (tourne && !fond && (z || (geo.m ??= centre(p))) > FOND) { base = B; fond++; put(geo, x, y, z, color, o); base = new THREE.Matrix4(); fond--; return; }
    M.compose(T.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)).premultiply(base); nm.getNormalMatrix(M);
    const [r, g, b] = hex(color), j = 1 + (rnd() - 0.5) * (o.jit ?? 0.08), t = o.top && hex(o.top); let lo = 1e9, hi = -1e9; if (t) for (let i = 1; i < p.length; i += 3) { lo = min(lo, p[i]); hi = max(hi, p[i]); }
    const e = [dim[0] * S.x * sc, dim[1] * S.y * sc, dim[2] * S.z * sc], tri = [...e].sort((a, c) => a - c), nu = o.glow && o.m === undefined, m = nu ? 0 : o.m !== undefined ? MAT[o.m] : k.mats[color] !== undefined ? MAT[k.mats[color]] : deviner(color, tri[2], !!u && !geo.lon), [tu, tv] = TAILLE[m], q0 = 1 / (o.grain || 1), fil = m === MAT.bois || m === MAT.planche || m === MAT.metal, du = ((no * 0.618) % 1), dv = ((no * 0.755) % 1); no++;
    const alpha = m * 16 + (nu ? 8 : 0), dense = !o.glow && !o.fin && tri[1] > 0.16 ? 1 : 0, su = S.x * sc, sv = S.y * sc, sw = S.z * sc, sr = max(su, sw);
    for (let i = 0, w = 0; i < p.length; i += 3, w += 2) {
      let U, V, om = 1; if (u) { U = u[w] * sr; V = u[w + 1] * (geo.lon || abs(sv - 1) > 0.01 ? sv : sr); if (fil && (geo.lon || !geo.anneau && e[1] > max(e[0], e[2]))) { const h = U; U = V; V = h; } }
      else { const a = abs(n[i]), d = abs(n[i + 1]), c = abs(n[i + 2]); let L, H; if (d >= a && d >= c) { U = p[i] * su; V = p[i + 2] * sw; L = e[0]; H = e[2]; } else if (a >= c) { U = p[i + 2] * sw; V = p[i + 1] * sv; L = e[2]; H = e[1]; } else { U = p[i] * su; V = p[i + 1] * sv; L = e[0]; H = e[1]; } if ((fil || o.debout) && (o.debout ? true : H > L)) { const h = U; U = V; V = h; } }
      X.push(U / tu * q0 + du); Y.push(V / tv * q0 + (m === MAT.bloc || m === MAT.brique || m === MAT.tuile ? 0 : dv)); A.push(alpha + dense * 4);
      v.set(p[i], p[i + 1], p[i + 2]); const q = t ? (v.y - lo) / (hi - lo) : 0; v.applyMatrix4(M); P.push(v.x, v.y, v.z); v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); if (o.ombre) om = o.ombre(v, q); if (om !== 1) { K.push(...[r, g, b].map((h, z) => (t ? h + (t[z] - h) * q : h) * (om.length ? om[z] : om))); G.push(o.glow || 0); continue; }
      if (t) K.push((r + (t[0] - r) * q) * j, (g + (t[1] - g) * q) * j, (b + (t[2] - b) * q) * j); else K.push(r * j, g * j, b * j); G.push(o.glow || 0);
    }
  }
  const cut = (l) => max(1, min(24, Math.round(l / 1.1)));
  const k = {
    /** couleur → matière, quand la teinte ne suffit pas à la dire. */
    mats: {}, rnd, pick: (a) => a[floor(rnd() * a.length)],
    box(w, h, d, x, y, z, c, o = {}) { put(o.r ? shape(['r', w, h, d, o.r].join(), () => new RoundedBoxGeometry(w, h, d, 2, o.r)) : shape(['b', w, h, d].join(), () => new THREE.BoxGeometry(w, h, d, cut(w), cut(h), cut(d))), x, y, z, c, o); },
    cyl(r0, r1, h, x, y, z, c, o = {}) { const n = o.n || 14; put(shape(['c', r0, r1, h, n, o.open].join(), () => new THREE.CylinderGeometry(r0, r1, h, n, cut(h), !!o.open), [PI * 2 * max(r0, r1), h]), x, y, z, c, o); },
    cone(r, h, x, y, z, c, o = {}) { k.cyl(0.001, r, h, x, y, z, c, o); },
    ball(r, x, y, z, c, o = {}) { const n = o.n || 14; put(shape(['s', r, n].join(), () => new THREE.SphereGeometry(r, n, floor(n * 0.7)), [PI * 2 * r, PI * r * 0.99]), x, y, z, c, o); },
    lathe(pts, x, y, z, c, o = {}) { put(shape('l' + pts.join() + (o.n || 16), () => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(o.fine || 14).map((q) => q.setX(max(0, q.x))), o.n || 16), [PI * 2 * max(...pts.map((q) => q[0])), pts.reduce((q, [a, b], i) => i ? q + Math.hypot(a - pts[i - 1][0], b - pts[i - 1][1]) : 0, 0)]), x, y, z, c, o); },
    ring(r, t, x, y, z, c, o = {}) { put(shape(['t', r, t, o.arc, o.n].join(), () => new THREE.TorusGeometry(r, t, 7, o.n || 24, o.arc || PI * 2), [r * (o.arc || PI * 2), 2 * PI * t]), x, y, z, c, o); },
    tube(pts, r, c, o = {}) { put(shape('u' + pts.join() + r, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), o.fine || pts.length * 5, r, o.n || 6), [pts.reduce((q, a, i) => i ? q + Math.hypot(...a.map((w, c) => w - pts[i - 1][c])) : 0, 0), 2 * PI * r]), 0, 0, 0, c, o); },
    /** Un profil plat extrudé : [[x, y], …], épaisseur d. */
    slab(pts, d, x, y, z, c, o = {}) { put(shape('e' + pts.join() + d, () => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)), x, y, z, c, o); },
    /** Une surface libre : f(u, v) → [x, y, z], n × m mailles, vue des deux côtés. */
    sheet(f, n, m, c, o = {}) {
      const g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + 0.5, p.getY(i) + 0.5)); g.computeVertexNormals();
      const L = (i, j) => Math.hypot(p.getX(i) - p.getX(j), p.getY(i) - p.getY(j), p.getZ(i) - p.getZ(j)); let lu = 0, lv = 0; const mid = floor(m / 2) * (n + 1), col = floor(n / 2); for (let i = 0; i < n; i++) lu += L(mid + i, mid + i + 1); for (let i = 0; i < m; i++) lv += L(i * (n + 1) + col, (i + 1) * (n + 1) + col);
      const a = plat(g.toNonIndexed(), [lu, lv]); a.lon = false; a.anneau = true; put(a, 0, 0, 0, c, o); const b = { ...a, p: new Float32Array(a.p.length), n: a.n.map((w) => -w), u: new Float32Array(a.u.length) }; for (let i = 0, w = 0; i < a.p.length; i += 9, w += 6) for (const [s, t] of [[0, 0], [1, 2], [2, 1]]) { for (let e = 0; e < 3; e++) { b.p[i + s * 3 + e] = a.p[i + t * 3 + e]; b.n[i + s * 3 + e] = -a.n[i + t * 3 + e]; } for (let e = 0; e < 2; e++) b.u[w + s * 2 + e] = a.u[w + t * 2 + e]; } put(b, 0, 0, 0, o.dos || c, o); },
    /** Un groupe posé quelque part, tourné. */
    at(x, y, z, ry, f, s = 1) { const was = base, sw = sc; sc *= s; base = (tourne && !fond && z > FOND ? B : was).clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); fond++; f(k); fond--; base = was; sc = sw; },
    bout: ([x, y, z]) => { const [X, Z] = bout(x, z, fond ? 0 : tourne); return [X, y, Z]; },
    get count() { return P.length / 3; },
    /** Peint la lumière et livre l'objet. lum : { sky, ground, sun, dir, lamps: [[x, y, z, couleur, portée, force]] } ; terre : hauteur du sol. */
    bake(lum, terre) {
      const { idx, keep, m: nb } = souder(P, N, K, G, X, Y, A), jour = lumiere(lum, tourne), vox = terre === undefined ? null : ombres(P, A);
      const p = new Float32Array(nb * 3), c = new Uint8Array(nb * 4), u = new Int16Array(nb * 2), L = [0, 0, 0];
      for (let i = 0; i < nb; i++) {
        const o = keep[i], j = o * 3, e = G[o], x = P[j], y = P[j + 1], z = P[j + 2]; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; u[i * 2] = max(-32767, min(32767, X[o] * 200)); u[i * 2 + 1] = max(-32767, min(32767, Y[o] * 200));
        if (e) L[0] = L[1] = L[2] = e; else jour(x, y, z, N[j], N[j + 1], N[j + 2], vox, L); for (let q = 0; q < 3; q++) c[i * 4 + q] = min(255, sqrt(max(0, K[j + q] * L[q]) / 2) * 255); c[i * 4 + 3] = A[o] & ~4;      // racine carrée : les ombres gardent leur finesse
      }
      return { p, c, u, i: idx, ...(vox ? { sol: solier(jour, vox, terre), eclaire: (x, y, z) => jour.sur(x, y, z, vox) } : {}) };
    },
  };
  return k;
}
/** Les points confondus n'en font plus qu'un : moins de mémoire, moins de travail pour la carte graphique, et la lumière ne se calcule qu'une fois. */
function souder(P, N, K, G, X, Y, A) {
  const n = A.length; let size = 1; while (size < n * 2) size *= 2; const table = new Int32Array(size).fill(-1), idx = new Uint32Array(n), keep = new Uint32Array(n), W = 8, D = new Int32Array(n * W); let m = 0;
  for (let i = 0; i < n; i++) { const j = i * 3, o = i * W; D[o] = P[j] * 2000 + (P[j] < 0 ? -0.5 : 0.5); D[o + 1] = P[j + 1] * 2000 + (P[j + 1] < 0 ? -0.5 : 0.5); D[o + 2] = P[j + 2] * 2000 + (P[j + 2] < 0 ? -0.5 : 0.5); D[o + 3] = ((N[j] * 24 + 32) | 0) * 4096 + ((N[j + 1] * 24 + 32) | 0) * 64 + ((N[j + 2] * 24 + 32) | 0); D[o + 4] = ((K[j] * 300) | 0) * 1000000 + ((K[j + 1] * 300) | 0) * 1000 + ((K[j + 2] * 300) | 0); D[o + 5] = X[i] * 200; D[o + 6] = Y[i] * 200; D[o + 7] = A[i] * 64 + ((G[i] * 20) | 0); }
  for (let i = 0; i < n; i++) {
    const o = i * W; let h = 0; for (let q = 0; q < W; q++) h = Math.imul(h ^ D[o + q], 2654435761) ^ (h >>> 15); h &= size - 1; let k;
    while ((k = table[h]) >= 0) { const j = keep[k] * W; let q = 0; while (q < W && D[j + q] === D[o + q]) q++; if (q === W) break; h = (h + 1) & (size - 1); } if (k < 0) { k = table[h] = m; keep[m++] = i; } idx[i] = k;
  }
  return { idx, keep, m };
}
// ---------------------------------------------------------------- La lumière
/** Le décor en petits cubes : de quoi savoir, vite, si quelque chose se dresse entre un point et sa lumière. */
const PAS = 0.3, X0 = -18, Y0 = -1.5, Z0 = -16, NX = 120, NY = 50, NZ = 190;
function ombres(P, A) {
  const V = new Uint8Array(NX * NY * NZ), set = (x, y, z) => { const i = floor((x - X0) / PAS), j = floor((y - Y0) / PAS), k = floor((z - Z0) / PAS); if (i >= 0 && j >= 0 && k >= 0 && i < NX && j < NY && k < NZ) V[i + NX * (j + NY * k)] = 1; };
  for (let t = 0; t < A.length; t += 3) {
    if (!(A[t] & 4)) continue; const o = t * 3, ax = P[o], ay = P[o + 1], az = P[o + 2], ux = P[o + 3] - ax, uy = P[o + 4] - ay, uz = P[o + 5] - az, vx = P[o + 6] - ax, vy = P[o + 7] - ay, vz = P[o + 8] - az; if (abs(ax) > 30 || az > 60 || az < -30) continue;
    const n = min(60, Math.ceil(max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / PAS / 0.8)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const a = i / n, b = j / n; set(ax + ux * a + vx * b, ay + uy * a + vy * b, az + uz * a + vz * b); }
  }
  /** Distance libre dans une direction, jusqu'à `far`. */
  return (x, y, z, dx, dy, dz, far, from = 0.3) => { for (let t = from; t < far; t += PAS) { const i = floor((x + dx * t - X0) / PAS), j = floor((y + dy * t - Y0) / PAS), k = floor((z + dz * t - Z0) / PAS); if (j >= NY || i < 0 || k < 0 || i >= NX || k >= NZ || j < 0) return far; if (V[i + NX * (j + NY * k)]) return t; } return far; };
}
const ETOILE = (() => { const l = []; for (let i = 0; i < 11; i++) { const h = sqrt(1 - (i + 0.5) / 11), a = i * 2.39996; l.push([sqrt(1 - h * h) * cos(a), sqrt(1 - h * h) * sin(a), h]); } return l; })();
function lumiere(lum, tourne) {
  const sky = hex(lum.sky), gr = hex(lum.ground), sun = hex(lum.sun || '#000'), d = lum.dir || [0, 1, 0], l = Math.hypot(...d), [sx, sy, sz] = d.map((q) => q / l), lamps = (lum.lamps || []).map(([x, y, z, c, r, f = 1]) => { const [X, Z] = bout(x, z, tourne); return [X, y, Z, ...hex(c).map((q) => q * f), 1 / (r * r), r * r * 9]; });
  const soleil = (x, y, z, a, b, c, vox) => { let q = 0; for (const [u, v] of [[0, 0.02], [0.05, -0.03], [-0.05, 0]]) q += vox(x + a * 0.46, y + b * 0.46, z + c * 0.46, sx + u, sy + v, sz - u, 18) >= 18; return q / 3; };
  const creux = (x, y, z, a, b, c, vox) => { let tx = b, ty = -a, tz = 0, q = Math.hypot(tx, ty); if (q < 0.1) { tx = 1; ty = 0; tz = 0; const g = a; tx -= g * a; ty -= g * b; tz -= g * c; q = Math.hypot(tx, ty, tz); } tx /= q; ty /= q; tz /= q; const wx = b * tz - c * ty, wy = c * tx - a * tz, wz = a * ty - b * tx; let o = 0; for (const [u, v, h] of ETOILE) o += min(1, vox(x + a * 0.46, y + b * 0.46, z + c * 0.46, tx * u + wx * v + a * h, ty * u + wy * v + b * h, tz * u + wz * v + c * h, 3, 0.15) / 3); return o / 11; };
  const jour = (x, y, z, a, b, c, vox, out) => {
    const h = b * 0.5 + 0.5, dd = a * sx + b * sy + c * sz, ao = (0.66 + 0.34 * min(1, max(0, y) / 1.1)) * (vox ? 0.26 + 0.86 * creux(x, y, z, a, b, c, vox) : 1), s = dd <= 0 ? 0 : dd * (vox ? soleil(x, y, z, a, b, c, vox) : 1);
    for (let q = 0; q < 3; q++) out[q] = (gr[q] + (sky[q] - gr[q]) * h) * ao + sun[q] * s;
    for (const [lx, ly, lz, r, g, bl, q, far] of lamps) { const X = lx - x, Y = ly - y, Z = lz - z, D = X * X + Y * Y + Z * Z; if (D > far) continue; const l = sqrt(D) || 1; let w = max(0, 0.25 + 0.75 * (X * a + Y * b + Z * c) / l) / (1 + D * q * 3) * (1 - D / far); if (vox && w > 0.02 && l > 1) { const L = l - 0.7; if (vox(x + a * 0.46, y + b * 0.46, z + c * 0.46, X / l, Y / l, Z / l, L) < L) w *= 0.16; } out[0] += r * w; out[1] += g * w; out[2] += bl * w; }
  };
  /** Pour quelqu'un debout ici : la lumière des lampes, d'où elle vient, le soleil, et combien de ciel il voit. */
  jour.sur = (x, y, z, vox) => { const o = [0, 0, 0, 0, 0, 0, 0, 0]; let W = 0; y += 1.5; for (const [lx, ly, lz, r, g, bl, q, far] of lamps) { const X = lx - x, Y = ly - y, Z = lz - z, D = X * X + Y * Y + Z * Z; if (D > far) continue; const l = sqrt(D) || 1; let w = 1 / (1 + D * q * 3) * (1 - D / far); if (l > 1.2 && vox(x, y, z, X / l, Y / l, Z / l, l - 0.8) < l - 0.8) w *= 0.2; o[0] += r * w; o[1] += g * w; o[2] += bl * w; W += w; o[4] += X / l * w; o[5] += Y / l * w; o[6] += Z / l * w; } if (W) { const q = Math.hypot(o[4], o[5], o[6]) || 1; o[4] /= q; o[5] /= q; o[6] /= q; } o[3] = vox(x, y, z, sx, sy, sz, 18, 0.5) >= 18 ? 1 : 0; o[7] = creux(x, y - 0.4, z, 0, 1, 0, vox); return o; };
  jour.sol = (x, y, z, vox) => { const o = [0, 0, 0, 0], s = sy > 0 ? sy * soleil(x, y, z, 0, 1, 0, vox) : 0; for (let q = 0; q < 3; q++) o[q] = sun[q] * s * 0.6; for (const [lx, ly, lz, r, g, bl, q, far] of lamps) { const X = lx - x, Y = ly - y, Z = lz - z, D = X * X + Y * Y + Z * Z; if (D > far * 1.4) continue; const l = sqrt(D) || 1; let w = 1 / (1 + D * q * 3); if (vox(x, y + 0.46, z, X / l, (Y - 0.46) / l, Z / l, l - 0.9) < l - 0.9) w *= 0.12; o[0] += r * w; o[1] += g * w; o[2] += bl * w; } o[3] = creux(x, y, z, 0, 1, 0, vox); return o; };
  return jour;
}
/** Le sol reçoit la même lumière : une petite carte, vue du ciel. */
export const CARTE = { x: -16, z: -14, w: 32, d: 48, nx: 144, nz: 216 };
function solier(jour, vox, y) { const { x, z, w, d, nx, nz } = CARTE, o = new Uint8Array(nx * nz * 4); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const l = jour.sol(x + (i + 0.5) / nx * w, y, z + (j + 0.5) / nz * d, vox), q = (i + nx * j) * 4; for (let c = 0; c < 3; c++) o[q + c] = min(255, sqrt(l[c] / 2) * 255); o[q + 3] = l[3] * 255; } return o; }
/** Une tache d'ombre sous des pieds. */
export function tache(o, X, Z, r, k) { const { x, z, w, d, nx, nz } = CARTE, ci = (X - x) / w * nx - 0.5, cj = (Z - z) / d * nz - 0.5, R = r / w * nx * 1.6; for (let j = Math.ceil(cj - R); j <= cj + R; j++) for (let i = Math.ceil(ci - R); i <= ci + R; i++) { if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const q = Math.hypot(i - ci, j - cj) / R; if (q >= 1) continue; const f = 1 - k * (1 - q * q) ** 1.2, a = (i + nx * j) * 4; o[a + 3] *= f; for (let c = 0; c < 3; c++) o[a + c] *= sqrt(f); } }
/** Le décor peint, posé dans la scène. */
/** Le décor en quartiers (douze directions, près ou loin) : la carte ne reçoit que ceux que l'on regarde. Range `i` sur place, rend [début, nombre, centre, rayon]. */
export function quartiers({ p, i }) {
  const n = i.length / 3, cle = new Uint8Array(n), nb = new Uint32Array(24), N = 12; for (let t = 0; t < n; t++) { const a = i[t * 3] * 3, b = i[t * 3 + 1] * 3, d = i[t * 3 + 2] * 3, x = (p[a] + p[b] + p[d]) / 3 - 1, z = (p[a + 2] + p[b + 2] + p[d + 2]) / 3 - 1; const s = min(N - 1, floor((Math.atan2(x, z) / (2 * PI) + 0.5) * N)) + (x * x + z * z > 340 ? N : 0); cle[t] = s; nb[s]++; }
  const de = new Uint32Array(24); for (let s = 1; s < 24; s++) de[s] = de[s - 1] + nb[s - 1]; const w = de.slice(), o = new i.constructor(i.length), box = Array.from({ length: 24 }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
  for (let t = 0; t < n; t++) { const s = cle[t], q = w[s]++ * 3, B = box[s]; for (let e = 0; e < 3; e++) { const v = o[q + e] = i[t * 3 + e]; for (let k = 0; k < 3; k++) { const y = p[v * 3 + k]; if (y < B[k]) B[k] = y; if (y > B[k + 3]) B[k + 3] = y; } } } i.set(o);
  return box.flatMap((B, s) => nb[s] ? [[de[s] * 3, nb[s] * 3, [0, 1, 2].map((k) => (B[k] + B[k + 3]) / 2), Math.hypot(B[3] - B[0], B[4] - B[1], B[5] - B[2]) / 2]] : []);
}
export function pose(root, { p, c, u: uv, i, parts }, nue) {
  const I = new THREE.BufferAttribute(i, 1), A = [new THREE.BufferAttribute(p, 3), new THREE.BufferAttribute(c, 4, true), new THREE.BufferAttribute(uv, 2)], u = { value: 1 }, m = matiere(u, nue);
  for (const [a, n, q, r] of parts) { const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', A[0]); g.setAttribute('teint', A[1]); g.setAttribute('mes', A[2]); g.setDrawRange(a, n); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...q), r); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; root.add(o); } return u;
}
/** Ce qui s'éloigne de la piste entre dans la pénombre, à la couleur de la nuit du lieu ; ce qui est éclairé, lui, le reste. */
export const loin = { value: new THREE.Color('#fff') };
export const OMBRE = 'float ombre(vec3 w){ float d = length(vec2(max(0.,abs(w.x)-1.6), max(0.,abs(w.z)-6.))); return max(smoothstep(2.6,15.,d), .75*smoothstep(2.6,8.5,w.y)); }';
/** La matière sur la lumière : la teinte varie, et le relief accroche le jour par le haut. */
export function matiere(u, nue) {
  const m = new THREE.MeshBasicMaterial(); m.onBeforeCompile = (s) => { s.uniforms.uJour = u; Object.assign(s.uniforms, eclat); if (!nue) s.uniforms.uPile = pile; s.uniforms.uLoin = loin;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 teint;attribute vec2 mes;varying vec3 vT;varying vec4 vM;varying float vO,vE;varying vec3 vW;' + ECLAT + ECLAT_LAMPES + OMBRE).replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = teint.rgb*teint.rgb*2.; float code = floor(teint.a*255.+.5), nu = step(7.5, mod(code,16.)); vM = vec4(mes/200., floor(code/16.), 1.-nu); vW = (modelMatrix*vec4(position,1.)).xyz; vO = ombre(vW); vE = uEk.x > .002 ? ecLampes(vW) : 0.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;varying vec4 vM;varying float vO,vE;varying vec3 vW;uniform float uJour;uniform vec3 uLoin;' + ECLAT + (nue ? 'float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}' : 'uniform highp sampler2DArray uPile;'))
      .replace('#include <color_fragment>', (nue ? 'float ly = floor(vM.z+.5), k = step(.5,vM.w), t = 1.; if (ly > 1.5 && ly < 3.5) { vec2 w = vM.xy*vec2(3.,5.); w.x += mod(floor(w.y),2.)*.5; vec2 f = fract(w); t = (.7+.5*hs(floor(w)))*(.86+.28*ns(w*7.))*(.42+.58*smoothstep(.01,.09,min(min(f.x,1.-f.x)*1.4,min(f.y,1.-f.y)))); } else if (ly < 1.5 && ly > .5 || ly > 10.5 && ly < 11.5) t = .74+.34*ns(vM.xy*vec2(3.,34.))+.2*ns(vM.xy*vec2(1.5,7.)); else if (ly > 3.5 && ly < 4.5) t = .8+.4*ns(vM.xy*22.); vec3 q = vT*mix(1., t, k);' : 'float ly = floor(vM.z+.5); vec2 a = texture(uPile, vec3(vM.xy, ly)).rg; float b = texture(uPile, vec3(vM.xy+vec2(.0035,.0075), ly)).g, k = step(.5, vM.w); vec3 q = vT*mix(1., clamp((.38+1.24*a.r)*(1.+2.3*(a.g-b)), .12, 2.1), k);') + ' q *= mix(mix(vec3(1.), uLoin, vO), vec3(1.), smoothstep(.55,1.35,max(vT.r,max(vT.g,vT.b)))); if (uEk.x > .002) { vec3 N = normalize(cross(dFdx(vW),dFdy(vW))), L = normalize(vec3(clamp(vW.x,-1.1,1.1),.1,clamp(vW.z,-7.2,7.2))-vW), al = q/(.35+max(q.r,max(q.g,q.b))); al = mix(vec3(dot(al,vec3(.4,.4,.2))), al, .55);float pi = ecPiste(vW)*(.55+.45*dot(N,L)); q = allume(q, vE*1.5+pi)*uJour*(1.-.3*uEk.x) + al*uEc*uEk.x*(pi*.55+vE*.3); } else q *= uJour; diffuseColor.rgb = q;'); };
  m.customProgramCacheKey = () => 'maquette' + !!nue; return m;
}

/** Le ciel : une toile tout autour. paint(x, W, H, az) ; az(degrés) donne l'abscisse : 0 au bout de la piste, 90 à droite de la scène, H est l'horizon. */
export function dome(root, paint, w = 1536) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = w, H = c.height = w * 0.28, seam = 180; const az = (d) => ((((d + seam) % 360) + 360) % 360) / 360 * W; paint(x, W, H, az);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.SphereGeometry(62, 48, 18, 0, PI * 2, 0, PI * 0.53), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.y = -4; m.rotation.y = -PI / 2; m.renderOrder = -5; m.matrixAutoUpdate = false; m.updateMatrix(); root.add(m); return m;
}
export const fade = (x, W, H, stops) => { const g = x.createLinearGradient(0, 0, 0, H); stops.forEach(([t, c]) => g.addColorStop(t, c)); x.fillStyle = g; x.fillRect(0, 0, W, H); };
export const glowAt = (x, X, Y, r, c, k = 1) => { x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(${c},${k})`); g.addColorStop(0.3, `rgba(${c},${0.35 * k})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); x.restore(); };
export function starry(x, W, H, n, r = rng(5)) { for (let i = 0; i < n; i++) { const a = r() ** 3, s = 0.7 + a * 1.7; x.fillStyle = `rgba(225,232,255,${0.2 + 0.8 * a})`; x.fillRect(r() * W, r() * H * 0.85, s, s); } }
/** Une crête : montagnes ou forêt, de bout en bout. */
export function ridge(x, W, H, base, amp, c, s = 3, sharp = 1) { const f = (u) => { let y = 0; for (let i = 1; i < 6; i++) y += abs(sin(u * PI * i * (sharp > 1 ? 3 : 2) + s * i * 1.7)) / i; return y / 1.9; }; x.fillStyle = c; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 3) { const u = i / W; x.lineTo(i, H - base - amp * f(u) ** sharp); } x.lineTo(W, H); x.fill(); }
export function moon(x, X, Y, r, c = '#f4efdf', halo = '190,210,255') { glowAt(x, X, Y, r * 9, halo, 0.55); x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.fillStyle = 'rgba(150,155,175,.35)'; for (const [a, b, q] of [[-0.3, -0.2, 0.25], [0.3, 0.25, 0.2], [0.05, -0.45, 0.14]]) { x.beginPath(); x.arc(X + a * r, Y + b * r, q * r, 0, 7); x.fill(); } }
/** Des nuages qui ont du volume : le jour en éclaire le dessus. n : combien ; c : leur couleur ; entre y0 et y1 (1 : l'horizon). */
export function clouds(x, W, H, n, c, r = null, y0 = 0.35, y1 = 0.8) {
  const w = 512, h = 144, k = document.createElement('canvas'), q = k.getContext('2d'); k.width = w; k.height = h; const im = q.createImageData(w, h), D = im.data, col = c.split(',').map(Number), graine = n * 13 + ((y0 * 100) | 0);
  const hs = (i, j) => { let v = Math.imul(i + graine, 374761393) ^ Math.imul(j + 7, 668265263); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; }, ns = (u, v, p) => { const i = floor(u), j = floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const I = ((i % p) + p) % p, K = (I + 1) % p, A = hs(I, j), B = hs(K, j), Z = hs(I, j + 1), E = hs(K, j + 1); return A + (B - A) * a + (Z - A) * b + (A - B - Z + E) * a * b; };
  const d = new Float32Array(w * h), seuil = 0.66 - 0.006 * min(40, n); for (let j = 0; j < h; j++) { const v = j / h, bande = min(1, max(0, (v - y0) / 0.16)) * min(1, max(0, (y1 + 0.04 - v) / 0.12)); if (!bande) continue; const e = 5 + 16 * v * v; for (let i = 0; i < w; i++) { const u = i / w; let s = 0, a = 0.5, p = 9; for (let o = 0; o < 5; o++) { s += a * ns(u * p, v * e * (1 << o) * 0.8 + o * 9, p); p *= 2; a *= 0.5; } d[i + w * j] = (s / 0.97 - seuil - 0.22 * (1 - bande)) * 5; } }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + w * j, a = min(1, max(0, d[o])); if (!a) continue; const up = max(0, d[max(0, o - w * 4)]), l = min(1.25, max(0.62, 0.86 + 0.42 * (a - min(1.6, up)) + 0.1 * (1 - a))); for (let z = 0; z < 3; z++) D[o * 4 + z] = min(255, col[z] * l); D[o * 4 + 3] = 255 * a * a * (3 - 2 * a) * 0.82; }
  q.putImageData(im, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(k, 0, 0, W, H);
}

/** Poussière du lieu : pétales, neige, braises, lucioles… La carte graphique les fait vivre toute seule. */
export function motes(root, { n = 160, size = 0.08, color = '#fff', color2, box = [16, 7, 22], at = [0, 0, 3], fall = 0.5, sway = 0.6, wind = [0, 0], blink = 0, add = true, shape: s = 'rond' }) {
  const r = rng(21), p = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { p[i] = r(); q[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 3)); const u = { t: { value: 0 }, c: { value: new THREE.Color(color) }, d: { value: new THREE.Color(color2 || color) }, H: { value: 800 } };
  const f = (v) => v.toFixed(3), m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `uniform float t,H;attribute vec3 q;varying float a,h,o;void main(){vec3 b=vec3(${box.map(f)});vec3 w=position*b;w.y-=t*${f(fall)}*(.6+.8*q.x);w.x+=t*${f(wind[0])}*(.7+.6*q.y);w.z+=t*${f(wind[1])}*(.7+.6*q.y);w.x+=sin(t*(.6+q.y)+q.z*40.)*${f(sway)};w.z+=cos(t*(.5+q.z)+q.x*40.)*${f(sway)}*.7;w=mod(w,b);float e=w.y/b.y;a=smoothstep(0.,.1,e)*smoothstep(1.,.8,e)*${blink ? `(.5+.5*sin(t*(1.+2.*q.x)*${f(blink)}+q.y*60.))` : '1.'};h=q.x;o=t*(1.+q.z*2.)+q.y*30.;
      vec4 v=viewMatrix*vec4(w-vec3(b.x*.5,0.,b.z*.5)+vec3(${at.map(f)}),1.);a*=smoothstep(1.,3.2,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=${f(size)}*(.5+q.y)*H/-v.z;}`,
    fragmentShader: `uniform vec3 c,d;varying float a,h,o;void main(){vec2 p=gl_PointCoord*2.-1.;${s === 'petale' ? 'float k=o;p=mat2(cos(k),sin(k),-sin(k),cos(k))*p;p.x/=.35+.4*abs(sin(o*.7));float l=length(p*vec2(1.6,1.));if(l>1.)discard;gl_FragColor=vec4(mix(c,d,h),a);' : 'float l=length(p);if(l>1.)discard;gl_FragColor=vec4(mix(c,d,h),a*pow(1.-l,1.6));'}\n#include <colorspace_fragment>\n}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; root.add(o); return (t, H) => { u.t.value = t; u.H.value = H; };
}

/** L'eau : une nappe sombre, des rides, et la lumière du ciel qui s'y brise. */
export function water(root, w, d, x, y, z, { deep = '#06121f', sky = '#2a4a78', light = '#ffe9c0', from = [0.3, 0.25, 1], scale = 1, amp = 0.5, power = 90, lamps = [] }) {
  const u = { t: { value: 0 }, a: { value: new THREE.Color(deep) }, b: { value: new THREE.Color(sky) }, c: { value: new THREE.Color(light) }, s: { value: new THREE.Vector3(...from).normalize() } }, f = (v) => v.toFixed(3), L = lamps.slice(0, 5);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float t;uniform vec3 a,b,c,s;varying vec3 p;vec2 W(vec2 q){vec2 r=vec2(0.);float px=length(fwidth(q)),k=${f(scale)};for(int i=0;i<4;i++){float n=float(i);vec2 d=vec2(cos(n*2.1+.4),sin(n*2.1+.4));float h=dot(q,d)*k+t*(.7+.35*n);r+=d*cos(h)*k*.11*(1.-smoothstep(.35,1.5,px*k));k*=1.9;}return r;}
      void main(){vec3 e=normalize(cameraPosition-p);float far=length(cameraPosition-p);vec2 g=W(p.xz)*${f(amp)}*(.12+.88*exp(-far*.06));vec3 n=normalize(vec3(-g.x,1.,-g.y));float fr=pow(1.-max(0.,dot(n,e)),4.);vec3 r=reflect(-e,n);float sp=pow(max(0.,dot(normalize(r*vec3(1.,.7,1.)),s)),${f(power)});vec3 o=mix(a,b,clamp(fr*1.1+.05,0.,1.))+c*sp*1.6;
      ${L.map(([lx, ly, lz, q, k]) => { const [R, V, B] = hex(q); return `{vec3 l=vec3(${f(lx)},${f(ly)},${f(lz)})-p;o+=vec3(${f(R)},${f(V)},${f(B)})*pow(max(0.,dot(r,normalize(l*vec3(1.,.6,1.)))),26.)*${f(k)}/(1.+dot(l,l)*.02);}`; }).join('')}
      gl_FragColor=vec4(o,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.position.set(x, y, z); m.matrixAutoUpdate = false; m.updateMatrix(); root.add(m); return (t) => { u.t.value = t; };
}
