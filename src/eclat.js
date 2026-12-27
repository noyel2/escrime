import * as THREE from 'three';

// L'éclat d'une touche. Rien n'est peint sur l'écran : ce sont les lampes du lieu et les bords de la piste qui changent de couleur,
// et leur lumière court sur le décor en s'affaiblissant avec la distance.
export const NL = 10;
export const eclat = { uEc: { value: new THREE.Color('#fff') }, uEk: { value: new THREE.Vector3(0, 99, 0) }, uEL: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 0)) } };      // couleur ; force, front, départ ; lampes (place, force)
/** Les lampes du lieu où l'on est : les plus proches de la piste d'abord. */
export const lampes = (l = []) => { const t = [...l].sort((a, b) => Math.hypot(a[0], a[2] - 4) - Math.hypot(b[0], b[2] - 4)); eclat.uEL.value.forEach((v, i) => { const q = t[i]; q ? v.set(q[0], q[1], q[2], q[5] ?? 1) : v.set(0, -99, 0, 0); }); };
/** ecPiste : la lumière qui monte des bords de la piste. allume : une lumière du lieu prend la couleur de la touche. */
export const ECLAT = `uniform vec3 uEc,uEk;
float ecFront(vec3 w){ return smoothstep(uEk.y+1.5, uEk.y-2., length(vec2(w.x, w.z-uEk.z))); }
float ecPiste(vec3 w){ vec3 q = w-vec3(clamp(w.x,-1.1,1.1), .1, clamp(w.z,-7.2,7.2)); return ecFront(w)/(1.+dot(q,q)*.16); }
vec3 allume(vec3 c, float k){ return mix(c, uEc*dot(c,vec3(.45,.4,.15))*1.5, clamp(k,0.,1.)*uEk.x); }`;
export const ECLAT_LAMPES = `uniform vec4 uEL[${NL}];
float ecLampes(vec3 w){ float s = 0.; for (int i = 0; i < ${NL}; i++) { vec3 l = uEL[i].xyz-w; s += uEL[i].w/(1.+dot(l,l)*.3); } return s*ecFront(w); }`;

/** Le long de la piste : deux nappes de lumière qui montent des bords, et des braises qui s'en détachent. */
export function bords(scene) {
  const o = new THREE.Group(), T = { value: 0 }, add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const m = new THREE.ShaderMaterial({ ...add, uniforms: { ...eclat, t: T }, vertexShader: 'varying vec2 p;varying vec3 w;void main(){p=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;}',
    fragmentShader: `varying vec2 p;varying vec3 w;uniform float t;${ECLAT} void main(){ float b=.72+.28*sin(w.z*5.+t*2.)*sin(w.z*2.3-t*1.3), y=1.-p.y; gl_FragColor=vec4(uEc,uEk.x*ecFront(w)*(y*y*y*.34*b+pow(y,14.)*.6)*smoothstep(0.,.05,p.x)*smoothstep(1.,.95,p.x)); }` });
  for (const x of [-1.1, 1.1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 0.85).translate(0, 0.425, 0), m); q.position.set(x, 0.08, 0); q.rotation.y = Math.PI / 2; q.renderOrder = 4; o.add(q); }
  const n = 90, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), s = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set([(i % 2 ? 1 : -1) * (1.05 + 0.2 * Math.random()), 0.08, (Math.random() - 0.5) * 13], i * 3); s.set([Math.random(), Math.random(), Math.random()], i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 3));
  const e = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { ...eclat, t: T, h: { value: 800 } }, vertexShader: `attribute vec3 s;uniform float t,h;varying float k;${ECLAT} void main(){ vec3 q=position; float f=clamp(t*(.55+.6*s.x)-s.y*.35,0.,1.); q.y+=f*(1.2+1.6*s.z); q.x+=sin(t*3.+s.y*20.)*.12*f; q.z+=cos(t*2.+s.x*20.)*.12*f; k=ecFront(position)*smoothstep(0.,.08,f)*(1.-f); vec4 v=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v; gl_PointSize=h*(.03+.035*s.x)/max(.5,-v.z); }`,
    fragmentShader: `varying float k;uniform vec3 uEc; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(uEc,vec3(1.),smoothstep(.5,0.,d)*.7),k*smoothstep(1.,.1,d)); }` })); e.renderOrder = 4; o.add(e);
  o.traverse((q) => { q.frustumCulled = false; }); o.visible = false; scene.add(o); return { o, T, e };
}
