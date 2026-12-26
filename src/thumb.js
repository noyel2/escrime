// Un seul pouce : balayages rapides = actions, appui maintenu = déplacement, tape = feinte.
export function thumb(el, on) {
  let id = null, a = null, tr = [], t0 = 0, armed = true, lastDir = null, lastT = -1e9, fired = false, far = 0, from = 0;
  const unit = () => Math.min(innerWidth, 460) / 390;
  const end = () => { id = null; on.move(0); on.touch?.(null); };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    a = [e.clientX, e.clientY]; t0 = e.timeStamp; tr = [[...a, t0]]; armed = true; fired = false; far = 0; lastDir = null;
    on.touch?.(a);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
    tr.push([x, y, t]);
    while (tr.length > 2 && t - tr[0][2] > 90) tr.shift();
    const dx = x - tr[0][0], dy = y - tr[0][1], d = Math.hypot(dx, dy), v = d / Math.max(8, t - tr[0][2]);
    far = Math.max(far, Math.hypot(x - a[0], y - a[1]));
    on.touch?.([x, y]);
    // Après un geste vertical, garder le pouce posé enchaîne sur la marche
    if (!armed && v < 0.25 * u) { armed = true; a = lastDir === 'up' || lastDir === 'down' ? [x, from] : [x, y]; }
    if (armed && d > 34 * u && v > 0.55 * u) {
      const dir = Math.abs(dy) > Math.abs(dx) * 0.9 ? (dy < 0 ? 'up' : 'down') : (dx < 0 ? 'left' : 'right');
      const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[lastDir];
      armed = false; from = tr[0][1]; on.move(0);
      // Ramener le pouce après un geste n'est pas un nouveau geste
      if (!(dir === back && t - lastT < 420)) { fired = true; lastDir = dir; lastT = t; on.flick(dir, Math.abs(dx) > Math.abs(dy) * 0.28 ? Math.sign(dx) : 0); }
      return;
    }
    if (!armed) return;
    const mx = x - a[0], my = y - a[1];
    if (t - t0 > 130) {
      on.move(Math.abs(my) > 16 * u ? -Math.sign(my) * Math.min(1, (Math.abs(my) - 8 * u) / (50 * u)) : 0);
      if (Math.abs(mx) > 20 * u) on.aim(Math.sign(mx));
    }
  });
  el.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    if (!fired && far < 14 * unit() && e.timeStamp - t0 < 260) on.tap(e.clientX < innerWidth / 2 ? -1 : 1);
    end();
  });
  for (const n of ['pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => { if (e.pointerId === id) end(); });
}
