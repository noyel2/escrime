import * as THREE from 'three';
import { eclat, ECLAT } from './eclat.js';
import { crowdU } from './arena.js';

// Ce qui éclaire : les flammes, l'air qui s'allume autour des lampes, leur reflet dans le sol.
const { min, max } = Math, f3 = (v) => v.toFixed(3);
/** Le reflet étiré des lampes dans un sol ciré ou mouillé. Quelques lignes à glisser dans le sol : P la position, base la teinte, k la force. */
export const reflets = (lamps, k = 1, n = 6) => { const c = new THREE.Color(), l = [...lamps].sort((a, b) => Math.hypot(a[0], a[2] - 4) - Math.hypot(b[0], b[2] - 4)).slice(0, n); return l.length ? `{ vec3 ey = normalize(cameraPosition-P), re = vec3(-ey.x, ey.y, -ey.z), s = vec3(0.); float fz = .25+.75*pow(1.-ey.y, 3.);
  ${l.map(([x, y, z, q, , f = 1]) => { c.set(q).multiplyScalar(f); return `{ vec3 l = vec3(${f3(x)},${f3(y)},${f3(z)})-P; float d = max(0., dot(re, normalize(l*vec3(1.,.5,1.)))); d *= d; d *= d; d *= d; s += vec3(${f3(c.r)},${f3(c.g)},${f3(c.b)})*(d*d*d*.5+d*d*d*d*d*d*d)/(1.+dot(l,l)*.012); }`; }).join('\n')} REF = s*fz*${f3(k)}; }` : ''; };
/** Le feu lui-même : des langues qui montent, se tordent et se détachent, avec quelques étincelles. l : [x, y, z, hauteur, largeur]. Un seul objet pour tout un monde. */
export function flammes(root, list) {
  const n = 5, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), A = [], B = []; g.instanceCount = list.length * n;
  list.forEach(([x, y, z, h = 0.6, w = 0.55], i) => { for (let j = 0; j < n; j++) { A.push(x, y, z, h); B.push(w * h, j, (i * 1.37 + j * 0.61) % 7, 0); } }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  const u = { ...eclat, t: crowdU.uTime, k: { value: 1 } }, o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iA,iB;uniform float t;varying vec2 p;varying float s,v;void main(){p=uv;s=iB.z;v=-1.;vec3 c=iA.xyz;vec2 d=vec2(iB.x*1.5,iA.w*1.12);if(iB.y>.5){float f=fract(t*(.34+.09*iB.y)+iB.z*1.7);v=f;c.y+=iA.w*(.35+2.1*f);c.x+=sin(t*2.1+iB.z*9.)*.22*iA.w*f+(fract(iB.z*5.3)-.5)*iB.x*.7;c.z+=cos(t*1.7+iB.z*7.)*.2*iA.w*f;d=vec2(.034)*(1.-f*.6);}
      vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 q=c+r*position.x*d.x+vec3(0.,position.y*d.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `${ECLAT}
      uniform float t,k;varying vec2 p;varying float s,v;float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 c;float a;if(v>=0.){float d=length(p-.5)*2.;a=smoothstep(1.,.2,d)*(1.-v)*smoothstep(0.,.1,v);c=vec3(1.6,.75,.2)*a*k;a*=.4;}else{
      float y=p.y,x=(p.x-.5)*3.;float n=ns(vec2(x*1.1+s*3.,y*2.4-t*2.1)),m=ns(vec2(x*2.6+s*7.,y*4.6-t*3.6));x+=(n-.5)*1.1*y+.1*sin(t*2.3+s*4.)*y*y;
      float w=1.02*pow(max(0.,1.-y),.62)*smoothstep(-.12,.2,y)-(m-.42)*.95*y; float d=w-abs(x); a=smoothstep(0.,.16,d)*smoothstep(0.,.06,y); float q=clamp(d*1.15+.12-y*.42,0.,1.);
      c=mix(vec3(.72,.09,.015),vec3(1.,.36,.04),smoothstep(0.,.28,q));c=mix(c,vec3(1.,.72,.2),smoothstep(.22,.55,q));c=mix(c,vec3(1.,.95,.7),smoothstep(.55,.9,q)); a*=1.-.35*smoothstep(.6,1.,y); c*=a*k; a*=.72;}
      gl_FragColor=vec4(allume(c,1.3)*(1.-.25*uEk.x),a);
      #include <colorspace_fragment>
      }` })); o.frustumCulled = false; o.renderOrder = 2; root.add(o); return (t, _, a) => { u.k.value = 0.35 + 0.65 * a.house; };
}
/** Autour de chaque lampe, l'air s'allume : un grand halo très doux, qui respire à peine. */
export function halos(root, list) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)), A = [], K = [], c = new THREE.Color(); g.instanceCount = list.length;
  list.forEach(([x, y, z, q, r, f = 1], i) => { A.push(x, y, z, min(3.4, r * 0.72)); c.set(q).multiplyScalar(0.3 * f); K.push(c.r, c.g, c.b, i * 1.7); }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(K), 4));
  const u = { ...eclat, t: crowdU.uTime, k: { value: 1 } }, o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 iA,iK;uniform float t;varying vec2 p;varying vec3 c;void main(){p=position.xy;vec4 v=viewMatrix*vec4(iA.xyz,1.);float d=-v.z;v.xyz*=1.-min(.9,d*.2)/max(d,.1);v.xy+=p*iA.w;c=iK.rgb*(.92+.08*sin(t*1.7+iK.w)*sin(t*2.9+iK.w*3.))*smoothstep(1.5,5.,d);gl_Position=projectionMatrix*v;}',
    fragmentShader: ECLAT + 'uniform float k;varying vec2 p;varying vec3 c;void main(){float l=length(p);if(l>1.)discard;float a=1.-l;gl_FragColor=vec4(allume(c,1.)*(1.+.7*uEk.x)*k*a*a*(.35+.65*a*a),1.);}' })); o.frustumCulled = false; o.renderOrder = 3; if (list.length) root.add(o); return (t, _, a) => { u.k.value = 0.2 + 0.8 * a.house; };
}
