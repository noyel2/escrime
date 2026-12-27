// Les Légendes ne changent rien à tes gestes. Elles ont chacune une idée à elles, qui se voit venir et se comprend.
import { Duel, NEAR, PISTE } from './duel.js';
import { BOSS } from './boss.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** L'Ombre emprunte la manière d'un autre, et rien d'autre : ni son nom, ni son visage. */
const manieres = BOSS.filter((f) => !['ombre', 'hojin', 'lucrece', 'gaspard'].includes(f.id));      // la pluie, la toile et le phare ne se prêtent pas
const ia = (f) => { const { look, id, monde, name, court, titre, etoiles, style, don, tip, win, lose, light, land, ...b } = f; return b; };

export class BossDuel extends Duel {
  constructor(foe, emit = () => {}, rng) { super(foe, emit, rng); this.emit = (type, x) => { if (type === 'foeDash' && x.dir < 0 && this.don === 'zephyrin') { this.next = Math.max(this.next, 0.42); emit('don', { id: this.base.id, don: this.don, salto: true }); } if (this.don === 'tadeusz') this.ecoute(type, x); emit(type, x); }; }
  /** Pour l'oreille du vieux maître : tout ce que tu fais pour rien s'entend ; répondre à sa lame, non. */
  ecoute(type, x) { if (this.calm || this.over || this.threat || this.bind || this.him.state !== 'guard') return; this.bruit += type === 'garde' && x.line ? 0.8 : type === 'dash' ? 0.35 : type === 'lunge' && !this.atoi ? 0.6 : 0; }
  /** foe.mise : ce que tes qualités changent à un adversaire (utile à qui change d'escrime en route) ; foe.houle : le roulis du pont. */
  enGarde() {
    this.assauts ??= 0; this.base ||= this.foe; let don = this.base.id;
    if (don === 'ombre') { const l = manieres.filter((f) => f !== this.maitre), m = this.maitre = l[Math.floor(this.rng() * l.length)]; don = m.id; const b = (this.base.mise || ((f) => f))({ ...ia(m), window: 0.8 }); this.foe = { ...this.base, ...b, tell: Math.min(0.36, b.tell * 0.9), guard: Math.max(b.guard, 0.94), counter: Math.max(b.counter, 0.88), react: Math.min(b.react, 0.16), recover: 0.7, stop: 0.08 }; }
    this.don = don; const f = this.don === this.base.id ? this.base : this.foe, [a, b] = this.score, e = { ...f };
    if (don === 'gladiatrice' && a) Object.assign(e, { fer: f.fer.map((v) => v * (1 + 0.13 * a)), solid: f.solid * (1 + 0.12 * a), lien: Math.min(0.95, f.lien + 0.05 * a) });
    this.rage = don === 'viking' && a > b; if (this.rage) Object.assign(e, { tempo: f.tempo.map((v) => v * 0.6), tell: f.tell * 0.9, guard: f.guard * 0.84, nerve: 1 });
    this.foe = e; super.enGarde(); Object.assign(this, { tire0: false, vif: false, lueur: false, noirT: 0, nuit: false, calmes: 0, double: 0, ruses: this.tirage(), danse: undefined, fixe: 0, mem2: this.mem2 || [], mesure: 0, pas: 0, passe: false, bruit: 0, calmeT: 0, retenue: 0, faux: 0, flou: false, elan: 0, vague: 0, chaud: 0, blanc: false, rail: this.voie(), crisse: false, tourne: 0, saut: 0, longue: 1, glace: { p: 'recule', t: 0, dur: 0.8 + 0.4 * this.rng(), a: 0 }, glisse: 0, goutte: 1 + 1.2 * this.rng(), suspens: 0, fil: 0, filL: 1, filK: 'fente', filF: false, tours: this.tours ?? 0.3, passeF: false });
    this.emit('don', { id: this.base.id, don, debut: true, maitre: this.maitre, rage: this.rage, cran: don === 'gladiatrice' ? a : 0 });
  }
  tirage() { return [0, 1, 1, 2][Math.floor(this.rng() * 4)]; }
  /** Le temps qui sépare deux secousses de la voie. */
  voie() { return (1.5 + 1.7 * this.rng()) * (1 - 0.1 * Math.min(2.4, this.rude || 0)); }
  /** La lame blanche ne se pare pas : le geste montré est l'esquive. */
  get charge() { return super.charge || this.blanc && ['prep', 'lunge'].includes(this.him.state); }
  /** Le tour complet de l'acrobate, de 0 à 1 ; et son salto. */
  get vrille() { return this.tourne; }
  /** Ceux qui attendent leur moment ne partent jamais pour rien. */
  get patiente() { return ['silas', 'oksana', 'hojin', 'gaspard'].includes(this.don); }
  /** Tu ne cours pas après une patineuse : c'est elle qui revient. */
  get suit() { return this.don === 'oksana' ? 0.22 : 1; }
  get patine() { return this.don === 'oksana' && this.him.state !== 'recover' ? this.glisse : 0; }
  /** Ce que montre l'ombre sur la toile : toujours le vrai côté, avant elle. Immobile, c'est que son geste ment. */
  get ombre() { const { him } = this; if (this.don !== 'lucrece' || this.over) return null; if (this.fil > 0) return { cote: this.filL, arme: 1, fend: 0 }; if (him.fake) return { cote: 0, arme: 0, fend: 0 }; return him.state === 'prep' ? { cote: him.line, arme: 1, fend: 0 } : him.state === 'lunge' ? { cote: him.line, arme: 1, fend: 1 } : { cote: 0, arme: 0, fend: 0 }; }
  /** Le tour du faisceau. */
  get faisceau() { return this.don === 'gaspard' ? this.tours : null; }
  /** Ses étoiles se sentent : chacune la rend plus dure. */
  get palier() { return this.calm ? 0 : 0.11 * ((this.base?.etoiles || 1) - 1); }
  get houle() { return this.don === 'pirate' ? this.base.houle ? this.base.houle() : Math.sin((this.horloge = (this.horloge || 0)) * 0.55) : 0; }
  /** Après la première des deux attaques jumelles, ce n'est pas encore à toi. */
  get open() { return super.open && !(this.double === 1) && !(this.vague > 0 && this.vague < 3 && this.him.state === 'parried'); }

  think(dt) {
    const { him, me, foe, don } = this; if (this.calm) return super.think(dt);
    if (don === 'cowboy' && !this.tire0) { this.tire0 = true; this.emit('don', { id: this.base.id, don, tire: true }); if (this.prise && this.chance(0.8)) { this.next = 0.8 + 0.5 * this.rng(); return super.think(dt); } this.attack('fleche', 0.8 + 0.62 * this.rng(), 0, 0); this.him.fake = this.chance(0.2); this.vif = true; return; }      // jamais au même battement ; prise de vitesse, la fois d'après elle attend et pare
    if (this.noirT > 0) { him.v = 0; if ((this.noirT -= dt) <= 0) this.attack(this.rng() < 0.6 ? 'fleche' : 'fente', 1.05, 0, 0); return; }
    if (don === 'vampire' && this.next <= dt && him.sword.grip > 0.6 && this.calmes > 0 && this.gap < foe.reach + 1.6 && this.chance(0.6)) { this.noirT = 0.5; this.nuit = true; this.calmes = 0; this.emit('don', { id: this.base.id, don, nuit: true }); return; }
    if (don === 'samourai' && !this.lueur && this.next < 0.5) { this.lueur = true; this.emit('don', { id: this.base.id, don, lueur: true }); }
    if (don === 'champion') {      // il danse et t'étudie ; puis ses pieds se posent, et c'est l'instant : pour lui, et pour qui l'a vu
      if (this.fixe > 0) { him.v = 0; him.want = him.b; him.hiW = 0; if (me.state === 'lunge' && him.plan) { this.pose(); return; } if ((this.fixe -= dt) <= 0) { this.pose(); this.attack(this.rng() < 0.3 || this.gap > foe.reach + 0.85 ? 'fleche' : 'fente', 0.85, 0); him.fake = false; } return; }
      if (this.danse === undefined) this.emit('don', { id: this.base.id, don, fixe: false }); this.danse ??= (1 + 1.5 * this.rng()) * (this.score[0] > this.score[1] ? 0.7 : 1); this.danse -= dt; this.next = Math.max(this.next, 0.3); this.mood = 0.75 * Math.sin(this.age * 2.7); this.moodT = Math.max(this.moodT, 0.05);
      if (this.danse <= 0 && !(him.baisse > 0) && this.gap < foe.reach + 1.3 && him.sword.grip > 0.6 && !him.plan && me.state !== 'lunge') { this.fixe = 0.42; this.emit('don', { id: this.base.id, don, fixe: true }); return; }
    }
    // La valse : un, deux, trois. Elle ne part que sur le trois, et passe parfois son tour
    if (don === 'isaure') {
      const P = 0.56 * (this.score[0] > this.score[1] ? 0.88 : 1); if ((this.mesure += dt) >= P) { this.mesure -= P; this.pas = this.pas % 3 + 1; if (this.pas === 1) this.passe = !this.passe && this.chance(0.3); this.emit('don', { id: this.base.id, don, temps: this.pas });
        if (this.pas === 3 && !this.passe && !(him.baisse > 0) && !him.plan && him.sword.grip > 0.6 && me.state !== 'lunge' && this.assauts < 3 + Math.round(3 * this.rude) && this.gap < foe.reach + 1.9) { this.attack(this.gap > foe.reach + 0.8 ? 'fleche' : 'fente', 0.95, 0); him.fake = false; return; } }
      this.next = Math.max(this.next, 0.3); this.mood = 0.55 * Math.sin((this.pas - 1 + this.mesure / P) * 2.0944); this.moodT = Math.max(this.moodT, 0.05);
    }
    // L'oreille : tes gestes pour rien le mettent en garde ; ton silence le découvre
    if (don === 'tadeusz') {
      this.bruit = Math.max(0, this.bruit - dt * 0.7); this.calmeT = this.bruit > 0.25 ? 0 : this.calmeT + dt;
      if (this.bruit > 1.6 && this.gap < foe.reach + 1.2 && him.sword.grip > 0.6 && !him.plan && !(him.baisse > 0)) { this.bruit = 0.6; this.emit('don', { id: this.base.id, don, entend: true }); this.attack('fente', 0.8, 0); him.fake = false; return; }
      if (this.calmeT > 0.5) this.ouvT -= dt * (0.75 - 0.5 * this.feu); else if (this.bruit > 0.5) this.ouvT += dt * 0.6;
    }
    // Le chef de train : les roues crissent, le wagon cogne, et il part avec la secousse
    if (don === 'silas') {
      this.rail -= dt; if (this.rail <= 0.5 && !this.crisse) { this.crisse = true; this.emit('don', { id: this.base.id, don, crisse: true }); }
      if (this.rail <= 0) { this.rail = this.voie(); this.crisse = false; this.emit('don', { id: this.base.id, don, secousse: true });
        if (!(him.baisse > 0) && !him.plan && him.sword.grip > 0.55 && me.state !== 'lunge' && this.assauts < 3 + Math.round(3 * this.rude) && this.gap < foe.reach + 1.9) { this.attack(this.gap > foe.reach + 0.75 ? 'fleche' : 'fente', 0.66, 0); him.fake = false; this.elan = 0.86; this.longue = 1.25; return; } }
      this.next = Math.max(this.next, 0.3);
    }
    if (don === 'pirate') { const r = this.houle; this.next += dt * (r > 0.3 ? 0.55 : r < -0.3 ? -0.7 : 0); }
    const pret = !(him.baisse > 0) && !him.plan && him.sword.grip > 0.55 && me.state !== 'lunge' && this.assauts < 3 + Math.round(3 * this.rude);
    // La patineuse : elle s'éloigne d'un long trait, prend son élan, et arrive de plus loin que tout le monde. Parfois elle freine net, juste devant toi
    if (don === 'oksana') {
      const g = this.glace, v0 = him.v, fin = him.z > 4.7, dit = (k) => this.emit('don', { id: this.base.id, don, [k]: true }), va = (p, x) => Object.assign(g, { p, t: 0 }, x); g.t += dt; this.next = Math.max(this.next, 0.3);
      // Elle recule d'un long trait courbe, laisse mourir sa vitesse, puis revient en poussant sur ses lames
      if (g.p === 'pose' && g.t > g.dur && pret) { va('recule', { dur: 0.75 + 0.5 * this.rng() }); if (!fin) dit('pousse'); }
      else if (g.p === 'recule' && pret && this.gap > foe.reach + 0.35 && (this.gap > foe.reach + 1.9 || g.t > g.dur + 0.7 || g.t > g.dur && this.gap > foe.reach + 1.3 || fin && g.t > 0.7)) { va('elan', { feinte: this.chance(0.3) }); dit('elan'); }
      else if (g.p === 'elan') {
        const lance = him.v < -1.9 || g.t > 0.75;
        if (me.state === 'lunge' || him.baisse > 0) va('pose', { dur: 0.5 });
        else if (g.feinte && lance && this.gap < foe.reach + 1) { va('pose', { dur: 0.6 + 0.4 * this.rng() }); g.sec = 1; dit('freine'); }
        else if (!g.feinte && lance && this.gap < foe.reach + 1.35) { va('pose', { dur: 0.45 + 0.35 * this.rng() }); this.lance = clamp(-v0 - 1.4, 0.4, 2); this.attack(this.rng() < 0.5 ? 'fleche' : 'fente', 0.86, 0); him.fake = false; this.patin = true; g.a = 0; return; }
        else if (g.t > 2.6) va('pose', { dur: 0.3 });
      }
      super.think(dt); if (him.state !== 'guard' || him.baisse > 0 || !pret && me.state !== 'lunge') { if (!(him.plan)) him.v = v0 + clamp(him.v - v0, -7 * dt, 7 * dt); g.a = 0; this.glisse += (0 - this.glisse) * Math.min(1, dt * 5); return; }
      // La vitesse ne saute jamais : elle naît et meurt comme sur la glace. Seul le coup de frein est sec
      if (g.p !== 'pose') g.sec = 0; const but = g.p === 'recule' ? 2.5 * clamp((5.3 - him.z) / 1.4, 0, 1) : g.p === 'elan' ? -3.7 : -0.3 * clamp((this.gap - foe.reach - 0.5) * 2, -1, 1), w = g.sec ? 9 : g.p === 'pose' ? 3.6 : g.p === 'elan' ? 4.4 : 5.2;
      g.a = (g.a || 0) + ((but - v0) * w * w - 2 * w * (g.a || 0)) * dt; him.v = v0 + g.a * dt; this.glisse += (clamp(-him.v / 3.4, -1, 1) - this.glisse) * Math.min(1, dt * 7); return;
    }
    // Le vieux sage : immobile. La pluie se fige, le silence dure ce qu'il dure, et il part avec la première goutte qui retombe
    if (don === 'hojin') {
      this.next = Math.max(this.next, 0.3); this.mood = 0; this.moodT = Math.max(this.moodT, 0.3);
      if (this.suspens > 0) { him.v = 0; if (me.state === 'lunge' || him.baisse > 0) { this.pleut(); return super.think(dt); } if ((this.suspens -= dt) <= 0) { this.pleut(); if (this.gap < foe.reach + 1.7) { this.attack(this.gap > foe.reach + 0.8 ? 'fleche' : 'fente', 0.62, 0); him.fake = false; } return; } if (this.gap < foe.reach + 1.7) return; this.pleut(); return; }
      if (pret && (this.goutte -= dt) <= 0 && this.gap < foe.reach + 1.1) { this.suspens = 0.42 + 1.05 * this.rng(); this.goutte = 0.9 + 1.7 * this.rng(); this.emit('don', { id: this.base.id, don, suspend: true }); return; }
    }
    // La marionnettiste : l'ombre arme d'abord, du vrai côté. Elle, elle pend au bout de ses fils jusqu'au dernier moment
    if (don === 'lucrece') {
      if (this.fil > 0) { him.v *= 0.9; if (me.state === 'lunge' || him.baisse > 0) { this.fil = 0; return super.think(dt); } if ((this.fil -= dt) <= 0) { this.fil = 0; if (this.gap < foe.reach + 1.9) { this.tendu = true; this.attack(this.filK, this.filK === 'fleche' ? 0.8 : 0.52, this.filL); this.tendu = false; } } return; }
    }
    // Le gardien : dans le noir il avance. Quand le faisceau te prend de face, il est déjà là
    if (don === 'gaspard') {
      const f = (this.tours * 2) % 1, jet = 0.955; this.next = Math.max(this.next, 0.3); if (f < 0.5) this.passeF = false;
      if (f > jet - 0.09 && !this.passeF) { this.passeF = true; if (pret && this.gap < foe.reach + 1.6 && this.chance(0.72 + 0.2 * this.feu)) { this.attack(this.gap > foe.reach + 0.75 ? 'fleche' : 'fente', 0.72, 0); this.elan = 0.95; this.longue = 1.15; return; } }
      this.mood = f < 0.4 ? 0.5 : -0.35; this.moodT = Math.max(this.moodT, 0.05);
    }
    super.think(dt);
    if (him.state !== 'guard') this.lueur = false;
    else if (don === 'chevalier' && this.gap > foe.reach - 0.1) him.v = Math.min(him.v, -0.42);
  }
  pleut() { this.suspens = 0; this.emit('don', { id: this.base.id, don: this.don, pleut: true }); }
  attack(kind = 'fente', k = 1, line = 0, chain = null) {
    const { don, him } = this;
    if (don === 'lucrece' && !this.calm && !this.tendu && kind !== 'suite' && kind !== 'riposte' && !this.lecon.pare) {
      if (this.chance(0.36)) { super.attack(kind === 'fleche' ? 'fente' : kind, 0.95, line, 0); Object.assign(him, { fake: true, trick: false }); this.emit('don', { id: this.base.id, don, pantin: true }); return; }
      this.fil = Math.max(0.26, 0.5 - 0.07 * this.rude); this.filL = this.chance(0.5) ? 1 : -1; this.filK = kind; this.emit('don', { id: this.base.id, don, fils: this.filL }); return;
    } this.calmes = (this.calmes || 0) + 1;
    if (don === 'mousquetaire' && kind === 'riposte') { super.attack(kind, k, line, this.rng() < 0.45 ? 2 : 1); return; }
    if (don === 'pharaonne' && !this.calm) {
      if (kind === 'suite') { this.double = 2; const l = -him.line; super.attack('suite', 0.62, l, 0); Object.assign(him, { fake: false, trick: false }); this.emit('don', { id: this.base.id, don, deux: true }); return; }
      this.double = 1; super.attack(kind === 'fleche' ? 'fente' : kind, 1.12 * k, line, 1); Object.assign(him, { fake: false, trick: false, chain: 1 }); return;
    }
    // La marée : toujours trois vagues, chacune plus vive que la précédente
    if (don === 'neree' && !this.calm && !this.lecon.riposte) {
      const n = this.vague = kind === 'suite' ? Math.min(3, this.vague + 1) : 1, l = n > 1 ? -him.line : line; super.attack(n > 1 ? 'suite' : kind, k * [1.4, 1.24, 1.08][n - 1], l, n < 3 ? 1 : 0);
      Object.assign(him, { fake: false, trick: false, chain: n < 3 ? 1 : 0, tempo: 0 }); this.elan = [1.42, 1.25, 1.08][n - 1]; this.longue = n === 3 ? 1.3 : 1; this.emit('don', { id: this.base.id, don, flot: n }); return;
    }
    // Le fer rouge : plus sa lame est chaude, plus elle va vite. Blanche, elle ne s'arrête plus
    if (don === 'brunhalde' && !this.calm) {
      const c = this.chaud; this.blanc = c >= 3 && kind !== 'suite'; super.attack(kind, k * (this.blanc ? 1.45 : 1.18 - 0.09 * c), line, this.blanc ? 0 : chain); this.elan = this.blanc ? 1.25 : 1.26 - 0.08 * c;
      if (this.blanc) { Object.assign(him, { fake: false, trick: false, chain: 0, tempo: 0 }); this.emit('don', { id: this.base.id, don, blanc: true }); } return;
    }
    super.attack(kind, k, line, chain); this.flou = false; this.retenue = 0; if (this.tendu) him.fake = false;
    // La pirouette : les grimaces ne comptent pas. Quand il tourne, c'est vrai, et on ne sait de quel côté qu'à la sortie du tour
    if (don === 'zephyrin' && !this.calm && !him.fake && !this.lecon.pare && kind !== 'suite' && kind !== 'riposte') { this.flou = true; this.faux = 0; this.tourne = 0.001; him.dur = Math.max(him.dur * 1.3, 0.46); him.trick = false; this.emit('don', { id: this.base.id, don, vrille: true }); }
    // Contretemps : le bras reste en l'air, le temps d'un souffle ou de deux, puis part d'un coup
    if (don === 'kai' && !this.calm && !him.fake && kind !== 'suite') { this.retenue = [0, 0.16, 0.34, 0.6][Math.floor(this.rng() * 4)]; this.tenue = false; if (this.retenue) him.trick = false; }
    // Le reflet : elle arme d'un côté, l'éclat passe, et c'est l'autre. Le côté montré n'est jamais annoncé comme vrai
    if (don === 'ysolde' && !this.calm && !him.fake && !this.lecon.pare && kind !== 'suite') { this.faux = this.chance(0.72) ? this.chance(0.3) ? 2 : 1 : 0; this.flou = true; if (this.faux) { him.trick = false; him.dur *= 1.12 + 0.2 * (this.faux - 1); } }
    if (don === 'venitienne' && kind === 'fente' && !this.calm) { him.fake = this.ruses > 0; if (this.ruses-- <= 0) this.ruses = this.tirage(); if (him.fake) him.trick = false; }
  }
  stepHim(dt) {
    const { him } = this, f = him.fake;
    if (him.state === 'prep' && this.retenue > 0 && him.t > him.dur * 0.62 && this.me.state !== 'lunge') { if (!this.tenue) { this.tenue = true; this.emit('don', { id: this.base.id, don: this.don, retient: true }); } him.t -= dt; if ((this.retenue -= dt) <= 0) { him.t = Math.max(him.t, him.dur * 0.86); this.vif = true; this.emit('don', { id: this.base.id, don: this.don, part: true }); } }
    if (this.flou) { if (him.state !== 'prep') this.flou = false; else if (him.t > him.dur * (this.faux > 1 ? 0.3 : 0.56)) { if (this.faux) { this.faux--; him.line = -him.line; him.want = him.line * 0.75; him.fast = true; him.dip = 0.7; } if (!this.faux) { this.flou = false; this.emit('don', { id: this.base.id, don: this.don, eclat: him.line }); } else this.emit('don', { id: this.base.id, don: this.don, reflet: him.line }); } }
    if (this.patin && him.state === 'prep' && this.me.state !== 'lunge' && this.gap > this.foe.reach + 0.3) { him.z -= this.lance * dt; this.lance *= Math.exp(-1.6 * dt); }      // elle arme sans cesser de glisser
    const etait = him.state, vide = him.vide;
    super.stepHim(dt); if (this.elan && him.state !== 'prep') { if (him.state === 'lunge') { him.dur *= this.elan; if (this.vague || this.blanc) Object.assign(him, { trick: false, vite: 0 }); if (this.blanc || this.vague && this.vague < 3) him.voit = false; } this.elan = 0; }
    if (etait === 'lunge' && him.state === 'recover') { if (this.blanc) { him.dur *= 1.5; this.refroidit(); } else if (this.vague) him.dur *= vide ? 1.3 : 1; else if (this.longue > 1) him.dur *= this.longue; this.longue = 1; }
    if (this.patin && him.state !== 'prep') { if (him.state === 'lunge') { him.dur *= 1.12; him.budget = Math.max(him.budget, 2); this.derape = true; } this.patin = false; }
    if (this.derape && him.state !== 'lunge') { if (him.state === 'recover') { him.dur *= vide || him.vide ? 1.6 : 1.1; this.emit('don', { id: this.base.id, don: this.don, freine: true }); } this.derape = false; }
    if (['guard', 'recover'].includes(him.state)) { if (this.blanc && him.state === 'guard') this.blanc = false; this.vague = 0; }
    if (this.vif && him.state !== 'prep') { if (him.state === 'lunge') him.dur *= this.don === 'kai' ? 0.8 : 0.66; this.vif = false; }
    if (this.don === 'venitienne' && f && !him.fake && him.state === 'guard') this.next = 0.06 + 0.16 * this.rng();
    if (this.nuit && this.noirT <= 0 && !['prep', 'lunge'].includes(him.state)) this.jour();
    if (this.double && ['guard', 'recover'].includes(him.state)) this.double = 0;
  }
  refroidit() { this.blanc = false; this.chaud = 0; this.emit('don', { id: this.base.id, don: this.don, chaud: 0 }); }
  pose() { this.fixe = 0; this.danse = undefined; }
  jour() { this.nuit = false; this.emit('don', { id: this.base.id, don: this.don, nuit: false }); }
  parried() {
    const un = this.double === 1, { him, me } = this;
    // La lame blanche, parée : tu tiens debout, mais elle te repousse et revient aussitôt
    if (this.blanc && !(this.agite && !him.lu)) { super.parried(); this.blanc = false; this.go(him, 'parried', 0.3, { ouvert: false, chain: 1 }); him.tenu = true; Object.assign(me, { hot: 0, bonus: '' }); me.z = Math.max(-PISTE + 0.3, me.z - 0.35); this.emit('don', { id: this.base.id, don: this.don, brule: true }); return; }
    const n = this.stats.parades; super.parried(); const pare = this.stats.parades > n;
    if (pare && this.vague && this.vague < 3) { this.go(him, 'parried', 0.32, { ouvert: false, chain: 1 }); Object.assign(me, { hot: 0, bonus: '' }); }
    else if (pare && !him.tenu && this.longue > 1) { him.dur *= this.longue; this.longue = 1; }
    if (pare && this.don === 'brunhalde' && this.chaud < 3 && !this.calm) { this.chaud++; this.emit('don', { id: this.base.id, don: this.don, chaud: this.chaud }); }
    if (un) { Object.assign(him, { dur: 0.36, chain: 1 }); Object.assign(me, { hot: 0, bonus: '' }); }      // la seconde arrive déjà
  }
  step(dt) {
    this.age = (this.age || 0) + dt;
    if (this.don === 'pirate' && !this.over) {
      this.horloge = (this.horloge || 0) + dt; const { me, him } = this, r = this.houle; this.foe.guard = (this.garde0 ??= this.base.id === 'pirate' ? this.base.guard : this.foe.guard) * (1 - 0.22 * r);
      if (!this.bind && !this.calm) { if (me.state !== 'lunge') me.z = clamp(me.z + r * 0.36 * dt, Math.min(me.z, -PISTE + 0.4), Math.max(me.z, him.z - NEAR - 0.2)); if (him.state !== 'lunge' && me.state !== 'lunge') him.z = clamp(him.z + r * 0.16 * dt, me.z + NEAR, Math.max(him.z, PISTE - 0.6)); }
    } else this.garde0 = undefined;
    if (this.tourne) { this.tourne = Math.min(1, this.tourne + dt / 0.36); if (this.tourne >= 1) this.tourne = 0; }
    if (this.don === 'gaspard') { const a = this.tours; this.tours += dt / (5.6 - 0.45 * Math.min(2.4, this.rude)); if (Math.floor(a * 2 + 0.03) !== Math.floor(this.tours * 2 + 0.03)) this.emit('don', { id: this.base.id, don: this.don, eblouit: true }); }
    super.step(dt); if (this.over && this.suspens > 0) this.pleut(); if (this.over && this.nuit) this.jour(); if (this.over && this.fixe > 0) this.pose();
  }
  /** Une légende ne se laisse pas noyer : plus tu martèles, mieux elle t'attend. L'androïde, elle, compte tes bottes : la même, encore, et sa garde est déjà faite ; une neuve la surprend. */
  plan(again = false, early = false) {
    if (again || this.calm) return super.plan(again, early);
    const { me, foe } = this, w = this.coups = (this.coups || []).filter((t) => this.age - t < 2.6), k = Math.max(0, w.length - 1), e = { ...foe, guard: Math.min(1.5, foe.guard * (1 + 0.22 * k)), stop: foe.stop * 0.5 ** k, counter: Math.min(1.6, foe.counter * (1 + 0.3 * k)) }; w.push(this.age);
    if (this.don === 'astronaute') { const sig = `${me.kind}|${me.line}`, n = this.mem2.filter((s) => s === sig).length; this.mem2.push(sig); if (this.mem2.length > 6) this.mem2.shift(); e.guard = n ? Math.min(1.5, e.guard * (1 + 0.3 * n)) : e.guard * 0.8; if (n > 1) { e.slip = 0.35; this.emit('don', { id: this.base.id, don: this.don, connu: n }); } }
    if (this.don === 'champion' && this.fixe > 0) Object.assign(e, { guard: e.guard * 0.5, slip: 0 });      // pris sur la préparation : la vraie réponse à un changement de rythme
    if (this.don === 'cowboy' && this.time < 1.6) Object.assign(e, { guard: Math.min(1.5, e.guard * 1.45), counter: Math.min(1.6, e.counter * 1.25) });      // les nerfs du duel : se jeter au signal, elle n'attend que ça
    this.foe = e; super.plan(again, early); this.foe = foe;
  }
  touch(...a) { if (this.nuit) this.jour(); super.touch(...a); this.prise = this.time < 1.5 && this.hits.some((h) => !h.who); }
}
