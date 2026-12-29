// Un pouce, trois gestes qu'on ne peut pas confondre :
//   glisser sur le côté : la lame y va. C'est le MOUVEMENT qui compte, pas l'endroit où le doigt se trouve :
//     un demi-tour répond au premier centimètre, même en marchant, même de travers
//   doigt parti vers le haut ou le bas : marcher ; coup sec : bond avant, bond arrière
//     pendant le ralenti, tirer vers le bas suffit : c'est l'esquive (vers le haut quand il faut entrer dans sa garde)
//   tape brève : attaquer (la marche et la lame ne déclenchent JAMAIS une attaque)
// `on.keen()` : une attaque arrive, le moindre glissé est une parade. `on.open()` : il est ouvert, toucher l'écran suffit.
export function thumb(el, on) {
  let id = null, a = null, first = null, far = 0, tr = [], leapt = -1e9, mode = '', back = 0, slid = false, done = false, coup = 0, cotC = 0, arme = true, side0 = 0, rompu = false;
  const unit = () => Math.min(innerWidth, 460) / 390;
  const stick = (x, y, t = 0) => {
    const u = unit(), RX = 44 * u, RY = 46 * u;
    // L'ancre suit le doigt quand il s'éloigne : faire demi-tour répond tout de suite
    if (Math.abs(x - a[0]) > RX) a[0] = x - Math.sign(x - a[0]) * RX;
    if (Math.abs(y - a[1]) > RY) a[1] = y - Math.sign(y - a[1]) * RY;
    const s = slide(x, y, t, u); if (s && (s !== cotC || arme)) { cotC = s; arme = false; coup++; }      // un nouvel élan compte, même du même côté
    if (s) { slid = true; if (s !== side0 || mode !== 'lame') { side0 = s; a[0] = x - s * RX; if (mode !== 'lame') { mode = 'lame'; } back = 0; } }
    const dx = x - a[0], dy = a[1] - y, side = Math.abs(dx) / RX, m = Math.abs(dy) / RY;
    // Le premier geste choisit entre l'épée et les jambes ; revenir au centre rend la main
    if (rompu && mode === 'pas') mode = '';
    if (!mode) { if (side > 0.36 && Math.abs(dx) > Math.abs(dy) * 0.9) { mode = 'lame'; side0 = Math.sign(dx); back = 0; } else if (m > 0.3 && Math.abs(dy) > Math.abs(dx)) mode = 'pas'; }
    else if (mode === 'pas') { if (m < 0.18) mode = ''; }
    else if (side > 0.3) back = 0; else if (!back) back = t; else if (t - back > 130) { mode = ''; side0 = 0; a[1] = y; }
    on.stick(mode === 'pas' ? Math.sign(dy) * Math.min(1, (m - 0.18) / 0.4 + 0.35) : 0, dx / RX, [x, y], coup);
  };
  /** Un glissé franc vers un côté, dans les derniers instants : -1, +1 ou 0. */
  const slide = (x, y, t, u) => {
    const keen = on.keen?.(), vif = on.moment?.(), min = (vif ? 9 : keen ? 7 : 13) * u, slope = vif ? 0.9 : keen ? 0.6 : 0.95;
    for (let i = tr.length - 1; i >= 0; i--) { const q = tr[i]; if (t - q[2] > 170) break; const dx = x - q[0]; if (Math.abs(dx) >= min && Math.abs(dx) > Math.abs(y - q[1]) * slope) return Math.sign(dx); }
    return 0;
  };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) { on.tap(); return; }                                 // second doigt : attaque immédiate
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    a = [e.clientX, e.clientY]; first = [...a, e.timeStamp]; tr = [first]; far = 0; slid = rompu = false; side0 = cotC = 0; arme = true; on.press?.(true); mode = '';
    done = !!on.open?.(); if (done) on.tap();                              // il est ouvert : la riposte part au contact du doigt
    stick(...a, e.timeStamp);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const x = e.clientX, y = e.clientY, t = e.timeStamp, u = unit();
    far = Math.max(far, Math.hypot(x - first[0], y - first[1]));
    if (done && far < 26 * u && t - first[2] < 420) { tr = [[x, y, t]]; a = [x, y]; return; }   // le doigt qui vient de taper ne fait que trembler
    // Le moment de vérité : tirer vers soi, même doucement, c'est rompre
    if (on.moment?.() && t - leapt > 330) { const q = tr.find((q) => t - q[2] <= 220) || tr[0]; const sens = on.sens?.() ?? -1, d = (q[1] - y) * sens; if (d > 15 * u && d > Math.abs(x - q[0]) * 1.2) { leapt = t; slid = rompu = true; on.dash(sens); } }
    if (rompu) a[1] = y;                                                    // l'esquive est faite : le doigt encore posé ne fait plus reculer
    { const q = tr.findLast((q) => t - q[2] >= 70); if (q && Math.abs(tr.at(-1)[0] - q[0]) < 3 * u) { arme = true; } }      // le doigt s'est posé : il peut repartir
    stick(x, y, t); tr.push([x, y, t]); while (tr.length > 2 && t - tr[0][2] > 340) tr.shift(); if (mode === 'lame' || rompu) return;
    const near = tr.find((q) => t - q[2] <= 95) || tr[0], vy = y - near[1], span = Math.max(8, t - near[2]);
    if (Math.abs(vy) > 40 * u && Math.abs(vy) / span > 0.62 * u && Math.abs(vy) > Math.abs(x - near[0]) * 1.8 && t - leapt > 330) { leapt = t; on.dash(-Math.sign(vy)); }
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; on.press?.(false); on.stick(0, 0, null);
    if (e.type === 'pointerup' && !done && !slid && far < 22 * unit() && e.timeStamp - first[2] < 420) on.tap();
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
}
