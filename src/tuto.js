// Le mini tuto des essais : on apprend en faisant. Une étape à la fois : on lit, on fait le vrai geste, le jeu dit ce qui vient de se passer.
// Rien ne se valide tout seul : un doigt posé au hasard ne suffit pas, et rien ne compte tant que la phrase n'a pas pu être lue.
// clé, titre, geste à faire, ce que le jeu répond, démonstration du doigt
const LAME = ['lame', 'Ton pouce tient l’épée', 'Pose-le et dessine un grand rond', 'Oui : ta lame suit ton pouce', 'rond'];
const PARE = ['pare', 'Il attaque !', 'Glisse ton pouce vers sa lame pour l’écarter', 'Paré : sa lame est écartée', 'cote'], TAPE = ['tape', 'Il est ouvert', 'Tape l’écran, d’un petit coup bref', 'Touché !', 'tape'], TOUT = ['tout', 'Maintenant, tout seul', 'Écarte sa lame, puis tape', 'Parfait. Le match commence', ''];
const BOND = ['bond', 'Esquive d’un bond', 'Il attaque : tape une fois, en bas de l’écran', 'Esquivé : il est ouvert, à toi', 'unbas'];
const PAS = {
  jambes: [['avant', 'Pour avancer', 'Pousse ton pouce tout en haut et garde-le', 'Oui : tu avances', 'haut'], ['arriere', 'Pour reculer', 'Tire ton pouce tout en bas et garde-le', 'Oui : tu recules', 'bas']],
  double: [['avant', 'Pour avancer', 'Tape deux fois au milieu de l’écran', 'Oui : tu avances', 'tape'], ['arriere', 'Pour reculer', 'Tape deux fois en bas de l’écran', 'Oui : tu recules', 'tapebas']],
};
export const tutoPour = (id) => ['double', 'lame', 'jambes'].includes(id);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

export class Tuto {
  /** `montre(étape, n, total, phase)` : phase 'lire', 'faire' ou 'bravo' ; `jauge(0..1)` ; `touche(x)` : une vraie touche, avec toute sa fête ; `encore(message)` : raté, on remet en garde ; `fini()`. */
  constructor(d, id, on, seul = false) {
    Object.assign(this, { d, on, n: -1, t: 0, phase: '', doigt: true, vu: new Set(), pares: 0, cote: 1, clos: false, rate: false, attente: 0, notes: [], duree: 0 });
    this.etapes = seul ? [BOND] : [LAME, ...(PAS[id] || []), PARE, TAPE, ...(id === 'jambes' ? [BOND] : []), TOUT]; const moi = this, emit = d.emit, vrai = Object.getOwnPropertyDescriptor(cherche(d, 'retenu'), 'retenu').get;
    // Il ne pense plus tout seul : il garde la bonne distance, et n'attaque que quand la leçon le demande
    d.think = (dt) => { const but = ['pare', 'tape', 'bond', 'tout'].includes(moi.k) ? 2.65 : 3.5, v = borne((but - d.gap) * 2, moi.k === 'avant' || moi.k === 'arriere' ? 0 : -1.6, 1.8); d.him.v += (v - d.him.v) * Math.min(1, dt * 6); };
    Object.defineProperty(d, 'retenu', { configurable: true, get() {
      if (moi.k === 'bond') return !d.over && d.threat && !d.him.vide && !d.him.lu && d.pointe < 0.6 ? 0.03 : 1;
      if (moi.k !== 'pare') return vrai.call(d); const { him } = d;      // la première fois, sa pointe attend ton geste
      return !d.over && d.threat && !him.lu && !d.devant && !d.place && d.pointe < 0.5 ? (moi.bloque > 3 ? 0.006 : 0.03) : 1;
    } });
    d.emit = (e, x) => {
      if (e === 'dash' && x?.esquive && this.k === 'bond') this.bravo();
      if (e === 'parade') { if (this.k === 'pare') { this.pares++; if (this.pares >= 2) this.bravo(); } else if (this.k === 'tout') this.pares++; }
      if (e === 'touch' && ['lame', 'avant', 'arriere'].includes(this.k)) { this.d.score[0] = this.d.score[1] = 0; this.on.encore(''); return; }      // on apprend encore à tenir et à marcher : rien à reprocher
      if (e === 'touch') { this.d.score[0] = this.d.score[1] = 0; if (x.me && !x.him && (this.k === 'tape' || this.k === 'tout' && this.pares)) { on.touche?.(x); this.bravo(); } else if (x.me && !x.him && this.phase === 'bravo') on.touche?.(x); else this.rate = x.him ? 'Raté : place ta lame devant la sienne' : 'D’abord, écarte sa lame'; if (this.k === 'bond' && this.phase !== 'bravo') this.rate = 'Raté : tape dès que son bras part'; return; }
      emit(e, x);
    };
    d.facile = true; this.suivante();
  }
  get k() { return this.etapes[this.n]?.[0] || ''; }
  va(phase) { if (phase === 'bravo' && this.note) this.note.ok = true; this.phase = phase; this.t = 0; this.on.montre(this.etapes[this.n], this.n, this.etapes.length, phase); }
  bravo() { if (this.phase === 'bravo') return; this.on.jauge(1); this.va('bravo'); }
  suivante() { this.n++; Object.assign(this, { pares: 0, bloque: 0, attente: 0.5 }); this.vu.clear(); if (this.etapes[this.n]) this.notes.push(this.note = { k: this.k, t: 0, g: -1, tapes: [], esq: 0, rates: [], ok: false }); if (!this.etapes[this.n]) { this.clos = true; return this.on.fini(); } this.on.jauge(0); this.va('lire'); }
  /** Une tape pendant la leçon : `haut` va de 0, en haut de l'écran, à 1, en bas. */
  geste(esquive, haut) { const o = this.note; if (!o || o.ok) return; if (esquive) o.esq++; o.tapes.push(Math.round(haut * 10)); }
  /** Pour le rapport : ce que la personne a compris, étape par étape. `fin` : finie, passée ou quittée. */
  resume(fin) {
    const NOM = { lame: 'tenir l’épée', avant: 'avancer', arriere: 'reculer', pare: 'parer deux fois', tape: 'toucher', bond: 'esquiver', tout: 'parer puis toucher' }, s = (t) => t.toFixed(1) + ' s', L = this.notes;
    return [`LEÇON ${fin} : ${L.filter((o) => o.ok).length} étape${L.filter((o) => o.ok).length > 1 ? 's' : ''} réussie${L.filter((o) => o.ok).length > 1 ? 's' : ''} sur ${this.etapes.length}, ${Math.round(this.duree)} s`, ...L.map((o) => {
      const R = {}; for (const m of o.rates) R[m] = (R[m] || 0) + 1; return `   ${NOM[o.k]} : ${o.ok ? 'réussi en ' + s(o.t) : 'pas fini, ' + s(o.t)} | premier geste à ${o.g < 0 ? 'jamais' : s(o.g)}${o.tapes.length ? ` | tapes ${o.tapes.length}, hauteur ${o.tapes.slice(0, 8).join(' ')}` : ''}${o.esq ? ` | esquives ${o.esq}` : ''}${o.rates.length ? ` | ratés ${o.rates.length} : ${Object.entries(R).map(([m, n]) => `${m}${n > 1 ? ' x' + n : ''}`).join(' ; ')}` : ''}`;
    })].join('\n');
  }
  /** À chaque image, avant le duel. */
  tick(dt) {
    const { d, k } = this, { him, me, input } = d; if (this.clos) return; this.t += dt; this.duree += dt; if ((this.k === 'avant' || this.k === 'arriere') && !this.doigt) this.d.input.x = this.d.input.y = 0; { const o = this.note; if (o && !o.ok) { o.t += dt; if (this.doigt && o.g < 0) o.g = o.t; } }
    if (this.rate && this.phase !== 'bravo') { const m = this.rate; this.note?.rates.push(m); this.rate = false; this.pares = this.k === 'pare' ? this.pares : 0; this.attente = 1; this.on.encore(m); return this.va('faire'); } this.rate = false;
    if (this.phase === 'bravo') { if (this.t < 1.5) return; if (d.over) this.on.encore(''); return this.suivante(); }
    if (this.phase === 'lire') { if (this.t < (k === 'tout' ? 1.6 : 2.2)) return; this.z = me.z; this.va('faire'); }
    if (k === 'lame') { if (this.doigt && Math.hypot(input.x, input.y) > 0.6) this.vu.add(Math.floor((Math.atan2(input.y, input.x) / Math.PI + 1) * 3.999)); this.on.jauge(this.vu.size / 7); if (this.vu.size >= 7) this.bravo(); }
    else if (k === 'avant' || k === 'arriere') { const q = (me.z - this.z) * (k === 'avant' ? 1 : -1) / 0.6; if (q < 0) this.z = me.z; this.on.jauge(borne(q, 0, 1)); if (q >= 1) this.bravo(); else { this.tient = this.doigt && !input.walk ? (this.tient || 0) + dt : 0; if (this.tient > 1.1) { this.tient = -1.5; const m = k === 'avant' ? 'Encore plus haut, et garde-le' : 'Encore plus bas, et garde-le'; this.note?.rates.push(m); this.on.dit?.(m); } } }
    else if (k === 'pare' || k === 'tout' || k === 'bond') { if (k === 'bond') d.retraite = false;
      this.bloque = d.threat && d.cours < 0.2 ? this.bloque + dt : 0; if (k === 'pare') this.on.jauge(this.pares / 2);
      if (him.state === 'guard' && me.state === 'guard' && !d.over && d.gap < 3.1 && (this.attente -= dt) < 0) { this.attente = 1.1; if (k === 'tout') this.pares = 0; this.cote *= -1; d.attack('fente'); Object.assign(him, { o: [this.cote * 0.995, 0.1], line: this.cote, lx: this.cote, tours: 0, fake: false, chain: 0, dur: 0.65 }); }
    } else if (k === 'tape' && him.state === 'guard' && d.gap < 2.9 && me.state === 'guard' && !d.over) d.chasse1('riposte', 90, [this.cote, 0.2], 0.4);      // sa lame est de côté, et y reste : à toi
  }
}
const cherche = (o, k) => { while (o && !Object.hasOwn(o, k)) o = Object.getPrototypeOf(o); return o; };
