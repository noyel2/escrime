import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// L'établi du forgeron : ce que toutes les armes partagent.
// Repère de la main : z le long de l'arme, la poignée en 0, la pointe en L ; y vers le pouce ; le tranchant regarde vers -y.
const { sin, cos, PI, max, min } = Math;
/** Le tranchant de chaque grande arme, point par point : c'est lui qui s'allume, jamais le manche. */
export const FILS = {};
export const metal = (c, r = 0.26, m = 0.72) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side: THREE.DoubleSide, envMapIntensity: 2 });
export function grille(f, n, m) { const g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(max(0, min(1, p.getX(i) + 0.5)), max(0, min(1, 0.5 - p.getY(i))))); g.computeVertexNormals(); return g; }
/** Un manche, une poignée : le long de z, de a à b, épais de r0 puis r1. */
export const manche = (a, b, r0, r1 = r0, n = 14, plat = 1) => new THREE.CylinderGeometry(r1, r0, b - a, n, max(2, Math.round((b - a) / 0.05))).rotateX(PI / 2).scale(plat, 1, 1).translate(0, 0, (a + b) / 2);
export const anneau = (r, t, z, sx = 1) => new THREE.TorusGeometry(r, t, 8, 30).scale(sx, 1, 1).translate(0, 0, z), bille = (r, x, y, z, s = [1, 1, 1]) => new THREE.SphereGeometry(r, 18, 12).scale(...s).translate(x, y, z);
/** Les deux faces d'une lame : p(t) → [z, y du dos, y du tranchant, épaisseur] ; v court du dos au tranchant, `plat` : où commence le biseau. */
export function lame(p, n, coupe) { const l = []; for (const s of [-1, 1]) for (let i = 1; i < coupe.length; i++) { const [v0, e0] = coupe[i - 1], [v1, e1] = coupe[i]; l.push(grille((u, v) => { const [z, a, b, e] = p(v), q = v0 + (v1 - v0) * u, k = e0 + (e1 - e0) * u; return [s * e * k, a + (b - a) * q, z]; }, 1, n)); } return mergeGeometries(l); }
export const tresse = (a, b, r, n, t = 0.0022, plat = 1) => { const l = []; for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: n * 8 + 1 }, (_, i) => { const q = i / (n * 8), w = s * q * n * PI * 2; return new THREE.Vector3(sin(w) * r * plat, cos(w) * r, a + (b - a) * q); })); l.push(new THREE.TubeGeometry(c, n * 14, t, 5)); } return mergeGeometries(l); };

/** L'acier de Damas : des veines d'eau prises dans le métal, dessinées au calcul, nettes de tout près. */
export function damas(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDa;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDa = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDa;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 q = vec2(vDa.z*26., vDa.y*95.); q += .55*vec2(sin(q.y*1.3+q.x*.7), sin(q.x*1.9)); q += .35*vec2(sin(q.y*2.7-q.x), sin(q.x*3.1+q.y)); float w = q.y*2.1+1.4*sin(q.x*1.15), a = abs(fract(w)-.5)*2., f = fwidth(w)*2.; float v = smoothstep(.42-f,.62+f,a); diffuseColor.rgb *= mix(vec3(.36,.43,.52), vec3(1.05), mix(v,.5,clamp(f-.5,0.,1.))); }');
  }; m.customProgramCacheKey = () => 'damas'; return m;
}

/** Un tube souple le long de quelques points. */
export const tuyau = (l, r, n = 24, m = 8, ferme = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((q) => new THREE.Vector3(...q)), ferme), n, r, m, ferme);
/** Plusieurs formes en une seule, quelles que soient leurs façons d'être bâties. */
export const fondre = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; }));
/** Une découpe plate, un peu bombée au bord : pts en [x, y], épaisse de e, posée face à +z. */
export const decoupe = (pts, e, z = 0, trous = [], b = 0.002) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const t of trous) s.holes.push(new THREE.Path(t.map(([x, y]) => new THREE.Vector2(x, y)))); return new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 12 }).translate(0, 0, z); };
