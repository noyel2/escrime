import * as THREE from 'three';

// Sculpture : on additionne des volumes en les fondant (champ de distance), puis on en tire une peau lisse.
const { sqrt, min, max, abs, exp, ceil, floor } = Math;
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

/** Membre : rayon r1 -> r2, avec un muscle (bulge) à hauteur `at`. */
export function limb(a, b, r1, r2 = r1, bulge = 0, at = 0.4) {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, dd = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, t = max(0, min(1, (px * dx + py * dy + pz * dz) / dd));
    const X = px - dx * t, Y = py - dy * t, Z = pz - dz * t, s = t * t * (3 - 2 * t);
    return sqrt(X * X + Y * Y + Z * Z) - (r1 + (r2 - r1) * s) - (bulge ? bulge * exp(-((t - at) ** 2) / 0.045) : 0);
  };
}
export function ball([cx, cy, cz], rx, ry = rx, rz = rx) {
  return (x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    const a = sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2), b = sqrt((x / rx / rx) ** 2 + (y / ry / ry) ** 2 + (z / rz / rz) ** 2);
    return b < 1e-9 ? -min(rx, ry, rz) : a * (a - 1) / b;
  };
}
/** Fond une liste de [volume, douceur du raccord]. */
export const melt = (parts) => (x, y, z) => { let d = 1e3; for (const [f, k] of parts) d = smin(d, f(x, y, z), k); return d; };

/** Peau du volume : « surface nets », puis projection exacte et normales du champ. */
export function skin(f, lo, hi, h) {
  const B = 4, nx = ceil((hi[0] - lo[0]) / h / B) * B + 1, ny = ceil((hi[1] - lo[1]) / h / B) * B + 1, nz = ceil((hi[2] - lo[2]) / h / B) * B + 1;
  const F = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), reach = h * B * 1.5;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = abs(d) > reach;
    for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++) F[id(a, b, c)] = far ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
  }
  const pos = [], map = new Int32Array(nx * ny * nz).fill(-1), idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { g[c] = F[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (g[c] < 0) m |= 1 << c; }
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    map[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(map[id(i, j - 1, k - 1)], map[id(i, j, k - 1)], map[id(i, j - 1, k)], map[id(i, j, k)], !s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(map[id(i - 1, j, k - 1)], map[id(i, j, k - 1)], map[id(i - 1, j, k)], map[id(i, j, k)], s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(map[id(i - 1, j - 1, k)], map[id(i, j - 1, k)], map[id(i - 1, j, k)], map[id(i, j, k)], !s);
  }
  const p = new Float32Array(pos), nrm = new Float32Array(p.length), e = 0.003;
  for (let i = 0; i < p.length; i += 3) for (let r = 0; r < 4; r++) {
    const x = p[i], y = p[i + 1], z = p[i + 2]; if (r && r < 3 && abs(f(x, y, z)) < h * 0.03) { r = 2; continue; }   // déjà posé : on passe à la normale
    const X = f(x + e, y, z) - f(x - e, y, z), Y = f(x, y + e, z) - f(x, y - e, z), Z = f(x, y, z + e) - f(x, y, z - e), l = sqrt(X * X + Y * Y + Z * Z) || 1;
    if (r < 3) { const d = max(-h, min(h, f(x, y, z) / max(0.35, l / (2 * e)))) * 0.95; p[i] -= X / l * d; p[i + 1] -= Y / l * d; p[i + 2] -= Z / l * d; }
    else { nrm[i] = X / l; nrm[i + 1] = Y / l; nrm[i + 2] = Z / l; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setIndex(idx);
  return geo;
}

/** Vêtement taillé : largeur, profondeur et avancée à chaque hauteur [y, w, d, z], section entre l'ovale et le carré. */
export function tailor(rows, n = 2.4) {
  const lo = rows[0][0], hi = rows.at(-1)[0], N = 160, T = [1, 2, 3].map((c) => { const q = new THREE.SplineCurve(rows.map((r) => new THREE.Vector2(r[0], r[c]))), t = new Float32Array(N + 1); const pts = q.getPoints(900); let j = 0; for (let i = 0; i <= N; i++) { const y = lo + (hi - lo) * i / N; while (j < pts.length - 2 && pts[j + 1].x < y) j++; const a = pts[j], b = pts[j + 1]; t[i] = a.y + (b.y - a.y) * max(0, min(1, (y - a.x) / (b.x - a.x || 1))); } return t; });
  return (x, y, z) => {
    const u = max(0, min(N - 1e-3, (y - lo) / (hi - lo) * N)), i = floor(u), k = u - i, at = (t) => t[i] + (t[i + 1] - t[i]) * k, w = at(T[0]), d = at(T[1]); z -= at(T[2]); x = abs(x); z = abs(z);
    const a = (x / w) ** n, b = (z / d) ** n, s = a + b; if (s < 1e-6) return -min(w, d);
    const f = s ** (1 / n), g = f / s, gx = x > 1e-6 ? a / x * g : 0, gz = z > 1e-6 ? b / z * g : 0, r = max(-min(w, d), (f - 1) / (sqrt(gx * gx + gz * gz) || 1));
    return smax(r, max(lo - y, y - hi), 0.012);
  };
}
/** Ombres de contact : là où un autre vêtement est tout près, la matière s'assombrit. */
export function shade(geo, field, k = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let o = 0; for (const [d, w] of [[0.02, 0.6], [0.08, 0.55]]) o += w * max(0, min(1, 1 - field(p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d) / d));
    const a = max(0.3, 1 - o * k); c[i * 3] = a ** 0.85; c[i * 3 + 1] = a; c[i * 3 + 2] = a ** 0.95;      // une ombre chaude, jamais grise
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}

/** `level(y)` : partage bassin / ventre / cage selon la seule hauteur, pour que toutes les couches du buste bougent d'un bloc.
 *  Attache chaque point aux os voisins. bones : { nom: [[a, b], …] }, dans l'ordre du squelette. */
export function weigh(geo, order, segs, hold, level) {
  const p = geo.attributes.position, I = new Uint16Array(p.count * 4), W = new Float32Array(p.count * 4), names = Object.keys(segs);
  const dist = (x, y, z, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return sqrt((x - a[0] - dx * t) ** 2 + (y - a[1] - dy * t) ** 2 + (z - a[2] - dz * t) ** 2); };
  for (let i = 0; i < p.count; i++) {
    const w = names.map((n) => { let d = 9; for (const s of segs[n]) d = min(d, dist(p.getX(i), p.getY(i), p.getZ(i), s)); return [order.indexOf(n), (d + 0.012) ** -7 * (hold ? hold(n, p.getX(i), p.getY(i), p.getZ(i)) : 1)]; }); if (level) { let t = 0; for (const [, k] of level(0)) { const j = names.indexOf(k); if (j >= 0) { t += w[j][1]; } } for (const [v, k] of level(p.getY(i))) { const j = names.indexOf(k); if (j >= 0) w[j][1] = v * t; } }
    w.sort((a, b) => b[1] - a[1]);
    const sum = w.slice(0, 4).reduce((s, x) => s + x[1], 0);
    w.length = Math.min(4, w.length); w.forEach(([b, v], k) => { I[i * 4 + k] = b; W[i * 4 + k] = v / sum; });
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  return geo;
}
