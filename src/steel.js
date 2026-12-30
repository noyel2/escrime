// Les épées, pour de vrai. Chaque arme est une main lourde et une pointe légère reliées par une lame ;
// les muscles les tirent vers une intention, les chocs et les corps les en écartent. Rien n'est décidé à l'avance.
// Repère : x vers la droite de l'écran, y vers le haut, z du joueur vers l'adversaire. Mètres, secondes.
export const BLADE = 1.06;                    // de la main à la pointe
/** La dague d'Inès, plus courte de moitié. */
export const DAGUE = 0.52;
const THICK = 0.012, SHELL = 0.088, WH = 1, WT = 5;   // épaisseur utile, coquille, inverses de masse main / pointe
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const add = (a, b, k = 1) => { a[0] += b[0] * k; a[1] += b[1] * k; a[2] += b[2] * k; return a; };
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Points les plus proches de deux segments : [position sur p, position sur q, écart q→p]. */
export function closest(p1, p2, q1, q2) {
  const d1 = sub(p2, p1), d2 = sub(q2, q1), r = sub(p1, q1), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0.5, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  return [s, t, sub(mix(p1, p2, s), mix(q1, q2, t))];
}

export class Sword {
  /** L : de la main à la pointe. La tienne mesure toujours BLADE ; une hache est plus courte, une lance plus longue. */
  constructor(L = BLADE) { this.L = L; this.h = [0, 1, 0]; this.t = [0, 1, L]; this.vh = [0, 0, 0]; this.vt = [0, 0, 0]; this.grip = 1; this.pin = null; this.flex = [0, 0, 0]; this.vf = [0, 0, 0]; }
  set(h, t) { this.h = [...h]; this.t = [...t]; this.vh = [0, 0, 0]; this.vt = [0, 0, 0]; this.pin = null; this.flex = [0, 0, 0]; this.vf = [0, 0, 0]; }
  get dir() { return unit(sub(this.t, this.h)); }
  at(s) { return mix(this.h, this.t, s); }
  /** Vitesse de la lame à une fraction de sa longueur. */
  v(s) { return mix(this.vh, this.vt, s); }
  w(s) { return (1 - s) ** 2 * WH + s * s * WT; }
  push(n, j, s) { add(this.vh, n, j * (1 - s) * WH); add(this.vt, n, j * s * WT); }
  shift(n, d, s) { const w = this.w(s); add(this.h, n, d * (1 - s) * WH / w); add(this.t, n, d * s * WT / w); }

  /** Les muscles : un ressort amorti vers l'intention, de force limitée. `vb` : vitesse du corps qui porte la main. */
  drive(goalH, goalT, vb, dt, force = 1) {
    const pull = (x, v, goal, w, max) => { const a = [0, 1, 2].map((i) => (goal[i] - x[i]) * w * w - (v[i] - vb[i]) * 1.7 * w), l = len(a); add(v, a, dt * Math.min(1, max / (l || 1))); };
    const g = 0.12 + 0.88 * this.grip;
    pull(this.h, this.vh, goalH, 38 * (0.7 + 0.3 * g), 420); pull(this.t, this.vt, goalT, 36 * Math.sqrt(g * force), 620 * g * force);
    this.vt[1] -= 9.8 * dt * (1 - this.grip);
    for (const v of [this.vh, this.vt]) { const l = len(v); if (l > 14) add(v, v, 14 / l - 1); }
    add(this.h, this.vh, dt); add(this.t, this.vt, dt);
    // La lame fouette puis se calme
    for (let i = 0; i < 3; i++) { this.vf[i] += (-3400 * this.flex[i] - 26 * this.vf[i]) * dt; this.flex[i] = clamp(this.flex[i] + this.vf[i] * dt, -0.09, 0.09); }
  }
  /** La lame ne s'allonge pas ; elle ne raccourcit qu'en pliant, pointe plantée. */
  hold(dt) {
    const d = sub(this.t, this.h), l = len(d), n = unit(d), { L } = this;
    if (this.pin) { const c = L - l; if (c > 0) add(this.vh, n, -c * 310 * dt); if (l < L * 0.9) { add(this.h, n, l - L * 0.9); } if (l <= L) return; this.pin = null; }
    const e = l - L, W = WH + WT; add(this.h, n, e * WH / W); add(this.t, n, -e * WT / W);
    const v = dot(sub(this.vt, this.vh), n); add(this.vh, n, v * WH / W); add(this.vt, n, -v * WT / W);
  }
}

/** Contact des deux lames. Rend l'impulsion du choc, ou null. `mem` retient de quel côté elles se trouvent. */
export function cross(a, b, mem, cede = false) {      // cede : b se faufile, elle s'efface sans pousser l'autre
  const [s, t, d] = closest(a.h, a.t, b.h, b.t), l = len(d), was = mem.d; let n, deep;
  const through = was && dot(was, d) <= 1e-9 && len(was) + l < 0.24;      // passées l'une à travers l'autre entre deux instants
  if (through) { n = unit(was); deep = THICK + l; } else { n = l > 1e-6 ? unit(d) : [1, 0, 0]; deep = THICK - l; }
  if (deep <= 0) { mem.d = d; mem.on = false; return null; }
  const wa = cede ? 1e-6 : a.w(s), wb = b.w(t), W = wa + wb, vr = sub(a.v(s), b.v(t)), vn = dot(vr, n);
  if (!cede) a.shift(n, deep * wa / W, s); b.shift(n, -deep * wb / W, t); mem.d = n.map((x) => x * THICK);
  let j = 0;
  if (vn < 0) {
    j = -vn * (vn < -0.6 ? 1.38 : 1) / W; if (!cede) a.push(n, j, s); b.push(n, -j, t);
    const slide = add([...vr], n, -vn), vs = len(slide); if (vs > 0.05) { const f = Math.min(0.12 * j, vs / W); if (!cede) a.push(unit(slide), -f, s); b.push(unit(slide), f, t); }
    if (vn < -0.8) { add(a.vf, n, Math.min(3, -vn * 0.35)); add(b.vf, n, -Math.min(3, -vn * 0.35)); }
  }
  const fresh = !mem.on; mem.on = true;
  return { p: a.at(s), n, s, t, hit: -vn, fresh, slide: len(vr), la: wa / W, lb: wb / W };
}
/** La coquille arrête la lame qui file vers la main. */
export function shell(a, b) {
  const d1 = sub(a.t, a.h), s = clamp(dot(sub(b.h, a.h), d1) / dot(d1, d1), 0, 1), d = sub(a.at(s), b.h), l = len(d);
  if (l >= SHELL || l < 1e-6) return null;
  const n = unit(d), v = dot(sub(a.v(s), b.vh), n); a.shift(n, SHELL - l, s); if (v < 0) a.push(n, -v / a.w(s), s);
  return -v > 0.8 ? { p: a.at(s), n, s, t: 0, hit: -v, fresh: true, slide: 0, la: 1, lb: 0 } : null;
}
/** La pointe et la lame contre un corps [zone, a, b, rayon][] : rend la touche si la pointe s'y plante vraiment. */
export function flesh(a, parts, vb, appuyee) {
  if (a.pin) return null;
  for (const [zone, p, q, r] of parts) {
    const ax = sub(q, p), k = clamp(dot(sub(a.t, p), ax) / (dot(ax, ax) || 1), 0, 1), c = mix(p, q, k), d = sub(a.t, c), l = len(d);
    const pousse = appuyee === zone; if (appuyee && !pousse) continue;
    if (l < r + (pousse ? 0.025 : 0)) {
      const n = l > 1e-6 ? unit(d) : [0, 0, -1]; if (pousse && -dot(a.dir, n) < 0.35) n.splice(0, 3, ...unit([n[0] * 0.8, n[1] * 0.5, -Math.sign(a.dir[2])]));      // poussée de biais : elle se plante de face
      const into = -dot(sub(a.vt, vb), n), face = -dot(a.dir, n);
      a.t.splice(0, 3, ...add([...c], n, r)); if (into > 0) add(a.vt, n, into);
      a.press = face > 0.3 ? (a.press || 0) + 1 : 0;
      if (pousse || (a.taille || a.estoc) && a.grip > 0.2 || face > 0.3 && (into > 0.4 || a.press > 8) && a.grip > 0.3) { a.press = 0; a.pin = { zone, off: sub(a.t, c), k }; a.vt = [...vb]; return { zone, p: [...a.t], n, into: Math.max(into, 0.51) }; }     // droite et appuyée : elle compte
      continue;
    }
    if (zone === 'main') continue;
    const [s, u, e] = closest(a.h, a.t, p, q), m = len(e);                                                 // la lame ne traverse personne
    if (a.taille && s > 0.62 && m < r && a.grip > 0.2) { const n = m > 1e-6 ? unit(e) : [0, 0, -1], c = mix(p, q, u); a.press = 0; a.pin = { zone, off: sub(a.t, c), k: u }; a.vt = [...vb]; return { zone, p: add([...c], n, r), n, into: 1 }; }      // une coupe touche du tranchant, pas seulement de la pointe
    if (m < r * 0.9 && s > 0.3 && !appuyee) { const n = unit([e[0] || 1e-3, e[1] * 0.4, 0]); a.shift(n, Math.min(0.02, r * 0.9 - m), s); const v = dot(sub(a.v(s), vb), n); if (v < 0) a.push(n, -v / a.w(s), s); }
  }
  return null;
}
/** Cette lame, tendue droit devant, trouverait-elle le corps ? */
export function aimed(a, parts, far = 0.9) {
  const e = add([...a.t], a.dir, far); return parts.some(([z, p, q, r]) => z !== 'main' && len(closest(a.h, e, p, q)[2]) < r);
}
