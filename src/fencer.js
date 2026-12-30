import { GESTES, jouer } from './gestes.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ombrer, silhouette, grossir } from './affine.js';
import { V, vinyl, cloth, mesh, lathe } from './shapes.js';
import { BLADE } from './steel.js';
import { aspis } from './armes2.js';
import { Fouet, MANCHE, khanjar } from './fouet.js';
import { FILS, forger, grande, PRISES, LONGUEURS, TALONS, cambre, CENTRE, dague, flammes, fourreau, heron } from './armes.js';
import { coiffe, PARURES } from './coiffes.js';
import { Etoffe } from './etoffe.js';
import { limb, ball, melt, smin, smax, skin, weigh, tailor, shade } from './sculpt.js';

const { lerp, clamp } = THREE.MathUtils;
const CREAM = '#fbf6ee';
export { BLADE };

/** Sculpter coûte cher, teindre presque rien : une forme déjà taillée se réutilise, et changer de tenue est immédiat. */
const SHAPES = new Map(), VOID = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), small = typeof navigator !== 'undefined' && navigator.deviceMemory <= 3;
let list = null;
function memo(key, make) {
  if (list) { list.push([key, make]); return VOID; }
  let g = SHAPES.get(key); if (g) { SHAPES.delete(key); SHAPES.set(key, g); return g; }
  return adopt(key, pack(make()));
}
/** Les formes d'un corps, sans rien sculpter : [nom, fabrique]. */
export function gather(look) { const l = list = []; try { new Fencer(look); } finally { list = null; } return l; }
/** Une forme légère, prête pour la carte graphique et pour voyager d'un cœur à l'autre : { a : attributs, i : triangles, s : sphère }. */
export function pack(g) {
  const a = {}, n = g.attributes.position.count, four = (src, T, k, last) => { const t = new T(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) t[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, src[i * 3 + c])) * k); t[i * 4 + 3] = last; } return t; };
  for (const [name, q] of Object.entries(g.attributes)) a[name] = name === 'normal' ? [four(q.array, Int16Array, 32767, 0), 4, true] : name === 'color' ? [four(q.array, Uint8Array, 255, 255), 4, true] : name === 'skinWeight' ? [Uint16Array.from(q.array, (v) => Math.round(v * 65535)), 4, true] : name === 'skinIndex' ? [Uint8Array.from(q.array), 4, false] : [q.array, q.itemSize, false];
  g.computeBoundingSphere(); const { center: c, radius } = g.boundingSphere; const [i, n0] = ombrer(g.index.array, g.attributes.position.array); return { a, i, n: n0, s: [c.x, c.y, c.z, radius] };
}
/** Une forme arrive : elle rejoint la réserve. */
export function adopt(key, { a, i, s, n: n0 }) {
  if (SHAPES.has(key)) return SHAPES.get(key); const g = new THREE.BufferGeometry(); for (const n in a) g.setAttribute(n, new THREE.BufferAttribute(...a[n])); g.setIndex(new THREE.BufferAttribute(i, 1)); g.boundingSphere = new THREE.Sphere(V(s[0], s[1], s[2]), s[3]); g.userData.shared = true; silhouette(g, n0 ?? i.length);
  SHAPES.set(key, g); if (SHAPES.size > (small ? 130 : 280)) { const [k, o] = SHAPES.entries().next().value; SHAPES.delete(k); o.dispose(); }      // encore à l'écran ? three.js le renverra de lui-même à la carte graphique
  return g;
}
export const owns = (k) => (k ? SHAPES.has(k) : [...SHAPES.keys()]);

/** Matière dont les motifs sont peints à partir de la pose de repos (vRest) : nets à toute distance. */
function painted(color, paint, uniforms = {}, o = {}) {
  const { lisse, souple, ...mat } = o, m = cloth(color, mat);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    // La bavette est cousue au masque, mais son bas repose sur la poitrine et la suit
    if (souple) { s.uniforms.uSouple = { value: souple }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uSouple;').replace('vRest = position;', 'vRest = position; { float ws = smoothstep(-.13,-.27,position.y)*.72; transformed = mix(transformed, (uSouple*vec4(transformed,1.)).xyz, ws); }'); }
    const decl = Object.entries(uniforms).map(([k, u]) => `uniform ${u.value.isTexture ? 'sampler2D' : u.value.isColor ? 'vec3' : u.value.isVector4 ? 'vec4' : 'float'} ${k};`).join('\n');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;\n${decl}\nfloat edge(float d){float w=fwidth(d)*.7+1e-5;return smoothstep(-w,w,d);}\nfloat line(float d,float r){return 1.-edge(abs(d)-r);}
float fold(float d,float r){float w=fwidth(d)*1.6,q=r*r+w*w;return exp(-d*d/q)*r/sqrt(q)*(1.-smoothstep(r*.8,r*2.5,w));}
float gHgt=0.;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection;
        vec3 gr = sign(det) * (dFdx(gHgt) * r1 + dFdy(gHgt) * r2); normal = normalize(abs(det) * normal + gr); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p = vRest; vec3 c = diffuseColor.rgb; ${paint}
        // Le tissu : une trame serrée qu'on ne voit que de près, et des teintes jamais tout à fait plates
        ${o.lisse ? '' : `{ vec2 q = vec2(p.x + p.z, p.y) * 340.; float w = max(fwidth(q.x), fwidth(q.y)), n = 1. - smoothstep(.12, .42, w); c *= 1. - .07 * (sin(q.x * 6.2832) * sin(q.y * 6.2832) * .5 + .5) * n;
        vec3 z = p * 9.; float m = sin(z.x * 1.7 + sin(z.y * 1.3)) * sin(z.y * 1.1 + sin(z.z * 1.9)) ; c *= 1. + .035 * m; }`} diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => (o.lisse ? 'l' : '') + (souple ? 's' : '') + paint;
  return m;
}
const CORDE = ['a', 'vol', 'arme', 'cote', 'u', 'jet', 'prise', 'large', 'sens'];
const col = (c) => ({ value: new THREE.Color(c) });

// ---------------------------------------------------------------- Épée
const N = 22;
const bare = typeof document === 'undefined';                // dans l'atelier, pas de toile : on n'y peint rien
const holes = (() => { let t; return () => t ||= bare ? new THREE.Texture() : (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 128; x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#0a0a0e'; for (let r = 0; r < 4; r++) for (let i = 0; i < 20; i++) { x.beginPath(); x.ellipse((i + (r % 2) / 2 + 0.25) * 25.6, 26 + r * 25, 7.5, 8.5, 0, 0, 7); x.fill(); } const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; return q; })(); })();
/** Hache, sabre courbe, espadon, lance : tout ce qui dépasse de la main plie et fouette d'une pièce. */
function arme(g, K, o) {
  const L = g.L = o.L || LONGUEURS[K], l = forger(K, L, o).map(([geo, m]) => { const q = mesh(geo, m, g); q.frustumCulled = false; return [geo.attributes.position, geo.attributes.position.clone()]; }); g.prise = PRISES[K]; g.talon = TALONS[K]; g.fil = FILS[K]; g.cambre = (z) => cambre(K, z, L); if (K === 'baton' && !bare) for (const f of g.feux = flammes(L)) g.add(f);
  let bent = '0'; g.setBend = (h, squash = 0, side = 0) => { const now = `${h.toFixed(4)},${squash.toFixed(4)},${side.toFixed(4)}`; if (now === bent || Math.abs(h) + squash + Math.abs(side) < 1e-4 && bent === '0') return; bent = Math.abs(h) + squash + Math.abs(side) < 1e-4 ? '0' : now; for (const [p, r] of l) { for (let i = 0; i < p.count; i++) { const z = r.getZ(i), t = clamp((z - 0.1) / (L - 0.1), 0, 1), k = Math.sin(Math.PI * t ** 1.15); p.setXYZ(i, r.getX(i) + side * k, r.getY(i) + h * k, z - squash * t); } p.needsUpdate = true; } };
  return g;
}
/** Une vraie lame d'épée : trois arêtes, une gorge sur le dessus, un talon large qui s'affine vite puis file jusqu'au bouton. `gras` : l'épaisseur du liseré. */
const FINES = new Set(['coupe', 'ajouree', 'quillons', 'branches']);
const TEINTE = new THREE.Color();
function lameFine(gras = 0) {
  const T = [[-1, 0.62], [-0.3, 0.2], [0.3, 0.2], [1, 0.62], [0, -1]], pos = [], nor = [], idx = [], M = 40, r = (t) => 0.0024 + 0.0084 * (1 - t) ** 1.5, at = ([x, y], t) => [x * (r(t) + gras), y * (r(t) * 0.86 + gras), t];
  for (let s = 0; s < 5; s++) { const a = T[s], b = T[(s + 1) % 5], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], base = pos.length / 3; for (let i = 0; i <= M; i++) { pos.push(...at(a, i / M), ...at(b, i / M)); nor.push(...n, 0, ...n, 0); if (i < M) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** `o` : kind (coupe, ajouree, quillons, branches), cup, rim, grip, blade. La lame a toujours la même longueur : on choisit une épée, pas un avantage de portée. */
export function epee(color, o = {}) {
  const g = new THREE.Group(), K = o.kind || 'coupe', metal = (c, r = 0.28) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.6, roughness: r, side: THREE.DoubleSide });
  if (grande(K)) return arme(g, K, o);
  const steel = K === 'plasma' ? new THREE.MeshBasicMaterial({ color: o.blade, fog: false }) : new THREE.MeshStandardMaterial({ color: o.blade || '#eef3f7', metalness: 0.55, roughness: 0.2, side: THREE.DoubleSide }), cup = metal(o.cup || '#e4e9ee'), rim = o.rim ? metal(o.rim) : K === 'coupe' ? vinyl(color) : cup;
  if (K === 'ajouree') { cup.map = holes(); cup.roughness = 0.35; }
  const arc = (r, t, from, len, at, rot) => mesh(new THREE.TorusGeometry(r, t, 8, 30, len).rotateZ(from), cup, g, at, rot), knob = (r, at) => mesh(new THREE.SphereGeometry(r, 16, 12), cup, g, at);
  if (K === 'quillons') {                                   // épée de cour : double coquille, deux quillons, un arc de jointure
    mesh(lathe([[0.012, 0.012], [0.04, 0.012], [0.062, 0.002], [0.066, -0.006]]).scale(1.15, 1, 0.8), cup, g, V(0, 0, 0.078), [Math.PI / 2, 0, 0]);
    mesh(new THREE.CapsuleGeometry(0.0052, 0.15, 6, 12), cup, g, V(0, 0, 0.052), [0, 0, Math.PI / 2]); for (const x of [-0.08, 0.08]) knob(0.0105, V(x, 0, 0.052));
    arc(0.076, 0.0048, Math.PI, Math.PI, V(0, -0.004, -0.024), [0, Math.PI / 2, 0]);
  } else if (K === 'branches') {                            // rapière : des anneaux d'acier s'enroulent devant la main
    mesh(lathe([[0.012, 0.02], [0.034, 0.018], [0.05, 0.004], [0.054, -0.004]]), cup, g, V(0, 0, 0.085), [Math.PI / 2, 0, 0]);
    arc(0.074, 0.0046, 0, Math.PI * 2, V(0, 0, 0.056)); arc(0.06, 0.004, 0, Math.PI * 2, V(0, 0, 0.078)); arc(0.068, 0.0042, -0.6, 3.4, V(0, -0.008, 0.03), [0.5, 0.25, 0]);
    mesh(new THREE.CapsuleGeometry(0.005, 0.21, 6, 12), cup, g, V(0, 0, 0.05), [0, 0, Math.PI / 2 + 0.12]); for (const s of [-1, 1]) knob(0.011, V(s * 0.109, -s * -0.013, 0.05));
    arc(0.08, 0.0048, Math.PI, Math.PI, V(0, -0.004, -0.026), [0, Math.PI / 2, 0]);
  } else if (K === 'sabre') {                                // coutelas : une coquille pleine qui enveloppe la main
    mesh(lathe([[0.012, 0.022], [0.05, 0.016], [0.078, -0.004], [0.086, -0.026]]).scale(1, 1, 0.86), cup, g, V(0, 0, 0.076), [Math.PI / 2, 0, 0]);
    for (const x of [-0.034, 0, 0.034]) arc(0.082, 0.0062, Math.PI, Math.PI, V(x * 0.8, -0.006, -0.024), [0, Math.PI / 2, x * 8]); mesh(new THREE.CapsuleGeometry(0.0065, 0.1, 6, 12), cup, g, V(0, 0.062, 0.06), [0.5, 0, 0]); knob(0.012, V(0, 0.09, 0.076));
  } else if (K === 'katana') {                              // garde ronde ajourée, longue poignée tressée
    mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.008, 40).scale(1, 1, 1.12), cup, g, V(0, 0, 0.066), [Math.PI / 2, 0, 0]); mesh(new THREE.TorusGeometry(0.056, 0.005, 8, 40).scale(1, 1.12, 1), rim, g, V(0, 0, 0.066)); mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.05, 20), rim, g, V(0, 0, 0.094), [Math.PI / 2, 0, 0]);
    mesh(new THREE.CapsuleGeometry(0.0165, 0.2, 6, 14), vinyl(o.grip || '#1b1c24'), g, V(0, 0, -0.075), [Math.PI / 2, 0, 0]); for (let i = 0; i < 7; i++) mesh(new THREE.TorusGeometry(0.0175, 0.0028, 6, 18), rim, g, V(0, 0, 0.0 - i * 0.027), [0.35 * (i % 2 ? 1 : -1), 0, 0]); knob(0.0185, V(0, 0, -0.186));
  } else if (K === 'croix') {                               // épée de chevalier : deux quillons droits, gros pommeau
    mesh(new RoundedBoxGeometry(0.21, 0.02, 0.022, 3, 0.007), cup, g, V(0, 0, 0.062)); for (const x of [-0.106, 0.106]) knob(0.0165, V(x, 0, 0.062)); mesh(new RoundedBoxGeometry(0.042, 0.026, 0.034, 3, 0.008), rim, g, V(0, 0, 0.066)); mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.02, 28), cup, g, V(0, 0, -0.122), [0, 0, Math.PI / 2]); mesh(new THREE.SphereGeometry(0.013, 14, 10), rim, g, V(0, 0, -0.122), null, [1.7, 1, 1]);
  } else if (K === 'glaive') {                              // garde de bois et de bronze, courte et ronde
    mesh(new THREE.SphereGeometry(0.052, 28, 16).scale(1.15, 0.72, 0.5), vinyl(o.grip || '#6a3a1e'), g, V(0, 0, 0.062)); mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 36).scale(1.16, 0.74, 1), cup, g, V(0, 0, 0.066)); knob(0.031, V(0, 0, -0.118));
  } else if (K === 'canne') {                              // une canne de gentleman : rien ne dit qu'elle coupe
    heron(g, cup, o);
  } else if (K === 'plasma') {                              // une source de lumière, un anneau, un trait
    mesh(new THREE.CylinderGeometry(0.026, 0.021, 0.07, 28), cup, g, V(0, 0, 0.07), [Math.PI / 2, 0, 0]); const lum = new THREE.MeshBasicMaterial({ color: o.blade }); for (const z of [0.05, 0.078]) mesh(new THREE.TorusGeometry(0.0275, 0.0038, 8, 32), lum, g, V(0, 0, z)); mesh(new THREE.TorusGeometry(0.056, 0.0065, 10, 44), cup, g, V(0, 0, 0.064)); for (let i = 0; i < 3; i++) { const a = i * 2.094; mesh(new THREE.CapsuleGeometry(0.0045, 0.03, 4, 8), cup, g, V(Math.cos(a) * 0.041, Math.sin(a) * 0.041, 0.064), [0, 0, a + Math.PI / 2]); }
  } else {       // coquille d'épée : un bol profond de 13,5 cm, son bord roulé, l'écrou et le coussin qui tiennent la lame
    mesh(lathe([[0.008, 0.034], [0.026, 0.032], [0.045, 0.024], [0.059, 0.008], [0.0655, -0.014], [0.0672, -0.03]]), cup, g, V(0, 0, 0.085), [Math.PI / 2, 0, 0]); mesh(new THREE.TorusGeometry(0.0668, 0.0022, 8, 44), rim, g, V(0, 0, 0.055)); mesh(new THREE.CylinderGeometry(0.007, 0.0105, 0.012, 20), cup, g, V(0, 0, 0.122), [Math.PI / 2, 0, 0]);
    mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.006, 32), vinyl('#2b2f3a'), g, V(0, 0, 0.084), [Math.PI / 2, 0, 0]);
  }
  const fine = FINES.has(K), geo = fine ? lameFine() : new THREE.CylinderGeometry(0.0032, 0.0078, 1, 10, N).translate(0, 0.5, 0).rotateX(Math.PI / 2), rest = geo.attributes.position.clone();
  const blade = mesh(geo, steel, g); blade.frustumCulled = false;
  // Un liseré sombre : la lame se lit sur une veste blanche comme sur la piste
  const halo = mesh(fine ? lameFine(0.0062) : new THREE.CylinderGeometry(0.0066, 0.0112, 1, 10, N).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(K === 'plasma' ? { color: o.blade, transparent: true, opacity: 0.35, side: THREE.BackSide } : { color: fine ? '#070a16' : '#1b2140', side: THREE.BackSide }), g), edge = halo.geometry.attributes.position.clone(); halo.frustumCulled = halo.castShadow = false;
  // Sa lumière est dans la scène, pas par-dessus : une lame, un bras ou un corps qui passe devant la cache
  const aura = fine && mesh(lameFine(0.011), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), g); if (aura) { aura.frustumCulled = aura.castShadow = aura.receiveShadow = aura.visible = false; aura.renderOrder = 3; }
  g.luire = (k, c) => { if (!steel.emissive) return; steel.emissive.set(c); steel.emissiveIntensity = 0.95 * k; if (fine) steel.color.set(o.blade || '#eef3f7').lerp(TEINTE.set(c), Math.min(0.8, 1.1 * k)); if (aura) { aura.visible = k > 0.02; aura.material.color.set(c); aura.material.opacity = 0.13 * Math.min(1.6, k); } };
  const tip = fine ? new THREE.Group() : mesh(new THREE.SphereGeometry(0.0125, 14, 10), vinyl(color), g);
  if (fine) {      // la pointe d'arrêt : le ruban, le barillet d'acier, et le bouton plat qui rentre quand on touche
    g.add(tip); const cyl = (a, b, l, z, m) => mesh(new THREE.CylinderGeometry(a, b, l, 16).rotateX(Math.PI / 2), m, tip, V(0, 0, z)); cyl(0.0036, 0.0032, 0.07, -0.055, vinyl(color)); cyl(0.0041, 0.0041, 0.018, -0.011, cup); cyl(0.0024, 0.0024, 0.004, 0, steel); cyl(0.004, 0.004, 0.0035, 0.0032, steel);
  }
  if (K !== 'canne' && (K !== 'coupe' || o.cup)) mesh(new THREE.SphereGeometry(fine ? 0.0155 : 0.019, 16, 12), K === 'coupe' || K === 'ajouree' ? rim : cup, g, V(0, 0, -0.112));
  if (K !== 'canne') mesh(new THREE.CapsuleGeometry(0.016, 0.15, 6, 14), vinyl(o.grip || '#23262f'), g, V(0, 0, -0.02), [Math.PI / 2, 0, 0]);
  g.L = BLADE; const L = BLADE - 0.1, large = aura && aura.geometry.attributes.position.clone();
  // Deux courbes : la lame plie quand elle touche (arc), et fouette sous les chocs (la pointe traîne)
  let bent = ''; g.setBend = (h, squash = 0, side = 0) => {
    const now = `${h.toFixed(5)},${squash.toFixed(5)},${side.toFixed(5)}`; if (now === bent) return; bent = now;
    for (const [p, r] of [[geo.attributes.position, rest], [halo.geometry.attributes.position, edge], ...(aura ? [[aura.geometry.attributes.position, large]] : [])]) {
      for (let i = 0; i < p.count; i++) { const t = Math.max(0, r.getZ(i)), k = Math.sin(Math.PI * t ** 1.15); p.setXYZ(i, r.getX(i) + side * k, r.getY(i) + h * k, 0.1 + t * (L - squash)); }
      p.needsUpdate = true;
    }
    tip.position.set(0, 0, 0.1 + L - squash);
  };
  g.setBend(0);
  /** La lame au feu : 0 l'acier froid, 1 rouge, 2 orange, 3 blanche. */
  const RED = new THREE.Color('#ff2a08'), WHITE = new THREE.Color('#ffd9a0'), sombre = new THREE.Color('#1b2140');
  g.chauffe = (k) => { if (!steel.emissive) return; steel.emissive.copy(RED).lerp(WHITE, Math.max(0, Math.min(1, (k - 0.8) / 2.2))); steel.emissiveIntensity = Math.min(1, k) * (0.7 + 0.5 * k); halo.material.color.copy(sombre).lerp(RED, Math.min(1, k * 0.6)); };
  return g;
}

// ---------------------------------------------------------------- Tête
const HEAD = 1.17, HR = 0.01;       // finesse de sculpture de la tête
function makeHead(o) {
  const g = new THREE.Group(), b = o.build, J = b.jaw, F = o.femme ? 1 : 0, parts = { lids: [], brows: [], eyes: [] };
  const face = melt([
    [ball([0, 0.045, -0.012], 0.112, 0.118, 0.128), 0.01],
    [ball([0, -0.052, 0.03], J, 0.07, 0.082), 0.07], [ball([0, -0.098, 0.066], J * 0.42, 0.026, 0.03), 0.045],
    [ball([-0.056, -0.028, 0.07], 0.036, 0.032, 0.03), 0.04], [ball([0.056, -0.028, 0.07], 0.036, 0.032, 0.03), 0.04],
    [limb([-0.06, 0.052, 0.092], [0.06, 0.052, 0.092], 0.016 - 0.006 * F, 0.016 - 0.006 * F), 0.04],
    [limb([0, 0.022, 0.112], [0, -0.016, 0.137], 0.01, 0.0185 - 0.004 * F), 0.018],
    [ball([-0.015, -0.02, 0.126], 0.011, 0.009, 0.011), 0.01], [ball([0.015, -0.02, 0.126], 0.011, 0.009, 0.011), 0.01],
    [limb([-0.017, -0.066, 0.106], [0.017, -0.066, 0.106], 0.0075, 0.0075), 0.014],
    [ball([-0.115, 0.012, -0.012], 0.014, 0.032, 0.022), 0.012], [ball([0.115, 0.012, -0.012], 0.014, 0.032, 0.022), 0.012],
    [limb([0, -0.02, -0.025], [0, -0.25, -0.03], b.neck * 0.78, b.neck * 0.8), 0.05],
  ]);
  const tone = new THREE.Color(o.skin), warm = tone.clone().lerp(new THREE.Color('#e2523c'), 0.3), lip = tone.clone().lerp(new THREE.Color('#b8323a'), F ? 0.6 : 0.32);
  mesh(memo(['face', J, b.neck, F].join(), () => skin(face, [-0.15, -0.21, -0.17], [0.15, 0.19, 0.18], HR)), painted(o.skin, `
    float ax = abs(p.x);
    c = mix(c, uWarm, .55 * exp(-(pow(ax-.06,2.)+pow(p.y+.028,2.))/.0009) * step(0.,p.z) + .5*exp(-(p.x*p.x+pow(p.y+.016,2.))/.0005)*step(.1,p.z) + .4*smoothstep(.108,.125,ax));
    c = mix(c, uLip, (1.-smoothstep(.75,1.05,length(vec2(p.x/.034,(p.y+.067-ax*ax*9.)/.0075))))*step(.07,p.z)); c *= 1.-.55*line(p.y+.066-ax*ax*9.,.0011)*(1.-edge(ax-.036))*step(.07,p.z);`, { uWarm: { value: warm }, uLip: { value: lip } }, { roughness: 0.55, lisse: true }), g);

  const hair = vinyl(o.hair, { roughness: 0.7 });

  // Cheveux tassés sous le masque ; le visage, lui, ne se voit jamais
  const crown = ball([0, 0.052, -0.018], 0.124, 0.123, 0.137), top = [];
  const line = (x, y, z) => { const ax = Math.abs(x); return 0.075 - 0.012 * F + 0.25 * ax - y + Math.max(0, z + 0.02) * 0.55 - Math.max(0, -z) * 1.7; };   // implantation
  const S = o.style;
  if (S === 'court') for (let i = -2; i <= 2; i++) top.push([limb([i * 0.032, 0.15, -0.03], [i * 0.036, 0.148, 0.07], 0.026, 0.02), 0.03]);
  if (S === 'meche') for (let i = 0; i < 6; i++) top.push([limb([-0.075 + i * 0.027, 0.13, -0.05], [-0.05 + i * 0.031, 0.178 - i * 0.006, 0.075 + (i % 2) * 0.012], 0.032, 0.014), 0.014]);
  if (S === 'arriere') for (let i = 0; i < 7; i++) { const x = -0.084 + i * 0.028; top.push([limb([x * 0.85, 0.138 - x * x * 5, 0.075], [x * 0.9, 0.12, -0.125], 0.021, 0.026), 0.01]); }
  if (S === 'boucles') for (let i = 0; i < 46; i++) { const y = 1 - i / 45 * 1.0, a = i * 2.4, r = Math.sqrt(1 - y * y), q = [Math.cos(a) * r * 0.112, 0.062 + y * 0.115, -0.018 + Math.sin(a) * r * 0.122]; if (!(q[2] > 0.055 && q[1] < 0.115)) top.push([ball(q, 0.03), 0.009]); }
  if (S === 'queue') top.push([limb([0, 0.12, -0.12], [0, 0.13, -0.175], 0.034, 0.03), 0.02], [limb([0, 0.13, -0.18], [0, -0.08, -0.225], 0.042, 0.016, 0.012, 0.4), 0.02], [limb([0.03, 0.15, 0.06], [-0.1, 0.085, 0.062], 0.022, 0.017), 0.03], [limb([-0.1, 0.085, 0.062], [-0.115, -0.02, 0.045], 0.016, 0.008), 0.02], [limb([0.03, 0.15, 0.06], [0.104, 0.08, 0.058], 0.022, 0.014), 0.03], [limb([0.104, 0.08, 0.058], [0.115, -0.02, 0.045], 0.014, 0.007), 0.02]);
  if (S === 'carre') for (const s of [-1, 1]) top.push([limb([s * 0.1, 0.07, 0.0], [s * 0.112, -0.075, 0.018], 0.036, 0.032), 0.04], [limb([s * 0.05, 0.05, -0.1], [s * 0.055, -0.085, -0.085], 0.05, 0.04), 0.05], [limb([-0.045, 0.145, 0.055], [s * 0.088, 0.09, 0.066], 0.022, 0.02), 0.03]);
  const cap = S === 'boucles' ? 0.004 : 0;
  const wig = (l) => mesh(memo('hair' + S + F, () => skin((x, y, z) => smax(smin(smax(crown(x, y, z) - cap, line(x, y, z), 0.014), l(x, y, z), 0.022), z + 0.035 + y * 0.2, 0.01), [-0.18, -0.16, -0.29], [0.18, 0.24, 0.14], HR)), hair, g);
  parts.under = wig(S === 'queue' ? melt(top.slice(0, 2)) : S === 'carre' ? melt([top[1], top[4]]) : S === 'boucles' ? melt(top.filter((_, i) => i > 12)) : () => 9);   // tassés sous le masque
  const mask = makeMask(o); g.add(mask); parts.mask = mask;
  g.scale.setScalar(b.head * HEAD); g.userData = parts;
  return g;
}

// ---------------------------------------------------------------- Masque
/** Motif peint sur le treillis : chaque tireur a le sien. t : teinte du motif, q : position sur la face. */
const PAINT = {
  kumadori: 'for (int i=0;i<3;i++) { float kn = float(i); float kc = p.y-.062+kn*.05+(.018+.016*kn)*sin((ax-.03)*26.)-ax*(.62-.5*kn); float kw = (.0145-.0024*kn)*smoothstep(.012,.03,ax)*(1.-smoothstep(.06,.128-.012*kn,ax)*.85); t = max(t, 1.-edge(abs(kc)-kw)); } t = max(t, (1.-edge(ax-.0085*(1.-smoothstep(.03,.1,p.y))))*step(.012,p.y)*step(p.y,.1)); vec2 kv2 = vec2(ax-.03,p.y+.108); t = max(t, (1.-edge(abs(length(kv2)-.024)-.0055*(1.-smoothstep(-.004,.024,kv2.y))))*step(kv2.y,.012)); float ko = length(vec2(ax-.052,(p.y-.034)*1.9))-.02; c = mix(c, vec3(.012,.012,.016), line(ko,.0042)); c = mix(c, vec3(.012,.012,.016), 1.-edge(length(vec2(ax-.05,p.y-.034))-.0072));',
  corinthe: 'vec2 ce = vec2(ax-.055,p.y-.028-.16*(ax-.055)); float cl = length(vec2(ce.x,ce.y*1.9))-.036; float cs = max(ax-.0115-.02*smoothstep(-.05,-.16,p.y),p.y+.028); float cn = max(cl,-(ax-.0125)); float co2 = min(cn,cs); t = max(t, edge(co2)); c = mix(c, vec3(.012,.016,.03), 1.-edge(co2)); c = mix(c, vec3(.95,.72,.32), line(co2-.0055,.0032)); c = mix(c, vec3(.95,.72,.32), line(p.y-.082-.5*(ax-.05)*(.05-ax)*8.,.0036)*step(.012,ax)*step(ax,.115)); vec2 cv5 = vec2(ax-.092,p.y+.055); float cr5 = length(cv5), ca5 = atan(cv5.x,cv5.y); c = mix(c, vec3(.95,.72,.32), (1.-edge(abs(cr5-.004-.0032*(ca5+3.1416))-.0024))*step(cr5,.026)); c = mix(c, vec3(.95,.72,.32), (1.-edge(length(vec2(ax-.04-.024*floor((ax-.028)/.024),p.y-.118))-.0042))*step(.028,ax)*step(ax,.1));',
  paon: 'vec2 pq = vec2(p.x,p.y+.012); float pa = atan(pq.x,pq.y); for (int i=0;i<5;i++) { float pn = (float(i)-2.)*.52; vec2 pp = vec2(pq.x*cos(pn)-pq.y*sin(pn),pq.x*sin(pn)+pq.y*cos(pn))-vec2(0.,.083); float pe = length(vec2(pp.x*1.25,pp.y*.86)); t = max(t, line(pe-.0225,.0032)); c = mix(c, vec3(.0,.24,.26), 1.-edge(pe-.0165)); c = mix(c, vec3(.03,.02,.2), 1.-edge(length(pp-vec2(0.,.002))-.0088)); t = max(t, line(pp.x,.002)*step(pp.y,-.024)*step(-.066,pp.y)); } float pb = length(vec2(p.x,p.y+.026)); t = max(t, 1.-edge(pb-.0145)); t = max(t, line(pb-.0205,.0026)); for (int i=0;i<3;i++) t = max(t, 1.-edge(length(vec2(ax-.022-float(i)*.02,p.y+.062-float(i)*.009))-.0052+.0008*float(i))); t = max(t, (1.-edge(abs(p.x)*1.7+abs(p.y+.082)*.9-.0145)));',
  croissant: 'vec2 cr1 = vec2(p.x+.006,p.y-.012); float c1 = length(cr1)-.078, c2 = length(cr1-vec2(.034,.012))-.062; t = max(t, (1.-edge(c1))*edge(c2)); for (int i=0;i<4;i++) { float cn = float(i); vec2 cs = i==0?vec2(.036,.024):i==1?vec2(.062,-.026):i==2?vec2(.03,-.046):vec2(.083,.03); vec2 cq = vec2(p.x,p.y)-cs; float ca = atan(cq.x,cq.y), cf = abs(fract(ca*.63662+.5)-.5)*2.; t = max(t, 1.-edge(length(cq)-mix(.0088,.0215-.004*cn,cf*cf))); } float cb = p.y+.104-.9*p.x*p.x*8.; t = max(t, line(cb,.0026)*step(ax,.06));',
  astre: 'vec2 aq = vec2(p.x,p.y-.008); float ar3 = length(aq), at3 = atan(aq.x,aq.y); t = max(t, 1.-edge(ar3-.036)); t = max(t, line(ar3-.0445,.0028)); float af3 = abs(fract(at3*1.27324+.5)-.5)*2.; t = max(t, (1.-edge(ar3-mix(.05,.108,pow(1.-af3,1.7))))*edge(ar3-.0505)); float aw = at3+.3927+.11*sin((ar3-.05)*90.), ag = abs(fract(aw*1.27324+.5)-.5)*2.; t = max(t, (1.-edge(ar3-mix(.04,.096,1.-ag*2.4)))*edge(ar3-.0505)); c = mix(c, c*1.0, 0.);',
  oeillet: 'vec2 oq = vec2(p.x,p.y-.024); float oa = atan(oq.x,oq.y), or2 = length(oq); for (int i=0;i<3;i++) { float on = float(i), rr = .066-on*.021, op = abs(fract(oa*.7958*(1.+.25*on)+on*.31)-.5)*2.; float oe = or2-rr*(.72+.28*sqrt(max(0.,1.-op*op)))-.0016*sin(oa*(46.-on*8.)); t = max(t, line(oe,.0042)); if (i==0) t = max(t, (1.-edge(oe+.004))*.42); if (i==2) t = max(t, 1.-edge(oe+.006)); } t = max(t, line(p.x+.007*sin(p.y*34.),.0042)*step(-.12,p.y)*step(p.y,-.04)); vec2 ol = vec2(ax-.026,p.y+.082-ax*.5); t = max(t, 1.-edge(length(vec2(ol.x*.55,ol.y*1.55))-.0125));',
  koru: 'vec2 kv = vec2(ax-.047,p.y-.034); float kr = length(kv), ka2 = atan(kv.y,kv.x)/6.2832; float ks = kr-.0085-.0125*fract(ka2+.18)-.0125*floor((kr-.0085)/.0125-fract(ka2+.18)+.5); t = max(t, line(ks,.0038)*step(kr,.043)); t = max(t, 1.-edge(kr-.0075)); t = max(t, line(ax-.0085,.0042)*step(-.03,p.y)*step(p.y,.098)); float kz = abs(fract(ax*26.)-.5)/26.; for (int i=0;i<3;i++) { float kn = float(i); t = max(t, line(p.y+.052+kn*.0165-kz*1.2+ax*.12,.0036)*step(ax,.078-kn*.012)); } t = max(t, (1.-edge(abs(fract(p.y*34.)-.5)/34.-.0062))*(1.-edge(abs(ax-.108)-.008+.4*abs(fract(p.y*34.)-.5)/34.))*step(-.05,p.y));',
  rouage: 'vec2 rq = vec2(p.x,p.y-.018); float rr = length(rq), ra = atan(rq.x,rq.y); float rd = smoothstep(-.22,.22,cos(ra*12.)); t = max(t, (1.-edge(rr-.074-.013*rd))*edge(rr-.06)); t = max(t, (1.-edge(rr-.021))*edge(rr-.0095)); float rb = abs(mod(ra+.5236,1.0472)-.5236)*rr; t = max(t, (1.-edge(rb-.0042))*step(.018,rr)*step(rr,.062)); vec2 r2 = vec2(p.x-.058,p.y+.078); float rr2 = length(r2), rd2 = smoothstep(-.25,.25,cos(atan(r2.x,r2.y)*9.)); t = max(t, (1.-edge(rr2-.024-.008*rd2))*edge(rr2-.0135));',
  ble: 't = max(t, line(p.x,.0044)*step(-.125,p.y)*step(p.y,.05)); for (int i=0;i<6;i++) { float bn = float(i); vec2 bl = vec2(ax-.0145,p.y-.066+bn*.0215); bl = vec2(bl.x*.86-bl.y*.5,bl.x*.5+bl.y*.86); t = max(t, 1.-edge(length(vec2(bl.x*1.0,bl.y*.46))-.0078+.0004*bn)); vec2 bb = vec2(ax-.03-.3*(p.y-.076+bn*.0215),p.y-.076+bn*.0215); t = max(t, line(bb.x,.0018)*step(0.,bb.y)*step(bb.y,.034)); } t = max(t, 1.-edge(length(vec2(p.x,(p.y-.084)*.5))-.008)); float bc = length(vec2(p.x*.92,p.y-.004))-.104; t = max(t, line(bc,.0036)*step(.034,ax));',
  cerf: 'float cx = ax, cy = p.y-.012; float bx = .012+.062*smoothstep(-.012,.05,cy)-.02*smoothstep(.05,.1,cy); t = max(t, line(cx-bx,.0062-.028*max(0.,cy-.02))*step(-.012,cy)*step(cy,.094)); for (int i=0;i<3;i++) { float cn = float(i), c0 = .012+cn*.026, b0 = .012+.062*smoothstep(-.012,.05,c0)-.02*smoothstep(.05,.1,c0); vec2 cb = vec2(cx-b0,cy-c0); float sg = i==1?1.:-1.; cb.x *= sg; t = max(t, line(cb.y-cb.x*1.7,.0062-.06*max(0.,cb.x))*step(0.,cb.x)*step(cb.x,.022)); } vec2 cf = vec2(cx,cy+.028); t = max(t, 1.-edge(cx-.0165*(1.-smoothstep(-.004,-.036,cf.y)*.62)*step(abs(cf.y+.01),.03))); t = max(t, 1.-edge(length(vec2((cx-.025)*.62+(cf.y-.014)*.3,(cf.y-.014)*1.5))-.0075)); t *= edge(length(vec2(cx-.0085,cf.y-.002))-.0032);',
  lune: 'vec2 lc2 = vec2(p.x,p.y-.022); float l1 = length(lc2)-.072, l2 = length(lc2-vec2(0.,.026))-.06; t = max(t, (1.-edge(l1))*edge(-l2)*edge(l2)); t = max(t, (1.-edge(max(l1,-l2)))); vec2 ls = vec2(p.x,p.y-.046); float la2 = atan(ls.x,ls.y), lr = length(ls), lq2 = abs(fract(la2*.95493+.5)-.5)*2.; t = max(t, 1.-edge(lr-mix(.009,.03,lq2*lq2*lq2))); t = max(t, 1.-edge(length(vec2(ax-.03,p.y+.078))-.0052)); t = max(t, 1.-edge(length(vec2(p.x,p.y+.09))-.0058)); t = max(t, 1.-edge(length(vec2(ax-.056,p.y+.058))-.0045));',
  aube: 'vec2 au = vec2(p.x,p.y-.016); float ar2 = length(au), aa = atan(au.x,au.y); float af2 = abs(fract(aa*2.54648+.5)-.5)*2.; t = max(t, line(ar2-.036,.0052)); t = max(t, (1.-edge(ar2-mix(.052,.112,pow(1.-af2,2.6))))*edge(ar2-.045)); t = max(t, line(p.x,.0062)*step(ar2,.026)); t = max(t, line(au.y-.004,.0062)*step(ar2,.02)); t = max(t, line(p.x,.0055)*step(-.118,p.y)*step(p.y,-.07));',
  lotus: 'vec2 lo2 = vec2(ax,p.y+.028); for (int i=0;i<4;i++) { float ln = float(i), lg = ln*.42; vec2 lp = vec2(lo2.x*cos(lg)-lo2.y*sin(lg),lo2.x*sin(lg)+lo2.y*cos(lg)); float lh = .1-ln*.009, lw = .021*sin(3.1416*clamp(lp.y/lh,0.,1.))*(1.-.2*lp.y/lh); float le = abs(lp.x)-lw; t = max(t, line(le,.0042)*step(0.,lp.y)*step(lp.y,lh)); if (i==0) t = max(t, 1.-edge(le+.009)); } t = max(t, line(p.y+.044+ax*ax*2.,.0042)*step(ax,.074)); t = max(t, line(p.y+.06+ax*ax*2.,.0034)*step(ax,.046)); t = max(t, 1.-edge(length(vec2(p.x,p.y-.098))-.0075));',
  flocon: 'vec2 fq = vec2(p.x,p.y-.018); float fr = length(fq), fa = abs(mod(atan(fq.x,fq.y)+.5236,1.0472)-.5236); vec2 fb2 = vec2(sin(fa),cos(fa))*fr; t = max(t, line(fb2.x,.0046)*step(fr,.09)); for (int i=0;i<3;i++) { float fy = .03+float(i)*.022, fl = .023-float(i)*.0045; t = max(t, line(fb2.y-fy-fb2.x*.75,.0038)*step(fb2.x,fl)); } t = max(t, line(fr-.017,.0036)); t = max(t, 1.-edge(length(fb2-vec2(0.,.094))-.0062));',
  enso: 'vec2 eq2 = vec2(p.x,p.y-.016); float er = length(eq2), ea = fract(atan(eq2.x,-eq2.y)/6.2832+.08); float ew = .0145*(.35+.75*sin(ea*2.6+.35))*step(.05,ea); float eh = .5+.3*sin(er*330.+ea*5.)+.2*sin(er*790.-ea*9.); t = max(t, (1.-edge(abs(er-.068-.007*ea)-ew))*smoothstep(.12,.42,eh+1.1-ea*1.15));',
  pantin: 'float px = ax-.05, py = p.y-.036; t = max(t, line(length(vec2(px,py*1.25))-.02,.0042)); t = max(t, 1.-edge(length(vec2(px,py*1.25))-.0085)); t = max(t, line(px,.0024)*step(.036,p.y)*step(p.y,.12)); t = max(t, line(px,.0034)*step(-.05,p.y)*step(p.y,.004)); t = max(t, 1.-edge(length(vec2(ax-.058,p.y+.022))-.011)); float ps = p.y+.058-ax*ax*7.; t = max(t, line(ps,.0046)*step(ax,.036)); t = max(t, 1.-edge((abs(p.x)*1.2+abs(p.y+.057))-.012)); t = max(t, line(ax-.036,.0026)*step(p.y,-.045));',
  ancre: 't = max(t, line(p.x,.007)*step(-.078,p.y)*step(p.y,.062)); t = max(t, line(length(vec2(p.x,p.y-.078))-.0145,.0055)); t = max(t, line(p.y-.038,.0062)*step(ax,.036)); float ar = length(vec2(p.x,p.y+.012))-.068; t = max(t, line(ar,.0068)*step(p.y,-.028)); vec2 af = vec2(ax-.066,p.y+.03); t = max(t, (1.-edge(abs(af.x)*1.1+af.y-.018))*step(-.012,af.y)*step(af.y,.02)); t = max(t, 1.-edge(abs(p.x)+abs(p.y+.084)-.012));',
  cadran: 'vec2 cq = vec2(p.x,p.y-.018); float cr = length(cq), ca = fract(atan(cq.x,cq.y)*1.90986+.5)-.5; t = max(t, line(cr-.088,.0046)); t = max(t, line(ca*cr*.5236,.0034)*step(.064,cr)*step(cr,.079)); t = max(t, line(cq.x,.0042)*step(-.012,cq.y)*step(cq.y,.056)); vec2 ch = vec2(cq.x*.5-cq.y*.866, cq.x*.866+cq.y*.5); t = max(t, line(ch.x,.0048)*step(-.01,ch.y)*step(ch.y,.038)); t = max(t, 1.-edge(cr-.0095));',
  trident: 't = max(t, line(p.x,.0055)*step(-.115,p.y)*step(p.y,.092)); float tr1 = length(vec2(p.x,p.y-.036))-.046; t = max(t, line(tr1,.0055)*step(p.y,.036)); t = max(t, line(ax-.046,.0055)*step(.036,p.y)*step(p.y,.078)); t = max(t, (1.-edge(abs(ax-.046)-(.098-p.y)*.42))*step(.074,p.y)*step(p.y,.098)); t = max(t, (1.-edge(ax-(.115-p.y)*.42))*step(.088,p.y)*step(p.y,.115)); t = max(t, line(p.y+.052,.0045)*step(ax,.026)); for (int i=0;i<3;i++) { float fi = float(i); t = max(t, line(p.y+.03+fi*.021-.0055*sin(p.x*70.+fi*1.4),.0026)*step(.05+fi*.004,ax)); }',
  braise: 'float bz = p.y+.008-.52*ax; t = max(t, line(bz-.02,.0072)*step(.018,ax)*step(ax,.098)); t = max(t, line(p.x,.0058)*step(-.1,p.y)*step(p.y,.012)); t = max(t, line(p.y+.034+ax*1.05,.0052)*step(ax,.05)); t = max(t, line(p.y+.07-ax*1.05,.0052)*step(ax,.036)); t = max(t, 1.-edge(abs(ax-.056)*.9+abs(p.y+.012)-.0135));',
  etoile: 'vec2 se = vec2(p.x-.05,p.y-.034); float sa = atan(se.x,se.y), sr = length(se), sp = abs(fract(sa*1.27324+.5)-.5)*2.; t = max(t, (1.-edge(sr-mix(.021,.056,sp*sp*sp)))*edge(.0125-sr)); vec2 lq = vec2(p.x+.05,p.y-.034); t = max(t, line(abs(lq.x)*1.7+abs(lq.y)*.72-.034,.0038)); t = max(t, 1.-edge(abs(lq.x)*1.7+abs(lq.y)*.72-.019)); t = max(t, 1.-edge(length(vec2(p.x+.05,p.y+.03))-.0068)); t = max(t, 1.-edge(length(vec2(p.x+.05,p.y+.05))-.0046)); float so = p.y+.066-ax*ax*4.5; t = max(t, line(so,.0044)*step(ax,.058)); t = max(t, 1.-edge(length(vec2(ax-.06,p.y+.052))-.0068));',
  drapeau: 'float dw = .034; vec3 fr = mix(mix(vec3(.018,.06,.36), vec3(.72,.71,.68), edge(p.x+dw)), vec3(.56,.018,.035), edge(p.x-dw)); c = mix(c, fr, .94);',
  nu: '', tricolore: 'float tr = p.x*.86+p.y*.5+.03; c = mix(c, vec3(.022,.065,.34), line(tr+.03,.0105)); t = max(t, line(tr,.0105)); c = mix(c, vec3(.52,.02,.035), line(tr-.03,.0105));', bandes: 't = max(t, line(ax-.036,.016));', moustache: 'vec2 m = vec2(ax-.034, p.y+.03+ax*ax*7.); t = max(t, 1.-edge(length(m*vec2(1.,2.1-ax*8.))-.036));',
  sabre: 't = max(t, line(p.x*.8+p.y*.6-.02,.022)); t = max(t, line(p.x*.8+p.y*.6+.034,.007));', chevron: 't = max(t, line(p.y-ax*.9+.03,.017)); t = max(t, line(p.y-ax*.9-.022,.008));', croix: 't = max(t, line(ax,.011)); t = max(t, line(p.y-.035,.011));', moitie: 't = max(t, edge(p.x-.006));',
  losange: 'float lo = ax*1.5+abs(p.y-.02); t = max(t, line(lo-.092,.011)); t = max(t, 1.-edge(lo-.052));', damier: 't = max(t, edge(sin(p.x*68.)*sin((p.y-.02)*68.)));',
  larme: 't = max(t, 1.-edge(length(vec2(ax-.052,p.y+.022))-.016)); t = max(t, (1.-edge(abs(ax-.052)-.0155*clamp((.058-p.y)/.075,0.,1.)))*step(-.022,p.y)*step(p.y,.058)); t = max(t, line(length(vec2(p.x,p.y+.045))-.052,.005)*step(p.y,-.075));',
  loup: 'float lu = (p.y-.036-ax*.22)/(.05+ax*.1), eye1 = length(vec2(ax-.053,(p.y-.044)*1.8))-.025; t = max(t, (1.-edge(abs(lu)-1.+.55*exp(-ax*ax*900.)*step(lu,0.)))*edge(eye1)); t = max(t, line(eye1-.007,.0022)*.0);',
  flamme: 'float fz = abs(fract(p.x*10.5)-.5)*2., fh = -.075+(.03+.13*exp(-p.x*p.x*160.))*pow(1.-fz,1.4)+.012*sin(p.x*90.); t = max(t, 1.-edge(p.y-fh));',
  soleil: 'float sr = length(vec2(p.x,p.y-.012)); t = max(t, 1.-edge(sr-.046));', corbeau: 'float ey = length(vec2((ax-.05)*.8-(p.y-.04)*.35,(p.y-.04)*1.9+(ax-.05)*.9))-.019; t = max(t, 1.-edge(ey)); t = max(t, line(ax-.012-(.02-p.y)*.1,.0035)*step(-.12,p.y)*step(p.y,-.005));',
  khol: 'vec2 kq = vec2(ax-.055, p.y-.03); float ke = max(length(kq*vec2(1.,1.)+vec2(0.,.034))-.05, length(kq-vec2(0.,.034))-.05); t = max(t, line(ke,.0045)); t = max(t, 1.-edge(length(kq)-.0125)); t = max(t, line(kq.y+.004+kq.x*.12,.0045)*step(.03,kq.x)*step(ax,.118)); t = max(t, line(p.y-.066-.012*cos((ax-.055)*26.),.0048)*step(.012,ax)*step(ax,.112)); t = max(t, line(kq.x+.012-kq.y*.25,.0035)*step(kq.y,-.012)*step(-.06,kq.y));',
  graff: 'vec2 gx = vec2(ax-.052, p.y-.04); t = max(t, max(line(gx.x-gx.y,.0085), line(gx.x+gx.y,.0085))*(1.-edge(max(abs(gx.x),abs(gx.y))-.026))); float gs = -.052+ax*ax*5.+.011*(abs(fract(p.x*22.)-.5)*4.-1.); t = max(t, line(p.y-gs,.0062)*step(ax,.088)); t = max(t, line(ax-.052,.0036)*step(-.012+.02*step(p.x,0.),p.y)*step(p.y,.02));',
  crane: 't = max(t, 1.-edge(length(vec2((ax-.048),(p.y-.032)*1.05))-.033)); t = max(t, (1.-edge(ax-.02*clamp((.0-p.y)/.035,0.,1.)))*step(-.035,p.y)*step(p.y,.0)); t = max(t, line(fract(p.x*55.)-.5,.09)*step(ax,.05)*step(-.098,p.y)*step(p.y,-.062)); t = max(t, line(p.y+.08,.0025)*step(ax,.052));',
};
/** Un vrai masque : treillis d'acier bombé et opaque, jonc, coque matelassée, large bavette souple, languette et sangle. */
function makeMask(o) {
  const m = new THREE.Group(), egg = (k) => { const f = ball([0, 0.012, 0.006], 0.135 + k, 0.166 + k, 0.176 + k); return (x, y, z) => f(x * (1 + Math.max(0, -y) * 0.72), y < 0 ? y / 1.5 : y, z + Math.abs(x) * 0.2 * Math.max(0, Math.min(1, z * 8))); };
  const slant = (y, z) => z + y * 0.16 - 0.012, cage = egg(0), pad = egg(0.017), M = o.mask || {};
  const zb = Math.max(0, o.build.cd - 0.125) * 0.75, bibBall = tailor([[-0.345, 0.09, 0.08, 0.05 + zb], [-0.3, 0.11, 0.096, 0.046 + zb], [-0.25, 0.115, 0.104, 0.036 + zb * 0.8], [-0.2, 0.113, 0.11, 0.026 + zb * 0.45], [-0.16, 0.112, 0.116, 0.018 + zb * 0.15], [-0.1, 0.118, 0.132, 0.014], [-0.05, 0.126, 0.132, 0.01]], 2.15), rise = (x, z) => { const t = 1 - Math.max(0, Math.min(1, (z + 0.03) / 0.15)); return -0.165 - 0.105 * (1 - t * t) + x * x * 3; }, bib = (x, y, z) => smax(smax(smax(bibBall(x, y, z), y + 0.156 - 0.07 * (1 - Math.exp(-x * x * 95)), 0.02), rise(x, z) - y, 0.014), -0.03 - z, 0.014);
  const shell = (x, y, z) => smax(smax(pad(x, y, z), slant(y, z) - 0.02, 0.01), -0.088 - slant(y, z), 0.012);
  const all = (x, y, z) => Math.min(cage(x, y, z), shell(x, y, z), bib(x, y, z));
  // Treillis : acier sombre, mailles fines, arête centrale, motif peint
  mesh(memo('cage' + zb, () => shade(skin((x, y, z) => smax(smax(cage(x, y, z), -0.012 - slant(y, z), 0.008), -0.182 - y, 0.01), [-0.17, -0.2, -0.08], [0.17, 0.2, 0.2], 0.0085), all, 0.8)), painted(M.mesh || '#7d8594', `
      float ax = abs(p.x), t = 0.; ${PAINT[M.motif || 'nu']} c = mix(c, uP, t*.92);
      vec2 q = vec2(atan(p.x, p.z+.06)*23., (p.y-abs(p.x)*.1)*165.), w = fwidth(q); float far = 1.-smoothstep(.2,.7,max(w.x,w.y));
      vec2 g = abs(fract(q)-.5)*2.; float hole = smoothstep(.25,.55,1.-g.x)*smoothstep(.25,.55,1.-g.y);
      c = mix(c*.72, mix(c*1.25, c*.2, hole), far);`, { uP: col(M.color || o.trim) }, { roughness: 0.5, metalness: 0.25, sheen: 0, vertexColors: true, lisse: true }), m);
  // Coque matelassée et jonc de couleur autour du treillis
  mesh(memo('shell' + zb, () => shade(skin(shell, [-0.19, -0.27, -0.12], [0.19, 0.22, 0.1], 0.0085), all, 0.7)), painted(M.shell || CREAM, `
      float s = p.z + p.y*.16 - .012; c = mix(c, uA, edge(s-.001)); gHgt -= .004*fold(s-.001,.004); gHgt -= .003*fold(s+.045,.004); c *= 1.-.2*line(s+.045,.0014);`, { uA: col(o.color) }, { vertexColors: true }), m);
  // Bavette : épaisse, arrondie, bordée d'un galon
  mesh(memo('bib' + zb, () => shade(skin(bib, [-0.18, -0.37, -0.12], [0.18, -0.05, 0.2], 0.0075), all, 0.8)), painted(M.bib || CREAM, `
      float rz = 1.-clamp((p.z+.03)/.15,0.,1.), e = p.y+.165+.105*(1.-rz*rz)-p.x*p.x*3.-.012;
      c = mix(c, uA, 1.-edge(e)); gHgt -= .004*fold(e,.004); c *= 1.-.22*line(e-.012,.0012);
      float ht = p.y+.156-.07*(1.-exp(-p.x*p.x*95.)); gHgt -= .003*fold(ht+.017,.004); c *= 1.-.2*line(ht+.017,.0012);      // la piqûre sous la grille
      float ax = abs(p.x), av = smoothstep(.0,.04,p.z); ${M.brode || ''}`, { uA: col(o.color), uB: col(o.trim) }, { vertexColors: true, souple: m.userData.drape = new THREE.Matrix4() }), m);
  // Languette souple qui tient la nuque, sangle
  const dark = cloth('#2b2f3a'), tongue = melt([[limb([0, 0.18, -0.04], [0, 0.14, -0.125], 0.008), 0.005], [limb([0, 0.14, -0.125], [0, 0.062, -0.162], 0.008), 0.005], [limb([0, 0.062, -0.162], [0, -0.012, -0.16], 0.008), 0.005]]);
  mesh(memo('tongue', () => skin((x, y, z) => tongue(Math.sign(x) * Math.max(0, Math.abs(x) - 0.022), y, z), [-0.06, -0.07, -0.21], [0.06, 0.22, 0.0], 0.008)), dark, m);
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -0.7, 0, 0.7, 1].map((t) => V(t * 0.137, 0.012, -0.03 - Math.sqrt(1 - t * t) * 0.138))), 40, 0.0095, 8), cloth(o.color), m);
  return m;
}

// ---------------------------------------------------------------- Mains
/** Main fermée sur la poignée (le long de z), pouce dessus (+y). Le dos de la main est du côté `side`, les doigts passent dessous et remontent en face. */
function glove(mat, side) {
  const f = [[limb([side * 0.008, 0, -0.056], [side * 0.022, 0.004, 0.012], 0.029, 0.029), 0.012], [ball([side * 0.006, 0.002, -0.012], 0.031, 0.034, 0.042), 0.02]];
  for (let i = 0; i < 4; i++) { const z = 0.04 - i * 0.0235, q = 0.0128 - (i === 3 ? 0.0016 : 0), a = [side * 0.034, -0.006, z - 0.004], b = [side * 0.016, -0.036, z + 0.002], c = [-side * 0.017, -0.031, z + 0.002], d = [-side * 0.027, -0.006, z - 0.003]; f.push([limb(a, b, q * 1.05, q), 0.01], [limb(b, c, q, q), 0.005], [limb(c, d, q, q * 0.88), 0.005]); }
  f.push([limb([side * 0.012, 0.018, -0.03], [-side * 0.004, 0.032, 0.012], 0.0185, 0.015), 0.014], [limb([-side * 0.004, 0.032, 0.012], [-side * 0.003, 0.0265, 0.05], 0.0145, 0.0118), 0.006]);
  return new THREE.Mesh(memo('glove' + side, () => skin(melt(f), [-0.075, -0.07, -0.1], [0.075, 0.07, 0.08], 0.0058)), mat);
}
function openHand(mat, side) {
  const f = [[ball([0, -0.042, 0], 0.034, 0.046, 0.0185), 0.01], [limb([0, 0.03, 0], [0, -0.03, 0], 0.024, 0.027), 0.025]];
  for (let i = 0; i < 4; i++) { const x = side * (0.0245 - i * 0.0165), l = [0.03, 0.035, 0.033, 0.026][i], k = 0.004 * i; f.push([limb([x, -0.072, 0], [x * 1.04, -0.078 - l, 0.008 + k], 0.0105, 0.0098), 0.012], [limb([x * 1.04, -0.078 - l, 0.008 + k], [x, -0.08 - l * 1.85, 0.03 + k], 0.0098, 0.0082), 0.006]); }
  f.push([limb([side * 0.024, -0.022, 0.006], [side * 0.045, -0.058, 0.024], 0.0145, 0.012), 0.016], [limb([side * 0.045, -0.058, 0.024], [side * 0.043, -0.088, 0.034], 0.0115, 0.0092), 0.006]);
  return new THREE.Mesh(memo('open' + side, () => skin(melt(f), [-0.08, -0.18, -0.05], [0.08, 0.06, 0.07], 0.0055)), mat);
}

/** Poing fermé, mêmes repères que la main ouverte : doigts vers -y, paume vers +z, pouce du côté `side`. */
function fist(mat, side) {
  const f = [[ball([0, -0.042, 0.002], 0.035, 0.044, 0.023), 0.01], [limb([0, 0.03, 0], [0, -0.03, 0], 0.024, 0.027), 0.025]];
  for (let i = 0; i < 4; i++) { const x = side * (0.0265 - i * 0.0175), k = [0, 0.003, 0.002, -0.003][i]; f.push([limb([x, -0.066, 0.002], [x, -0.09 - k, 0.026], 0.0125, 0.012), 0.008], [limb([x, -0.09 - k, 0.026], [x, -0.066, 0.05], 0.012, 0.0112), 0.005], [limb([x, -0.066, 0.05], [x, -0.044, 0.036], 0.0112, 0.01), 0.005]); }
  f.push([limb([side * 0.026, -0.022, 0.012], [side * 0.036, -0.054, 0.042], 0.0145, 0.0125), 0.014], [limb([side * 0.036, -0.054, 0.042], [side * 0.004, -0.066, 0.064], 0.0125, 0.0105), 0.006]);
  return new THREE.Mesh(memo('fist' + side, () => skin(melt(f), [-0.08, -0.15, -0.05], [0.08, 0.06, 0.1], 0.0055)), mat);
}
/** Le poignet d'un vrai bras. `axe` : la charnière du coude, définie même bras replié ; roll : 0 pouce vers l'épaule, + pronation, - supination, jamais plus d'un quart de tour. Rend l'axe du pouce. */
const TURN = 1.4, thumbOf = (fo, axe, roll, left) => fo.clone().cross(axe).normalize().applyAxisAngle(fo, clamp(roll, -TURN, TURN) * (left ? 1 : -1));

// ---------------------------------------------------------------- Corps
const BONES = ['pelvis', 'chest', 'armR', 'foreR', 'armL', 'foreL', 'thighR', 'shinR', 'thighL', 'shinL', 'footR', 'footL', 'belly', 'clavR', 'clavL'];
const A = (v) => [v.x, v.y, v.z];
/** Repère d'un os : y le long de l'os, z vers `ref`. */
function frame(a, b, ref, out = new THREE.Matrix4()) {
  const y = b.clone().sub(a).normalize(), z = ref.clone().addScaledVector(y, -ref.dot(y)).normalize();
  return out.makeBasis(new THREE.Vector3().crossVectors(y, z), y, z).setPosition(a);
}
/** De quel côté part le coude libre, pour chaque direction du bras : un champ lisse, sans point où il se retourne. `turn` : ce que la pose y ajoute. */
const TURN0 = V(0.6, -0.55, -0.58).normalize(), SIDE0 = V(0.8, 0.4, 0.4).addScaledVector(TURN0, -V(0.8, 0.4, 0.4).dot(TURN0)).normalize();
const KEYS = [[V(0.35, -0.94, 0).normalize(), -0.98], [V(0.2, -0.45, -0.87).normalize(), 0.28], [V(0.4, 0.2, -0.88).normalize(), 1], [V(0.3, -0.85, 0.4).normalize(), -1.25]];
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
function tourne(d, turn = 0, k = 0) { let a = 0, w = 0; for (const [q, t] of KEYS) { const e = Math.exp(4 * q.dot(d)); a += e * t; w += e; } return lerp(a / w, turn, k); }
function swivel(d, a) { return SIDE0.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(TURN0, d)).applyAxisAngle(d, a); }
/** Coude ou genou : deux longueurs, un sens de flexion. */
function bend(a, c, l1, l2, pole) {
  const d = c.clone().sub(a), D = clamp(d.length(), 0.05, (l1 + l2) * 0.9995); d.normalize();
  const x = (D * D + l1 * l1 - l2 * l2) / (2 * D), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return [a.clone().addScaledVector(d, x).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - x * x))), a.clone().addScaledVector(d, D), side, d.clone().cross(side)];
}

function rig(b) {
  const H = b.leg, y = (k) => H + b.tor * k, R = { H };
  R.up = b.tor * 0.545; R.fore = b.tor * 0.49; R.thigh = (H - 0.085) * 0.52; R.shin = (H - 0.085) * 0.5;
  R.waist = V(0, y(0.2), 0); R.mid = V(0, y(0.56), 0); R.neck = V(0, y(1), -0.01);
  for (const [k, s] of [['R', -1], ['L', 1]]) {
    const sh = R['sh' + k] = V(s * b.sw, y(0.86), -0.005), d = V(s * 0.72, -0.69, 0).normalize();
    R['el' + k] = sh.clone().addScaledVector(d, R.up); R['wr' + k] = R['el' + k].clone().addScaledVector(d, R.fore);
    const hp = R['hp' + k] = V(s * b.hw * 0.56, H - 0.03, 0), kd = V(s * 0.1, -1, 0).normalize();
    R['kn' + k] = hp.clone().addScaledVector(kd, R.thigh); R['an' + k] = R['kn' + k].clone().addScaledVector(kd, R.shin);
  }
  return R;
}

/** Les coupes de veste : de grands aplats nets, comme de vrais panneaux de tissu. */
const CUTS = {
  uni: '',
  // L'équipe de France, sans en faire trop : deux filets le long des flancs, un drapeau sur le cœur, un brassard, un liseré à la basque
  france: 'vec3 bF = vec3(.018,.06,.36), rF = vec3(.56,.018,.035); float fl = ax-uE.z*.7-(k-.42)*(k-.42)*.1; float in1 = (1.-arm)*step(.03,p.z)*(1.-edge(k-.97))*edge(k-.17); c = mix(c, bF, line(fl-.007,.0032)*in1); c = mix(c, rF, line(fl+.007,.0032)*in1); vec2 dr = vec2(p.x-uE.z*.44,(k-.7)*uE.y); float dd = max(abs(dr.x)-.024,abs(dr.y)-.0155); vec3 dq = mix(mix(bF, vec3(.8,.79,.76), edge(dr.x+.008)), rF, edge(dr.x-.008)); c = mix(c, dq, (1.-edge(dd))*front*(1.-arm)); c *= 1.-.25*line(dd-.0015,.0012)*front*(1.-arm); float ab = al-uD.z*.56; float av2 = arm*step(0.,p.x); c = mix(c, bF, av2*line(ab+.017,.0075)); c = mix(c, rF, av2*line(ab-.017,.0075)); c = mix(c, bF, line(hem-.034,.0034)*(1.-arm)); c = mix(c, rF, line(hem-.046,.0034)*(1.-arm));',
  // Les bras tatoués du lutteur : des vagues en écailles, deux fleurs, un bord franc sous le coude
  irezumi: 'float zi = step(al,uD.z+uD.w*.42+.008*sin(atan(p.z,p.y-uD.y)*5.)); vec2 si = vec2(atan(p.z,p.y-uD.y)*2.2,al*21.); si.x += .5*mod(floor(si.y),2.); float ei = length((fract(si)-vec2(.5,1.))*vec2(1.,.62)); float oi = min(min(abs(ei-.6),abs(ei-.42)),abs(ei-.24)); vec3 ti = mix(vec3(.016,.034,.12), vec3(.5,.52,.5), 1.-smoothstep(.022,.05,oi)); ti = mix(ti, vec3(.5,.03,.05), line(al-uD.z*.62,.02)); ti = mix(ti, vec3(.7,.42,.1), line(abs(al-uD.z*.62)-.024,.0032)); c = mix(c, ti, arm*zi*.92);',
  // Le blanc du haut niveau : un liseré, trois couleurs à l'épaule, une étoile d'or sur le cœur
  champion: 'float lz = ax-uE.z*.8-(k-.4)*(k-.4)*.07; c = mix(c, uB, line(lz,.0028)*(1.-arm)*step(k,.74)); float ab = al-uD.z*.52; c = mix(c, uA, arm*line(ab+.026,.012)); c = mix(c, vec3(.55,.03,.05), arm*line(ab-.026,.012)); c = mix(c, uB, arm*line(abs(ab)-.045,.0024)); vec2 es = vec2(p.x-.078, (k-.735)*uE.y); float eg = atan(es.x,es.y), er = length(es)*cos(mod(eg+.6283,1.2566)-.6283); c = mix(c, uB, (1.-edge(er-.0145))*front*(1.-arm)); c = mix(c, uB, line(hem-.03,.0028)*(1.-arm));',
  ceinture: 'c = mix(c, uA, line(p.y-uE.x-uE.y*.17,.032)*(1.-arm)); c = mix(c, uB, line(abs(p.y-uE.x-uE.y*.17)-.038,.004)*(1.-arm)); c = mix(c, uA, arm*line(al-uD.z*.75,.022)); c = mix(c, uB, arm*line(abs(al-uD.z*.75)-.029,.0035));',
  galon: 'c = mix(c, uB, line(ax-uE.z*.56-(k-.4)*(k-.4)*.1,.0045)*(1.-arm)); c = mix(c, uB, line(hem-.03,.004)*(1.-arm)); c = mix(c, uB, arm*line(abs(al-uD.w*.72)-.012,.0035)); c = mix(c, uB, line(k*uE.y-1.045*uE.y,.004)*(1.-arm));',
  eclair: 'float zg = abs(fract(p.y*4.6)-.5)*.17, ec = p.x*.8+(p.y-uD.y)*.35+.11+zg-.04; c = mix(c, uA, line(ec,.036)*(1.-arm)); c = mix(c, uB, line(abs(ec)-.043,.005)*(1.-arm)); c = mix(c, uA, arm*step(p.x,0.)*edge(al-uD.z*.3));',
  arlequin: 'float aq = sin(p.x*26.+p.y*17.)*sin(p.x*26.-p.y*17.); c = mix(c, uA, edge(aq)*(1.-arm)); c = mix(c, uB, line(aq,.05)*(1.-arm)); c = mix(c, uA, arm*step(0.,p.x)); c = mix(c, uB, arm*step(p.x,0.)*line(al-uD.z*.6,.02));',
  flancs: 'float fl = ax-uE.z*.62-(k-.4)*(k-.4)*.08; float w1 = edge(fl)*(1.-step(uD.x*.97,ax)*step(.62,k)); c = mix(c, uA, w1*(1.-arm)); gHgt -= .004*fold(fl,.005)*(1.-arm); c = mix(c, uA, arm*line(al-uD.z*.62,.03)); c = mix(c, uB, arm*line(al-uD.z*.62-.042,.006));',
  diagonale: 'float dg = p.x*.62+(min(p.y,uD.y+.02)-uD.y)*.62+.05; float a1 = edge(dg); c = mix(c, uA, a1*(1.-arm)); c = mix(c, uB, line(dg+.018,.006)*(1.-arm)); gHgt -= .004*fold(dg,.005)*(1.-arm); c = mix(c, uA, arm*step(0.,p.x));',
  manches: 'c = mix(c, uA, edge(s1)*step(.5,k)*(1.-arm)+arm); c = mix(c, uW, arm*line(al-uD.z*.5,.018)); c = mix(c, uB, arm*line(al-uD.z*.5-.03,.005)); c = mix(c, uB, arm*line(al-uD.z*.5+.03,.005)); c = mix(c, uA, (1.-edge(hem-.022)));',
  chevrons: 'float v = p.y-uD.y+uE.y*.16-ax*.55; c = mix(c, uA, edge(v)*(1.-arm)); c = mix(c, uB, line(v+.022,.006)*(1.-arm)); c = mix(c, uA, line(v+.052,.014)*(1.-arm)); gHgt -= .004*fold(v,.005)*(1.-arm); c = mix(c, uA, arm*(1.-edge(al-uD.z*.8))); c = mix(c, uB, arm*line(al-uD.z*.8-.02,.006));',
};
/** L'allure : comment chacun se tient. low : assise, lean : buste, curl : dos rond, wide : écart des pieds, turn : profil, beat : tempo du sautillement, heel : talon arrière levé, hand : main arrière. */
const WAY = { low: 0.01, lean: 0.03, curl: 0.09, wide: 0.02, turn: 0, beat: 5.2, heel: 1, libre: 'ouverte' }, HIP = [1.25, 0.5];
/** Le bras libre, vu d'en face : [bras, avant-bras, [rotation de l'avant-bras, cassure du poignet]]. x vers l'extérieur, z vers l'adversaire.
 *  L'avant-bras ne file jamais droit derrière le coude (on n'en verrait qu'un moignon) et la main prolonge l'avant-bras. */
const LIBRE = {
  fanal: [[0.62, -0.72, 0.02], [0.52, 0.06, 0.72], [0, 0]],               // le fanal tenu devant lui, à hauteur de poitrine
  dos: [[0.52, -0.82, -0.24], [-0.42, -0.42, -0.8], [0.4, 0]],             // la main dans le dos, en promenade
  haute: [[0.84, -0.1, -0.42], [0.2, 0.95, -0.05], [-0.35, -0.3]],        // à l'ancienne : le coude à l'épaule, la main souple au-dessus
  demi: [[0.8, -0.42, -0.36], [0.5, 0.78, 0.02], [-0.2, -0.24]],
  ouverte: [[0.7, -0.62, -0.34], [0.66, -0.3, 0.42], [0, -0.14]],
  basse: [[0.46, -0.84, -0.28], [0.3, -0.86, 0.34], [0.1, -0.12]],
  fente: [[0.76, -0.4, -0.5], [0.76, -0.3, -0.5], [0, -0.05]],            // le balancier : tendu, en arrière et de côté
  choc: [[0.88, -0.22, -0.28], [0.84, 0.34, 0.12], [0, 0.1]],
  pare: [[0.68, -0.6, -0.4], [0.68, -0.52, 0.1], [0, -0.08]],
};
const CALME = { L: null, wL: 0, wR: 0, wD: 0, wW: 0, T: [0, 0, 0], lean: 0, yaw: 0, roll: 0, bas: 0, pas: 0, large: 0, poing: 0, chap: 0 };
/** Un fanal de gardien : cage de laiton, verre, flamme, et son halo. */
function fanal() {
  const g = new THREE.Group(), l = new THREE.MeshStandardMaterial({ color: '#c8963e', metalness: 0.8, roughness: 0.3, envMapIntensity: 3 }), f = new THREE.MeshBasicMaterial({ color: '#ffd890' }), t = [], y0 = -0.13;
  t.push(new THREE.TorusGeometry(0.052, 0.0052, 8, 28, Math.PI).translate(0, y0 + 0.045, 0), new THREE.CylinderGeometry(0.02, 0.052, 0.03, 20).translate(0, y0 + 0.03, 0), new THREE.CylinderGeometry(0.056, 0.056, 0.012, 24).translate(0, y0 + 0.01, 0), new THREE.CylinderGeometry(0.058, 0.064, 0.026, 24).translate(0, y0 - 0.142, 0)); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; t.push(new THREE.CylinderGeometry(0.0034, 0.0034, 0.14, 6).translate(Math.sin(a) * 0.052, y0 - 0.062, Math.cos(a) * 0.052)); } for (const y of [-0.04, -0.09]) t.push(new THREE.TorusGeometry(0.053, 0.003, 6, 28).rotateX(Math.PI / 2).translate(0, y0 + y, 0));
  for (const q of t) mesh(q, l, g); mesh(new THREE.SphereGeometry(0.03, 16, 12).scale(1, 1.6, 1), f, g, V(0, y0 - 0.066, 0)).castShadow = false;
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; const r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,140,.85)'); r.addColorStop(0.18, 'rgba(255,184,92,.4)'); r.addColorStop(0.5, 'rgba(255,160,70,.1)'); r.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); const s = g.userData.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.y = y0 - 0.066; s.scale.setScalar(0.85); g.add(s); return g;
}
/** Une lame de patin : deux tenons, un fil d'acier relevé devant. Origine à la cheville. */
function lameDePatin() {
  const f = new THREE.Shape(); f.moveTo(-0.1, -0.118); f.lineTo(0.13, -0.118); f.quadraticCurveTo(0.168, -0.116, 0.176, -0.088); f.lineTo(0.166, -0.09); f.quadraticCurveTo(0.156, -0.104, 0.13, -0.105); f.lineTo(0.112, -0.105); f.lineTo(0.104, -0.076); f.lineTo(0.05, -0.076); f.lineTo(0.044, -0.105); f.lineTo(-0.026, -0.105); f.lineTo(-0.032, -0.076); f.lineTo(-0.082, -0.076); f.lineTo(-0.09, -0.105); f.lineTo(-0.112, -0.107); f.closePath();
  const g = new THREE.ExtrudeGeometry(f, { depth: 0.008, bevelEnabled: true, bevelSize: 0.0014, bevelThickness: 0.0014, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -0.004); g.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#dfeaf2', metalness: 0.35, roughness: 0.22, clearcoat: 0.8 })); m.castShadow = true; m.matrixAutoUpdate = false; return m;
}
const LAME = 0.036, GL0 = { A: 0, c: 0, n: 0, D: 0, stop: 0 };
export class Fencer {
  constructor(o) {
    this.o = o; this.root = new THREE.Group(); this.mx = o.miroir ? -1 : 1; this.root.scale.x = this.mx; const b = o.build, R = this.R = rig(b), root = this.root;
    Object.assign(this, { lunge: 0, wind: 0, hurt: 0, stun: 0, parry: 0, side: -1, step: 0, cheer: 0, beat: 1, stand: 0, reach: 1, salute: 0, vz: 0, seed: Math.random() * 9, arm: 0, fleche: 0, sag: 0, coil: 0, brace: 0, open: 0, win: 0, winT: 0, steel: 0, bow: [0, 0, 0], full: 0, tired: 0, dL: 0, pvz: 0, pL: 0, way: { ...WAY, ...o.way }, s: 0, base: 0, fwd: 0, pep: 1 }); this.rest0();
    this.target = V(0, 1.2, 2.5);
    this.face = 0; this.springs = Object.fromEntries(Object.entries({ lean: [170, 10], yaw: [190, 10], nod: [240, 10], tilt: [230, 8], hop: [120, 9], sink: [260, 17] }).map(([n, [k, d]]) => [n, { x: 0, v: 0, k, d }]));
    const vest0 = o.dress?.gilet, body = JSON.stringify([b, vest0 ? [vest0.t, vest0.neck, vest0.slope, vest0.lowK] : 0]), G = 0.0145; this.chestY = (b.leg * 0.86 + b.tor * 0.62);
    const y = (k) => b.leg + b.tor * k, F = o.femme ? 1 : 0;

    // Squelette à plat : chaque os reçoit directement son repère
    const bk = V(0, 0, -1), fw = V(0, 0, 1);
    this.rest = { pelvis: frame(V(0, R.H, 0), R.waist, fw), belly: frame(R.waist, R.mid, fw), chest: frame(R.mid, R.neck, fw) }; this.rest.clavR = this.rest.clavL = this.rest.chest;
    for (const k of ['R', 'L']) { this.rest['arm' + k] = frame(R['sh' + k], R['el' + k], bk); this.rest['fore' + k] = frame(R['el' + k], R['wr' + k], bk); this.rest['thigh' + k] = frame(R['hp' + k], R['kn' + k], fw); this.rest['shin' + k] = frame(R['kn' + k], R['an' + k], fw); this.rest['foot' + k] = new THREE.Matrix4().setPosition(R['an' + k]); }
    this.bones = BONES.map(() => { const q = new THREE.Bone(); q.matrixAutoUpdate = false; root.add(q); return q; });
    this.skeleton = new THREE.Skeleton(this.bones, BONES.map((n) => this.rest[n].clone().invert()));
    const ss = (v, a, c) => { const t = clamp((v - y(a)) / (y(c) - y(a)), 0, 1); return t * t * (3 - 2 * t); }, floor3 = (yy) => { const lo = 1 - ss(yy, 0.02, 0.4), hi = ss(yy, 0.36, 0.78); return [[lo, 'pelvis'], [Math.max(0, 1 - lo - hi), 'belly'], [hi, 'chest']]; };
    const cotes = (n, x) => (n === 'thighR' || n === 'shinR' ? ss1(-x) : n === 'thighL' || n === 'shinL' ? ss1(x) : 1), ss1 = (v) => { const t = clamp((v + 0.012) / 0.03, 0, 1); return 1e-5 + t * t * (3 - 2 * t); };
    const wear = (geo, mat, segs, key) => { const m = new THREE.SkinnedMesh(memo(body + key, () => weigh(geo(), BONES, segs, (n, x, yy, z) => (/^(arm|fore)/.test(n) ? 1e-4 + Math.max(0, 1 - Math.max(0, this.sleeves(x, yy, z)) / 0.08) ** 2 : cotes(n, x)), segs.chest && floor3)), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(this.skeleton, new THREE.Matrix4()); root.add(m); return m; };
    const S = {}; for (const k of ['R', 'L']) Object.assign(S, { ['arm' + k]: [[A(R['sh' + k]), A(R['el' + k])]], ['fore' + k]: [[A(R['el' + k]), A(R['wr' + k])]], ['thigh' + k]: [[A(R['hp' + k]), A(R['kn' + k])]], ['shin' + k]: [[A(R['kn' + k]), A(R['an' + k])]] });
    const trunk = { pelvis: [[[-b.hw * 0.5, y(-0.02), 0], [b.hw * 0.5, y(-0.02), 0]], [[0, y(0), 0], [0, y(0.1), 0]]], belly: [[[0, y(0.28), 0], [0, y(0.48), 0]], [[-b.ww * 0.5, y(0.34), 0], [b.ww * 0.5, y(0.34), 0]]], chest: [[[0, y(0.66), 0], [0, y(1), 0]], [[-b.cw * 0.5, y(0.68), 0], [b.cw * 0.5, y(0.68), 0]]],
      clavR: [[[-b.sw * 0.5, y(0.9), 0], [-b.sw * 0.92, y(0.86), 0]]], clavL: [[[b.sw * 0.5, y(0.9), 0], [b.sw * 0.92, y(0.86), 0]]] };

    // --- La tenue : des vêtements taillés, posés les uns sur les autres -----------------
    const L = R.up + R.fore, dress = o.dress || {}, X = b.sw + L * 0.72 + 0.1;
    const cut = [[-0.42, b.hw * 1.24 + 0.018, b.hd * 1.24 + 0.018, -0.008], [-0.2, b.hw * 1.14 + 0.018, b.hd * 1.17 + 0.018, -0.008], [0.02, b.hw * 1.0, b.hd * 1.05, -0.002], [0.26, b.ww, b.wd * 1.06, b.belly || 0.004], [0.6, b.cw, b.cd, (b.belly || 0) * 0.35], [0.84, b.cw * 0.86, b.cd * 0.86, -0.008], [0.98, b.neck * 1.75, b.neck * 1.6, -0.014], [1.2, b.neck * 1.35, b.neck * 1.35, -0.01]].map(([k, ...r]) => [y(k), ...r]);
    { const large = b.hw * 0.56 + b.thigh * 1.02 + 0.03, fond = b.thigh * 1.02 + 0.03; cut[0][1] = Math.max(cut[0][1], large * 1.03); cut[1][1] = Math.max(cut[1][1], large); cut[1][2] = Math.max(cut[1][2], fond); cut[0][2] = Math.max(cut[0][2], fond * 1.03); }      // la basque recouvre les cuisses : le pantalon ne déborde jamais de la veste
    const trunkCut = tailor(cut, 2.35), arms = [];
    for (const k of ['R', 'L']) {
      const s = k === 'R' ? -1 : 1, sh = R['sh' + k], e = R['el' + k], w = R['wr' + k];
      arms.push([limb([s * b.sw * 0.45, y(0.9), -0.008], A(sh), b.arm * 0.9, b.arm * 0.98), 0.06], [limb(A(sh), A(e), b.arm, b.arm * 0.9), 0.03], [limb(A(e), A(w), b.arm * 0.9, b.fore * (s < 0 ? 0.74 : 1.02)), 0.02]);
    }
    this.sleeves = melt(arms);      // le flanc ne suit jamais le bras qui se lève
    // Deux ou trois vrais plis là où le tissu se tasse : coude, poignet, taille
    const crease = (t, at, w, n) => Math.sin((t - at) * n) * Math.exp(-(((t - at) / w) ** 2));
    const along = (x, yy) => (Math.abs(x) - b.sw) * 0.72 - (yy - y(0.86)) * 0.69;
    const jacketBody = melt([[trunkCut, 0.01], ...arms]), hem = (x) => (dress.gilet ? y(0.04) : y(-0.18) + Math.min(x * x, 0.05) * 0.3);
    const jacket = (x, yy, z) => {
      const t = along(x, yy); let d = jacketBody(x, yy, z);
      if (Math.abs(x) > b.sw) d -= 0.0065 * crease(t + z * 0.45, R.up, 0.045, 88) + 0.003 * (x > 0 ? crease(t, L * 0.9, 0.045, 110) : 0); else d -= 0.0045 * crease(yy + Math.abs(x) * 0.35 + x * 0.12, y(0.2), 0.05, 82);
      return smax(smax(d, yy - y(1.13), 0.014), hem(x) - yy, 0.016);
    };
    // Culotte : bassin et jambes droites, resserrées sous le genou
    const seat = tailor([[-0.31, b.hw * 0.34, b.hd * 0.42, -0.012], [-0.26, b.hw * 0.66, b.hd * 0.74, -0.012], [-0.21, b.hw * 0.88, b.hd * 0.94, -0.011], [-0.14, b.hw * 0.99, b.hd * 1.03, -0.01], [-0.04, b.hw * 1.01, b.hd * 1.04, -0.008], [0.2, b.ww * 0.92, b.wd * 0.9, 0]].map(([k, ...r]) => [y(k), ...r]), 2.3), br = [[seat, 0.02]], so = [], up = [], sole = [], low = {};
    for (const [k, s] of [['R', -1], ['L', 1]]) {
      const h = R['hp' + k], n = R['kn' + k], a = R['an' + k], q = low[k] = n.clone().lerp(a, 0.26);
      br.push([limb(A(h), A(n), b.thigh * 1.02, b.calf * 1.24), 0.045], [limb(A(n), [q.x, q.y, q.z - b.calf * 0.1], b.calf * 1.24, b.calf * 1.2), 0.02]);
      so.push([limb(A(n), A(a), b.calf * 1.02, b.calf * 0.66), 0.004], [limb([lerp(n.x, a.x, 0.3), lerp(n.y, a.y, 0.3), -b.calf * 0.2], [lerp(n.x, a.x, 0.55), lerp(n.y, a.y, 0.55), -b.calf * 0.1], b.calf * 0.84, b.calf * 0.62), 0.05]);
      up.push([limb([a.x, 0.062, -0.05], [a.x + s * 0.01, 0.05, 0.118], 0.05, 0.047), 0.02], [limb([a.x, 0.066, -0.02], [lerp(n.x, a.x, 0.8), 0.15, 0], 0.05, b.calf * 0.78 + 0.011), 0.03], [limb([a.x, 0.1, 0.012], [a.x + s * 0.006, 0.062, 0.09], 0.036, 0.036), 0.03]);
      const f = limb([a.x, 0.016, -0.05], [a.x + s * 0.012, 0.016, 0.122], 0.055, 0.054); sole.push([(x, yy, z) => smax(f(x, 0.016, z), Math.abs(yy - 0.014) - 0.015, 0.008), 0.004]);
    }
    // Deux jambes, pas une jupe : sous l'entrejambe, un jour les sépare jusqu'en bas
    const fourche = y(-0.27), jambes = melt(br), legs = (x, yy, z) => smax(jambes(x, yy, z), 0.007 - Math.abs(x) - Math.max(0, yy - fourche) * 0.9, 0.022);
    const kn = R.knR.y, cuffY = low.R.y - b.calf * 0.55, over = (x) => (dress.gilet ? y(dress.gilet.lowK < -0.2 ? -0.12 : -0.05) : hem(x)), breech = (x, yy, z) => smax(smax(legs(x, yy, z) + 0.05 * Math.max(0, Math.min(1, (yy - over(x) + 0.004) / 0.045)) - 0.0035 * crease(yy + z * 0.3, cuffY + 0.07, 0.04, 90), yy - over(x) - 0.04, 0.014), cuffY - yy, 0.015);
    const bas0 = melt(so), sock = (x, yy, z) => smax(bas0(x, yy, z), 0.1 - yy, 0.006), upper = melt(up), slab = melt(sole), shoe = (x, yy, z) => smin(smax(smax(upper(x, yy, z), 0.02 - yy, 0.006), yy - 0.152, 0.012), slab(x, yy, z), 0.004);
    // Gilet ou plastron : une épaisseur de plus, avec ses vraies emmanchures
    const V0 = dress.gilet && { t: 0.02, neck: y(0.76), slope: 1.3, low: y(-0.06), tip: 0.45, ...dress.gilet }; if (V0) V0.low = y(V0.lowK ?? -0.06);
    const vest = V0 && ((x, yy, z) => {
      const ax = Math.abs(x), hole = Math.hypot((ax - b.sw * 1.12) * 1.05, (yy - y(0.8)) * 0.72) - b.arm * 1.42; const pan = V0.lowK < -0.2 ? 0.014 * Math.max(0, Math.min(1, (y(0.02) - yy) / 0.07)) : 0;      // longue tunique : le bas s'évase, la cuisse passe dessous
      let d = smax(trunkCut(x, yy, z) - V0.t - pan, yy - y(0.985), 0.01); d = smin(d, smax(jacketBody(x, yy, z) - V0.t * 0.8, ax - b.sw * 0.8, 0.02), 0.02);
      d = smax(d, -hole, 0.016); if (z > 0) d = smax(d, (yy - V0.neck - ax * V0.slope) * 0.55, 0.016);
      return smax(d, V0.low - 0.035 * Math.exp(-((ax / 0.1) ** 2)) * Math.max(0, Math.min(1, z * 12)) - yy, 0.036);
    });
    const field = (x, yy, z) => { let d = 9; if (yy > y(-0.3)) { d = jacket(x, yy, z); if (vest) d = Math.min(d, vest(x, yy, z)); } if (yy < y(0.25)) d = Math.min(d, breech(x, yy, z)); if (yy < kn + 0.05) d = Math.min(d, sock(x, yy, z)); if (yy < 0.24) d = Math.min(d, shoe(x, yy, z)); return d; };
    let layer = 0; const garb = (f, lo, hi, h, color, paint, u, segs, m) => wear(() => shade(skin(f, lo, hi, h), field), painted(color, paint, u, { vertexColors: true, ...m }), segs, 'L' + layer++);
    const U = { uA: col(o.color), uB: col(o.trim), uW: col(CREAM), uD: { value: new THREE.Vector4(b.sw, y(0.86), R.up, L) }, uE: { value: new THREE.Vector4(y(0), y(1) - y(0), b.cw, b.hw) }, uBack: { value: this.back(o) }, uG: col(dress.glove || CREAM) };
    const body4 = { ...trunk, armR: S.armR, foreR: S.foreR, armL: S.armL, foreL: S.foreL, thighR: S.thighR, thighL: S.thighL }, trunk3 = { ...trunk, thighR: S.thighR, thighL: S.thighL }, shins = { thighR: S.thighR, shinR: S.shinR, thighL: S.thighL, shinL: S.shinL };
    garb(jacket, [-X, y(-0.32), -0.3], [X, y(1.2), 0.34], G, dress.jacket || CREAM, `
        float ax = abs(p.x), k = (p.y-uE.x)/uE.y, al = (ax-uD.x)*.72-(p.y-uD.y)*.69, arm = step(uD.x,ax)*step(-.03,al)*step(-.2,(ax-uD.x)*.69+(p.y-uD.y)*.72), hem = p.y-(uE.x-${dress.gilet ? '9.' : '.18*uE.y'}+min(ax*ax,.05)*.3), front = step(0.,p.z);
        // Coutures : emmanchure, côtés, ourlet, poignet
        c = mix(c, uG, arm*step(p.x,0.)*edge(al-uD.w*.8)); float s1 = ax-uD.x*.97+(p.y-uD.y)*.12, s2 = p.z+.004; gHgt -= .004*fold(s1,.005)*step(.62,k); c *= 1.-.25*line(s1,.0013)*step(.62,k);
        gHgt -= .003*fold(s2,.004)*(1.-arm)*(1.-step(.62,k)); c *= 1.-.18*line(s2,.0012)*(1.-arm)*(1.-step(.62,k));
        gHgt -= .003*fold(hem-.022,.004); c *= 1.-.2*line(hem-.022,.0012);
        float z1 = p.x-.045; if (p.z>0.) { gHgt -= .005*fold(z1,.005)*(1.-arm); c *= 1.-.35*line(z1,.0016)*(1.-arm); }
        ${CUTS[dress.cut || 'uni']}
        c = mix(c, uA, edge(k-1.055)*(1.-arm)); gHgt -= .004*fold(k*uE.y-1.055*uE.y,.004)*(1.-arm);
        if (p.z<0.) { vec2 q = vec2(.5-p.x/.27, (k-.5)*uE.y/.125+.5); if (q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) c = mix(c, ${dress.print || 'uA'}, texture2D(uBack,q).a); }`, U, body4);
    const hors = vest ? (x, yy, z) => Math.min(vest(x, yy, z), jacket(x, yy, z)) : jacket; this.tour = (a, yy) => { let d = 0.32; const X = Math.sin(a), Z = Math.cos(a); while (d > 0.05 && hors(X * d, yy, Z * d) > 0) d -= 0.002; return d; };      // le tour de taille, là où une jupe s'attache
    if (vest) {
      garb(vest, [-b.sw - 0.12, Math.min(y(-0.2), V0.low - 0.08), -0.3], [b.sw + 0.12, y(1.05), 0.36], 0.0135, V0.color || o.color, `
        float ax = abs(p.x), k = (p.y-uE.x)/uE.y; ${V0.paint}`, U, trunk3, { roughness: V0.rough || 0.8 });
      // Boutons : ils vivent sur la cage
      for (const [bx, bk] of V0.buttons || []) { let z = 0.35; while (z > 0 && vest(bx, y(bk), z) > 0) z -= 0.002; const q = new THREE.SphereGeometry(0.0125, 16, 10).scale(1, 1, 0.55).translate(bx, y(bk), z + 0.002); wear(() => q, new THREE.MeshStandardMaterial({ color: V0.metal || o.trim, metalness: 0.5, roughness: 0.35 }), trunk3, 'b' + bx + bk); }
    }
    const W = b.hw + 0.17;
    garb(breech, [-W, cuffY - 0.03, -0.27], [W, y(0.12), 0.26], G, dress.breeches || CREAM, `
        float ax = abs(p.x), cu = p.y-uK; float sd = p.z-.002, out1 = step(uE.w*.55,ax); gHgt -= .003*fold(sd,.004)*out1; c *= 1.-.18*line(sd,.0012)*out1;
        gHgt -= .004*fold(cu-.03,.004); c *= 1.-.22*line(cu-.03,.0013); ${dress.leg || ''}`, { ...U, uK: { value: cuffY } }, { ...trunk, ...shins });
    garb(sock, [-W - 0.04, 0.05, -0.18], [W + 0.04, cuffY + 0.05, 0.15], 0.011, dress.sock || o.color, `
        float u = p.y-uK; ${dress.band ?? 'c = mix(c, uB, line(u+.035,.011)); c = mix(c, uW, line(u+.062,.006));'}`, { ...U, uK: { value: cuffY } }, shins);
    const tige = (k) => { const n = R['kn' + k], a = R['an' + k]; return [A(n), A(n.clone().lerp(a, 1 - (0.125 - a.y) / (n.y - a.y)))]; };
    garb(shoe, [-W - 0.07, -0.02, -0.14], [W + 0.07, 0.2, 0.21], 0.0085, dress.shoe || '#fbf8f1', `
        float ax = abs(abs(p.x)-uE.y), t = p.z-p.y*.55; c = mix(c, uS, 1.-edge(p.y-.029)); float u = edge(p.y-.03);
        ${dress.boot ? 'c *= 1.-.3*line(p.y-.036,.003); float st = p.z-.045-p.y*.5; c *= 1.-.3*line(st,.006)*u; gHgt -= .003*fold(st,.005)*u;' : `c = mix(c, uA, u*(1.-edge(p.z+.055))); gHgt -= .003*fold(p.z+.055,.004)*u; float toe = p.z-.092-p.y*.4; gHgt -= .003*fold(toe,.004)*u; c *= 1.-.22*line(toe,.0014)*u;
        c = mix(c, uA, u*line(t-.035,.0075)); c = mix(c, uA, u*line(t-.005,.0075)); c = mix(c, uA, edge(p.y-.128));`}`, { ...U, uE: { value: new THREE.Vector4(0, Math.abs(R.anR.x), 0, 0) }, uS: col(dress.sole || o.trim) }, { footR: [[[R.anR.x, 0.03, -0.05], [R.anR.x, 0.03, 0.13]]], footL: [[[R.anL.x, 0.03, -0.05], [R.anL.x, 0.03, 0.13]]], shinR: [tige('R')], shinL: [tige('L')] });      // le col de la chaussure suit le tibia : la cheville reste toujours dans l'ouverture

    this.head = makeHead(o); root.add(this.head);
    // La bavette retombe sur la poitrine : son bas suit le buste, pas le menton
    { const h = this.head, dr = h.userData.mask.userData.drape; if (dr) { const coud = new THREE.Matrix4().copy(this.rest.chest).invert().multiply(new THREE.Matrix4().compose(R.neck.clone().add(V(0, b.tor * 0.12 + 0.122 * b.head, 0.02)), new THREE.Quaternion(), h.scale)), inv = new THREE.Matrix4(), mi = new THREE.Matrix4();
      h.userData.mask.traverse((m) => { if (m.isMesh) m.onBeforeRender = () => { inv.compose(h.position, h.quaternion, h.scale).invert(); const m = this.bones[1].matrix.elements, c = this.bones[13].matrix.elements; mi.copy(this.bones[1].matrix); mi.elements[12] = lerp(m[12], c[12], 0.45); mi.elements[14] = lerp(m[14], c[14], 0.45) + 0.012 + 0.03 * clamp(this.lunge || 0, 0, 1); dr.copy(inv).multiply(mi).multiply(coud); }; }); } }
    const hs = 0.92 + b.fore * 3;
    this.handR = new THREE.Group(); const gl = glove(cloth(dress.glove || CREAM), -1), wp = this.weapon = epee(o.color, o.sword); gl.scale.setScalar(hs); this.handR.add(gl, wp); gl.castShadow = gl.receiveShadow = true;
    this.handL = new THREE.Group(); const nue = () => (wp.prise ? cloth(dress.glove || CREAM) : vinyl(o.skin)); this.palm = openHand(nue(), 1); this.fist = fist(nue(), 1); this.handL.add(this.palm, this.fist); this.fist.visible = false; this.handL.scale.setScalar(hs); { const k = (0.96 + b.fore * 4.6) / hs; this.palm.scale.setScalar(k); this.fist.scale.setScalar(k); } this.palm.castShadow = this.fist.castShadow = true; this.deux = 0; this.outil = wp.prise || bare ? null : o.sword?.aspis ? aspis(o.sword.aspis) : o.sword?.dague ? (o.sword.kind === 'fouet' ? khanjar : dague)(o.sword.dague) : o.sword?.kind === 'canne' ? fourreau(wp.L, o.sword) : null; if (this.outil) { this.canne = !o.sword.dague && !o.sword.aspis; this.bouclier = !!o.sword.aspis; } if (o.sword?.kind === 'fouet' && !bare) { this.fouet = new Fouet(); root.add(this.fouet.mesh); } if (wp.prise || this.outil) { this.prise = glove(cloth(dress.glove || CREAM), 1); this.prise.castShadow = true; this.prise.visible = false; this.handL.add(this.prise); }
    // Crispin du gant, aligné sur l'avant-bras
    this.cuff = new THREE.Group(); this.cuff.matrixAutoUpdate = false; const f = b.fore;
    mesh(lathe([[f * 1.5, -0.15], [f * 1.46, -0.13], [f * 1.2, -0.05], [f * 0.86, 0.012]]), cloth(dress.gaunt || o.color, { side: THREE.DoubleSide }), this.cuff);
    mesh(new THREE.TorusGeometry(f * 1.5, 0.0075, 10, 40), cloth(o.trim), this.cuff, V(0, -0.148, 0), [Math.PI / 2, 0, 0]);
    root.add(this.handR, this.handL, this.cuff); if (this.canne || this.bouclier) root.add(this.outil); else if (this.outil) { this.outil.scale.setScalar(1 / hs); this.handL.add(this.outil); } this.etoffes = []; if (list || bare) return; if (o.dress?.patin) { this.lames = { R: lameDePatin(), L: lameDePatin() }; root.add(this.lames.R, this.lames.L); } if (o.tient) root.add(this.lampe = fanal());
    // Ce qui fait un personnage : sa coiffe, ses parures, ses étoffes
    if (o.hat?.k) this.head.add(this.coiffe = coiffe(o.hat)); this.osses = BONES; for (const q of o.plus || []) PARURES[q.k](this, q); root.traverse((m) => { if (m.isMesh && m.castShadow && m.frustumCulled) grossir(m.geometry); }); for (const q of o.etoffes || []) this.etoffes.push(new Etoffe(this, q));
  }
  /** Fixe des volumes taillés dans la pose de repos sur un os. */
  accroche(bone, l) { const inv = this.rest[bone].clone().invert(), b = this.bones[BONES.indexOf(bone)], done = new Set(); for (const [g, m] of l) { if (!done.has(g)) { g.applyMatrix4(inv); done.add(g); } mesh(g, m, b); } }
  drape(dt) { for (const e of this.etoffes) e.update(dt); }
  /** Rend sa mémoire : les formes partagées, elles, restent en réserve. */
  dispose() { this.root.removeFromParent(); this.skeleton.dispose(); this.root.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && !m.geometry.userData.shared) m.geometry.dispose(); for (const q of [].concat(m.material || [])) q.dispose(); }); this.print.dispose(); }
  back(o) {
    if (bare || list) return this.print = new THREE.Texture();
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 220; if (o.miroir) { x.translate(512, 0); x.scale(-1, 1); }      // le corps est en miroir, pas son nom
    const [haut, bas] = (o.back || '').split('\n'); if (bas) { x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [t, m, y] of [[haut, 96, 62], [bas, 118, 160]]) { let s = m; do { x.font = `800 ${s}px Rubik,sans-serif`; s -= 3; } while (x.measureText(t).width > 490); x.fillText(t, 256, y); } } else if (o.back) { let s = 200; do { x.font = `800 ${s}px Rubik,sans-serif`; s -= 6; } while (x.measureText(o.back).width > 480); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.back, 256, 118); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; this.print = t; return t;
  }
  jolt(k = 1, zone = 'corps') {
    const s = this.springs, r = Math.random() < 0.5 ? -1 : 1;
    if (zone === 'tete') { s.nod.v -= 9 * k; s.tilt.v += 5 * r * k; } if (zone === 'jambe') { s.lean.v += 10 * k; s.hop.v += 1.6 * k; } if (zone === 'main') s.yaw.v -= 9 * k;
    s.lean.v -= 5 * k; s.yaw.v += 3 * r * k; s.nod.v -= 4 * k; s.tilt.v += 3 * r * k; s.hop.v += 0.5 * k;
  }
  swing(dt) {
    for (let n = 2; n--;) for (const s of Object.values(this.springs)) { s.v += (-s.k * s.x - s.d * s.v) * dt / 2; s.x += s.v * dt / 2; }
    this.springs.hop.x = Math.max(0, this.springs.hop.x);
  }
  put(name, a, b, ref) { const m = this.bones[BONES.indexOf(name)].matrix; frame(a, b, ref, m); m.multiply(NONE); }

  /** Manche : l'épaule et le coude tournent sans jamais vriller le tissu. */
  sleeve(k, sh, el, wr) {
    const { tip } = this.now, R = this.R, a0 = R['el' + k].clone().sub(R['sh' + k]).transformDirection(tip), a = el.clone().sub(sh).normalize(), f = wr.clone().sub(el).normalize(), ref = V(0, 0, -1).transformDirection(tip), q = new THREE.Quaternion();
    this.put('arm' + k, sh, el, ref.applyQuaternion(q.setFromUnitVectors(a0, a))); this.put('fore' + k, el, wr, ref.applyQuaternion(q.setFromUnitVectors(a, f)));
  }

  /** Bond : les deux pieds quittent le sol ensemble. */
  leap(dir) { for (const f of Object.values(this.feet)) { f.t = 0; f.dur = 0.25; f.lift = 0.1; f.from = f.s; f.heel = 0; } this.springs.hop.v += 0.75; this.springs.lean.v += dir * 1.6; }
  /** Ressort vectoriel : la masse traîne, dépasse, se pose. */
  follow(name, goal, k, z, dt, snap = 0) {
    const q = this.soft[name] ||= { x: goal.clone(), v: V() }, w = Math.sqrt(k), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, a = V();
    for (let i = 0; i < n; i++) { a.copy(goal).sub(q.x).multiplyScalar(k).addScaledVector(q.v, -2 * z * w); q.v.addScaledVector(a, h); q.x.addScaledVector(q.v, h); }
    return q.x.clone().lerp(goal, snap);
  }
  /** Le jeu d'un personnage : ce qu'il est en train de faire de lui-même (salut, victoire, manie…), et avec quelle présence. */
  joue(n) { if (n !== (this.acte?.n || '')) this.acte = n ? { n, t: 0 } : null; }
  jeu(dt) {
    const set = GESTES[this.o.jeu], a = this.acte, g = a && set?.[a.n]; if (g) { a.t += dt; this.jq = jouer(g, a.t, a.n === 'repos', set.net); this.jw += (1 - this.jw) * (1 - Math.exp(-8 * dt)); if (a.n === 'tic' && a.t > g.d) this.acte = null; }
    else if (this.jq) { this.jw *= Math.exp(-6 * dt); if (this.jw < 0.004) { this.jw = 0; this.jq = null; } }
    return this.jq || CALME;
  }
  /** Le chapeau passe de la tête à la main, et revient. */
  coiffer(main, dt) {
    const h = this.coiffe; if (!h) return; if (main !== !!this.nu) { this.root.updateMatrixWorld(true); (main ? this.handL : this.head).attach(h); this.nu = main; this.pose1 = 0; }
    if (!main && h.parent === this.head && this.pose1 < 1) { this.pose1 = Math.min(1, this.pose1 + dt * 5); const k = this.pose1 >= 1 ? 1 : 1 - Math.exp(-16 * dt); h.position.multiplyScalar(1 - k); h.quaternion.slerp(new THREE.Quaternion(), k); h.scale.lerp(V(1, 1, 1), k); }
  }
  /** Oublie tout élan : la prochaine pose est immédiate. */
  rest0() { this.acte = this.jq = null; this.jw = 0; if (this.coiffe) { this.head.add(this.coiffe); this.coiffe.position.set(0, 0, 0); this.coiffe.quaternion.identity(); this.coiffe.scale.set(1, 1, 1); this.nu = false; this.pose1 = 1; } this.air0 = null; for (const e of this.etoffes || []) e.reset(); this.aimed = this.pass = this.shownR = null; this.held = false; this.soft = {}; this.wrist = null; this.coude = undefined; this.pole = null; this.deux = undefined; this.glisse2 = undefined; this.four = 0; this.tientF = 0; this.fourPos = undefined; this.range = undefined; this.couvert = undefined; this.bN = null; this.fou = null; if (this.fouet) this.fouet.neuf = true; this.dagO = 0; this.dagP = null; this.dagK = 0; this.vire = 0; if (this.weapon?.feux) { this.weapon.rotation.y = this.weapon.position.x = 0; } this.th = null; this.kick0 = null; this.feet = { R: { s: NaN }, L: { s: NaN } }; this.vz = 0; }
  /** À petites jambes, petits pas : au-delà, la jambe se tend à bloc et le genou claque d'une image à l'autre. */
  get foulee() { return Math.min(1, (this.o.build.leg - 0.085) / 0.8); }
  /** Appuis : un pied posé ne glisse pas ; il repart quand le corps l'a quitté, le pied de tête d'abord. */
  plant(dt) {
    const { base: s, fwd, lunge: L, fleche: F, feet, vz } = this, up = Math.max(this.stand, this.salute), b = this.o.build;
    const { wide } = this.way, fo = this.foulee, reach = (l) => (0.29 + wide * 0.5 + (0.78 - wide * 0.5) * l * (1 - 0.35 * F) - 0.03 * this.wind) * fo, pas = (this.jq?.pas || 0) * this.jw * up, goal = { R: s + fwd + lerp(reach(L), 0.04, up) + pas, L: s + lerp((-0.32 - wide * 0.5 - 0.03 * L - 0.22 * F * L) * fo, -0.04, up) - pas * 0.5 };
    for (const k of ['R', 'L']) if (!(Math.abs(feet[k].s - goal[k]) < 1.6)) Object.assign(feet[k], { s: goal[k], y: 0, t: 1, dur: 0.1, lift: 0, from: goal[k], heel: 0 });
    // Sur la glace, on ne marche pas : on pousse, puis on file sur l'autre lame
    const ds = this.sp0 === undefined ? 0 : s - this.sp0; this.sp0 = s; const g = this.gl ??= { A: 0, ph: 0, c: 0, n: 0, D: 0, stop: 0, arret: 0, x: 0 };
    if (this.patins) {
      const q = (k) => 1 - Math.exp(-k * dt), libre = Math.max(0, 1 - 1.6 * Math.max(this.wind, L, this.arm, this.hurt, this.stun, this.parry * 0.7)) * (1 - up), v = clamp(Math.abs(vz) / 2.3, 0, 1);
      g.arret = Math.max(0, g.arret - dt / 0.75); const stop = smooth(clamp(g.arret * 3.2, 0, 1)) * libre; g.stop += (stop - g.stop) * q(16);
      g.A += (libre * (1 - 0.8 * g.stop) * (0.22 + 0.78 * v) - g.A) * q(libre < 0.5 ? 12 : 5); g.D += (clamp(vz / 0.9, -1, 1) - g.D) * q(6);
      const c0 = g.c; g.ph += dt * (1.9 + 3.3 * v); g.c += (Math.sin(g.ph) * 1.08 - g.c) * q(14); g.n += (Math.cos(g.ph) - g.n) * q(14); if (g.A > 0.45 && Math.abs(g.c) > 0.55 && Math.abs(c0) <= 0.55) this.coup = Math.sign(g.c); g.x += ((this.droite ? 0 : 0.2) * g.c * g.A - g.x) * q(this.droite ? 20 : 10);
    } else if (g.A) { g.A = Math.max(0, g.A - dt * 5); g.x *= Math.exp(-8 * dt); g.stop = 0; }
    const glisse = this.patins && L < 0.04 && !this.kick0 && !(this.full > 0.12 && this.dL > 0) && up < 0.5;
    if (glisse && Math.abs(ds) < 0.5) {
      for (const [k, e] of [['R', -1], ['L', 1]]) {
        // Une jambe porte, fléchie, sous le corps ; l'autre pousse de côté et derrière, puis revient au ras de la glace
        const f = feet[k], p = Math.max(0, -g.c * e), rentre = p * Math.max(0, g.n * e), avant = Math.max(0, g.D), q = 1 - Math.exp(-13 * dt), S0 = s + (k === 'R' ? 0.13 : -0.13), to = lerp(goal[k], S0 - p * (g.D > 0 ? 0.44 * g.D : 0.2 * g.D), g.A) + (k === 'R' ? 0.1 : 0) * g.stop;
        f.s += ds; f.s += (to - f.s) * q; f.t = 1; f.lift = 0; f.x = (f.x || 0) + ((e * (0.33 * p - 0.02) + 0.1 * g.stop * e) * Math.max(g.A, g.stop) - (f.x || 0)) * q; f.y = (f.y || 0) + (0.17 * rentre * avant * g.A - (f.y || 0)) * q; f.p = (f.p || 0) + (p * g.A - (f.p || 0)) * q;
      } this.idle = 0; return goal;
    }
    // De côté, en tournant autour de toi : le pied posé reste où il est, l'autre passe devant
    const la = (this.lat || 0) * (1 - up); this.latA = (this.latA || 0) + (smooth(clamp(Math.abs(la) / 0.45, 0, 1)) - (this.latA || 0)) * (1 - Math.exp(-11 * dt)); if (this.latA > 0.01) { const w = 8.5 + 2.2 * Math.abs(la); this.latP = (this.latP || 0) + w * dt; for (const [k, o] of [['R', 0], ['L', Math.PI]]) { const f = feet[k], q = 1 - Math.exp(-22 * dt); f.x = (f.x || 0) + (Math.sign(la) * Math.min(0.19, Math.abs(la) / w) * Math.sin(this.latP + o) * this.latA - (f.x || 0)) * q; if (f.t >= 1) f.y = 0.055 * Math.max(0, Math.cos(this.latP + o)) * this.latA; f.p = 0; } }
    else for (const k of ['R', 'L']) { feet[k].x = (feet[k].x || 0) * Math.exp(-9 * dt); feet[k].p = (feet[k].p || 0) * Math.exp(-9 * dt); }
    const lead = vz >= 0 ? ['R', 'L'] : ['L', 'R']; this.idle = Math.abs(vz) < 0.25 ? (this.idle || 0) + dt : 0;
    // Fente : le pied avant part en coup de pied, pointe levée, rase le sol et se pose talon d'abord, quand la jambe arrière a fini de pousser
    const K = this.full > 0.12 && this.dL > 0 || this.kick0 && L > this.pL - 1e-4 && L < this.full * 0.97; if (K && !this.kick0) this.kick0 = { s: feet.R.s, y: feet.R.y, L }; if (!K && this.kick0) { if (feet.R.t < 1) { feet.R.t = 1; feet.R.y = 0; this.land = 'R'; this.springs.sink.v -= 1.5 * this.full; this.springs.nod.v += 1.6 * this.full; } this.kick0 = null; }
    if (this.kick0) { const f = feet.R, k0 = this.kick0, q = clamp((L - k0.L) / Math.max(0.05, this.full * 0.97 - k0.L), 0, 1); Object.assign(f, { t: Math.min(0.99, q), s: lerp(k0.s, s + fwd + reach(this.full), q ** 0.9), y: k0.y * (1 - q) + 0.085 * Math.sin(Math.PI * q ** 0.8), heel: 1, lift: 0.085 }); }
    for (const k of lead) {
      if (k === 'R' && this.kick0) continue;
      const f = feet[k], o = feet[k === 'R' ? 'L' : 'R'], e = goal[k] - f.s;
      // Entre deux touches, on revient en marchant : de vrais pas, posés l'un après l'autre
      const rv = this.retour; if (rv) { if (f.t >= 1 && o.t >= 1 && Math.abs(e) > (Math.abs(vz) > 0.3 ? 0.17 : 0.06)) Object.assign(f, { t: 0, from: f.s, dur: clamp(0.25 - Math.abs(vz) * 0.035, 0.13, 0.24), lift: 0.05, heel: k === 'R' && vz >= 0 ? 1 : 0, va: clamp(vz * 0.2, -0.26, 0.26) }); }
      else if (f.t >= 1 && Math.abs(e) > (this.idle > 0.12 ? 0.045 : 0.15) && (o.t >= 0.55 || Math.abs(e) > 0.42)) {
        const big = Math.abs(e) > 0.3 || L > 0.15; Object.assign(f, { t: 0, from: f.s, dur: clamp(0.2 - Math.abs(vz) * 0.03, 0.11, 0.2), lift: big ? 0.075 : clamp(Math.abs(e) * 0.32, 0.018, 0.06), heel: k === 'R' && vz >= 0 ? 1 : 0 });
      }
      if (f.t < 1) {
        f.t = Math.min(1, f.t + dt / f.dur); const q = f.t, m = q * q * (3 - 2 * q), to = f.va && rv ? (k === 'R' ? Math.max : Math.min)(f.from + clamp(goal[k] + f.va - f.from, -0.7, 0.7), o.s + (k === 'R' ? 0.24 : -0.24)) : goal[k] + clamp(vz, -3, 3) * 0.085 * (1 - L);
        f.s = lerp(f.from, to, m); f.y = Math.sin(q * Math.PI) * f.lift; if (f.t >= 1) { f.y = 0; this.land = k; this.springs.sink.v -= 0.35 + f.lift * 5; }
      }
    }
    // Jamais un pied que la jambe n'atteint pas, jamais deux pieds croisés : au pire, il glisse
    { const M = this.retour ? 0.34 : 0.95; for (const k of ['R', 'L']) feet[k].s = goal[k] + clamp(feet[k].s - goal[k], -M, M); if (up < 0.3 && !this.patins && !this.kick0) { const m = 0.22 - (feet.R.s - feet.L.s); if (m > 0) feet[vz > 0 ? 'R' : 'L'].s += vz > 0 ? m : -m; } }
    return goal;
  }

  /** Pose complète, sans combat. */
  update(time, dt = 1 / 60) { this.trunk(time, dt); this.arms(time, dt); }
  /** Jambes, bassin, buste, tête. Regarde vers +z local ; side : -1 couvre sa droite, +1 sa gauche. */
  trunk(time, dt = 1 / 60) {
    const J = this.jeu(dt), jw = this.jw, { o, R, lunge: L, arm: AR, wind: W, hurt: h, stun: S, side: sd, parry: Q, beat: B, salute: G, stand: T, fleche: F, coil: Y, brace: N, open: E } = this, C = this.cheer * (1 - jw), D = this.sag * (1 - jw), X = 0, b = o.build, sp = this.springs, roar = this.win === 1 ? C : 0, pump = roar * Math.max(0, Math.sin(this.winT * 9)) * Math.exp(-this.winT * 0.7);
    const { way: w } = this;
    // L'inertie : le buste traîne au démarrage, plonge au freinage ; dL sait si la fente s'ouvre ou se referme
    if (dt > 1e-5) { this.dL = lerp(this.dL, (L - this.pL) / dt, 1 - Math.exp(-30 * dt)); this.pL = L; const acc = clamp((this.vz - this.pvz) / dt, -30, 30); this.pvz = this.vz; sp.lean.v -= acc * dt * 0.7; }
    const go = clamp(this.dL / 5, 0, 1), back = clamp(-this.dL / 3, 0, 1);
    this.plant(dt);
    const up = Math.max(T, G), rest = 1 - T, act = Math.max(L, AR), free = rest * (1 - act) * (1 - W * 0.7) * (1 - G) * (1 - S) * (1 - X);
    // Sautillement irrégulier : personne ne rebondit comme un métronome
    const mood = w.regulier ? 0.92 : 0.62 + 0.38 * Math.sin(time * 0.83 + this.seed) * Math.sin(time * 1.37 + this.seed * 2), pep = (this.pas = (this.pas ?? this.pep) + (this.pep - (this.pas ?? this.pep)) * Math.min(1, dt * 11)) * mood;
    this.ph = (this.ph || this.seed) + dt * (w.beat + 2.2 * this.pep + Math.min(3, Math.abs(this.vz)));
    const bounce = Math.sin(this.ph), sway = Math.sin(time * 1.15 + this.seed) * 0.6 + Math.sin(time * 2.1 + this.seed * 3) * 0.4, breathe = Math.sin(time * 2 + this.seed);
    const hl = this.lames ? LAME : 0, an = (this.lames ? R.anR.y + 0.011 : 0.085) + hl, fr = this.feet.R, fl = this.feet.L, rs = fr.s - this.s, ls = fl.s - this.s, spread = Math.abs(rs - ls), tip0 = Math.max(0, bounce) * 0.024 * pep * free, poise = free * (1 - N) * (1 - up) * w.heel;
    const swingR = fr.t < 1 ? Math.sin(fr.t * Math.PI) : 0, swingL = fl.t < 1 ? Math.sin(fl.t * Math.PI) : 0;
    const gl = this.patins ? this.gl : GL0, lg = J.large * jw * up, ec = (w.ecart || 0) * (1 - 0.6 * L), ar = V(lerp(-0.07 - ec, -b.hw * 0.72, up) - lg + (fr.x || 0), an + fr.y + tip0, rs), al = V(lerp(0.09 + ec - 0.04 * F, b.hw * 0.8, up) + lg + (fl.x || 0), an + fl.y + tip0 * 0.8 + 0.032 * poise + 0.035 * L * (1 - F) + 0.3 * F * L, ls); { const k = this.leve1 = Math.max(this.shiko || 0, (J.shiko || 0) * jw); if (k > 0.001) { const e = this.cote1 = (J.shiko || 0) * jw > 0.001 ? J.shikoS || 1 : this.shikoS || 1, g = e < 0 ? ar : al, o = e < 0 ? al : ar; g.x += e * 0.44 * k; g.y += 0.62 * k; g.z += (0.08 - g.z) * 0.6 * k; o.x += e * 0.1 * k; } }

    // La semelle touche vraiment le parquet : la cheville se lève juste de ce que demande la pointe ou le talon
    if (!this.lames) for (const [f, a, plus] of [[fr, ar, tip0], [fl, al, tip0 * 0.8 + 0.032 * poise + 0.035 * L * (1 - F)]]) { const p = clamp(f.pli || 0, -0.9, 0.9); a.y += R.anR.y + 0.002 - an - plus + (p > 0 ? 0.172 : -0.1) * Math.sin(p) - R.anR.y * (1 - Math.cos(p)); }

    // Bassin : le poids passe d'un pied à l'autre, se tasse avant de partir, traîne au freinage
    const mid = (rs + ls) / 2, low = lerp(lerp(R.H * (0.835 - w.low), R.H * 0.645, L) - 0.035 * go * (1 - L) - 0.045 * W - 0.05 * X - 0.075 * Q - 0.03 * S - 0.042 * Y - 0.03 * N - 0.05 * E - 0.07 * roar - 0.05 * pump, R.H * 0.985, up) - Math.max(0, spread - (0.61 + w.wide + 0.78 * L) * this.foulee) * 0.16;
    const hipGoal = V(0.045 * gl.c * gl.A + 0.02 + 0.02 * T * Math.sin(time * 0.9 + this.seed) + 0.055 * sd * Q + 0.012 * sway * free + 0.02 * (swingR - swingL) * rest,
      low + hl - gl.A * (0.055 - 0.022 * Math.cos(2 * gl.ph || 0)) - 0.07 * gl.stop + sp.sink.x + (bounce * 0.026 * pep) * free + 0.004 * breathe * T + 0.012 * (swingR + swingL) * rest - 0.05 * D - (J.bas + lg * 0.25) * jw,
      (0.02 + (this.weapon.prise ? 0.07 : 0) + 0.36 * L * (1 - 0.2 * F) - 0.1 * W + 0.42 * (mid + 0.02 - 0.37 * L) - 0.075 * back * (1 - L) - 0.05 * Q - w.lean * 0.12 + 0.05 * sway * free * pep - 0.12 * h - 0.06 * S - 0.045 * Y - 0.07 * N + 0.09 * E) * (1 - up) + 0.45 * mid * up - 0.2 * J.lean * jw);
    { const k = this.leve1; hipGoal.x -= (this.cote1 || 1) * 0.13 * k; hipGoal.y -= 0.03 * k; } const fast = act > 0.05, hip = this.follow('hip', hipGoal, fast ? 900 : 420, 0.82, dt, clamp(L * 1.6 - 0.6, 0, 1)); hip.y += sp.hop.x;
    // À deux mains, on ne se tient pas de profil : la poitrine fait face, les deux épaules viennent devant, et le buste suit les mains
    const prise = this.weapon.prise, car = prise ? (1 - T) * (1 - G) * (1 - C) : 0; if (prise) { const h1 = this.steel > 0 && this.sword ? this.sword.h : hip, a0 = Math.atan2(h1.x - hip.x, Math.max(0.3, h1.z - hip.z)), a = clamp(a0 * (a0 < 0 ? 0.75 : 0.6) - 0.06, -0.5, 0.42) + 0.12 * AR + (w.face || 0) * (1 - 0.5 * AR); this.face = lerp(this.face ?? a, a, 1 - Math.exp(-13 * dt)); }
    const stepTwist = clamp((rs - ls - (0.61 + w.wide + 0.78 * L) * this.foulee) * 0.35, -0.2, 0.2);
    const yaw0 = lerp(0.74 + w.turn + 0.16 * L - 0.12 * W + 0.05 * sway * free + stepTwist * 0.6, 0.12, T) * (1 - 0.6 * G * rest) + sp.yaw.x * 0.5 + 0.36 * sd * Q - 0.12 * B * S + 0.08 * N - 0.22 * E * sd + J.yaw * jw - gl.A * (0.3 + 0.16 * gl.c) + 0.42 * gl.stop, gk = this.gk = lerp(this.gk || 0, this.gauche || 0, 1 - Math.exp(-(this.serie ? 17 : 11) * dt)), yaw = lerp(lerp(yaw0, 0.3 + this.face * 0.55, car), -0.5, gk);
    const lean = (0.05 + w.lean * (1 - 0.6 * L) + 0.13 * L - 0.1 * go * (1 - L) - 0.13 * back + 0.34 * F * L - 0.07 * W - 0.42 * h - 0.24 * S + 0.05 * this.vz + 0.02 * bounce * pep * free + 0.05 * Y - 0.09 * N + 0.24 * E - 0.24 * roar + 0.16 * pump) * (1 - up) - 0.02 * T + 0.32 * D + sp.lean.x + J.lean * jw + gl.A * (0.15 * Math.max(0, gl.D) - 0.1 * Math.min(0, gl.D)) - 0.16 * gl.stop;
    const roll = this.leve1 * (this.cote1 || 1) * 0.3 + (0.15 * sd * Q + 0.13 * sd * E + 0.02 * sway * free) * rest + sp.tilt.x * 0.12 + J.roll * jw - 0.05 * gl.c * gl.A;
    // Colonne : bassin, ventre, cage. Chaque étage prend sa part de l'inclinaison et de la torsion, le haut arrive en dernier
    const curl = (w.curl * (1 - 0.7 * L) + 0.12 * Y + 0.16 * N + 0.3 * h + 0.14 * S + 0.1 * W + 0.3 * E + 0.3 * D - 0.16 * C - 0.1 * go) * (1 - up * (1 - D)) + 0.03 * bounce * pep * free + J.lean * 0.45 * jw, twist = 0.22 * sd * Q - 0.16 * E * sd + sp.yaw.x * 0.5 + 0.14 * AR - 0.06 * W + 0.03 * Math.sin(time * 1.7 + this.seed * 2) * free + 0.2 * gl.c * gl.A - 0.4 * gl.stop;
    const turn = (rx, ry, rz) => new THREE.Matrix4().makeRotationX(rx).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')));
    const pel = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean * 0.35 - curl * 0.15, yaw, 0.02 * T + 0.05 * (swingL - swingR) * rest, 'YXZ')).setPosition(hip), P = (v) => v.clone().sub(V(0, R.H, 0)).applyMatrix4(pel), waist = P(R.waist);
    const y0 = lerp(yaw * 0.92 - stepTwist * 0.4 + twist * 0.4, lerp(yaw, this.face, 0.5), car), gut = turn(lean * 0.8 - curl * 0.05, y0, roll * 0.5).setPosition(waist), midp = R.mid.clone().sub(R.waist).applyMatrix4(gut);
    const tip = turn(lean + curl, lerp(yaw * 0.84 - stepTwist * 0.8 + twist, this.face, car), roll).setPosition(midp), K = (v) => v.clone().sub(R.mid).applyMatrix4(tip);
    const zP = V(0, 0, 1).transformDirection(pel), zG = V(0, 0, 1).transformDirection(gut), zC = V(0, 0, 1).transformDirection(tip), neck = K(R.neck);
    this.put('pelvis', hip, waist, zP); this.put('belly', waist, midp, zG); this.put('chest', midp, neck, zC);
    const air = 1 + 0.012 * breathe * (1 + this.tired); this.bones[1].matrix.scale(V(air, 1, air));
    // Épaules : l'omoplate part avec le bras, l'autre s'efface ; elles montent quand on encaisse, roulent quand on patiente
    const roll2 = Math.max(0, Math.sin(time * 0.61 + this.seed * 3)) ** 14 * free, SH = {}, slip = {
      R: V(0.012 * Q, 0.012 * AR + 0.02 * N + 0.02 * S + 0.05 * C - 0.02 * D + 0.022 * roll2 + 0.006 * breathe * this.tired, 0.055 * AR - 0.03 * W - 0.015 * h),
      L: V(-0.012 * L, 0.03 * E + 0.025 * h + 0.02 * N + 0.05 * C * (this.win ? 0.3 : 1) - 0.02 * D - 0.02 * L + 0.02 * roll2, -0.05 * L - 0.025 * AR + 0.03 * Q) }; if (prise) { const d = this.deux ?? 1; slip.L.lerp(V(-0.03, 0.01, 0.075), d); slip.R.lerp(V(0.02, 0.01 + 0.012 * AR, 0.035 + 0.03 * AR), d * car); }
    for (const k of ['R', 'L']) { const n = slip[k].length(), d = n > 1e-5 ? slip[k].transformDirection(tip).multiplyScalar(n) : slip[k], m = this.bones[BONES.indexOf('clav' + k)].matrix.copy(this.bones[1].matrix); m.elements[12] += d.x; m.elements[13] += d.y; m.elements[14] += d.z; SH[k] = K(R['sh' + k]).add(d); }

    // Jambes : la pointe se lève à la fente et le talon se pose ; le talon arrière pousse
    const cv = (w.jambe || 0) * (1 - 0.55 * L);      // chevalier, bûcheron : la jambe arrière regarde devant, comme celle de quelqu'un qui marche
    for (const [k, a, pole, turn, f] of [['R', ar, V(-0.12 - 0.1 * T, 0.1, 1), -0.12 * T - 0.6 * (fr.p || 0) + 0.95 * gl.stop, fr], ['L', al, V(lerp(1, 0.18, Math.max(up, gl.A, cv * 0.8)), 0.1, lerp(0.35, 1, Math.max(up, gl.A, cv * 0.8))), lerp(1.35, 0.3, Math.max(up, gl.A * 0.92, cv * 0.7)) + 0.6 * (fl.p || 0), fl]]) {
      const hp = P(R['hp' + k]), [kn, end, ref] = bend(hp, a, R.thigh, R.shin, pole);
      this.put('thigh' + k, hp, kn, ref); this.put('shin' + k, kn, end, ref);
      const sw = f.t < 1 ? Math.sin(f.t * Math.PI) : 0, toe0 = k === 'R' ? (f.heel ? -0.6 : 0.3) * sw * (0.35 + 0.65 * Math.max(L, Math.min(1, f.lift / 0.06))) - 0.4 * back * clamp(L * 3, 0, 1) + tip0 * 9 : 0.5 * sw + tip0 * 7 + 0.3 * poise * (1 - gl.A), pousse = (f.p || 0) * 0.3 + (this.patins ? f.y * 2.2 : 0);
      const toe = f.toe = f.toe === undefined ? toe0 : lerp(f.toe, toe0, 1 - Math.exp(-26 * dt));      // une attaque arrêtée net repose la pointe, elle ne la claque pas
      f.pli = toe + pousse + (k === 'L' ? 0.25 * L + 0.75 * F * L : 0);
      this.bones[BONES.indexOf('foot' + k)].matrix.makeRotationFromEuler(new THREE.Euler(f.pli, turn, (k === 'L' ? -0.22 * L * (1 - F) : 0) + 0.2 * gl.c * gl.A, 'YXZ')).setPosition(end); if (this.lames) { const m = this.lames[k].matrix.copy(this.bones[BONES.indexOf('foot' + k)].matrix), e = m.elements, h = 0.073 - R.anR.y; e[12] += e[4] * h; e[13] += e[5] * h; e[14] += e[6] * h; }
    }

    // Tête : le regard reste sur l'autre pendant que le corps travaille
    const hd = this.head, u = hd.userData; hd.position.copy(neck).add(V(0, b.tor * 0.12 + 0.122 * b.head, 0.02 + 0.03 * L + 0.02 * D)).add(V(0, 0, 0.14).multiplyScalar(Math.sin(curl + lean) * 0.55));
    hd.rotation.set(0.02 + 0.03 * L + 0.2 * h - 0.14 * E - 0.22 * roar + 0.5 * D + sp.nod.x * 0.6 + 0.02 * breathe * T, yaw * 0.12 * rest + 0.32 * D * Math.sin(time * 5.2) * Math.exp(-Math.max(0, this.winT - 0.3) * 0.9) + 0.06 * Math.sin(time * 0.5 + this.seed) * T - 0.1 * sd * Q, 0.1 * h + sp.tilt.x * 0.5 + 0.03 * T * Math.sin(time * 0.7) - roll * 0.5 + 0.05 * sway * free, 'YXZ');
    if (jw) { hd.rotation.x += J.T[0] * jw; hd.rotation.y += J.T[1] * jw; hd.rotation.z += J.T[2] * jw; }
    this.now = { tip, K, hip, waist, neck, free, bounce, sway, breathe, pep, sh: SH.R, SH, midp, hipL: P(V(b.hw * 0.62 + b.ww * 0.42 + 0.09 + 0.12 * Math.max(0, b.ww - 0.17), R.H + b.tor * 0.16, -0.035)) };
  }
  /** Le corps tel qu'il est affiché, pour la simulation : x vers la droite de l'écran. */
  /** Où est vraiment la main qui tient l'arme, dans le repère du duel : celle de la rapière, ou celle de la dague. */
  tient(g) { const s = this.root.rotation.y ? 1 : -1, z0 = this.root.position.z, m = g ? this.handL : this.handR, d = V(0, 0, 1).applyQuaternion(m.quaternion), p = m.position, sh = g ? this.now.SH.L : this.now.sh; const mx = this.mx; return { h: [mx * s * p.x, p.y, z0 - s * p.z], d: [mx * s * d.x, d.y, -s * d.z], sh: [mx * s * sh.x, sh.y, z0 - s * sh.z] }; }
  body(gauche) {
    const { R, o } = this, b = o.build, { K, hip, waist, neck, sh } = this.now, s = this.root.rotation.y ? 1 : -1, z0 = this.root.position.z, mx = this.mx, at = (v) => [mx * s * v.x, v.y, z0 - s * v.z];
    const kn = V().setFromMatrixPosition(this.bones[7].matrix), hp = V().setFromMatrixPosition(this.bones[6].matrix), hd = this.head.position, r = b.cw * 0.92, el = V().setFromMatrixPosition(this.bones[3].matrix), po = this.handR.position;
    return { sh: at(gauche ? this.now.SH.L : sh), arm: (R.up + R.fore) * 0.985 + 0.045, bras: this.shownR && [at(po.clone().lerp(el, 0.22)), at(el)], parts: [['corps', at(hip), at(neck.clone().lerp(waist, 0.22)), r], ['tete', at(hd), at(hd.clone().add(V(0, 0.03, 0))), 0.172 * b.head], ['jambe', at(hp), at(kn), b.thigh * 0.95]] };
  }
  /** Reçoit l'épée simulée et la traduit dans le repère du tireur. */
  wield(w, gauche) {
    const s = this.root.rotation.y ? 1 : -1, z0 = this.root.position.z, mx = this.mx * s, h = V(mx * w.h[0], w.h[1], s * (z0 - w.h[2])), t = V(mx * w.t[0], w.t[1], s * (z0 - w.t[2])), d = t.sub(h), l = d.length(); d.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(Z, d).invert(), f = V(mx * w.flex[0], w.flex[1], -s * w.flex[2]).applyQuaternion(q), squash = Math.max(0, w.L - l);
    const k = this.weapon.prise ? 0.3 : 1; this.sword = { h, d, squash: squash * k, up: (0.637 * Math.sqrt(squash * w.L) + f.y) * k, side: f.x * k, tour: w.tour }; this.dagS = null; if (gauche) { this.dagS = this.sword; this.sword = null; }
  }
  /** La simulation va reposer l'épée ailleurs : la main part d'où on la voit, et la rejoint. */
  relay() { if (this.shownR) this.pass = { t: 0, off: this.shownR.clone(), point: this.aimed.clone() }; }
  /** Les bras, une fois les lames calculées. */
  arms(time, dt = 1 / 60) {
    const { o, R, lunge: L, arm: AR, wind: W, hurt: h, stun: S, side: sd, parry: Q, salute: G, stand: T, brace: N, open: E, win: Wi } = this, jw = this.jw, J = this.jq || CALME, C = this.cheer * (1 - jw), D = this.sag * (1 - jw), b = o.build, wt = this.winT, { K, hip, free, bounce, sway, breathe, pep } = this.now;
    // Main armée : elle part avant le corps, vit en garde, pare large
    const sh = hip.y + b.tor * 0.84, wa = free * 0.02;
    const hr = V(-0.1 + 0.17 * sd + wa * Math.sin(time * 2.7 + this.seed), sh - 0.17 + wa * Math.sin(time * 3.4), 0.5 + 0.035 * sway * free + 0.03 * bounce * pep * free);
    hr.lerp(V(0.2 * sd - 0.05, sh - 0.06, 0.36), W); hr.lerp(V(-0.06 + 0.1 * sd, sh + (this.target.y - sh) * 0.3, 0.48 + 0.72 * this.reach), AR);
    hr.lerp(V(-0.28, sh - 0.52, 0.3), D);
    hr.lerp(V(-0.07, sh + 0.08, 0.3), G); hr.lerp(V(-b.sw - 0.11, R.H + 0.0, 0.17), T); hr.lerp(Wi === 1 ? V(-b.sw - 0.16, R.H + 0.06, 0.2) : Wi === 2 ? V(-b.sw - 0.04, sh + 0.46, 0.2) : V(-b.sw - 0.06, sh + 0.52 + 0.05 * Math.sin(wt * 7) * Math.exp(-wt), 0.14), C);
    const dir = this.target.clone().sub(hr).normalize(), ready = 1 - Math.max(W, AR);
    dir.lerp(V(0.08 - 0.12 * sd + 0.09 * Math.sin(time * 2.3 + this.seed) * free, 0.4 + 0.07 * Math.sin(time * 3.1) * free, 0.9).normalize(), ready * 0.5);
    if (this.weapon.prise) { hr.lerp(V(-0.1, R.H + 0.17, 0.4), T * (1 - C)); hr.lerp(V(-0.08, R.H + 0.14, 0.4), D); hr.lerp(V(-0.1, sh + 0.16, 0.34), C); }
    if (this.gk > 0.01) { const q = smooth(clamp(this.gk * 1.4, 0, 1)); hr.lerp(V(-b.sw - 0.24, sh - 0.12 + 0.1 * AR, 0.02 - 0.2 * AR), q); dir.normalize().lerp(V(-0.62, 0.42 + 0.2 * AR, 0.62 - 0.5 * AR).normalize(), q); }      // la dague part : la rapière s'ouvre en arrière et fait contrepoids
    dir.normalize().lerp(V(-0.1, -0.7, 0.6), D).lerp(V(0, 1, 0.06), G).lerp(V(-0.32, -0.62, 0.6), T).lerp(Wi === 1 ? V(-0.75, -0.25, 0.6) : Wi === 2 ? V(-0.05, 1, 0.22) : V(-0.12, 1, 0.12), C).normalize();
    if (this.weapon.prise) dir.lerp(V(-0.42, 0.72, 0.5).normalize(), T * (1 - C)).lerp(V(-0.3, 0.45, 0.8).normalize(), D).lerp(V(-0.18, 1, 0.12).normalize(), C).normalize();      // entre les assauts, l'arme repose en travers, toujours à deux mains
    if (J.wR) hr.lerp(V(...J.R).multiplyScalar(R.up + R.fore).add(this.now.SH.R), J.wR * jw); if (J.wD) dir.lerp(V(...J.D).normalize(), J.wD * jw).normalize();
    const exact = 0, stiff = 420;
    const hand = this.follow('hand', hr, stiff, 0.72, dt, exact), point = this.follow('dir', dir, stiff * 0.75, 0.62, dt, exact).normalize();
    // En combat, la main et la lame sont celles de la simulation, au millimètre. Quand elles reviennent en garde, le bras y va en arc de cercle, autour de l'épaule
    const sR = this.now.SH.R, sim = this.steel > 0 && this.sword;
    if (sim) { hand.copy(this.sword.h); point.copy(this.sword.d); if (this.leve > 0.002) { point.lerp(V(-0.16, 0.9, 0.34).normalize(), this.leve).normalize(); hand.y += (this.weapon.prise ? 0 : 0.05) * this.leve; hand.z -= (this.weapon.prise ? 0 : 0.06) * this.leve; } this.soft.hand.x.copy(hand); this.soft.dir.x.copy(point); this.soft.hand.v.set(0, 0, 0); this.soft.dir.v.set(0, 0, 0); }
    if (sim && !this.held && this.aimed) this.relay(); this.held = !!sim;
    if (this.pass) { const q = this.pass; q.t += dt / 0.42; if (q.t >= 1) this.pass = null; else { const k = q.t * q.t * (3 - 2 * q.t), to = hand.clone().sub(sR), l = lerp(q.off.length(), to.length(), k), a = q.off.clone().normalize(); to.normalize(); const far = (1 - a.dot(to)) / 2; a.lerp(to, k); a.x -= 0.7 * far * Math.sin(Math.PI * k); hand.copy(sR).addScaledVector(a.normalize(), l); point.lerp(q.point, 1 - k).normalize(); } }
    // Le poignet tourne : il ne saute jamais d'un côté à l'autre
    if ((!sim || this.pass) && this.aimed) { const an = this.aimed.angleTo(point), max = 13 * dt; if (an > max) { const ax = this.aimed.clone().cross(point); if (ax.lengthSq() < 1e-4) ax.set(1, 0, 0).cross(this.aimed); point.copy(this.aimed).applyAxisAngle(ax.normalize(), max); } }
    this.aimed = (this.aimed || V()).copy(point);
    this.deuxMains(hand, point, J, jw, dt);
    const hold = () => { const g = hand.clone().addScaledVector(point, -0.045), d = g.clone().sub(sR).normalize(); return bend(sR, g, R.up, R.fore, SIDER.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z, d))); };      // le coude tombe vers l'extérieur, quelle que soit la direction
    let [eR, wR, pR, nR] = hold();
    for (let i = 0; i < 3; i++) { const fo = wR.clone().sub(eR).normalize(), an = Math.acos(clamp(fo.dot(point), -1, 1)), lim = this.weapon.prise ? 1.6 : sim ? 1.45 : 1.2; if (an <= lim) break; const ax = fo.clone().cross(point).normalize(); point.copy(fo).applyAxisAngle(ax, lim); [eR, wR, pR, nR] = hold(); }      // un poignet ne plie pas plus que ça
    this.shownR = hand.clone().sub(sR);
    this.sleeve('R', sR, eR, wR); frame(wR, wR.clone().add(wR).sub(eR), pR, this.cuff.matrix);
    this.handR.position.copy(wR).addScaledVector(point, 0.045);
    { // La main suit l'avant-bras, puis s'incline avec la poignée : pouce au-dessus, ongles à peine tournés vers le haut
      const fo = wR.clone().sub(eR).normalize(), tr = this.tourne = (this.tourne || 0) + ((sim && this.sword.tour || 0) - (this.tourne || 0)) * Math.min(1, dt * 14), up = thumbOf(fo, nR, -0.3 + 0.5 * T + 0.3 * C + tr, false).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(fo, point)).normalize();
      this.handR.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(point), up, point)); } const w = sim && !this.pass && this.sword; this.bow = w ? [w.up, w.squash, w.side] : [0, 0, 0]; this.weapon.setBend(...this.bow);

    // Bras arrière : balancier souple, projeté en arrière dans la fente. Tout se mesure depuis l'épaule, en longueurs de bras : aucun corps, aucun choc ne le met de travers
    const main = this.way.libre, sL = this.now.SH.L, U = R.up + R.fore, sweep = clamp(L * 1.25, 0, 1), hit = clamp(Math.max(h, S, E) * 1.6, 0, 1);
    const hipL = this.now.hipL.clone().sub(sL), base = LIBRE[main] || LIBRE.ouverte, pa = V(...base[0]), pf = V(...base[1]), g2 = [...base[2]], to = (a, k) => { g2[0] = lerp(g2[0], a[0], k); g2[1] = lerp(g2[1], a[1], k); };
    if (main === 'hanche') { const k = 1 - Math.max(hit, sweep); pa.set(0.86, -0.42, -0.3); const at = hipL.clone().addScaledVector(pa.normalize(), -R.up); pf.lerp(at.normalize(), k); to(HIP, k); }
    // Le bras libre équilibre : il s'ouvre vers l'arrière et balance à contretemps des jambes
    const gi = this.patins ? this.gl : GL0, pg = gi.A * (1 - Math.max(hit, sweep)); if (pg > 0.01) { pa.normalize().lerp(V(0.86, -0.22 + 0.1 * gi.n, -0.32 - 0.3 * gi.c).normalize(), pg); pf.normalize().lerp(V(0.86, 0.12 + 0.16 * gi.n, -0.12 - 0.42 * gi.c).normalize(), pg); to([-0.1, -0.2], pg); }
    pf.y += 0.09 * sway * free; pf.x += 0.05 * Math.sin(time * 1.7 + this.seed) * free;
    const pose = ([a, f, w], k) => { if (k <= 0) return; pa.normalize().lerp(V(...a).normalize(), k); pf.normalize().lerp(V(...f).normalize(), k); to(w, k); };
    pose(LIBRE.fente, Math.max(sweep, AR * 0.35)); pose(LIBRE.pare, Q * 0.6); pose(LIBRE.choc, clamp(Math.max(h * 0.8, S * 0.55, E * 0.8), 0, 1));
    const g = pa.normalize().clone().multiplyScalar(R.up).addScaledVector(pf.normalize(), R.fore); if (main === 'hanche') g.lerp(hipL, 1 - Math.max(hit, sweep)); let gl = g.length(); g.normalize();
    const to3 = (x, y, z, l, k) => { if (k <= 0) return; g.lerp(V(x, y, z).normalize(), k).normalize(); gl = lerp(gl, l * U, k); };
    to3(0.3, -0.92, 0.25, 0.95, D);
    { const k = Math.max(G, T); if (k > 0) { const l = hipL.length(); g.lerp(hipL.normalize(), k).normalize(); gl = lerp(gl, l, k); } }
    if (Wi === 1) to3(0.33, 0.12 - 0.5 * Math.max(0, Math.sin(wt * 9)) * Math.exp(-wt * 0.7), 0.8, 0.52, C); else if (Wi === 2) to3(0.95, 0.12 + 0.06 * Math.sin(wt * 3), 0.3, 0.9, C); else to3(0.3, 0.95 + 0.05 * Math.sin(wt * 7 + 1) * Math.exp(-wt), 0.12, 0.88, C);
    // Après le poing serré, le bras redescend le long du corps avant de reprendre la garde : jamais par-dessus l'épaule
    if (Wi === 1) to3(0.62, -0.78, 0.05, 0.9, smooth(C / 0.22) * smooth((0.82 - C) / 0.3));
    if (J.wL) to3(J.L[0], J.L[1], J.L[2], J.L[3], J.wL * jw);
    g.multiplyScalar(gl); g.y += (0.05 * N - 0.025 * bounce * pep) * free; g.z += 0.04 * this.vz * free;
    const off = this.follow('back', g, 130 + 120 * Math.max(sweep, hit), 0.8, dt).clone(); let ol = clamp(off.length(), 0.3 * U, 0.97 * U); off.normalize(); const wpn = this.weapon;
    // Une arme à deux mains : la main libre est sur le manche, à la place que `deuxMains` lui a gardée
    let mainG = null; if (wpn.prise && this.deux > 0.001) { const q = new THREE.Vector3(0, 0, 1).applyQuaternion(this.handR.quaternion); mainG = { p: this.handR.position.clone().addScaledVector(q, this.glisse2), q, k: smooth(this.deux) }; } else if (this.outil) { mainG = this.seconde(sL, hand, point, J, jw, dt); if (this.bouclier) { const e = V(0.75, -0.4, -0.3); mainG.q = mainG.p.clone().sub(sL).normalize().lerp(e.negate(), 0.35).normalize(); } }
    // Le coude fait le tour de l'épaule sans jamais se presser : il ne passe pas d'un côté à l'autre en une image
    const vers = (po, ref) => { const a0 = swivel(off, 0); po.addScaledVector(off, -po.dot(off)); const an = Math.atan2(a0.clone().cross(po).dot(off), a0.dot(po)); return an + Math.round((ref - an) / 6.2832) * 6.2832; };      // l'angle qui met le coude de ce côté
    let co = tourne(off, [2, -2.3, 2.5][Wi || 0], C); { const k = Math.max(T, G, C, D); if (k < 1) co = lerp(vers(pa, this.coude ?? co), co + Math.round(((this.coude ?? co) - co) / 6.2832) * 6.2832, k); }
    if (J.wL) { // Dans un geste, il reste dehors et un peu bas : jamais devant le visage
      const po = V(0.85, -0.5, -0.25), an = vers(po, this.coude ?? co); co = lerp(co, an, J.wL * jw * smooth(po.length() / 0.5)); }
    if (this.coude !== undefined && Math.abs(this.coude - co) > Math.PI) this.coude -= Math.round((this.coude - co) / 6.2832) * 6.2832;
    const libreK = mainG ? 1 - mainG.k : 1, c0 = this.coude; this.coude = c0 === undefined ? co : c0 + clamp(co - c0, -10 * dt, 10 * dt) * libreK;      // tant qu'il tient le manche, le bras libre n'a plus d'avis sur le coude
    let tenu = null; if (mainG) { const w = mainG.p.clone().addScaledVector(mainG.q, -0.045).sub(sL), l = w.length(); w.normalize(); const a = off.clone().lerp(w, mainG.k).normalize(); ol = lerp(ol, Math.min(l, 0.985 * U), mainG.k); off.copy(a); tenu = swivel(off, this.coude).lerp(this.degage(sL, sL.clone().addScaledVector(off, ol), off, dt), mainG.k); if (mainG.k > 0.3) this.coude = vers(tenu.clone(), this.coude); } else this.pole = null;
    const [eL, wL, pL, nL] = bend(sL, sL.clone().addScaledVector(off, ol), R.up, R.fore, tenu || swivel(off, this.coude));
    this.sleeve('L', sL, eL, wL);
    // Main libre : [rotation de l'avant-bras, cassure du poignet] selon ce que fait le corps
    to([0.2, -0.15], D); to(HIP, Math.max(G, T)); to(Wi === 1 ? [-1.2, 0] : Wi === 2 ? [-1.1, 0.12] : [0.5, 0.2], C);
    if (J.wL) to(J.W || [0.4, -0.1], (J.W ? J.wW : J.wL) * jw);
    const w2 = this.wrist = this.wrist ? this.wrist.map((v, q) => lerp(v, g2[q], 1 - Math.exp(-14 * dt))) : g2, fo = wL.clone().sub(eL).normalize(), th = this.pouce(fo, thumbOf(fo, nL, w2[0], true), dt), palm = fo.clone().cross(th), axis = fo.clone().multiplyScalar(Math.cos(w2[1])).addScaledVector(palm, -Math.sin(w2[1])).normalize();
    this.handL.position.copy(wL).addScaledVector(fo, 0.004); this.handL.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(th, axis.clone().negate(), axis.clone().cross(th)));
    if (this.bouclier) { mainG.k = 1; mainG.q.copy(fo); } else if (this.outil && !this.canne) { const k = mainG.k, q = J.Q && J.wQ * jw > 0.01 ? V(...J.Q).normalize() : th.clone().multiplyScalar(0.75).addScaledVector(fo, 0.45).normalize(); mainG.q.lerp(q, 1 - k).normalize(); mainG.k = 1; }
    if (mainG) { const up = th.clone().addScaledVector(mainG.q, -th.dot(mainG.q)); if (up.lengthSq() < 0.02) up.set(0, 1, 0).addScaledVector(mainG.q, -mainG.q.y); up.normalize(); const Q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(mainG.q), up, mainG.q)); this.handL.quaternion.slerp(Q1, mainG.k); this.handL.position.addScaledVector(mainG.q, 0.045 * mainG.k); }
    { const w = this.tranche || 0; this.tranche0 = lerp(this.tranche0 || 0, w, 1 - Math.exp(-15 * dt)); wpn.rotation.z = wpn.prise || o.sword?.kind === 'cimeterre' ? this.tranche0 : 0; wpn.position.z = lerp(wpn.position.z, (J.glis || 0) * jw + (this.recul || 0), 1 - Math.exp(-12 * dt)); if (wpn.prise && jw) wpn.rotation.z = lerp(wpn.rotation.z, J.tr || 0, jw); }
    this.coiffer(J.chap * jw > 0.5, dt); this.vent(dt, time); this.serre = !!mainG && mainG.k > (this.canne ? 0.5 : 0.96); this.libre(); if (this.canne) this.fourreau(hand, point); if (this.bouclier) this.pose2(eL, wL, dt); if (this.fouet) this.fouette(dt);
    if (!this.serre) this.fist.visible = Wi === 1 && C > 0.35 || J.poing * jw > 0.5 || main === 'hanche' && C <= 0.35 && J.wL * jw <= 0.5 || !!this.lampe; this.porte(dt); if (!this.serre) this.palm.visible = !this.fist.visible; this.feu(dt, time); this.drape(dt);
    return { R: [sR, eR, wR, pR, point], L: [sL, eL, wL, pL, axis, th] };

  }
  /** L'autre main tient quelque chose : la dague, toujours ; le fourreau de la canne, quand la lame est dehors. */
  seconde(sL, hand, point, J, jw, dt) {
    const { stand: T, salute: G, lunge: L, arm: AR } = this, C = this.cheer * (1 - jw), D = this.sag * (1 - jw), U = this.R.up + this.R.fore, go = J.wL * jw, sm = (n, v, k, z = 0.85) => this.follow(n, v, k, z, dt).clone();
    if (this.canne) {
      const nu = Math.max(J.nu * jw || 0, this.nue || 0); this.four = this.range !== undefined ? 1 - this.range : clamp((this.four ?? 0) + (nu > 0.5 ? dt / 0.17 : -dt / 0.3), 0, 1); const f = this.four, a = clamp(f / 0.55, 0, 1), b = smooth((f - 0.55) / 0.45), O = this.fourPos ??= { p: V(), q: V(0, 0, 1) };
      const bat = sL.clone().add(V(0.13 * U + 0.16 * AR, -0.8 * U, 0.05 - 0.14 * L)), bq = V(0.2, -0.62, -0.76).normalize(), sp = hand.clone().addScaledVector(point, 0.95 * a);
      O.p.copy(sp).lerp(bat, b); O.q.copy(point).lerp(bq, b); if (O.q.lengthSq() < 0.05) O.q.set(1, 0, 0); O.q.normalize();
      this.tientF = clamp((this.tientF || 0) + (f > 0.02 || nu > 0.5 || this.saisit ? dt / 0.12 : -dt / 0.22), 0, 1); const g = O.p.clone().addScaledVector(O.q, b > 0 ? lerp(0.16, 0.06, b) : 0.16);
      return { p: g, q: O.q.clone(), k: smooth(this.tientF) * (1 - go) };
    }
    if (this.bouclier) { // l'aspis : l'avant-bras en travers du corps, le poing au bord ; il s'ouvre, il se referme, il cogne
      const c = this.couvert = lerp(this.couvert ?? 1, this.couvre ?? 1, 1 - Math.exp(-(this.vifB || 11) * dt)), h = this.heurt || 0, at = V(-0.3 * U, -0.36 * U, 0.6 * U), va = (x, y, z, k) => { if (k > 0) at.lerp(V(x, y, z).multiplyScalar(U), k); };
      va(0.78, -0.34, -0.06, 1 - c); va(-0.16, -0.2, 0.86, h); va(0.3, -0.42, 0.62, Math.max(L, AR * 0.7) * 0.75 * (1 - h)); va(0.08, -0.5, 0.42, clamp(Math.max(this.hurt, this.stun) * 1.5, 0, 1) * 0.7); va(0.16, -0.62, 0.42, Math.max(T, D)); va(0.0, -0.36, 0.5, G); va(0.3, 0.74, 0.28, C);
      return { p: sL.clone().add(sm('dague', at, 230)), q: null, k: 1 - go };
    }
    const o = smooth(this.dagO || 0), at = V(-0.06 * U, -0.36 * U, 0.72 * U), q = V(-0.46, 0.72, 0.5);      // la dague croise devant elle, pointe en dedans
    const va = (x, y, z, a, b, c, k) => { if (k > 0) { at.lerp(V(x, y, z).multiplyScalar(U), k); q.normalize().lerp(V(a, b, c).normalize(), k); } };
    va(0.6, -0.16, 0.42, 0.72, 0.6, 0.34, o); va(0.5, -0.02, -0.1, 0.75, 0.62, -0.1, Math.max(L, AR * 0.6) * (1 - o)); { const s = this.vifK = lerp(this.vifK || 0, this.serie ? 1 : 0, 1 - Math.exp(-14 * dt)), v = (this.vivace || 0) * (1 - o) * (1 - s) * (1 - Math.max(L, AR)), t = this.temps = (this.temps || 0) + dt; q.x += 0.34 * v * Math.sin(t * 5.2); q.y += 0.2 * v * Math.cos(t * 5.2); at.x += 0.05 * U * v * Math.cos(t * 5.2); at.y += 0.05 * U * v * Math.sin(t * 5.2); va(0.5, 0.26, 0.14, -0.4, 0.86, 0.3, s * (1 - o)); }      // en garde la dague tourne dans ses doigts ; en rafale elle reste levée, prête à partir
    va(0.34, -0.82, 0.12, 0.2, -0.75, 0.62, Math.max(T, D)); va(0.1, 0.06, 0.55, -0.3, 0.95, 0.1, G); va(0.42, 0.78, 0.16, 0.25, 0.95, 0.05, C); va(0.46, -0.5, 0.3, 0.5, 0.4, 0.6, clamp(Math.max(this.hurt, this.stun) * 1.5, 0, 1));
    if (this.fouet) {      // l'autre main garde le poignard : bas, contre la hanche ; il se lève quand le fouet tient ta lame
      const c = this.couteau || 0, m = 1 - Math.max(T, D, G, C); q.normalize(); va(0.36, -0.5, 0.42, -0.34, 0.5, 0.8, m * (1 - o)); va(0.4, 0.06, -0.16, -0.3, 0.12, 0.95, c * (1 - o));
    }
    const p = sm('dague', at, 210), d = sm('dagueD', q.normalize(), 190); let pw = sL.clone().add(p); if (this.dagP) this.dagK = Math.min(1, (this.dagK || 0) + dt / 0.09); else this.dagK = Math.max(0, (this.dagK || 0) - dt / 0.2); if (this.dagP) (this.dagP0 ??= V()).copy(this.dagP); if (this.dagK > 0) { const k = smooth(this.dagK), v = this.dagP0.clone().sub(sL); if (v.length() > 0.96 * U) v.setLength(0.96 * U); pw.lerp(sL.clone().add(v), k); d.lerp(V(-0.5, 0.86, 0.1), k); }
    if (this.dagS && this.steel > 0) { pw.copy(this.dagS.h); d.copy(this.dagS.d); this.soft.dague?.x.copy(pw).sub(sL); this.soft.dagueD?.x.copy(d); }      // c'est elle qui frappe : elle est là où le duel la met
    return { p: pw, q: d.normalize(), k: 1 - go };
  }
  /** Le bouclier est tenu par l'avant-bras : son centre près du coude, son bord au poing, sa face tournée vers l'autre. */
  pose2(el, wr, dt) {
    const m = this.outil, f = wr.clone().sub(el).normalize(), T = Math.max(this.stand, this.sag), C = this.cheer, c = this.couvert ?? 1, h = this.heurt || 0, J = this.jq, jw = this.jw, n = V(0.16 + 0.5 * (1 - c), 0.1, 1).lerp(V(0.85, 0.1, 0.62), T * 0.75).lerp(V(0.1, 0.2, 1), Math.max(C, h)); if (J?.wQ && jw) n.lerp(V(...J.Q), J.wQ * jw);
    n.addScaledVector(f, -n.dot(f)); if (n.lengthSq() < 0.03) n.set(1, 0, 0).addScaledVector(f, -f.x); n.normalize(); if (this.bN) { const a = 1 - Math.exp(-16 * dt); this.bN.addScaledVector(f, -this.bN.dot(f)).normalize().lerp(n, a).normalize(); } else this.bN = n.clone(); const N = this.bN, x = f.clone().negate();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, N.clone().cross(x), N)); m.position.copy(el).lerp(wr, 0.12).addScaledVector(N, 0.075 + this.o.build.fore);
  }
  /** Le fouet : `whip` dit ce que fait le geste, la corde fait le reste. */
  fouette(dt) {
    const w = this.whip || {}, J = this.jq, T = Math.max(this.stand, this.salute, this.sag), leve = J?.wD && this.jw ? Math.max(0, (J.D?.[1] ?? 0) - 0.55) / 0.45 * J.wD * this.jw : 0, q = this.fou ??= { a: 0, vol: 0, arme: 0, cote: 1, u: 1, jet: 0, prise: 0, large: 0, bout: V(0, 1, 1.4), h: V(0, 1, 1.4), d: V(0, 0, 1) }, e = (k) => 1 - Math.exp(-k * dt);
    const vol = w.vol ?? (T > 0.3 ? smooth(clamp(leve, 0, 1)) : 0); q.vol += (vol - q.vol) * e(vol > q.vol ? 7 : 16); q.arme += ((w.arme || 0) - q.arme) * e(14); q.jet = w.jet ? Math.min(1, q.jet + dt / 0.03) : Math.max(0, q.jet - dt / 0.07); q.prise = w.prise ? Math.min(1, q.prise + dt / 0.15) : Math.max(0, q.prise - dt / 0.09); q.large += ((w.lasso || 0) - q.large) * e(10);
    q.cote = w.cote ?? q.cote; q.u = w.u ?? 1; q.sens = w.sens ?? 1; q.force = w.force || 0; if (w.bout) q.bout.copy(w.bout); if (w.lame) { q.h.copy(w.lame.h); q.d.copy(w.lame.d); } const da = dt * (w.v ?? 5.4) * q.sens; q.a += da; this.tisse(dt, da);
  }
  tisse(dt, da = 0) {
    const q = this.fou, d = V(0, 0, 1).applyQuaternion(this.handR.quaternion), p = this.handR.position.clone().addScaledVector(d, MANCHE + 0.01 + this.weapon.position.z), h = this.head.position; q.t = (q.t || 0) + dt;
    this.fouet.update(dt, { main: p, dir: d, z: (this.root.rotation.y ? -1 : 1) * this.root.position.z, axe: h, tour: q.a, dtour: da, sens: q.sens || 1, vol: smooth(q.vol), arme: q.arme, cote: q.cote, large: q.large, jet: q.jet, u: q.u, bout: q.bout, prise: smooth(q.prise), lame: { h: q.h, d: q.d, L: 1.06 }, force: q.force, t: q.t });
  }
  /** Le fourreau suit la lame, la main, ou le trajet de l'une à l'autre. */
  fourreau(hand, point) {
    const m = this.outil, O = this.fourPos; if (this.four < 0.001) { m.position.copy(this.handR.position); m.quaternion.copy(this.handR.quaternion); return; }
    const up = V(0, 1, 0).applyQuaternion(this.handR.quaternion); up.addScaledVector(O.q, -up.dot(O.q)); if (up.lengthSq() < 0.02) up.set(1, 0, 0).addScaledVector(O.q, -O.q.x); up.normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(O.q), up, O.q)); m.position.copy(O.p).lerp(this.handL.position.clone().addScaledVector(O.q, -0.06), smooth((this.four - 0.55) / 0.45) * (this.serre ? 1 : 0));
  }
  /** Le bâton tourne autour de son milieu ; ses flammes montent toujours, et se couchent dans la vitesse. */
  feu(dt, time) {
    const w = this.weapon, f = w.feux; if (!f) return; if (this.vire) { this.vire = Math.min(1, this.vire + dt / 0.3); const q = smooth(this.vire), a = Math.PI * q * (this.vireS || 1), c = CENTRE * Math.cos(Math.PI * q) ** 2; w.rotation.y = a; w.position.x = -Math.sin(a) * CENTRE; w.position.z = c - Math.cos(a) * CENTRE; if (this.vire >= 1) { this.vire = 0; w.rotation.y = w.position.x = w.position.z = 0; } }
    w.updateWorldMatrix(true, false); for (const m of f) { const u = m.userData, p = V(0, 0, u.z).applyMatrix4(w.matrixWorld); if (u.ok && dt > 1e-5) { const v = p.clone().sub(u.x).divideScalar(dt); if (v.length() > 14) v.setLength(14); u.U.v.value.lerp(v, 1 - Math.exp(-22 * dt)); } u.ok = true; u.x.copy(p); u.U.t.value = time + u.z * 5; u.U.k.value = 0.92 + 0.06 * Math.sin(time * 13 + u.z * 9) + 0.05 * Math.sin(time * 23.7); }
  }
  /** De combien ce point entre dans le buste (rayon compris), et la direction pour en sortir, vers l'avant ou vers le flanc. */
  dansLeCorps(p, r) {
    const b = this.o.build, m = this.bones[1].matrix, q = p.clone().applyMatrix4(NONE.copy(m).invert()); NONE.identity(); if (q.y > b.tor * 0.46 || q.y < -b.tor * 0.62) return 0;
    const k = clamp((q.y + b.tor * 0.4) / (b.tor * 0.4), 0, 1), rx = lerp(b.ww, b.cw, k) + r, rz = lerp(b.wd ?? b.ww * 0.8, b.cd ?? b.cw * 0.75, k) + r, e = Math.hypot(q.x / rx, q.z / rz); return e < 1 ? (1 - e) * rz : 0;
  }
  /** Tenir à deux mains : le manche se place là où les deux bras l'atteignent, devant le corps. La main libre glisse, l'arme se rapproche ; on ne lâche que dans un geste voulu. */
  deuxMains(hand, point, J, jw, dt) {
    const pr = this.weapon.prise; if (!pr) return; const { R, o: { build: b } } = this, sL = this.now.SH.L, sR = this.now.SH.R, max = 0.955 * (R.up + R.fore), gz = this.weapon.position.z, bout = gz - this.weapon.talon, pr0 = Math.min(pr[1], Math.max(bout + 0.075, (J.pres || 0) * jw > 0.5 ? pr[1] : -9, lerp(pr[0], pr[2], smooth(Math.max(0.8 * this.wind, this.arm))))), tient = J.wL * jw > 0.35 && !(J.deux > 0.5) ? 0 : 1; this.deux = this.deux === undefined ? tient : this.deux + clamp(tient - this.deux, -2.8 * dt, 2.8 * dt); if (this.deux < 0.001) { this.glisse2 = pr[0]; return; }
    const at = (s) => hand.clone().addScaledVector(point, s - 0.045), loin = (s) => at(s).distanceTo(sL); let s = pr0;
    if (loin(s) > max) { let a = pr0, c = pr[1]; for (let i = 0; i < 8; i++) { const m = (a + c) / 2; if (loin(m) > max) a = m; else c = m; } s = c; } this.glisse2 = this.glisse2 === undefined ? s : lerp(this.glisse2, s, 1 - Math.exp(-14 * dt));
    const h0 = hand.clone(), k = smooth(this.deux), z = V(0, 0, 1).transformDirection(this.now.tip); z.y = 0; z.normalize();
    const avant = () => { if (!this.pole) return 0; const g = at(this.glisse2), d = g.clone().sub(sL).normalize(), po = this.pole.clone().addScaledVector(d, -this.pole.dot(d)); if (po.lengthSq() < 0.02) return 0; const [el] = bend(sL, g, R.up, R.fore, po.normalize()); let e = 0; for (const u of [0.45, 0.7, 0.88]) e = Math.max(e, this.dansLeCorps(el.clone().lerp(g, u), b.fore) / u); return e; };      // l'avant-bras aussi passe devant le buste, pas seulement la main
    for (let i = 0; i < 7; i++) {
      const g = at(this.glisse2), d = g.clone().sub(sL), l = d.length(); if (l > max) hand.addScaledVector(d, (max - l) / l);
      const e = Math.max(this.dansLeCorps(at(this.glisse2), b.fore * 1.25), this.dansLeCorps(at(bout + 0.06), 0.03), this.dansLeCorps(at(0), b.fore), avant()); if (e > 0) hand.addScaledVector(z, e);
      const r = hand.clone().addScaledVector(point, -0.045).sub(sR), m = r.length(); if (m > max) hand.addScaledVector(r, (max - m) / m);
    }
    const off = hand.clone().sub(h0), n = off.length(); if (n > 0.34) off.multiplyScalar(0.34 / n); hand.copy(h0).addScaledVector(off, k);
  }
  /** Le coude libre : dehors et un peu bas, et de plus en plus ouvert tant que le bras touche le buste. */
  degage(sh, wr, d, dt) {
    const { R, o: { build: b } } = this, plat = (v) => { v.addScaledVector(d, -v.dot(d)); return v.lengthSq() > 0.02 ? v.normalize() : null; }, bien = plat(V(0.77, -0.6, 0)), p0 = this.pole && plat(this.pole.clone()) || bien || plat(V(0, -1, 0)); let best = 9, tour = 0;
    for (let i = 0; i < 21; i++) {      // tout le cercle que le coude peut décrire, à partir de là où il est : le plus naturel, puis le plus dégagé
      const an = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.3, po = p0.clone().applyAxisAngle(d, an), [el] = bend(sh, wr, R.up, R.fore, po); let e = 0.007 * Math.abs(an) + (bien ? 0.012 * bien.angleTo(po) : 0);
      for (const u of [0.7, 0.85, 1]) e += this.dansLeCorps(sh.clone().lerp(el, u), b.arm * 0.6); for (const u of [0.2, 0.4, 0.6, 0.8]) e += this.dansLeCorps(el.clone().lerp(wr, u), b.fore * 0.9); if (e < best) { best = e; tour = an; }
    }
    return (this.pole = p0.applyAxisAngle(d, this.pole ? clamp(tour * (1 - Math.exp(-14 * dt)), -11 * dt, 11 * dt) : tour)).clone();
  }
  /** Ce que montre la main libre : ouverte, fermée, ou serrée sur le manche. */
  libre() { if (!this.prise) return; this.prise.visible = this.serre; if (this.serre) this.fist.visible = this.palm.visible = false; }
  /** Le fanal pend à son poing : il reste d'aplomb, et balance avec lui. */
  porte(dt) { const l = this.lampe; if (!l) return; const p = l.position, u = l.userData, h = this.handL.position; dt = Math.min(dt, 0.033); const vx = u.x0 ? (h.x - u.x0) / Math.max(dt, 1e-3) : 0, vz = u.z0 ? (h.z - u.z0) / Math.max(dt, 1e-3) : 0; u.x0 = h.x; u.z0 = h.z; u.ax = (u.ax || 0) + ((u.vx = (u.vx || 0) + (-(u.ax || 0) * 60 + clamp(vz, -3, 3) * 9 - (u.vx || 0) * 3) * dt) * dt); u.az = (u.az || 0) + ((u.vz = (u.vz || 0) + (-(u.az || 0) * 60 - clamp(vx, -3, 3) * 9 - (u.vz || 0) * 3) * dt) * dt); p.copy(h); p.y -= 0.02; l.rotation.set(clamp(u.ax, -0.7, 0.7), 0, clamp(u.az, -0.7, 0.7)); }
  /** Plumes, crêtes et pans de coiffe : ils traînent derrière la tête, puis la dépassent. */
  vent(dt, time) {
    const u = this.coiffe?.userData.vent; if (!u || dt < 1e-5) return; const z = this.root.position.z, p = this.head.position, q = this.head.rotation, a = [p.x + 0.2 * q.z * -1, p.y + 0.2 * q.x, (this.root.rotation.y ? -z : z) + p.z + 0.25 * q.x], w = this.air0; this.air0 = a; if (!w) { this.airV = [0, 0, 0]; u.value.set(0, 0, 0); return; }
    const x = u.value.toArray(); for (let i = 0; i < 3; i++) { const d = clamp((a[i] - w[i]) / dt, -4, 4), v = this.airV[i] += (-d * 26 - x[i] * 130 - this.airV[i] * 7) * Math.min(dt, 0.03); x[i] = clamp(x[i] + v * Math.min(dt, 0.03), -1.6, 1.6); } u.value.fromArray(x); this.coiffe.userData.temps.value = time;
  }
  /** La main libre tourne autour de l'avant-bras à vitesse humaine, même quand celui-ci passe à la verticale. */
  pouce(fo, th, dt) {
    if (this.th) { const p = this.th.addScaledVector(fo, -this.th.dot(fo)); if (p.lengthSq() > 0.05) { p.normalize(); const a = Math.atan2(p.clone().cross(th).dot(fo), p.dot(th)), m = 12 * dt; if (Math.abs(a) > m) th = p.clone().applyAxisAngle(fo, m * Math.sign(a)); } }
    this.th = th.clone(); return th;
  }
  /** Le ralenti rejoue les os eux-mêmes, au millimètre. */
  capture() {
    const a = new Float32Array(330); let i = 0; for (const q of this.bones) { a.set(q.matrix.elements, i); i += 16; } a.set(this.cuff.matrix.elements, i); i += 16;
    for (const q of [this.handR, this.handL, this.head]) { a.set([...q.position.toArray(), ...q.quaternion.toArray()], i); i += 7; } a.set([this.root.position.z, ...this.bow, this.serre ? 2 : this.fist.visible ? 1 : 0, this.weapon.rotation.z, this.weapon.position.z, ...(this.canne || this.bouclier ? [...this.outil.position.toArray(), ...this.outil.quaternion.toArray()] : this.fou ? CORDE.map((k) => this.fou[k] || 0).concat(this.fou.bout.toArray(), this.fou.h.toArray(), this.fou.d.toArray()) : [])], i); return a;
  }
  replay(a, b, k) {
    if (this.nu) this.rest0();
    const c = a.map((x, j) => x + (b[j] - x) * k); let i = 0; for (const q of this.bones) { q.matrix.fromArray(c, i); i += 16; } this.cuff.matrix.fromArray(c, i); i += 16;
    for (const q of [this.handR, this.handL, this.head]) { q.position.fromArray(c, i); q.quaternion.fromArray(c, i + 3).normalize(); i += 7; } this.root.position.z = c[i]; this.weapon.setBend(c[i + 1], c[i + 2], c[i + 3]); this.serre = c[i + 4] > 1.5; this.fist.visible = c[i + 4] > 0.5; this.palm.visible = !this.fist.visible; this.libre(); if (this.weapon.prise || this.weapon.rotation.z) { this.weapon.rotation.z = c[i + 5]; this.weapon.position.z = c[i + 6]; } if (this.canne || this.bouclier) { this.outil.position.fromArray(c, i + 7); this.outil.quaternion.fromArray(c, i + 10).normalize(); } if (this.fou) { let j = i + 7; for (const k of CORDE) this.fou[k] = c[j++]; for (const k of ['bout', 'h', 'd']) { this.fou[k].fromArray(c, j); j += 3; } this.tisse(1 / 60); } this.porte(1 / 90); this.drape(1 / 90);
  }
}
const NONE = new THREE.Matrix4(), Z = V(0, 0, 1), SIDER = V(-0.7, -0.7, 0).normalize();
