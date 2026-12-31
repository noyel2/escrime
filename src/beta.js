// Le bêta test : quatre classiques tirés au sort, du plus facile au plus fort, puis une légende au choix. Un seul rapport à copier.
// Tout le reste du jeu dort derrière. Pour le réveiller, il suffit de mettre EVEIL à vrai.
const EVEIL = false;
export const BETA = !EVEIL && typeof location !== 'undefined' && location.hash !== '#test';
/** Les quatorze classiques, rangés par difficulté mesurée. On en tire un par marche : c'est toujours de plus en plus dur. */
export const MARCHES = [
  ['Facile', ['gaston', 'basile', 'philippine']],
  ['Moyen', ['ines', 'momo', 'sven', 'odile']],
  ['Fort', ['marquis', 'akiko', 'antonin', 'tibor']],
  ['Très fort', ['anselme', 'salome', 'corbeau']],
];
/** Trois légendes à l'épée simple, trois tempéraments : le complet, la rusée, le flambeur. */
export const FINALE = ['champion', 'isaure', 'mousquetaire'], MAITRE = { marquis: 0.2, akiko: 0.2, antonin: 0.2, tibor: 0.1, anselme: 0.4, salome: 0.3, corbeau: 0.2, champion: 0.9, isaure: 0.95, mousquetaire: 1 };
/** Le Corbeau était le tout dernier de l'ancien jeu : ici il partage sa marche avec Anselme et Salomé, il redescend à leur hauteur. */
export const DOUX = { corbeau: { window: 0.78, tell: 0.32, recover: 0.68, react: 0.16, hand: 13, solid: 1.8, riposte: 0.95 } };
export const PISTE = 2;                                     // lame et jambes : le seul mode qu'on affine
const GARDE = 40, PLACE = 16000, MOTS = 1500;               // assez court pour tenir dans un message

export class Beta {
  constructor(store, rng = Math.random) {
    this.store = store; this.rng = rng; const s = store.get().beta || {}; this.l = Array.isArray(s.l) ? s.l : []; this.mot = typeof s.mot === 'string' ? s.mot : ''; this.lec = Array.isArray(s.lec) ? s.lec : []; this.leg = FINALE.includes(s.leg) ? s.leg : FINALE[0];
    const ok = Array.isArray(s.e) && s.e.length === MARCHES.length && s.e.every((id, i) => MARCHES[i][1].includes(id)); if (ok) this.e = s.e; else this.tire();
  }
  /** Le mode privé refuse parfois de garder : la partie en cours, elle, reste en mémoire. */
  range() { this.store.set({ beta: { l: this.l, e: this.e, leg: this.leg, mot: this.mot, lec: this.lec } }); }
  tire() { const avant = this.e || []; this.e = MARCHES.map(([, l], i) => { const q = l.filter((id) => id !== avant[i]); return q[Math.floor(this.rng() * q.length)]; }); this.range(); }
  choisit(id) { this.leg = id; this.range(); }
  note(id, score, fini, duree, texte) { this.l = [...this.l, { id, s: [...score], fini, t: Math.round(duree), texte }].slice(-GARDE); this.range(); }
  /** La leçon compte aussi : on voit où l'on hésite. Les trois dernières suffisent. */
  lecon(texte) { this.lec = [...this.lec, String(texte).slice(0, 1500)].slice(-3); this.range(); }
  dire(mot) { this.mot = String(mot || '').trim().slice(0, MOTS); this.range(); }
  /** On repart de zéro, avec quatre autres adversaires. */
  efface() { this.l = []; this.lec = []; this.mot = ''; this.tire(); }
  /** De 0, facile, à 4, légende. */
  cran(id) { const i = MARCHES.findIndex(([, l]) => l.includes(id)); return i < 0 ? 4 : i; }
  niveau(id) { return FINALE.includes(id) ? 'Légende' : (MARCHES.find(([, l]) => l.includes(id)) || [''])[0]; }
  /** Son meilleur match allé au bout, ou rien. */
  bilan(id) { const l = this.l.filter((m) => m.id === id && m.fini); return l.length ? l.reduce((a, m) => (m.s[0] - m.s[1] > a.s[0] - a.s[1] ? m : a)) : null; }
  battu(id) { return this.l.some((m) => m.id === id && m.fini && m.s[0] > m.s[1]); }
  /** Où on en est : 0 à 3, un classique ; 4, la légende ; 5, tout est gagné. */
  get rang() { const i = this.e.findIndex((id) => !this.battu(id)); return i >= 0 ? i : FINALE.some((id) => this.battu(id)) ? 5 : 4; }
  get fini() { return this.rang === 5; }
  /** Un adversaire s'ouvre quand tous ceux d'avant sont battus. */
  ouvert(i) { return i <= this.rang; }
  /** L'adversaire d'après, 'legende' quand c'est le moment de choisir, ou rien. */
  suivant(id) { const i = this.e.indexOf(id); return i < 0 ? null : this.e[i + 1] || 'legende'; }
  /** Un seul texte pour tous les matchs. S'il devient trop long, les plus anciens ne gardent que leur score. */
  rapport(nom, appareil = '') {
    const g = this.l.filter((m) => m.fini && m.s[0] > m.s[1]).length, p = this.l.filter((m) => m.fini && m.s[0] < m.s[1]).length, a = this.l.filter((m) => !m.fini).length, s = (n) => (n > 1 ? 's' : '');
    const tete = [`TOUCHÉ, rapport du bêta test${appareil ? ' | ' + appareil : ''}`, `${this.l.length} match${s(this.l.length)} : ${g} gagné${s(g)}, ${p} perdu${s(p)}${a ? `, ${a} arrêté${s(a)}` : ''}`, ...(this.mot ? [`COMMENTAIRE : ${this.mot}`] : []), ...this.lec.map((t) => '\n' + t)];
    let reste = PLACE - tete.join('\n').length; const blocs = this.l.map((m, i) => { const t = `\n${i + 1}. ${nom(m.id)} (${this.niveau(m.id)}) : ${m.fini ? (m.s[0] > m.s[1] ? 'GAGNÉ' : 'PERDU') : 'ARRÊTÉ'} ${m.s.join('-')} en ${m.t} s`; reste -= t.length + 1; return [t, m.texte || '']; });
    for (let i = blocs.length - 1; i >= 0; i--) { const n = blocs[i][1].length + 1; if (n > reste) blocs[i][1] = ''; else reste -= n; }
    return [...tete, ...blocs.map(([t, x]) => (x ? t + '\n' + x : t))].join('\n');
  }
}
