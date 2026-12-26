import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, vinyl, mesh } from './shapes.js';

// Un studio photo : fond uni aux couleurs de l'adversaire, grand soleil pâle, et une belle piste.
const MINE = new THREE.Color('#2f6bff'), HIS = new THREE.Color('#ff2d3f');
export function buildWorld(scene, small) {
  const bg = new THREE.Color('#f4694c'), to = bg.clone(), c = new THREE.Color();
  scene.background = bg; scene.fog = new THREE.Fog('#fff', 11, 24); scene.fog.color = bg;
  const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 0.5), key = new THREE.DirectionalLight('#fff4e6', 3.15), rim = new THREE.DirectionalLight('#ffffff', 1.3);
  key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1536 : 2048); key.shadow.radius = 3; key.shadow.normalBias = 0.022; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 16 });
  scene.add(hemi, key, key.target, rim, rim.target);

  const ground = new THREE.MeshStandardMaterial({ roughness: 1 }), floor = mesh(new THREE.PlaneGeometry(90, 90), ground, scene, V(0, -0.2, 0), [-Math.PI / 2, 0, 0]); floor.castShadow = false;
  const flat = () => new THREE.MeshBasicMaterial({ fog: false, transparent: true });
  const sun = mesh(new THREE.CircleGeometry(3.3, 90), flat(), scene, V(4.9, 4.7, 17), [0, Math.PI, 0]), halo = mesh(new THREE.CircleGeometry(4.5, 90), flat(), scene, V(4.9, 4.7, 17.2), [0, Math.PI, 0]);
  const side = mesh(new THREE.CircleGeometry(2.3, 90), flat(), scene, V(9, 2.6, 0), [0, -Math.PI / 2, 0]);
  for (const m of [sun, halo, side]) m.castShadow = m.receiveShadow = false;

  // Piste : socle laqué, surface tissée claire, zones de couleur
  const base = vinyl('#ffffff', { roughness: 0.35 }), W = 2.0;
  mesh(new RoundedBoxGeometry(W + 0.36, 0.24, 15, 5, 0.1), base, scene, V(0, -0.045, 0));
  const accent = { value: new THREE.Color() };
  const top = new THREE.MeshLambertMaterial({ color: '#f7f1e4' });   // mate : les ombres s'y posent franchement
  top.onBeforeCompile = (s) => {
    s.uniforms.uA = accent;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform vec3 uA;\nfloat E(float d){float w=fwidth(d)*.7+1e-5;return smoothstep(-w,w,d);}\nfloat Ln(float d,float r){return 1.-E(abs(d)-r);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float az = abs(vP.z); vec3 c = diffuseColor.rgb;
      c *= 1. - .035*step(.5,fract(vP.z*2.)); 
      c = mix(c, uA, E(az-5.)); c = mix(c, mix(uA,vec3(1.),.25), E(az-5.)*step(.5,fract((vP.z+vP.x)*1.6)));
      vec3 ink = vec3(.12,.13,.2);
      c = mix(c, ink, Ln(vP.z,.022)); c = mix(c, uA, Ln(az-2.,.028)); c = mix(c, ink, Ln(abs(vP.x)-.93,.008));
      diffuseColor.rgb = c;`);
  };
  mesh(new RoundedBoxGeometry(W, 0.06, 14.6, 4, 0.028), top, scene, V(0, 0.07, 0)).castShadow = false;
  const strips = [-1, 1].map((s) => { const m = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.2 }); mesh(new THREE.CapsuleGeometry(0.022, 14.4, 6, 12), m, scene, V(s * (W / 2 + 0.085), 0.075, 0), [Math.PI / 2, 0, 0]).castShadow = false; return m; });

  return {
    lit: 0,
    setRound(f, now) { to.set(f.light); accent.value.set(f.look.color); if (now) bg.copy(to); },
    lamp(me, him) { this.lit = me || him ? 1 : 0; strips.forEach((m, i) => { c.copy(me && him ? (i ? MINE : HIS) : me ? MINE : him ? HIS : c.set('#ffffff')); m.color.copy(c); m.emissive.copy(c); m.emissiveIntensity = this.lit ? 1.5 : 0.2; }); },
    update(time, dt, z) {
      bg.lerp(to, 1 - Math.exp(-5 * dt)); ground.color.copy(bg); hemi.groundColor.copy(bg).lerp(c.set('#fff'), 0.35);
      sun.material.color.copy(bg).lerp(c.set('#fff'), 0.34); halo.material.color.copy(bg).lerp(c, 0.14); side.material.color.copy(bg).lerp(c, 0.22);
      key.position.set(-3.6, 6.4, z - 3.2); key.target.position.set(0, 0.5, z); rim.position.set(4, 4, z + 6); rim.target.position.set(0, 1, z); side.position.z = z;
    },
  };
}
