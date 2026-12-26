// Le pouce pilote l'escrimeur : glisser = se déplacer et placer la lame, coup sec = fente ou retraite.
export function thumb(el, on) {
  let id = null, a = null, tr = [], lastFlick = -1e9, first = null;
  const unit = () => Math.min(innerWidth, 460) / 390;
  const stick = (x, y) => {
    const u = unit(), R = 62 * u;
    // L'ancre suit le doigt quand il s'éloigne : on n'est jamais en butée
    if (Math.abs(x - a[0]) > R) a[0] = x - Math.sign(x - a[0]) * R;
    if (Math.abs(y - a[1]) > R) a[1] = y - Math.sign(y - a[1]) * R;
    const dx = (x - a[0]) / R, dy = (a[1] - y) / R, m = Math.abs(dy);
    on.stick(m > 0.22 ? Math.sign(dy) * Math.min(1, (m - 0.22) / 0.55 + 0.25) : 0, Math.abs(dx) > 0.16 ? Math.sign(dx) * Math.min(1, 0.35 + Math.abs(dx)) : null, a, [x, y], R);
  };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    a = [e.clientX, e.clientY]; first = [...a, e.timeStamp]; tr = [first]; stick(...a);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
    tr.push([x, y, t]); while (tr.length > 2 && t - tr[0][2] > 160) tr.shift();
    const dx = x - tr[0][0], dy = y - tr[0][1], dt = Math.max(8, t - tr[0][2]);
    if (Math.abs(dy) > 40 * u && Math.abs(dy) > Math.abs(dx) * 0.7 && Math.abs(dy) / dt > 0.36 * u && t - lastFlick > 380) {
      lastFlick = t; a = [x, y]; tr = [[x, y, t]];
      on.flick(dy < 0 ? 'up' : 'down', Math.abs(dx) > Math.abs(dy) * 0.32 ? Math.sign(dx) : 0);
    }
    stick(x, y);
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; on.stick(0, null, null);
    // Un geste court et relâché est toujours un coup sec, même lent
    const dx = e.clientX - first[0], dy = e.clientY - first[1];
    if (e.type === 'pointerup' && lastFlick < first[2] && e.timeStamp - first[2] < 450 && Math.abs(dy) > 32 * unit() && Math.abs(dy) > Math.abs(dx) * 0.7) on.flick(dy < 0 ? 'up' : 'down', Math.abs(dx) > Math.abs(dy) * 0.32 ? Math.sign(dx) : 0);
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
}
