import * as THREE from 'three';
import { Fencer, epee } from './fencer.js';
import { lookOf } from './gear.js';
import { V } from './shapes.js';

/** Les vignettes de la boutique : chaque article est vraiment photographié, une image par passage, sans jamais bloquer l'écran. */
export function studio(renderer, environment) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 92 / 76, 0.05, 30), key = new THREE.DirectionalLight('#fff3e0', 3.2), rim = new THREE.DirectionalLight('#cfe0ff', 2); key.position.set(-2, 3, 4); rim.position.set(3, 2, -3); scene.add(key, rim, new THREE.HemisphereLight('#dfe6ff', '#4a3728', 0.9)); scene.environment = environment; scene.environmentIntensity = 0.35;
  const W = 184, H = 152, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; const done = new Map(), wait = [], size = new THREE.Vector2();
  function shoot(rayon, c0, id) {
    let body = null; const g = new THREE.Group(), look = lookOf({ ...c0, eq: { ...c0.eq, [rayon]: id } });
    if (rayon === 'epees') { const e = epee(look.color, look.sword); e.rotation.set(0.12, Math.PI / 2 + 0.55, 0, 'YXZ'); e.position.set(-0.16, 0, 0); g.add(e); cam.fov = 13.5; cam.position.set(0, 0.06, 2.1); cam.lookAt(0, 0, 0); }
    else {
      body = new Fencer(look); body.stand = 1; body.weapon.visible = false; body.target.set(0.4, 1.35, 4); for (let i = 0; i < 24; i++) { body.swing(1 / 30); body.update(i / 30, 1 / 30); } g.add(body.root); const y = body.head.position.y, m = rayon === 'masques' || rayon === 'coiffes', h = rayon === 'coiffes';
      if (m) for (const o of body.root.children) if (o !== body.head) o.visible = false;
      cam.fov = h ? 25 : m ? 20 : 17; cam.position.set(m ? 0.55 : 0.8, y + (h ? 0.12 : m ? 0.02 : -0.05), m ? 1.75 : 4.4); cam.lookAt(0, y + (h ? 0.09 : m ? -0.03 : -0.42), 0);
    }
    cam.updateProjectionMatrix(); scene.add(g); g.updateMatrixWorld(true);
    const shadows = renderer.shadowMap.enabled, r = renderer.getPixelRatio(), s = renderer.getSize(size); renderer.shadowMap.enabled = false; renderer.setViewport(0, 0, W / r, H / r); renderer.setScissor(0, 0, W / r, H / r); renderer.setScissorTest(true); renderer.setClearColor('#1c1f28', 1); renderer.render(scene, cam);
    x.drawImage(renderer.domElement, 0, renderer.domElement.height - H, W, H, 0, 0, W, H); renderer.setScissorTest(false); renderer.setViewport(0, 0, s.x, s.y); renderer.setScissor(0, 0, s.x, s.y); renderer.shadowMap.enabled = shadows;
    scene.remove(g); if (body) body.dispose(); else g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); return c.toDataURL('image/webp', 0.85);
  }
  return {
    ask(rayon, c0, id, fn) { const k = [rayon, id, c0.eq.couleur, rayon === 'tenues' ? c0.corps : ''].join(); if (done.has(k)) return fn(done.get(k)); if (wait.length > 24) wait.length = 0; wait.push({ k, fn, rayon, id, c0 }); },
    step() { const q = wait.shift(); if (!q) return; if (!done.has(q.k)) { if (done.size > 160) done.clear(); done.set(q.k, shoot(q.rayon, q.c0, q.id)); } q.fn(done.get(q.k)); },
    clear() { wait.length = 0; },
  };
}
