// Un pouce, trois intentions qu'on ne peut pas confondre :
//   doigt posé qui glisse = se déplacer et diriger la lame (ne frappe JAMAIS)
//   coup de pouce latéral = balayer sa lame
//   tape brève, sans glisser = attaquer
export function thumb(el, on) {
  let id = null, a = null, first = null, far = 0, tr = [], swept = -1e9;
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
    if (id !== null) { on.tap(); return; }            // second doigt : attaque immédiate
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    a = [e.clientX, e.clientY]; first = [...a, e.timeStamp]; tr = [first]; far = 0; stick(...a);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
    far = Math.max(far, Math.hypot(x - first[0], y - first[1]));
    tr.push([x, y, t]); while (tr.length > 2 && t - tr[0][2] > 140) tr.shift();
    stick(x, y);
    const dx = x - tr[0][0], dy = y - tr[0][1];
    if (Math.abs(dx) > 34 * u && Math.abs(dx) > Math.abs(dy) * 1.3 && t - swept > 250) { swept = t; on.sweep(Math.sign(dx)); }
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; on.stick(0, null, null);
    if (e.type === 'pointerup' && far < 16 * unit() && e.timeStamp - first[2] < 320) on.tap();
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
}
