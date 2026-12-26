import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, vinyl, mesh } from './shapes.js';

// Une salle de finale : tout est noir sauf la piste, sous ses projecteurs.
const RED = '#ff3322', GREEN = '#21e07a';
let seed = 11;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const glow = (c, k = 1) => new THREE.MeshStandardMaterial({ color: '#050505', emissive: c, emissiveIntensity: k, roughness: 0.6 });

function banner() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 340;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.write = (text, color) => {
    const x = c.getContext('2d'), pale = color === '#d8d2c4';
    x.fillStyle = color; x.fillRect(0, 0, 1024, 340); x.fillStyle = pale ? '#14181a' : '#f4efe4'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let s = 210; do { x.font = `700 ${s}px "Barlow Condensed",sans-serif`; s -= 6; } while (x.measureText(text).width > 900);
    x.fillText(text, 512, 180); t.needsUpdate = true;
  };
  return t;
}

export function buildWorld(scene, small) {
  scene.background = new THREE.Color('#0b1214');
  scene.fog = new THREE.Fog('#0b1214', 9, 30);
  scene.add(new THREE.HemisphereLight('#b9d2d8', '#3a2a22', 0.6));
  const key = new THREE.SpotLight('#ffecd0', 400, 26, 0.72, 0.7, 2), rim = new THREE.DirectionalLight('#9fd0ff', 1.1);
  key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.radius = 1.6; key.shadow.normalBias = 0.09; key.shadow.bias = -0.0005;
  key.shadow.camera.near = 3; key.shadow.camera.far = 16;
  rim.position.set(5, 6, 9);
  scene.add(key, key.target, rim, rim.target);

  mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#141c1f', roughness: 0.55, metalness: 0.2 }), scene, V(0, -0.22, 0), [-Math.PI / 2, 0, 0]).castShadow = false;
  // Estrade et piste métallique
  mesh(new RoundedBoxGeometry(4.6, 0.2, 18.5, 2, 0.04), vinyl('#20292c', { roughness: 0.8 }), scene, V(0, -0.11, 0)).castShadow = false;
  mesh(new RoundedBoxGeometry(1.9, 0.12, 14.4, 2, 0.03), new THREE.MeshStandardMaterial({ color: '#8f9a9b', roughness: 0.5, metalness: 0.35 }), scene, V(0, 0.04, 0)).castShadow = false;
  const lines = new THREE.MeshStandardMaterial({ color: '#f4efe4', roughness: 0.7 }), warn = new THREE.MeshStandardMaterial({ color: '#b5402c', roughness: 0.7 });
  for (const z of [-2, 0, 2]) mesh(new THREE.BoxGeometry(z ? 1.9 : 1.9, 0.006, 0.05), lines, scene, V(0, 0.102, z)).castShadow = false;
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(1.9, 0.004, 2), warn, scene, V(0, 0.101, s * 6)).castShadow = false; mesh(new THREE.BoxGeometry(1.9, 0.006, 0.05), lines, scene, V(0, 0.103, s * 5)).castShadow = false; }

  // Bandeaux lumineux : ils prennent la couleur de la touche
  const strips = [];
  for (const s of [-1, 1]) { const m = glow('#dfe9ea', 0.55); strips.push(m); mesh(new THREE.BoxGeometry(0.05, 0.05, 18.5), m, scene, V(s * 2.3, 0.0, 0)).castShadow = false; }
  const accent = glow('#c23a26', 0.8);
  mesh(new THREE.BoxGeometry(4.6, 0.05, 0.05), accent, scene, V(0, 0, 9.25)).castShadow = false;

  // Appareil de touche, au bord de la piste
  const lamps = [RED, GREEN].map((c, i) => { const m = glow(c, 0.04); mesh(new RoundedBoxGeometry(0.62, 0.3, 0.1, 2, 0.03), m, scene, V(-2.05 - 0.35 + (i ? -0.36 : 0.36), 1.42, 3.6)); return m; });
  mesh(new RoundedBoxGeometry(1.56, 0.5, 0.12, 2, 0.04), vinyl('#0d1113'), scene, V(-2.4, 1.42, 3.68));
  mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 12), vinyl('#0d1113'), scene, V(-2.4, 0.55, 3.7));

  // Panneau du tour, au fond
  const tex = banner();
  const sign = mesh(new THREE.PlaneGeometry(5.4, 1.79), new THREE.MeshBasicMaterial({ map: tex, fog: false, color: '#7c7c7c' }), scene, V(4.3, 2.75, 14), [0, Math.PI + 0.3, 0]); sign.castShadow = false;

  // Verrière
  const steel = new THREE.MeshStandardMaterial({ color: '#29404a', emissive: '#16303a', emissiveIntensity: 0.6, roughness: 0.7 });
  for (let i = 0; i < 7; i++) mesh(new THREE.TorusGeometry(11, 0.09, 6, 40, Math.PI), steel, scene, V(0, 0.6, -6 + i * 4)).castShadow = false;
  for (let i = 1; i < 8; i++) { const a = i / 8 * Math.PI; mesh(new THREE.BoxGeometry(0.06, 0.06, 26), steel, scene, V(Math.cos(a) * 11, 0.6 + Math.sin(a) * 11, 6)).castShadow = false; }

  // Faisceaux
  const beam = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float h;varying vec3 n,v;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.,.9,.74)*f*f*f*h*h*.13,1.);}',
  });
  for (const [x, z] of [[-3, -1], [3, 1], [-3, 5], [3, 7]]) { const b = mesh(new THREE.ConeGeometry(1.5, 9, 28, 1, true), beam, scene, V(x * 0.55, 4.3, z), [0, 0, x * 0.075]); b.castShadow = b.receiveShadow = false; }

  // Gradins : silhouettes dans l'ombre. Le côté droit de la scène (-x) reste libre pour la caméra de profil
  const spots = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) if (rnd() > 0.12) spots.push([4.3 + r * 0.95, r * 0.42 - 0.2, -7 + i * 0.75 + rnd(-0.15, 0.15)]);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) spots.push([-4.3 - r * 0.95, r * 0.42 - 0.2, 4.6 + i * 0.8 + rnd(-0.15, 0.15)]);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) spots.push([-3.4 + i * 0.85 + rnd(-0.1, 0.1), r * 0.4 - 0.2, 10.6 + r]);
  const dark = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 });
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.23, 0.45, 5, 12), dark, spots.length), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.145, 14, 10), dark, spots.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  const seat = (joy, time) => { spots.forEach(([x, y, z], i) => { const up = joy * Math.max(0, Math.sin(time * 5 + i * 1.7)) * 0.1; o.position.set(x, y + 0.5 + up, z); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix); o.position.y += 0.66; o.updateMatrix(); heads.setMatrixAt(i, o.matrix); }); bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true; };
  spots.forEach((_, i) => { bodies.setColorAt(i, c.set(['#26373d', '#31302f', '#3a2723', '#22302c'][i % 4])); heads.setColorAt(i, c.set(['#6d4f41', '#58402f', '#7a5a49'][i % 3])); });
  seat(0, 0); bodies.frustumCulled = heads.frustumCulled = false; scene.add(bodies, heads);
  for (let r = 0; r < 4; r++) { mesh(new THREE.BoxGeometry(0.95, 0.42, 20), vinyl('#10181a'), scene, V(4.3 + r * 0.95, r * 0.42 - 0.35, 2.4)).castShadow = false; mesh(new THREE.BoxGeometry(0.95, 0.42, 8), vinyl('#10181a'), scene, V(-4.3 - r * 0.95, r * 0.42 - 0.35, 7.8)).castShadow = false; }

  const base = new THREE.Color('#dfe9ea');
  let lit = 0;
  return {
    joy: 0, sign,
    setRound(f) { tex.write(f.round, f.light); accent.emissive.set(f.light); },
    lamp(me, him) {
      lamps[0].emissiveIntensity = me ? 3 : 0.04; lamps[1].emissiveIntensity = him ? 3 : 0.04; lit = me || him ? 1 : 0;
      strips.forEach((m, i) => { m.emissive.copy(me && him ? c.set(i ? RED : GREEN) : me ? c.set(RED) : him ? c.set(GREEN) : base); m.emissiveIntensity = lit ? 2.6 : 0.55; });
    },
    update(time, dt, z) {
      if (this.joy > 0.01) { this.joy = Math.max(0, this.joy - dt * 0.45); seat(this.joy, time); }
      key.position.set(-1.6, 8.6, z - 2.6); key.target.position.set(0, 0.6, z + 0.2); rim.target.position.set(0, 1, z);
    },
  };
}
