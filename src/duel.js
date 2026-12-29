// L'assaut : les jambes, les intentions, et l'adversaire. Ce que font les lames, c'est steel.js qui le décide.
// Aucune dépendance au rendu : testable seul. Côtés vus par le joueur (-1 gauche, +1 droite).
import { Sword, BLADE, cross, shell, flesh, aimed, mix, sub, add, unit, len, closest } from './steel.js';
export const REACH = 2.3, PISTE = 7, TOUCHES = 5, NEAR = 1.6, FAR = 0.8;
const WALK = { forward: 2.3, back: 2.6, accel: 15 }, DASH = { time: 0.27, fwd: 0.95, back: 1.1, wait: 0.42 };
/** Le moment de vérité : à quelle vitesse coule le temps, et jusqu'où on peut encore rompre (part du délai restante). */
export const MOMENT = { flow: 0.13, suit: 0.42, dodge: 0.06, pres: 0.13, riposte: 0.55, faille: 0.75, lecon: 0.012 };
/** Le une-deux : sa fréquence chez les plus durs, et combien le second regard se raccourcit. */
export const DEUX = { p: 0.85, t: 1 };
const mix1 = (a, b, k) => a + (b - a) * k;
/** Où la main et la lame s'arment avant une coupe : [de côté, haut, devant, part d'épaule], [direction]. */
const ARME = { haut: [[0, 0.3, 0.12, 0.35], [0.1, 0.95, -0.4]], cote: [[0.24, 0.04, 0.24, 0], [0.85, 0.5, -0.22]], fauche: [[0.26, -0.1, 0.24, 0], [1, 0.16, 0.05]], dague: [[0.3, 0.2, 0.2, 0.9], [-0.42, 0.86, 0.3]], croc: [[0.14, 0.42, 0.05, 0.2], [0.1, 0.98, 0.1]] };
/** La même chose quand on tient l'arme à deux mains : les poings restent devant le corps, jamais dans le masque. */
const ARME2 = { haut: [[0, 0.3, 0.32, 0.25], [0.08, 0.9, -0.5]], cote: [[0.2, 0.06, 0.38, 0.25], [0.82, 0.56, 0.05]], fauche: [[0.2, -0.1, 0.4, 0.2], [0.94, 0.16, 0.25]], croc: [[0.2, -0.06, 0.38, 0], [0.62, 0.66, 0.42]] };
/** Sa garde quand rien ne presse, propre à chaque arme : [main (de côté, depuis l'épaule, devant)], [direction]. L'épée droite devant soi, la hache en travers du corps, la lance basse. */
const GARDE2 = { hache: [[-0.14, -0.1, 0.36], [-0.4, 0.88, 0.22]], espadon: [[-0.01, -0.34, 0.36], [-0.02, 0.94, 0.32]], lance: [[0.05, -0.27, 0.42], [0, 0.22, 0.97]], baton: [[0.03, -0.3, 0.44], [-0.62, 0.62, 0.46]], faux: [[-0.06, -0.3, 0.38], [-0.24, 0.94, 0.2]], massue: [[-0.12, -0.16, 0.4], [-0.3, 0.9, 0.3]] };
/** Deux tapes plus rapprochées que ça, c'est marteler. */
const PRESSE = 0.24;
const TRAVEL = 0.42, HOLD = 0.1, DOUBLE = 0.05, H = 1 / 540;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), toward = (v, to, d) => v + clamp(to - v, -d, d);
const ease = (q) => 1 - (1 - clamp(q, 0, 1)) ** 2, smooth = (a, b, x) => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };

/** Les bottes : ce que le joueur collectionne en variant son jeu. */
export const BOTTES = {
  fente: 'Fente', battement: 'Battement et fente', bond: 'Attaque bondie', riposte: 'Parade-riposte', parfaite: 'Riposte éclair', contreRiposte: 'Contre-riposte',
  uneDeux: 'Une-deux', uneDeuxTrois: 'Une-deux-trois', contre: 'Contre-attaque', esquive: 'Esquive et riposte', main: 'À la main', tete: 'Au masque', jambe: 'À la jambe', fer: 'Prise de fer', derobe: 'Dérobement',
};

/** Corps par défaut, quand aucun rendu ne fournit le vrai : mêmes proportions que les modèles. */
export function manikin(p) {
  const { z, dir, L } = p, X = dir, at = (x, y, f) => [x * X, y, z + dir * f];
  return { sh: at(p.gauche || p.gaucher ? -0.14 : 0.14, 1.23 - 0.16 * L, 0.17 + 0.49 * L), arm: 0.56, parts: [['corps', at(0, 0.84 - 0.13 * L, 0.02 + 0.33 * L), at(0, 1.27 - 0.16 * L, 0.05 + 0.46 * L), 0.165], ['tete', at(0, 1.46 - 0.17 * L, 0.08 + 0.52 * L), at(0, 1.5 - 0.17 * L, 0.08 + 0.52 * L), 0.15], ['jambe', at(0.05, 0.78 - 0.13 * L, 0.05 + 0.35 * L), at(0.08, 0.46, 0.27 + 0.72 * L), 0.085]] };
}

export const K = { wait: 1, in: 0.5, flat: 0.08, hand: 0.3, tip: 0.5, low: 0.16, tilt: 0.55, aim: 0.06, opp: 0.13, large: 0.42, att: 0.5, def: 1.4, press: 7, lien: 3.15 };
export class Duel {
  constructor(foe, emit = () => {}, rng = Math.random) {
    Object.assign(this, { foe, emit, rng, score: [0, 0], clock: 0, tapAt: -9, geste: { s: 0, t: -9 }, coteVu: 0, coupVu: 0, gouts: [], goutsP: [], attente: 0, calm: false, rendered: false, first: false, stats: { parades: 0, eclairs: 0, echange: 0 } });
    this.enGarde();
  }
  enGarde() {
    Object.assign(this, { time: 0, over: false, hits: [], slowT: 0, cours: 1, tard: 0, slowFull: 1, slowWait: 0, phrase: 0, quiet: 0, reason: '', mem: {}, bind: null, pressT: 0, leaned: -9, rang: -9, rangK: 0, fakes: 0, spam: 0, wild: 0, actT: 9, scrapeT: 0, bodies: null, lis: null, chassee: 0, fuites: this.fuites || 0 });
    this.input = { walk: 0, hand: 0, idle: 9 }; const rest = this.rest || 0.45; this.rest = rest;
    const p = (dir) => ({ dir, z: -1.75 * dir, v: 0, state: 'guard', t: 0, dur: 0, b: 0, want: 0, hi: 0, hiW: 0, line: 1, lx: 1, L: 0, A: 0, W: 0, full: 1, dip: 0, kind: 'fente', coupe: '', sword: new Sword(dir < 0 ? this.foe.allonge : undefined), clear: false, bladeT: 9, stam: 1 });
    this.me = Object.assign(p(1), { b: rest, cool: 0, feints: 0, charge: 0, early: 0, jumpT: 0, hot: 0, beatT: 0, slip: 0, bonus: '', gx: Math.sign(rest), gy: 0, gT: 9, stam: this.me?.stam ?? 1 });
    this.him = Object.assign(p(-1), { gaucher: !!this.foe.gaucher, b: -0.3, want: -0.3, chain: 0, trick: false, fake: false, plan: null, stam: Math.min(1, (this.him?.stam ?? 1) + 0.35), budget: 0, push: 0, baisse: 0, ouvert: false, b: rest > 0 ? -0.55 : 0.55, want: rest > 0 ? -0.55 : 0.55 });
    this.lecon ||= {}; this.next = this.pause() * 0.6 + (this.lecon.pare ? 1.2 : 0.4); this.mood = 0; this.moodT = 0; this.ouvT = this.lecon.baisse && !this.lecon.pare && !this.lecon.riposte ? 0.6 : this.lecon.pare ? 9 : 0.8 + 1.6 * this.rng() + (2 + 4 * this.rng()) * Math.min(1, 1.5 * this.feu);      // un maître n'offre rien à la remise en garde
    this.bodies = [manikin(this.me), manikin(this.him)];
    for (const [p, i] of [[this.me, 0], [this.him, 1]]) p.sword.set(...this.intent(p, i));
  }
  get gap() { return this.him.z - this.me.z; }
  /** Vrai tant que sa pointe arrive sur moi : c'est ce qui étire le temps. */
  get threat() { return this.him.state === 'lunge' && !this.him.clear; }
  get open() { return !this.over && this.me.state !== 'lunge' && !this.bind && (this.him.state === 'parried' || this.him.state === 'recover'); }
  /** Ce qui sépare mon épaule de son buste. */
  get room() { return this.bodies[1].parts[0][2][2] - this.bodies[0].sh[2]; }
  /** Le geste de parade : un glissé fait depuis qu'il a levé le bras, vers sa lame. C'est lui qui ouvre. */
  get vu() { const { him, me } = this; return this.geste.s === him.line && me.gx === him.line && this.geste.t >= (him.vuT ?? 0); }
  /** Ta lame est tenue, doigt posé, du bon côté : elle te couvre, sans plus. Une lame qui traîne là par hasard n'arrête rien. */
  get sure() { const { me, him, input } = this; return me.gx === him.line && !!input.held && input.hand * him.line > 0.36; }
  /** À toi de jouer : il est ouvert, une tape suffit. « riposte » après une parade ou une esquive, « faille » quand il baisse sa lame. */
  /** La lame part dans tous les sens : la main ne tient plus rien, ni parade ni riposte. */
  get agite() { return this.wild > 2; }
  /** Le bras revient encore : il ne peut pas repartir. */
  get lourd() { const { me } = this; return me.state === 'recover' && me.t < 0.28 || me.state === 'parried' && me.t < Math.min(me.lourd || 0.62, me.dur); }
  /** Le point ne s'allume que s'il reste le temps de le saisir ; allumé, il tient jusqu'au bout (montre). */
  get atoi() { const { me, him } = this; return this.over || this.bind || me.state === 'lunge' || this.lourd || this.slowT > 0 || this.agite || him.tenu && (him.state === 'parried' || him.state === 'recover') ? '' : this.open && (him.state === 'parried' || me.hot > 0) && (this.montre || him.dur - him.t > 0.2) ? 'riposte' : this.faille && (this.montre || this.calm || him.baisse > 0.2) ? 'faille' : ''; }
  /** Il charge de loin : le geste montré est l'esquive (parer marche aussi). */
  get charge() { const { him } = this; return him.kind === 'fleche' && (him.state === 'prep' || him.state === 'lunge'); }
  /** Le pas qui sauve : en arrière ; contre un fauchage, en avant, dans sa garde. */
  get dedans() { return false; }
  repart() { return this.him.dur * 0.3; }
  get sens() { return this.dedans ? 1 : -1; }
  /** La toute première fois devant ce coup-là : le temps attend. */
  get apprend() { return this.lecon[this.leconDe]; }
  get leconDe() { return this.dedans ? 'dedans' : this.charge ? 'esquive' : 'pare'; }
  /** Il cherche le fer : avec lui, et avec lui seulement, les lames peuvent se lier. */
  get fer() { return this.foe.lien >= 0.45; }
  /** Sa garde est tombée : c'est là qu'une attaque passe. */
  get faille() { const { him } = this; return !this.over && !this.bind && him.state === 'guard' && !him.plan && him.hi < -0.45; }
  /** Sa dureté : 0, il laisse le temps ; 1, un maître ; jusqu'à 3,4 quand tu domines (foe.dur, et l'écart au score : mené, il se réveille). Tout ce qui te presse en découle. */
  get rude() { return clamp((this.palier || 0) + 1.35 * clamp((1.12 - this.foe.window) / 0.42, 0, 1) ** 0.8 + (this.foe.dur || 0) + 0.16 * clamp(this.score[0] - this.score[1] - 1, 0, 3), 0, 3.4); }
  /** Ce qu'un maître a de plus, de 0 à 1 : il voit ta lame l'attendre et passe ailleurs, il se referme vite. */
  get feu() { return clamp((this.rude - 0.9) / 2.1, 0, 1); }
  chance(p) { return this.rng() < p; }
  pause() { const [a, b] = this.foe.tempo; return a + this.rng() * (b - a); }
  go(p, state, dur = 0, x) { Object.assign(p, { state, dur, t: 0, clear: false }, x); }
  clash() { this.phrase++; this.quiet = 0; this.stats.echange = Math.max(this.stats.echange, this.phrase); }
  /** De quel côté de ma lame se trouve la sienne, là où elles se croisent. */
  side(a, b) { const d = closest(a.h, a.t, b.h, b.t)[2]; return Math.abs(d[0]) > 0.004 ? -Math.sign(d[0]) : 0; }

  /** Quatre partout : il ne bouge plus, il te fait croire qu'il part. */
  get face() { return this.score[0] === TOUCHES - 1 && this.score[1] === TOUCHES - 1; }
  tire(p, k) { p.stam = clamp(p.stam - k, 0, 1); }

  // --- Le joueur --------------------------------------------------------------
  /** Tape : attaquer. De trop loin, il va d'abord chercher la distance. */
  lunge(interne = false) {
    const { me, him } = this;
    // Marteler ne lance rien : une attaque part d'une main posée. La première tape compte, les suivantes agacent
    const suite = !interne && this.clock - this.tapAt < PRESSE; if (!interne) this.tapAt = this.clock;
    if (this.over || me.state === 'lunge' || this.slowT > 0) return false;      // sa pointe arrive : on pare d'abord, on attaque ensuite
    if (suite) { me.early = 0; this.hate = Math.min(4, (this.hate || 0) + 0.35); this.emit('martele', {}); return false; }
    if (this.lourd || this.threat && !him.vide) { me.early = 0.25; return false; }
    if (this.gap > REACH + FAR + (this.atoi ? 0.55 : me.jumpT > 0 ? 0.35 : 0)) { if (me.charge > 0) return false; me.charge = 1.1; if (this.gap > REACH + 1.2) this.dash(1); return true; }
    const fer = this.bind; if (fer && fer.k < -0.12) { this.unbind('perdu'); return false; }     // partir sous sa pression, c'est lui offrir ta lame
    if (fer) { this.bind = null; if (fer.k > 0.25) Object.assign(me, { hot: 0.1, bonus: 'fer' }); else { him.plan = null; him.want = -fer.s * 0.5; } }
    me.charge = 0; const tour = this.tour = this.atoi; if (tour) this.lecon[tour === 'faille' ? 'baisse' : 'riposte'] = false;
    // Le pouce choisit la ligne ; au repos, il passe là où sa lame n'est pas
    // La pointe file du côté que sa main ne garde pas, quitte à passer sous sa lame
    const beside = this.side(me.sword, him.sword), free = Math.abs(this.input.hand) < 0.35 || this.input.idle >= 0.3, gone = him.state === 'parried' ? Math.abs(him.sword.h[0]) > 0.06 : free && Math.abs(him.b) > 0.35 && him.sword.h[0] * him.b > 0.02;
    const line = gone ? -Math.sign(him.sword.h[0]) : !free ? Math.sign(this.input.hand) : beside ? -beside : 1;
    me.under = gone && beside === line; if (me.under) me.dip = 0.9;
    // Le tireur choisit lui-même où piquer : au corps surtout, au masque parfois, à la jambe rarement et jamais deux fois de suite. Le pouce ne vise pas
    const q = this.rng(), bas = q > 0.9 && !this.bas; me.gy = this.ou ?? (this.calm ? 0 : bas ? -1 : q > 0.66 && q <= 0.9 ? 1 : 0); this.bas = bas;
    const kind = me.hot > 0 ? me.bonus : him.state === 'prep' ? 'contre' : me.jumpT > 0 ? 'bond' : me.beatT > 0 ? 'battement' : 'fente';
    this.go(me, 'lunge', TRAVEL, { line, lx: line, kind, feints: 0, sur: false, perce: null, elan: 0, v: 0, budget: clamp(this.gap - REACH + 0.14, 0, FAR + (tour ? 0.75 : 0.45)), rush: clamp(this.gap - REACH + 0.14, 0, FAR + (tour ? 0.75 : 0.45)) / 0.26, full: clamp(Math.min((this.gap - 1.5) / 0.6, (this.room - 1.38) / 0.45), 0.08, 1), jumpT: 0, hot: 0, tight: clamp((this.room - 1.7) / 0.5, 0.1, 1), handAt: this.input.hand });
    this.hate = Math.min(4, (this.hate || 0) + 1);      // se jeter coup sur coup : il t'attend
    this.habit = kind === this.lastKind ? Math.min(4, (this.habit || 0) + 1) : 0; this.lastKind = kind; me.gx = line; if (!tour && !interne) this.attente = Math.max(0, this.attente - 1.2); if (!fer || fer.k <= 0.25) this.plan(); else him.sword.grip = Math.min(him.sword.grip, 0.45);
    me.sur = !him.plan && (him.state === 'parried' || him.state === 'recover');      // il est ouvert et rien ne vient : ta riposte va au bout
    this.emit('lunge', { line, kind }); return true;
  }
  /** Fin de fente : la jambe arrière pousse encore tant que la pointe, libre, n'a pas trouvé le corps. */
  glide(p, i, dt) { if (!p.vide && !p.perce && p.t > p.dur * 0.62 && !p.sword.pin && p.bladeT > 0.12 && this.gap > NEAR + 0.2 && (this.bodies[1 - i].parts[0][2][2] - p.sword.t[2]) * p.dir > 0) p.z += p.dir * 2.6 * dt; }
  // --- Ton attaque : il répond, tu lis -----------------------------------------------
  /** Il voit partir ta pointe et ferme un côté. Presque toujours celui où tu vas ; parfois l'autre, s'il croit que tu vas changer. Il apprend ce que tu aimes. */
  barre() {
    const { me, him, lis } = this, change = this.gouts.reduce((a, v) => a + v, 0), p = this.guard ? 1 : clamp(0.62 - 0.1 * change, 0.25, 0.9);
    lis.c = this.lecon.passe || this.chance(p) ? me.line : -me.line; lis.vu = true; lis.g = this.geste.t; him.want = lis.c * 0.85; him.hiW = me.hi; him.fast = true; if (him.state === 'prep') this.go(him, 'guard'); him.plan = { on: true, k: 9, t: 0, parry: true, read: 1 }; this.emit('guarding', { line: lis.c, libre: -lis.c });
  }
  /** Le temps se retient : sa lame a choisi. Glisse du côté qu'elle laisse libre ; si tu y es déjà, laisse filer. */
  lit(d) {
    const { me, lis } = this; if (me.state !== 'lunge' || this.over || this.bind) { this.lis = null; return; }
    if (!lis.vu) { if (me.t > lis.quand) this.barre(); return; }
        if (!lis.on) { if (me.t < lis.quand + 0.075) return; Object.assign(lis, { on: true, t: lis.full = Math.max(clamp(0.54 - 0.07 * this.rude, 0.36, 0.5), 0.95 - 0.25 * this.rude) * (lis.c === me.line ? 1 : 0.6) }); this.emit('slow', { on: true, line: -lis.c, moi: true }); }
    const geste = this.geste.t > lis.g ? this.geste.s : 0; if (!this.lecon.passe) lis.t -= d;
    if (this.lecon.passe && geste === lis.c) { lis.g = this.geste.t; this.emit('faux', {}); return; }
    if (geste || lis.t <= 0) this.tranche(geste || me.line);
  }
  /** Le choix est fait : la pointe passe, ou il la chasse. */
  tranche(cote) {
    const { me, him, lis } = this, change = cote !== me.line, passe = cote === -lis.c && !(this.agite && !this.calm); this.lis = null; this.lecon.passe = false; this.emit('slow', { on: false, acted: true, moi: true });
    this.gouts.push(change ? 1 : -1); if (this.gouts.length > 4) this.gouts.shift();
    if (change) { me.line = cote; me.dip = 1; me.feints++; this.clash(); this.emit('degage', { line: cote }); } me.gx = me.line; him.dip = 0;
    if (!passe) { this.chassee = 0.001; him.want = lis.c; return; }
    if (lis.n > 1) { this.lis = { n: lis.n - 1, quand: (me.t = me.dur * 0.3) + 0.05 }; return; }      // il se reprend et ferme encore : il faut le relire
    him.plan = null; him.want = lis.c; this.tour = 'lu'; me.sur = true; me.t = Math.min(me.t, me.dur * 0.55); this.next = Math.max(this.next, 0.4);
  }
  /** Un morceau de son corps : [zone, a, b, rayon]. */
  part(zone) { return zone === 'main' ? this.forearm(1) : this.bodies[1].parts.find((x) => x[0] === zone); }
  /** Ce qui reste entre ma pointe et ce qu'elle vise : [mètres, point du corps, zone]. */
  get reste() {
    const t = this.me.sword.t, but = this.me.perce, veut = this.me.hi > 0.25 ? 'tete' : this.me.hi < -0.6 ? 'jambe' : 'corps'; let best = [9, null];
    for (const [z, p, q, r] of but ? [this.part(but)] : this.bodies[1].parts) { const ax = sub(q, p), k = clamp((ax[0] * (t[0] - p[0]) + ax[1] * (t[1] - p[1]) + ax[2] * (t[2] - p[2])) / (ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2 || 1), 0, 1), c = mix(p, q, k), d = sub(t, c), l = len(d) - r; if (l + (z === veut ? 0 : 0.04) < best[0]) best = [l, add(c, unit(d), r), z]; }
    return best;
  }
  /** La pointe est à quelques centimètres et rien ne l'arrête : le bras et la jambe finissent, elle entre. D'un seul élan. */
  enfonce(zone) {
    this.contactZ = null;
    const { me, him } = this, [d] = this.reste, [, u, v] = this.part(zone), p = mix(u, v, clamp((me.sword.t[1] - u[1]) / (v[1] - u[1] || 1), 0.1, 0.9)); Object.assign(me, { perce: zone, perceT: this.time, elan: Math.max(0, d) + 0.1, A: 1, t: Math.min(me.t, me.dur * 0.8) }); me.sword.grip = 1; him.plan = null; this.next = Math.max(this.next, 0.5);
    me.sword.vt = unit(sub(p, me.sword.t)).map((v) => v * 6); me.sword.vt[2] = Math.max(3, me.sword.vt[2]); this.emit('pique', {});
  }
  dash(dir) {
    const { me } = this;
    const rompre = dir === this.sens && this.slowT > 0, prescrit = this.charge || this.dedans, juste = rompre && this.slowT > this.slowFull * MOMENT.dodge && (prescrit || this.calm || !(this.fuites >= 1.6));
    if (this.over || !rompre && (me.cool > 0 || me.state !== 'guard')) return false;
    if (rompre && !juste) this.him.budget = Math.max(this.him.budget, 1.7);      // reculer encore et encore : il a compris, il suit. Là, il faut parer
    if (juste) { const charge = prescrit; this.vive(); this.lecon[this.leconDe] = false; Object.assign(this.him, { vide: true, trick: false, budget: 0, tenu: !charge && this.him.tenu || !this.calm && this.chance(0.32 * (this.fuites || 0) + (charge ? 0 : 0.12 * this.rude)) }); if (!charge) this.fuites = Math.min(3, (this.fuites || 0) + 1); }      // rompre à temps : son élan est déjà parti, il finit dans le vide
    this.go(me, 'dash', DASH.time, { way: dir, cool: DASH.wait, v: dir * 2 }); if (dir > 0) me.jumpT = 0.6;
    this.emit('dash', { dir, esquive: juste && !!this.him.vide }); return true;
  }

  // --- Lui : les mêmes muscles que toi, avec ses réflexes ------------------------
  /** Il voit partir ton attaque et choisit : parer, rompre, ou se faire prendre. */
  plan() {
    const { foe, him, me } = this; this.lis = null; this.chassee = 0; if (this.calm && this.guard === undefined || him.state === 'lunge') return;
    // La règle ne ment jamais : quand le point est là, ça passe. Sinon il répond, et c'est à toi de le lire
    if (this.guard !== undefined ? !this.guard : this.tour) return;
    if (him.state === 'prep' && !him.fake && this.chance(foe.stop * 0.22 * 0.4 ** Math.max(0, this.hate - 1))) return;      // pris pendant qu'il prépare : rare, et jamais en se jetant
    if (him.state === 'guard' && this.guard === undefined && this.chance(foe.slip * 0.35)) { this.go(him, 'dash', DASH.time, { way: 1 }); this.emit('foeDash', { dir: -1 }); }
    // À froid, sa garde est prête : il se reprend une fois, parfois deux. Juste après une parade, une esquive, un fer battu, il n'en a pas le temps
    const chaud = him.state === 'parried' || him.state === 'recover' || me.hot > 0; let n = 1;
    if (this.guard === undefined && !this.lecon.passe) { if (this.chance(chaud ? (him.tenu ? 0.3 : 0) + 0.35 * foe.follow * this.feu : clamp(0.62 + 0.4 * foe.follow, 0, 0.97))) n++; if (n > 1 && !chaud && this.chance(0.4 * this.feu)) n++; if (!chaud && me.stam < 0.45 && n < 3) n++; }      // à bout de souffle, la pointe est lente : il a le temps de se reprendre encore
    this.lis = { n, quand: me.dur * 0.12 };
  }
  attack(kind = 'fente', k = 1, line = 0, chain = null) {
    const { foe, him, me } = this, mine = this.side(him.sword, me.sword); if (this.lecon.pare && kind === 'fleche') kind = 'fente';
    // Il cherche l'ouverture : le côté que ta lame ne garde pas
    // ou force le passage là où elle ne fait que traîner : regarde la sienne, pas la tienne
    line = line || (this.calm || this.lecon.pare ? Math.abs(me.b) > 0.25 ? -Math.sign(me.b) : mine ? -mine : this.chance(0.5) ? 1 : -1 : me.gx * (this.chance(clamp(0.54 - 0.07 * this.goutsP.reduce((a, v) => a + v, 0), 0.25, 0.8)) ? -1 : 1));
    if (chain === null) { chain = 0; while (chain < 2 && this.chance((foe.chain + (this.calm ? 0 : 0.2 * this.rude)) * 0.75 ** chain)) chain++; if (kind === 'fleche') chain = 0; }
    if (kind !== 'riposte') this.reason = ''; if (kind !== 'suite') this.assauts = (this.assauts || 0) + 1;
    him.vuT = this.clock; this.go(him, 'prep', foe.tell * k * (this.calm ? 1 : 1 - 0.14 * Math.min(2.4, this.rude)) * (kind === 'fleche' ? 1.25 : 1), { kind, line, chain, fake: !this.calm && kind === 'fente' && !this.lecon.pare && this.chance(this.face && this.fakes < 2 && foe.feinte > 0.05 ? 0.6 : foe.feinte), ouvert: false, double: false, hiW: this.calm || !this.chance(foe.nuance) ? 0 : this.chance(0.5) ? 0.7 : -0.7, want: line * 0.75, trick: !this.lecon.pare && kind !== 'fleche' && this.chance(this.calm ? foe.trick : Math.min(0.7, foe.trick * mix1(0.4, 1.7, this.rude) + 0.12 * this.lasse)), plan: null, fast: true, baisse: 0 });
    // Chaque coup a son tempo : franc, vif, ou lourd et retenu
    him.tempo = this.calm ? 0 : [0, 0, 1, 2][Math.floor(this.rng() * 4)];
    if (mine === line) him.dip = 1;                                     // il passe dessous pour changer de ligne
    this.emit('prepare', { line, kind });
  }
  /** Il relâche sa garde : plus il est fort, plus c'est rare et bref. */
  ouvre() { const { him, foe } = this; this.assauts = 0; this.ouvT = 0.9 + 1.7 * foe.guard + 1.8 * this.rude + 4 * this.feu + 8 * Math.max(0, Math.min(1, foe.guard) - 0.89) + (0.8 + 2 * this.rude) * this.rng() + 2.5 * this.lasse; him.baisse = clamp(1.4 - 0.62 * foe.guard, 0.6, 1.3) * Math.max(0.5 - 0.2 * this.feu, 1 - 0.38 * this.rude); this.emit('baisse', {}); }
  think(dt) {
    const { him, foe, me } = this;
    // Il baisse sa garde : un vrai moment, franc et tenu, où il ne fait rien d'autre. C'est ton tour
    if (him.baisse > 0) { him.v = toward(him.v, 0, 14 * dt); him.hiW = -0.85; him.want = him.b; him.fast = true; this.next = Math.max(this.next, 0.35); if (me.state !== 'lunge' && (him.baisse -= dt) <= 0) { him.hiW = 0; this.emit('ferme', {}); } return; }
    if (!him.plan?.on && (this.moodT -= dt) <= 0) { this.moodT = 1.3 + this.rng() * 1.3; this.mood = this.face ? 0 : (this.rng() - 0.42) * 0.95; if (this.chance(0.42)) { him.want = (him.want > 0 ? -1 : 1) * 0.55; him.fast = true; } him.hiW = this.chance(foe.nuance * 0.35) ? 0.6 : 0; }
    if (this.calm) { him.v = toward(him.v, 0, 12 * dt); return; }
    const pose = (this.hate || 0) < 1.2 && this.wild < 1.4, du = pose && this.assauts >= 3 + Math.round(3 * this.rude), d = this.gap - (du ? REACH + 0.35 : foe.reach + foe.dist + this.mood * foe.dance), max = foe.speed * 1.7;
    him.v = toward(him.v, me.charge > 0 || me.state === 'lunge' ? 0 : clamp(-d * 5, -max, max * 0.9 * clamp((4.2 - him.z) / 1.5, 0, 1)), 13 * dt);
    if (me.state === 'lunge') return;      // tu attaques : c'est ton tour, il se défend
    if (pose && ((this.ouvT -= dt) <= 0 || du) && !him.plan && him.sword.grip > 0.6 && this.gap < REACH + FAR - 0.05 && this.gap > NEAR + 0.2) { this.ouvre(); return; }
    if ((this.next -= dt) > 0 || du || him.sword.grip < 0.6) return;      // il te doit une ouverture : il s'approche, et baisse sa lame. À qui martèle ou agite, il n'offre rien
    this.next = this.pause(); const r = this.rng();
    if (this.gap > foe.reach + 0.85) {
      if (this.gap < foe.reach + 2 && r < foe.fleche) this.attack('fleche'); else { this.go(him, 'dash', DASH.time, { way: -1 }); this.emit('foeDash', { dir: 1 }); this.next = 0.12 + this.rng() * 0.25; }
    } else if (this.gap < K.lien - 0.1 && this.fer && r < foe.lien && me.state === 'guard') { const s = this.side(him.sword, me.sword) || 1; him.want = s; him.fast = true; if (this.chance(0.3 + foe.lien)) { him.push = 0.7; this.next = 0.85; } else this.next = 0.14 + this.rng() * 0.2; }     // il bat ta lame, puis il part
    else this.attack(r > 0.86 - foe.fleche * 0.5 ? 'fleche' : 'fente');
  }

  // --- Le temps -----------------------------------------------------------------
  /** Lire tôt l'ouvre ; lire au dernier moment te sauve, sans plus. Plus il est fort, plus il faut être vif. */
  vive() { this.him.tenu = !this.calm && !this.apprend && this.slowT > 0 && this.slowT < this.slowFull * Math.min(0.55, 0.45 * this.rude); this.him.tard = this.him.tenu; if (!this.calm && !this.apprend && !this.lecon.riposte && this.chance(Math.min(0.75, Math.min(0.48, 0.08 + 0.4 * this.foe.counter) + 0.12 * this.lasse))) this.him.tenu = true; }      // paré, il se referme parfois aussitôt : pas de point, il faudra passer sa parade
  /** Le bon geste, fait à temps : la lame part fermer la ligne, un demi-pas en arrière lui en laisse la place. */
  lire(passif = false) {
    if ((this.agite || this.him.faute) && !this.apprend) return;      // la lame part dans tous les sens : ce n'est pas une parade
    const { me, him } = this; if (me.state === 'lunge' || him.vide || !this.threat) return;
    this.vive(); if (passif && !this.calm && !this.apprend) him.tenu = true; him.lu = true; this.fuites = 0; if (!this.calm) this.attente = Math.min(3.5, this.attente + 0.15); this.lecon[this.leconDe] = false; Object.assign(me, { gx: him.line, gy: 0, gT: 0, slip: clamp(0.3 - 0.12 * (this.gap - 1.9), 0.12, 0.3) }); this.emit('rompt', { line: him.line });
  }
  /** Il a vu partir une attaque simple et sa parade est lancée : elle ne passera pas. Une feinte, si. */
  get prevue() { return this.me.state === 'lunge' && this.chassee > 0; }
  /** Là où ma lame doit aller pour arrêter la sienne : [main, pointe]. */
  get garde() { const { me, him } = this; return this.intent({ ...me, b: him.line, hi: him.hi, hiW: him.hi, A: 0, W: 0, dip: 0 }, 0); }
  /** Un glissé, c'est un changement de côté, ou un nouvel élan du même côté (input.coup, compté par le pouce). */
  sens1() {
    const { input } = this, c = input.held && Math.abs(input.hand) > (input.walk ? 0.7 : 0.36) ? Math.sign(input.hand) : 0, neuf = c && (c !== this.coteVu || (input.coup || 0) !== this.coupVu); this.coupVu = input.coup || 0; this.coteVu = c; if (neuf) { const h = this.him, utile = this.threat && !h.lu && !h.faute || this.slowT > 0 || this.lis?.on || this.bind || h.state === 'prep' && c === h.line; if (!utile || this.wild > 1.6) { this.wild = Math.min(6, this.wild + 1); if (this.agite && this.wild - 1 <= 2) this.emit('agite', {}); }
      this.geste = { s: c, t: this.clock }; if (this.me.state !== 'lunge') { const change = this.me.gx !== c; this.me.gx = c; this.me.gT = 0; if (change) this.emit('garde', { line: c }); } }
  }
  /** Avance d'un temps réel ; rend le temps de jeu écoulé. Tout va à vitesse réelle, sauf le moment de vérité :
   *  sa pointe part vers toi, le temps se fige presque, tu pares ou tu romps, et tout repart d'un coup. À qui agite sa lame, il échappe. */
  tick(real) {
    let sum = 0;
    for (let r = real; r > 1e-6; r -= 1 / 120) {
      const d = Math.min(r, 1 / 120), { foe, him, me, input } = this; this.actT += d; this.clock += d; this.sens1(); if (this.lis) this.lit(d); if (this.threat && !him.lu && !him.vide && !him.faute && me.state !== 'lunge' && !(this.slowT > 0)) { if (this.vu && me.gT < 0.6) this.lire(); else if (this.sure && him.t > him.dur * 0.4) this.lire(true); }
      if (this.slowT > 0) {
        // Un geste, un seul : le bon relance le temps et pare, le mauvais t'engage du mauvais côté
        const g = this.geste, neuf = g.t > this.slowD || g.t >= (him.vuT ?? 0) && g.s === him.line ? g.s : 0, side = neuf, acted = side === him.line || me.state !== this.slowAt;
        if (side && side !== him.line && g.t !== this.slowBad) { if (!this.apprend) { this.slowT = 0; him.faute = true; } this.faute = him.line; this.emit('faux', {}); this.slowBad = g.t; } if (this.apprend) this.slowT = Math.max(this.slowT, this.slowFull * 0.5);      // la première fois, le temps attend
        if ((this.slowT -= d) <= 0 || !acted && this.slowT < this.slowFull * 0.45 && this.sure && !him.faute && !this.apprend || acted || this.over || !this.threat) { if (side === him.line) this.lire(); else if (!acted && this.sure && !him.faute) this.lire(true); else if (!acted) this.tard = 0.1; this.slowT = 0; this.slowWait = 0.05; this.emit('slow', { on: false, acted }); }
      } else if (this.tard > 0 && this.threat && !him.lu && !him.faute && this.vu) { this.tard = 0; this.lire(); }      // un cheveu trop tard : on ne chipote pas
      else if ((this.tard -= d, this.slowWait -= d) <= 0 && !this.over && this.threat && !him.vide && !him.faute && !him.lu && me.state !== 'lunge' && him.t > him.dur * [0.24, 0.34, 0.2][him.tempo || 0] && him.t < him.dur * 0.55 && (!him.moments || him.moments < 2 && him.line !== him.vuL)) {
        this.slowT = this.slowFull = Math.max(clamp(0.52 - 0.07 * this.rude, 0.34, 0.5) - (him.moments ? 0.03 : 0), Math.max(0.14, 1.25 * 0.3 ** this.rude) * (him.moments ? DEUX.t * (1 - 0.7 * this.feu) + (1 - DEUX.t) : 1) * (this.wild > 2.2 ? 0.6 : 1) * (him.moments ? mix1(0.9, 0.72, Math.min(1, this.rude)) : 1) * [1, 0.85, 1.12][him.tempo || 0] * (this.presto && this.vague > 1 ? 0.8 : 1)) * (1 - 0.13 * this.lasse); him.moments++; him.vuL = him.line; this.slowAt = me.state; this.slowD = this.clock; this.slowBad = 0; { const m = -Math.sign(me.gx) === him.line ? 1 : -1; this.goutsP.push(m); if (this.goutsP.length > 5) this.goutsP.shift(); } this.emit('slow', { on: true, line: him.line, tempo: him.tempo || 0, kind: him.kind, encore: him.moments > 1 });
      }
      if (!(this.slowT > 0) && !this.lis && this.avalider && !me.sword.pin && !(him.plan?.on && me.bladeT < 0.12) && !this.prevue && me.t > me.dur * 0.3) {
        // C'était à toi : même si son fer traîne sur le chemin, la pointe passe
        const [r, , z] = this.reste; if (this.contactZ || r < MOMENT.pres || this.tour && r < 0.8 && me.t > me.dur * 0.8) this.enfonce(this.contactZ || z);
      } else if (me.state !== 'lunge') this.contactZ = null;
      // Le temps ne saute jamais d'une vitesse à l'autre : il se retient, puis repart
      const tour = this.calm ? '' : this.atoi, attend = tour && (tour === 'riposte' ? this.lecon.riposte && him.t > 0.2 : this.lecon.baisse && him.hi < -0.7);
      const vise = this.lis?.on ? (this.lecon.passe ? 0.001 : MOMENT.flow) : this.slowT > 0 ? (this.apprend ? 0.001 : MOMENT.flow) : him.lu && this.threat && !him.met ? this.presto ? 0.8 : MOMENT.suit : attend ? MOMENT.lecon : tour === 'faille' || him.t > 0.1 ? MOMENT[tour] || 1 : 1;
      this.cours += (vise - this.cours) * (1 - Math.exp(-d / (vise < this.cours ? 0.02 : me.perce ? 0.03 : 0.07)));
      const s = d * this.cours; this.step(s); sum += s; this.montre = !!this.atoi;
    }
    if (!this.rendered) { this.steel(sum, [manikin(this.me), manikin(this.him)]); }
    return sum;
  }
  step(dt) {
    const { me, him } = this;
    this.time += dt; this.quiet += dt; this.hate = Math.max(0, (this.hate || 0) - dt * 0.6); this.fuites = Math.max(0, this.fuites - dt * 0.05); if (this.quiet > 1.6) this.phrase = 0; this.spam = Math.max(0, this.spam - dt * 1.5);
    // Agiter la lame sans arrêt desserre la main : elle ne pare plus et ne touche plus
    this.wild = Math.max(0, this.wild - dt * 1.1);
    this.input.idle += dt; if (!this.input.held && this.input.idle > 0.22) this.input.hand = 0;
    if (him.lu && him.state === 'lunge' && !him.met && this.time) him.t -= dt * 0.55;      // sa lame est lue : la tienne a le temps d'arriver
    if (this.chassee && me.state === 'lunge') { if (me.t > me.dur * 0.75) me.t = me.dur * 0.75; if ((this.chassee += dt) > 0.13) this.chasse = true; } else this.chassee = 0;
    for (const p of [me, him]) {
      const s = p.sword, top = p === him ? 0.55 + 0.45 * him.stam : clamp(1.3 - 0.24 * this.wild, 0.2, 0.6 + 0.4 * me.stam); s.grip = toward(s.grip, top, (p === me ? 3.2 : 2.4) * dt); p.bladeT += dt; p.t += dt; p.dip = Math.max(0, p.dip - dt * 6);
      // La pointe plonge d'abord, change de côté ensuite
      if (p.state !== 'lunge') p.lx = p.line; else if (p.dip < 0.72) p.lx = toward(p.lx, p.line, 22 * dt);
      if (p.state === 'lunge' && !(this.over && this.time > this.overAt + 0.4)) { p.A = Math.max(p.A, p.coupe ? smooth(0.1, p.coupe === 'fauche' ? 0.7 : 0.6, p.t / p.dur) : smooth(0, 0.5, p.t / p.dur)); p.L = Math.max(p.L, p.full * smooth(0.12, 1, p.t / p.dur)); p.W = toward(p.W, 0, 9 * dt); }
      // Écarté en pleine attaque, l'élan l'emporte encore : il s'effondre vers l'avant avant de se relever
      else { const hold = this.over && this.time < this.overAt + 0.4; p.A = hold ? p.A : toward(p.A, 0, (p.state === 'recover' && p.t < 0.06 ? 0 : 6) * dt); p.L = hold ? p.L : p.state === 'parried' && !p.ouvert && p.t < p.dur * 0.55 ? toward(p.L, Math.max(p.L * 0.6, (p === me ? him : me).state === 'lunge' ? 0 : 0.42 * clamp((this.gap - 1.95) / 0.35, 0, 1)), 3 * dt) : toward(p.L, 0, 3.4 * dt); p.W = toward(p.W, p.state === 'prep' ? 1 : p === him && this.bind?.wind > 0 ? 0.8 : 0, 7 * dt); }
    }
    him.wide = me.state === 'lunge' ? Math.max(0, (him.wide ?? 1) - 9 * dt) : 1;      // si tu pars en même temps, il coupe au plus court
    him.stam = Math.min(1, him.stam + dt * 0.05); me.stam = Math.min(1, me.stam + dt * 0.09);
    if (this.over) return;
    if (this.bind) this.lutte(dt); else this.lier(dt); this.stepMe(dt); if (this.apprend && this.slowT > 0) him.t -= dt; else if (!this.bind) this.stepHim(dt);      // la première parade : sa pointe attend vraiment
    if (this.hits.length && (this.hits.length > 1 || this.time - this.hits[0].t > DOUBLE)) this.touch();
    else if (me.z < -PISTE) { this.reason = 'sortie'; this.touch(false, true); } else if (him.z > PISTE) { this.reason = 'sortie'; this.touch(true, false); }
  }
  stepMe(dt) {
    const { me, him, input } = this; for (const k of ['hot', 'cool', 'jumpT', 'beatT']) me[k] = Math.max(0, me[k] - dt);
    // Une garde nette : le geste choisit un côté et une hauteur, la lame s'y cale et y reste
    const x = clamp(input.hand, -1, 1), on = Math.abs(x) > (input.walk ? 0.7 : 0.36), line = on ? Math.sign(x) : me.gx;
    me.held = on; me.gT += dt; if (me.state !== 'lunge') me.gy = 0; if (line !== me.gx) { if (me.state !== 'lunge') this.emit('garde', { line }); me.gT = 0; me.gx = line;
      // Geste juste mais tardif : comme un vrai tireur, il pare en rompant, et ce demi-pas rend à la lame le temps de fermer
      if (this.threat && line === him.line && me.state !== 'lunge' && him.t > him.dur * 0.25 && me.slip <= 0) { me.slip = 0.16; this.emit('rompt', { line }); } }
    if (me.slip > 0) { me.slip -= dt; me.z = Math.max(-PISTE + 0.3, me.z - 2.6 * dt); }
    this.rest = me.gx * 0.5; const good = me.gx === him.line && (this.threat || him.state === 'prep');
    let goal = on || me.gT < 0.3 || good ? me.gx : this.rest + x * 0.35;
    // Du bon côté : la lame attend à l'intérieur de la sienne, puis la chasse dès qu'elles se croisent
    if (good && me.bladeT > 0.12 && me.sword.t[2] - him.sword.t[2] < K.wait) goal = him.line * clamp(him.sword.t[0] * him.line / K.tip - K.in, -0.6, Math.abs(goal));
    // Sa lame s'est glissée à l'intérieur : la mienne se referme et la chasse de l'autre côté
    if (good && this.threat && this.wild < 2.5 && me.sword.t[2] - him.sword.t[2] > 0.15 && this.side(me.sword, him.sword) === -him.line) goal = -him.line;
    if (this.bind) goal = this.bind.s * (0.55 * this.bind.k + 0.28);
    me.b = toward(me.b, goal, (this.threat ? Math.max(18, 32 - 5 * this.wild) : 20) * dt);
    // Sans hauteur choisie, le poignet accompagne de lui-même la lame qui arrive
    me.hiW = this.bind ? 0.1 : him.lu && this.threat ? him.hi : this.threat ? him.hi * 0.65 : me.gy;
    me.hi = toward(me.hi, me.hiW, (him.lu ? 30 : 14) * dt);
    if (me.state === 'lunge') {
      const go = Math.min(me.budget, me.rush * dt, Math.max(0, this.gap - NEAR)); if (me.t < me.dur && me.budget > 0) { me.z += go; me.budget -= go; }
      if (me.elan > 0) { const v = Math.min(me.elan, 3.6 * dt); if (this.room > 1.68) me.z += v; me.elan -= v; } this.glide(me, 0, dt);
      // Corps à corps : il recule en tendant le bras, pour que la pointe garde sa place
      const { room } = this; const veut = me.perce ? 1.68 : 1.4; if (room < veut && !me.sword.pin && me.z > -PISTE + 0.4) me.z -= Math.min(veut - room, (me.perce ? 5 : 2.4) * dt);
      // Validée, elle touche : si le bras a bougé d'un cheveu, la pointe le suit
      if (me.perce && !this.hits.length && this.time - me.perceT > 0.07) { const [z, a, b, r] = this.part(me.perce), m = mix(a, b, 0.5), n = unit(sub(me.sword.t, m)), off = n.map((v) => v * r); me.sword.pin = { zone: z, off, k: 0.5 }; this.hits.push({ who: 0, t: this.time, zone: z, p: add([...m], off), n, into: 4 }); return; }
      if (me.t >= me.dur + HOLD) { const touched = me.bladeT < 0.3; this.reason ||= touched ? 'pare' : 'court'; this.tire(me, 0.22); this.go(me, 'recover', 0.4); this.emit('missed', { parried: touched }); if (!this.calm && this.chance(this.foe.punish) && him.state === 'guard') this.attack('riposte', 0.5, 0, 0); }
      return;
    }
    if (me.early > 0) { const e = me.early; me.early = 0; if (this.lunge(true)) return; me.early = Math.max(0, e - dt); }
    if (me.charge > 0 && (me.charge -= dt) > 0 && this.gap < REACH + 0.65 && me.state === 'guard') { me.charge = 0; if (this.lunge(true)) return; }
    if (this.bind) { if (input.walk < -0.3) { if ((this.bind.away += dt) > 0.12) this.unbind('rompu'); } else { const d = (this.gap - 2.4) * Math.min(1, 6 * dt); me.z += d * 0.5; him.z -= d * 0.5; } return; }
    if (me.state === 'dash') {
      const d = me.way > 0 ? DASH.fwd : -DASH.back; me.z = Math.min(me.z + d * (ease(me.t / me.dur) - ease((me.t - dt) / me.dur)), Math.max(me.z, him.z - NEAR)); if (me.t >= me.dur) this.go(me, 'guard'); return;
    }
    const near = him.state === 'prep' || him.state === 'lunge' ? 0 : him.state === 'parried' && me.z > -5.5 ? clamp((this.gap - 2.75) * 3, -0.9, 0) :     // il tombe sur toi : un demi-pas de retrait donne sa place à la riposte
      this.gap > 3 ? Math.min(0.75, (this.gap - 2.75) * 1.4) * (this.suit ?? 1) : this.gap < 2.35 && me.z > -4.5 ? -0.35 : 0, walk = me.charge > 0 ? 1 : (this.atoi ? Math.max(0, input.walk) : input.walk) || (this.calm ? 0 : near);
    me.v = toward(me.v, walk * (walk > 0 ? WALK.forward : WALK.back), WALK.accel * dt);
    if (me.state !== 'guard' && me.t >= me.dur) this.go(me, 'guard');
    me.z = Math.min(me.z + me.v * dt * (me.state === 'guard' ? 1 : 0.55), Math.max(me.z, him.z - NEAR));
  }
  stepHim(dt) {
    if (this.foe.deux) { const { him: h, me: m } = this, q = h.state === 'guard' && m.state !== 'lunge' && !this.bind && !(h.baisse > 0) && h.hi > -0.3 && !this.over ? 1 : 0; h.leve = toward(h.leve ?? 1, q, dt * (q ? 4 : 15)); }      // au repos l'arme se redresse ; au premier danger elle retombe en ligne
    const { him, foe, me } = this, s = him.state;
    // Il a lu la feinte : sa lame revient d'abord à l'intérieur, et ne ferme qu'une fois la tienne remontée
    if (him.plan?.again && !him.plan.on && me.dip > 0.35) { him.plan.t = Math.max(him.plan.t, dt * 1.5); him.want = -me.line * 0.25; him.hiW = -0.7; him.fast = true; }
    if (him.plan && (him.plan.t -= dt) <= 0 && !him.plan.on) { him.plan.on = true; him.plan.k = 0.4; if (him.state === 'prep') this.go(him, 'guard'); const w = him.plan.again ? me.line : this.side(him.sword, me.sword) || me.line; him.want = w; him.hiW = him.plan.again ? Math.min(-0.6, me.hi) : me.hi * him.plan.read; him.fast = true; this.emit('guarding', { line: w }); }
    if (him.plan?.on && (me.state !== 'lunge' || (him.plan.k -= dt) < 0)) him.plan = null;
    him.hi = toward(him.hi, him.hiW, (him.fast ? 7 + foe.hand * 0.35 : 2.5) * dt);
    him.b = toward(him.b, him.want, (him.fast ? (11 + foe.hand * 0.6) * (him.plan?.on ? 1.6 : 1) : 3) * dt); if (him.b === him.want) him.fast = false;
    if (s === 'guard') { this.think(dt); if (him.state === 'guard') him.z = Math.max(him.z + him.v * dt, Math.min(him.z, me.z + NEAR)); return; }
    if (s === 'dash') { const d = him.way * (him.way > 0 ? 0.95 : 0.85); him.z = Math.max(him.z + d * (ease(him.t / him.dur) - ease((him.t - dt) / him.dur)), Math.min(him.z, me.z + NEAR + 0.1)); him.v = d * 2; if (him.t >= him.dur) this.go(him, 'guard'); return; }
    if (s === 'prep') {
      if (me.state === 'lunge' && !him.plan) { him.t -= dt; return; }      // pris pendant qu'il prépare : sa main reste en l'air
      const far = this.gap - foe.reach; if (far > 0.1) him.z -= Math.min(far, (him.kind === 'fleche' ? 2.2 : 1.5) * dt);
      if (him.fake && him.t > him.dur * 0.8) { him.fake = false; this.fakes++; this.go(him, 'guard'); this.next = 0.1 + this.rng() * 0.3; him.want = -him.line * 0.55; this.emit('feinte', {}); return; }    // il a levé le bras pour te faire bouger
      if (him.t < him.dur) return;
      if (this.gap > foe.reach + (him.kind === 'fleche' ? 2.4 : 0.95)) { this.go(him, 'guard'); this.next = 0.2 + this.rng() * 0.4; return; }
      if ((this.vu || this.sure) && this.chance(Math.max(0, foe.follow - 0.5) * 0.5)) { him.line = -him.line; him.want = him.line * 0.75; him.fast = true; him.dip = 1; him.vuT = this.clock; }      // ta lame l'attend : il change de ligne
      this.go(him, 'lunge', foe.travel * (this.calm ? 1 : 1 - 0.2 * Math.min(2.4, this.rude)) * (him.kind === 'fleche' ? 1.3 : 1) * [1, 0.9, 1.15][him.tempo || 0], { budget: him.kind === 'fleche' ? 2.6 : 0.75, full: clamp((this.gap - 1.5) / 0.6, 0.3, 1), met: false, vide: false, lu: false, moments: 0, v: 0, tenu: false, deux: false, passe: true, faute: false }); him.vite = him.double ? 1 : 0; him.double = false; if (!this.calm && !this.lecon.pare && him.kind !== 'fleche' && (this.vu || this.sure) && this.chance(Math.min(0.9, 0.65 * this.rude + 0.2 * this.lasse))) { him.trick = true; him.vite = this.rude > 1.2 && this.chance(0.35) ? 2 : 1; } him.voit = !this.calm && !this.lecon.pare && !this.lecon.esquive && this.chance(Math.min(0.9, DEUX.p * this.feu * (him.kind === 'fleche' ? 0.75 : 1) + 0.28 * this.lasse));      // tu l'attends déjà : il passe de l'autre côté avant que les lames se touchent
      this.emit('foeLunge', { line: him.line, kind: him.kind });
    } else if (s === 'lunge') {
      const go = Math.min(Math.max(0, this.gap - (REACH - 0.14 + foe.reach - 2.4)), him.budget, 9 * dt); if (!him.clear) { him.z -= go; him.budget -= go; }
      if (!him.clear) this.glide(him, 1, dt);
      if (him.trick && him.t > him.dur * (him.vite ? 0.24 : 0.5)) { const vite = him.vite > 0; him.trick = him.vite > 1; him.vite = Math.max(0, him.vite - 1); if (me.gx !== him.line || him.met && !vite) return; him.lu = him.met = false; him.vuT = this.clock; him.vuL = 0; him.line *= this.autre(); him.want = him.line * 0.75; him.dip = 1; him.t = him.dur * (vite ? 0.24 : 0.3); this.emit('change', { line: him.line }); }
      // Le une-deux d'un maître : il guette ta parade, et c'est elle qui le fait passer de l'autre côté. Un éclat, puis il te reste juste le temps de suivre
      if (him.voit && !him.trick && !him.met && me.gx === him.line && (him.lu || this.sure) && me.state !== 'lunge' && this.slowT <= 0 && him.t > him.dur * 0.24 && him.t < him.dur * 0.8) {
        Object.assign(him, { voit: false, lu: false, vuT: this.clock, line: him.line * this.autre(), dip: 1, fast: true, t: this.repart(), moments: 1, vuL: 0, deux: true }); him.want = him.line * 0.75; this.slowWait = 0; this.tard = 0; this.emit('change', { line: him.line });
      }
      if (him.t >= him.dur + HOLD && !(this.hits.length && him.t < him.dur + HOLD + 0.2)) {      // sa pointe vient d'arriver : la touche se juge avant qu'il se relève
        if (him.met) return this.parried();
        this.go(him, 'recover', him.tenu ? 0.5 : foe.recover * (him.vide ? 1.25 : 0.9)); Object.assign(me, { hot: him.tenu ? 0 : 1.4, bonus: 'esquive' }); this.emit('foeShort');
      }
    } else {
      if (him.t > him.dur * 0.6) him.z = Math.min(him.z + 1.4 * dt, Math.max(him.z, me.z + foe.reach + 0.3));
      if (him.t >= him.dur) { if (s === 'parried' && him.chain > 0 && !him.ouvert && me.state === 'guard') return this.attack('suite', 0.85, 0, him.chain - 1); this.go(him, 'guard'); this.next = this.pause() * 0.55; }
    }
  }
  /** Sa lame est sortie de la ligne : parade acquise. */
  parried() {
    if (this.agite && !this.him.lu) return;      // une lame qui s'agite heurte la sienne sans l'écarter
    const { him, me, foe } = this, late = Math.min(...this.bodies[0].parts.map(([, p, q, r]) => len(closest(him.sword.h, him.sword.t, p, q)[2]) - r)) < 0.2;
    this.stats.parades++; this.tire(me, -0.3); this.tire(him, 0.1); if (late) this.stats.eclairs++; Object.assign(me, { hot: 1.3, bonus: this.phrase > 4 ? 'contreRiposte' : late ? 'parfaite' : 'riposte' });
    this.emit('parade', { line: Math.sign(him.sword.t[0]) || 1, late, n: this.phrase });
    // Une parade l'ouvre TOUJOURS. S'il a de la suite dans les idées, il ne repart que si tu laisses passer ta chance
    // Les maîtres enchaînent : la première parade t'épargne, c'est la dernière qui l'ouvre
    const lie = !him.tenu && !this.calm && !this.lecon.riposte && him.chain > 0 && this.chance(0.5 * this.rude); if (lie) { him.tenu = true; me.hot = 0; }
    this.go(him, 'parried', lie ? 0.3 : him.tenu ? 0.5 : foe.recover * (him.chain > 0 ? 0.8 : 0.95) * Math.max(0.6 - 0.2 * this.feu, 1 - 0.25 * this.rude), { ouvert: false }); if (him.tenu && !lie) { me.hot = 0; this.emit('repris', {}); }
  }

  // --- Le fer contre fer -------------------------------------------------------------
  /** Les lames se collent. k : -1 il t'écarte, +1 tu l'écartes ; s : le côté vers lequel tu pousses. */
  engage(s, mine, k = mine ? (this.him.state === 'parried' ? 0.35 : 0.1) : -0.15) {
    this.bind = { s, k, t: 0, v: 0, wind: 0, heave: 0, next: 0.25 + this.rng() * 0.4, away: 0, hush: 0 }; const { me, him } = this;
    if (him.state !== 'guard') this.go(him, 'guard'); me.gx = s; him.push = 0; him.plan = null; me.v = him.v = 0; this.clash(); this.emit('lien', { line: s, mine });
  }
  /** Rester appuyé sur sa lame, ou qu'il s'appuie sur la tienne : les fers se lient. */
  lier(dt) {
    const { me, him } = this; him.push = Math.max(0, him.push - dt); if (this.pressT < 0) this.pressT = Math.min(0, this.pressT + dt); if (this.time - (this.leaned ?? -9) > 0.14) { this.pressT = Math.min(0, this.pressT); return; }
    if (!this.fer) return; const s = this.side(me.sword, him.sword), mine = me.held && me.gx === s && this.input.held;
    if (s && (mine || him.push > 0) && me.state === 'guard' && (him.state === 'guard' || him.state === 'parried' && !him.ouvert && him.t > 0.16) && this.gap < K.lien && this.pressT >= 0 && (this.pressT += dt) > 0.15) this.engage(s, mine);
  }
  lutte(dt) {
    const { me, him, foe, bind: b, input } = this, x = input.hand * b.s; b.t += dt; b.hush -= dt; this.quiet = 0;
    if (me.state !== 'guard' || him.state !== 'guard' || this.gap > K.lien + 0.25) return this.unbind('rompu');
    // Il prend son élan (il se redresse), puis il pousse de tout son poids : c'est là qu'il faut se dérober
    if (b.wind > 0) { if ((b.wind -= dt) <= 0) { b.heave = 0.55; this.emit('pousse', { line: -b.s }); } } else if (b.heave > 0) { if ((b.heave -= dt) <= 0) b.next = 0.35 + this.rng() * 0.45; } else if ((b.next -= dt) <= 0) b.wind = 0.26;
    const his = (b.heave > 0 ? foe.fer[1] : b.wind > 0 ? foe.fer[0] * 0.4 : foe.fer[0]) * (0.6 + 0.4 * him.stam), mine = (input.held && x > 0.36 ? 0.55 + 0.45 * Math.min(1, x) : 0.22) * (0.6 + 0.4 * me.stam);
    b.v = (mine - his) * 1.5; b.k = clamp(b.k + b.v * dt, -1, 1); this.tire(him, dt * 0.06); him.b = toward(him.b, b.s * (0.55 * b.k - 0.28), 9 * dt); him.hi = toward(him.hi, 0.1, 6 * dt);
    if (b.t > 0.12 && x < -0.36) return this.unbind(b.heave > 0 ? 'derobe' : 'lache');
    if (b.k >= 1) return this.unbind('gagne'); if (b.k <= -1) return this.unbind('perdu');
    if (mine > 0.5 && b.heave <= 0 && b.t > 0.5 && this.chance(foe.ruse * dt)) return this.unbind('ruse');
    if (b.t > 4) this.unbind('rompu');
  }
  unbind(how) {
    const { me, him, foe } = this, { s } = this.bind; this.bind = null; this.pressT = -0.35; this.next = Math.max(this.next, 0.35);
    if (how === 'gagne' || how === 'derobe') {
      this.go(him, 'parried', how === 'gagne' ? 0.95 : 1.05, { ouvert: true, want: how === 'gagne' ? s : -s, hiW: -0.6, fast: true, plan: null }); him.sword.grip = 0.2; this.tire(him, 0.25); this.tire(me, -0.15);
      add(him.sword.vt, [(how === 'gagne' ? s : -s) * 5, -1.5, 0]); Object.assign(me, { hot: 1.2, bonus: how === 'gagne' ? 'fer' : 'derobe' }); if (how === 'derobe') { me.dip = 1; me.gx = -s; me.gT = 9; }
    } else if (how === 'perdu') { me.sword.grip = 0.25; add(me.sword.vt, [-s * 4, -1, 0]); this.tire(me, 0.25); me.gx = -s; me.gT = 9; me.lourd = 0; this.go(me, 'parried', 0.55); if (!this.calm) this.attack('fente', 0.8, s, 0); }
    else if (how === 'ruse') { him.dip = 1; if (!this.calm) this.attack('fente', 0.85, -s, 0); }
    else if (how === 'lache') { me.dip = 0.7; if (!this.calm && this.chance(foe.punish * 0.6)) this.attack('fente', 0.9, 0, 0); }
    this.emit('delie', { how, line: s });
  }

  /** Ma pointe finit son chemin toute seule ; quand les deux partent ensemble, c'est l'acier qui tranche. */
  get avalider() { const { me, him } = this; return !this.over && !this.hits.length && me.state === 'lunge' && !me.perce && him.state !== 'lunge'; }

  // --- L'acier --------------------------------------------------------------------
  /** Où la main et la pointe veulent aller. */
  intent(p, i) {
    const { sh, arm } = this.bodies[i], other = this.bodies[1 - i].parts, { L } = p.sword, { dir, b, dip, lx: line, A } = p, coupe = i ? p.coupe : '', W = coupe && p.state === 'lunge' ? 1 : p.W; if (i && p.plante) return this.fiche(p, sh);
    const hi = p.hi - 0.35 * (1 - p.stam) * (1 - A), trunk = other[0];
    const deux = i && this.foe.deux, x0 = dir * (deux ? 0.04 : p.gauche || p.gaucher ? -0.12 : 0.1) * (1 - Math.abs(b)) + (deux ? 0.21 : K.hand) * b, h0 = [x0, sh[1] - (deux ? 0.2 : 0.16) + K.low * hi, sh[2] + dir * ((deux ? 0.47 : 0.36) - 0.1 * W)], d0 = unit([K.tip * L / BLADE * b - x0, 0.3 - (p === this.me && this.threat ? K.flat : 0) + 0.1 * W + K.tilt * hi * (hi < 0 ? 1.25 : 0.8), dir * 0.94]);
    if (deux && p.leve > 0) { const [gh, gd] = GARDE2[deux], q = p.leve; h0.splice(0, 3, ...mix(h0, [gh[0] + 0.06 * b, sh[1] + gh[1], sh[2] + dir * gh[2]], q)); d0.splice(0, 3, ...unit(mix(d0, unit([gd[0] + 0.16 * b, gd[1], dir * gd[2]]), q))); }
    if (coupe && W > 0) { const [ah, ad] = (deux ? ARME2 : ARME)[coupe], q = Math.min(1, W); h0.splice(0, 3, ...mix(h0, [sh[0] * ah[3] + line * ah[0], sh[1] + ah[1], sh[2] + dir * ah[2]], q)); d0.splice(0, 3, ...unit(mix(d0, unit([line * ad[0], ad[1], dir * ad[2]]), q))); }      // une lame qui coupe s'arme loin : au-dessus de la tête, ou de côté
    const aim = mix(trunk[1], trunk[2], 0.7 - 0.35 * Math.max(0, -hi)); if (hi > 0.25) aim.splice(0, 3, ...mix(aim, other[1][1], smooth(0.25, 0.8, hi))); else if (hi < -0.6) aim.splice(0, 3, ...mix(aim, mix(other[2][1], other[2][2], 0.3), smooth(0.6, 0.95, -hi))); const near = clamp((len(sub(aim, sh)) - 1.15) / 0.4, 0, 1) * (A > 0 && p.tight || 1); aim[0] += line * (K.aim * near * (1 - smooth(0.25, 0.7, Math.abs(hi))) + 0.15 * near * (1 - smooth(0.1, 0.65, A)));
    if (i && A > 0) { const large = near * (1 - smooth(0.6, 1, A)) * (p.wide ?? 1); aim[0] += line * (coupe === 'haut' ? 0 : coupe === 'fauche' ? 0.95 : K.large) * large; if (coupe === 'haut' && p.vide) { const q = smooth(0.35, 1, A); aim[1] += (0.02 - aim[1]) * q; aim[2] += (sh[2] + dir * (0.5 + L * 0.42) - aim[2]) * q; } }
    const u = sub(aim, sh), l = len(u), k = clamp(l - L, 0.16, arm - 0.02) / l, h1 = [sh[0] + u[0] * k + K.opp * line * (0.4 + 0.6 * near), sh[1] + u[1] * k + 0.03, sh[2] + u[2] * k];
    const h = mix(h0, h1, A * (0.35 + 0.65 * A)), d = mix(d0, unit(sub(aim, h1)), A); d[1] -= 0.62 * Math.min(1, dip * 1.6); h[1] -= 0.05 * dip; const n = unit(d);
    return [h, add([...h], n, L)];
  }
  /** La lame plantée dans le sol : elle y reste, et c'est la main qui tire dessus. */
  fiche(p, sh) { const t = p.plante, u = unit([sh[0] * 0.5 - t[0], 0.82, (sh[2] - t[2]) * 0.55]), k = Math.sin(Math.max(0, p.t - p.dur * 0.35) * 17) * (p.t > p.dur * 0.35 ? 0.05 : 0); return [add([...t], unit([u[0] + k, u[1], u[2] + k]), p.sword.L), [...t]]; }
  /** Une arme lourde passe à travers une garde qui ne l'attendait pas. */
  get balaie() { const { him, me } = this; return him.state === 'lunge' && !him.lu && (!!him.coupe && me.gx !== him.line || !!him.passe && me.state !== 'lunge'); }
  /** L'avant-bras, main puis coude : celui qu'on voit à l'écran, ou à défaut celui qu'on déduit de l'épée. */
  forearm(i) {
    const vu = this.bodies[i].bras; if (vu) return ['main', vu[0], vu[1], 0.046];
    const { sh, arm } = this.bodies[i], s = [this.me, this.him][i].sword, dir = i ? -1 : 1, m = mix(sh, s.h, 0.5), half = len(sub(s.h, sh)) / 2, k = Math.sqrt(Math.max(0, (arm * 0.53) ** 2 - half * half));
    return ['main', add([...s.h], unit(sub(s.h, sh)), -0.06), add(m, unit([dir * 0.75, -0.75, 0]), k), 0.042];
  }
  /** Fait vivre les deux lames pendant dt, entre l'ancienne et la nouvelle position des corps. */
  steel(dt, next) {
    if (dt <= 0) { this.bodies = next; return; }
    const from = this.bodies, n = Math.max(1, Math.ceil(dt / H)), h = dt / n, two = [this.me, this.him];
    const vb = next.map((x, i) => { const v = sub(x.sh, from[i].sh).map((c) => clamp(c / dt, -9, 9)); return v; });
    for (let k = 1; k <= n; k++) {
      const q = k / n; this.bodies = next.map((x, i) => ({ arm: x.arm, bras: x.bras && (from[i].bras ? x.bras.map((c, j) => mix(from[i].bras[j], c, q)) : x.bras), sh: mix(from[i].sh, x.sh, q), parts: x.parts.map(([z, a, b, r], j) => [z, mix(from[i].parts[j][1], a, q), mix(from[i].parts[j][2], b, q), r]) }));
      two.forEach((p, i) => {
        const s = p.sword, [gh, gt] = this.intent(p, i); if (!i && p.perce && !s.pin && p.state === 'lunge' && !this.over) { const [, u, v] = this.part(p.perce), n = unit(sub(mix(u, v, clamp((s.t[1] - u[1]) / (v[1] - u[1] || 1), 0.1, 0.9)), gh)); gt.splice(0, 3, ...add([...gh], n, s.L)); } s.drive(gh, gt, vb[i], h, p.A > 0.4 ? K.att : K.def);
        if (s.pin) { const [, a, b] = this.bodies[1 - i].parts.concat([this.forearm(1 - i)]).find((x) => x[0] === s.pin.zone); s.t = add(mix(a, b, s.pin.k), s.pin.off); s.vt = [...vb[1 - i]]; if (this.over && this.time > this.overAt + 0.4) s.pin = null; }
        const r = sub(s.h, this.bodies[i].sh), l = len(r), max = this.bodies[i].arm - 0.005; if (l > max) { const m = unit(r); add(s.h, m, max - l); const v = (sub(s.vh, vb[i])[0] * m[0] + sub(s.vh, vb[i])[1] * m[1] + sub(s.vh, vb[i])[2] * m[2]); if (v > 0) add(s.vh, m, -v); }
        s.hold(h);
      });
      const [a, b] = [this.me.sword, this.him.sword]; if (this.balaie) this.mem = {};
      if (!(this.me.perce && this.me.state === 'lunge') && !this.balaie) { this.contact(cross(a, b, this.mem), h); this.contact(shell(a, b), h); const c = shell(b, a); if (c) this.contact({ ...c, la: 0, lb: 1 }, h); a.hold(h); b.hold(h); }
      if (!this.over) for (const [p, i] of [[this.me, 0], [this.him, 1]]) {
        p.sword.taille = !!(i && p.coupe && p.state === 'lunge' && p.A > 0.4 && !p.lu); p.sword.estoc = !!(i && this.foe.allonge > 1.1 && p.state === 'lunge' && p.A > 0.6 && !p.lu);
        const body = this.bodies[1 - i], hit = p.state === 'lunge' || p.A > 0.5 ? flesh(p.sword, [...body.parts, this.forearm(1 - i)], vb[1 - i], !i && p.perce) : (flesh(p.sword, body.parts, vb[1 - i]), p.sword.pin = null);
        if (hit && i && (p.lu && this.threat || p.state === 'parried' || p.coupe && p.vide)) { p.sword.pin = null; this.sauve = (this.sauve || 0) + 1; }      // le bon geste, fait à temps, pare toujours
        else if (hit && !i && this.prevue) { p.sword.pin = null; this.chasse = true; }
        else if (hit && !i && this.avalider) { p.sword.pin = null; this.contactZ = hit.zone; }      // elle y est : elle s'enfonce
        else if (hit && !i && this.me.state !== 'lunge') p.sword.pin = null;      // chassée ou retirée, la pointe ne touche plus
        else if (hit && !(i === 1 && this.tour && this.me.state === 'lunge' && this.him.state !== 'lunge') && !this.hits.some((x) => x.who === i)) this.hits.push({ who: i, t: this.time, ...hit });
      }
    }
    this.judge();
  }
  contact(c, h) {
    if (!c) return;
    const { me, him } = this; const k = c.hit;
    if (k > 1.1 && !this.bind) {
      // Un choc desserre les doigts : surtout ceux qui tiennent la lame par son faible
      const cut = (p, share, solid) => { const loss = clamp(0.11 * k * share / solid, 0, 0.75); p.sword.grip = Math.max(0.08, p.sword.grip - loss); return loss; };
      const sur = him.lu && this.threat, pare = him.plan?.on && me.state === 'lunge', la = cut(me, pare ? Math.max(0.6, c.la) : c.la, sur ? 9 : pare ? 0.6 : 1.5), lb = cut(him, sur ? Math.max(0.6, c.lb) : c.lb, sur ? 0.5 : this.foe.solid * (1 + 0.6 * Math.max(0, this.wild - 1.2))); him.stam = Math.max(0, him.stam - lb * 0.16);
      if (me.bladeT > 0.12) this.clash(); me.beatT = 0.6; if (him.state === 'prep' && him.sword.grip < 0.45 && !this.calm) this.go(him, 'guard');
      if (this.time - this.rang < 0.08 && k < this.rangK * 1.3) return this.press(c, k, h); this.rang = this.time; this.rangK = k;      // un choc, un son : pas un crépitement
      this.emit('clash', { p: c.p, n: c.n, k, la, lb, line: Math.sign(c.n[0]) || 1 });
    } else if (c.slide > 2 && (this.scrapeT -= h) < 0) { this.scrapeT = 0.05; this.emit('scrape', { p: c.p, k: c.slide }); }
    this.press(c, k, h);
  }
  press(c, k, h) {
    const { me, him } = this;
    // Pression continue : le fort domine le faible
    if (c.lb > 0.5 && him.A > 0.4) him.sword.grip = Math.max(0.1, him.sword.grip - (c.lb - 0.5) * K.press * h); if (c.la > 0.5 && me.A > 0.4) me.sword.grip = Math.max(0.1, me.sword.grip - (c.la - 0.5) * K.press * h);
    // Rester appuyé sur sa lame, ou qu'il s'appuie sur la tienne : les fers se lient
    this.leaned = this.time;
    if (this.bind && this.bind.hush <= 0) { this.bind.hush = 0.09; this.emit('frotte', { p: c.p, k: Math.abs(this.bind.v) }); }
    me.bladeT = him.bladeT = 0; if (him.state === 'lunge') him.met = true;
  }
  /** Regarde ce qui s'est passé : la pointe est-elle encore en ligne ? */
  judge() {
    const { me, him, foe } = this; if (this.over || this.hits.length) return;
    if (him.state === 'lunge' && him.met && !him.trick && him.dip < 0.3 && him.t > him.dur * 0.3 && !aimed(him.sword, this.bodies[0].parts)) { this.offT = (this.offT || 0) + 1; if (this.offT > 1) { this.offT = 0; this.parried(); } } else this.offT = 0;
    if (me.state === 'lunge' && me.bladeT < 0.2 && me.dip < 0.3 && me.t > me.dur * 0.45 && !aimed(me.sword, this.bodies[1].parts) && this.prevue) this.off = (this.off || 0) + 1; else this.off = 0;
    if (this.off > 3 || this.chasse) {
      if (this.time - this.rang > 0.2) { const q = this.side(me.sword, him.sword) || me.line, p = mix(me.sword.t, him.sword.h, 0.35); this.rang = this.time; this.emit('clash', { p, n: [-q, 0, 0], k: 5, la: 0.6, lb: 0.1, line: -q }); }      // une parade s'entend toujours
      this.off = 0; this.chasse = false; this.chassee = 0; this.reason = 'pare'; const s = this.side(me.sword, him.sword);
      if (s && !this.calm && this.fer && this.gap < K.lien && this.chance(foe.lien)) { this.go(me, 'guard'); this.engage(s, false, -0.2); return; }       // ta pointe est chassée, les lames restent collées
      // Se jeter encore et encore sur une garde fermée : la main reste chassée plus longtemps, et sa riposte part plus vite
      const h = Math.max(0, this.hate - 1); me.sword.grip = 0.22; { const c = Math.sign(him.sword.t[0] - him.sword.h[0]) || me.line; add(me.sword.vt, [c * 6.5, 2.2, -1.5]); }      // il la chasse d'un coup sec
      me.lourd = 0.62 + 0.16 * h; this.go(me, 'parried', 0.7 + 0.16 * h); him.plan = null; this.emit('parried', { line: Math.sign(me.sword.t[0]) || 1 });
      if (!this.calm && this.chance(0.8 + 0.2 * foe.riposte)) {
        this.attack('riposte', 0.7 / (1 + 0.3 * h), 0, 0);
        if (!this.lecon.pare && !this.lecon.riposte && this.chance(clamp(0.4 + 0.2 * this.rude + 0.1 * h, 0, 0.85))) Object.assign(him, { double: true, trick: true });      // il a ta lame : sa riposte passe d'un côté, puis de l'autre. Suis-la
      }
    }
    // Ta lame vient chercher la sienne : il peut la dérober, et partir de l'autre côté
    const sweep = !this.bind && me.state === 'guard' && Math.abs(me.sword.vt[0]) > 2.6 && this.gap < REACH + 0.7;
    if (sweep && !this.swept) { this.tire(me, 0.03); this.spam = Math.min(5, this.spam + 1); this.actT = 0; if (!this.calm && ['guard', 'prep'].includes(him.state) && this.chance(foe.evade * (0.1 + 0.42 * (this.spam - 1)))) { him.dip = 1; him.want = -Math.sign(me.sword.vt[0]) * 0.7; him.fast = true; this.emit('evade', {}); if (him.state === 'guard' && !this.patiente) this.attack('fente', 0.8, Math.sign(-me.sword.vt[0])); } }
    this.swept = sweep;
  }
  touch(me = this.hits.some((h) => !h.who), him = this.hits.some((h) => h.who)) {
    this.over = true; this.overAt = this.time;
    const last = TOUCHES - 1, void_ = me && him && this.score[0] === last && this.score[1] === last;     // double à 4 partout : on rejoue
    if (!void_ && !this.calm) { this.score[0] += me; this.score[1] += him; if (me && !him) this.attente = clamp(this.attente + (this.tour === 'lu' ? -1 : 0.8), 0, 3.5); else if (him) this.attente *= 0.7; }
    const mine = this.hits.find((h) => !h.who); this.zone = mine?.zone;
    this.emit('touch', { me, him, hits: this.hits, annulled: void_, botte: mine && !him ? this.botte : null, n: this.phrase, plein: !!mine && !him && this.botte === 'parfaite', faille: !!mine && !him && this.tour === 'faille', end: !this.calm && Math.max(...this.score) >= TOUCHES, won: this.score[0] > this.score[1] });
  }
  /** Tu ne fais qu'attendre et parer : il l'a compris, il trompe ta parade et se referme derrière. Attaque, et il doit de nouveau se garder. */
  get lasse() { return this.calm || this.apprend ? 0 : clamp(this.attente - 0.5, 0, 3) * Math.min(1, 0.45 + 0.35 * this.rude); }
  /** Le second temps d'une attaque composée : de l'autre côté, ou, une fois sur deux, au même endroit. Rien ne se devine, tout se lit. */
  autre() { return this.calm || this.chance(0.55 - 0.05 * this.goutsP.reduce((a, v) => a + v, 0)) ? -1 : 1; }
  /** Le nom de ce que tu viens de faire. */
  get botte() { const { me } = this; return me.feints > 1 ? 'uneDeuxTrois' : me.feints ? 'uneDeux' : me.kind === 'fente' && this.zone in BOTTES ? this.zone : me.kind; }
  why({ me, him }) {
    if (him && !me && this.reason === 'bouclier') return 'Son bouclier était fermé. Fais-la frapper, pare, puis touche.'; if (him && !me && this.reason === 'fouet') return 'Son fouet tournait. Entre quand il retombe.';
    if (this.reason === 'sortie') return me ? 'Tu l’as poussé hors de la piste.' : 'Tu es sorti de la piste.';
    if (me && him) return 'Vous vous êtes touchés en même temps.';
    if (me) return '';
    const cote = this.him.line > 0 ? 'droite' : 'gauche', r = this.reason;
    if (r === 'dague') return 'Sa dague tenait ta lame. Attends qu’elle l’écarte.';
    if (r !== 'pare' && this.him.deux) return `Ta parade l’attendait : sa lame est passée à ${cote}. Suis-la.`;
    if (r === 'pare') return this.him.faute ? `Il a paré, puis riposté à ${cote}. Suis sa lame.` : 'Il a paré, puis touché. Regarde où va sa lame avant de glisser.';
    return this.him.faute ? `Mauvais côté : sa lame venait de ${cote}.` : `Sa lame venait de ${cote} : glisse vers elle.`;
  }
}
