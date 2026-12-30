// Le mini tuto des essais : on apprend en faisant. Une phrase, un geste ; dès que le geste est fait, la suivante.
// Personne ne marque : si sa pointe arrive et que rien ne l'arrête, le temps attend.
const PAS = { double: 'Double tape : avance. En bas : recule', jambes: 'Pousse haut : avance. Bas : recule' };
export const tutoPour = (id) => ['double', 'lame', 'jambes'].includes(id);

export class Tuto {
  /** `dit(texte, n, total)`, `bravo()`, `fini()`, `encore()` : il a touché, on remet en garde. */
  constructor(d, id, on) {
    Object.assign(this, { d, on, n: -1, t: 0, bon: 0, trajet: 0, x: null, z: 0, cote: 1, fait: false, clos: false });
    this.etapes = [['lame', 'Pouce posé : ta lame le suit'], ...(PAS[id] ? [['pas', PAS[id]]] : []), ['pare', 'Il attaque : pousse sa lame de côté'], ['tape', 'Il est ouvert : tape !']];
    const moi = this, emit = d.emit;
    d.think = (dt) => { const v = moi.k === 'tape' ? 0 : Math.max(-1.6, Math.min(1.6, ((moi.k === 'pare' ? 2.65 : 3.5) - d.gap) * 2)); d.him.v += (v - d.him.v) * Math.min(1, dt * 6); };
    Object.defineProperty(d, 'retenu', { configurable: true, get() {
      const { him, me } = d; if (d.over) return 1;
      if (moi.k === 'pare' && d.threat && !him.lu && !d.devant && !d.place && d.pointe < 0.4) return moi.bloque > 2.5 ? 0.006 : 0.05;
      if (moi.k === 'tape' && d.atoi && me.state !== 'lunge' && him.t > 0.25) return 0.03;
      return 1;
    } });
    d.emit = (e, x) => {
      if (e === 'parade') { if (this.k === 'pare') this.passe(); }
      if (e === 'touch') { if (x.me && !x.him && this.k === 'tape') { emit('clash', { p: x.hits?.[0]?.p || d.me.sword.t, n: [0, 0, 1], k: 6, la: 0.5, lb: 0.5, line: 1 }); this.passe(); } else this.rate = true; return; }
      if (e !== 'temps' || this.k === 'pare') emit(e, x);
    };
    this.suivante();
  }
  get k() { return this.etapes[this.n]?.[0] || ''; }
  passe() { if (this.fait) return; this.fait = true; this.bon = this.k === 'pare' ? 0.02 : 0.45; this.on.bravo(); }
  suivante() {
    this.n++; Object.assign(this, { t: 0, trajet: 0, x: null, z: this.d.me.z, fait: false, bloque: 0, attente: 0.7 }); const e = this.etapes[this.n];
    if (!e) { if (!this.clos) { this.clos = true; this.on.fini(); } return; } this.on.dit(e[1], this.n, this.etapes.length);
  }
  /** À chaque image, avant le duel. */
  tick(dt) {
    const { d } = this, { him, me, input } = d; if (this.clos) return; this.t += dt;
    if (this.rate) { this.rate = false; if (this.fait) return this.suivante(); d.score[0] = d.score[1] = 0; if (this.k === 'tape') this.n--; this.on.encore(); this.n--; return this.suivante(); }
    if (this.fait) { if ((this.bon -= dt) <= 0) this.suivante(); return; }
    if (this.k === 'lame') { if (this.x) this.trajet += Math.hypot(input.x - this.x[0], input.y - this.x[1]); this.x = [input.x, input.y]; if (this.trajet > 2.2 && this.t > 0.9) this.passe(); }
    else if (this.k === 'pas') { if (Math.abs(me.z - this.z) > 0.35 && this.t > 0.6) this.passe(); }
    else if (this.k === 'pare') {
      this.bloque = d.threat && d.cours < 0.2 ? this.bloque + dt : 0;
      if (him.state === 'guard' && d.gap < 3.1 && (this.attente -= dt) < 0) { this.attente = 1; this.cote *= -1; d.attack('fente'); Object.assign(him, { o: [this.cote * 0.995, 0.1], line: this.cote, lx: this.cote, tours: 0, fake: false, chain: 0, dur: Math.max(him.dur, 0.6) }); }
    } else if (this.k === 'tape' && this.t > 0.5 && !['parried', 'recover'].includes(him.state) && me.state !== 'lunge' && me.state !== 'recover' && !d.over) { this.n -= 2; this.suivante(); }      // trop tard : il recommence
  }
}
