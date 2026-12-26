// Un pouce, trois gestes qu'on ne peut pas confondre :
//   doigt parti sur le côté : la lame suit partout, à gauche, à droite, en haut, en bas, et les jambes ne bougent pas
//   doigt parti vers le haut ou le bas : marcher (la lame suit quand même sur les côtés)
//   coup sec vers le haut ou le bas : bond avant, bond arrière
//   tape brève, sans glisser : attaquer (la marche et la lame ne déclenchent JAMAIS une attaque)
export function thumb(el, on) {
  let id = null, a = null, first = null, far = 0, tr = [], leapt = -1e9, mode = '', back = 0;
  const unit = () => Math.min(innerWidth, 460) / 390;
  const stick = (x, y, t = 0) => {
    const u = unit(), RX = 44 * u, RY = (mode === 'lame' ? 46 : 58) * u;
    // L'ancre suit le doigt quand il s'éloigne : faire demi-tour répond tout de suite
    if (Math.abs(x - a[0]) > RX) a[0] = x - Math.sign(x - a[0]) * RX;
    if (Math.abs(y - a[1]) > RY) a[1] = y - Math.sign(y - a[1]) * RY;
    const dx = x - a[0], dy = a[1] - y, side = Math.abs(dx) / RX, m = Math.abs(dy) / RY;
    // Le premier geste choisit entre l'épée et les jambes ; revenir au centre rend la main
    if (!mode) { if (side > 0.36 && Math.abs(dx) > Math.abs(dy) * 0.9) { mode = 'lame'; back = 0; a[1] = y; } else if (m > 0.24 && Math.abs(dy) > Math.abs(dx)) mode = 'pas'; }
    else if (mode === 'pas') { if (m < 0.18) mode = ''; }
    else if (side > 0.3) back = 0; else if (!back) back = t; else if (t - back > 130) { mode = ''; a[1] = y; }
    const lift = (a[1] - y) / RY;
    on.stick(mode === 'pas' ? Math.sign(dy) * Math.min(1, (m - 0.18) / 0.4 + 0.35) : 0, dx / RX, [x, y], mode === 'lame' ? Math.max(-1, Math.min(1, lift * 1.15)) : null);
  };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) { on.tap(); return; }                                 // second doigt : attaque immédiate
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    a = [e.clientX, e.clientY]; first = [...a, e.timeStamp]; tr = [first]; far = 0; on.press?.(true); mode = ''; stick(...a, e.timeStamp);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
    far = Math.max(far, Math.hypot(x - first[0], y - first[1])); tr.push([x, y, t]); while (tr.length > 2 && t - tr[0][2] > 340) tr.shift();
    stick(x, y, t); if (mode === 'lame') return;
    const near = tr.find((q) => t - q[2] <= 95) || tr[0], vy = y - near[1], span = Math.max(8, t - near[2]);
    if (Math.abs(vy) > 40 * u && Math.abs(vy) / span > 0.62 * u && Math.abs(vy) > Math.abs(x - near[0]) * 1.8 && t - leapt > 330) { leapt = t; on.dash(-Math.sign(vy)); }
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; on.press?.(false); on.stick(0, 0, null, null);
    if (e.type === 'pointerup' && far < 17 * unit() && e.timeStamp - first[2] < 360) on.tap();
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
}
