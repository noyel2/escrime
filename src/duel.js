// Le duel tient en deux gestes : balayer la lame adverse, piquer la cible.
// Aucune dépendance au rendu : testable seul.
export const TARGET = 5;
export const SPOTS = ['droite', 'gauche', 'ventre', 'masque', 'jambe'];
const THRUST = 0.11;                // de l'appui à l'impact

export class Duel {
  constructor(foe, emit = () => {}, rng = Math.random) {
    Object.assign(this, { foe, emit, rng, score: [0, 0], best: 0, clashes: 0, script: null, spot: 0 });
    this.reset();
  }
  reset() {
    this.o = { state: 'idle', t: 0, dur: this.pause() + 0.3, side: 1, low: false };
    this.p = { state: 'guard', t: 0, lock: 0 };
    this.rally = 0; this.chain = 0; this.over = false;
  }
  chance(p) { return this.rng() < p; }
  pause() { const [a, b] = this.foe.tempo; return a + this.rng() * (b - a); }
  /** L'échange s'accélère, mais on aide discrètement celui qui est mené. */
  get pace() { return Math.max(0.68, 0.95 ** this.rally) * (1 + 0.07 * Math.max(0, this.score[1] - this.score[0])); }
  set(state, dur, x) { Object.assign(this.o, { state, dur, t: 0, fake: false }, x); }

  open(dir = 0) {
    let s; do s = Math.floor(this.rng() * SPOTS.length); while (s === this.spot);
    this.spot = s;
    this.set('open', this.foe.open * this.pace, { dir });
    this.emit('open', { spot: s });
  }
  attack(quick) {
    const fake = !this.script && this.chance(this.foe.trick);
    this.set('wind', this.foe.wind * (quick ? 0.8 : 1) * (fake ? 0.75 : 1), { side: this.chance(0.5) ? 1 : -1, low: this.chance(0.4), fake });
    this.emit('wind', { fake });
  }

  /** Balayage. dir : sens du geste (-1, 1) ; near : il passe sur la lame adverse. */
  swipe(dir, near = true) {
    const { o, p, foe } = this;
    if (this.over || p.state === 'thrust') return;
    // Gribouiller ne marche pas contre les bons : chaque geste de trop prolonge l'attente
    if (p.lock > 0 && !this.script) { if (p.early && !foe.assist) p.lock = Math.max(p.lock, 0.3); return; }
    p.early = false;
    if (o.state === 'strike') {
      this.clashes++; this.rally++;
      const again = !this.script && this.chain < 3 && this.chance(foe.chain);
      this.emit('clash', { dir, parry: true, again, late: o.t / o.dur > 0.72 });
      if (again) { this.chain++; this.attack(true); } else { this.chain = 0; this.open(dir); }
    } else if (o.state === 'wind') {
      if (this.script) return;              // prise en main : jamais de pénalité
      p.lock = foe.assist ? 0.12 : 0.36; p.early = true; this.emit('early');
    } else if (o.state === 'idle' && near && !this.script) {
      p.lock = 0.2;
      if (this.chance(foe.slip)) { this.emit('slip', { dir }); this.attack(true); }
      else { this.clashes++; this.rally++; this.emit('clash', { dir }); this.open(dir); }
    }
  }

  /** Appui du doigt. on : sur la cible. */
  tap(on) {
    const { o, p } = this;
    if (this.over || p.state === 'thrust' || (p.lock > 0 && !this.script)) return;
    if (o.state === 'open') {
      Object.assign(p, { state: 'thrust', t: 0, done: false, on, saved: on && !this.script && this.rally < 4 && this.chance(this.foe.save) });
      this.emit('thrust', { on });
      if (on) o.t = Math.min(o.t, o.dur - THRUST - 0.05);   // appuyé à temps = ça compte
    } else if (o.state === 'idle' && !this.script) {
      Object.assign(p, { state: 'thrust', t: 0, done: false, on: true, saved: true });
      this.emit('thrust', { on: true });
    }
  }

  step(dt) {
    if (this.over) return;
    const { o, p, foe } = this;
    o.t += dt; p.t += dt; p.lock = Math.max(0, p.lock - dt);
    if (p.state === 'thrust') {
      if (!p.done && p.t >= THRUST) {
        p.done = true;
        if (p.saved) { this.rally++; this.emit('saved'); this.attack(true); }
        else if (p.on) { this.touch(0); return; }
        else this.emit('miss');
      }
      if (p.t > 0.32) { p.state = 'guard'; p.t = 0; }
    }
    if (o.t < o.dur) return;
    if (o.state === 'idle') { if (this.script) o.t = 0; else if (this.chance(foe.drop)) this.open(); else this.attack(); }
    else if (o.state === 'wind') {
      if (o.fake) { this.emit('fake'); this.attack(true); }
      else { this.set('strike', foe.strike * this.pace); this.emit('strike'); }
    } else if (o.state === 'strike') this.touch(1);
    else if (o.state === 'open') { this.rally = 0; this.set('idle', this.pause()); this.emit('closed'); }
  }

  touch(who) {
    this.over = true; this.score[who]++;
    if (!who) this.best = Math.max(this.best, this.rally);
    this.emit('touch', { who, spot: this.spot, rally: this.rally, end: this.score[who] >= TARGET });
  }
  get stars() { return this.score[0] < TARGET ? 0 : this.score[1] <= 1 ? 3 : this.score[1] <= 3 ? 2 : 1; }
}
