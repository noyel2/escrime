import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, vinyl, mesh, blob, lathe } from './shapes.js';

let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));

function tree(parent, x, z, s, leaf) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  parent.add(g);
  mesh(new THREE.CylinderGeometry(0.13, 0.24, 2.6, 18), vinyl('#9a5233'), g, V(0, 1.3, 0), [0, 0, rnd(-0.08, 0.08)]);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, r = i ? 0.85 : 0, q = rnd(0, 9);
    const geo = blob((d) => d.multiplyScalar(1 + 0.07 * Math.sin(d.x * 7 + q) * Math.sin(d.y * 6 + q) + 0.05 * Math.sin(d.z * 9 + q)), 30);
    mesh(geo, leaf[i % leaf.length], g, V(Math.cos(a) * r, 2.7 + rnd(-0.2, 1.2), Math.sin(a) * r), null, [rnd(0.75, 1.05), rnd(0.6, 0.85), rnd(0.75, 1.05)]).castShadow = z < 10 && z > -5;
  }
}

function sign(text) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#2f6b58'; x.fillRect(0, 0, 1024, 160);
  x.fillStyle = '#fff3d6'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 108px "Baloo 2",ui-rounded,system-ui,sans-serif';
  x.fillText(text, 512, 88);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function bakery(scene) {
  const g = new THREE.Group();
  g.position.set(3.2, 0, 11.5);
  g.rotation.y = Math.PI + 0.22;
  scene.add(g);
  const wall = vinyl('#f4e2bf'), wood = vinyl('#8a4a2c'), dark = vinyl('#4a2b20'), glow = new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb04a', emissiveIntensity: 0.55 });
  mesh(box(7, 3.7, 4, 0.18), wall, g, V(0, 1.85, 0));
  mesh(box(7.12, 0.45, 4.1, 0.1), vinyl('#b9502a'), g, V(0, 0.22, 0));
  const roof = new THREE.Shape([[-4, 0], [4, 0], [2.9, 1.9], [-2.9, 1.9]].map((p) => new THREE.Vector2(...p)));
  mesh(new THREE.ExtrudeGeometry(roof, { depth: 4.3, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 6 }), vinyl('#b2543a'), g, V(0, 3.7, -2.15));
  mesh(box(0.7, 1.6, 0.7, 0.08), wall, g, V(-2, 5.8, 0));
  mesh(box(2.9, 1.5, 0.2), wood, g, V(-1.5, 1.45, 2));
  mesh(box(2.6, 1.22, 0.22), glow, g, V(-1.5, 1.45, 2.02));
  for (let i = 0; i < 6; i++) mesh(new THREE.CapsuleGeometry(0.075, 0.55, 6, 14), vinyl('#c9843a'), g, V(-2.5 + i * 0.4, 1.2, 2.2), [0, 0, 0.2]);
  mesh(box(1.25, 2.25, 0.2), wood, g, V(1.9, 1.15, 2));
  mesh(box(0.85, 1.05, 0.24), glow, g, V(1.9, 1.55, 2.02));
  mesh(new THREE.SphereGeometry(0.06, 16, 12), vinyl('#d9a441'), g, V(1.45, 1.0, 2.15));
  for (let i = 0; i < 12; i++) mesh(box(0.49, 0.07, 1.25, 0.03), vinyl(i % 2 ? '#fff6e6' : '#c94a24'), g, V(-2.7 + i * 0.49, 2.5, 2.5), [0.38, 0, 0]);
  mesh(box(4.3, 0.68, 0.14), dark, g, V(0, 3.15, 2.03));
  mesh(new THREE.PlaneGeometry(4.15, 0.55), new THREE.MeshStandardMaterial({ map: sign('BOULANGERIE'), roughness: 0.7 }), g, V(0, 3.15, 2.115));
}

const LIGHTS = [
  { sky: '#a9d3e6', fog: '#b9d6dd', sun: '#ffdcae', power: 3.5, hemi: 1.3, from: [-6, 8.5, -5] },     // matin
  { sky: '#9fd0d8', fog: '#cfd9c4', sun: '#ffe9c4', power: 3.7, hemi: 1.35, from: [5, 10, -4] },       // midi
  { sky: '#f3b48a', fog: '#efbf9a', sun: '#ffb56b', power: 3.9, hemi: 1.15, from: [-8, 5.6, -5] },     // soir
];

/** Spectateurs : petits bonshommes ronds qui sautent quand ça touche. */
function crowd(scene) {
  const list = [], skins = ['#f6bfa2', '#e2a07c', '#8d5638', '#f3b196', '#b97a55'], tops = ['#d8452a', '#2456c9', '#f0a81e', '#1f8a78', '#7a3a8c', '#f7efdf'];
  const body = lathe([[0, 0], [0.24, 0.01], [0.3, 0.15], [0.27, 0.45], [0.16, 0.66], [0, 0.7]], 0.85);
  const head = blob((d) => d.set(d.x * 0.29, d.y * 0.24, d.z * 0.26), 20), cap = blob((d) => d.set(d.x * 0.31, Math.max(d.y, 0) * 0.2, d.z * 0.29), 20);
  const eye = new THREE.SphereGeometry(0.026, 10, 8), black = new THREE.MeshStandardMaterial({ color: '#17110f', roughness: 0.2 });
  for (let i = 0; i < 14; i++) {
    const left = i % 2 ? 1 : -1, g = new THREE.Group();
    g.position.set(left * rnd(2.5, 3.3), 0, -0.5 + Math.floor(i / 2) * 1.35 + rnd(-0.2, 0.2));
    g.rotation.y = -left * 1.9 + rnd(-0.2, 0.2);
    const parts = [];
    const add = (geo, color, x, y, z) => { const c = new THREE.Mesh(geo, typeof color === 'string' ? vinyl(color) : color); c.position.set(x, y, z); parts.push(c); g.add(c); };
    add(body, tops[i % 6], 0, 0, 0); add(head, skins[i % 5], 0, 0.86, 0.02); add(cap, tops[(i * 5 + 2) % 6], 0, 0.94, 0);
    add(eye, black, -0.09, 0.89, 0.265); add(eye, black, 0.09, 0.89, 0.265);
    const m = new THREE.Mesh(bake(parts), WORLD);
    m.castShadow = m.receiveShadow = true;
    g.clear(); g.add(m); g.scale.setScalar(rnd(0.85, 1.2));
    scene.add(g);
    list.push({ g, p: rnd(0, 6) });
  }
  return list;
}

const WORLD = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
/** Fusionne des maillages en un seul, la couleur passant dans les sommets. */
function bake(list) {
  return mergeGeometries(list.map((m) => {
    m.updateWorldMatrix(true, false);
    const root = m.parent?.type === 'Group' && !m.parent.parent ? m.matrix : m.matrixWorld;
    let g = m.geometry.clone().applyMatrix4(root);
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) m.material.color.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    return g;
  }));
}

/** Boîtier des touches : une lampe rouge (joueur) et une verte (adversaire). */
function lamps(scene) {
  const out = [];
  mesh(box(0.16, 1.5, 0.16), vinyl('#4a2b20'), scene, V(-1.75, 0.75, 3.4));
  mesh(box(0.95, 0.42, 0.24, 0.08), vinyl('#2b2f3a'), scene, V(-1.75, 1.6, 3.4));
  ['#ff3b25', '#2fe07a'].forEach((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.05, roughness: 0.3 });
    const s = mesh(new THREE.SphereGeometry(0.14, 24, 16), m, scene, V(-1.53 - i * 0.44, 1.6, 3.26), null, [1, 1, 0.6]);
    s.userData.live = true;
    out.push(m);
  });
  return out;
}

export function buildWorld(scene, small) {
  scene.background = new THREE.Color('#a9d3e6');
  scene.fog = new THREE.Fog('#b9d6dd', 16, 62);

  const hemi = new THREE.HemisphereLight('#cfe6ff', '#c98a55', 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd9a3', 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.03;
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -7, near: 1, far: 34 });
  scene.add(sun, sun.target);

  const ground = mesh(new THREE.CircleGeometry(90, 64), vinyl('#86ab4c', { roughness: 0.95 }), scene, null, [-Math.PI / 2, 0, 0]);
  ground.castShadow = false;
  const path = blob((d) => { const a = Math.atan2(d.z, d.x); d.set(d.x * (4.6 + 0.5 * Math.sin(a * 3)), d.y * 0.02, d.z * (10.5 + 0.4 * Math.sin(a * 5))); }, 96);
  mesh(path, vinyl('#dfb27c', { roughness: 0.95 }), scene).castShadow = false;

  // Piste : 14 m de planches
  const woods = ['#c98d55', '#c08049', '#d29a62', '#b97843'].map((c) => vinyl(c, { roughness: 0.7 }));
  const plank = box(2.1, 0.09, 0.33, 0.025);
  for (let i = 0; i < 41; i++) mesh(plank, woods[(i * 7) % 4], scene, V(rnd(-0.04, 0.04), 0.05, -7 + i * 0.35), [0, rnd(-0.012, 0.012), 0]);
  const line = box(1.95, 0.02, 0.07, 0.01);
  for (const z of [-5, -2, 0, 2, 5]) mesh(line, vinyl(z ? '#fff6e6' : '#c94a24'), scene, V(0, 0.1, z)).castShadow = false;

  // Herbe
  const blade = new THREE.ConeGeometry(0.022, 0.26, 5, 3).translate(0, 0.13, 0);
  const bp = blade.attributes.position;
  for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) + bp.getY(i) ** 2 * 1.6);
  blade.computeVertexNormals();
  const N = small ? 2400 : 4600, grass = new THREE.InstancedMesh(blade, vinyl('#fff', { roughness: 0.9 }), N);
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = rnd(0, 6.283), r = 1.02 + rnd() ** 1.6 * 1.1;
    const tuft = Math.sin(a * 23) * 0.06;
    o.position.set(Math.cos(a) * (4.7 + 0.5 * Math.sin(a * 3)) * (r + tuft), 0, Math.sin(a) * 10.6 * (r + tuft));
    o.rotation.set(rnd(-0.25, 0.25), rnd(0, 6.28), rnd(-0.25, 0.25));
    o.scale.setScalar(rnd(0.6, 1.5));
    o.updateMatrix();
    grass.setMatrixAt(i, o.matrix);
    grass.setColorAt(i, col.set('#6f9c3a').lerp(new THREE.Color('#b6c95c'), rnd()));
  }
  grass.receiveShadow = true;
  scene.add(grass);

  bakery(scene);
  const lights = lamps(scene);
  const leafA = ['#5f8f3e', '#79a548', '#4f7f3a'].map((c) => vinyl(c, { roughness: 0.9 }));
  const leafB = ['#a9b84a', '#c0c258', '#8fa943'].map((c) => vinyl(c, { roughness: 0.9 }));
  for (const [x, z, s] of [[-5.6, 9, 1.35], [-7.5, 3.5, 1.5], [-8.5, 14, 1.9], [-3.4, 15.5, 1.7], [8.8, 7, 1.5], [9.5, 13, 2], [7.4, 0, 1.4], [-7.8, -4, 1.4], [8, -7, 1.6], [-5, -14, 1.6], [4, -15, 1.7], [-13, 9, 2.1], [14, 4, 2]]) tree(scene, x, z, s, rnd() > 0.45 ? leafA : leafB);

  // Collines
  const hills = ['#9bb0a0', '#a897ad', '#8fa88a'].map((c) => vinyl(c, { roughness: 1 }));
  for (let i = 0; i < 16; i++) {
    const a = i * 0.393 + rnd(-0.1, 0.1);
    const m = mesh(new THREE.SphereGeometry(1, 32, 14), hills[i % 3], scene, V(Math.cos(a) * 48, -2, Math.sin(a) * 48), null, [rnd(10, 16), rnd(6, 12), rnd(8, 12)]);
    m.castShadow = m.receiveShadow = false;
  }
  // Nuages
  const cloud = new THREE.MeshBasicMaterial({ color: '#fffaf0', fog: false });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3, x = Math.cos(a) * 60, z = Math.sin(a) * 60, y = rnd(20, 30);
    for (let k = -1; k < 2; k++) mesh(new THREE.SphereGeometry(1, 24, 16), cloud, scene, V(x - Math.sin(a) * k * 4, y, z + Math.cos(a) * k * 4), null, k ? [3.2, 1.5, 3.2] : [4.2, 2.6, 4.2]).castShadow = false;
  }

  // Fanions
  const flag = new THREE.ConeGeometry(0.15, 0.32, 3).scale(1, 1, 0.12).rotateX(Math.PI);
  for (const x of [-3.7, 3.7]) {
    for (const z of [-1, 9]) mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 12), vinyl('#fff6e6'), scene, V(x, 1.6, z));
    for (let i = 0; i < 15; i++) { const t = (i + 0.5) / 15; mesh(flag, vinyl(['#d8452a', '#f0a81e', '#2456c9', '#1f8a78'][i % 4]), scene, V(x, 3.0 - Math.sin(t * Math.PI) * 0.6, -1 + t * 10), [0, Math.PI / 2, 0]); }
  }

  // Tout le décor fixe devient deux maillages
  scene.updateMatrixWorld(true);
  const groups = { true: [], false: [] };
  scene.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.material.map && !m.userData.live && m.material.type === 'MeshPhysicalMaterial') groups[m.castShadow].push(m); });
  for (const k of ['true', 'false']) {
    const m = new THREE.Mesh(bake(groups[k]), WORLD);
    m.castShadow = k === 'true'; m.receiveShadow = true;
    groups[k].forEach((x) => { x.removeFromParent(); x.geometry.dispose(); });
    scene.add(m);
  }
  const people = crowd(scene);

  return {
    joy: 0,
    setLight(i) {
      const l = LIGHTS[i];
      scene.background.set(l.sky); scene.fog.color.set(l.fog); sun.color.set(l.sun);
      sun.intensity = l.power; hemi.intensity = l.hemi; this.from = V(...l.from);
    },
    lamp(me, him) { lights[0].emissiveIntensity = me ? 3 : 0.05; lights[1].emissiveIntensity = him ? 3 : 0.05; },
    update(time, dt, z) {
      this.joy = Math.max(0, this.joy - dt * 0.6);
      sun.target.position.set(0, 0, z); sun.position.copy(this.from).add(sun.target.position);
      for (const { g, p } of people) {
        g.position.y = this.joy * Math.abs(Math.sin(time * 9 + p)) * 0.35;
        g.rotation.z = Math.sin(time * 1.6 + p) * 0.04;
      }
    },
  };
}
