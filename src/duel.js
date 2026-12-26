// Un assaut d'épée raconté comme une phrase d'armes : chaque action appelle une réponse.
// Aucune dépendance au rendu : testable seul. Mètres et secondes ; côtés vus par le joueur (-1 gauche, +1 droite).
export const REACH = 2.35, PISTE = 7, TOUCHES = 5, NEAR = 1.72, FAR = 0.75;
const ME = { travel: 0.24, forward: 2.3, back: 2.6, accel: 15, hand: 13 };
const DASH = { time: 0.27, fwd: 0.95, back: 1.1, wait: 0.42 };
const FOE_TRAVEL = 0.26, DOUBLE = 0.05, BIND_GAP = 1.28;
export const PERFECT = 0.52;            // dernière moitié de son geste : parade parfaite
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toward = (v, to, d) => v + clamp(to - v, -d, d);
const ease = (q) => 1 - (1 - clamp(q, 0, 1)) ** 2;

/** Les bottes : ce que le joueur collectionne en variant son jeu. */
export const BOTTES = {
  fente: 'Fente', battement: 'Battement et fente', bond: 'Attaque bondie', riposte: 'Parade-riposte', parfaite: 'Parade parfaite', contreRiposte: 'Contre-riposte',
  uneDeux: 'Une-deux', uneDeuxTrois: 'Une-deux-trois', contre: 'Contre-attaque', esquive: 'Esquive et riposte', corps: 'Corps à corps', garde: 'Garde brisée',
};

export class Duel {
  constructor(foe, emit = () => {}, rng = Math.random) {
    Object.assign(this, { foe, emit, rng, score: [0, 0], calm: false, coach: null, force: {}, stats: { parades: 0, parfaites: 0, feintes: 0, echange: 0 } });
    this.enGarde();
  }
  enGarde() {
    Object.assign(this, { time: 0, over: false, hits: [], pace: 1, phrase: 0, quiet: 0, habit: ['', 0], press: 0, balance: 1, bind: 0, reason: '', riposteT: 0 });
    this.input = { walk: 0, hand: 0.6 };
    this.me = { z: -1.75, v: 0, b: 0.6, state: 'guard', t: 0, dur: 0, line: 1, kind: 'fente', trap: false, feints: 0, cool: 0, dir: 0, dodge: 0, wrong: false, hot: 0, bonus: '', push: 0, from: 0, zone: 'corps', beatT: 0 };
    this.him = { z: 1.75, v: 0, g: -0.7, want: -0.7, state: 'guard', t: 0, dur: 0, line: 1, open: false, chain: 0, trick: false, kind: 'fente', from: 0, dir: 0 };
    this.next = this.pause() * 0.6 + 0.3; this.sway = this.rng() * 6; this.mood = 0; this.moodT = 0;
  }
  get gap() { return this.him.z - this.me.z; }
  get inReach() { return this.gap <= REACH + 0.05; }
  /** Un geste est attendu : la parade, ou le changement de côté en pleine attaque. */
  get ask() {
    const { me, him } = this;
    if (this.over) return null;
    if (me.state === 'bind') return { type: 'bind' };
    if (him.state === 'lunge' && !me.wrong && !(me.dodge > 0) && me.state !== 'lunge') return { type: 'parade', dir: him.line, q: him.t / him.dur, feint: him.trick, fleche: him.kind === 'fleche' };
    if (me.state === 'lunge' && me.trap) return { type: 'degage', dir: -me.line, q: clamp((me.t - me.trapT) / (me.dur - me.trapT), 0, 1) };
    if (him.open && !this.hits.length && this.gap < REACH + FAR && me.state !== 'lunge') return { type: 'touche' };
    return null;
  }
  chance(p) { return this.rng() < p; }
  pause() { const [a, b] = this.foe.tempo; return a + this.rng() * (b - a); }
  setHim(state, dur = 0, x) { Object.assign(this.him, { state, dur, t: 0, open: false, from: this.him.z }, x); }
  setMe(state, dur = 0, x) { Object.assign(this.me, { state, dur, t: 0, trap: false, from: this.me.z }, x); }
  clash() { this.phrase++; this.quiet = 0; this.stats.echange = Math.max(this.stats.echange, this.phrase); }
  /** Sa garde s'use. À zéro, il perd l'équilibre. */
  wear(d) {
    this.balance = Math.max(0, this.balance - d / this.foe.solid);
    if (this.balance > 0) return false;
    this.balance = 0.55; this.setHim('stagger', 1.15, { open: true }); this.me.bonus = 'garde'; this.emit('broken'); return true;
  }

  // --- Le joueur : trois gestes, le contexte fait le reste ----------------
  /** Tape : attaquer. Fente, riposte, contre-attaque ou attaque bondie selon le moment. */
  lunge() {
    const { me, him, foe } = this;
    if (this.over || me.state === 'lunge' || me.state === 'bind') return false;
    if (me.state === 'recover' && me.t < 0.16 && !me.hot) { me.early = 0.2; return false; }       // tape un poil trop tôt : elle part dès que possible
    const danger = him.state === 'prep' || him.state === 'lunge', jump = me.state === 'dash' && me.dir > 0 || me.jumpT > 0;
    // Sur son attaque, seul un départ très tôt passe ; sinon la tape est ignorée et la parade reste possible
    if (danger && (him.state === 'lunge' || him.t > him.dur * 0.55 || !this.chance(foe.stop))) { this.emit('hold'); return false; }
    // Trop loin : il va chercher la distance tout seul, puis part
    if (this.gap > REACH + FAR + (jump ? 0.35 : 0) && !him.open) { if (me.charge > 0) return false; me.charge = 1.1; if (this.gap > REACH + 1) this.dash(1); return true; }
    me.charge = 0;
    const kind = me.hot > 0 && him.open ? me.bonus || 'riposte' : him.open ? me.bonus || 'riposte' : danger ? 'contre' : jump ? 'bond' : me.beatT > 0 ? 'battement' : 'fente';
    const extra = clamp(this.gap - REACH + 0.06, 0, FAR + (jump ? 0.35 : 0)), side = Math.sign(him.g) || 1, line = him.open ? (this.chance(0.5) ? 1 : -1) : -side;
    this.habit = [kind, this.habit[0] === kind ? Math.min(4, this.habit[1] + 1) : 0];
    let p = 0;                                                             // sa probabilité de fermer la ligne
    if (this.force.guard !== undefined) p = this.force.guard;
    else if (him.open) p = him.state === 'parried' ? foe.counter : 0;
    else if (him.state === 'guard' || him.state === 'dash') p = foe.guard * (0.45 + 0.55 * this.balance) * (jump ? 0.7 : 1) * (him.v < -0.4 ? 0.75 : 1) + this.habit[1] * 0.1 + (extra > 0.4 ? 0.12 : 0);
    else if (him.state === 'beaten') p = foe.guard * 0.75 + this.habit[1] * 0.13;
    const slip = !him.open && him.state === 'guard' && this.force.guard === undefined && this.chance(foe.slip + (extra > 0.3 ? 0.12 : 0));
    this.setMe('lunge', ME.travel + extra / 4.2, { line, kind, extra, feints: 0, will: !slip && this.chance(Math.min(0.94, p)), slip, zone: kind === 'contre' ? 'main' : this.chance(0.2) ? 'tete' : this.chance(0.12) ? 'jambe' : 'corps', hot: 0, jumpT: 0, bonus: '', solved: false, v: 0 });
    if (slip) { this.setHim('dash', DASH.time, { dir: 1 }); this.emit('foeDash', { dir: -1 }); }
    this.input.hand = line * 0.7; this.emit('lunge', { line, kind, far: extra > 0.15, zone: me.zone });
    return true;
  }
  /** Gauche-droite : parer, battre sa lame, ou passer dessous en pleine attaque. */
  sweep(dir) {
    const { me, him, foe } = this;
    if (this.over) return false;
    this.input.hand = dir * 0.8; me.push = 0;
    if (me.state === 'bind') { const k = dir === me.last ? 0.05 : 0.17; me.last = dir; this.bind += k; this.emit('grind', { line: dir }); return true; }
    if (me.state === 'lunge') {
      if (dir === me.line) return false;
      if (!me.trap) {                                                        // feinte voulue : changer de côté avant même qu'il ferme
        if (me.feints || me.t > me.dur * 0.42) return false;
        me.feints = 1; this.stats.feintes++; me.line = dir; me.will = me.will && this.chance(0.25 + foe.follow * 0.6); this.emit('degage', { line: dir }); return true;
      }
      me.feints++; this.stats.feintes++; this.clash(); me.line = dir; me.trap = false; me.t = Math.min(me.t, me.dur * 0.5);
      me.will = this.force.guard === undefined && me.feints < 4 && this.chance(foe.follow * 0.75 ** (me.feints - 1)); me.solved = !me.will;
      this.emit('degage', { line: dir }); return true;
    }
    if (him.state === 'lunge' && !(me.dodge > 0)) {
      if (me.wrong) return false;
      if (him.trick && dir === him.line) { this.switchLine(); return false; }        // feinte : il est passé dessous
      if (dir === him.line || foe.assist) { this.parry(dir, him.t / him.dur >= PERFECT); return true; }
      me.wrong = true; me.b = dir; this.reason = 'cote'; this.emit('wrong', { line: dir }); return false;
    }
    if (me.state === 'dash' || me.beatWait > 0) return false;
    me.beatWait = 0.09;
    if (this.gap > REACH + 0.65) { this.emit('swish', { line: dir }); return false; }
    if (him.open) { him.g = dir; this.emit('clack', { line: dir }); return true; }
    this.spam = Math.min(5, (this.spam || 0) + 1);
    if (this.chance(foe.evade * (0.45 + this.spam * (foe.assist ? 0.2 : 0.6)))) {                          // il dérobe et part dans le vide que tu laisses
      this.emit('evade', { line: dir }); him.want = -dir; him.fast = true;
      if (him.state !== 'prep' && !this.calm) this.prepare('fente', 0.55, -dir); else him.line = -dir;
      return false;
    }
    this.clash(); him.g = him.want = dir; me.beatT = 0.55;
    this.emit('beat', { line: dir });
    if (this.wear(0.09)) return true;
    if (him.state === 'prep') { if (this.chance(0.35 + (foe.assist ? 0.4 : 0))) this.setHim('beaten', 0.4); else him.line = -dir; }
    else if (him.state === 'guard' || him.state === 'beaten') this.setHim('beaten', 0.2 + foe.react * 0.5);
    return true;
  }
  parry(dir, perfect) {
    const { me, him, foe } = this;
    this.stats.parades++; if (perfect) this.stats.parfaites++;
    this.clash(); me.b = dir; if (me.state === 'recover') this.setMe('guard');
    him.g = him.want = dir; me.hot = 1.3; me.bonus = perfect ? 'parfaite' : this.phrase > 3 ? 'contreRiposte' : 'riposte'; this.riposteT = 0.55;
    const more = him.chain > 0 && !perfect;
    this.emit('parade', { line: dir, perfect, more, n: this.phrase });
    if (this.wear(perfect ? 0.42 : 0.2)) { me.bonus = 'garde'; return; }
    if (more) { him.chain--; me.hot = 0; this.riposteT = 0; this.prepare('suite', 0.5, this.chance(0.7) ? -him.line : him.line, him.chain); }
    else this.setHim('parried', foe.recover * (perfect ? 1.35 : 1), { open: true });
  }
  /** Coup de pouce vers le haut ou le bas : bond avant, bond arrière. */
  dash(dir) {
    const { me, him } = this;
    if (this.over || me.cool > 0 || me.state === 'lunge' || me.state === 'bind' || me.state === 'dash') return false;
    if (me.state === 'recover' && me.t < 0.12) return false;
    this.setMe('dash', DASH.time, { dir, cool: DASH.wait, v: dir * 2 });
    if (dir > 0) me.jumpT = 0.6;
    else if ((him.state === 'lunge' && him.t < him.dur * 0.85) || (him.state === 'prep' && him.t > him.dur * 0.7)) me.dodge = 0.5;
    this.emit('dash', { dir }); return true;
  }

  // --- Lui ------------------------------------------------------------------
  prepare(kind = 'fente', k = 1, line = 0, chain = null) {
    const { foe } = this; line = line || (this.chance(0.5) ? 1 : -1);
    if (chain === null) { chain = 0; while (chain < 3 && this.chance(foe.chain * 0.75 ** chain)) chain++; if (kind === 'fleche') chain = 0; }
    this.setHim('prep', foe.tell * k * (kind === 'fleche' ? 1.25 : 1), { kind, line, chain, trick: kind !== 'fleche' && this.chance(kind === 'suite' ? foe.trick * 0.4 : foe.trick), want: line });
    this.me.wrong = false; this.emit('prepare', { line, kind });
  }
  switchLine() { const { him } = this; him.trick = false; him.line = -him.line; him.want = him.line; him.fast = true; him.t = Math.min(him.t, him.dur * 0.3); this.emit('change', { line: him.line }); }
  think(dt) {
    const { him, foe, me } = this, target = foe.reach + foe.dist;
    if ((this.moodT -= dt) <= 0) { this.moodT = 0.35 + this.rng() * 0.9; this.mood = (this.rng() - 0.42) * 0.95; if (this.chance(0.5)) him.want = (this.chance(0.5) ? 1 : -1) * (0.45 + 0.4 * this.rng()); }
    if (this.calm) { him.v = toward(him.v, 0, 12 * dt); return; }
    const d = this.gap - (target + this.mood * foe.dance), max = foe.speed * 1.7;
    // Il se laisse rejoindre quand tu pars, et ne recule pas indéfiniment
    him.v = toward(him.v, me.charge > 0 || me.state === 'lunge' ? 0 : clamp(-d * 5, -max, max * 0.9 * clamp((4.2 - him.z) / 1.5, 0, 1)), 13 * dt);
    if ((this.next -= dt) <= 0) {
      this.next = this.pause();
      const r = this.rng();
      if (this.gap > foe.reach + 0.75) {
        if (this.gap < foe.reach + 2 && r < foe.fleche) this.prepare('fleche'); else { this.setHim('dash', DASH.time, { dir: -1 }); this.emit('foeDash', { dir: 1 }); this.next = 0.12 + this.rng() * 0.25; }
      } else if (r < foe.nerve * 0.4 && this.gap < REACH + 0.4 && me.state === 'guard') {      // il bat ta lame, puis il part
        const dir = me.b > 0 ? -1 : 1; me.push = 0.25; me.shove = dir; him.want = dir; him.fast = true; this.clash(); this.emit('foeBeat', { line: dir }); this.next = 0.1 + this.rng() * 0.3;
      } else this.prepare(r > 1 - foe.fleche * 0.6 ? 'fleche' : 'fente');
    }
  }
  startBind() {
    this.bind = 0; this.clash(); this.setMe('bind', 2.4, { last: 0, v: 0 }); this.setHim('bind', 2.4, { v: 0 }); this.emit('bind');
  }
  endBind(won) {
    const { me } = this; this.bind = 0;
    if (won) { this.setMe('guard'); me.hot = 1.6; me.bonus = 'corps'; this.setHim('stagger', 1.25, { open: true, throw: 1.05 }); }
    else { this.setMe('recover', 0.4, { throw: -1.2 }); this.reason = 'corps'; this.setHim('guard'); if (!this.calm) this.prepare('fente', 0.8); }
    this.emit('unbind', { won });
  }

  // --- Le temps ---------------------------------------------------------------
  /** Avance d'un temps réel ; rend le temps de jeu écoulé. Le jeu file, et s'étire quand un geste est attendu. */
  tick(real) {
    let sum = 0;
    for (let r = real; r > 1e-6; r -= 1 / 120) {
      const d = Math.min(r, 1 / 120), a = this.ask, { foe, him, me } = this; let goal = 1;
      this.riposteT -= d;
      if (a?.type === 'parade') goal = him.dur / foe.window;
      else if (a?.type === 'degage') goal = (me.dur - me.trapT) / Math.max(0.64, foe.window * 1.08);
      else if (a?.type === 'touche' && this.riposteT > 0) goal = 0.42;
      if (this.coach && a && a.type === this.coach && (a.q === undefined || a.q > 0.5)) goal = 0.015;
      this.pace = goal < this.pace ? goal : toward(this.pace, goal, d * 7);
      const s = d * this.pace; if (this.over) { sum += s; continue; }
      this.step(s); sum += s;
    }
    return sum;
  }
  step(dt) {
    if (this.over) return;
    const { me, him } = this;
    this.time += dt; this.quiet += dt; if (this.quiet > 1.5) this.phrase = 0;
    this.spam = Math.max(0, (this.spam || 0) - dt * 1.6);
    if (him.state === 'guard') this.balance = Math.min(1, this.balance + dt * 0.05);
    this.stepMe(dt); this.stepHim(dt);
    if (this.hits.length && (this.hits.length > 1 || this.time - this.hits[0].t > DOUBLE)) this.touch(this.hits.some((h) => !h.who), this.hits.some((h) => h.who));
    else if (me.z < -PISTE) { this.reason = 'sortie'; this.touch(false, true); } else if (him.z > PISTE) { this.reason = 'sortie'; this.touch(true, false); }
  }
  stepMe(dt) {
    const { me, him, input } = this;
    me.t += dt; for (const k of ['hot', 'cool', 'dodge', 'jumpT', 'beatT', 'beatWait', 'push']) me[k] = Math.max(0, (me[k] || 0) - dt);
    if (me.throw) { const d = Math.sign(me.throw) * Math.min(Math.abs(me.throw), 4.5 * dt); me.z += d; me.throw = Math.abs(me.throw - d) < 1e-3 ? 0 : me.throw - d; }
    if (me.state === 'lunge') {
      me.b = toward(me.b, me.line * 0.75, 14 * dt);
      me.z += Math.min(me.extra / me.dur * dt, Math.max(0, this.gap - NEAR));
      if (me.will && !me.trap && me.t > me.dur * 0.42) { me.trap = true; me.will = false; me.trapT = me.t; him.want = him.g = me.line; this.emit('guarding', { line: me.line, dir: -me.line }); }
      if (me.t >= me.dur) this.landMe();
      return;
    }
    if (me.early > 0 && (me.early -= dt) > 0 && me.t >= 0.16) { me.early = 0; if (this.lunge()) return; }
    if (me.charge > 0 && (me.charge -= dt) > 0 && this.gap < REACH + 0.5) { me.charge = 0; if (this.lunge()) return; }
    if (me.push > 0) me.b = toward(me.b, me.shove, 16 * dt); else me.b = toward(me.b, clamp(input.hand, -1, 1), ME.hand * dt);
    if (me.state === 'bind') { me.v = 0; return; }
    if (me.state === 'dash') {
      const d = me.dir > 0 ? DASH.fwd : -DASH.back, was = ease((me.t - dt) / me.dur), now = ease(me.t / me.dur);
      me.z = Math.min(me.z + d * (now - was), Math.max(me.z, him.z - NEAR)); if (me.t >= me.dur) this.setMe('guard');
      return;
    }
    // Pouce au repos : il tient sa distance tout seul
    const idle = this.auto && !input.walk, near = him.state === 'prep' || him.state === 'lunge' ? 0 : this.gap > 2.95 ? Math.min(0.75, (this.gap - 2.7) * 1.4) : this.gap < 2.3 && me.z > -4.5 ? -0.3 : 0, walk = me.charge > 0 ? 1 : idle ? near : input.walk;
    me.v = toward(me.v, walk * (walk > 0 ? ME.forward : ME.back), ME.accel * dt);
    if (me.state === 'recover') { if (me.t >= me.dur) this.setMe('guard'); else if (me.t < 0.12) { me.v = 0; return; } }
    me.z = Math.min(me.z + me.v * dt * (me.state === 'recover' ? 0.55 : 1), Math.max(me.z, him.z - NEAR));
    // Coller à lui et pousser encore : corps à corps
    const stuck = this.gap < NEAR + 0.06 && input.walk > 0.3 && (him.state === 'guard' || him.state === 'beaten'); this.press = stuck ? this.press + dt : 0;
    if (this.press > 0.2 && !this.calm) { this.press = 0; this.startBind(); }
  }
  landMe() {
    const { me, him, foe } = this, trapped = me.trap;
    if (this.gap > REACH + (me.slip ? 0.08 : 0.32)) {
      this.setMe('recover', 0.42); this.reason = 'court'; this.emit('short', { slip: me.slip });
      if (!this.calm && this.chance(foe.punish)) this.prepare('fente', 0.7);
    } else if (trapped) {
      this.setMe('recover', 0.34); this.clash(); this.reason = 'pare'; this.emit('parried', { line: me.line, n: this.phrase });
      if (!this.calm && this.chance(foe.riposte)) this.prepare('riposte', 0.5); else this.setHim('guard');
    } else { this.setMe('recover', 0.42); this.hits.push({ who: 0, t: this.time }); }
  }
  stepHim(dt) {
    const { him, foe, me } = this;
    him.t += dt;
    him.g = toward(him.g, him.want, (him.fast ? 18 : foe.hand) * dt); if (him.g === him.want) him.fast = false;
    if (him.throw) { const d = Math.min(him.throw, 4.5 * dt); him.z += d; him.throw = him.throw - d < 1e-3 ? 0 : him.throw - d; }
    const s = him.state;
    if (s === 'guard') { this.think(dt); if (him.state === 'guard') him.z = Math.max(him.z + him.v * dt, Math.min(him.z, me.z + NEAR)); return; }
    if (s === 'bind') {
      const want = BIND_GAP, mid = (me.z + him.z) / 2, g = toward(this.gap, want, 4 * dt); me.z = mid - g / 2; him.z = mid + g / 2;
      if (!this.calm) this.bind -= foe.force * dt; const drift = this.bind * 0.5 * dt; me.z += drift; him.z += drift;
      if (this.bind >= 1 || (him.t >= him.dur && this.bind > 0)) this.endBind(true); else if (this.bind <= -0.9 || him.t >= him.dur) this.endBind(false);
      return;
    }
    if (s === 'dash') {
      const d = him.dir * (him.dir > 0 ? 0.95 : 0.85), was = ease((him.t - dt) / him.dur), now = ease(him.t / him.dur);
      him.z = Math.max(him.z + d * (now - was), Math.min(him.z, me.z + NEAR + 0.1)); him.v = d * 2; if (him.t >= him.dur) this.setHim('guard');
      return;
    }
    if (s === 'prep') {
      const far = this.gap - foe.reach; if (far > 0.1) him.z -= Math.min(far, (him.kind === 'fleche' ? 2.2 : 1.5) * dt);
      if (him.t >= him.dur) {
        if (this.gap > foe.reach + (him.kind === 'fleche' ? 2.4 : 0.95)) { this.setHim('guard'); this.next = 0.2 + this.rng() * 0.4; }
        else { this.setHim('lunge', FOE_TRAVEL * (him.kind === 'fleche' ? 1.35 : 1), { budget: him.kind === 'fleche' ? 2.6 : 0.8 }); me.wrong = false; this.emit('foeLunge', { line: him.line, kind: him.kind, feint: him.trick }); }
      }
    } else if (s === 'lunge') {
      const go = Math.min(Math.max(0, this.gap - foe.reach + 0.1), him.budget || 0, 9 * dt); him.z -= go; him.budget -= go;
      if (him.trick && him.t > him.dur * 0.5) this.switchLine();
      if (him.t >= him.dur) this.landHim();
    } else {
      if (s !== 'beaten' && him.t > him.dur * 0.7) him.z = Math.min(him.z + 1.4 * dt, Math.max(him.z, me.z + foe.reach + 0.3));
      if (him.t >= him.dur) { this.setHim('guard'); if (!this.calm) { this.next = this.pause() * 0.55; if (s === 'parried' && this.chance(0.4)) { this.setHim('dash', DASH.time, { dir: 1 }); this.emit('foeDash', { dir: -1 }); } } }
    }
  }
  landHim() {
    const { him, foe, me } = this, slipped = me.dodge > 0 && him.kind !== 'fleche';
    if (slipped || this.gap > foe.reach + 0.12) {
      if (him.chain > 0 && !slipped) { him.chain--; this.prepare('suite', 0.55, 0, him.chain); return; }
      this.setHim('recover', foe.recover * 1.1, { open: true }); me.hot = 1.4; me.bonus = 'esquive'; this.riposteT = 0.6; this.emit('foeShort', { perfect: slipped });
    } else if (me.state === 'lunge' && this.hits.length === 0 && me.t > me.dur * 0.75 && me.solved) { this.setHim('recover', 0.4, { open: true }); }
    else { if (!this.reason || him.kind === 'fleche') this.reason = him.kind === 'fleche' && me.dodge > 0 ? 'fleche' : this.reason || 'pris'; this.setHim('recover', 0.5, { open: true }); this.hits.push({ who: 1, t: this.time }); }
  }
  touch(me, him) {
    this.over = true;
    const last = TOUCHES - 1, void_ = me && him && this.score[0] === last && this.score[1] === last;     // double à 4 partout : on rejoue
    if (!void_ && !this.calm) { this.score[0] += me; this.score[1] += him; }
    this.emit('touch', { me, him, annulled: void_, botte: me && !him && this.reason !== 'sortie' ? this.botte : null, n: this.phrase, end: !this.calm && Math.max(...this.score) >= TOUCHES, won: this.score[0] > this.score[1] });
  }
  /** Le nom de ce que tu viens de faire. */
  get botte() { const { me } = this; return me.feints > 1 ? 'uneDeuxTrois' : me.feints ? 'uneDeux' : me.kind; }
  /** Une phrase qui apprend quelque chose. */
  why({ me, him }) {
    if (this.reason === 'sortie') return me ? 'Tu l’as poussé hors de la piste.' : 'Tu es sorti de la piste. Garde de la place derrière toi.';
    if (me && him) return 'Vous êtes partis ensemble. Pare d’abord.';
    if (me) return { fente: 'Partie au bon moment.', battement: 'Sa lame écartée, la voie était libre.', bond: 'Bond et fente enchaînés : il n’a pas suivi.', riposte: 'Parée, rendue.', parfaite: 'Parée au tout dernier moment.', contreRiposte: 'Un échange complet, et le dernier mot.', uneDeux: 'Il a fermé d’un côté, tu es passé de l’autre.', uneDeuxTrois: 'Deux changements de côté : il était perdu.', contre: 'Partie pendant qu’il se préparait.', esquive: 'Il a frappé dans le vide.', corps: 'Repoussé, puis touché.', garde: 'Sa garde a cédé.' }[this.botte];
    return { cote: 'Suis le sens de la flèche.', pare: 'Quand il bloque, glisse de l’autre côté.', court: 'Il a reculé, puis contré.', corps: 'Alterne gauche et droite plus vite.', fleche: 'Celle-là, il faut la parer.', pris: 'Glisse dans le sens de la flèche.' }[this.reason] || 'Glisse dans le sens de la flèche.';
  }
}
