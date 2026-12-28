import * as THREE from 'three';
import { cloth, vinyl } from './shapes.js';
import { metal, grille, manche, anneau, bille, tresse, tuyau, fondre } from './etabli.js';
import { DAGUE } from './steel.js';

// Le fouet de Devika : deux mètres de cuir tressé, lourd à la main, fin comme une ficelle au bout. C'est une vraie corde qui pèse, traîne et s'enroule ;
// le geste ne fait que la guider : la boucle court de la main jusqu'à la mèche, et c'est quand elle arrive qu'il claque.
const { sin, cos, PI, max, min, abs, sqrt, hypot, exp } = Math;
const lisse = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const joyau = (c, k = 0.45) => vinyl(c, { roughness: 0.06, emissive: c, emissiveIntensity: k });
export const MANCHE = 0.2;      // de la main au départ de la tresse

/** La poignée : cuir tressé sur âme de fer, deux nœuds, un pommeau d'or et sa dragonne. */
export function poignee(L, o) {
  const cuir = cloth(o.grip || '#4a2412', { roughness: 0.5 }), clair = cloth('#9a5a2c', { roughness: 0.45 }), or = metal(o.cup || '#e8b54c', 0.2, 0.86), j = joyau(o.rim || '#d81f4a', 0.4), noeud = (z, r, w) => { const l = []; for (let i = 0; i < 7; i++) { const a0 = i * PI * 2 / 7; for (const s of [-1, 1]) l.push(tuyau(Array.from({ length: 7 }, (_, k) => { const t = k / 6, a = a0 + s * (t - 0.5) * 1.7; return [cos(a) * r, sin(a) * r, z + (t - 0.5) * w]; }), 0.0032, 12, 5)); } return l; };
  return [[manche(-0.12, 0.1, 0.0172, 0.0158, 20), cuir], [manche(0.1, MANCHE + 0.03, 0.0158, 0.0128, 18), cuir],
    [fondre([tresse(-0.1, 0.075, 0.0172, 7, 0.0024), ...noeud(0.092, 0.0178, 0.03), ...noeud(-0.108, 0.0192, 0.03), tresse(0.11, MANCHE + 0.02, 0.0142, 5, 0.0022), tuyau([[0, -0.012, -0.12], [0, -0.05, -0.15], [0.004, -0.115, -0.165], [0.012, -0.15, -0.14], [0.006, -0.105, -0.125], [0, -0.02, -0.116]], 0.0032, 40)]), clair],
    [fondre([anneau(0.0182, 0.0034, 0.074), anneau(0.0178, 0.003, 0.111), anneau(0.0192, 0.0036, -0.09), bille(0.0235, 0, 0, -0.138, [1, 1, 0.92]), anneau(0.0165, 0.0026, -0.121)]), or], [bille(0.0095, 0, 0, -0.159, [1, 1, 0.7]), j]];
}

/** Le khanjar : une lame courbe à double tranchant, une poignée de jade à tête d'oiseau, des rinceaux d'or. */
export function khanjar(o = {}) {
  const g = new THREE.Group(), or = metal(o.cup || '#e8b54c', 0.2, 0.86), acier = metal(o.blade || '#f4f8fc', 0.12, 0.66), fil = metal('#ffffff', 0.07, 0.5), jade = vinyl(o.grip || '#bfe0c8', { roughness: 0.12, clearcoat: 1 }), j = joyau(o.rim || '#d81f4a', 0.5), L = DAGUE, A = 0.062, add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = true; g.add(q); };
  const axe = (t) => 0.034 * sin(PI * t * 0.92) - 0.012 * t, w = (t) => (0.0185 + 0.006 * sin(PI * min(1, t * 1.15))) * (1 - t ** 2.3) + 0.0003, e = (t) => 0.0052 * (1 - 0.72 * t), z = (t) => A + (L - A) * t;
  for (const s of [-1, 1]) { const f = (u0, u1, k0, k1) => grille((u, v) => { const q = u0 + (u1 - u0) * u, k = k0 + (k1 - k0) * u; return [s * e(v) * k, axe(v) + q * w(v), z(v)]; }, 6, 36); add(f(-1, -0.72, 0, 0.36), fil); add(f(0.72, 1, 0.36, 0), fil); add(f(-0.72, 0, 0.36, 1), acier); add(f(0, 0.72, 1, 0.36), acier);
    add(tuyau(Array.from({ length: 16 }, (_, i) => { const t = 0.02 + 0.8 * i / 15; return [s * (e(t) + 0.0004), axe(t), z(t)]; }), 0.0013, 34, 5), or);
    for (let i = 0; i < 3; i++) add(tuyau(Array.from({ length: 10 }, (_, k) => { const t = 0.05 + i * 0.085 + 0.075 * k / 9; return [s * (e(t) * 0.75 + 0.0006), axe(t) + w(t) * 0.42 * sin(k / 9 * PI * 2) * (i % 2 ? -1 : 1), z(t)]; }), 0.001, 20, 5), or); }
  add(fondre([manche(-0.05, 0.05, 0.0135, 0.0158, 20, 0.86), bille(0.0172, 0, 0, -0.012, [0.86, 1, 1.5])]), jade);
  add(tuyau([[0, 0, -0.045], [0, 0.004, -0.068], [0, 0.018, -0.084], [0, 0.036, -0.082], [0, 0.046, -0.068]], 0.0125, 30, 12), jade); add(bille(0.0128, 0, 0.046, -0.067), jade); for (const s of [-1, 1]) add(bille(0.0034, s * 0.0118, 0.026, -0.085), j);
  add(fondre([tuyau([[0, -0.046, 0.074], [0, -0.034, 0.058], [0, 0, 0.055], [0, 0.034, 0.058], [0, 0.046, 0.074]], 0.0068, 34, 10), bille(0.0088, 0, -0.047, 0.076), bille(0.0088, 0, 0.047, 0.076), anneau(0.0162, 0.0032, 0.046), anneau(0.0142, 0.0028, -0.046), manche(0.055, 0.082, 0.0135, 0.0085, 14, 0.7)]), or); for (const s of [-1, 1]) add(bille(0.0062, s * 0.0085, 0, 0.056), j);
  g.L = L; return g;
}

const N = 88, K = 9, H = 1 / 240, G = 9.8;
export class Fouet {
  constructor(o = {}) {
    this.n = N; this.L = o.L || 1.85; this.X = new Float32Array(N * 3); this.O = new Float32Array(N * 3); this.neuf = true; this.reste = 0; this.l = this.L; this.eclat = { value: 0 };
    const R = this.R = Array.from({ length: N }, (_, i) => { const s = i / (N - 1); return s < 0.86 ? 0.0186 - 0.0108 * (s / 0.86) ** 0.85 : 0.0066 - 0.0032 * (s - 0.86) / 0.14; });      // la tresse s'affine ; puis la lanière ; puis la mèche
    for (const s of [0.02, 0.86, 0.965]) { const i = Math.round(s * (N - 1)); R[i] += 0.0034; R[i - 1 < 0 ? 0 : i - 1] += 0.0018; R[i + 1] += 0.0018; } for (let i = N - 4; i < N; i++) R[i] = 0.0042 + 0.0022 * (i - N + 4) / 3;
    const g = this.geo = new THREE.BufferGeometry(), uv = [], idx = []; for (let i = 0; i < N; i++) for (let k = 0; k <= K; k++) uv.push(k / K, i / (N - 1)); for (let i = 0; i < N - 1; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const V = N * (K + 1) * 3; for (const [q, a, c] of [['position', new Float32Array(V), 3], ['normal', new Float32Array(V), 3], ['uv', new Float32Array(uv), 2]]) g.setAttribute(q, new THREE.BufferAttribute(a, c)); g.setIndex(idx);
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 1.7 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uE = this.eclat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;uniform float uE;').replace('#include <color_fragment>', `#include <color_fragment>
{ float a = vR.x*4., b = vR.y*(58.+26.*vR.y); vec2 q = vec2(a+b, a-b), f = fract(q)-.5; float pair = mod(floor(q.x)+floor(q.y),2.);
  float fl = max(fwidth(q.x),fwidth(q.y)), net = 1.-smoothstep(.35,.9,fl);
  float brin = pair>.5 ? f.x : f.y, long_ = pair>.5 ? f.y : f.x;
  float bosse = (1.-pow(abs(brin)*2.,2.5))*(1.-.35*pow(abs(long_)*2.,2.));
  vec3 fonce = vec3(.022,.006,.003), cuir = vec3(.17,.048,.016), clair = vec3(.5,.19,.062);
  vec3 t = mix(fonce, mix(cuir, clair, bosse*.75), smoothstep(.02,.55,bosse)); t = mix(mix(fonce,cuir,.85)*1.15, t, net); t *= .82+.3*pair*net;
  t = mix(t, vec3(.42,.21,.09)*(.85+.25*sin(vR.y*900.)), smoothstep(.855,.865,vR.y)); t = mix(t, vec3(.62,.012,.06), smoothstep(.962,.968,vR.y));
  diffuseColor.rgb = t; }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*(.16+.55*uE);');
    }; m.customProgramCacheKey = () => 'fouet';
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.B = new THREE.Vector3(); this.g = [0, 0, 0];
  }
  /** Au repos : il pend du poing et s'enroule sur le sol. */
  pose(p, d) {
    const X = this.X, y0 = max(0.05, p.y - 0.02), cx = p.x - 0.16, cz = p.z + 0.2; let l = 0; const s = this.L / (N - 1);
    for (let i = 0; i < N; i++, l += s) { const k = i * 3; if (l < y0) { const q = l / y0; X[k] = p.x + d.x * 0.1 * sin(q * PI) + (cx + 0.2 - p.x) * q * q; X[k + 1] = p.y - l; X[k + 2] = p.z + d.z * 0.1 * sin(q * PI) + (cz - p.z) * q * q; } else { const c = (l - y0) / 0.2, r = 0.2 - 0.02 * c; X[k] = cx + cos(c) * r; X[k + 1] = 0.018 + 0.004 * c; X[k + 2] = cz + sin(c) * r; } }
    this.O.set(X); this.neuf = false; this.reste = 0;
  }
  /**
   * main, dir : d'où part la tresse ; z : où se tient le tireur ; axe : son corps.
   * vol : il tourne au-dessus d'elle (tour, sens, large) · arme : jeté en arrière, du côté `cote` · jet, u : la boucle court vers `bout` · prise : enroulé sur `lame` {h, d, L}
   */
  update(dt, e) {
    const { X, O } = this, { main: p, dir: d } = e; if (this.neuf) { this.pose(p, d); this.z = e.z; this.mx = p.x; this.my = p.y; this.mz = p.z; }
    const dz = (e.z - this.z) || 0; this.z = e.z; if (abs(dz) < 0.5) for (let k = 2; k < N * 3; k += 3) { X[k] -= dz; O[k] -= dz; }      // elle avance, la corde reste où elle est
    const jeu = Math.hypot(p.x - this.mx, p.y - this.my, p.z - this.mz); if (jeu > 0.9) { for (let k = 0; k < N * 3; k += 3) { X[k] += p.x - this.mx; X[k + 1] += p.y - this.my; X[k + 2] += p.z - this.mz; } O.set(X); this.mx = p.x; this.my = p.y; this.mz = p.z; }
    this.reste += min(dt, 0.05); const T = Math.floor(this.reste / H); this.reste -= T * H; if (T) { const a = this.mx, b = this.my, c = this.mz; for (let q = 1; q <= T; q++) this.pas(a + (p.x - a) * q / T, b + (p.y - b) * q / T, c + (p.z - c) * q / T, d, e, q / T); this.mx = p.x; this.my = p.y; this.mz = p.z; }
    this.tube();
  }
  pas(px, py, pz, d, e, q) {
    const { X, O, g } = this, { vol = 0, arme = 0, jet = 0, prise = 0, u = 1, cote = 1, sens = 1, large = 0, bout, lame, axe } = e, tour = (e.tour || 0) - (1 - q) * (e.dtour || 0);
    // La longueur visible : lancé ou accroché, il se tend
    let but = this.L; const cx = bout ? bout.x - px : 0, cy = bout ? bout.y - py : 0, cz = bout ? bout.z - pz : 1, ch = max(0.3, sqrt(cx * cx + cy * cy + cz * cz)); if (jet > 0.01) but += (min(this.L, ch * 1.06) - but) * jet;
    let P1, dl = 1; if (prise > 0 && lame) { P1 = [lame.h.x + lame.d.x * lame.L * 0.42, lame.h.y + lame.d.y * lame.L * 0.42, lame.h.z + lame.d.z * lame.L * 0.42]; dl = hypot(P1[0] - px, P1[1] - py, P1[2] - pz); but += (max(dl * 1.015 + 0.62, 1.2) - but) * prise; }
    this.l += (but - this.l) * (1 - exp(-(but < this.l ? 60 : 7) * H)); const seg = this.l / (N - 1), am = 1 - 1.1 * H;
    for (let i = 1; i < N; i++) { const k = i * 3; for (let c = 0; c < 3; c++) { let v = (X[k + c] - O[k + c]) * am; const m = 0.17; v = v > m ? m : v < -m ? -m : v; O[k + c] = X[k + c]; X[k + c] += v - (c === 1 ? G * H * H : 0); } }
    X[0] = px; X[1] = py; X[2] = pz;
    const f = (r) => 1 - exp(-r * H), kv = vol * f(30), ka = arme * f(26), kj = jet * f(260), kp = prise * f(240);
    // Le plan de la boucle : du côté d'où vient le coup, un peu au-dessus
    const tx = cx / ch, ty = cy / ch, tz = cz / ch; let nx = cote * 0.8, ny = 0.62, nz = -0.15; { const a = nx * tx + ny * ty + nz * tz; nx -= a * tx; ny -= a * ty; nz -= a * tz; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
    const B = sqrt(max(0, 3 * ch * (this.l - ch) / 8)), rho = 0.03 + 0.17 * (1 - u), C = (s, o) => { const b = 4 * B * s * (1 - s); o[0] = px + cx * s + nx * b; o[1] = py + cy * s + ny * b; o[2] = pz + cz * s + nz * b; }, F = [0, 0, 0]; if (kj > 1e-4) C(min(1, u), F);
    let la, lb; if (kp > 1e-4 && P1) { const D = lame.d; la = [D.z, 0, -D.x]; const l = hypot(...la) || 1; la = la.map((v) => v / l); lb = [D.y * la[2] - D.z * la[1], D.z * la[0] - D.x * la[2], D.x * la[1] - D.y * la[0]]; }
    for (let i = 1; i < N; i++) {
      const k = i * 3, s = i / (N - 1), l = s * this.l; let x = X[k], y = X[k + 1], z = X[k + 2];
      if (kv > 1e-4) {      // au-dessus d'elle : une grande spirale qui ondule, la mèche en retard sur la main
        const R = (0.98 - 0.4 * large) * (1 - exp(-l * 1.9)), a = tour - sens * l * (1.35 + 0.8 * large), w = kv * (0.35 + 0.65 * min(1, l * 3)); x += (px + sin(a) * R - x) * w; z += (pz * (1 - min(1, l)) + (axe.z * 0.6) * min(1, l) + cos(a) * R - z) * w; y += (py + 0.13 * min(1, l * 4) + 0.055 * sin(a * 2 + l * 3) * s - 0.2 * s * s - y) * w; }
      if (ka > 1e-4) { const m = l / this.l, w = ka * (1 - 0.35 * m); x += (px + cote * (0.62 * m * this.l * 0.75 + 0.2 * sin(m * PI)) - x) * w; y += (py + 0.42 * sin(m * 2.5) - 0.5 * m * m - y) * w; z += (pz - 0.62 * m * this.l * 0.9 - z) * w; }
      if (kj > 1e-4) {
        if (s <= u) C(s, g); else { const q2 = (s - u) * this.l, th = min(q2 / rho, PI), r = max(0, q2 - PI * rho), c = 1 - cos(th), b = sin(th); g[0] = F[0] + nx * rho * c + tx * (rho * b - r); g[1] = F[1] + ny * rho * c + ty * (rho * b - r) + 0.25 * r * r; g[2] = F[2] + nz * rho * c + tz * (rho * b - r); }
        const w = kj; x += (g[0] - x) * w; y += (g[1] - y) * w; z += (g[2] - z) * w; }
      if (kp > 1e-4 && la) {
        const L0 = dl * 1.015, t = l / L0; if (t < 1) { const f0 = -0.05 * sin(t * PI) * min(1, max(0, 1.4 - dl)) + 0.006 * sin(t * PI * 3) * sin((e.t || 0) * 90) * (e.force || 0); g[0] = px + (P1[0] - px) * t; g[1] = py + (P1[1] - py) * t + f0; g[2] = pz + (P1[2] - pz) * t; }
        else { const q2 = l - L0, r = 0.019 + 0.26 * (1 - prise) * min(1, q2 * 3), pas = 0.026, a = q2 / hypot(r, pas / 6.283) + (1 - prise) * 9 * -cote, z1 = q2 * 0.2 * cote * 0 + a * pas / 6.283, lx = min(z1, lame.L * 0.5); g[0] = P1[0] + lame.d.x * lx + (la[0] * cos(a) + lb[0] * sin(a)) * r; g[1] = P1[1] + lame.d.y * lx + (la[1] * cos(a) + lb[1] * sin(a)) * r; g[2] = P1[2] + lame.d.z * lx + (la[2] * cos(a) + lb[2] * sin(a)) * r; }
        x += (g[0] - x) * kp; y += (g[1] - y) * kp; z += (g[2] - z) * kp; }
      X[k] = x; X[k + 1] = y; X[k + 2] = z;
    }
    const raide = max(jet * 0.9, prise * 0.97), libre = 1 - raide;
    // Sorti du manche, le cuir garde un instant sa direction
    for (let i = 1; i < 8; i++) { const k = i * 3, w = 0.5 * (1 - i / 8) ** 1.2 * libre, l = i * seg; X[k] += (px + d.x * l - X[k]) * w; X[k + 1] += (py + d.y * l - X[k + 1]) * w; X[k + 2] += (pz + d.z * l - X[k + 2]) * w; }
    if (libre > 0.1) for (let r = 0; r < 5; r++) {
      const plie = (m, k0) => { for (let i = m; i < N; i++) { const s = i / (N - 1), a = i * 3, b = a - m * 3, x = X[a] - X[b], y = X[a + 1] - X[b + 1], z = X[a + 2] - X[b + 2], l = sqrt(x * x + y * y + z * z) || 1e-5, mn = seg * m * k0 * (1 - 0.12 * s); if (l < mn) { const q = (mn - l) / l * 0.5 * libre; X[a] += x * q; X[a + 1] += y * q; X[a + 2] += z * q; if (i > m) { X[b] -= x * q; X[b + 1] -= y * q; X[b + 2] -= z * q; } } } }; plie(3, 0.955); plie(9, 0.55);      // le cuir ne se plie pas à angle vif
      if (r < 2) for (let i = 2; i < N - 1; i++) { const a = i * 3, w = 0.34 * libre; for (let c = 0; c < 3; c++) X[a + c] += ((X[a + c - 3] + X[a + c + 3]) / 2 - X[a + c]) * w; }      // et il ne garde pas de cassure
      for (let i = 1; i < N; i++) { const a = i * 3, b = a - 3, x = X[a] - X[b], y = X[a + 1] - X[b + 1], z = X[a + 2] - X[b + 2], l = sqrt(x * x + y * y + z * z) || 1e-5, q = (seg - l) / l, w = i === 1 ? 1 : 0.55; X[a] += x * q * w; X[a + 1] += y * q * w; X[a + 2] += z * q * w; if (i > 1) { const v = q * 0.45; X[b] -= x * v; X[b + 1] -= y * v; X[b + 2] -= z * v; } }
    }
    // Rien ne traverse ni le sol, ni elle
    for (let i = 1; i < N; i++) {
      const a = i * 3, b = a - 3; let x = X[a] - X[b], y = X[a + 1] - X[b + 1], z = X[a + 2] - X[b + 2]; const l = sqrt(x * x + y * y + z * z) || 1e-5, q = (l > seg ? 1 : 0.6) * (seg / l - 1); X[a] += x * q; X[a + 1] += y * q; X[a + 2] += z * q;
      const r0 = this.R[i] + 0.004; if (X[a + 1] < r0) { X[a + 1] = r0; const fr = 0.94; O[a] += (X[a] - O[a]) * (1 - fr); O[a + 2] += (X[a + 2] - O[a + 2]) * (1 - fr); O[a + 1] = r0; }
      if (i > 5 && prise < 0.5 && X[a + 1] < axe.y + 0.12) { const Y = X[a + 1], r = Y > 0.86 ? 0.2 : Y > 0.6 ? 0.27 : 0.3 + 0.1 * (0.6 - Y) / 0.6, vx = X[a] - axe.x * (Y > 0.9 ? 1 : 0.5), vz = X[a + 2] - axe.z * (Y > 0.9 ? 0.8 : 0.4), h = sqrt(vx * vx + vz * vz) || 1e-5; if (h < r) { const m = (r - h) / h * 0.6; X[a] += vx * m; X[a + 2] += vz * m; } }
    }
  }
  tube() {
    const { X, R } = this, P = this.geo.attributes.position.array, Q = this.geo.attributes.normal.array, B = this.B; let bx = 1, by = 0, bz = 0;
    for (let i = 0; i < N; i++) {
      const a = max(0, i - 1) * 3, c = min(N - 1, i + 1) * 3, k = i * 3; let x = X[c] - X[a], y = X[c + 1] - X[a + 1], z = X[c + 2] - X[a + 2]; const l = sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
      let q = bx * x + by * y + bz * z; bx -= q * x; by -= q * y; bz -= q * z; let m = sqrt(bx * bx + by * by + bz * bz); if (m < 0.05) { bx = y; by = -x; bz = 0.01; q = bx * x + by * y + bz * z; bx -= q * x; by -= q * y; bz -= q * z; m = sqrt(bx * bx + by * by + bz * bz) || 1; } bx /= m; by /= m; bz /= m;
      const ux = y * bz - z * by, uy = z * bx - x * bz, uz = x * by - y * bx; for (let j = 0; j <= K; j++) { const t = j / K * PI * 2, ca = cos(t), sa = sin(t), nx = bx * ca + ux * sa, ny = by * ca + uy * sa, nz = bz * ca + uz * sa, o = (i * (K + 1) + j) * 3, r = R[i]; P[o] = X[k] + nx * r; P[o + 1] = X[k + 1] + ny * r; P[o + 2] = X[k + 2] + nz * r; Q[o] = nx; Q[o + 1] = ny; Q[o + 2] = nz; }
    } void B;
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  /** Un point de la tresse, de 0 (le manche) à 1 (la mèche), dans le repère du tireur. */
  point(s) { const k = Math.round(max(0, min(1, s)) * (N - 1)) * 3, X = this.X; return new THREE.Vector3(X[k], X[k + 1], X[k + 2]); }
}
