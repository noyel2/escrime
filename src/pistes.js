// Cinq façons de se battre avec le même acier, à essayer l'une après l'autre. Une seule restera.
import { Assaut } from './fer.js';
import { REACH } from './socle.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Le pouce guide la lame ; les jambes n'obéissent qu'à la double tape. Au milieu : un pas, ou la touche s'il est à portée. En bas : un bond arrière. */
class Double extends Assaut {
  get secours() { return 0.6; }
  get rude() { return clamp(super.rude + 0.6, 0, 3.4); }
  get deuxTemps() { return false; }
  get court() { return false; }
  get seules() { return false; }
  get elan0() { return 0.54; }
  get portee() { return REACH + 0.85; }
  double(bas) {
    const { me, him } = this; if (this.over) return false; if (bas) return this.dash(-1);
    if (me.state === 'guard' && this.gap > this.portee && !(this.threat && !him.vide)) return this.dash(1);
    return this.lunge();
  }
}

/** Le pouce fait tout : au-delà de sa course, il pousse les jambes. */
class Jambes extends Assaut {
  get seules() { return false; }
  get marche() { return [2.7, 1.55]; }
  /** Lever sa lame ne doit pas coller à lui : à portée, le pas s'arrête de lui-même. Trop près, les jambes redonnent du champ. */
  /** Une tape pendant qu'il attaque ne peut pas toucher : c'est une esquive. `sur` : son bras part ; `base` : il arme ; `doute` : je sors d'une attaque. Ma lame est déjà devant la sienne : c'est la riposte qui vient. */
  envie() { const { me, him } = this; return this.over || !['prep', 'lunge'].includes(him.state) || him.lu || him.vide || him.fui || him.state === 'lunge' && this.devant ? '' : me.state !== 'guard' ? (him.state === 'lunge' ? 'doute' : 'base') : him.state === 'lunge' ? 'sur' : 'base'; }
  /** Un bond arrière, un seul. S'il arme encore, le geste attend que son bras parte. */
  rompre() { this.rompT = this.clock; this.me.early = 0; }
  stepMe(dt) {
    const { input, me, him } = this, w = input.walk, g = this.gap; if (this.clock - (this.rompT ?? -9) < 0.6) { if (this.threat && !him.vide && !him.lu && him.t > 0.03) { this.rompT = -9; this.dash(-1); } } else if (him.state === 'guard') this.rompT = -9; this.tireT = w < 0 ? (this.tireT || 0) + dt : 0; if (w < 0) input.walk = this.tireT < 0.2 ? 0 : w;      // reculer se tient ; passer en bas ne fait pas reculer
    if (him.deux && him.state === 'lunge' && me.vx * Math.sign(him.o[0]) > 2.5) this.traverse = this.clock; else if (him.state !== 'lunge') this.traverse = -9;
    if (w > 0) input.walk = w * clamp((g - 2.62) / 0.45, 0, 1); if (w >= 0 && g < 2.5 && me.state === 'guard' && him.state === 'guard' && !this.atoi && me.z > -5) input.walk = -clamp((2.5 - g) * 3, 0, 0.7);
    super.stepMe(dt); input.walk = w;
  }
  /** Il a changé pour une ligne haute, et ta lame, partie d'en bas, a franchement traversé du bon côté : le poignet la monte à la bonne hauteur. Le côté, lui, reste ton affaire. */
  get hausse() { const { me, him } = this; return !!him.deux && him.o[1] > 0.3 && him.state === 'lunge' && me.state === 'guard' && me.x * Math.sign(him.o[0]) > 0.5 && this.clock - (this.traverse ?? -9) < 0.45; }
  get place() { return super.place || this.hausse; }
  get saut() { return 0.85; }
  /** Son niveau, de 0 (facile) à 4 (légende). C'est lui qui fait les vraies marches, et jamais la vitesse. */
  get cran() { const r = this.foe.react; return this.foe.cran ?? (this.maitre > 0.7 ? 4 : r < 0.175 ? 3 : r < 0.23 ? 2 : r < 0.43 ? 1 : 0); }
  get secours() { return [1, 0.9, 0.75, 0.6, 0.55][this.cran]; }
  /** Il montre un côté, attend que ta lame y aille, et passe de l'autre. Se jeter trop tôt se paie ; suivre sa pointe jusqu'au bout, non. */
  ruse(kind) { return [0, 0.75, 0.9, 0.85, 0.9][this.cran] * (kind === 'riposte' ? 0.8 : 1); }
  get vive() { return [9, 0.5, 0.43, 0.48, 0.48][this.cran]; }
  get fil() { return [0.3, 0.145, 0.135, 0.13, 0.13][this.cran]; }
  get encore() { return [0, 0, 0.15, 0.2, 0.25][this.cran]; }
  get recul1() { return 9; }      // jusqu'au dernier instant : tant que la touche n'est pas annoncée, le bond compte
  get recule1() { return [9, 3, 2, 2, 2][this.cran]; }
  get garde1T() { return 0.55; }
  get mord() { return [0.16, 0.06, 0.045, 0.04, 0.03][this.cran]; }
  get tard() { return [0.5, 0.75, 0.8, 0.8, 0.85][this.cran]; }
  get elance() { const { me, him } = this; return me.state === 'guard' && me.vx * him.o[0] + me.vy * him.o[1] > 3; }
  /** Ce qu'il te reste pour le suivre après son changement : le temps de le voir et d'y aller, jamais moins. */
  get relance() { return [0.62, 0.39, 0.37, 0.36, 0.35][this.cran]; }
  get souffle() { return [0.7, 0.5, 0.31, 0.25, 0.24][this.cran] * (this.him.deux ? [1, 0.6, 0.68, 0.75, 1][this.cran] : 1); }
  get patient() { return this.cran > 0; }
  get beant() { return super.beant * [1, 0.9, 0.78, 0.72, 0.68][this.cran]; }
  get couvert() { return [0, 0.3, 0.75, 0.95, 1][this.cran]; }
  get contre() { return [0.75, 0.65, 0.56, 0.5, 0.45][this.cran]; }
  /** Le bas se pare maintenant sans peine : il se bat plus fin en échange. */
  get rude() { return clamp(super.rude + 1, 0, 3.4); }
  /** Le débutant n'apprend rien ; le moyen comprend à la quatrième, le fort à la troisième, le maître dès la deuxième. */
  get seuil() { return [99, 3, 2, 1, 1][this.cran]; }
  /** Le temps se retient aussi fort contre tous ; contre les meilleurs, il s'y prend plus tard. */
  get sursis() { return clamp(0.56 - 0.06 * this.rude, 0.32, 0.52); }
  get accroche() { return 1.4; }
  get allonge() { return 0.95; }
  get egard() { return clamp((-this.me.z - 2.4) * 0.3, 0, 0.6); }
  /** Une parade gagne du terrain : il recule d'un pas, et toi tu avances du même. */
  chasse1(cause, ...a) { super.chasse1(cause, ...a); if (cause === 'riposte') this.gagne = 0.4; }
  enGarde() { super.enGarde(); this.gagne = 0; }
  step(dt) { super.step(dt); if (this.gagne > 0 && !this.over) { const v = Math.min(this.gagne, 1.6 * dt); this.gagne -= v; this.him.z += v; this.me.z += v; } }
}

/** Tout le pouce à l'épée : les jambes gardent la distance toutes seules. */
class Lame extends Assaut { get secours() { return 0.6; } get rude() { return clamp(super.rude + 0.6, 0, 3.4); } stepMe(dt) { this.input.walk = 0; super.stepMe(dt); } }

/** La distance fait tout. Le pouce marche, la tape pique ; quand sa pointe arrive, la tape pare. */
class Distance extends Assaut {
  enGarde() { super.enGarde(); Object.assign(this, { pareT: 9, rate: 0, nerfs: 0, offert: 0, dernierZ: this.him.z }); }
  get marche() { return [2.3, 1.75]; }
  get deuxTemps() { return false; }
  get portee() { return 2.75; }
  get devant() { return this.pareT < 0.4; }
  /** L'instant où une tape pare : ni pendant qu'il arme, ni quand c'est trop tard. */
  get fenetre() { const { him } = this; return this.threat && !him.vide && !him.lu && him.t > him.dur * 0.5 && him.t < him.dur * 0.97 && this.rate <= 0 && this.nerfs < 2; }
  /** Il avance vers toi, ou il arme son bras : il ne peut pas parer. */
  get expose() { return this.offert > 0.14; }
  get atoi() { const a = super.atoi, { me } = this; if (a) return a; return !this.over && me.state === 'guard' && this.expose && this.gap < this.portee ? 'contre' : ''; }
  get attend() { return super.attend && !(this.atoi === 'contre'); }
  lunge() {
    const { me, him } = this; if (this.over) return false;
    if (this.fenetre) { this.pareT = 0; const f = him.t / him.dur; this.vif = f > 0.72 ? 0.9 : 0.35; me.sword.grip = 1; this.emit('garde', { line: him.line }); return true; }
    if (this.threat && !him.vide) { if (!him.lu && this.rate <= 0) { this.nerfs++; this.rate = 0.2; this.reason = 'tot'; this.emit('tot', {}); } return false; }
    if (him.state === 'prep') { this.nerfs++; this.reason = 'tot'; return false; }      // il arme : trop tard pour partir, trop tôt pour parer
    return super.lunge();
  }
  /** Deux tapes trop tôt sur la même attaque, et la main n'est plus là quand il faut. */
  attack(...a) { this.nerfs = 0; super.attack(...a); }
  stepMe(dt) {
    const { me, him, input } = this; this.pareT += dt; if (this.threat && this.pareT > 0.03 && this.pareT < 0.3) this.fer1 = this.time; this.rate = Math.max(0, this.rate - dt); this.offert = him.state === 'guard' && him.v < -0.8 && this.gap < 2.95 && me.v > -0.6 ? this.offert + dt : 0;
    if (this.pareT < 0.4) { input.x = him.o[0] * 0.95; input.y = him.o[1] * 0.95; } else { const c = 1 - Math.exp(-dt * 6); input.x += (0.3 + 0.12 * Math.sin(this.time * 2.1) - input.x) * c; input.y += (0.2 + 0.1 * Math.sin(this.time * 2.9) - input.y) * c; }
    super.stepMe(dt);
  }
  main1(dt) { const { me, him } = this; super.main1(dt); if (me.state === 'lunge' && !me.sur && him.state === 'guard' && me.t > this.reflexe * 0.7) { const k = Math.min(1, dt * 22); him.x += (me.x - him.x) * k; him.y += (me.y - him.y) * k; } }
  bats() { this.attack('fente'); }
  why(x) { if (x.him && !x.me && this.reason === 'tot') return 'Trop tôt : tape quand sa pointe arrive.'; if (x.him && !x.me && this.reason === 'pare') return 'Il était en garde. Attends qu’il avance, ou qu’il rate.'; if (x.him && !x.me && !this.reason) return 'Pare d’une tape, ou recule plus tôt.'; return super.why(x); }
}

/** Les coups se dessinent : le trait du pouce est le chemin de la lame. */
class Traits extends Assaut {
  enGarde() { super.enGarde(); Object.assign(this, { traitT: 9, vers: null, garde2: [0.5, 0.3], garT: 0 }); }
  /** (dx, dy) : la direction du trait. Vers sa lame quand il attaque : tu pares. Sinon : tu frappes, en venant du côté où le trait commence. */
  trait(dx, dy) {
    const { me, him } = this; if (this.over) return; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (this.threat && !him.vide && dy < -0.93) return void this.dash(-1);
    if (this.threat && !him.vide || him.state === 'prep' && him.t > him.dur * 0.6) { this.vers = [dx, dy]; this.traitT = 0; this.input.x = dx; this.input.y = dy; return; }
    if (me.state === 'lunge' || me.state === 'parried') return; const bas = Math.abs(dx) < 0.3 && dy > 0; me.x = -dx * 0.95; me.y = bas ? -0.7 : -dy * 0.9; this.input.x = me.x; this.input.y = me.y; this.vers = [dx, dy]; this.traitT = 0;
    if (super.lunge()) this.emit('trait', { x: dx, y: dy });
  }
  stepMe(dt) {
    const { me, input } = this; this.input.walk = 0; this.traitT += dt;
    if (me.state === 'lunge' && this.vers && me.t > me.dur * 0.3 && !(Math.hypot(me.ex, me.ey) > 0.05)) { const q = clamp(dt * 9, 0, 1); input.x += (this.vers[0] * 0.5 - input.x) * q; input.y += (this.vers[1] * 0.5 - input.y) * q; }      // la lame balaie d'un bord à l'autre
    else if (me.state === 'guard' && this.traitT > 0.55) { const q = 1 - Math.exp(-dt * 7); input.x += (0.3 - input.x) * q; input.y += (0.25 - input.y) * q; }
    super.stepMe(dt);
  }
  get axe() { return this.me.state === 'lunge' ? this.me.o : null; }
  get deuxTemps() { return false; }
  get court() { return false; }
  get elan0() { return 0.62; }
  get repris() { return 0.14; }
  get rend() { return clamp(0.42 + 0.14 * this.rude, 0.4, 0.8); }
  /** Il lit ton trait et vient le couper : seul un trait parti de l'autre bord le prend à contre-pied. */
  main1(dt) { const { me, him } = this; if (!(me.state === 'lunge' && !me.sur && him.state === 'guard')) return super.main1(dt); if (me.t > this.reflexe * 0.55) { const u = me.o[0] - him.x, v = me.o[1] - him.y, l = Math.hypot(u, v), d = Math.min(l, (2.6 + 1.3 * this.rude) * dt); if (l > 1e-3) { him.x += u / l * d; him.y += v / l * d; } } him.b = him.x; him.hi = him.y * 0.8; }
  bats() { this.attack('fente'); }
}

/** L'ordre des essais, et ce que l'écran en dit. `pouce` : comment lire le doigt (thumb.js, poignet). */
export const PISTES = [
  { id: 'double', n: 'Lame et double tape', s: 'Ton pouce guide la lame, la double tape te déplace.', C: Double, pouce: 'double', dit: ['Glisse ton pouce : ta lame le suit partout', 'Double tape au milieu : tu avances ou tu touches. Double tape en bas : tu recules'] },
  { id: 'lame', n: 'Lame libre', s: 'Ta lame suit ton pouce. Les pas se font seuls.', C: Lame, pouce: 'lame', dit: ['Pose ton pouce : ta lame le suit partout', 'Pousse sa lame hors du chemin, puis tape : tu piques. Double tape : tu avances et tu te fends'] },
  { id: 'jambes', n: 'Lame et jambes', s: 'Pareil, et tu avances ou recules en poussant plus loin.', C: Jambes, pouce: 'jambes', dit: ['Ta lame suit ton pouce. Pousse plus loin vers le haut ou le bas : tu marches', 'Tape : tu piques. Double tape : tu te fends loin. Coup sec vers le bas : tu bondis en arrière'] },
  { id: 'distance', n: 'La distance', s: 'Avance, recule, pique au bon moment.', C: Distance, pouce: 'pas', dit: ['Pouce en haut, tu avances ; en bas, tu recules', 'Tape quand il s’avance : tu piques. Quand sa pointe arrive : tu pares'] },
  { id: 'traits', n: 'Les coups tracés', s: 'Trace tes coups sur l’écran.', C: Traits, pouce: 'trait', dit: ['Trace un trait : ta lame suit ce chemin', 'Il attaque : trace vers sa lame pour la dévier'] },
];
