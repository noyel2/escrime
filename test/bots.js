import { Duel, REACH, TOUCHES } from '../src/duel.js';
const hold = (d, x) => { if (x) d.input.coup = (d.input.coup || 0) + 1; d.input.hand = x; d.input.held = !!x; d.input.idle = 0; };

// Quatre joueurs simulés : ils ne voient que ce qu'on voit à l'écran, les lames, et n'ont qu'un pouce
export const bots = { debutant: { lit: [0.35, 0.9], react: [0.4, 0.8], right: 0.72, every: [0.7, 1.6], pass: 0.1, derobe: 0.15, presse: 0.5, aveugle: 0.7 }, bon: { react: [0.24, 0.42], right: 0.93, every: [0.4, 1], pass: 0.75, derobe: 0.8, presse: 0.25, aveugle: 0.35, rompt: 0.2 }, moyen: { lit: [0.3, 0.65], react: [0.35, 0.65], right: 0.88, every: [0.5, 1.1], pass: 0.4, derobe: 0.5, presse: 0.25, aveugle: 0.35 }, expert: { react: [0.32, 0.6], right: 0.92, every: [0.4, 1], pass: 0.6, derobe: 0.65, presse: 0.25, aveugle: 0.25, rompt: 0.15 }, fonceur: { mash: (d) => d.lunge(), every: [0.12, 0.2] }, balayeur: { mash: (d, r, k) => (r < 0.75 ? hold(d, k % 2 ? 1 : -1) : d.lunge()), every: [0.1, 0.16] } };
export function bout(foe, bot, Sorte = Duel) {
  const d = new Sorte(foe), R = Math.random, rnd = ([a, b]) => a + R() * (b - a), st = { n: 0, ex: 0, par: 0, dbl: 0 }; let t = 0, next = 0.4, seen = '', act = null, k = 0, rel = 0, slip = 0, tire = 0, later = null, vu = false;
  d.emit = (e, x) => { if (e === 'foeShort') { st.esq = (st.esq || 0) + 1; if (!bot.mash) act = [t + rnd(bot.react) * 0.6, () => d.lunge()]; } if (e === 'delie') { st[x.how] = (st[x.how] || 0) + 1; if (!bot.mash && ['gagne', 'derobe'].includes(x.how)) act = [t + rnd(bot.react) * 0.6, () => { hold(d, 0); d.lunge(); }]; } if (e === 'lien') st.lien = (st.lien || 0) + 1; if (e === 'pousse' && !bot.mash && R() < bot.derobe) slip = t + rnd(bot.react); if (e === 'touch') { st.n++; st.ex += x.n; st.dbl += x.me && x.him; } if (e === 'parade') { st.par++; if (!bot.mash && R() < bot.right) if (R() > (bot.presse ?? 0)) act = [t + rnd(bot.react) * 0.6, () => { hold(d, 0); d.lunge(); }]; else rel = t + 0.6; } };
  // La dague d'Inès se voit : on n'attaque pas dessus, on attend qu'elle s'écarte
  if (d.don === 'triana' && !bot.mash) { const va = d.lunge; d.lunge = function (...a) { if (this.ecarte || R() > bot.right) return va.apply(this, a); if (this.dagueT > 0) later = () => this.lunge(); return false; }; }
  // Le bronze et le fouet se voient aussi : on attend le point
  if (['kassandra', 'devika'].includes(d.don) && !bot.mash) { const va = d.lunge; d.lunge = function (...a) { return this.atoi || R() > bot.right ? va.apply(this, a) : false; }; }
  while (t < 300) {
    if (d.over) { if (Math.max(...d.score) >= TOUCHES) break; d.enGarde(); next = t + 0.4; seen = ''; act = null; }
    if (bot.mash) { if (t > next) { bot.mash(d, R(), k++); next = t + rnd(bot.every); } }
    else if (d.bind?.croc) { act = null; rel = t + 0.05; if (!tire) tire = t + rnd(bot.react) + (R() < bot.right ? 0 : 9); if (t > tire) hold(d, -d.bind.s); }
    else if (d.bind) { act = null; rel = t + 0.05; hold(d, slip && t > slip ? -d.bind.s : d.bind.s); }
    else {
      slip = tire = 0; const h = d.him, key = h.state === 'lunge' || h.state === 'prep' ? 'a' + h.line : d.lis?.on ? 'g' + d.lis.n : '';
      if (key !== seen) { if (rel > 1e8 && key[0] !== 'a') rel = t + 0.05; seen = key; if (key[0] === 'a') { const s = h.line * (R() < bot.right ? 1 : -1); act = [t + rnd(bot.react), d.dedans && R() < bot.right ? function entre() { if (d.slowT > 0) { hold(d, 0); d.dash(1); } else if (['prep', 'lunge'].includes(h.state)) later = entre; } : (R() < (bot.rompt || 0) || (d.blanc || ['haut', 'heurt'].includes(h.coupe)) && R() < bot.right) && d.me.z > -5 ? function rompt() { if (d.slowT > 0) { hold(d, 0); d.dash(-1); } else if (d.him.line && ['prep', 'lunge'].includes(h.state)) later = rompt; } : () => { hold(d, s); rel = 1e9; }]; } else if (key[0] === 'g') { const s = -d.lis.c * (R() < bot.right ? 1 : -1); act = [t + rnd(bot.react), () => { if (d.lis?.on) { hold(d, s); rel = t + 0.2; } }]; } }
      // Le débutant ne lit pas le bras qui s'arme : il réagit au gros plan
      if (bot.lit && act && key[0] === 'a') { if (!d.slowT && !vu) act[0] = Math.max(act[0], t + 0.05); else if (!vu) { vu = true; act[0] = t + rnd(bot.lit); } } else if (key[0] !== 'a') vu = false;
      if (act && t >= act[0]) { act[1](); act = null; if (later) { act = [t + 0.1, later]; later = null; } next = Math.max(next, t + 0.4); } else if (!act && !key && t > next) { if (R() < 0.45) { hold(d, -d.me.gx); rel = t + (R() < 0.6 ? 0.45 : 0.12); } else if (d.faille || R() < bot.aveugle && (d.gap < REACH + 0.6 || R() < 0.4)) d.lunge(); next = t + rnd(bot.every); }
      if (rel && t > rel) { d.input.held = false; rel = 0; }
    }
    d.tick(1 / 60); t += 1 / 60;
  }
  return { won: d.score[0] > d.score[1], t, ...st };
}
