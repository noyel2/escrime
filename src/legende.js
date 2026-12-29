// Les Légendes ne changent rien à tes gestes. Elles ont chacune une idée à elles, qui se voit venir et se comprend.
import { Duel, NEAR, PISTE, REACH } from './duel.js';
import { DAGUE, add, closest, unit } from './steel.js';
import { BOSS } from './boss.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), vers = (v, a, d) => v + clamp(a - v, -d, d), entre = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), cap = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
/** L'Ombre emprunte la manière d'un autre, et rien d'autre : ni son nom, ni son visage. */
const manieres = BOSS.filter((f) => !['ombre', 'hojin', 'lucrece', 'gaspard', 'torvald', 'leila', 'aldric', 'mei', 'triana', 'manoa', 'edmund', 'seraphine', 'jumelles', 'devika', 'kassandra', 'goro'].includes(f.id));      // la pluie, la toile, le phare et les grandes armes ne se prêtent pas
const ia = (f) => { const { look, id, monde, name, court, titre, etoiles, style, don, tip, win, lose, light, land, gaucher, ...b } = f; return b; };

/** Ceux qui ne tiennent pas une épée : hache, sabre courbe, espadon, lance. */
const ARMES = ['torvald', 'leila', 'aldric', 'mei', 'manoa', 'seraphine', 'goro', 'devika'], LOURD = ['haut', 'fauche'];
/** Jusqu'où la cavalière tourne autour de toi, en radians. */
export const RONDE = 0.4;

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
    this.foe = e; super.enGarde(); this.mainsS = []; this.long0 = undefined; Object.assign(this, { tire0: false, vif: false, lueur: false, noirT: 0, nuit: false, calmes: 0, double: 0, ruses: this.tirage(), danse: undefined, fixe: 0, mem2: this.mem2 || [], mesure: 0, pas: 0, passe: false, bruit: 0, calmeT: 0, retenue: 0, faux: 0, flou: false, elan: 0, vague: 0, chaud: 0, blanc: false, rail: this.voie(), crisse: false, tourne: 0, saut: 0, longue: 1, glace: { p: 'recule', t: 0, dur: 0.8 + 0.4 * this.rng(), a: 0 }, glisse: 0, goutte: 1 + 1.2 * this.rng(), suspens: 0, fil: 0, filL: 1, filK: 'fente', filF: false, tours: this.tours ?? 0.3, passeF: false, vagues: 3, ligne: 0, cote: this.cote || (this.rng() < 0.5 ? 1 : -1), coteT: 1.2, theta: this.theta || 0, thetaV: 0, volteS: 1, egide: don === 'aldric' ? 1 : 0, egideT: 0, prie: 0, dagueT: 0, piege: false, prisT: 0, nue: false, aRanger: false, range: 0, pied: 1, travers: 0, bout: null, croc: 0, recul: 0, shiko: 0, colere: false, ronde: { p: 'serre', t: 0, dur: 1.1 + this.rng(), n: 0 }, coup2: false, coutel: false, echange: 0, echangeD: 0, releve: false, relais: false, arrive: 0, echT: 0.35 + 1.1 * this.rng() }); this.qui ??= 0; this.him.gaucher = don === 'jumelles' ? !!this.qui : !!this.base.gaucher;
    // Le terrain gagné reste gagné : chaque point qu'il marque rapproche la remise en garde du bord ; chaque point que tu marques t'en éloigne
    if (don === 'goro') { const [x, y] = this.pts || [0, 0]; this.terrain = a + b ? clamp((this.terrain || 0) + (b > y ? 1.1 : 0) - (a > x ? 1.1 : 0), 0, 3.3) : 0; this.pts = [a, b]; for (const p of [this.me, this.him]) { p.z -= this.terrain; for (const q of [p.sword.h, p.sword.t]) q[2] -= this.terrain; } for (const c of this.bodies) { c.sh[2] -= this.terrain; for (const q of c.parts) { q[1][2] -= this.terrain; q[2][2] -= this.terrain; } } } this.him.plante = null;
    this.emit('don', { id: this.base.id, don, debut: true, maitre: this.maitre, rage: this.rage, cran: don === 'gladiatrice' ? a : 0 });
  }
  tirage() { return [0, 1, 1, 2][Math.floor(this.rng() * 4)]; }
  /** Le temps qui sépare deux secousses de la voie. */
  voie() { return (1.5 + 1.7 * this.rng()) * (1 - 0.1 * Math.min(2.4, this.rude || 0)); }
  /** La lame blanche ne se pare pas : le geste montré est l'esquive. */
  get charge() { return super.charge || this.him.coupe === 'heurt' && ['prep', 'lunge'].includes(this.him.state) || this.him.coupe === 'haut' && ['prep', 'lunge'].includes(this.him.state) || this.blanc && ['prep', 'lunge'].includes(this.him.state); }
  /** La lance fauche tout autour d'elle : reculer ne suffit pas, il faut entrer. */
  get dedans() { return this.him.coupe === 'fauche' && ['prep', 'lunge'].includes(this.him.state); }
  /** Une lame lourde se moque de ta garde : même du bon côté, le geste compte. */
  get sure() { return super.sure && !LOURD.includes(this.him.coupe) && this.him.coupe !== 'heurt'; }
  /** Le tour complet de l'acrobate, de 0 à 1 ; et son salto. */
  get vrille() { return this.tourne; }
  /** Ceux qui attendent leur moment ne partent jamais pour rien. */
  /** Sa coupe change de côté : le fer a tout un tour à faire. */
  repart() { const { him } = this; return him.dur * (him.coupe ? 0.24 : 0.3); }
  /** Sa dague s'écarte : c'est là, et là seulement, qu'elle laisse passer. */
  get ecarte() { return this.don === 'triana' && !this.over && (this.him.baisse > 0 || this.him.state === 'parried' && !this.him.tenu && !(this.dagueT > 0) && !(this.vague && this.vague < this.vagues) || this.him.state === 'recover' && !this.him.tenu); }
  /** La faux tire ta lame : les fers ne se heurtent plus, ils se tiennent. */
  get balaie() { return !!this.bind?.croc || super.balaie; }
  get avalider() { return super.avalider && !this.piege; }
  /** Bouclier fermé, fouet qui tourne : là, attendre est la bonne idée. */
  get lasse() { return super.lasse * (['kassandra', 'devika'].includes(this.don) ? 0.25 : 1); }
  get patiente() { return ['silas', 'oksana', 'hojin', 'gaspard', 'torvald', 'leila', 'aldric', 'triana', 'manoa', 'edmund', 'seraphine', 'jumelles', 'devika', 'kassandra', 'goro'].includes(this.don); }
  /** Le bouclier est-il devant elle ? Il ne s'écarte que pour frapper, ou quand un coup l'a emporté. */
  get couvert() { const { him } = this; return this.don !== 'kassandra' || this.calm || this.over ? this.don === 'kassandra' && !this.over && !this.calm : !(['parried', 'recover'].includes(him.state) && !him.tenu) && !(him.state === 'lunge' && !him.coupe && him.t > him.dur * 0.15); }
  /** Sans le point, une attaque simple ne passe pas : l'autre jumelle prévient, la massue barre tout. Bien lue, elle passe. */
  get prevue() { const { me, him } = this; return super.prevue || ['jumelles', 'goro'].includes(this.don) && !this.calm && !this.lis && me.state === 'lunge' && !this.tour && !me.sur && him.state !== 'lunge'; }
  /** Le fouet tourne au-dessus d'elle : rien n'entre. */
  get siffle() { return this.don === 'devika' && !this.calm && !this.bind && !this.over && this.him.state === 'guard' && !(this.him.baisse > 0); }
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
  get open() { return super.open && !(this.dagueT > 0) && !(this.double === 1) && !(this.vague > 0 && this.vague < this.vagues && this.him.state === 'parried'); }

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
    // Le paladin : sans son armure de lumière, il recule, plante son épée et prie. C'est là qu'il faut le prendre
    if (don === 'aldric') {
      if (this.prie === 2) { him.v *= 0.9; super.think(dt); if (!(him.baisse > 0)) { this.prie = 0; him.plante = null; if (me.state !== 'lunge') { this.egide = 1; this.emit('don', { id: this.base.id, don, egide: true }); } else this.egideT = 2; } return; }
      if (this.prie === 1) { him.v = clamp(him.v + 9 * dt, -3, 2.2); this.next = Math.max(this.next, 0.4); if (me.state === 'lunge') { this.prie = 0; this.egideT = 1; return super.think(dt); } if ((this.prieT -= dt) <= 0 || him.z > 5.6) { this.prie = 2; him.baisse = Math.max(0.8, 1.75 - 0.6 * this.rude); him.plante = [0, 0.03, him.z - 0.52]; this.emit('baisse', {}); this.emit('don', { id: this.base.id, don, prie: true }); } return; }
      if (this.egideT <= 0 && !this.egide && pret) { this.prie = 1; this.prieT = 0.5; return; }
    }
    // Le gentleman : il se promène, la main sur sa canne. La lame ne se montre que pour frapper, et ne se laisse prendre que pendant qu'il la range
    if (don === 'edmund') {
      this.ouvT = 9; this.assauts = 0;
      if (this.aRanger) { this.aRanger = false; this.range = him.baisse = clamp(1.45 - 0.32 * this.rude, 0.74, 1.3); him.v = 0.9; this.next = Math.max(this.next, 0.5); this.emit('baisse', {}); this.emit('don', { id: this.base.id, don, range: this.range }); return; }
      if (this.range) { if (him.baisse > 0) return super.think(dt); this.range = 0; this.nue = false; this.pied = 0; this.emit('don', { id: this.base.id, don, clic: true }); }
      this.mood = 0.5 * Math.sin(this.age * 1.1) + 0.15; this.moodT = Math.max(this.moodT, 0.05);
      const v0 = him.v; super.think(dt); if (him.state === 'guard' && me.state !== 'lunge') him.v = clamp(vers(v0, him.v, 5 * dt), -1.15, 1); return;
    }
    // La moissonneuse : elle ouvre rarement d'elle-même ; c'est en te dégageant que tu la découvres
    if (don === 'seraphine') this.mood = 0.3 * Math.sin(this.age * 1.3) + 0.12;
    // Le fouet tourne : rien n'entre. Puis il claque au sol et retombe, et elle le ramène : c'est là. Deux ou trois fois, puis il repart
    if (don === 'devika') {
      const w = this.ronde; this.ouvT = 9; if (him.baisse > 0) return super.think(dt); w.t += dt;
      if (w.p === 'large') {
        him.v = vers(him.v, this.gap > REACH + 0.05 ? -1.5 : 0, 12 * dt); if (me.state === 'lunge' || him.plan) return; this.next = Math.max(this.next, 0.3); if (w.n > 0 && w.t >= w.dur - 0.17 && w.t - dt < w.dur - 0.17 && this.gap < REACH + 1.4) this.emit('don', { id: this.base.id, don, sol: true });      // le fouet claque au sol : elle va s'ouvrir
        if (w.t >= w.dur) { if (w.n > 0) { w.n--; w.t = 0; w.dur = clamp(0.62 - 0.07 * this.rude, 0.4, 0.6); if (this.gap < REACH + 1.3) { him.baisse = clamp(0.98 - 0.17 * this.rude, 0.56, 0.9); this.emit('baisse', {}); this.emit('don', { id: this.base.id, don, entre: true }); } } else { Object.assign(w, { p: 'serre', t: 0, dur: 1.1 + 1.2 * this.rng() + 0.4 * this.rude }); this.assauts = 0; this.emit('don', { id: this.base.id, don, serre: true }); if (this.gap < foe.reach + 0.9 && this.chance(0.45 + 0.3 * this.feu)) { this.attack('fente', 0.92, 0); return; } this.next = 0.25 + 0.4 * this.rng(); } }
        return;
      }
      if (pret && (w.t >= w.dur || this.assauts >= 3 + Math.round(3 * this.rude)) && this.gap < REACH + 1.2 || this.assauts >= 3 + Math.round(3 * this.rude) && this.gap < REACH + 1) { Object.assign(w, { p: 'large', t: 0, dur: 0.6, n: this.chance(0.5) ? 3 : 2 }); this.emit('don', { id: this.base.id, don, large: true }); return; }
      if (this.assauts >= 3 + Math.round(3 * this.rude)) this.assauts = 2;
    }
    // L'hoplite n'offre rien : derrière son bronze, elle avance, et c'est elle qui frappe
    if (don === 'kassandra') { this.ouvT = 9; this.assauts = 0; this.mood = 0.25 * Math.sin(this.age * 0.9) - 0.1; this.moodT = Math.max(this.moodT, 0.05); }
    // Le colosse : la jambe monte, haut ; si elle retombe, c'est la terre qui te pousse
    if (don === 'goro') { this.ouvT -= dt * 0.9; this.mood = -0.12; this.moodT = Math.max(this.moodT, 0.05); }
    // Les jumelles : l'une saute hors du tapis, l'autre y saute, et frappe du côté d'où elle vient
    if (don === 'jumelles') {
      if (this.echange > 0) { him.v = 0; return; }
      if (this.arrive && me.state !== 'lunge') { const s = this.arrive; this.arrive = 0; if (this.gap < foe.reach + 1.4 && (this.releve || this.chance(0.72))) { this.attack('fente', this.releve ? 0.86 : 0.95, s, this.releve ? 0 : null); Object.assign(him, { fake: false, trick: false }); return; } }
      if (pret && !this.lecon.pare && (this.echT -= dt) <= 0 && this.gap < foe.reach + 1.7) { this.change(0.62); return; }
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
  /** Il n'offre rien d'autre que le temps de rengainer. */
  ouvre() {
    if (['edmund', 'kassandra', 'devika'].includes(this.don) && !this.calm) return; super.ouvre();
    if (this.don === 'goro' && !this.calm) { this.him.baisse = Math.max(0.62, this.him.baisse * 1.3); this.shiko = this.shiko > 0 ? -1 : 1; this.emit('don', { id: this.base.id, don: this.don, leve: this.him.baisse }); }
  }
  /** Le relais : la sœur entre d'un bond. Vesna attend à droite, Mila à gauche. */
  change(d) { this.echange = this.echangeD = d; this.relais = false; this.echT = 1.3 + 1.7 * this.rng() - 0.25 * this.rude; this.him.v = 0; this.him.plan = null; this.emit('don', { id: this.base.id, don: this.don, echange: d, cote: this.qui ? 1 : -1 }); }
  releveMain() { const { him } = this, b = this.bodies[1]; this.qui = 1 - this.qui; him.gaucher = !!this.qui; this.bodies[1] = { ...b, sh: [-b.sh[0], b.sh[1], b.sh[2]], bras: undefined }; him.sword.set(...this.intent(him, 1)); this.mem = {}; this.emit('don', { id: this.base.id, don: this.don, voici: this.qui }); }
  /** Le bronze sonne : ta pointe ripe, elle te renvoie d'un coup d'épaule, et le glaive part. */
  sonne() {
    const { me, him } = this, h = Math.max(0, this.hate - 1); this.piege = false; this.hits = []; this.contactZ = null; this.reason = 'bouclier'; this.clash(); Object.assign(me, { perce: null, elan: 0, hot: 0, bonus: '' }); me.sword.pin = null; me.lourd = 0.6 + 0.14 * h; this.go(me, 'parried', 0.72 + 0.14 * h); me.sword.grip = 0.22; add(me.sword.vt, [me.line * 3, 2, -3]); him.plan = null; this.recul += 0.95;
    this.emit('parried', { line: him.line, dague: true }); this.emit('don', { id: this.base.id, don: this.don, gong: true, p: [...me.sword.t] }); this.attack('riposte', 1.02 / (1 + 0.14 * h), 0, 0);
  }
  /** Le fouet s'enroule sur ta lame et l'emporte ; l'autre main arrive avec le poignard. */
  balayeLame() {
    const { me, him } = this, h = Math.max(0, this.hate - 1), s = this.chance(0.5) ? 1 : -1; this.piege = false; this.hits = []; this.contactZ = null; this.reason = 'fouet'; this.clash(); Object.assign(me, { perce: null, elan: 0, hot: 0, bonus: '' }); me.sword.pin = null; me.lourd = 0.62 + 0.14 * h; this.go(me, 'parried', 0.74 + 0.14 * h); me.sword.grip = 0.2; add(me.sword.vt, [s * 7, 1.5, -1]); him.plan = null;
    this.emit('parried', { line: s, dague: true }); this.emit('don', { id: this.base.id, don: this.don, balaye: s, p: [...me.sword.t] }); this.attack('riposte', 0.95 / (1 + 0.14 * h), -s, 0);
  }
  /** Ses deux mains se battent : la simulation passe de la rapière à la dague, et retour. Une dague est courte : il faut qu'elle entre. */
  main(g) {
    const { him } = this; if (!!him.gauche === g) return; const s = him.sword, vu = this.mains?.[g ? 'G' : 'R']; this.long0 ??= s.L; this.porte0 = g ? this.foe.reach : this.porte0; him.gauche = g; s.L = g ? DAGUE : this.long0; this.foe = { ...this.foe, reach: g ? this.porte0 - (this.don === 'devika' ? 0.56 : 0.42) : this.porte0 }; this.mem = {}; if (!g) him.coupe = '';
    const b = this.bodies[1]; if (vu) { this.bodies[1] = { ...b, sh: vu.sh }; s.set(vu.h, add([...vu.h], unit(vu.d), s.L)); } else { this.bodies[1] = { ...b, sh: [-b.sh[0], b.sh[1], b.sh[2]] }; s.set(...this.intent(him, 1)); }
  }
  /** Les rafales : rapière, dague, rapière, dague, sans reprendre son souffle. Chaque main vient de son côté ; parfois la même revient, parfois un silence avant la dernière. */
  deuxLames(kind, k, line, chain) {
    const { him, me } = this, suite = kind === 'suite', sage = !!this.lecon.pare || !!this.lecon.riposte;
    if (!suite) {
      const serie = !sage && kind !== 'riposte' && this.gap < this.foe.reach + 1.1 && this.chance(0.8), n = serie ? Math.min(6, 3 + Math.floor(this.rng() * (1.6 + 0.8 * this.rude))) : 1; this.vague = 0; this.vagues = n; this.vide1 = this.chance(0.35);
      let g = serie ? me.gx < 0 && this.gap < this.foe.reach + 0.7 && this.chance(0.4) : !sage && kind === 'fente' && me.gx < 0 && this.gap < this.foe.reach + 0.7 && this.chance(0.5), r = false; this.mainsS = Array.from({ length: n }, (_, i) => { if (i) { r = !r && i > 1 && this.chance(0.1 + 0.07 * this.rude); if (!r) g = !g; } return g; });      // jamais trois fois la même main
      if (serie) { if (!this.mainsS[0]) this.emit('don', { id: this.base.id, don: this.don, croise: n }); }
      else if (!g) { this.vagues = 0; this.main(false); him.coupe = ''; super.attack(kind, k, line, chain); return; }
    }
    const n = this.vague + 1, N = this.vagues, g = this.mainsS[n - 1] ?? false, der = n === N, L = g ? 1 : -1; this.vague = N > 1 ? n : 0; if (N < 2) this.vagues = 0;
    super.attack(suite ? 'suite' : 'fente', n === 1 ? k * 1.3 : der && N > 2 && this.vide1 ? 1.05 : 0.42, L, der ? 0 : 1); this.main(g); Object.assign(him, { fake: false, trick: false, tempo: 0, hiW: 0, chain: der ? 0 : 1, coupe: g ? 'dague' : '' }); this.ligne = L; this.elan = n === 1 ? 1.12 : 0.8; this.emit('don', { id: this.base.id, don: this.don, tcha: n, dague: g ? n : 0, cote: L });
  }
  /** En pleine rafale, le temps se retient à peine : c'est le rythme qui te guide. */
  get presto() { return this.don === 'triana' && (this.vague > 0 || !!this.him.gauche); }
  /** La dague a pris ta lame : elle la garde un instant, et sa rapière est déjà partie. */
  prend() {
    const { me, him } = this, h = Math.max(0, this.hate - 1); this.piege = false; this.hits = []; this.contactZ = null; this.reason = 'dague'; this.prisT = 0.46; this.clash(); Object.assign(me, { perce: null, elan: 0, hot: 0, bonus: '' }); me.sword.pin = null; me.lourd = 0.66 + 0.14 * h; this.go(me, 'parried', 0.78 + 0.14 * h); me.sword.grip = 0.22; him.plan = null;
    this.emit('parried', { line: him.line, dague: true }); this.emit('don', { id: this.base.id, don: this.don, piege: true, p: [...me.sword.t] }); this.attack('riposte', 0.84 / (1 + 0.15 * h), this.chance(0.7) ? -1 : 1, 0);
  }
  /** Le croissant passe derrière ta lame : elle tire. La main qui part de l'autre côté se libère, et la découvre. */
  accrocheLame() { const { him, me } = this, s = him.line; me.state !== 'guard' && this.go(me, 'guard'); this.engage(s, false, -0.12); const W = clamp(1.12 - 0.24 * this.rude, 0.56, 1.1) * (this.don === 'devika' ? 0.86 : 1); Object.assign(this.bind, { croc: true, W, wind: 0, heave: W, main: Math.sign(this.input.hand) * (this.input.held ? 1 : 0) }); him.coupe = ''; this.emit('pousse', { line: s }); this.emit('don', { id: this.base.id, don: this.don, croche: s }); }
  lutte(dt) {
    const b = this.bind; if (!b.croc) return super.lutte(dt); const { me, him, input } = this, x = input.held ? input.hand * b.s : 0; b.t += dt; b.heave = Math.max(0.01, b.W - b.t); b.k = -0.15 - 0.8 * Math.min(1, b.t / b.W); this.quiet = 0; me.gx = b.s;
    const tire = (0.5 + 1.5 * Math.min(1, b.t / b.W)) * dt; if (this.gap > 1.95) me.z += tire; else him.z = Math.min(PISTE - 0.4, him.z + tire * 0.5); him.hi = vers(him.hi, 0.1, 6 * dt); him.b = vers(him.b, b.s * 0.3, 6 * dt); if (Math.sign(x) !== Math.sign(b.main * b.s)) b.main = 0;
    if (x < -0.36 && b.t > (b.main ? 0.3 : 0.07)) { this.unbind('derobe'); if (this.don === 'devika') {      // la lame est libre, mais l'autre main n'a pas dit son dernier mot
        if (this.chance(0.5 + 0.12 * this.rude)) { Object.assign(me, { hot: 0, bonus: '' }); this.coutel = true; him.hiW = 0; this.go(him, 'guard'); him.sword.grip = 1; this.attack('fente', 0.86, 0, 0); } else him.dur *= 0.6; } else him.dur *= Math.max(0.72, 1 - 0.12 * this.rude); this.emit('don', { id: this.base.id, don: this.don, libre: true }); } else if (b.t >= b.W) { this.emit('don', { id: this.base.id, don: this.don, moisson: true }); this.coutel = this.don === 'devika'; this.unbind('perdu'); }
  }
  lunge(interne) { if (this.bind?.croc) return false; if (this.echange > 0) { this.me.early = 0.25; return false; } return super.lunge(interne); }
  intent(p, i) {
    const heurt = i && p.coupe === 'heurt', r = super.intent(heurt ? { ...p, coupe: '', A: 0, W: 0, state: 'guard' } : p, i), b = this.bind, L = p.sword.L, pose = (h, d, k) => { const g = entre(r[0], h, k), c = cap(entre(cap(r[1].map((v, j) => v - r[0][j])), cap(d), k)); r[0] = g; r[1] = g.map((v, j) => v + c[j] * L); };
    if (b?.croc) {
      const q = clamp(b.t / 0.12, 0, 1), f = Math.min(1, b.t / b.W), m = this.me.sword, vu = entre(m.h, m.t, 0.66);
      if (i && this.don === 'devika') { const sh = this.bodies[1].sh, h = [sh[0] + 0.02, sh[1] - 0.2 - 0.06 * f, sh[2] - 0.4 + 0.24 * f]; pose(h, cap(vu.map((v, j) => v - h[j])), q); }      // le bras tendu, puis elle ramène
      else if (i) { const sh = this.bodies[1].sh, but = [vu[0] + b.s * 0.1, vu[1] + 0.03, vu[2]], h = [sh[0] - 0.24, sh[1] - 0.4 - 0.04 * f, sh[2] - 0.26 + 0.16 * f], d = cap(but.map((v, j) => v - h[j])); pose(h, d, q); }
      else pose([r[0][0] + b.s * (0.05 + 0.1 * f), r[0][1] - 0.04 * f, r[0][2] + 0.12 * f], [b.s * (0.3 + 0.42 * f), 0.12 - 0.2 * f, 0.9], q);
      return r;
    }
    if (!i && this.prisT > 0) pose([r[0][0], r[0][1] - 0.02, r[0][2]], [0.34, 0.34, 0.86], Math.min(1, this.prisT * 6));
    if (heurt || i && this.don === 'kassandra' && p.state !== 'lunge') { const { sh } = this.bodies[1], q = heurt ? 1 : 1 - (p.W || 0); pose([sh[0] * 1.25, sh[1] - 0.1, sh[2] + 0.02], [-sh[0] * 0.5, 0.62, -0.72], q * 0.75); }      // le glaive reste en arrière, prêt, au-dessus du bronze
    if (this.siffle && i) { const { sh } = this.bodies[1]; const a = (this.age || 0) * 5.4; pose([sh[0] * 1.15 + 0.05 * Math.sin(a), sh[1] + 0.44, sh[2] - 0.12 - 0.05 * Math.cos(a)], [0.16 * Math.sin(a), 1, -0.16 * Math.cos(a)], 1); }
    if (i && this.don === 'edmund') {
      const { sh } = this.bodies[1]; if (this.travers > 0) pose([sh[0] * 0.4 - 0.02, sh[1] - 0.34, sh[2] - 0.36], [0.94, -0.2, -0.3], this.travers);
      if (this.pied > 0 && this.bout) { const [x, , z] = this.bout, y = 0.03 + 0.09 * Math.sin(Math.PI * (this.pas3 ?? 1)), u = cap([sh[0] * 1.25 - x, 0.9, sh[2] + 0.02 - z]); pose([x + u[0] * L, y + u[1] * L, z + u[2] * L], u.map((v) => -v), this.pied); }
    }
    return r;
  }
  /** Ce que fait la canne : posée, elle marche avec lui ; au danger, elle se couche dans sa main gauche, et la lame en sort. */
  canne(dt) {
    const { him, me } = this, g = him.state === 'guard', q = g && !him.plan && !this.range && me.state !== 'lunge' && !this.over && !this.bind, tire = him.state === 'prep' && him.t < him.dur * 0.5 && !this.nue || this.range > 0 && him.baisse > 0; this.pied = vers(this.pied, q ? 1 : 0, dt * (q ? 3.4 : 11)); this.travers = vers(this.travers, tire ? 1 : 0, dt * (tire ? 9 : 8));
    const sh = this.bodies[1].sh, but = [sh[0] * 1.55, 0, sh[2] - 0.24]; if (!this.bout || this.pied < 0.02) { this.bout = but; this.pas3 = 1; } if (this.pas3 >= 1 && Math.abs(but[2] - this.bout[2]) > 0.26) { this.pas3 = 0; this.de = this.bout; }
    if (this.pas3 < 1) { this.pas3 = Math.min(1, this.pas3 + dt / 0.26); const k = this.pas3, a = [but[0], 0, but[2] + him.v * 0.14]; this.bout = entre(this.de, a, k * k * (3 - 2 * k)); if (this.pas3 >= 1 && this.pied > 0.7) this.emit('don', { id: this.base.id, don: this.don, toc: true }); }
    if (him.state === 'prep' && !him.fake && !this.nue && him.t > him.dur * 0.3 && !this.calm) { this.nue = true; this.emit('don', { id: this.base.id, don: this.don, degaine: true }); }
    if (this.nue && g && !this.range && !this.aRanger) { this.nue = false; }
  }
  pleut() { this.suspens = 0; this.emit('don', { id: this.base.id, don: this.don, pleut: true }); }
  /** Les grandes armes. Ce que montre le geste ouvre toujours ; l'autre geste te sauve, sans plus. */
  taille(kind, k, line, chain) {
    const { don, him } = this, id = this.base.id, neuf = !['suite', 'riposte'].includes(kind), sage = !!this.lecon.pare; let coupe = 'cote';
    if (kind === 'fleche') kind = 'fente';
    if (don === 'leila') {      // elle tourne, et chaque coupe vient du côté où elle est ; puis elle traverse, et recommence de l'autre
      const n = this.vague = kind === 'suite' ? this.vague + 1 : 1; if (n === 1) this.vagues = this.lecon.riposte || sage ? 1 : 2 + Math.floor(this.rng() * (2 + Math.min(1, 0.5 * this.rude))); else { this.cote = -this.cote; this.tourne = 0.001; this.volteS = this.cote; }
      const suit = n < this.vagues ? 1 : 0; super.attack(kind, k * 1.32 * Math.max(0.68, 0.89 ** (n - 1)), this.cote, suit); Object.assign(him, { fake: false, trick: false, chain: suit, tempo: 0, coupe }); this.elan = 1.36 * Math.max(0.8, 0.94 ** (n - 1)); this.ligne = this.cote; this.coteT = 0.9 + this.rng(); this.emit('don', { id, don, volte: n, cote: this.cote }); return;
    }
    // Le bâton a deux bouts : le premier vient d'un côté, l'autre est déjà en route de l'autre
    if (don === 'manoa') {
      const n = this.vague = kind === 'suite' ? this.vague + 1 : 1, un = n % 2; if (n === 1) { this.vagues = sage || this.lecon.riposte ? 2 : this.chance(0.16 + 0.13 * this.rude) ? 4 : 2; this.cote = line || (this.rng() < 0.5 ? 1 : -1); } else this.cote = -this.cote;
      const suit = n < this.vagues ? 1 : 0; super.attack(kind, k * (n === 1 ? 1.3 : un ? 1.05 : 0.66), this.cote, suit); Object.assign(him, { fake: false, trick: false, chain: suit, tempo: 0, coupe: 'cote' }); this.elan = n === 1 ? 1.3 : un ? 1.2 : 1.1; this.ligne = this.cote; this.emit('don', { id, don, bout: n, cote: this.cote }); return;
    }
    // Le fouet et le poignard. De loin, il claque ; il s'enroule sur ta lame et te tire ; de près, l'autre main finit
    if (don === 'devika') {
      const suite = kind === 'suite', rip = kind === 'riposte', simple = sage || this.lecon.riposte, pres = this.gap < 2.35; let n = this.vague = suite ? this.vague + 1 : 1;
      if (neuf && !simple && !this.haut && !this.coutel && this.chance(0.44)) { this.haut = true; this.vague = 0; super.attack(kind, k * 1.6, line, 0); Object.assign(him, { fake: false, trick: false, tempo: 0, coupe: 'croc' }); this.croc = 1; this.emit('don', { id, don, lasso: him.line }); return; }
      if (n === 1) { this.haut = false; const r = this.rng(), m = this.chance(0.42 + 0.12 * this.rude); this.mainsS = this.coutel || rip && pres && this.chance(0.75) ? [true] : simple || rip || !m ? [false] : r < 0.55 ? [false, true] : r < 0.8 ? [false, false] : this.rude > 0.7 ? [false, true, false] : [false, true]; this.vagues = this.mainsS.length; this.coutel = false; this.cote = line || (this.rng() < 0.5 ? 1 : -1); } else this.cote = -this.cote;
      const g = !!this.mainsS[n - 1], suit = n < this.vagues ? 1 : 0; if (g) this.cote = 1;
      super.attack(kind, k * (g ? n === 1 ? 0.95 : 0.74 : n === 1 ? 1.24 : 1), this.cote, suit); this.main(g); Object.assign(him, { fake: false, trick: false, chain: suit, tempo: 0, hiW: g ? 0 : him.hiW, coupe: g ? 'dague' : 'cote' }); this.elan = g ? 1.02 : n === 1 ? 1.26 : 1.12; this.ligne = this.cote; this.emit('don', { id, don, ...(g ? { couteau: n } : { claque: n }), cote: this.cote }); return;
    }
    if (don === 'seraphine') {
      if (neuf && !sage && !this.lecon.riposte && !this.haut && this.chance(0.62)) { this.haut = true; super.attack(kind, k * 1.45, line, 0); Object.assign(him, { fake: false, trick: false, tempo: 0, coupe: 'croc' }); this.croc = 1; this.emit('don', { id, don, croc: him.line }); return; }
      this.haut = false; super.attack(kind, k * 1.22, line, chain); Object.assign(him, { coupe: 'cote', trick: false }); this.ligne = him.line; this.elan = 1.22 - 0.03 * Math.min(1.6, this.rude); this.emit('don', { id, don, fauchee: him.line }); return;
    }
    if (don === 'torvald') coupe = neuf && !sage && this.chance(this.haut ? 0.45 : 0.68) ? 'haut' : 'cote';
    else if (don === 'goro') coupe = neuf && !sage && !this.haut && this.chance(0.36) ? 'haut' : 'cote';
    else if (don === 'aldric') coupe = neuf && !sage && this.chance(0.36) ? 'haut' : 'cote';      // un paladin tranche, il ne pique pas
    else coupe = neuf && !sage && !this.haut && this.chance(0.42) ? 'fauche' : '';
    const lourd = this.haut = LOURD.includes(coupe); super.attack(kind, k * (coupe === 'fauche' ? 1.75 : lourd ? 1.4 : coupe ? 1.12 : 1), line, lourd ? 0 : chain); him.coupe = coupe;
    if (coupe) { this.ligne = him.line; Object.assign(him, { trick: false }); this.elan = coupe === 'fauche' ? 1.4 : (lourd ? 1.28 : 1.16) - 0.03 * Math.min(1.6, this.rude); } if (lourd) { him.fake = false; him.tempo = 0; this.emit('don', { id, don, arme: coupe, cote: him.line }); }
    if (don === 'torvald' && coupe === 'haut') { this.retenue = [0, 0.14, 0.32, 0.5][Math.floor(this.rng() * 4)]; this.tenue = false; }
    if (coupe === 'fauche') { this.tourne = 0.001; this.volteS = him.line; }
  }
  attack(kind = 'fente', k = 1, line = 0, chain = null) {
    const { don, him } = this; if (him.coupe === 'heurt') him.coupe = '';
    if (don === 'kassandra' && !this.calm) {      // le glaive par-dessus le bord, ou tout le bronze d'un coup
      if (kind === 'fleche') kind = 'fente'; const neuf = kind === 'fente', bash = neuf && !this.coup2 && !this.lecon.pare && !this.lecon.riposte && this.chance(0.42); if (neuf) this.coup2 = bash;
      super.attack(kind, k * (bash ? 1.35 : 1.06), line, bash ? 0 : chain); if (bash) { Object.assign(him, { coupe: 'heurt', fake: false, trick: false, tempo: 0, hiW: 0 }); this.ligne = him.line; this.elan = 1.15; this.emit('don', { id: this.base.id, don, epaule: true }); } return;
    } if (ARMES.includes(don) && !this.calm) return this.taille(kind, k, line, chain);
    if (don === 'triana' && !this.calm) return this.deuxLames(kind, k, line, chain);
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
    const { him, me } = this, f = him.fake;
    // Le crochet : il faut être parti, ou il te tient
    if (this.croc) { if (him.state !== 'prep' || him.coupe !== 'croc') this.croc = 0; else if (him.t + dt >= him.dur) { this.croc = 0; if (this.gap < this.foe.reach + 0.75 && me.state !== 'dash' && me.state !== 'lunge') { this.accrocheLame(); return; } this.go(him, 'recover', this.foe.recover * 1.15, { vide: true, tenu: false }); Object.assign(me, { hot: 1.4, bonus: 'esquive' }); this.emit('foeShort'); return; } }
    if (him.state === 'prep' && this.retenue > 0 && him.t > him.dur * 0.62 && this.me.state !== 'lunge') { if (!this.tenue) { this.tenue = true; this.emit('don', { id: this.base.id, don: this.don, retient: true }); } him.t -= dt; if ((this.retenue -= dt) <= 0) { him.t = Math.max(him.t, him.dur * 0.86); this.vif = true; this.emit('don', { id: this.base.id, don: this.don, part: true }); } }
    if (this.flou) { if (him.state !== 'prep') this.flou = false; else if (him.t > him.dur * (this.faux > 1 ? 0.3 : 0.56)) { if (this.faux) { this.faux--; him.vuT = this.clock; him.line = -him.line; him.want = him.line * 0.75; him.fast = true; him.dip = 0.7; } if (!this.faux) { this.flou = false; this.emit('don', { id: this.base.id, don: this.don, eclat: him.line }); } else this.emit('don', { id: this.base.id, don: this.don, reflet: him.line }); } }
    if (this.patin && him.state === 'prep' && this.me.state !== 'lunge' && this.gap > this.foe.reach + 0.3) { him.z -= this.lance * dt; this.lance *= Math.exp(-1.6 * dt); }      // elle arme sans cesser de glisser
    if (him.coupe === 'heurt' && him.state === 'lunge') {      // tout son poids derrière le bronze
      if (him.t <= dt) him.budget = 2.1; him.met = false; him.lu = false; him.voit = false;
      if (!him.vide && !this.over && this.gap < 2.16 && him.t > him.dur * 0.5) { if (me.state === 'lunge') me.sword.pin = null; this.hits = []; this.piege = false; this.reason = 'bouclier'; this.clash(); this.recul += 1.05; Object.assign(me, { perce: null, elan: 0, hot: 0, bonus: '', lourd: 0.5 }); this.go(me, 'parried', 0.6); me.sword.grip = 0.3; add(me.sword.vt, [him.line * 3, 3, -3]); him.chain = 0; him.coupe = ''; this.go(him, 'guard'); this.emit('parried', { line: him.line, dague: true }); this.emit('don', { id: this.base.id, don: this.don, bouscule: true, p: [0, 1.15, me.z + 0.5] }); this.attack('suite', 0.95, 0, 0); return; }
      if (him.t >= him.dur && !him.vide) him.vide = true;
    }
    // Une arme longue ne sert à rien de trop près : elle arme en rompant. Adossée au bout de la piste, elle ne peut plus
    if (ARMES.includes(this.don) && !him.gauche && !this.calm && (him.state === 'prep' || him.state === 'lunge' && him.t < him.dur * 0.4) && !this.dedans) { const d = REACH - 0.14 + this.foe.reach - 2.4 + 0.12 - this.gap; if (d > 0) him.z = Math.min(PISTE - 0.3, him.z + Math.min(d, 2.6 * dt)); }
    if (him.gauche && him.state === 'prep' && me.state !== 'lunge' && this.gap > this.foe.reach) him.z -= Math.min(this.gap - this.foe.reach, (this.don === 'devika' ? 2.3 : 1.1) * dt);      // elle entre, un pas de plus : la dague est courte
    if (him.gauche && him.state === 'lunge' && !him.vide && !this.hits.length) {      // courte, elle se laisse chasser d'un coup sec : la bonne garde suffit
      if (me.gx === him.line && me.gT > 0.05 && me.state !== 'lunge' && !this.agite) him.lu = true;
      if (him.lu && him.t > him.dur * 0.3) { const [, , d] = closest(me.sword.h, me.sword.t, him.sword.h, him.sword.t); if (Math.hypot(...d) < 0.09 || him.t > him.dur * 0.72) { him.met = true; add(him.sword.vt, [him.line * 6, 1.8, 0.5]); him.sword.grip = 0.3; add(me.sword.vt, [him.line * 1.5, 0, 0]); this.emit('don', { id: this.base.id, don: this.don, chasse: true, p: [...him.sword.t] }); this.clash(); this.parried(); return; } }
    }
    if (this.presto && this.vague > 1 && !him.gauche && him.state === 'prep' && this.gap < 2.25) him.z = Math.min(PISTE - 0.3, him.z + 1.5 * dt);      // la rapière demande de la place : un pas dehors, un pas dedans
    const etait = him.state, vide = him.vide;
    super.stepHim(dt); if (him.coupe && etait === 'prep' && him.state === 'lunge') { Object.assign(him, { line: this.ligne, lx: this.ligne, trick: him.coupe === 'cote' && him.vite > 0 && !this.vague, vite: him.coupe === 'cote' && !this.vague ? him.vite : 0, voit: him.coupe === 'cote' && him.voit && this.chance({ leila: 0.45, aldric: 0.3, torvald: 0.72, seraphine: 0.6, goro: 0.45, devika: 0.5 }[this.don] ?? 1) && !(this.vague && this.vague < this.vagues) }); if (him.coupe === 'fauche') him.budget = 1.9; if (him.gauche) him.budget = 1.25; }
    // Le moulinet : ta lame l'attend déjà, alors la sienne fait le tour et revient de l'autre côté
    if (him.coupe === 'cote' && him.state === 'lunge' && etait === 'lunge' && him.voit && him.met && me.gx === him.line && me.state !== 'lunge' && this.slowT <= 0 && him.t < him.dur * 0.85) {
      Object.assign(him, { voit: false, met: false, lu: false, vuT: this.clock, line: him.line * this.autre(), dip: 1, fast: true, t: this.repart(), moments: 1, vuL: 0, deux: true }); him.want = him.line * 0.75; this.ligne = him.line; this.slowWait = 0; this.tard = 0; this.emit('change', { line: him.line });
    }
    if (this.elan && him.state !== 'prep') { if (him.state === 'lunge') { him.dur *= this.elan; if (this.vague || this.blanc) Object.assign(him, { trick: false, vite: 0 }); if (this.vague && him.coupe && !him.gauche && this.vague === this.vagues) him.voit = him.voit || this.chance(0.08 * this.rude); if (this.blanc || this.vague && this.vague < this.vagues) him.voit = false; } this.elan = 0; }
    if (etait === 'lunge' && him.state === 'recover') { if (this.blanc) { him.dur *= 1.5; this.refroidit(); } else if (this.vague) him.dur *= vide ? 1.3 : 1; else if (this.longue > 1) him.dur *= this.longue; this.longue = 1; }
    if (this.don === 'triana' && this.vague && this.vague < this.vagues) {      // tu recules : elle suit, et la rafale continue
      if (etait === 'lunge' && him.state === 'recover') { this.go(him, 'parried', 0.15, { ouvert: false, chain: 1 }); him.tenu = true; me.hot = 0; }
      if (him.state === 'parried') { if (me.state === 'dash') him.t = Math.min(him.t, him.dur * 0.8); if (this.gap > 2.3) him.z -= 1.8 * dt; }
    } else if (him.coupe && etait === 'lunge' && him.state === 'recover') {
      if (this.vague && this.vague < this.vagues) { this.go(him, 'parried', 0.28, { ouvert: false, chain: 1 }); him.tenu = true; me.hot = 0; }      // esquivée, elle ne s'arrête pas : l'autre coupe arrive
      else if (him.coupe === 'haut' && him.vide && !him.tenu) { if (this.don === 'torvald') { him.dur *= 1.75; this.plante(); } else { him.dur *= 1.3; this.emit('don', { id: this.base.id, don: this.don, frappe: true }); } }
      else if (him.coupe === 'fauche' && !him.vide) { him.tenu = true; me.hot = 0; }
    }
    if (this.don === 'edmund' && !this.calm) { if (etait === 'lunge' && him.state === 'recover' && !(him.chain > 0 && !vide)) { him.tenu = true; him.dur = 0.3; me.hot = 0; this.aRanger = true; } }
    if (this.don === 'kassandra' && etait === 'lunge' && him.state === 'recover' && him.coupe === 'heurt') { him.coupe = ''; him.dur = Math.max(0.62, him.dur * 1.25); this.emit('don', { id: this.base.id, don: this.don, emporte: true }); }
    if (this.don === 'triana' && !him.gauche && etait === 'lunge' && him.state === 'recover' && !him.tenu) { this.dagueT = 0.18; him.dur += 0.18; }
    if (him.plante && !this.prie && him.state !== 'recover') { him.plante = null; this.emit('don', { id: this.base.id, don: this.don, arrache: true }); }
    if (this.patin && him.state !== 'prep') { if (him.state === 'lunge') { him.dur *= 1.12; him.budget = Math.max(him.budget, 2); this.derape = true; } this.patin = false; }
    if (this.derape && him.state !== 'lunge') { if (him.state === 'recover') { him.dur *= vide || him.vide ? 1.6 : 1.1; this.emit('don', { id: this.base.id, don: this.don, freine: true }); } this.derape = false; }
    if (['guard', 'recover'].includes(him.state)) { if (this.blanc && him.state === 'guard') this.blanc = false; this.vague = 0; }
    if (this.vif && him.state !== 'prep') { if (him.state === 'lunge') him.dur *= this.don === 'kai' ? 0.8 : 0.66; this.vif = false; }
    if (this.don === 'venitienne' && f && !him.fake && him.state === 'guard') this.next = 0.06 + 0.16 * this.rng();
    if (this.nuit && this.noirT <= 0 && !['prep', 'lunge'].includes(him.state)) this.jour();
    if (this.double && ['guard', 'recover'].includes(him.state)) this.double = 0;
  }
  /** Le fer mord la terre, et n'en sort plus. */
  plante() { const { him } = this; if (him.plante) return; const t = him.sword.t; him.plante = [clamp(t[0], -0.2, 0.2), 0.03, clamp(t[2], him.z - 1.3, him.z - 0.75)]; this.emit('don', { id: this.base.id, don: this.don, fiche: true, p: him.plante }); }
  dash(dir) {
    if (this.bind?.croc) return false; const { him } = this, cote = him.coupe === 'cote', ok = super.dash(dir); if (ok && cote && him.vide && dir < 0) him.tenu = true;      // reculer devant un coup de côté te sauve ; le parer l'ouvre
    return ok;
  }
  refroidit() { this.blanc = false; this.chaud = 0; this.emit('don', { id: this.base.id, don: this.don, chaud: 0 }); }
  pose() { this.fixe = 0; this.danse = undefined; }
  jour() { this.nuit = false; this.emit('don', { id: this.base.id, don: this.don, nuit: false }); }
  parried() {
    const un = this.double === 1, { him, me } = this;
    if (him.coupe === 'heurt') return;
    // La lame blanche, parée : tu tiens debout, mais elle te repousse et revient aussitôt
    if (this.blanc && !(this.agite && !him.lu)) { super.parried(); this.blanc = false; this.go(him, 'parried', 0.3, { ouvert: false, chain: 1 }); him.tenu = true; Object.assign(me, { hot: 0, bonus: '' }); me.z = Math.max(-PISTE + 0.3, me.z - 0.35); this.emit('don', { id: this.base.id, don: this.don, brule: true }); return; }
    if (LOURD.includes(him.coupe) && !(this.agite && !him.lu)) { const loin = him.coupe === 'fauche' ? 0.55 : 0.35, rebond = him.coupe === 'haut' && !this.calm && this.chance(0.3 + 0.4 * this.rude) ? 1 : 0; super.parried(); this.go(him, 'parried', 0.36, { ouvert: false, chain: rebond });      // qui pare la hache la voit rebondir, et revenir de l'autre côté
      him.tenu = true; Object.assign(me, { hot: 0, bonus: '' }); if (this.don === 'goro') this.pousse(1.15); else me.z = Math.max(-PISTE + 0.3, me.z - loin); this.emit('don', { id: this.base.id, don: this.don, lourd: true }); return; }
    const n = this.stats.parades; super.parried(); const pare = this.stats.parades > n;
    if (pare && this.don === 'goro' && !this.calm) this.pousse(0.78 + 0.1 * this.rude);      // même paré, le coup te déplace
    if (pare && this.don === 'jumelles' && !this.calm && !him.tenu && !this.lecon.riposte && !this.releve && this.chance(0.46 + 0.14 * this.rude)) { him.tenu = true; him.chain = 0; him.dur = 0.2; me.hot = 0; this.relais = true; }      // l'une est parée, l'autre est déjà en l'air
    if (pare) this.releve = false;
    if (pare && this.don === 'edmund' && !this.calm && !him.tenu && !(him.chain > 0 && this.chance(0.3 * this.rude))) { him.tenu = true; him.chain = 0; him.dur = 0.26; me.hot = 0; this.aRanger = true; }      // parée, la lame rentre : c'est maintenant qu'il faut le prendre
    if (pare && this.don === 'triana' && this.vague > 1 && this.vague === this.vagues) { him.tenu = false; him.dur *= 1.2; me.hot += 0.3; }      // la rafale est passée : elle est grande ouverte
    if (pare && this.don === 'triana' && !(this.vague < this.vagues) && !him.gauche && !this.calm && !him.tenu) { this.dagueT = 0.26 + 0.06 * this.rude; him.dur += this.dagueT; me.hot += this.dagueT; }      // la rapière est écartée, la dague garde encore
    if (pare && this.vague && this.vague < this.vagues) { this.go(him, 'parried', this.don === 'triana' ? 0.14 : 0.32, { ouvert: false, chain: 1 }); Object.assign(me, { hot: 0, bonus: '' }); }
    else if (pare && !him.tenu && this.longue > 1) { him.dur *= this.longue; this.longue = 1; }
    if (pare && this.don === 'brunhalde' && this.chaud < 3 && !this.calm) { this.chaud++; this.emit('don', { id: this.base.id, don: this.don, chaud: this.chaud }); }
    if (un) { Object.assign(him, { dur: 0.36, chain: 1 }); Object.assign(me, { hot: 0, bonus: '' }); }      // la seconde arrive déjà
  }
  /** Bien lue, la dague d'Inès s'est trompée de côté : elle ne prend rien. */
  tranche(cote) { const c = this.lis.c; super.tranche(cote); if (cote === -c && !this.lis) this.piege = false; }
  /** Il te pousse : tu glisses, et la corde se rapproche. */
  pousse(d) { this.recul += d * (this.colere ? 1.55 : 1); if (this.colere) this.colere = false; this.emit('don', { id: this.base.id, don: this.don, glisse: d }); }
  step(dt) {
    if (this.recul > 0) { const { me } = this, d = Math.min(this.recul, Math.max(0.7, this.recul * 7.5) * dt); this.recul -= d; if (!this.over && me.state !== 'lunge') me.z -= d; }
    if (this.shiko && !(this.him.baisse > 0)) { const { him, me } = this; this.shiko = this.shiko > 0 ? 0 : 0; if (!this.over && him.state === 'guard' && me.state !== 'lunge') { this.colere = true; this.recul += 0.5; this.emit('don', { id: this.base.id, don: this.don, terre: true, z: him.z }); this.next = 0.12 + 0.2 * this.rng(); } }
    if (this.don === 'jumelles' && !this.over) {
      const { him, me } = this; if (this.relais && (him.state === 'guard' || him.state === 'parried' && him.t > 0.1)) { this.change(0.44); this.releve = true; this.go(him, 'guard'); }
      if (this.echange > 0) { const a = this.echange, m = this.echangeD * 0.5; this.echange = Math.max(0, a - dt); him.want = 0; if (this.gap < 2.7) { him.z = Math.min(PISTE - 0.4, him.z + 1.6 * dt); if (me.z > -PISTE + 0.6) me.z -= 0.5 * dt; } if (a > m && this.echange <= m) this.releveMain(); if (this.echange <= 0) { this.arrive = this.qui ? -1 : 1; this.next = Math.max(this.next, 0.1); } }
    }
    if (['kassandra', 'devika'].includes(this.don)) {
      const { me } = this; if (me.state !== 'lunge') this.piege = false;
      else if (this.piege && !this.over && me.t > me.dur * 0.5 && (this.reste[0] < 0.5 || me.t > me.dur)) { if (this.reste[0] < 0.72) this.don === 'devika' ? this.balayeLame() : this.sonne(); else this.piege = false; }
    }
    this.age = (this.age || 0) + dt;
    if (this.don === 'pirate' && !this.over) {
      this.horloge = (this.horloge || 0) + dt; const { me, him } = this, r = this.houle; this.foe.guard = (this.garde0 ??= this.base.id === 'pirate' ? this.base.guard : this.foe.guard) * (1 - 0.22 * r);
      if (!this.bind && !this.calm) { if (me.state !== 'lunge') me.z = clamp(me.z + r * 0.36 * dt, Math.min(me.z, -PISTE + 0.4), Math.max(me.z, him.z - NEAR - 0.2)); if (him.state !== 'lunge' && me.state !== 'lunge') him.z = clamp(him.z + r * 0.16 * dt, me.z + NEAR, Math.max(him.z, PISTE - 0.6)); }
    } else this.garde0 = undefined;
    if (this.tourne) { this.tourne = Math.min(1, this.tourne + dt / 0.36); if (this.tourne >= 1) this.tourne = 0; }
    if (this.don === 'gaspard') { const a = this.tours; this.tours += dt / (5.6 - 0.45 * Math.min(2.4, this.rude)); if (Math.floor(a * 2 + 0.03) !== Math.floor(this.tours * 2 + 0.03)) this.emit('don', { id: this.base.id, don: this.don, eblouit: true }); }
    if (this.don === 'leila') {      // la ronde : elle tourne autour de toi, et passe d'un côté à l'autre d'un seul élan
      const { him } = this, serie = this.vague > 0 || him.state === 'prep', w = serie ? 13 : 4.2; if (!this.over && him.state === 'guard' && !(him.baisse > 0) && !him.plan && (this.coteT -= dt) <= 0) { this.cote = -this.cote; this.coteT = 1.5 + 1.6 * this.rng(); }
      const but = this.calm ? 0 : this.cote * RONDE * (this.over ? 0.6 : 1); this.thetaV += ((but - this.theta) * w * w - 2 * 0.85 * w * this.thetaV) * dt; this.theta += this.thetaV * dt;
    }
    if (this.don === 'aldric' && !this.over && !this.calm && !this.egide && !this.prie) this.egideT -= dt;
    if (this.don === 'edmund') this.canne(dt);
    if (this.don === 'triana') {
      const { me } = this; this.prisT = Math.max(0, this.prisT - dt); if (this.dagueT > 0 && (this.dagueT -= dt) <= 0 && !this.over) this.emit('don', { id: this.base.id, don: this.don, ecarte: true });
      if (me.state !== 'lunge') this.piege = false; else if (this.piege && !this.lis && !this.over && me.t > me.dur * 0.5 && (this.reste[0] < 0.42 || me.t > me.dur)) { if (this.reste[0] < 0.6) this.prend(); else this.piege = false; }
    }
    super.step(dt); if (this.him.gauche && !this.over && (this.bind || ['guard', 'dash'].includes(this.him.state))) this.main(false); if (this.over && this.suspens > 0) this.pleut(); if (this.over && this.nuit) this.jour(); if (this.over && this.fixe > 0) this.pose(); if (this.over) { this.range = 0; this.croc = 0; }
  }
  /** Une légende ne se laisse pas noyer : plus tu martèles, mieux elle t'attend. L'androïde, elle, compte tes bottes : la même, encore, et sa garde est déjà faite ; une neuve la surprend. */
  plan() {
    if (this.don === 'triana' && !this.calm) this.piege = !this.him.gauche && !this.tour;      // garde fermée, la dague attend ; bien lue, elle s'est trompée de côté ; et lancée, elle ne garde plus rien
    if (['kassandra', 'devika'].includes(this.don) && !this.calm) { this.piege = this.don === 'devika' ? !this.tour && !['lunge', 'prep'].includes(this.him.state) : !this.tour && this.couvert; if (this.piege) return; }
    // On n'entre pas pendant qu'une jumelle arme : l'autre l'a prévenue
    if (this.don === 'jumelles' && !this.calm && this.him.state === 'prep' && !this.tour) { this.lis = null; this.chassee = 0.001; this.him.plan = { on: true, k: 9, t: 0, parry: true, read: 1 }; this.him.want = this.me.line; this.go(this.him, 'guard'); return; }
    if (this.calm) return super.plan();
    const { me, foe } = this, w = this.coups = (this.coups || []).filter((t) => this.age - t < 2.6), k = Math.max(0, w.length - 1), e = { ...foe, guard: Math.min(1.5, foe.guard * (1 + 0.22 * k)), stop: foe.stop * 0.5 ** k, counter: Math.min(1.6, foe.counter * (1 + 0.3 * k)) }; w.push(this.age);
    if (this.don === 'astronaute') { const sig = `${me.kind}|${me.line}`, n = this.mem2.filter((s) => s === sig).length; this.mem2.push(sig); if (this.mem2.length > 6) this.mem2.shift(); e.guard = n ? Math.min(1.5, e.guard * (1 + 0.3 * n)) : e.guard * 0.8; if (n > 1) { e.slip = 0.35; this.emit('don', { id: this.base.id, don: this.don, connu: n }); } }
    if (this.don === 'champion' && this.fixe > 0) Object.assign(e, { guard: e.guard * 0.5, slip: 0 });      // pris sur la préparation : la vraie réponse à un changement de rythme
    if (this.don === 'cowboy' && this.time < 1.6) Object.assign(e, { guard: Math.min(1.5, e.guard * 1.45), counter: Math.min(1.6, e.counter * 1.25) });      // les nerfs du duel : se jeter au signal, elle n'attend que ça
    this.foe = e; super.plan(); this.foe = foe;
  }
  /** L'armure de lumière : la première touche la brise, la seconde compte. */
  brise() {
    const { me, him } = this, p = this.hits.find((h) => !h.who).p, h = this.hits.filter((x) => x.who); this.egide = 0; this.egideT = Math.max(3.4, 7.6 - 2.2 * this.rude); me.sword.pin = null; this.hits = h; this.emit('don', { id: this.base.id, don: this.don, brise: true, p: [...p], tour: this.tour }); if (h.length) return false;
    Object.assign(me, { perce: null, elan: 0, hot: 0, bonus: '' }); this.go(me, 'dash', 0.27, { way: -1, cool: 0.2 }); this.contactZ = null; this.tour = '';
    Object.assign(him, { plan: null, baisse: 0, hiW: 0, tenu: true }); this.go(him, 'parried', 0.6, { ouvert: false, chain: 0 }); him.sword.grip = 0.5; this.next = Math.max(this.next, 0.5); return true;
  }
  touch(...a) { if (['jumelles', 'goro'].includes(this.don) && !a.length && this.me.state === 'parried' && this.hits.length && this.hits.every((h) => !h.who)) { this.hits = []; this.me.sword.pin = null; this.me.A = Math.min(this.me.A, 0.4); return; }      // chassée, la pointe ne touche plus
    if (this.piege && this.don !== 'triana' && !a.length && this.hits.length && this.hits.every((h) => !h.who)) return this.don === 'devika' ? this.balayeLame() : this.sonne(); if (this.piege && !a.length && this.hits.length && this.hits.every((h) => !h.who)) return this.prend(); if (this.don === 'aldric' && this.egide && !this.calm && !a.length && this.hits.some((h) => !h.who) && this.brise()) return; if (this.nuit) this.jour(); super.touch(...a); this.prise = this.time < 1.5 && this.hits.some((h) => !h.who); }
}
