import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, mesh } from './shapes.js';
import { NIGHT, stage, buildArena } from './arena.js';
import { buildMonde } from './monde.js';
import { UNIVERS } from './univers.js';
const build = (scene, small, id) => (UNIVERS[id] ? buildMonde : buildArena)(scene, small, id);

// La lumière et la piste. Tout est noir, sauf l'endroit où l'on se bat.
const MINE = new THREE.Color('#1fe57c'), HIS = new THREE.Color('#ff2d3f'), PURE = new THREE.Color('#fff4df');
export function buildWorld(scene, small, first = 'arene') {
  const c = new THREE.Color(), night = new THREE.Color(NIGHT);
  scene.background = night; scene.fog = new THREE.Fog(NIGHT, 12, 34);
  // Une douche blanche, et deux contre-jours froids qui détachent les silhouettes du noir
  const hemi = new THREE.HemisphereLight('#cfd9f5', '#4a3728', 0.4), key = new THREE.DirectionalLight('#fff3e0', 3.2), rim = new THREE.DirectionalLight('#cfe0ff', 2.2), rim2 = new THREE.DirectionalLight('#ffe2bd', 1.1);
  key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1536 : 2048); key.shadow.radius = 3; key.shadow.normalBias = 0.022; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 16 });
  scene.add(hemi, key, key.target, rim, rim.target, rim2, rim2.target);
  let arena = build(scene, small, first); for (const f of arena.root.userData.todo?.splice(0) || []) f(); let id = first, light = false; const built = new Map([[first, arena]]); const tint = { key: new THREE.Color('#fff3e0'), rim: new THREE.Color('#cfe0ff'), rim2: new THREE.Color('#ffe2bd') };

  // Piste : graphite mat, tracés fins, deux filets de lumière sur les bords
  const base = new THREE.MeshStandardMaterial({ color: '#0c0d12', roughness: 0.35 }), W = 2.0;
  const piste = new THREE.Group(); scene.add(piste); mesh(new RoundedBoxGeometry(W + 0.36, 0.24, 15, 5, 0.05), base, piste, V(0, -0.045, 0));
  const accent = { value: new THREE.Color() };
  const top = new THREE.MeshLambertMaterial({ color: '#5d626e' });
  top.onBeforeCompile = (s) => {
    s.uniforms.uA = accent; Object.assign(s.uniforms, stage);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform vec3 uA,uWave,uWaveC,uStripL,uStripR;uniform vec2 uSpot,uFoyer;uniform float uOn;\nfloat E(float d){float w=fwidth(d)*.7+1e-5;return smoothstep(-w,w,d);}\nfloat Ln(float d,float r){return 1.-E(abs(d)-r);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float az = abs(vP.z); vec3 c = diffuseColor.rgb, ink = vec3(.86,.85,.82);
      c *= 1. - .05*step(.5,fract(vP.z*2.)); c = mix(c, c*.55, E(az-5.)); c = mix(c, uA*.8, E(az-5.)*Ln(fract((vP.z*sign(vP.x)*sign(vP.z)+vP.x)*1.2)-.5,.09)*.8);
      c = mix(c, ink, Ln(vP.z,.02)); c = mix(c, ink, Ln(az-2.,.02)); c = mix(c, uA, Ln(az-5.,.03)); c = mix(c, ink*.8, Ln(abs(vP.x)-.93,.006));
      c *= mix(1., .3, smoothstep(4.5,7.4,az))*(.3+.7*uOn); { float f = max(0.,abs(vP.z-uFoyer.x)-uFoyer.y)/2.4; c *= mix(vec3(.2,.21,.28), vec3(1.05,1.02,.97), exp(-f*f)); }
      diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uStripL*exp(-(vP.x+1.)*7.)*.14 + uStripR*exp(-(1.-vP.x)*7.)*.14 + uWaveC*uWave.z*exp(-pow((length(vec2(vP.x,vP.z-uWave.x))-uWave.y)*1.5,2.))*.8 + vec3(1.,.88,.66)*uSpot.y*.3*smoothstep(1.,.55,length(vec2(vP.x,vP.z-uSpot.x)));');
  };
  mesh(new RoundedBoxGeometry(W, 0.06, 14.6, 4, 0.028), top, piste, V(0, 0.07, 0)).castShadow = false;
  const strips = [-1, 1].map((s) => { const m = new THREE.MeshBasicMaterial({ color: '#fff', fog: false }); const b = mesh(new THREE.CapsuleGeometry(0.016, 14.4, 6, 12), m, scene, V(s * (W / 2 + 0.085), 0.075, 0), [Math.PI / 2, 0, 0]); b.castShadow = b.receiveShadow = false; return m; });

  // La touche s'allume partout de la même façon : quatre faisceaux tombent sur la piste, dans la couleur de qui a marqué
  let eclat = 0; const teinteT = new THREE.Color('#fff'), feu = { c: { value: teinteT }, o: { value: 0 } }, cone = new THREE.CylinderGeometry(0.1, 1.15, 7.4, 24, 1, true).translate(0, -3.7, 0), feuM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: feu, vertexShader: 'varying float t;varying vec3 n,e;void main(){t=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float o;varying float t;varying vec3 n,e;void main(){float f=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(c,o*pow(t,.8)*f*f);}' });
  const faisceaux = [[-2.6, 4.6], [2.6, 4.6], [-2.8, 1.2], [2.8, 1.2]].map(([x, dz]) => { const b = mesh(cone, feuM, scene, V(x, 7.2, 0), [0, 0, x > 0 ? -0.3 : 0.3]); b.castShadow = b.receiveShadow = false; b.userData.dz = dz; return b; });
  const pur = new THREE.Color(PURE), lum = { hemi: 1, key: 1, rim: 1 }; let on = 1, goal = 1, glow = 0, foc = 0, noir = 1; const side = [new THREE.Color(PURE), new THREE.Color(PURE)];
  return {
    /** Monte une salle en coulisse, invisible ; les trois dernières restent debout. */
    prepare(n) {
      let a = built.get(n); if (a) built.delete(n); else { a = build(scene, small, n); a.root.visible = false; if (light) a.lighten(); } built.set(n, a);
      if (built.size > 3) for (const [k, o] of built) if (o !== arena && o !== a) { built.delete(k); o.dispose(); break; }
      return a.root;
    },
    /** Change de salle : murs, sol, public, couleur du soir. */
    setHall(n) { if (n === id) return; for (const f of this.prepare(n).userData.todo?.splice(0) || []) f(); arena.root.visible = false; id = n; arena = built.get(n); arena.root.visible = true; this.mood(); },
    mood() { const { H } = arena; night.set(H.night); scene.fog.color.set(H.night); [scene.fog.near, scene.fog.far] = H.fog; for (const k in tint) tint[k].set(H[k]); key.color.copy(tint.key); hemi.color.set(H.sky); hemi.groundColor.set(H.reflet || '#4a3728'); piste.visible = !H.gens; pur.set(H.filet || PURE); side.forEach((q) => q.copy(pur)); lum.hemi = H.fHemi || 1; lum.key = H.fKey || 1; lum.rim = H.fRim || 1; },
    get monde() { return !!arena.H.gens; }, get roulis() { return arena.roulis?.() || 0; }, eclipse(v) { noir = v; arena.eclipse?.(v); },
    get hall() { return id; }, get loud() { return arena.H.loud; },
    setRound(f, round) { accent.value.set(f.light); arena.round({ round }, f.look.color); arena.score(f.name, null, null, f.light); },
    score: (...a) => arena.score(...a), cheer: (...a) => arena.cheer(...a), lighten() { light = true; for (const a of built.values()) a.lighten(); }, gold: (v) => arena.gold(v),
    vise(...a) { arena.vise?.(...a); },
    lamp(me, him) { arena.lamps(me, him); side.forEach((q, i) => q.copy(me && him ? (i ? MINE : HIS) : me ? MINE : him ? HIS : pur)); },
    strike(me, him, z, k) { glow = k; arena.strike(me && him ? '#ffffff' : me ? '#1fe57c' : '#ff2d3f', z, k); eclat = k; teinteT.set(me && him ? '#ffffff' : me ? '#1fe57c' : '#ff2d3f'); },
    /** Les filets de lumière de la piste prennent une autre couleur (ou retrouvent la leur). */
    teinte(q) { pur.set(q || arena.H.filet || PURE); side.forEach((x) => x.copy(pur)); },
    /** Noir de scène : on ne voit que des silhouettes ; puis la lumière tombe d'un coup. */
    dark(v, now) { goal = v ? 0.03 : 1; if (now) on = goal; },
    update(time, dt, z, mode, open = null) {
      if (open !== null) this.oz = open; foc += ((open !== null ? 1 : 0) - foc) * Math.min(1, dt * (open !== null ? 14 : 7)); arena.focus(this.oz || 0, foc);
      on += (Math.min(goal, 0.12 + 0.88 * noir) - on) * Math.min(1, dt * (goal > on ? 14 : 5)); const h = arena.update(dt, mode, on), tense = mode === 'slow' || mode === 'bind';
      hemi.intensity = 0.4 * lum.hemi * (0.15 + 0.85 * on); scene.environmentIntensity = 0.16 * (0.1 + 0.9 * on); key.intensity = 3.2 * lum.key * on * (1 - 0.16 * foc); glow += ((tense ? 1.6 : 1) - glow) * Math.min(1, dt * 4);
      rim.color.copy(tint.rim).lerp(side[0], 0.55 * h); rim.intensity = 2.2 * lum.rim * glow * (0.35 + 0.65 * on) + 1.6 * h; rim2.color.copy(tint.rim2).lerp(side[0], 0.7 * h); rim2.intensity = 1.1 * (0.2 + 0.8 * on) + 1.4 * h;
      eclat = Math.max(0, eclat - dt * 0.7); { const f = Math.min(1, eclat) ** 1.2; feu.o.value = 0.42 * f; faisceaux.forEach((b) => { b.visible = f > 0.01; b.position.z = z + b.userData.dz; }); key.color.copy(tint.key).lerp(teinteT, 0.5 * f); hemi.color.set(arena.H.sky).lerp(teinteT, 0.6 * f); hemi.intensity += (arena.H.gens ? 0.22 : 0.55) * f; }
      strips.forEach((m, i) => { m.color.lerp(c.copy(side[i]).multiplyScalar(0.55 + 0.45 * on), Math.min(1, dt * 12)); }); stage.uStripL.value.copy(strips[0].color); stage.uStripR.value.copy(strips[1].color);
      stage.uFoyer.value.x += (z - stage.uFoyer.value.x) * Math.min(1, dt * 5); stage.uFoyer.value.y = 1.3; key.position.set(-2.6, 7.4, z - 2.9); key.target.position.set(0, 0.5, z); rim.position.set(3.6, 4.4, z + 6); rim.target.position.set(0, 1, z); rim2.position.set(-6, 2.6, z + 3); rim2.target.position.set(0, 1, z);
    },
  };
}
