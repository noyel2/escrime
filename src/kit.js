import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// La maquette : tout un décor dans un seul objet. La lumière du lieu (ciel, soleil, lanternes) est peinte une fois sur chaque point,
// à la construction ; ensuite, un village entier ne coûte à l'image qu'un seul dessin.
const { PI, sin, cos, sqrt, max, min, abs, floor } = Math;
export const rng = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const C = new THREE.Color(), hex = (c) => { C.set(c); return [C.r, C.g, C.b]; };
const stash = new Map(), shape = (k, make) => { let g = stash.get(k); if (!g) { g = make(); if (g.index) g = g.toNonIndexed(); g = { p: g.attributes.position.array, n: g.attributes.normal.array }; stash.set(k, g); } return g; };

/** Une boîte à outils de volumes. Couleur, puis options : ry rx rz (rotations), sx sy sz (étirement), glow (brille par lui-même), r (arrondi), jit (nuance d'un objet à l'autre), top (couleur du haut). */
/** Le bout du décor est tourné vers le regard du combat, qui file de biais : tout ce qui se trouve au-delà de z = 8,2 pivote d'un bloc. */
export const FOND = 8.2, PIVOT = [-1.3, -3];
export const bout = (x, z, deg) => { if (!deg || z <= FOND) return [x, z, 0]; const a = deg * PI / 180, X = x - PIVOT[0], Z = z - PIVOT[1]; return [PIVOT[0] + X * cos(a) + Z * sin(a), PIVOT[1] - X * sin(a) + Z * cos(a), a]; };
export const pivot = (deg) => new THREE.Matrix4().makeTranslation(PIVOT[0], 0, PIVOT[1]).multiply(new THREE.Matrix4().makeRotationY(deg * PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-PIVOT[0], 0, -PIVOT[1]));
export function kit(seed = 11, tourne = 0) {
  const P = [], N = [], K = [], G = [], rnd = rng(seed), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), T = new THREE.Vector3(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let base = new THREE.Matrix4(), fond = 0; const B = pivot(tourne), centre = (p) => { let q = 0; for (let i = 2; i < p.length; i += 3) q += p[i]; return q / p.length * 3; };
  function put(geo, x, y, z, color, o = {}) {
    const { p, n } = geo; if (tourne && !fond && (z || (geo.m ??= centre(p))) > FOND) { base = B; fond++; put(geo, x, y, z, color, o); base = new THREE.Matrix4(); fond--; return; }
    M.compose(T.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)).premultiply(base); nm.getNormalMatrix(M);
    const [r, g, b] = hex(color), j = 1 + (rnd() - 0.5) * (o.jit ?? 0.08), t = o.top && hex(o.top); let lo = 1e9, hi = -1e9; if (t) for (let i = 1; i < p.length; i += 3) { lo = min(lo, p[i]); hi = max(hi, p[i]); }
    for (let i = 0; i < p.length; i += 3) {
      v.set(p[i], p[i + 1], p[i + 2]); const q = t ? (v.y - lo) / (hi - lo) : 0; v.applyMatrix4(M); P.push(v.x, v.y, v.z); v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      if (t) K.push((r + (t[0] - r) * q) * j, (g + (t[1] - g) * q) * j, (b + (t[2] - b) * q) * j); else K.push(r * j, g * j, b * j); G.push(o.glow || 0);
    }
  }
  const cut = (l) => max(1, min(24, Math.round(l / 1.1)));
  const k = {
    rnd, pick: (a) => a[floor(rnd() * a.length)],
    box(w, h, d, x, y, z, c, o = {}) { put(o.r ? shape(['r', w, h, d, o.r].join(), () => new RoundedBoxGeometry(w, h, d, 2, o.r)) : shape(['b', w, h, d].join(), () => new THREE.BoxGeometry(w, h, d, cut(w), cut(h), cut(d))), x, y, z, c, o); },
    cyl(r0, r1, h, x, y, z, c, o = {}) { const n = o.n || 14; put(shape(['c', r0, r1, h, n, o.open].join(), () => new THREE.CylinderGeometry(r0, r1, h, n, cut(h), !!o.open)), x, y, z, c, o); },
    cone(r, h, x, y, z, c, o = {}) { k.cyl(0.001, r, h, x, y, z, c, o); },
    ball(r, x, y, z, c, o = {}) { const n = o.n || 14; put(shape(['s', r, n].join(), () => new THREE.SphereGeometry(r, n, floor(n * 0.7))), x, y, z, c, o); },
    lathe(pts, x, y, z, c, o = {}) { put(shape('l' + pts.join() + (o.n || 16), () => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(o.fine || 14).map((q) => q.setX(max(0, q.x))), o.n || 16)), x, y, z, c, o); },
    ring(r, t, x, y, z, c, o = {}) { put(shape(['t', r, t, o.arc, o.n].join(), () => new THREE.TorusGeometry(r, t, 7, o.n || 24, o.arc || PI * 2)), x, y, z, c, o); },
    tube(pts, r, c, o = {}) { put(shape('u' + pts.join() + r, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), o.fine || pts.length * 5, r, o.n || 6)), 0, 0, 0, c, o); },
    /** Un profil plat extrudé : [[x, y], …], épaisseur d. */
    slab(pts, d, x, y, z, c, o = {}) { put(shape('e' + pts.join() + d, () => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)), x, y, z, c, o); },
    /** Une surface libre : f(u, v) → [x, y, z], n × m mailles, vue des deux côtés. */
    sheet(f, n, m, c, o = {}) { const g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + 0.5, p.getY(i) + 0.5)); g.computeVertexNormals(); const q = g.toNonIndexed(), a = { p: q.attributes.position.array, n: q.attributes.normal.array }; put(a, 0, 0, 0, c, o); const b = { p: new Float32Array(a.p.length), n: a.n.map((w) => -w) }; for (let i = 0; i < a.p.length; i += 9) for (const [s, t] of [[0, 0], [3, 6], [6, 3]]) for (let e = 0; e < 3; e++) b.p[i + s + e] = a.p[i + t + e]; put(b, 0, 0, 0, o.dos || c, o); },
    /** Un groupe posé quelque part, tourné. */
    at(x, y, z, ry, f, s = 1) { const was = base; base = (tourne && !fond && z > FOND ? B : was).clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); fond++; f(k); fond--; base = was; },
    bout: ([x, y, z]) => { const [X, Z] = bout(x, z, fond ? 0 : tourne); return [X, y, Z]; },
    get count() { return P.length / 3; },
    /** Peint la lumière et livre l'objet. lum : { sky, ground, sun, dir, lamps: [[x, y, z, couleur, portée, force]], fade } */
    bake(lum) {
      const n = P.length / 3, out = new Float32Array(n * 3), sky = hex(lum.sky), gr = hex(lum.ground), sun = hex(lum.sun || '#000'), [sx, sy, sz] = (() => { const d = lum.dir || [0, 1, 0], l = Math.hypot(...d); return d.map((q) => q / l); })(), lamps = (lum.lamps || []).map(([x, y, z, c, r, f = 1]) => { const [X, Z] = bout(x, z, tourne); return [X, y, Z, c, r, f]; }).map(([x, y, z, c, r, f]) => [x, y, z, ...hex(c).map((q) => q * f), 1 / (r * r), r * r * 9]);
      for (let i = 0; i < n; i++) {
        const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2], a = N[j], b = N[j + 1], c = N[j + 2], h = b * 0.5 + 0.5, d = max(0, a * sx + b * sy + c * sz), ao = 0.62 + 0.38 * min(1, max(0, y) / 1.1);
        let R = (gr[0] + (sky[0] - gr[0]) * h) * ao + sun[0] * d, V = (gr[1] + (sky[1] - gr[1]) * h) * ao + sun[1] * d, B = (gr[2] + (sky[2] - gr[2]) * h) * ao + sun[2] * d;
        for (const [lx, ly, lz, r, g, bl, q, far] of lamps) { const X = lx - x, Y = ly - y, Z = lz - z, D = X * X + Y * Y + Z * Z; if (D > far) continue; const l = sqrt(D) || 1, w = max(0, 0.25 + 0.75 * (X * a + Y * b + Z * c) / l) / (1 + D * q * 3) * (1 - D / far); R += r * w; V += g * w; B += bl * w; }
        const e = G[i]; out[j] = K[j] * (e || R); out[j + 1] = K[j + 1] * (e || V); out[j + 2] = K[j + 2] * (e || B);
      }
      const c8 = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) c8[i * 4 + c] = min(255, sqrt(max(0, out[i * 3 + c]) / 2) * 255); c8[i * 4 + 3] = 255; }      // racine carrée : les ombres gardent leur finesse
      return souder(P, c8, n);
    },
  };
  return k;
}

/** Les points confondus n'en font plus qu'un : deux fois moins de mémoire, et bien moins de travail pour la carte graphique. */
function souder(P, c8, n) {
  let size = 1; while (size < n * 2) size *= 2; const table = new Int32Array(size).fill(-1), idx = new Uint32Array(n), keep = new Uint32Array(n), t32 = new Uint32Array(c8.buffer), X = new Int32Array(n * 3); let m = 0; for (let i = 0; i < n * 3; i++) X[i] = Math.round(P[i] * 2000);
  for (let i = 0; i < n; i++) {
    const a = X[i * 3], b = X[i * 3 + 1], c = X[i * 3 + 2], t = t32[i]; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(t, 2654435761)) & (size - 1), k;
    while ((k = table[h]) >= 0) { const j = keep[k]; if (t32[j] === t && X[j * 3] === a && X[j * 3 + 1] === b && X[j * 3 + 2] === c) break; h = (h + 1) & (size - 1); } if (k < 0) { k = table[h] = m; keep[m++] = i; } idx[i] = k;
  }
  const p = new Float32Array(m * 3), c = new Uint8Array(m * 4), c32 = new Uint32Array(c.buffer); for (let k = 0; k < m; k++) { const i = keep[k]; p[k * 3] = P[i * 3]; p[k * 3 + 1] = P[i * 3 + 1]; p[k * 3 + 2] = P[i * 3 + 2]; c32[k] = t32[i]; } return { p, c, i: idx };
}
/** Le décor peint, posé dans la scène. */
export function pose(root, { p, c, i }) {
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(i, 1)); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('teint', new THREE.BufferAttribute(c, 4, true)); g.computeBoundingSphere(); const u = { value: 1 }, t = { value: new THREE.Color(0) }, m = new THREE.MeshBasicMaterial();
  m.onBeforeCompile = (s) => { s.uniforms.uJour = u; s.uniforms.uTouche = t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 teint;varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = teint.rgb*teint.rgb*2.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;uniform float uJour;uniform vec3 uTouche;').replace('#include <color_fragment>', 'diffuseColor.rgb = vT*uJour + vT*uTouche;'); };
  m.customProgramCacheKey = () => 'maquette'; const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; root.add(o); return [u, t];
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
export function clouds(x, W, H, n, c, r = rng(9), y0 = 0.35, y1 = 0.8) { for (let i = 0; i < n; i++) { const X = r() * W, Y = H * (y0 + r() * (y1 - y0)), L = (0.05 + r() * 0.12) * W; for (let j = 0; j < 9; j++) { const a = (j / 8 - 0.5), g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${c},.2)`); g.addColorStop(1, `rgba(${c},0)`); x.save(); x.translate(X + a * L, Y + sin(j * 2.1 + i) * H * 0.012); x.scale(L * 0.24, H * 0.035 * (1 - abs(a))); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); } } }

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
