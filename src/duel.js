// Règles et déroulement d'un duel. Aucune dépendance au rendu : testable seul.
// Côtés vus par le joueur : -1 = gauche (quarte), +1 = droite (sixte). Distances en mètres.

export const REACH = 2.55;          // portée de la fente du joueur
export const PISTE = 7;             // demi-longueur de la piste
export const TARGET = 5;            // touches gagnantes
const DOUBLE = 0.06;                // écart maximal pour un coup double
const P = { hitAt: 0.13, lunge: 0.6, parry: 0.36, parryOn: 0.25, hop: 0.3, hopDist: 0.8, feint: 0.24, stun: 0.3 };
const O_HIT = 0.15;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Duel {
  /** @param foe profil de l'adversaire  @param emit (type, données) => void */
  constructor(foe, emit = () => {}, rng = Math.random) {
    this.foe = foe; this.emit = emit; this.rng = rng;
    this.score = [0, 0];
    this.stats = { parades: 0, ripostes: 0, arrets: 0, phrase: 0 };
    this.habits = [];
    this.passive = false;           // leçon : l'adversaire n'attaque pas seul
    this.reset();
  }

  reset() {
    this.pz = -1.45; this.oz = 1.45;
    this.move = 0;                  // -1..1, demandé par le pouce
    this.p = { state: 'guard', t: 0, side: 1, riposte: 0 };
    this.o = { state: 'guard', t: 0, side: -1, atk: 1, dur: 0, fooled: false };
    this.hits = []; this.over = false; this.buffer = null; this.feints = 0; this.exchange = 0;
    this.nextAtk = this.wait() + 0.5; this.nextSwitch = 1; this.sway = this.rng() * 6; this.time = 0;
  }

  get gap() { return this.oz - this.pz; }
  get inReach() { return this.gap <= REACH; }
  /** L'adversaire ne peut plus se défendre. */
  get exposed() { return this.o.state === 'stun' || this.o.state === 'recover' || this.o.fooled; }
  wait() { const [a, b] = this.foe.tempo; return a + this.rng() * (b - a); }
  any() { return this.rng() < 0.5 ? -1 : 1; }
  setO(state, dur, extra) { Object.assign(this.o, { state, t: 0, dur, fooled: false, done: false }, extra); }
  setP(state, extra) { Object.assign(this.p, { state, t: 0, done: false }, extra); }

  // --- Gestes du joueur ---
  aim(side) { if (this.p.state === 'guard' && side) this.p.side = side; }

  act(type, side = 0) {
    if (this.over) return;
    const p = this.p;
    const free = p.state === 'guard' || (p.state === 'parry' && (p.good || p.t > 0.3)) || (p.state === 'feint' && p.t > 0.1)
      || (p.state === 'lunge' && p.t > 0.36 && type !== 'lunge') || (p.state === 'hop' && p.t > 0.2);
    if (!free) { this.buffer = { type, side, t: 0.2 }; return; }
    this.buffer = null;
    if (type === 'lunge') this.playerLunge(side || p.side);
    else if (type === 'parry') { this.setP('parry', { side, good: false }); this.emit('swing', { side }); }
    else if (type === 'hop') { this.setP('hop', { from: this.pz }); this.emit('hop'); }
    else if (type === 'feint') this.playerFeint(side || p.side);
  }

  playerLunge(side) {
    const { o, foe } = this;
    const riposte = this.p.riposte > 0;
    this.setP('lunge', { side, blocked: false, ripo: riposte, stop: o.state === 'wind' });
    this.p.riposte = 0; this.feints = 0;
    this.emit('lunge', { side });
    const same = this.habits.slice(-4).filter((s) => s === side).length;
    this.habits.push(side);
    if (!this.inReach) return;
    let chance = 0;
    if (o.state === 'guard') chance = o.side === side ? foe.cover : foe.parry + (foe.learns && same >= 3 ? 0.35 : 0);
    else if (o.state === 'parry' || o.state === 'wind') chance = o.side === side ? foe.cover : 0;
    if (o.state === 'stun') chance = o.perfect ? 0 : foe.counter;
    else if (o.state === 'recover') chance = 0;
    if (this.rng() < chance) { this.p.blocked = true; this.setO('parry', 0.5, { side }); }
  }

  playerFeint(side) {
    this.setP('feint', { side });
    this.emit('feint', { side });
    if (this.o.state === 'guard' && this.gap < REACH + 0.45) {
      const bite = this.foe.bite * 0.62 ** this.feints++;
      if (this.rng() < bite) { this.setO('parry', 0.62, { side, fooled: true }); this.emit('fooled', { side }); }
    }
  }

  // --- Adversaire ---
  attack(side = this.any(), quick = false) {
    const f = this.foe;
    const fake = !quick && this.rng() < f.trick;
    this.setO('wind', (f.wind + (quick ? 0.04 : 0)) * (fake ? 0.62 : 1), { atk: fake ? -side : side, side: fake ? -side : side, fake });
    this.emit('wind', { side: this.o.atk, dur: this.o.dur });
  }

  think(dt) {
    const { o, foe } = this;
    this.nextSwitch -= dt;
    if (this.nextSwitch < 0) { o.side = -o.side; this.nextSwitch = 0.9 + this.rng() * 1.5; }
    // Jeu de jambes : garder sa distance, avec un temps de réaction
    const want = foe.dist + Math.sin(this.time * foe.dance + this.sway) * 0.22, d = this.gap - want;
    this.oMove = Math.abs(d) > 0.1 ? -Math.sign(d) * foe.speed * (d < 0 ? 0.72 : 1) : 0;
    this.oz += clamp(this.oMove * dt, -Math.abs(d), Math.abs(d));
    if (this.passive) return;
    this.nextAtk -= dt;
    if (this.nextAtk < 0) {
      if (this.gap <= foe.reach) { this.attack(); this.nextAtk = this.wait(); }
      else this.oz -= dt * foe.speed * 0.8;
    }
  }

  hit(who, how) { if (!this.hits.some((h) => h.who === who)) this.hits.push({ who, how, t: this.time }); }

  step(dt) {
    if (this.over) return;
    this.time += dt;
    const { p, o, foe } = this;
    p.t += dt; o.t += dt; p.riposte = Math.max(0, p.riposte - dt);

    // Joueur
    if (p.state === 'guard') {
      this.pz = Math.min(this.pz + this.move * dt * (this.move > 0 ? 1.35 : 1.5), this.oz - 1.75);
      if (this.buffer) { const b = this.buffer; this.act(b.type, b.side); }
    } else if (p.state === 'hop') {
      this.pz = p.from - P.hopDist * (1 - (1 - Math.min(1, p.t / 0.2)) ** 2);
      if (p.t > P.hop) this.setP('guard');
    } else if (p.state === 'lunge') {
      if (!p.done && p.t >= P.hitAt) {
        p.done = true;
        if (p.blocked) {
          this.exchange++;
          this.emit('blocked', { side: p.side }); this.setP('stun');
          if (this.rng() < foe.riposte && !this.passive) this.attack(this.any(), true);
        } else if (this.inReach) this.hit(0, p.ripo ? 'riposte' : p.stop && o.state !== 'recover' ? 'arret' : 'attaque');
        else { this.emit('short'); if (!this.passive && o.state === 'guard' && this.rng() < foe.punish) this.nextAtk = 0; }
      }
      if (p.state === 'lunge' && p.t > P.lunge) this.setP('guard');
    } else if (p.t > (p.state === 'stun' ? P.stun : P[p.state])) this.setP('guard');
    if (this.buffer && (this.buffer.t -= dt) <= 0) this.buffer = null;

    // Adversaire
    if (o.state === 'guard') this.think(dt);
    else if (o.state === 'wind') {
      if (o.t >= o.dur) {
        if (o.fake) this.setO('wind', foe.wind * 0.85, { atk: -o.atk, side: -o.atk, fake: false }), this.emit('wind', { side: o.atk, dur: o.dur, trick: true });
        else { this.setO('lunge', 0.34); this.emit('foeLunge', { side: o.atk }); }
      }
    } else if (o.state === 'lunge') {
      if (!o.done && o.t >= O_HIT) {
        o.done = true;
        if (p.state === 'parry' && p.side === o.atk && p.t < (foe.parryOn || P.parryOn)) {
          const perfect = p.t < 0.12;
          this.exchange++; this.stats.parades++;
          p.good = true; p.riposte = 0.95;
          this.setO('stun', perfect ? 1.05 : 0.75, { perfect });
          this.emit('parry', { side: o.atk, perfect });
        } else if (this.gap > foe.reach) { this.setO('recover', 0.75); this.emit('dodge'); }
        else this.hit(1, 'attaque');
      }
      if (o.state === 'lunge' && o.t > o.dur) this.setO('recover', 0.35);
    } else if (o.t > o.dur) { this.setO('guard', 0); this.nextAtk = Math.max(this.nextAtk, 0.35); }

    // Verdict
    this.stats.phrase = Math.max(this.stats.phrase, this.exchange);
    if (this.hits.length && (this.hits.length === 2 || this.time - this.hits[0].t > DOUBLE)) {
      const a = this.hits.find((h) => !h.who), b = this.hits.find((h) => h.who);
      if (a && !b && a.how === 'riposte') this.stats.ripostes++;
      if (a && !b && a.how === 'arret') this.stats.arrets++;
      this.touch(!!a, !!b, a && b ? 'double' : (a || b).how);
    } else if (this.pz < -PISTE) this.touch(false, true, 'sortie');
    else if (this.oz > PISTE) this.touch(true, false, 'sortie');
  }

  touch(me, him, how) {
    this.over = true;
    // À 4 partout, un coup double ne compte pas : on rejoue la touche.
    const void_ = me && him && this.score[0] === TARGET - 1 && this.score[1] === TARGET - 1;
    if (!void_) { this.score[0] += me; this.score[1] += him; }
    this.emit('touch', { me, him, how, annulled: void_, end: this.score[0] >= TARGET || this.score[1] >= TARGET, won: this.score[0] > this.score[1] });
  }
}
