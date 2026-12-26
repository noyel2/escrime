// Le duel : balayer la lame adverse, piquer la cible. Le combat ne s'arrête jamais entre les touches.
// Aucune dépendance au rendu : testable seul.
export const LIVES = 5;
export const SPOTS = ['droite', 'gauche', 'ventre', 'masque', 'jambe'];
const THRUST = 0.08;                // de l'appui à l'impact
const RUSH = 3.4, RUSH_HITS = 12;   // l'Assaut : on frappe partout, deux coups = une touche

export class Duel {
  constructor(foe, emit = () => {}, rng = Math.random) {
    Object.assign(this, { foe, emit, rng, me: LIVES, him: foe.life, streak: 0, best: 0, fury: 0, script: false, spot: 0, over: false });
    this.o = { state: 'idle', t: 0, dur: 0.7, side: 1, low: false };
    this.p = { state: 'guard', t: 0, lock: 0 };
    this.combo = 0; this.left = 0; this.rush = 0; this.bind = 0.5;
  }
  chance(p) { return this.rng() < p; }
  pause() { const [a, b] = this.foe.tempo; return a + this.rng() * (b - a); }
  /** Plus la série est longue, plus ça va vite ; et on aide discrètement celui qui souffre. */
  get pace() { return Math.max(0.74, 0.988 ** this.streak) * (this.me <= 2 ? 1.12 : 1); }
  set(state, dur, x) { Object.assign(this.o, { state, dur, t: 0, fake: false }, x); }
  plus(n = 1) { this.streak += n; this.best = Math.max(this.best, this.streak); }
  heat(k) { if (!this.script) this.fury = Math.min(1, this.fury + k); }

  open(quick) {
    let s; do s = Math.floor(this.rng() * SPOTS.length); while (s === this.spot);
    this.spot = s;
    this.set('open', this.foe.open * this.pace * (quick ? 0.72 : 1));
    this.emit('open', { spot: s });
  }
  attack(quick) {
    const f = this.foe, fake = !this.script && !quick && this.chance(f.trick);
    this.left = !this.script && !fake && this.chance(f.flurry) ? 1 + Math.floor(this.rng() * f.burst) : 0;
    this.blow(f.wind * (quick ? 0.75 : 1) * (fake ? 0.75 : 1), fake);
  }
  blow(wind, fake = false) {
    this.set('wind', wind, { side: this.o.side < 0 ? 1 : -1, low: this.chance(0.4), fake });
    this.emit('wind', { fake, burst: this.left });
  }
  calm(k = 1) { this.combo = 0; this.left = 0; this.set('idle', this.pause() * k); }

  /** Balayage. dir : sens du geste ; near : il passe sur la lame adverse. */
  swipe(dir, near = true) {
    const { o, p, foe } = this;
    if (this.over || p.state === 'thrust') return;
    // Gribouiller ne marche pas contre les bons : chaque geste de trop prolonge l'attente
    if (p.lock > 0 && !this.script) { if (p.early && !foe.assist) p.lock = Math.max(p.lock, 0.3); return; }
    p.early = false;
    if (o.state === 'strike') {
      const late = o.t / o.dur > 0.68;
      this.plus(); this.heat(late ? 0.24 : 0.13);
      const more = this.left > 0;
      if (!more && this.fury >= 1) { this.emit('clash', { dir, parry: true, late }); this.startRush(); return; }
      this.emit('clash', { dir, parry: true, late, more });
      if (more) { this.left--; this.blow(0.15); } else this.open();
    } else if (o.state === 'wind') {
      if (this.script) return;              // prise en main : jamais de pénalité
      p.lock = foe.assist ? 0.12 : 0.34; p.early = true; this.emit('early');
    } else if (o.state === 'idle' && near && !this.script && o.t > 0.12) {
      p.lock = 0.15;
      if (this.chance(foe.slip)) { this.emit('slip', { dir }); this.attack(true); }
      else { this.plus(); this.emit('clash', { dir }); this.open(); }
    }
  }

  /** Appui du doigt. on : sur la cible. */
  tap(on) {
    const { o, p } = this;
    if (this.over || (p.state === 'thrust' && !p.done) || (p.lock > 0 && p.early && !this.script)) return;
    if (o.state === 'rush') return this.flail();
    if (o.state === 'open') {
      Object.assign(p, { state: 'thrust', t: 0, done: false, on, saved: on && !this.script && !this.combo && this.chance(this.foe.save) });
      this.emit('thrust', { on });
      if (on) o.t = Math.min(o.t, o.dur - THRUST - 0.05);   // appuyé à temps = ça compte
    } else if (o.state === 'idle' && !this.script) {
      Object.assign(p, { state: 'thrust', t: 0, done: false, on: true, saved: true });
      this.emit('thrust', { on: true });
    }
  }

  hit() {
    this.him--; this.combo++; this.plus(); this.heat(0.09);
    const ko = this.him <= 0;
    this.over = ko;
    this.emit('hit', { spot: this.spot, combo: this.combo, ko });
    if (!ko) this.set('stagger', this.combo < this.foe.combo && !this.script ? 0.2 : 0.55);
  }

  // --- Assaut : la fougue est pleine, tout appui ou frottement frappe ---
  startRush() { this.fury = 0; this.rush = 0; this.left = 0; this.set('rush', RUSH); this.emit('rush'); }
  flail() {
    if (this.o.state !== 'rush' || this.over || this.p.lock > 0 || this.o.t < 0.35) return;
    this.p.lock = 0.085; this.rush++; this.plus();
    if (this.rush % 2 === 0) this.him--;
    const ko = this.him <= 0; this.over = ko;
    const last = this.rush >= RUSH_HITS;
    this.emit('flail', { n: this.rush, ko, last });
    if (!ko && last) { this.combo = 0; this.set('stagger', 0.8); this.combo = 99; }
  }

  // --- Lames bloquées : frotter pour repousser ---
  startBind() { this.bind = 0.45; this.set('bind', 9); this.emit('bind'); }
  shove(k) { if (this.o.state === 'bind' && !this.over) this.bind += k; }

  step(dt) {
    if (this.over) return;
    const { o, p, foe } = this;
    o.t += dt; p.t += dt; p.lock = Math.max(0, p.lock - dt);
    if (p.state === 'thrust') {
      if (!p.done && p.t >= THRUST) {
        p.done = true;
        if (p.saved) {
          this.plus(); this.combo = 0;
          const bind = this.chance(foe.bind);
          this.emit('saved', { bind });
          if (bind) this.startBind(); else this.attack(true);
        } else if (p.on) { this.hit(); if (this.over) return; }
        else this.emit('miss');
      }
      if (p.t > 0.2) { p.state = 'guard'; p.t = 0; }
    }
    if (o.state === 'bind') {
      this.bind -= foe.force * dt;
      if (this.bind >= 1) { this.plus(2); this.heat(0.2); this.emit('shoved'); this.combo = 0; this.set('stagger', 0.3); }
      else if (this.bind <= 0) this.hurt();
      return;
    }
    if (o.t < o.dur) return;
    if (o.state === 'idle') { if (this.script) o.t = 0; else if (this.chance(foe.drop)) this.open(); else this.attack(); }
    else if (o.state === 'wind') {
      if (o.fake) { this.emit('fake'); this.attack(true); }
      else { this.set('strike', foe.strike * this.pace * (this.left ? 0.9 : 1)); this.emit('strike'); }
    } else if (o.state === 'strike') this.hurt();
    else if (o.state === 'stagger') { if (this.combo < foe.combo && !this.script) this.open(this.combo > 0); else this.calm(0.7); }
    else if (o.state === 'open') { this.emit('closed'); this.calm(); }
    else if (o.state === 'rush') { this.emit('rushEnd'); this.combo = 99; this.set('stagger', 0.45); }
  }

  hurt() {
    this.me--; this.streak = 0; this.heat(0.12);
    this.over = this.me <= 0;
    this.emit('hurt', { ko: this.over });
    if (!this.over) { this.calm(); this.o.dur = Math.max(this.o.dur, 0.85); this.p.lock = 0; }
  }
  get stars() { return this.him > 0 ? 0 : this.me >= 4 ? 3 : this.me >= 2 ? 2 : 1; }
}
