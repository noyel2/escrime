// Un pouce, trois gestes qu'on ne peut pas confondre :
//   doigt posé : la lame suit, à gauche comme à droite, aussi loin et aussi vite ; haut et bas pour marcher
//   coup sec vers le haut ou le bas : bond avant, bond arrière
//   tape brève, sans glisser : attaquer (la marche et la lame ne déclenchent JAMAIS une attaque)
export function thumb(el, on) {
  let id = null, a = null, first = null, far = 0, tr = [], leapt = -1e9;
  const unit = () => Math.min(innerWidth, 460) / 390;
  const stick = (x, y) => {
    const u = unit(), RX = 44 * u, RY = 58 * u;
    // L'ancre suit le doigt quand il s'éloigne : faire demi-tour répond tout de suite
    if (Math.abs(x - a[0]) > RX) a[0] = x - Math.sign(x - a[0]) * RX;
    if (Math.abs(y - a[1]) > RY) a[1] = y - Math.sign(y - a[1]) * RY;
    const dy = (a[1] - y) / RY, m = Math.abs(dy);
    on.stick(m > 0.24 ? Math.sign(dy) * Math.min(1, (m - 0.24) / 0.4 + 0.35) : 0, (x - a[0]) / RX, [x, y]);
  };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) { on.tap(); return; }                                 // second doigt : attaque immédiate
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    a = [e.clientX, e.clientY]; first = [...a, e.timeStamp]; tr = [first]; far = 0; stick(...a);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
    far = Math.max(far, Math.hypot(x - first[0], y - first[1])); tr.push([x, y, t]); while (tr.length > 2 && t - tr[0][2] > 340) tr.shift();
    stick(x, y);
    const near = tr.find((q) => t - q[2] <= 95) || tr[0], vy = y - near[1], span = Math.max(8, t - near[2]);
    if (Math.abs(vy) > 40 * u && Math.abs(vy) / span > 0.62 * u && Math.abs(vy) > Math.abs(x - near[0]) * 1.8 && t - leapt > 330) { leapt = t; on.dash(-Math.sign(vy)); }
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; on.stick(0, 0, null);
    if (e.type === 'pointerup' && far < 14 * unit() && e.timeStamp - first[2] < 340) on.tap();
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
}
