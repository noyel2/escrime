import * as THREE from 'three';
import { V, mesh } from './shapes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stage, crowdU } from './arena.js';
import { UNIVERS } from './univers.js';
import { MATIERES, DETAILS } from './details.js';
import { kit, pose, quartiers, dome, motes, water, rng, bout, pivot, tache, CARTE } from './kit.js';
import { peindre, adopter, pile } from './matieres.js';
import { foule, plier, deplier } from './foule.js';
import { etendards, chantier, plusTard } from './batisse.js';

// Monter un monde : le ciel, le sol, la maquette, la foule, puis ce qui bouge. Il répond aux mêmes ordres que les salles du circuit.
const { PI, sin, cos, max, min } = Math, C = (c) => { const q = new THREE.Color(c); return `vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`; };
const ready = new Map();
/** La maquette d'un monde, lumière comprise. Lourde : l'atelier s'en charge pendant que l'écran vit. */
export const maquette = (id) => { const U = UNIVERS[id], k = kit(U.graine || 11, U.tourne ?? 20), sol = [].concat(U.sol)[0].y ?? -0.1; Object.assign(k.mats, MATIERES[id]); U.batir(k); DETAILS[id]?.(k); const { eclaire, ...d } = k.bake(U.lum, sol);
  // Les gens ont leur place, leur lumière et leur ombre à leurs pieds
  const gens = ranger(U.places(rng(23)), U.tourne ?? 20); for (const p of gens) { p.L = eclaire(p.x, p.y, p.z).map((v) => Math.round(v * 1e3) / 1e3); if (Math.abs(p.y - sol) < 0.4) tache(d.sol, p.x, p.z, 0.42, 0.62); } return { ...d, parts: quartiers(d), places: gens, gens: plier(U.gens) }; };
export const matieres = () => pile.value ? null : peindre();
export const recevoir = (id, d) => { if (d.pile) adopter(d.pile); else if (!pile.value) adopter(peindre()); deplier(d.gens); ready.set(id, d); };
export const prete = (id) => !UNIVERS[id] || ready.has(id);

const NOISE = `float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.3+ns(p*4.3+7.)*.2;}
  float jt(float f,float w,float a){return 1.-smoothstep(w,w+a,min(f,1.-f));} float Ln(float d,float r){float w=fwidth(d)*.7+1e-5;return 1.-smoothstep(r-w,r+w,abs(d));} float vo(vec2 p,out vec2 id){vec2 n=floor(p),f=fract(p);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=vec2(hs(n+g),hs(n+g+17.));vec2 r=g+.15+.7*o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`;
/** Une matière de la pile, posée au sol : teinte et relief d'un seul geste. mt(couche, position en carreaux, force). */
const BUMP = `vec3 mt(float l, vec2 p, float k){vec2 a=texture(uPile,vec3(p,l)).rg;float b=texture(uPile,vec3(p+vec2(.0035,.0075),l)).g;return vec3(mix(1.,clamp((.38+1.24*a.r)*(1.+2.1*(a.g-b)),.15,2.),k));}`;
/** Un sol raconté en quelques lignes : `glsl` remplit c d'après P (la position dans le monde), F (la taille d'un pixel au sol), et peut écrire E, ce qui luit. */
function matiere(glsl, { amb = 0.3, pool = 5, key, carte }) {
  const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, stage); s.uniforms.uCarte = { value: carte }; s.uniforms.uPile = pile; s.uniforms.uTemps = crowdU.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uOn,uTemps;uniform sampler2D uCarte;uniform highp sampler2DArray uPile;uniform vec3 uStripL,uStripR,uWave,uWaveC;uniform vec2 uSpot;${NOISE} ${BUMP}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 P = vW, c = vec3(.5), E = vec3(0.); float F = max(fwidth(P.x),fwidth(P.z)), near = 1.-smoothstep(.02,.14,F); { ${glsl} } float dd = length(vec2(P.x, max(0.,abs(P.z)-5.)))/${pool.toFixed(2)}; vec4 lu = texture2D(uCarte, (P.xz-vec2(${CARTE.x}.,${CARTE.z}.))/vec2(${CARTE.w}.,${CARTE.d}.)); vec2 bo = smoothstep(vec2(0.),vec2(.04),(P.xz-vec2(${CARTE.x}.,${CARTE.z}.))/vec2(${CARTE.w}.,${CARTE.d}.))*smoothstep(vec2(1.),vec2(.96),(P.xz-vec2(${CARTE.x}.,${CARTE.z}.))/vec2(${CARTE.w}.,${CARTE.d}.)); lu.a = mix(.85, lu.a, bo.x*bo.y); vec3 base = c; diffuseColor.rgb = c*mix(${amb.toFixed(3)}, 1., exp(-dd*dd))*(.35+.65*uOn)*(.24+.82*lu.a);`)
      .replace('#include <emissivemap_fragment>', `vec3 lm = lu.rgb*lu.rgb*2.*bo.x*bo.y*(.35+.65*lu.a); totalEmissiveRadiance += (E + base*lm*.9)*(.4+.6*uOn);
      float rg = length(vec2(P.x,P.z-uWave.x)); totalEmissiveRadiance += base*(uStripL*exp(-abs(P.x+1.15)*2.2)+uStripR*exp(-abs(P.x-1.15)*2.2))*smoothstep(8.4,7.2,abs(P.z))*.35 + uWaveC*uWave.z*exp(-pow((rg-uWave.y)*1.5,2.))*.45 + vec3(1.,.88,.66)*uSpot.y*.3*smoothstep(1.,.55,length(vec2(P.x,P.z-uSpot.x)));`); };
  m.customProgramCacheKey = () => key; return m;
}

/** La foule suit le bout du décor ; personne ne marche sur les pieds de son voisin. */
function ranger(l, deg) { const out = []; for (const p of l) { const [x, z, a] = p.o ? [p.x, p.z, 0] : bout(p.x, p.z, deg), q = { ...p, x, z, a: p.a + a }; if (q.vip || !out.some((o) => Math.abs(o.y - q.y) < 0.6 && (o.x - x) ** 2 + (o.z - z) ** 2 < 0.2)) out.push(q); } return out; }
export function buildMonde(scene, small, id) {
  const U = UNIVERS[id], H = U, root = new THREE.Group(), rnd = rng(23), T0 = U.tourne ?? 20, tour = ([x, y, z, ...q]) => { const [X, Z] = bout(x, z, T0); return [X, y, Z, ...q]; }, still = (m) => { m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); return m; }; scene.add(root);
  const deja = ready.get(id) || maquette(id); if (!pile.value) recevoir(id, deja); const carte = new THREE.DataTexture(deja.sol, CARTE.nx, CARTE.nz); carte.magFilter = carte.minFilter = THREE.LinearFilter; carte.needsUpdate = true; root.userData.carte = carte;
  const todo = chantier.l = []; root.userData.todo = todo;
  if (U.ciel) plusTard(() => dome(root, U.ciel, small ? 1536 : 2048));
  const sols = Array.isArray(U.sol) ? U.sol : [U.sol]; sols.forEach((q, i) => { const s = still(mesh(new THREE.PlaneGeometry(...(q.size || [130, 130])), matiere(q.glsl, { ...q, carte, key: 'sol' + id + i }), root, V(q.x || 0, q.y ?? -0.1, q.z || 0), [-PI / 2, 0, 0])); s.receiveShadow = true; });
  // La piste, dans la matière du lieu : mêmes dimensions, mêmes lignes
  const T = U.piste, y0 = T.y ?? -0.1, h = 0.1 - y0, p = still(mesh(new RoundedBoxGeometry(T.w || 2.3, h, 15.1, 4, min(0.03, h * 0.3)), matiere(`${T.glsl} float az = abs(P.z), top = step(.095, P.y); c *= mix(.55, 1., top); vec3 ink = ${C(T.encre || '#e9e2d0')}; float k = ${(T.trait ?? 0.8).toFixed(2)}*top*smoothstep(.985,.97,abs(P.x)); c = mix(c, c*.6, step(5.,az)*top*step(abs(P.x),.97)); c = mix(c, ink, k*max(Ln(P.z,.018), max(Ln(az-2.,.018), Ln(az-5.,.028)))); c = mix(c, ink, ${(T.trait ?? 0.8).toFixed(2)}*top*Ln(abs(P.x)-.985,.007)*step(az,7.3));`, { amb: 0.6, pool: 8, carte, key: 'piste' + id }), root, V(0, (0.1 + y0) / 2, 0))); p.receiveShadow = true;
  const [jour, touche] = pose(root, deja); ready.delete(id);      // la carte graphique la garde ; la mémoire du téléphone la rend
  crowdU.uRimC.value.set(H.contre || '#9fb4e6'); crowdU.uSoir.value.set(H.soir || '#fff'); let crowd = [], menu = false; plusTard(() => { crowd = foule(root, U.gens, deja.places, rnd, small, U); if (menu) moins(); }); const moins = () => { menu = true; for (const o of crowd) o.count = Math.ceil(o.count * 0.6); };
  const parts = [], ctx = { root, THREE, V, mesh, still, small, rnd, kit, lum: U.lum, motes: (o) => parts.push(motes(root, small ? { ...o, n: Math.round((o.n || 160) * 0.6) } : o)), fond: Object.assign(new THREE.Group(), { matrixAutoUpdate: false }), tour, water: (...a) => { const o = a.at(-1); if (o.lamps) o.lamps = o.lamps.map(tour); const f = water(root, ...a); parts.push(f); return f; }, flammes: (l) => parts.push(flammes(root, l.map(tour))), feux: (l, size, color, wild) => parts.push(feux(root, l.map(tour), size, color, wild)), etendards: (l, k) => parts.push(etendards(root, l.map((q) => { const [X, Z, a] = q[9] ? [q[0], q[2], 0] : bout(q[0], q[2], T0); return [X, q[1], Z, q[3], q[4], q[5] + a, ...q.slice(6)]; }), k)) }; ctx.fond.matrix.copy(pivot(T0)); root.add(ctx.fond); const vieux = U.vie?.(ctx) || (() => {});
  const ray = new THREE.CylinderGeometry(0.09, 0.8, 7, 24, 1, true).translate(0, -3.5, 0), aim = still(mesh(ray, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffe9c4') }, o: { value: 0 } }, vertexShader: 'varying float t;varying vec3 n,e;void main(){t=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float o;varying float t;varying vec3 n,e;void main(){float f=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(c,o*pow(t,1.35)*f*f);}' }), root, V(0, 6.9, 0))); aim.matrixAutoUpdate = true; aim.visible = false;
  const or = motes(root, { n: 150, size: 0.1, color: '#ffd98a', color2: '#ffb03a', box: [8, 6.5, 8], at: [0, 0, 1], fall: 0.6, sway: 0.25, blink: 3 }), orO = root.children.at(-1); orO.visible = false; chantier.l = null;
  let calm = 0, house = 0.6, hit = 0, goldT = 0, time = 0; const joy = [0, 0], hue = new THREE.Color('#fff'), S = new THREE.Vector2(), api = { on: 1, house: 1, hit: 0, joie: 0, mode: '', dt: 0, nuit: 1 };
  return {
    root, H, roulis: () => U.roulis?.(time) || 0,
    dispose() { root.removeFromParent(); carte.dispose(); root.traverse((o) => { o.geometry?.dispose(); o.dispose?.(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); },
    round(f, foe) { crowdU.uFoe.value.set(H.camp || foe).multiplyScalar(0.55); crowdU.uRimC.value.set(H.contre || '#9fb4e6'); crowdU.uSoir.value.set(H.soir || '#fff'); }, score() {}, lamps() {},
    cheer(who, k = 1) { joy[who] = max(joy[who], k * 1.6); }, strike(col, z, k = 1) { hue.set(col); hit = k; stage.uWave.value.set(z, 0, 1); stage.uWaveC.value.set(col); },
    focus(z, k) { aim.position.z = z; aim.material.uniforms.o.value = 0.34 * k; aim.visible = k > 0.01; stage.uSpot.value.set(z, k); }, gold(on) { goldT = on ? 14 : 0; },
    lighten() { moins(); },
    /** Le boss éteint les lumières du monde : 1 plein jour, 0 noir. */
    eclipse(v) { api.nuit = v; },
    /** Où sont les tireurs : tout le public les suit des yeux, les uns plus vite que les autres. */
    vise(x, a, b, dt) { const u = crowdU.uVise.value, m = (a + b) / 2; u.x += (m - u.x) * min(1, dt * 7); u.y += (m - u.y) * min(1, dt * 2.6); u.z += (Math.abs(b - a) * 0.7 - u.z) * min(1, dt * 5); u.w += (x - u.w) * min(1, dt * 5); },
    update(dt, mode, on, scene, camera) {
      const party = mode === 'menu' || mode === 'salute' || mode === 'end', tense = mode === 'slow' || mode === 'bind'; time += dt; crowdU.uTime.value += dt; crowdU.uWave.value += ((mode === 'end' ? 1 : mode === 'menu' ? 0.35 : 0) - crowdU.uWave.value) * min(1, dt * 2);
      calm += ((tense ? 1 : 0) - calm) * min(1, dt * 6); crowdU.uHush.value = calm; hit = max(0, hit - dt * 0.62); const h = min(1, hit) ** 1.3; for (let i = 0; i < 2; i++) { joy[i] = max(0, joy[i] - dt * 0.55); const u = i ? crowdU.uHim : crowdU.uMe; u.value += (min(1, joy[i]) - u.value) * min(1, dt * 7); }
      house += ((party ? 1 : tense || mode === 'replay' ? 0.45 : 0.8) - house) * min(1, dt * 3); const L = (H.sombre ?? 0.55), e = (L + (1 - L) * house) * (0.12 + 0.88 * on) * (0.08 + 0.92 * api.nuit);
      jour.value = e; touche.value.copy(hue).multiplyScalar(h * 0.5); crowdU.uDim.value = e; crowdU.uRim.value = (H.contre0 ?? 0.3) * 0.9 * (0.3 + 0.7 * e); crowdU.uGlow.value.copy(hue).multiplyScalar(h * 0.5); stage.uOn.value = on * (0.25 + 0.75 * api.nuit);
      const w = stage.uWave.value; if (w.z > 0) { w.y += dt * 9; w.z = max(0, w.z - dt * 0.75); } if (goldT > 0) goldT -= dt; orO.visible = goldT > 0; Object.assign(api, { on, house: e, hit: h, joie: max(...joy), mode, dt });
      or(time, 900); for (const f of parts) f(time, 900, api); vieux(time, api); return h;
    },
  };
}
/** Le feu lui-même : des langues qui montent, se tordent et se détachent, avec quelques étincelles. l : [x, y, z, hauteur, largeur]. Un seul objet pour tout un monde. */
function flammes(root, list) {
  const n = 5, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), A = [], B = []; g.instanceCount = list.length * n;
  list.forEach(([x, y, z, h = 0.6, w = 0.55], i) => { for (let j = 0; j < n; j++) { A.push(x, y, z, h); B.push(w * h, j, (i * 1.37 + j * 0.61) % 7, 0); } }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  const u = { t: crowdU.uTime, k: { value: 1 } }, o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iA,iB;uniform float t;varying vec2 p;varying float s,v;void main(){p=uv;s=iB.z;v=-1.;vec3 c=iA.xyz;vec2 d=vec2(iB.x*1.5,iA.w*1.12);if(iB.y>.5){float f=fract(t*(.34+.09*iB.y)+iB.z*1.7);v=f;c.y+=iA.w*(.35+2.1*f);c.x+=sin(t*2.1+iB.z*9.)*.22*iA.w*f+(fract(iB.z*5.3)-.5)*iB.x*.7;c.z+=cos(t*1.7+iB.z*7.)*.2*iA.w*f;d=vec2(.034)*(1.-f*.6);}
      vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 q=c+r*position.x*d.x+vec3(0.,position.y*d.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `uniform float t,k;varying vec2 p;varying float s,v;float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 c;float a;if(v>=0.){float d=length(p-.5)*2.;a=smoothstep(1.,.2,d)*(1.-v)*smoothstep(0.,.1,v);c=vec3(1.6,.75,.2)*a*k;a*=.4;}else{
      float y=p.y,x=(p.x-.5)*3.;float n=ns(vec2(x*1.1+s*3.,y*2.4-t*2.1)),m=ns(vec2(x*2.6+s*7.,y*4.6-t*3.6));x+=(n-.5)*1.1*y+.1*sin(t*2.3+s*4.)*y*y;
      float w=1.02*pow(max(0.,1.-y),.62)*smoothstep(-.12,.2,y)-(m-.42)*.95*y; float d=w-abs(x); a=smoothstep(0.,.16,d)*smoothstep(0.,.06,y); float q=clamp(d*1.15+.12-y*.42,0.,1.);
      c=mix(vec3(.72,.09,.015),vec3(1.,.36,.04),smoothstep(0.,.28,q));c=mix(c,vec3(1.,.72,.2),smoothstep(.22,.55,q));c=mix(c,vec3(1.,.95,.7),smoothstep(.55,.9,q)); a*=1.-.35*smoothstep(.6,1.,y); c*=a*k; a*=.72;}
      gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
      }` })); o.frustumCulled = false; o.renderOrder = 2; root.add(o); return (t, _, a) => { u.k.value = 0.35 + 0.65 * a.house; };
}
/** Torches, lanternes, bougies : des points de lumière qui respirent. */
function feux(root, list, size, color, wild = 0.3) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64; const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, '#fff'], [0.14, 'rgba(255,255,255,.8)'], [0.4, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']].forEach(([t, k]) => gr.addColorStop(t, k)); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const g = new THREE.BufferGeometry(), col = new THREE.Color(color), K = new Float32Array(list.length * 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.flatMap((q) => q.slice(0, 3))), 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ size, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); o.frustumCulled = false; root.add(o);
  return (t, _, a) => { for (let i = 0; i < list.length; i++) { const f = (0.25 + 0.75 * a.house) * (list[i][3] ?? 1) * (1 - wild * (0.5 + 0.25 * sin(t * 9 + i * 5) + 0.25 * sin(t * 14.3 + i * 2.1))); K[i * 3] = col.r * f; K[i * 3 + 1] = col.g * f; K[i * 3 + 2] = col.b * f; } g.attributes.color.needsUpdate = true; };
}
