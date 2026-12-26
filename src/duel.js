// Un assaut d'épée : distance, ligne, temps. Aucune dépendance au rendu : testable seul.
// Lignes vues par le joueur : -1 = gauche (quarte), +1 = droite (sixte). Mètres et secondes.
export const REACH = 2.35, PISTE = 7, TOUCHES = 5;
const NEAR = 1.9;                       // on ne se rapproche pas davantage
const COVER = 0.25;                     // lame assez engagée d'un côté pour fermer la ligne
const ME = { travel: 0.17, recover: 0.5, forward: 1.6, back: 2.05, hand: 12 };
export const FAR = 0.8;                 // au-delà de l'allonge, la fente part avec un pas : plus lente, mais elle arrive
const FOE_TRAVEL = 0.15, DOUBLE = 0.045;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toward = (v, to, d) => v + clamp(to - v, -d, d);

export class Duel {
  constructor(foe, emit = () => {}, rng = Math.random) {
    Object.assign(this, { foe, emit, rng, score: [0, 0], calm: false, stats: { parades: 0, ripostes: 0, contres: 0, battements: 0 } });
    this.enGarde();
  }
  enGarde() {
    this.time = 0; this.over = false; this.log = []; this.hits = [];
    this.input = { walk: 0, hand: 0.6 };             // ce que demande le pouce
    this.me = { z: -1.8, b: 0.6, state: 'guard', t: 0, line: 1, riposte: 0 };
    this.him = { z: 1.8, g: -0.7, want: -0.7, state: 'guard', t: 0, line: 1, dur: 0, open: false, close: false };
    this.seen = 1; this.notice = null; this.next = this.pause() + 0.6; this.shift = 1; this.beats = 0; this.beatWait = 0; this.hold = null; this.sway = this.rng() * 6;
  }
  get gap() { return this.him.z - this.me.z; }
  get inReach() { return this.gap <= REACH; }
  get side() { return this.me.b < 0 ? -1 : 1; }
  /** La ligne visée est-elle libre ? */
  get lineOpen() { return this.him.open || this.him.g * this.side < COVER; }
  chance(p) { return this.rng() < p; }
  pause() { const [a, b] = this.foe.tempo; return a + this.rng() * (b - a); }
  setHim(state, dur = 0, x) { Object.assign(this.him, { state, dur, t: 0, done: false, open: false }, x); }

  // --- Joueur ---
  lunge(line = this.side) {
    const { me, him, foe } = this;
    if (this.over || me.state === 'lunge' || (me.state === 'recover' && me.t < 0.3 && !(me.riposte > 0))) return false;
    const extra = clamp(this.gap - REACH + 0.04, 0, FAR), far = extra > 0.05;
    const kind = me.riposte > 0 ? 'riposte' : him.state === 'beaten' ? 'battement' : him.state === 'prep' || him.state === 'lunge' ? 'contre' : 'attaque';
    Object.assign(me, { state: 'lunge', t: 0, line, done: false, kind, riposte: 0, extra, travel: ME.travel + extra / 3.6 });
    this.input.hand = line * Math.max(0.6, Math.abs(this.input.hand));
    this.log.push(['moi', kind, line]);
    this.emit('lunge', { line, kind, far });
    // Réflexe : il ferme parfois la ligne au dernier moment
    if (him.state === 'guard' && this.gap < REACH + FAR && him.g * line < COVER && this.chance(foe.reflex + (far ? 0.25 : 0))) { him.want = line; him.fast = true; }
    if ((him.state === 'parried' || him.state === 'beaten') && this.chance(foe.counter)) { him.want = line; him.fast = true; him.open = false; }
    return true;
  }
  /** Balayer sa lame : si elle est de ce côté, elle est chassée et la garde s'ouvre. */
  sweep(dir) {
    const { me, him, foe } = this;
    this.input.hand = dir;
    if (this.over || me.state === 'lunge' || this.beatWait > 0 || him.state !== 'guard' || him.g * dir < COVER || this.gap > REACH + 0.45) return false;
    this.beatWait = 0.7;
    if (this.chance(foe.evade + this.beats * 0.45)) {      // il dérobe : ta lame passe dans le vide
      this.beats++; him.want = -dir; him.fast = true; this.log.push(['lui', 'derobe']); this.emit('evade', { line: dir });
      if (!this.calm && this.chance(0.7)) this.prepare(0.75, 'attaque', -dir);
      return false;
    }
    this.beats++; this.stats.battements++; this.log.push(['moi', 'battement', dir]);
    this.setHim('beaten', foe.assist ? 0.95 : 0.7, { open: true, close: false, want: dir, g: dir }); this.emit('beat', { line: dir });
    return true;
  }

  stepMe(dt) {
    const { me, him, input } = this;
    me.t += dt; me.riposte = Math.max(0, me.riposte - dt);
    this.beatWait -= dt; this.beats = Math.max(0, this.beats - dt * 0.14);
    if (me.state === 'lunge') {
      me.b = toward(me.b, me.line * 0.8, 14 * dt);
      me.z += Math.min(me.extra / me.travel * dt, Math.max(0, this.gap - NEAR));
      if (me.t >= me.travel) this.landMe();
      return;
    }
    me.b = toward(me.b, clamp(input.hand, -1, 1), ME.hand * dt);
    if (me.state === 'recover') { if (me.t > me.dur) { me.state = 'guard'; me.t = 0; } else if (me.t < 0.22) return; }
    me.z = Math.min(me.z + input.walk * (input.walk > 0 ? ME.forward : ME.back) * dt * (me.state === 'recover' ? 0.5 : 1), Math.max(me.z, him.z - NEAR));
  }
  landMe() {
    const { me, him, foe } = this;
    Object.assign(me, { state: 'recover', t: 0, dur: ME.recover });
    if (!this.inReach) {
      this.log.push(['moi', 'court']); this.emit('short');
      if (!this.calm && him.state === 'guard' && this.chance(foe.punish)) this.prepare(0.75);
    } else if (!him.open && him.state !== 'lunge' && him.g * me.line >= COVER) {
      this.log.push(['lui', 'parade', me.line]); me.dur = 0.3; this.emit('parried', { line: me.line });
      if (!this.calm && this.chance(foe.riposte)) this.prepare(0.7, 'riposte'); else this.setHim('guard');
    } else this.hits.push({ who: 0, t: this.time, kind: me.kind });
  }

  // --- Adversaire ---
  /** Il s'avance en montrant la ligne qu'il vise : celle que le joueur laisse ouverte. */
  prepare(k = 1, kind = 'attaque', line = -this.side) {
    this.setHim('prep', this.foe.tell * k, { line, kind, want: line, changed: false, close: false });
    this.log.push(['lui', kind, line]);
    this.emit('prepare', { line, dur: this.him.dur });
  }
  think(dt) {
    const { him, foe, me } = this;
    // La lame suit celle du joueur, avec retard ; les débutants rêvassent
    if (this.side !== this.seen) { this.seen = this.side; this.notice = this.chance(foe.track) ? foe.react * (0.8 + 0.4 * this.rng()) : null; }
    if (this.notice !== null && (this.notice -= dt) <= 0) { him.want = this.seen * 0.75; this.notice = null; }
    if ((this.shift -= dt) <= 0) { if (this.chance(1 - foe.track)) him.want = -Math.sign(him.want) * 0.75; this.shift = 1 + this.rng() * 1.6; }
    if (this.calm) return;
    if (him.close) {
      him.z -= foe.speed * dt;
      if (this.gap <= foe.reach + 0.12) this.prepare(); else if (him.t > 1.6) { him.close = false; this.next = this.pause(); }
      return;
    }
    const d = this.gap - (foe.reach + foe.dist + Math.sin(this.time * foe.dance + this.sway) * 0.16);
    if (Math.abs(d) > 0.05) him.z -= Math.sign(d) * Math.min(Math.abs(d), foe.speed * (d < 0 ? 0.62 : 0.8) * dt);
    if ((this.next -= dt) <= 0) { him.close = true; him.t = 0; this.next = this.pause(); }
    else if (this.gap < foe.reach && me.state === 'guard' && this.input.walk > 0.3 && this.chance(foe.nerve * dt)) this.prepare(0.9);
  }
  stepHim(dt) {
    const { him, foe, me } = this;
    // Leçon : il attend que tu aies fait le geste
    if (this.hold && him.state === 'prep' && him.t > him.dur * 0.7) { if (this.hold()) this.hold = null; else return; }
    him.t += dt;
    him.g = toward(him.g, him.want, (him.fast ? 17 : foe.hand) * dt);
    if (him.g === him.want) him.fast = false;
    if (him.state === 'guard') this.think(dt);
    else if (him.state === 'prep') {
      if (this.gap > NEAR + 0.12) him.z -= 0.95 * dt;
      if (!him.changed && him.t > him.dur * 0.5 && me.b * him.line > COVER) {
        him.changed = true;
        if (this.chance(foe.change)) {   // dégagement : il passe sous la lame
          him.line = -him.line; him.want = him.line; him.dur = him.t + 0.24;
          this.log.push(['lui', 'degage', him.line]); this.emit('change', { line: him.line });
        }
      }
      if (him.t >= him.dur) {
        if (this.gap > foe.reach + 1.1) { this.log.pop(); this.setHim('guard'); this.next = this.pause() * 0.6; }
        else { this.setHim('lunge', FOE_TRAVEL); this.emit('foeLunge', { line: him.line }); }
      }
    } else if (him.state === 'lunge') {
      him.z -= Math.min(3.2 * dt, Math.max(0, this.gap - foe.reach - 0.12));   // il s'engage : s'il rate, il est à ta portée
      if (him.t >= him.dur) this.landHim();
    } else {                             // fendu ou lame écartée : à découvert
      if (him.t > him.dur * 0.55) him.z = Math.min(him.z + 0.9 * dt, Math.max(him.z, me.z + foe.reach + 0.3));
      if (him.t >= him.dur) { this.setHim('guard'); this.next = this.pause() * 0.7; }
    }
  }
  landHim() {
    const { him, foe, me } = this;
    if (this.gap > foe.reach) { this.log.push(['lui', 'court']); this.setHim('recover', foe.recover, { open: true }); me.riposte = foe.recover; this.emit('foeShort'); }
    else if (me.state !== 'lunge' && me.b * him.line > COVER) {
      this.stats.parades++; this.log.push(['moi', 'parade', him.line]);
      me.riposte = 1.1; if (me.state === 'recover') me.state = 'guard';
      this.setHim('parried', foe.recover, { open: true }); this.emit('parade', { line: him.line });
    } else { this.setHim('recover', 0.5, { open: true }); this.hits.push({ who: 1, t: this.time, kind: him.kind }); }
  }

  step(dt) {
    if (this.over) return;
    this.time += dt;
    this.stepMe(dt); this.stepHim(dt);
    if (this.hits.length && (this.hits.length > 1 || this.time - this.hits[0].t > DOUBLE)) {
      const a = this.hits.find((h) => !h.who), b = this.hits.find((h) => h.who);
      if (a && !b && a.kind === 'riposte') this.stats.ripostes++;
      if (a && !b && a.kind === 'contre') this.stats.contres++;
      this.touch(!!a, !!b);
    } else if (this.me.z < -PISTE) { this.log = [['moi', 'sortie']]; this.touch(false, true); }
    else if (this.him.z > PISTE) { this.log = [['lui', 'sortie']]; this.touch(true, false); }
  }
  touch(me, him) {
    this.over = true;
    const last = TOUCHES - 1, void_ = me && him && this.score[0] === last && this.score[1] === last;  // double à 4 partout : on rejoue
    if (!void_ && !this.calm) { this.score[0] += me; this.score[1] += him; }
    this.emit('touch', { me, him, annulled: void_, end: !this.calm && Math.max(...this.score) >= TOUCHES, won: this.score[0] > this.score[1] });
  }
  /** Pourquoi cette touche : la leçon à en tirer. */
  why({ me, him }) {
    const { log } = this, has = (w, k) => log.slice(-5).some((e) => e[0] === w && e[1] === k), side = this.side < 0 ? 'gauche' : 'droite', other = this.side < 0 ? 'droite' : 'gauche';
    if (has('moi', 'sortie')) return 'Garde de la place derrière toi : avance dès qu’il recule.';
    if (has('lui', 'sortie')) return 'Tu l’as poussé dehors. La pression paie aussi.';
    if (me && him) return 'Vous êtes partis ensemble. Pare d’abord, ou pars plus tôt.';
    if (me) {
      if (has('moi', 'battement')) return 'Tu as chassé sa lame, puis touché.';
      if (has('moi', 'parade')) return 'Parade puis riposte : il était à découvert.';
      if (has('lui', 'court')) return 'Tu l’as fait tomber court, puis tu l’as puni.';
      return this.me.kind === 'contre' ? 'Tu es parti pendant qu’il se préparait.' : 'Bonne distance, ligne ouverte.';
    }
    if (has('lui', 'parade')) return 'Sa lame couvrait ce côté. Balaie-la, ou change de côté.';
    if (has('lui', 'derobe')) return 'Il a esquivé ton balayage. Varie tes attaques.';
    if (has('moi', 'court')) return 'Tu es parti de trop loin. Rapproche-toi avant de taper.';
    if (has('lui', 'degage')) return 'Tu as paré trop tôt : il est passé sous ta lame.';
    return `Ta lame était à ${side}, la sienne est venue à ${other}. Suis sa lame, ou recule.`;
  }
  /** La phrase d'armes, comme l'arbitre la raconte. */
  phrase(name) {
    const de = /^[AEIOUYHÉ]/.test(name) ? `d’${name}` : `de ${name}`;
    const say = { battement: () => 'tu chasses sa lame', derobe: () => 'esquive', attaque: (w) => (w === 'moi' ? 'ton attaque' : `attaque ${de}`), riposte: (w) => (w === 'moi' ? 'ta riposte' : `riposte ${de}`), contre: () => 'ta contre-attaque', parade: (w) => (w === 'moi' ? `ta parade` : `parade ${de}`), degage: () => 'il change de côté', court: () => 'trop court', sortie: (w) => (w === 'moi' ? 'tu sors de la piste' : `${name} sort de la piste`) };
    const t = this.log.slice(-4).map(([w, k, l]) => say[k](w, l)).join(', ');
    return t.charAt(0).toUpperCase() + t.slice(1) + '.';
  }
}
