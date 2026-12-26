// Un pouce, trois intentions qu'on ne peut pas confondre :
//   doigt posé qui glisse = se déplacer et diriger la lame (ne frappe JAMAIS)
//   coup sec vers le haut ou le bas = bond avant, bond arrière
//   gauche-droite = taper sa lame, autant qu'on veut
//   tape brève, sans glisser = attaquer
export function thumb(el, on) {
  let id = null, a = null, first = null, far = 0, tr = [], swept = -1e9, way = 0, leapt = -1e9;
  const unit = () => Math.min(innerWidth, 460) / 390;
  const stick = (x, y) => {
    const R = 58 * unit();
    // L'ancre suit le doigt quand il s'éloigne : on n'est jamais en butée
    if (Math.abs(x - a[0]) > R) a[0] = x - Math.sign(x - a[0]) * R;
    if (Math.abs(y - a[1]) > R) a[1] = y - Math.sign(y - a[1]) * R;
    const dx = (x - a[0]) / R, dy = (a[1] - y) / R, m = Math.abs(dy);
    on.stick(m > 0.24 ? Math.sign(dy) * Math.min(1, (m - 0.24) / 0.4 + 0.35) : 0, Math.abs(dx) > 0.2 ? Math.sign(dx) * Math.min(1, 0.4 + Math.abs(dx)) : null, a, [x, y], R);
  };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) { on.tap(e.clientX, e.clientY); return; }            // second doigt : attaque immédiate
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    a = [e.clientX, e.clientY]; first = [...a, e.timeStamp]; tr = [first]; far = 0; stick(...a);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
    far = Math.max(far, Math.hypot(x - first[0], y - first[1]));
    tr.push([x, y, t]); while (tr.length > 2 && t - tr[0][2] > 340) tr.shift();
    for (let i = tr.length - 1, k = tr[0]; i > 0; i--) if ((tr[i][0] - k[0]) * (x - tr[i][0]) < 0 && Math.abs(x - tr[i][0]) > Math.abs(x - tr[0][0])) tr.splice(0, i);   // demi-tour : on repart de là
    stick(x, y);
    // Coup sec vers le haut ou le bas : un bond
    const near = tr.find((q) => t - q[2] <= 95) || tr[0], vy = y - near[1], span = Math.max(8, t - near[2]);
    if (Math.abs(vy) > 40 * u && Math.abs(vy) / span > 0.62 * u && Math.abs(vy) > Math.abs(x - near[0]) * 1.8 && t - leapt > 330) { leapt = t; on.dash(-Math.sign(vy)); }
    const dx = x - tr[0][0], dy = y - tr[0][1];
    if (Math.abs(dx) > (Math.sign(dx) === way && t - swept < 600 ? 44 : 24) * u && Math.abs(dx) > Math.abs(dy) * 1.1 && (Math.sign(dx) !== way || t - swept > 220)) { swept = t; way = Math.sign(dx); tr = [[x, y, t]]; on.sweep(way); }
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; on.stick(0, null, null);
    if (e.type === 'pointerup' && far < 18 * unit() && e.timeStamp - first[2] < 340) on.tap(e.clientX, e.clientY);
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
}
