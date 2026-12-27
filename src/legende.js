// Les Légendes ne changent rien à tes gestes. Elles ont chacune une idée à elles, qui se voit venir et se comprend.
import { Duel, NEAR, PISTE } from './duel.js';
import { BOSS } from './boss.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** L'Ombre emprunte la manière d'un autre, et rien d'autre : ni son nom, ni son visage. */
const manieres = BOSS.filter((f) => f.id !== 'ombre');
const ia = (f) => { const { look, id, monde, name, court, titre, etoiles, style, don, tip, win, lose, light, land, ...b } = f; return b; };

export class BossDuel extends Duel {
  /** foe.mise : ce que tes qualités changent à un adversaire (utile à qui change d'escrime en route) ; foe.houle : le roulis du pont. */
  enGarde() {
    this.base ||= this.foe; let don = this.base.id;
    if (don === 'ombre') { const l = manieres.filter((f) => f !== this.maitre), m = this.maitre = l[Math.floor(this.rng() * l.length)]; don = m.id; const b = (this.base.mise || ((f) => f))({ ...ia(m), window: 0.8 }); this.foe = { ...this.base, ...b, tell: Math.min(0.36, b.tell * 0.9), guard: Math.max(b.guard, 0.94), counter: Math.max(b.counter, 0.88), react: Math.min(b.react, 0.16), recover: 0.7, stop: 0.08 }; }
    this.don = don; const f = this.don === this.base.id ? this.base : this.foe, [a, b] = this.score, e = { ...f };
    if (don === 'gladiatrice' && a) Object.assign(e, { fer: f.fer.map((v) => v * (1 + 0.13 * a)), solid: f.solid * (1 + 0.12 * a), lien: Math.min(0.95, f.lien + 0.05 * a) });
    this.rage = don === 'viking' && a > b; if (this.rage) Object.assign(e, { tempo: f.tempo.map((v) => v * 0.6), tell: f.tell * 0.9, guard: f.guard * 0.84, nerve: 1 });
    this.foe = e; super.enGarde(); Object.assign(this, { tire0: false, vif: false, lueur: false, noirT: 0, nuit: false, calmes: 0, double: 0, ruses: this.tirage(), danse: undefined, fixe: 0, mem2: this.mem2 || [] });
    this.emit('don', { id: this.base.id, don, debut: true, maitre: this.maitre, rage: this.rage, cran: don === 'gladiatrice' ? a : 0 });
  }
  tirage() { return [0, 1, 1, 2][Math.floor(this.rng() * 4)]; }
  get houle() { return this.don === 'pirate' ? this.base.houle ? this.base.houle() : Math.sin((this.horloge = (this.horloge || 0)) * 0.55) : 0; }
  /** Après la première des deux attaques jumelles, ce n'est pas encore à toi. */
  get open() { return super.open && !(this.double === 1); }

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
    if (don === 'pirate') { const r = this.houle; this.next += dt * (r > 0.3 ? 0.55 : r < -0.3 ? -0.7 : 0); }
    super.think(dt);
    if (him.state !== 'guard') this.lueur = false;
    else if (don === 'chevalier' && this.gap > foe.reach - 0.1) him.v = Math.min(him.v, -0.42);
  }
  attack(kind = 'fente', k = 1, line = 0, chain = null) {
    const { don, him } = this; this.calmes = (this.calmes || 0) + 1;
    if (don === 'mousquetaire' && kind === 'riposte') { super.attack(kind, k, line, this.rng() < 0.45 ? 2 : 1); return; }
    if (don === 'pharaonne' && !this.calm) {
      if (kind === 'suite') { this.double = 2; const l = -him.line; super.attack('suite', 0.62, l, 0); Object.assign(him, { fake: false, trick: false }); this.emit('don', { id: this.base.id, don, deux: true }); return; }
      this.double = 1; super.attack(kind === 'fleche' ? 'fente' : kind, 1.12 * k, line, 1); Object.assign(him, { fake: false, trick: false, chain: 1 }); return;
    }
    super.attack(kind, k, line, chain);
    if (don === 'venitienne' && kind === 'fente' && !this.calm) { him.fake = this.ruses > 0; if (this.ruses-- <= 0) this.ruses = this.tirage(); if (him.fake) him.trick = false; }
  }
  stepHim(dt) {
    const { him } = this, f = him.fake; super.stepHim(dt); if (this.vif && him.state !== 'prep') { if (him.state === 'lunge') him.dur *= 0.66; this.vif = false; }
    if (this.don === 'venitienne' && f && !him.fake && him.state === 'guard') this.next = 0.06 + 0.16 * this.rng();
    if (this.nuit && this.noirT <= 0 && !['prep', 'lunge'].includes(him.state)) this.jour();
    if (this.double && ['guard', 'recover'].includes(him.state)) this.double = 0;
  }
  pose() { this.fixe = 0; this.danse = undefined; }
  jour() { this.nuit = false; this.emit('don', { id: this.base.id, don: this.don, nuit: false }); }
  parried() {
    const un = this.double === 1, { him, me } = this; super.parried();
    if (un) { Object.assign(him, { dur: 0.36, chain: 1 }); Object.assign(me, { hot: 0, bonus: '' }); }      // la seconde arrive déjà
  }
  step(dt) {
    this.age = (this.age || 0) + dt;
    if (this.don === 'pirate' && !this.over) {
      this.horloge = (this.horloge || 0) + dt; const { me, him } = this, r = this.houle; this.foe.guard = (this.garde0 ??= this.base.id === 'pirate' ? this.base.guard : this.foe.guard) * (1 - 0.22 * r);
      if (!this.bind && !this.calm) { if (me.state !== 'lunge') me.z = clamp(me.z + r * 0.36 * dt, Math.min(me.z, -PISTE + 0.4), Math.max(me.z, him.z - NEAR - 0.2)); if (him.state !== 'lunge' && me.state !== 'lunge') him.z = clamp(him.z + r * 0.16 * dt, me.z + NEAR, Math.max(him.z, PISTE - 0.6)); }
    } else this.garde0 = undefined;
    super.step(dt); if (this.over && this.nuit) this.jour(); if (this.over && this.fixe > 0) this.pose();
  }
  /** Une légende ne se laisse pas noyer : plus tu martèles, mieux elle t'attend. L'androïde, elle, compte tes bottes : la même, encore, et sa garde est déjà faite ; une neuve la surprend. */
  plan(again = false, early = false) {
    if (again || this.calm) return super.plan(again, early);
    const { me, foe } = this, w = this.coups = (this.coups || []).filter((t) => this.age - t < 2.6), k = Math.max(0, w.length - 1), e = { ...foe, guard: Math.min(1.5, foe.guard * (1 + 0.22 * k)), stop: foe.stop * 0.5 ** k, counter: Math.min(1.6, foe.counter * (1 + 0.3 * k)) }; w.push(this.age);
    if (this.don === 'astronaute') { const sig = `${me.kind}|${me.line}|${me.gy}`, n = this.mem2.filter((s) => s === sig).length; this.mem2.push(sig); if (this.mem2.length > 6) this.mem2.shift(); e.guard = n ? Math.min(1.5, e.guard * (1 + 0.3 * n)) : e.guard * 0.8; if (n > 1) { e.slip = 0.35; this.emit('don', { id: this.base.id, don: this.don, connu: n }); } }
    if (this.don === 'champion' && this.fixe > 0) Object.assign(e, { guard: e.guard * 0.5, slip: 0 });      // pris sur la préparation : la vraie réponse à un changement de rythme
    if (this.don === 'cowboy' && this.time < 1.6) Object.assign(e, { guard: Math.min(1.5, e.guard * 1.45), counter: Math.min(1.6, e.counter * 1.25) });      // les nerfs du duel : se jeter au signal, elle n'attend que ça
    this.foe = e; super.plan(again, early); this.foe = foe;
  }
  touch(...a) { if (this.nuit) this.jour(); super.touch(...a); this.prise = this.time < 1.5 && this.hits.some((h) => !h.who); }
}
