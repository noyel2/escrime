import { Duel, REACH, TOUCHES } from '../src/duel.js';
const hold = (d, x) => { d.input.hand = x; d.input.held = !!x; d.input.idle = 0; };

// Quatre joueurs simulés : ils ne voient que ce qu'on voit à l'écran, les lames, et n'ont qu'un pouce
export const bots = { debutant: { cercle: 0.24, lit: [0.35, 0.9], react: [0.4, 0.8], right: 0.72, every: [0.7, 1.6], pass: 0.1, derobe: 0.15, presse: 0.5, aveugle: 0.7 }, bon: { cercle: 0.13, react: [0.24, 0.42], right: 0.93, every: [0.4, 1], pass: 0.75, derobe: 0.8, presse: 0.25, aveugle: 0.35, rompt: 0.2 }, fonceur: { mash: (d) => d.lunge(), every: [0.12, 0.2] }, balayeur: { mash: (d, r, k) => (r < 0.75 ? hold(d, k % 2 ? 1 : -1) : d.lunge()), every: [0.1, 0.16] } };
export function bout(foe, bot, Sorte = Duel) {
  const d = new Sorte(foe), R = Math.random, rnd = ([a, b]) => a + R() * (b - a), st = { n: 0, ex: 0, par: 0, dbl: 0 }; let t = 0, next = 0.4, seen = '', act = null, k = 0, rel = 0, slip = 0, later = null, vu = false, viseE = null, viseT = 0;
  d.emit = (e, x) => { if (e === 'foeShort') { st.esq = (st.esq || 0) + 1; if (!bot.mash) act = [t + rnd(bot.react) * 0.6, () => d.lunge()]; } if (e === 'delie') { st[x.how] = (st[x.how] || 0) + 1; if (!bot.mash && ['gagne', 'derobe'].includes(x.how)) act = [t + rnd(bot.react) * 0.6, () => { hold(d, 0); d.lunge(); }]; } if (e === 'lien') st.lien = (st.lien || 0) + 1; if (e === 'pousse' && !bot.mash && R() < bot.derobe) slip = t + rnd(bot.react); if (e === 'touch') { st.n++; st.ex += x.n; st.dbl += x.me && x.him; } if (e === 'parade') { st.par++; if (!bot.mash && R() < bot.right) if (R() > (bot.presse ?? 0)) act = [t + rnd(bot.react) * 0.6, () => { hold(d, 0); d.lunge(); }]; else rel = t + 0.6; } };
  while (t < 300) {
    if (d.over) { if (Math.max(...d.score) >= TOUCHES) break; d.enGarde(); next = t + 0.4; seen = ''; act = null; }
    if (d.estoc && !bot.mash) { if (viseE !== d.estoc) { viseE = d.estoc; viseT = (R() + R() + R() - 1.5) * bot.cercle; } if (d.estoc.t <= viseT) d.lunge(); }
    else if (bot.mash) { if (t > next) { bot.mash(d, R(), k++); next = t + rnd(bot.every); } }
    else if (d.bind) { act = null; rel = t + 0.05; hold(d, slip && t > slip ? -d.bind.s : d.bind.s); }
    else {
      slip = 0; const h = d.him, key = h.state === 'lunge' || h.state === 'prep' ? 'a' + h.line : d.me.state === 'lunge' && h.plan?.on ? 'g' + d.me.line : '';
      if (key !== seen) { if (rel > 1e8 && key[0] !== 'a') rel = t + 0.05; seen = key; if (key[0] === 'a') { const s = h.line * (R() < bot.right ? 1 : -1); act = [t + rnd(bot.react), R() < (bot.rompt || 0) && d.me.z > -5 ? function rompt() { if (d.slowT > 0) { hold(d, 0); d.dash(-1); } else if (d.him.line && ['prep', 'lunge'].includes(h.state)) later = rompt; } : () => { hold(d, s); if (bot.right > 0.9 && Math.abs(h.hi) > 0.3) { d.input.high = Math.sign(h.hi) * 0.8; d.input.blade = true; } rel = 1e9; }]; } else if (key[0] === 'g' && R() < bot.pass) { const s = -d.me.line; act = [t + rnd(bot.react) * 0.6, () => { hold(d, s); rel = t + 0.25; }]; } }
      // Le débutant ne lit pas le bras qui s'arme : il réagit au gros plan
      if (bot.lit && act && key[0] === 'a') { if (!d.slowT && !vu) act[0] = Math.max(act[0], t + 0.05); else if (!vu) { vu = true; act[0] = t + rnd(bot.lit); } } else if (key[0] !== 'a') vu = false;
      if (act && t >= act[0]) { act[1](); act = null; if (later) { act = [t + 0.1, later]; later = null; } next = Math.max(next, t + 0.4); } else if (!act && !key && t > next) { if (R() < 0.45) { hold(d, -d.me.gx); rel = t + (R() < 0.6 ? 0.45 : 0.12); } else if (d.faille || R() < bot.aveugle && (d.gap < REACH + 0.6 || R() < 0.4)) d.lunge(); next = t + rnd(bot.every); }
      if (rel && t > rel) { d.input.held = d.input.blade = false; rel = 0; }
    }
    d.tick(1 / 60); t += 1 / 60;
  }
  return { won: d.score[0] > d.score[1], t, ...st };
}
