import * as THREE from 'three';

// Sculpture : on additionne des volumes en les fondant (champ de distance), puis on en tire une peau lisse.
const { sqrt, min, max, abs, exp, ceil, floor } = Math;
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

/** Membre : rayon r1 -> r2, avec un muscle (bulge) à hauteur `at`. */
export function limb(a, b, r1, r2 = r1, bulge = 0, at = 0.4) {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, dd = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az; let t = (px * dx + py * dy + pz * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const X = px - dx * t, Y = py - dy * t, Z = pz - dz * t, d = sqrt(X * X + Y * Y + Z * Z) - r1 - (r2 - r1) * t * t * (3 - 2 * t);
    return bulge ? d - bulge * exp((t - at) * (at - t) / 0.045) : d;
  };
}
export function ball([cx, cy, cz], rx, ry = rx, rz = rx) {
  return (x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    const X = x / rx, Y = y / ry, Z = z / rz, U = X / rx, W = Y / ry, T = Z / rz, a = sqrt(X * X + Y * Y + Z * Z), b = sqrt(U * U + W * W + T * T);
    return b < 1e-9 ? -min(rx, ry, rz) : a * (a - 1) / b;
  };
}
/** Fond une liste de [volume, douceur du raccord]. */
export const melt = (parts) => {
  const F = parts.map((p) => p[0]), K = parts.map((p) => p[1]), n = F.length;
  return (x, y, z) => { let d = 1e3; for (let i = 0; i < n; i++) { const b = F[i](x, y, z), k = K[i], h = k - (d > b ? d - b : b - d); if (b < d) d = b; if (h > 0) d -= h * h / k * 0.25; } return d; };
};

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
  // Le maillage se détend avant d'être plaqué sur la forme : les ourlets et les arêtes filent droit, sans crans
  { const N = p.length / 3, sum = new Float32Array(p.length), cnt = new Uint8Array(N);
    for (let r = 0; r < 2; r++) { sum.fill(0); cnt.fill(0);
      for (let i = 0; i < idx.length; i += 3) for (let c = 0; c < 3; c++) { const a = idx[i + c], b = idx[i + (c + 1) % 3]; sum[a * 3] += p[b * 3]; sum[a * 3 + 1] += p[b * 3 + 1]; sum[a * 3 + 2] += p[b * 3 + 2]; cnt[a]++; }
      for (let i = 0; i < N; i++) if (cnt[i] > 2) for (let c = 0; c < 3; c++) p[i * 3 + c] += (sum[i * 3 + c] / cnt[i] - p[i * 3 + c]) * 0.6; } }
  for (let i = 0; i < p.length; i += 3) {
    let x = p[i], y = p[i + 1], z = p[i + 2], v = f(x, y, z);
    if (abs(v) > h * 0.03) {                                // la pente change à peine d'un pas à l'autre : on ne la mesure qu'une fois
      const t = 0.0012, a = f(x + t, y - t, z - t), b = f(x - t, y - t, z + t), c = f(x - t, y + t, z - t), d = f(x + t, y + t, z + t), X = a - b - c + d, Y = c + d - a - b, Z = b + d - a - c, l = sqrt(X * X + Y * Y + Z * Z) || 1, g = max(0.35, l / (4 * t)) * l;
      for (let r = 0; r < 3 && abs(v) > h * 0.03; r++) { const q = max(-h, min(h, v / g * l)) * 0.95 / l; x -= X * q; y -= Y * q; z -= Z * q; v = r < 2 ? f(x, y, z) : 0; }
      p[i] = x; p[i + 1] = y; p[i + 2] = z;
    }
    const X = f(x + e, y, z) - f(x - e, y, z), Y = f(x, y + e, z) - f(x, y - e, z), Z = f(x, y, z + e) - f(x, y, z - e), l = sqrt(X * X + Y * Y + Z * Z) || 1; nrm[i] = X / l; nrm[i + 1] = Y / l; nrm[i + 2] = Z / l;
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
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = n.getX(i), Y = n.getY(i), Z = n.getZ(i), o = 0.6 * max(0, min(1, 1 - field(x + X * 0.02, y + Y * 0.02, z + Z * 0.02) / 0.02)) + 0.55 * max(0, min(1, 1 - field(x + X * 0.08, y + Y * 0.08, z + Z * 0.08) / 0.08));
    const a = max(0.3, 1 - o * k); c[i * 3] = a ** 0.85; c[i * 3 + 1] = a; c[i * 3 + 2] = a ** 0.95;      // une ombre chaude, jamais grise
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}

/** `level(y)` : partage bassin / ventre / cage selon la seule hauteur, pour que toutes les couches du buste bougent d'un bloc.
 *  Attache chaque point aux os voisins. bones : { nom: [[a, b], …] }, dans l'ordre du squelette. */
export function weigh(geo, order, segs, hold, level) {
  const p = geo.attributes.position, I = new Uint16Array(p.count * 4), W = new Float32Array(p.count * 4), names = Object.keys(segs);
  const n = names.length, O = names.map((q) => order.indexOf(q)), lines = names.map((q) => segs[q].map(([a, b]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return [...a, ...d, d[0] * d[0] + d[1] * d[1] + d[2] * d[2]]; })), w = new Float64Array(n), first = level && level(0).map(([, q]) => names.indexOf(q)).filter((q) => q >= 0);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    for (let j = 0; j < n; j++) {
      let d = 81; for (const l of lines[j]) { const X = x - l[0], Y = y - l[1], Z = z - l[2]; let t = (X * l[3] + Y * l[4] + Z * l[5]) / l[6]; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = X - l[3] * t, b = Y - l[4] * t, c = Z - l[5] * t, q = a * a + b * b + c * c; if (q < d) d = q; }
      w[j] = (sqrt(d) + 0.012) ** -7; if (hold) w[j] *= hold(names[j], x, y, z);
    }
    if (level) { let t = 0; for (const j of first) t += w[j]; for (const [v, q] of level(y)) { const j = names.indexOf(q); if (j >= 0) w[j] = v * t; } }
    let sum = 0; for (let k = 0; k < 4 && k < n; k++) { let m = 0; for (let j = 1; j < n; j++) if (w[j] > w[m]) m = j; I[i * 4 + k] = O[m]; W[i * 4 + k] = w[m]; sum += w[m]; w[m] = -1; }
    for (let k = 0; k < 4 && k < n; k++) W[i * 4 + k] /= sum;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  return geo;
}
