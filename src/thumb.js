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
/** Le pouce tient l'épée. `on.mode()` : 'double', 'lame', 'jambes', 'pas', 'trait', ou rien quand un autre s'en occupe. Il se lit en continu et en relatif :
 *  poser le doigt ne déplace jamais la lame, et un demi-tour répond au premier millimètre. */
/** Où commence le bas de l'écran : là où le pouce tape sans avoir à descendre. C'est surtout le moment qui distingue l'esquive de l'attaque. */
export const BAS = { sur: 0.45, base: 0.6, doute: 0.68 };      // la limite bouge : haute quand tout dit l'esquive, basse quand il sort d'une attaque
export function poignet(el, on) {
  let id = null, o = null, first = null, tape = null, far = 0, tr = [], sauteT = -1e9, debut = null, sens = null, serre = false, bas0 = null, yBas = 0, retard = 0, tapeT = -1e9; const unit = () => Math.min(innerWidth, 460) / 390;
  const lire = (x, y, t, m) => {
    const R = 46 * unit(), I = on.input();
    if (m === 'pas') { const d = (first[1] - y) / (34 * unit()), k = Math.abs(d); I.walk = k < 0.3 ? 0 : Math.sign(d) * Math.min(1, (k - 0.3) / 0.7 + 0.25); if (k > 1.5) first[1] = y + Math.sign(d) * 51 * unit(); }
    else if (m !== 'trait') {
      let u = (x - o[0]) / R, v = (o[1] - y) / R; const garde = m === 'jambes' && on.presse(), pied = m === 'jambes' && !garde ? (v < 0 ? 1.5 : 0.95) : 0, seuil = v < 0 ? 0.85 : 0;      // baisser la lame n'est pas reculer : il faut tirer franchement plus bas
           // il attaque : tout le pouce est à la lame, tirer vers le bas la baisse et ne fait plus reculer
      if (garde !== serre) { serre = garde; if (Math.abs(v) > 1) { o[1] = y + Math.sign(v) * R; v = Math.sign(v); } }
      if (Math.abs(u) > 1) { o[0] = x - Math.sign(u) * R; u = Math.sign(u); } if (Math.abs(v) > 1 + pied) { o[1] = y + Math.sign(v) * (1 + pied) * R; v = Math.sign(v) * (1 + pied); }
      const plus = Math.abs(v) - 1 - seuil; I.walk = pied && plus > 0.12 ? Math.sign(v) * Math.min(1, (plus - 0.3) / 0.5 + 0.2) : 0; if (plus < 0.3) I.walk = 0; v = Math.max(-1, Math.min(1, v)); const n = Math.max(1, Math.hypot(u, v)); I.x = u / n; I.y = v / n;
    }
    I.held = true; on.doigt([x, y]);
  };
  el.addEventListener('pointerdown', (e) => {
    const m = on.mode(); if (!m) return; e.stopImmediatePropagation(); if (id !== null) { if (m !== 'double') on.tap(); return; }
    id = e.pointerId; try { el.setPointerCapture(id); } catch { /* pointeur déjà parti */ }
    const I = on.input(), R = 46 * unit(), t = e.timeStamp; o = [e.clientX - I.x * R, e.clientY + I.y * R]; first = [e.clientX, e.clientY, t]; tr = [[...first]]; debut = [...first]; sens = null; far = 0; on.doigt([e.clientX, e.clientY]);
    if (m === 'jambes' && bas0 !== null) { const d = t - bas0 < 340 && (e.clientY + yBas) / 2 / innerHeight > BAS[on.envie()] && on.recule(); bas0 = null; if (d) { clearTimeout(retard); retard = 0; first[2] = -1e9; on.rompre(); } else if (retard) { clearTimeout(retard); retard = 0; on.tap(); } }      // deux tapes en bas pendant qu'il attaque : un bond en arrière, dès le second contact
    if (m === 'double') { const d = tape && t - tape[2] < 350 && Math.hypot(e.clientX - tape[0], e.clientY - tape[1]) < 90 * unit(); tape = null; if (d) { first[2] = -1e9; on.double(e.clientY / innerHeight > 0.72); } }      // au second contact, sans attendre que le doigt se lève
  }, true);
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return; const m = on.mode(); if (!m) return; const u = unit();
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const x = q.clientX, y = q.clientY, t = q.timeStamp; far = Math.max(far, Math.hypot(x - first[0], y - (m === 'pas' ? tr[0][1] : first[1]))); if (far < 5 * u) continue; tr.push([x, y, t]); while (tr.length > 2 && t - tr[0][2] > (m === 'pas' ? 90 : 110)) tr.shift(); lire(x, y, t, m);
      // Descendre la lame n'est jamais bondir : avec lame et jambes, le bond a son geste à lui, la double tape en bas
      const voulu = m !== 'jambes';
      const a = tr[0], dx = x - a[0], dy = y - a[1];
      if (voulu && m !== 'trait' && m !== 'double' && t - sauteT > 380 && Math.abs(dy) > (m === 'lame' ? 66 : 44) * u && Math.abs(dy) > (m === 'pas' ? 2.2 : 3) * Math.abs(dx) && (dy > 0 || m === 'pas') && (m !== 'lame' || on.presse())) { sauteT = t; on.dash(dy > 0 ? -1 : 1); }
      if (m === 'trait') {
        const vx = x - a[0], vy = y - a[1], v = Math.hypot(vx, vy); if (v < 9 * u && t - a[2] > 50) { debut = [x, y, t]; sens = null; }      // le doigt s'est posé : un nouveau trait peut naître
        else if (sens && (vx * sens[0] + vy * sens[1]) / (v || 1) < 0.2 && v > 8 * u) { debut = [...a]; sens = null; }
        const cx = x - debut[0], cy = debut[1] - y; if (!sens && Math.hypot(cx, cy) > 30 * u) { const l = Math.hypot(cx, cy); sens = [cx / l, -cy / l]; on.trait(cx, cy); }
      }
    }
  }, true);
  const fin = (e) => { if (e.pointerId !== id) return; id = null; on.doigt(null); const m = on.mode(); if (!m) return; on.input().walk = 0; if (e.type === 'pointerup' && far < 14 * unit() && e.timeStamp - first[2] < (m === 'double' ? 280 : 320)) { if (m === 'double') tape = [e.clientX, e.clientY, e.timeStamp]; else if (m === 'jambes' && first[1] / innerHeight > BAS.sur && on.recule()) { if (first[2] - tapeT > 420) { bas0 = e.timeStamp; yBas = first[1]; } tapeT = e.timeStamp; if (bas0 !== null && on.arme()) retard = setTimeout(() => { retard = 0; on.tap(); }, 240); else on.tap(); } else { tapeT = e.timeStamp; on.tap(); } } };      // une rafale n'est pas une esquive ; s'il arme, on laisse à la seconde tape le temps de venir
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, fin, true);
}
