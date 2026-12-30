import * as THREE from 'three';
import { cloth } from './shapes.js';

// Capes et basques : une étoffe qui vit pour de bon. Quelques dizaines de points tirés par la pesanteur, retenus par le corps, puis lissés à l'affichage.
const { sin, cos, PI, max, min, sqrt, abs } = Math, STEP = 1 / 100;
const A = new THREE.Matrix4(), B = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), SIDES = [[6, 7, 11], [8, 9, 12]];

/** Lissage d'une ligne de n points en m : poids de Catmull-Rom, préparés une fois pour toutes. */
function curve(n, m) { const l = []; for (let i = 0; i < m; i++) { const t = i / (m - 1) * (n - 1), a = min(n - 2, Math.floor(t)), f = t - a, q = [-0.5 * f + f * f - 0.5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, 0.5 * f + 2 * f * f - 1.5 * f ** 3, -0.5 * f * f + 0.5 * f ** 3]; l.push(q.map((k, j) => [max(0, min(n - 1, a + j - 1)), k])); } const I = new Int32Array(m * 4), K = new Float32Array(m * 4); l.forEach((q, i) => q.forEach(([a, k], j) => { I[i * 4 + j] = a; K[i * 4 + j] = k; })); return [I, K]; }

/** Le vent du lieu, le long de la piste : sur le toit d'un train, il plaque tout vers l'arrière. */
export const vent = { k: 0 };
export class Etoffe {
  /** f : le tireur. o : { kind: 'cape' | 'jupe', len, wide, flare, gap, color, lining, trim, paint, folds, soft } */
  constructor(f, o) {
    const j = o.kind === 'jupe', b = f.o.build, n = this.n = j ? 17 : 9, m = this.m = j ? 6 : 9, N = this.N = j ? 65 : 33, M = this.M = j ? 13 : 25; Object.assign(this, { f, o, j, acc: 0, last: null, t: 0 });
    this.x = new Float32Array(n * m * 3); this.p = new Float32Array(n * m * 3); this.g = new Float32Array(n * m * 3); this.rest = new Float32Array(n * m * 3); this.fresh = true;
    this.robe = j ? null : (f.o.etoffes || []).find((q) => q.kind === 'jupe' && !q.tablier && ((q.len ?? 0.36) > 0.55 || o.robe) && (o.len ?? 1) > 0.9) || null;
    const y = (k) => b.leg + b.tor * k, len = o.len ?? (j ? 0.36 : 1.0), H = (m - 1), wide = o.wide ?? 1, gap = o.gap ?? 0.35, flare = o.flare ?? 0.22; this.h = len / H;
    // La forme de repos, dans la pose de repos du corps : ce vers quoi l'étoffe revient
    for (let r = 0; r < m; r++) for (let i = 0; i < n; i++) {
      const u = i / (n - 1) * 2 - 1, q = r / H, k = (r * n + i) * 3;
      if (j) { const a = o.tablier ? u * o.tablier : PI + u * (PI - gap * (o.ceinture ? min(1, 0.06 + 1.1 * q) : 1)), e = 1.06 + flare * q * len / 0.2, X = b.hw * 1.1 + 0.022, Z = b.hd * 1.12 + 0.022; const yy = y(o.top ?? 0.06) - q * len; if (o.ceinture && f.tour) { const c = f.tour(a, y(o.top ?? 0.06)) + 0.003, t = min(1, q * 2.2), l = 1 - (1 - t) ** 2; this.rest.set([sin(a) * (c + (X * e - c) * l), yy, cos(a) * (c + (Z * e - c) * l)], k); } else this.rest.set([sin(a) * X * e, yy, cos(a) * Z * e - 0.006], k); }
      else { const s = o.epaule ? (u + 0.55) * 0.75 : u, W = (b.sw * 0.98 + 0.012) * wide; this.rest.set([s * W * (1 + 0.42 * q), y(0.965) - 0.055 * s * s - q * len * (1 - 0.03 * u * u), -(b.cd * 0.62 + 0.03 + (o.marge ?? 0) * 0.9) + 0.085 * s * s * (1 - q) - 0.1 * q], k); }
    }
    if (j) { this.az = Float32Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 2 - 1; return o.tablier ? u * o.tablier : PI + u * (PI - gap); }); this.dn = new Float32Array(n * 2); this.dN = new Float32Array(N * 2); this.os = new Float32Array(6 * 6 * 4); }
    this.lx = []; for (let r = 0; r < m; r++) for (let i = 0; i < n; i++) { const a = r * n + i, L = (c) => this.lx.push([a, c, Math.hypot(...[0, 1, 2].map((q) => this.rest[a * 3 + q] - this.rest[c * 3 + q]))]); if (i < n - 1) L(a + 1); if (r < m - 1) { L(a + n); if (i < n - 1) L(a + n + 1); if (i) L(a + n - 1); } }
    this.la = Int32Array.from(this.lx, (q) => q[0] * 3); this.lc = Int32Array.from(this.lx, (q) => q[1] * 3); this.ll = Float32Array.from(this.lx, (q) => q[2]); this.lx = null;
    this.cu = curve(n, N); this.cv = curve(m, M); this.mid = new Float32Array(N * m * 3);
    const G = this.geo = new THREE.BufferGeometry(), uv = new Float32Array(N * M * 2), idx = []; for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) { uv.set([i / (N - 1), r / (M - 1)], (r * N + i) * 2); if (r < M - 1 && i < N - 1) { const a = r * N + i; idx.push(a, a + 1, a + N, a + 1, a + N + 1, a + N); } }
    G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * M * 3), 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * M * 3), 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setIndex(idx);
    this.meshes = [[o.color, j ? THREE.BackSide : THREE.FrontSide, o.paint, o.trim], [o.lining || o.color, j ? THREE.FrontSide : THREE.BackSide, o.dos || (o.paint?.includes('discard') ? o.paint : ''), o.trim]].map(([c, side, paint = '', trim], i) => {
      const t = cloth(c, { side, shadowSide: THREE.DoubleSide, roughness: o.rough ?? 0.8, ...(o.see ? { transparent: true, opacity: o.see, depthWrite: false } : {}) }), L = new THREE.Color(trim || '#fff'), code = `{ vec2 u = vQ; vec3 c = diffuseColor.rgb; float x = abs(u.x-.5); ${paint} ${trim ? `float ed = min(min(1.-u.y, ${j ? '9.' : '(.5-x)*1.1'}), 1.); c = mix(c, uT, 1.-smoothstep(.022,.03,ed)); c = mix(c, uT, 1.-smoothstep(.004,.009,abs(ed-.045)));` : ''} ${o.haillon ? 'float rg = .93+.05*sin(u.x*37.)+.035*sin(u.x*91.+2.)-.25*pow(abs(sin(u.x*17.+1.)),18.); if (u.y > rg) discard;' : ''} diffuseColor.rgb = c; }`;
      t.onBeforeCompile = (s) => { s.uniforms.uT = { value: L }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;uniform vec3 uT;').replace('#include <color_fragment>', '#include <color_fragment>\n' + code); }; t.customProgramCacheKey = () => code;
      const q = new THREE.Mesh(G, t); q.frustumCulled = false; q.castShadow = !i && !o.see; q.receiveShadow = true; f.root.add(q); return q;
    });
    if (j && o.ceinture) {
      const q = 8, g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < N; i++) for (let c = 0; c < q; c++) { const a = i * q + c, d = i * q + (c + 1) % q; I.push(a, a + q, d, d, a + q, d + q); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * q * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((N + 1) * q * 3), 3)); g.setIndex(I);
      this.ruban = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: o.ceinture, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide })); this.ruban.frustumCulled = false; this.ruban.castShadow = this.ruban.receiveShadow = true; f.root.add(this.ruban);
    }
  }
  reset() { this.fresh = true; }
  /** La ceinture : un ruban rond qui suit le haut de la jupe et couvre la couture. */
  noue() {
    const { N } = this, P = this.geo.attributes.position.array, R = this.ruban.geometry.attributes.position.array, U = this.ruban.geometry.attributes.normal.array, e = A.elements, q = 8, m = N + 1;
    for (let l = 0; l < m; l++) { const i = l % N, c = i * 3, nx = this.dN[i * 2], nz = this.dN[i * 2 + 1]; for (let s = 0; s < q; s++) { const t = s / q * PI * 2, o = cos(t), h = sin(t), k = (l * q + s) * 3; for (let z = 0; z < 3; z++) { const n = z === 1 ? 0 : z ? nz : nx, g = e[4 + z]; R[k + z] = P[c + z] + n * o * 0.011 + g * h * 0.021; U[k + z] = n * o * 1.9 + g * h; } } }
    this.ruban.geometry.attributes.position.needsUpdate = this.ruban.geometry.attributes.normal.needsUpdate = true;
  }
  /** Où l'on voudrait que l'étoffe soit, d'après les os. */
  aim() {
    const { f, n, m, g, rest, j } = this, bone = (i, name) => f.bones[i].matrix.clone().multiply(new THREE.Matrix4().copy(f.rest[name]).invert()); A.copy(j ? bone(0, 'pelvis') : bone(1, 'chest')); if (!j) B.copy(A);
    for (let i = 0; i < n * m; i++) { v.fromArray(rest, i * 3).applyMatrix4(A); g[i * 3] = v.x; g[i * 3 + 1] = v.y; g[i * 3 + 2] = v.z; }
    // Au-delà de l'attache, elle pend droit : elle ne suit pas le corps qui se penche
    for (let r = 1; r < m; r++) for (let i = 0; i < n; i++) { const a = i * 3, k = (r * n + i) * 3, q = j ? 0.55 : 0.92; for (let c = 0; c < 3; c++) { const up = g[a + c], hang = up + (rest[k + c] - rest[a + c]) * (c === 1 || j ? 1 : 1); g[k + c] += (hang - g[k + c]) * q; } if (!j) g[k + 1] = max(0.05, g[k + 1]); }
    const at = (i, o = 12) => { const e = f.bones[i].matrix.elements; return [e[o], e[o + 1], e[o + 2]]; }, b = f.o.build, wr = f.handL.position;
    if (j) {      // vers où chaque colonne de tissu regarde, et où sont les jambes
      const e = A.elements, dir = (a, D, i) => { const X = sin(a), Z = cos(a), u = e[0] * X + e[8] * Z, q = e[2] * X + e[10] * Z, l = sqrt(u * u + q * q) || 1; D[i * 2] = u / l; D[i * 2 + 1] = q / l; };
      for (let i = 0; i < n; i++) dir(this.az[i], this.dn, i); for (let i = 0; i < this.N; i++) { const t = i / (this.N - 1) * (n - 1), k = min(n - 2, Math.floor(t)); dir(this.az[k] + (this.az[k + 1] - this.az[k]) * (t - k), this.dN, i); }
    }
    this.caps = []; for (const [t, s, k] of [[6, 7, 10], [8, 9, 11]]) this.caps.push([at(t), at(s), b.thigh * 1.04 + 0.022], [at(s), at(k), b.calf * 1.25 + 0.02]); if (j) for (const k of [10, 11]) { const e = f.bones[k].matrix.elements, q = (y, z) => [e[12] + e[4] * y + e[8] * z, e[13] + e[5] * y + e[9] * z, e[14] + e[6] * y + e[10] * z]; this.caps.push([q(-0.03, -0.05), q(-0.045, 0.15), 0.085]); }      // le pied aussi pousse l'ourlet
    if (!j) { this.caps.push([at(4), at(5), b.arm + 0.03], [at(5), [wr.x, wr.y, wr.z], b.fore + 0.03]); this.trunk = f.bones[1].matrix.clone().multiply(new THREE.Matrix4().copy(f.rest.chest).invert()); this.back = new THREE.Matrix4().copy(this.trunk).invert(); }
  }
  /** Les jambes en billes : le tissu leur passe toujours devant, jamais derrière. */
  billes() { let k = 0; for (const [P, Q, r] of this.caps) for (let i = 0; i < 6; i++) { const u = i / 5; for (let c = 0; c < 3; c++) this.os[k++] = P[c] + (Q[c] - P[c]) * u; this.os[k++] = r; } }
  dehors(X, a, nx, nz, plus) {
    const S = this.os; for (let k = 0; k < S.length; k += 4) { const r = S[k + 3] + plus, dy = X[a + 1] - S[k + 1], q = r * r - dy * dy; if (q <= 0) continue; const u = S[k] - X[a], w = S[k + 2] - X[a + 2], p = u * nz - w * nx, h = q - p * p; if (h <= 0) continue; const d = u * nx + w * nz + sqrt(h); if (d > 0) { X[a] += nx * d; X[a + 2] += nz * d; } }
  }
  update(dt) {
    const { x, p, g, n, m, f, j, o } = this, z = f.root.position.z, s = cos(f.root.rotation.y) < 0 ? -1 : 1; this.aim(); if (j) this.billes(); this.t += dt; const jump = this.last === null ? 0 : (z - this.last) * s; this.last = z;
    if (this.fresh || abs(jump) > 0.6) { x.set(g); p.set(g); this.fresh = false; this.acc = 0; for (let i = 0; i < 40; i++) this.step(); return this.show(); }
    for (let i = n * 3 + 2; i < x.length; i += 3) { x[i] -= jump; p[i] -= jump; }
    this.acc = min(0.06, this.acc + dt); while (this.acc >= STEP) { this.acc -= STEP; this.step(); } this.show();
  }
  step() {
    const { x, p, g, n, m, j, o, t, caps, la, lc, ll } = this, n3 = n * 3, nl = ll.length, b = this.f.o.build, k0 = j ? 0.055 : 0.012 * (o.soft ?? 1), G = 9 * STEP * STEP * (j ? 0.6 : 1) * (o.air ?? 1), wind = (o.wind ?? 1) * 0.00022, ep = o.marge ?? (this.robe && this.f.o.dress?.gilet ? 0.045 : 0), bas = o.taille ?? 0, W = -vent.k * 0.00042 * (cos(this.f.root.rotation.y) < 0 ? -1 : 1);
    for (let i = 0; i < n * m; i++) { const a = i * 3; if (i < n) { for (let c = 0; c < 3; c++) p[a + c] = x[a + c] = g[a + c]; continue; }
      const q = Math.floor(i / n) / (m - 1), s = k0 * (1 - 0.6 * q); for (let c = 0; c < 3; c++) { let d = (x[a + c] - p[a + c]) * 0.965; d = d > 0.04 ? 0.04 : d < -0.04 ? -0.04 : d; p[a + c] = x[a + c]; x[a + c] += d + (g[a + c] - x[a + c]) * s; } x[a + 1] -= G; x[a] += wind * q * sin(t * 1.7 + i * 0.9 + q * 3); x[a + 2] -= wind * q * (0.5 + sin(t * 2.3 + (i % n) * 0.7)); if (W) { x[a + 2] += W * q * (0.75 + 0.45 * sin(t * 11 + (i % n) * 0.8 - q * 5)); x[a] += abs(W) * 0.3 * q * sin(t * 13 + q * 6 + i); } }
    for (let e = 0; e < 4; e++) {
      for (let q0 = 0; q0 < nl; q0++) { const i = la[q0], k = lc[q0], l = ll[q0], X = x[k] - x[i], Y = x[k + 1] - x[i + 1], Z = x[k + 2] - x[i + 2], d = sqrt(X * X + Y * Y + Z * Z) || 1e-6; let q = (d - l) / d; if (q < 0) q *= 0.25; const wa = i < n3 ? 0 : k < n3 ? 1 : 0.5, wc = k < n3 ? 0 : i < n3 ? 1 : 0.5; x[i] += X * q * wa; x[i + 1] += Y * q * wa; x[i + 2] += Z * q * wa; x[k] -= X * q * wc; x[k + 1] -= Y * q * wc; x[k + 2] -= Z * q * wc; }
      if (e < 2) continue;
      for (let i = n; i < n * m; i++) { const a = i * 3;
        if (!j) { v.set(x[a], x[a + 1], x[a + 2]).applyMatrix4(this.back); const y = (v.y - b.leg) / b.tor; if (y > -0.35 && y < 1) { const W = (y > 0.5 ? b.cw : b.hw) + 0.03 + (y < 0.5 ? bas : 0), D = (y > 0.5 ? b.cd : b.hd * 1.1) + 0.035 + ep + (y < 0.5 ? bas : 0), e2 = (v.x / W) ** 2; if (e2 < 1) { const lim = -D * sqrt(1 - e2); if (v.z > lim) { v.z = lim; v.applyMatrix4(this.trunk); x[a] = v.x; x[a + 1] = v.y; x[a + 2] = v.z; } } } }
        if (!j && this.robe) { const R = this.robe; v.set(x[a], x[a + 1], x[a + 2]).applyMatrix4(this.back); const h = b.leg + b.tor * (R.top ?? 0.06) - v.y; if (h > 0 && h < R.len + 0.06) { const E = 1.06 + (R.flare ?? 0.22) * h / 0.2 * 0.95, X = (b.hw * 1.1 + 0.022) * E + 0.035, e2 = (v.x / X) ** 2; if (e2 < 1) { const lim = -((b.hd * 1.12 + 0.022) * E + 0.04) * sqrt(1 - e2); if (v.z > lim) { v.z = lim; v.applyMatrix4(this.trunk); x[a] = v.x; x[a + 1] = v.y; x[a + 2] = v.z; } } } }
        if (j) this.dehors(x, a, this.dn[i % n * 2], this.dn[i % n * 2 + 1], 0); else for (const [P, Q, r] of caps) { const X = Q[0] - P[0], Y = Q[1] - P[1], Z = Q[2] - P[2]; let u = ((x[a] - P[0]) * X + (x[a + 1] - P[1]) * Y + (x[a + 2] - P[2]) * Z) / (X * X + Y * Y + Z * Z || 1); u = u < 0 ? 0 : u > 1 ? 1 : u; const q = x[a] - P[0] - X * u, h = x[a + 1] - P[1] - Y * u, c = x[a + 2] - P[2] - Z * u, d = sqrt(q * q + h * h + c * c); if (d < r && d > 1e-5) { const l = (r - d) / d; x[a] += q * l; x[a + 1] += h * l * 0.4; x[a + 2] += c * l; } }
        if (x[a + 1] < 0.035) x[a + 1] = 0.035; }
    }
  }
  show() {
    const { x, n, m, N, M, cu, cv, mid, geo, o, j } = this, P = geo.attributes.position.array, R = geo.attributes.normal.array;
    for (let r = 0; r < m; r++) for (let i = 0; i < N; i++) { const k = (r * N + i) * 3; let X = 0, Y = 0, Z = 0; for (let z = i * 4; z < i * 4 + 4; z++) { const a = (r * n + cu[0][z]) * 3, e = cu[1][z]; X += x[a] * e; Y += x[a + 1] * e; Z += x[a + 2] * e; } mid[k] = X; mid[k + 1] = Y; mid[k + 2] = Z; }
    for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) { const k = (r * N + i) * 3; let X = 0, Y = 0, Z = 0; for (let z = r * 4; z < r * 4 + 4; z++) { const a = (cv[0][z] * N + i) * 3, e = cv[1][z]; X += mid[a] * e; Y += mid[a + 1] * e; Z += mid[a + 2] * e; } P[k] = X; P[k + 1] = Y; P[k + 2] = Z; }
    const nor = (put, amp) => { for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) { const k = (r * N + i) * 3, a = (r * N + max(0, i - 1)) * 3, b = (r * N + min(N - 1, i + 1)) * 3, c = (max(0, r - 1) * N + i) * 3, d = (min(M - 1, r + 1) * N + i) * 3, ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[d] - P[c], by = P[d + 1] - P[c + 1], bz = P[d + 2] - P[c + 2]; let X = by * az - bz * ay, Y = bz * ax - bx * az, Z = bx * ay - by * ax; const l = sqrt(X * X + Y * Y + Z * Z) || 1; R[k] = -X / l; R[k + 1] = -Y / l; R[k + 2] = -Z / l; } };
    nor(); // les plis : ils naissent à l'attache et s'ouvrent vers le bas
    const F = o.folds ?? (j ? 13 : 6.5), amp = o.pli ?? (j ? 0.013 : 0.02); for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) { const k = (r * N + i) * 3, q = r / (M - 1), a = amp * sin(i / (N - 1) * PI * 2 * F + 1.5 * sin(q * 2 + this.t * 0.6)) * min(1, (o.ceinture ? 0.05 : 0.25) + q * 1.3); P[k] += R[k] * a; P[k + 1] += R[k + 1] * a; P[k + 2] += R[k + 2] * a; }
    if (j) for (let r = 1; r < M; r++) for (let i = 0; i < N; i++) this.dehors(P, (r * N + i) * 3, this.dN[i * 2], this.dN[i * 2 + 1], -0.004);      // le tissu affiché, lui aussi, passe par-dessus la jambe
    if (this.ruban) this.noue();
    nor();
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  }
}
