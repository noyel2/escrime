// Une salle qui retient son souffle : pas, acier, sonnerie. Tout est synthétisé.
import PATIN from './sons/patin.mp3';
import ARMES from './sons/armes.mp3';
let ctx, out, veil, noise, planche, glace, lameT = -1, lameN = 0;
export let muted = false;
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.6; }
export function unlock() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 18000; out.connect(veil).connect(ctx.createDynamicsCompressor()).connect(ctx.destination); setMuted(muted);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const lire = (u, f) => ctx.decodeAudioData(Uint8Array.from(atob(u.split(',')[1]), (c) => c.charCodeAt(0)).buffer, f, () => {}); lire(PATIN, (b) => { glace = b; }); lire(ARMES, (b) => { planche = b; });
    ctx.resume?.().catch(() => {});
  } catch { ctx = null; }
}
function env(v, a, d, t, pan) {
  const g = ctx.createGain(), p = ctx.createStereoPanner(), n = ctx.currentTime + t;
  g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(0.0001, n + a + d);
  g.connect(p).connect(out); p.pan.value = pan * 0.5; return [g, n, n + a + d + 0.05];
}
function tone(f, v, a, d, type = 'sine', to = f, t = 0, pan = 0) {
  if (!ctx) return; const [g, n, e] = env(v, a, d, t, pan), o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + a + d); o.connect(g); o.start(n); o.stop(e);
}
function hiss(f, v, a, d, to = f, q = 1.2, t = 0, pan = 0) {
  if (!ctx) return; const [g, n, e] = env(v, a, d, t, pan), s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
  s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(to, n + a + d);
  s.connect(b).connect(g); s.start(n, Math.random()); s.stop(e);
}
function lame(i, v, vite) {
  if (!ctx || !glace) return; const s = ctx.createBufferSource(), g = ctx.createGain(); lameT = ctx.currentTime;
  s.buffer = glace; s.playbackRate.value = vite; g.gain.value = v; s.connect(g).connect(out); s.start(0, i + 0.02, 0.95);
}
// De vrais chocs enregistrés (src/sons/armes.mp3) : [départ, durée], plusieurs prises de chaque, jamais deux fois la même de suite
const PRISES = { fouet: [[0.05, 0.62], [0.71, 0.62], [1.37, 0.62]], cuir: [[2.03, 0.16], [2.23, 0.17]], tend: [[2.44, 0.3]], grince: [[2.78, 0.8]], bois: [[3.62, 0.17], [3.83, 0.17], [4.04, 0.17], [4.25, 0.17]], fer: [[4.46, 0.3], [4.8, 0.26]], hampe: [[5.1, 0.16], [5.3, 0.16]] }, tour = {};
/** `v` : la force, `vite` : la hauteur (plus lent, plus gros), `bas` : on ne garde que le dessous. */
function prise(n, v, vite = 1, pan = 0, t = 0, bas = 0) {
  if (!ctx || !planche) return; const l = PRISES[n], i = tour[n] = l.length < 2 ? 0 : ((tour[n] ?? 0) + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = planche; s.playbackRate.value = vite * (0.97 + 0.06 * Math.random()); g.gain.value = v; p.pan.value = pan * 0.5;
  if (bas) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = bas; s.connect(f).connect(g); } else s.connect(g); g.connect(p).connect(out); s.start(ctx.currentTime + t, l[i][0], l[i][1]);
}
/** Ta lame qui sonne : `h` la hauteur, `d` ce qu'il en reste quand l'autre arme l'étouffe. */
const sonne = (v, h = 1, d = 1, pan = 0) => { for (const [f, k, e] of [[2130, 0.17, 0.7], [3370, 0.13, 0.5], [4710, 0.08, 0.36], [6250, 0.05, 0.22], [1240, 0.07, 0.25]]) tone(f * h, k * v, 0.001, e * d, 'sine', f * h * 0.996, 0, pan); }, coup = (v, f = 210, d = 0.08, pan = 0) => tone(f, v, 0.001, d, 'triangle', f * 0.42, 0, pan), mord = (v, f = 5200, pan = 0) => hiss(f, v, 0.001, 0.045, f * 0.58, 0.7, 0, pan);
/**
 * Ce que l'arme d'en face fait entendre. choc : quand ta lame la rencontre (force b, hauteur h, côté p) · frotte : quand elles glissent · file : quand elle passe [grave, aigu, force, durée] ·
 * leve : quand elle s'arme · touche : quand c'est elle qui te touche
 */
const acier = { choc(b, h, p) { coup(0.32 * b, 210, 0.08, p); sonne(b, h, 1, p); mord(0.35 * b, 5200, p); }, file: [600, 2200, 1, 0.14], leve() { sfx.glint(); } };
const lourde = (h, d, f, leve) => ({ choc(b, k, p) { coup(0.55 * b, f, 0.13, p); sonne(b * 0.95, h * k, d, p); mord(0.3 * b, 3600, p); }, frotte: 0.7, file: [320, 1100, 1.3, 0.2], leve: leve || (() => { sfx.glint(); sfx.effort(); }), touche() { tone(120, 0.6, 0.001, 0.26, 'sine', 40); } });
const bronze = { choc(b, h, p) { coup(0.4 * b, 240, 0.09, p); for (const [f, v, d] of [[1050, 0.15, 0.42], [1690, 0.12, 0.34], [2540, 0.08, 0.24], [3620, 0.04, 0.14]]) tone(f * h, v * b, 0.001, d, 'sine', f * h * 0.994, 0, p); mord(0.24 * b, 3400, p); }, frotte: 0.75, file: [520, 1700, 1, 0.13], leve() { tone(1690, 0.02, 0.001, 0.14); } };
const MATIERES = {
  // Le cuir : une gifle sèche, puis la tresse qui glisse. Ta lame seule tinte, étouffée
  fouet: { choc(b, h, p) { prise('cuir', 0.75 * b, 0.95, p); coup(0.18 * b, 170, 0.06, p); sonne(0.22 * b, h * 0.92, 0.35, p); }, frotte(k) { hiss(900 + 500 * k, 0.05 + 0.09 * k, 0.015, 0.09, 1500, 1.1); }, file: null, leve() { prise('grince', 0.22, 1.25); }, touche() { prise('fouet', 0.42); prise('cuir', 0.6, 0.85); } },
  // Le gourdin : du bois ferré, lourd. Un coup sourd, les clous qui cognent, et ta lame qui plie sans chanter
  massue: { choc(b, h, p) { tone(82, 0.75 * b, 0.001, 0.24, 'sine', 40, 0, p); prise('fer', 0.62 * b, 0.62, p); prise('bois', 0.5 * b, 0.55, p, 0, 1800); sonne(0.2 * b, 0.68 * h, 0.3, p); }, frotte(k) { hiss(620 + 300 * k, 0.07 + 0.11 * k, 0.01, 0.08, 480, 0.9); prise('hampe', 0.12 * k, 0.7); }, file: [120, 420, 2.1, 0.3], leve() { sfx.effort(); }, touche() { tone(70, 1, 0.001, 0.45, 'sine', 28); prise('fer', 0.5, 0.5, 0, 0, 1200); hiss(260, 0.4, 0.001, 0.14, 90, 0.8); } },
  // Le bâton : bois contre acier, net et creux
  baton: { choc(b, h, p) { prise('bois', 1.2 * b, 0.92, p); tone(205, 0.32 * b, 0.001, 0.08, 'sine', 120, 0, p); sonne(0.17 * b, h * 0.9, 0.28, p); }, frotte(k) { hiss(1300 + 500 * k, 0.05 + 0.08 * k, 0.01, 0.07, 1000, 1.2); }, file: [260, 900, 1.4, 0.18], leve() { sfx.feu(0.5); }, touche() { prise('bois', 0.8, 0.66); tone(105, 0.55, 0.001, 0.2, 'sine', 45); } },
  // La lance : la hampe répond avant le fer
  lance: { choc(b, h, p) { prise('hampe', 0.6 * b, 1.05, p); prise('bois', 0.35 * b, 1.05, p); coup(0.24 * b, 200, 0.07, p); sonne(0.5 * b, h * 0.96, 0.5, p); }, frotte: 0.85, file: [420, 1700, 1.2, 0.2], leve() { sfx.glint(); }, touche() { prise('hampe', 0.4, 0.9); } },
  // La hache : un gros fer au bout d'un manche
  hache: { choc(b, h, p) { tone(104, 0.55 * b, 0.001, 0.18, 'sine', 48, 0, p); prise('fer', 0.55 * b, 0.82, p); sonne(0.62 * b, 0.6 * h, 0.75, p); mord(0.22 * b, 2600, p); }, frotte: 0.55, file: [180, 640, 1.9, 0.26], leve() { sfx.effort(); }, touche() { tone(84, 0.85, 0.001, 0.34, 'sine', 32); prise('fer', 0.35, 0.7, 0, 0, 1600); } },
  espadon: lourde(0.72, 1.25, 150), cimeterre: lourde(0.86, 1.1, 185, () => sfx.glint()), katana: { ...acier, choc(b, h, p) { coup(0.36 * b, 190, 0.08, p); sonne(b, h * 0.93, 0.62, p); mord(0.4 * b, 6200, p); } },
  // La faux : une lame longue et mince, qui frémit
  faux: { choc(b, h, p) { coup(0.4 * b, 150, 0.12, p); prise('hampe', 0.3 * b, 0.85, p); sonne(0.8 * b, 0.64 * h, 1.35, p); for (const d of [0.03, 0.07]) tone(1420 * h, 0.03 * b, 0.02, 0.5, 'sine', 1400 * h, d, p); mord(0.24 * b, 4200, p); }, frotte: 0.6, file: [240, 1500, 1.5, 0.28], leve() { sfx.fauche(); }, touche() { tone(96, 0.55, 0.001, 0.26, 'sine', 38); } },
  xiphos: bronze, glaive: bronze,
  // La lumière : un arc qui crépite
  plasma: { choc(b, h, p) { tone(118, 0.26 * b, 0.002, 0.2, 'sawtooth', 74, 0, p); tone(236, 0.11 * b, 0.002, 0.16, 'square', 180, 0, p); hiss(4200, 0.3 * b, 0.001, 0.1, 1400, 0.8, 0, p); for (let i = 0; i < 4; i++) hiss(3000 + Math.random() * 3000, 0.08 * b, 0.001, 0.014, 2500, 1.5, 0.05 + 0.16 * Math.random(), p); }, frotte(k) { tone(104 + 30 * Math.random(), 0.035 + 0.04 * k, 0.01, 0.09, 'sawtooth', 92); hiss(3400, 0.03 + 0.05 * k, 0.004, 0.05, 2600, 1.4); }, file: null, leve() { tone(96, 0.05, 0.05, 0.3, 'sawtooth', 132); }, touche() { hiss(2600, 0.3, 0.001, 0.18, 700, 0.8); } },
  canne: { choc(b, h, p) { coup(0.2 * b, 260, 0.05, p); sonne(0.85 * b, h * 1.14, 0.8, p); mord(0.3 * b, 6000, p); }, file: [900, 3000, 0.8, 0.11], leve() { sfx.glint(); } },
  dague: { choc(b, h, p) { coup(0.2 * b, 250, 0.06, p); for (const [f, v, d] of [[1480, 0.13, 0.22], [2310, 0.09, 0.3], [3270, 0.06, 0.2]]) tone(f * h, v * b, 0.001, d, 'triangle', f * h * 0.985, 0, p); mord(0.24 * b, 4400, p); }, file: [900, 2800, 0.8, 0.1], leve() { tone(2900, 0.02, 0.001, 0.12); } },
}, M = () => MATIERES[sfx.arme] || acier;
let mesureV = -1;
export const sfx = {
  /** L'arme d'en face, tenue à jour par la partie : c'est elle qui donne sa voix à chaque rencontre. */
  arme: '',
  clash(pan = 0, big = 1, up = 0) { M().choc(big, (0.94 + Math.random() * 0.1) * 1.06 ** up, pan); },
  scrape(k = 0.5) { const f = M().frotte; if (typeof f === 'function') return f(k); const h = f || 1; hiss((3800 + 2600 * k) * h, 0.05 + 0.1 * k, 0.012, 0.075, (5200 + 2200 * k) * h, 5); tone((2900 + 900 * k + Math.random() * 300) * h, 0.018 * k, 0.01, 0.09, 'triangle', (2700 + 900 * k) * h); },
  /** Son arme qui passe dans l'air, et ce qu'on entend quand elle s'arme. */
  file(k = 1) { const f = M().file; if (f) hiss(f[0], 0.18 * k * f[2], 0.04, f[3], f[1], 1.4); },
  arma() { M().leve(); },
  /** Le fouet : la boucle qui siffle, le claquement, le cuir qui s'enroule et se tend, la tresse qu'on ramène au sol. */
  vole(k = 1) { hiss(240, 0.2 * k, 0.1, 0.16, 900, 1.1); hiss(700, 0.05 * k, 0.12, 0.1, 1900, 1.6, 0.03); },
  fouet(k = 1, pan = 0) { hiss(1500, 0.12 * k, 0.05, 0.02, 4200, 1.2, 0, pan); prise('fouet', 0.46 * k, 1, pan, 0.05); },
  enroule() { prise('cuir', 0.8, 1); prise('cuir', 0.5, 1.15, 0, 0.055); prise('cuir', 0.35, 1.3, 0, 0.1); prise('tend', 0.6, 1, 0, 0.13); prise('grince', 0.5, 1, 0, 0.2); sonne(0.16, 0.9, 0.3); },
  grince(k = 1) { prise('grince', 0.4 * k, 0.9 + 0.3 * Math.random()); },
  traine() { hiss(1100, 0.035, 0.06, 0.24, 620, 0.8); prise('cuir', 0.14, 0.8, 0, 0.02, 1400); },
  garde(pan, high) { hiss(1500 + 500 * high, 0.09, 0.012, 0.07, 3200 + 900 * high, 1.6, 0, pan); tone(1900 + 420 * high, 0.022, 0.001, 0.07, 'triangle', 1700 + 420 * high, 0.03, pan); },
  lien() { if (['fouet', 'massue', 'baton', 'plasma'].includes(this.arme)) return M().frotte(0.9); tone(1640, 0.09, 0.002, 0.55, 'sine', 1600); tone(2460, 0.06, 0.002, 0.4, 'sine', 2400); hiss(4200, 0.2, 0.004, 0.2, 6000, 4); },
  whoosh(v = 0.2) { hiss(600, v, 0.04, 0.14, 2200, 1.4); },
  step(v = 1) { tone(110, 0.12 * v, 0.003, 0.07, 'sine', 55); hiss(900, 0.05 * v, 0.002, 0.03, 400); },
  stomp() { tone(120, 0.6, 0.002, 0.18, 'sine', 40); hiss(500, 0.28, 0.002, 0.07, 150); },
  hit(plein, lui) { if (lui && M().touche) { M().touche(); tone(170, 0.5, 0.001, 0.2, 'sine', 38); tone(1480, 0.07, 0.002, 0.4, 'triangle', 1480, 0.08); return; } if (plein) { tone(92, 0.9, 0.001, 0.42, 'sine', 30); hiss(420, 0.35, 0.001, 0.12, 120, 0.8); } tone(170, 0.8, 0.001, 0.24, 'sine', 38); tone(1480, 0.12, 0.002, 0.5, 'triangle', 1480, 0.05); tone(2220, 0.1, 0.002, 0.6, 'triangle', 2220, 0.12); hiss(1200, 0.3, 0.001, 0.06, 300, 0.7); },
  buzzer(me) { tone(me ? 880 : 660, 0.1, 0.004, 0.9, 'square', me ? 880 : 660); },
  /** Des applaudissements, rien d'autre : ni souffle ni sifflet, le silence revient ensuite. */
  crowd(k = 1) {
    if (this.seul) { if (k > 0.6) this.sifflet(Math.min(1, k * 0.7)); return; }      // là où il n'y a personne, seule la machine répond
    const long = 0.9 + k * 0.7, n = Math.round(34 + 46 * Math.min(1.5, k));
    for (let i = 0; i < n; i++) { const u = Math.random(), t = 0.06 + long * u ** 1.25, near = Math.random() ** 2, f = 850 + Math.random() * 900; hiss(f, (0.035 + 0.075 * near) * Math.min(1.2, 0.55 + k * 0.5) * (1 - 0.72 * u), 0.001, 0.016 + 0.02 * Math.random(), f * 0.8, 1.5, t, Math.random() * 2 - 1); }
  },
  /** Toute la salle tape dans ses mains : ta, ta, ta-ta-ta. */
  chant() { for (const t of [0, 0.36, 0.72, 0.9, 1.08]) for (let i = 0; i < 9; i++) hiss(950 + Math.random() * 1100, 0.075, 0.001, 0.045, 800, 1.1, 0.1 + t + Math.random() * 0.035, Math.random() * 2 - 1); },
  /** Le temps se suspend : le son s'étouffe, un cœur bat. Il repart : tout se rouvre d'un claquement. */
  time(on, quiet) {
    if (!ctx) return; const n = ctx.currentTime, f = veil.frequency; f.cancelScheduledValues(n); f.setValueAtTime(Math.max(300, f.value), n); f.exponentialRampToValueAtTime(on ? 420 : 18000, n + (on ? 0.07 : 0.03)); if (quiet) return;
    if (on) { tone(150, 0.6, 0.004, 0.5, 'sine', 42); for (const t of [0.24, 0.42, 0.78]) tone(62, 0.55, 0.004, 0.13, 'sine', 40, t); } else hiss(900, 0.28, 0.02, 0.12, 5200, 0.9);
  },
  /** Le temps se fige : un « brrr » grave qui ralentit et s'enfonce, tout le reste s'étouffe. Il repart d'un claquement d'air. */
  fige(on) {
    if (!ctx) return; const n = ctx.currentTime, f = veil.frequency; f.cancelScheduledValues(n); f.setValueAtTime(Math.max(300, f.value), n); f.exponentialRampToValueAtTime(on ? 620 : 18000, n + 0.025);
    if (!on) { tone(88, 0.5, 0.002, 0.2, 'sine', 40); hiss(1100, 0.3, 0.004, 0.11, 6200, 0.9); return; } tone(150, 0.6, 0.002, 0.6, 'sine', 34);
    for (let i = 0, t = 0; i < 11; i++) { const q = i / 11; tone(185 - 95 * q, 0.3 * (1 - 0.7 * q), 0.003, 0.03 + 0.02 * q, 'triangle', 90 - 40 * q, t); t += 0.026 + 0.034 * q; }
  },
  /** Un projecteur qui s'allume : un claquement sourd. */
  spot() { tone(95, 0.7, 0.001, 0.35, 'sine', 36); hiss(2400, 0.25, 0.001, 0.03, 900); },
  bell() { [1568, 2349, 3136].forEach((f, i) => tone(f, 0.12, 0.002, 0.9 - i * 0.2, 'sine', f, i * 0.045)); },
  /** Une parade franche : l'acier qui file le long de l'acier, bref et mat. */
  tranche() { hiss(4600, 0.075, 0.003, 0.09, 1900, 1.8); tone(170, 0.16, 0.002, 0.07, 'sine', 90); },
  /** Il est découvert : une note claire, tenue. */
  open() { tone(1175, 0.06, 0.004, 0.5); tone(1760, 0.035, 0.004, 0.4, 'sine', 1760, 0.05); },
  /** La phrase s'allonge : la salle tape du pied, deux coups sourds. */
  ooh(k = 1) { for (const t of [0, 0.21]) { tone(88, 0.2 * k, 0.003, 0.13, 'sine', 48, t); hiss(260, 0.06 * k, 0.002, 0.05, 160, 0.8, t); } },
  /** Le reflet qui court sur sa lame quand il arme : un tintement d'acier, tenu, qui ne monte pas. */
  glint() { tone(2480, 0.02, 0.001, 0.16); tone(3910, 0.011, 0.001, 0.1); },
  /** La valse : une basse, deux plumes ; la mélodie tourne sur quatre mesures. */
  valse(n) { if (n === 1) { mesureV = (mesureV + 1) % 4; tone([147, 110, 123, 98][mesureV], 0.16, 0.006, 0.5, 'triangle'); } const m = [[587, 740, 880], [554, 659, 880], [587, 740, 988], [554, 784, 880]][mesureV][n - 1]; tone(m, n === 3 ? 0.05 : 0.032, 0.012, 0.42, 'triangle'); tone(m * 2, 0.012, 0.004, 0.3); },
  cloche() { for (const [f, v, d] of [[196, 0.2, 1.5], [392, 0.09, 1.1], [470, 0.07, 0.9], [588, 0.05, 0.7], [1046, 0.03, 0.4]]) tone(f, v, 0.003, d); },
  scratch() { hiss(1500, 0.1, 0.004, 0.06, 3600, 2); hiss(3200, 0.09, 0.004, 0.07, 1300, 2, 0.08); tone(68, 0.3, 0.003, 0.14, 'sine', 44); },
  miroir(k = 1) { for (const [i, f] of [2093, 2794, 3520].entries()) tone(f, 0.022 * k, 0.001, 0.26, 'sine', f, i * 0.028); },
  /** La voie : les roues qui crissent dans la courbe, puis le choc des attelages. */
  crisse() { tone(1870, 0.03, 0.06, 0.4, 'triangle', 1560); tone(2790, 0.018, 0.1, 0.34, 'sine', 2360); tone(118, 0.12, 0.05, 0.3, 'triangle', 92); },
  /** Le sifflet de la locomotive, loin devant : trois tuyaux de cuivre, deux appels. */
  sifflet(k = 1) { for (const [t, d] of [[0, 0.22], [0.34, 0.75]]) for (const [f, v] of [[466, 0.05], [587, 0.042], [698, 0.034], [932, 0.012]]) { tone(f * 0.985, v * k, 0.05, d, 'triangle', f, t, 0.15); tone(f * 1.006, v * 0.5 * k, 0.07, d * 1.1, 'sine', f * 0.99, t, -0.2); } },
  /** Les roues sur le raccord des rails : ta-tam, ta-tam. */
  rail(k = 1) { for (const [t, v] of [[0, 1], [0.13, 0.75]]) { tone(96, 0.11 * v * k, 0.002, 0.07, 'sine', 52, t); tone(232, 0.022 * v * k, 0.001, 0.05, 'triangle', 170, t); } },
  /** L'express d'en face : ses voitures claquent une à une, de droite à gauche. */
  croise() { for (let i = 0; i < 12; i++) { const v = Math.sin((i + 1) / 13 * Math.PI); tone(120, 0.32 * v, 0.002, 0.08, 'sine', 50, i * 0.105, 0.5); tone(330, 0.05 * v, 0.001, 0.06, 'triangle', 220, i * 0.105 + 0.03, 0.5); } },
  attelage() { for (const [t, v] of [[0, 1], [0.13, 0.6]]) { tone(74, 0.75 * v, 0.002, 0.2, 'sine', 34, t); tone(410, 0.12 * v, 0.001, 0.14, 'triangle', 280, t); tone(1130, 0.05 * v, 0.001, 0.3, 'sine', 1110, t); hiss(1700, 0.16 * v, 0.001, 0.05, 700, 0.9, t); } },
  /** Des bulles qui montent, de plus en plus pressées. */
  bulles(n = 1) { for (let i = 0; i < 4 + n * 2; i++) { const f = 320 + 160 * n + Math.random() * 420, t = i * (0.075 - 0.014 * n) + Math.random() * 0.02; tone(f, 0.055, 0.004, 0.055, 'sine', f * 1.9, t, Math.random() * 1.6 - 0.8); } tone(70 + 18 * n, 0.24, 0.03, 0.26, 'sine', 48); },
  /** L'enclume : une note par degré de chaleur. */
  enclume(n = 1) { const k = 1 + 0.19 * n; for (const [f, v, d] of [[523, 0.13, 0.9], [1318, 0.09, 0.7], [2217, 0.05, 0.45], [3136, 0.025, 0.3]]) tone(f * k, v, 0.001, d, 'sine', f * k * 0.998); tone(150, 0.4, 0.001, 0.12, 'sine', 60); },
  trempe() { hiss(5200, 0.13, 0.004, 0.34, 2600, 0.8); tone(260, 0.1, 0.002, 0.3, 'sine', 90); },
  /** Le cirque : un roulement serré, puis la cymbale à la sortie du tour. */
  roulement() { for (let i = 0; i < 11; i++) { hiss(320, 0.05 + 0.011 * i, 0.001, 0.03, 220, 0.8, i * 0.031); tone(172, 0.035 + 0.008 * i, 0.001, 0.03, 'sine', 130, i * 0.031); } },
  cymbale() { for (const f of [3170, 4230, 5610, 7090]) tone(f, 0.022, 0.001, 0.4, 'triangle', f * 0.99); hiss(7200, 0.1, 0.001, 0.16, 6000, 0.7); },
  tambourin() { for (const f of [5200, 6400, 7800]) tone(f, 0.014, 0.001, 0.07, 'triangle'); hiss(420, 0.06, 0.001, 0.03, 260); },
  crack() { tone(320, 0.5, 0.001, 0.2, 'sawtooth', 60); hiss(2600, 0.5, 0.001, 0.16, 500, 0.8); },
  /** De vraies lames sur de la vraie glace (src/sons) : quatre poussées, jamais deux fois la même de suite, et le freinage. */
  patin(k = 1) { if (!ctx || ctx.currentTime - lameT < 0.3) return; lameN = (lameN + 1 + Math.floor(Math.random() * 3)) % 4; lame(lameN, 0.11 * k, 0.94 + Math.random() * 0.12); },
  freine() { lame(4, 0.19, 0.92 + Math.random() * 0.1); },
  /** Le silence de la pluie, puis la première goutte. */
  /** Le fer dans la terre gelée. */
  terre(v = 1) { tone(78, 0.75 * v, 0.001, 0.3, 'sine', 32); tone(190, 0.3 * v, 0.001, 0.07, 'triangle', 80); hiss(700, 0.3 * v, 0.001, 0.09, 240, 0.8); hiss(2400, 0.07 * v, 0.02, 0.28, 900, 0.7, 0.04); },
  /** Une grande arme qui se lève : du cuir, un appui. */
  effort() { hiss(320, 0.16, 0.09, 0.22, 520, 0.9); tone(96, 0.14, 0.03, 0.2, 'sine', 62); },
  fauche() { hiss(260, 0.2, 0.12, 0.26, 620, 0.8); hiss(420, 0.12, 0.05, 0.2, 240, 0.8, 0.24); },
  sable(v = 1) { hiss(1500, 0.075 * v, 0.02, 0.16, 800, 0.6); hiss(520, 0.08 * v, 0.03, 0.14, 340, 0.8); },
  /** Un vitrail qui cède : des éclats clairs, vite éteints. */
  vitrail() { tone(150, 0.35, 0.001, 0.16, 'sine', 60); for (let i = 0; i < 9; i++) { const f = 1100 + Math.random() * 1500; tone(f, 0.045, 0.001, 0.16 + 0.25 * Math.random(), 'sine', f * 0.985, 0.02 + 0.2 * Math.random() ** 1.6, Math.random() * 1.6 - 0.8); } },
  /** Trois voix graves, très loin. */
  choeur(v = 1, haut = 0) { for (const [i, f] of (haut ? [220, 277.2, 330, 440] : [146.8, 174.6, 220]).entries()) { tone(f, 0.05 * v, 0.28, 1.1, 'sine', f, i * 0.07, (i - 1) * 0.5); tone(f * 2.003, 0.012 * v, 0.34, 0.9, 'sine', f * 2, i * 0.07, (1 - i) * 0.5); } },
  silence() { tone(1568, 0.026, 0.004, 0.9, 'sine', 1560); tone(2349, 0.012, 0.004, 0.7); },
  goutte() { tone(880, 0.09, 0.001, 0.07, 'sine', 1760); tone(1320, 0.035, 0.001, 0.09, 'sine', 2500, 0.03); },
  bambou() { tone(415, 0.13, 0.001, 0.07, 'triangle', 330); tone(830, 0.05, 0.001, 0.04, 'sine', 700); tone(196, 0.09, 0.001, 0.09, 'sine', 160, 0.01); },
  /** Les fils qui se tendent : trois pincements ; et le bois qui claque. */
  fils() { for (const [i, f] of [659, 988, 1318].entries()) tone(f, 0.034, 0.001, 0.16, 'triangle', f * 1.012, i * 0.03); tone(1720, 0.03, 0.001, 0.03, 'triangle', 1300); },
  bois() { tone(1180, 0.06, 0.001, 0.035, 'triangle', 900); tone(1460, 0.04, 0.001, 0.03, 'triangle', 1100, 0.055); },
  /** Le phare : la grande lentille qui passe ; la corne de brume ; le tonnerre, loin. */
  lentille() { tone(98, 0.14, 0.09, 0.32, 'sine', 131); tone(196, 0.03, 0.1, 0.3, 'triangle', 262); },
  corne() { tone(87, 0.13, 0.12, 1.1, 'triangle', 84); tone(131, 0.06, 0.14, 1, 'sine', 128); },
  tonnerre() { for (let i = 0; i < 5; i++) tone(58 - i * 4, 0.14 - 0.02 * i, 0.03, 0.5 + 0.16 * i, 'sine', 30, 0.5 + i * 0.17 + Math.random() * 0.08, Math.random() - 0.5); },
  /** Deux aciers qui se referment sur le tien, puis le glissement. */
  taiko(v = 1) { tone(92, 0.8 * v, 0.001, 0.42, 'sine', 52); tone(184, 0.2 * v, 0.001, 0.12, 'triangle', 110); hiss(900, 0.1 * v, 0.001, 0.05, 400, 0.8); },
  gong() { for (const [f, v, d] of [[196, 0.24, 1.5], [311, 0.13, 1.2], [523, 0.08, 0.9], [839, 0.045, 0.6], [1290, 0.03, 0.35]]) tone(f, v, 0.001, d, 'sine', f * 0.994); tone(120, 0.45, 0.001, 0.12, 'sine', 60); },
  boite(n = 0) { [[1047, 1319, 1568, 2093], [988, 1175, 1568, 1976]][n].forEach((f, i) => { tone(f, 0.055, 0.001, 0.5, 'sine', f, i * 0.085, (i - 1.5) * 0.25); tone(f * 3, 0.01, 0.001, 0.16, 'sine', f * 3, i * 0.085); }); },
  dague() { for (const [f, v, d] of [[1480, 0.09, 0.22], [2310, 0.05, 0.3], [3270, 0.03, 0.2]]) tone(f, v, 0.001, d, 'triangle', f * 0.985); tone(210, 0.24, 0.001, 0.07, 'sine', 90); hiss(3600, 0.05, 0.03, 0.16, 2200, 2.2, 0.05); },
  /** Une torche qui passe : un souffle grave et chaud, quelques crépitements. */
  feu(k = 1) { hiss(210, 0.2 * k, 0.06, 0.2, 420, 0.7); hiss(560, 0.06 * k, 0.05, 0.16, 300, 0.8, 0.03); for (let i = 0; i < 4; i++) hiss(2400 + Math.random() * 1600, 0.022 * k, 0.001, 0.012, 1500, 1.4, 0.04 + 0.24 * Math.random(), Math.random() - 0.5); },
  degaine() { hiss(2600, 0.075, 0.015, 0.12, 5200, 2.4); tone(2640, 0.026, 0.05, 0.3, 'sine', 2700, 0.05); tone(560, 0.05, 0.001, 0.03, 'triangle', 420); },
  rengaine(d = 1) { hiss(4200, 0.04, 0.12, Math.max(0.2, d * 0.7), 2000, 2.6, d * 0.1); },
  clic() { tone(980, 0.11, 0.001, 0.03, 'triangle', 720); tone(2150, 0.045, 0.001, 0.04, 'sine', 2050, 0.012); tone(190, 0.1, 0.001, 0.05, 'sine', 120); },
  canne() { tone(310, 0.05, 0.001, 0.04, 'triangle', 190); tone(860, 0.014, 0.001, 0.02, 'sine', 700); },
  crochet() { tone(120, 0.4, 0.002, 0.16, 'sine', 62); for (const [f, v] of [[1240, 0.06], [1870, 0.035]]) tone(f, v, 0.001, 0.26, 'triangle', f * 0.94); hiss(1900, 0.09, 0.02, 0.4, 900, 2, 0.05); },
  heart() { tone(62, 0.5, 0.01, 0.14, 'sine', 40); tone(56, 0.35, 0.01, 0.14, 'sine', 38, 0.2); },
  tap() { tone(420, 0.06, 0.002, 0.06, 'triangle'); },
};
