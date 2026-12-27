import * as THREE from 'three';
import { kit, quartiers, pose, loin } from './kit.js';
import { flammes, halos } from './lumieres.js';
import { etendards, astre, etoiles, lueur, arbre } from './batisse.js';

// Le relief des salles du circuit : poutres, colonnes, lustres, trophées. La lumière des lampes est peinte sur chaque point, une fois pour toutes.
const { PI, sin, cos, abs, floor } = Math, SOL = -0.75;
/** Les trois murs que l'on voit, de proche en proche : f reçoit un repère posé au mur, x le long, z vers la piste. */
const murs = (k, { e, z, w }, per, offs, f, quoi = 'ENO') => { let i = 0; const pas = (L, g) => { for (let n = 0; n * per < L; n++) for (const o of offs) { const s = n * per + o; if (s < L - 0.2) g(s, i++); } };
  if (quoi.includes('E')) pas(z + 13, (s, i) => k.at(e, 0, -13 + s, -PI / 2, (q) => f(q, i))); if (quoi.includes('N')) pas(e - w, (s, i) => k.at(e - s, 0, z, PI, (q) => f(q, i))); if (quoi.includes('O')) pas(z + 5, (s, i) => k.at(w, 0, z - s, PI / 2, (q) => f(q, i))); };
/** Où tombent les mêmes points, dans la salle : pour y poser une lampe. */
const lieux = ({ e, z, w }, per, offs, y, d, quoi = 'ENO') => { const l = [], pas = (L, g) => { for (let n = 0; n * per < L; n++) for (const o of offs) { const s = n * per + o; if (s < L - 0.2) l.push(g(s)); } }; if (quoi.includes('E')) pas(z + 13, (s) => [e - d, y, -13 + s]); if (quoi.includes('N')) pas(e - w, (s) => [e - s, y, z - d]); if (quoi.includes('O')) pas(z + 5, (s) => [w + d, y, z - s]); return l; };
const coupe = (q, x, y, z, s = 1, c = '#d8a84a') => { q.lathe([[0.1, 0], [0.09, 0.03], [0.025, 0.08], [0.03, 0.14], [0.11, 0.22], [0.13, 0.34]].map(([a, b]) => [a * s, b * s]), x, y, z, c, { n: 12, fine: 9 }); for (const a of [-1, 1]) q.ring(0.055 * s, 0.011 * s, x + a * 0.14 * s, y + 0.26 * s, z, c, { n: 9 }); };
const masque = (q, x, y, z, bord) => { q.ball(0.155, x, y, z, '#2b2e36', { sy: 1.2, sz: 0.85, n: 12 }); q.ring(0.15, 0.018, x, y, z - 0.01, bord, { n: 16, sy: 1.2 }); q.ball(0.13, x, y - 0.19, z + 0.03, '#e6e0d4', { sy: 0.75, sz: 0.6, n: 10 }); };
const applique = (q, y, c = '#ffd394', d = 0.2) => { q.box(0.12, 0.34, 0.05, 0, y - 0.22, 0.05, '#a87a38'); q.tube([[0, y - 0.3, 0.06], [0, y - 0.34, d], [0, y - 0.18, d]], 0.018, '#c89a4c'); q.cyl(0.075, 0.04, 0.09, 0, y - 0.14, d, '#c89a4c', { n: 10 }); q.ball(0.085, 0, y, d, c, { glow: 1.7, sy: 1.25, n: 10 }); };

export const SALLES = {
  // ------------------------------------------------ La salle d'armes : du chêne, du laiton, des lampes à abat-jour vert
  club: {
    lum: (D) => ({ sky: '#4a4048', ground: '#2c1c12', sun: '#26345a', dir: [0.6, 0.5, -0.4], lamps: [...lieux(D, 9.6, [0.66, 4.41], 4.05, 0.35).map((p) => [...p, '#ff9e48', 2.6, 1.35]), ...[-2.5, 2, 6.5].flatMap((z) => [-1, 1].map((s) => [s * 3.5, 4.4, z, '#ffbe74', 3.4, 1.25]))] }),
    batir(k, D) {
      const B = '#6a4226', F = '#4a2c18', L = '#c89a4c', { e, z, w } = D, m = (e + w) / 2, W = e - w;
      murs(k, D, 9.6, [0.66, 4.41], (q) => { q.box(0.5, 6.9, 0.22, 0, 2.7, 0.08, B, { jit: 0.05 }); q.box(0.34, 5.7, 0.06, 0, 2.6, 0.21, F); q.box(0.66, 0.5, 0.34, 0, SOL + 0.25, 0.12, B); q.box(0.7, 0.16, 0.4, 0, 5.62, 0.14, B); q.box(0.78, 0.12, 0.48, 0, 5.76, 0.16, L); applique(q, 4.05, '#ffd394', 0.42); });
      // Corniche, cimaise, et la vitrine des trophées
      for (const y of [5.95, 2.1]) { const t = y > 3 ? 0.3 : 0.12; k.box(0.2, t, z + 13, e - 0.1, y, (z - 13) / 2, B); k.box(W, t, 0.2, m, y, z - 0.1, B); k.box(0.2, t, z + 5, w + 0.1, y, (z - 5) / 2, B); }
      murs(k, D, 9.6, [7.12], (q, i) => { q.box(3.7, 0.09, 0.42, 0, 2.55, 0.24, B); for (const s of [-1.5, 1.5]) q.slab([[0, 0], [0.32, 0], [0, -0.34]], 0.07, s, 2.5, 0.05, F, { ry: -PI / 2 }); for (let j = 0; j < 6; j++) { const x = -1.5 + j * 0.6; if ((j + i) % 2) masque(q, x, 2.92, 0.26, q.pick(['#c23a3a', '#2f5fd0', '#d8a84a', '#e6e0d4'])); else coupe(q, x, 2.6, 0.26, 0.9 + 0.35 * q.rnd(), j % 3 ? '#d8a84a' : '#c4ccd6'); } });
      // Un tableau et sa petite lampe, entre deux fenêtres ; un fanion du club
      murs(k, D, 19.2, [2.4 + 9.6], (q) => { q.box(1.5, 0.1, 0.12, 0, 5.52, 0.1, L); }, 'EN');
      // Le plafond : solives et poutres maîtresses
      k.box(W + 0.4, 0.1, z + 13, m, 6.62, (z - 13) / 2, '#2a1a10'); for (let i = -12.2; i < z; i += 2.6) { k.box(W, 0.34, 0.3, m, 6.38, i, F, { jit: 0.12 }); for (const [x, s] of [[e - 0.5, 1], [w + 0.5, -1]]) k.box(1.3, 0.2, 0.2, x, 5.98, i, F, { rz: s * 0.7 }); }
      for (const x of [-3.5, 3.5]) k.box(0.26, 0.26, z + 13, x, 6.1, (z - 13) / 2, B);
      // Les suspensions : abat-jour d'émail vert, laiton
      for (const Z of [-2.5, 2, 6.5]) for (const s of [-1, 1]) { k.cyl(0.012, 0.012, 1.5, s * 3.5, 5.35, Z, '#1c1410', { n: 4 }); k.lathe([[0.06, 0.24], [0.1, 0.2], [0.26, 0.1], [0.46, 0]], s * 3.5, 4.52, Z, '#1f6a4a', { n: 20, top: '#c89a4c' }); k.lathe([[0.45, 0], [0.25, 0.09], [0.09, 0.19]], s * 3.5, 4.505, Z, '#fff0c8', { n: 20, glow: 1.25, sx: -1 }); k.ring(0.46, 0.014, s * 3.5, 4.52, Z, L, { rx: PI / 2, n: 24 }); }
      // Bancs et sacs au pied de la piste, mannequin d'entraînement
      for (const Z of [6.8, 9.6]) { k.box(0.42, 0.07, 1.9, 4.1, -0.3, Z, '#8a5a34'); for (const s of [-1, 1]) k.box(0.36, 0.42, 0.08, 4.1, -0.54, Z + s * 0.78, F); } k.box(0.34, 0.26, 0.7, 4.1, -0.14, 6.6, '#24406e', { r: 0.1 }); k.box(0.34, 0.24, 0.62, 4.12, -0.15, 9.3, '#8a2a30', { r: 0.1 }); masque(k, 4.1, -0.05, 9.95, '#d8a84a');
      for (const [x, Z, a] of [[-5.2, 9.8, 2.7], [-7.4, 8.6, 2.3]]) k.at(x, SOL, Z, a, (q) => { q.cyl(0.36, 0.42, 0.08, 0, 0.04, 0, F); q.cyl(0.05, 0.05, 1, 0, 0.5, 0, '#8a8f98'); q.lathe([[0.17, 0], [0.24, 0.35], [0.26, 0.62], [0.1, 0.8]], 0, 0.8, 0, '#e2d8c4', { sz: 0.7 }); masque(q, 0, 1.86, 0.02, '#c23a3a'); q.ball(0.07, 0, 1.38, 0.17, '#c23a3a', { sz: 0.4 }); });
    },
    vie: ({ root }, D) => { rai(root, [[D.w + 0.2, 3.9, 6.8, 6, 0.55], [D.w + 0.2, 3.9, -1.2, 6, 0.55]], '#7ea0e0', 0.16); return []; },
  },
  // ------------------------------------------------ La cour du château : arcs-boutants, vraies torches, bannières au vent
  chateau: {
    lum: (D) => ({ sky: '#35427a', ground: '#2a2226', sun: '#4e629c', dir: [0.5, 0.7, -0.5], lamps: [...lieux(D, 5.6, [1.4, 4.2].map((v) => v), 4.2, 0.7).map((p) => [...p, '#ff9448', 2.8, 0.95]), [-3.6, 0.7, 7.6, '#ff8c38', 2.4, 1.2], [3.6, 0.7, 7.6, '#ff8c38', 2.4, 1.2], [3.6, 0.7, -4.4, '#ff8c38', 2.4, 1.2]] }),
    batir(k, D) {
      const P = '#87857c', S = '#6a6862', { e, z, w } = D, m = (e + w) / 2, W = e - w;
      murs(k, D, 5.6, [2.8 - 2.8], (q) => { q.box(1.15, 1.6, 0.7, 0, 0, 0.2, S); q.box(0.95, 5.4, 0.55, 0, 2.6, 0.16, P, { jit: 0.05 }); q.slab([[0, 0], [0.62, 0], [0, 0.9]], 0.95, 0, 5.3, -0.05, S, { ry: -PI / 2 }); q.box(1.2, 0.16, 0.8, 0, 0.88, 0.2, P); });
      murs(k, D, 5.6, [1.4, 4.2], (q) => { q.box(0.18, 0.4, 0.1, 0, 3.72, 0.05, '#23252c'); q.tube([[0, 3.7, 0.08], [0, 3.62, 0.4], [0, 3.8, 0.55]], 0.028, '#23252c'); q.cyl(0.13, 0.07, 0.24, 0, 3.92, 0.55, '#2c2f38', { n: 10 }); q.ball(0.1, 0, 4.02, 0.55, '#ff8a30', { glow: 1.5, sy: 0.5, n: 8 }); });
      // Le chemin de ronde : corbeaux de pierre et garde-corps
      for (const [a, b, c, d] of [[1, z + 13, e - 0.45, (z - 13) / 2], [1, z + 5, w + 0.45, (z - 5) / 2]]) { k.box(a, 0.22, b, c, 6.05, d, P); } k.box(W, 0.22, 1, m, 6.05, z - 0.45, P); murs(k, D, 1.4, [0.35], (q) => { q.box(0.24, 0.5, 0.75, 0, 5.72, 0.32, S); q.box(0.24, 0.3, 0.4, 0, 5.4, 0.16, S); });
      // Deux tours d'angle, plus loin, et leurs fenêtres allumées
      for (const [x, Z, r, h, i] of [[e + 1.6, z + 2.6, 2.3, 9.6, 0], [w + 0.4, z + 3.4, 2, 11, 1], [m, z + 7, 3, 12.4, 0]]) { k.cyl(r, r * 1.05, h, x, h / 2 - 1, Z, '#6a7086', { n: 22 }); k.cyl(r * 1.16, r, 0.6, x, h - 0.9, Z, P, { n: 22 }); for (let j = 0; j < 12; j++) { const a = j * PI / 6; if (j % 2) k.box(r * 0.5, 0.7, 0.3, x + sin(a) * r * 1.08, h - 0.3, Z + cos(a) * r * 1.08, P, { ry: a }); } k.cone(r * 1.25, r * 2.1, x, h + r * 1.05 - 0.6, Z, '#3a4a78', { n: 22 }); for (let j = 0; j < 3; j++) k.box(0.34, 0.9, 0.12, x + (j - 1) * r * 0.45, h * (0.66 + 0.09 * j), Z - r * 0.98 + abs(j - 1) * 0.2, '#ffc05a', { glow: 1.5 }); }
      for (const [x, Z] of [[-3.6, 7.6], [3.6, 7.6], [3.6, -4.4]]) { k.lathe([[0.2, -0.75], [0.07, -0.55], [0.06, 0], [0.28, 0.14], [0.32, 0.32]], x, 0, Z, '#2c2f38', { n: 14 }); for (let i = 0; i < 9; i++) k.ball(0.075, x + sin(i * 2.4) * 0.06 * Math.sqrt(i), 0.31, Z + cos(i * 2.4) * 0.06 * Math.sqrt(i), i % 3 ? '#d8481a' : '#2a1614', { glow: i % 3 ? 1.5 : 0, n: 6 }); }
    },
    vie({ root }, D) {
      const T = lieux(D, 5.6, [1.4, 4.2], 4, 0.55), B = []; for (const [x, , z] of lieux(D, 11.2, [0], 0, 0.95)) B.push([x, 5.9, z, 1, 2.9, abs(x - D.e) < 1.2 ? -PI / 2 : abs(x - D.w) < 1.2 ? PI / 2 : PI, B.length % 2 ? '#24479c' : '#8a1a2a', '#e0b84a', 2]);
      etoiles(root, 420); astre(root, { az: 24, el: 25, r: 1.7, halo: '#a8c0ff', k: 7, force: 0.4, D: 31 }); return [flammes(root, [...T.map((q) => [...q, 0.6, 0.45]), ...[[-3.6, 7.6], [3.6, 7.6], [3.6, -4.4]].map(([x, z]) => [x, 0.3, z, 0.62, 0.55])]), etendards(root, B, 0.7)];
    },
  },
  // ------------------------------------------------ L'opéra : balcons dorés, lustre de cristal, rideau de velours
  opera: {
    lum: (D) => ({ sky: '#4a3038', ground: '#30141a', sun: '#000', dir: [0, 1, 0], lamps: [...[2.35, 4.85].flatMap((y) => lieux(D, 5.6, [2.8], y, 0.9, 'EO').map((p) => [...p, '#ffac58', 2.6, 1.15])), [0, 5.7, 8.2, '#ffd08a', 5, 1.6], [0, 5.7, -3, '#ffd08a', 5, 1.4], [-5, 0.4, D.z - 1.6, '#ff9a50', 3.4, 1.3], [1, 0.4, D.z - 1.6, '#ff9a50', 3.4, 1.3]] }),
    batir(k, D) {
      const O = '#d8a448', V = '#8a1a26', { e, z, w } = D;
      // Les balcons : ventrus, dorés, un petit globe entre chaque loge
      for (const [X, sx, z0] of [[e, -1, -13], [w, 1, -5]]) for (const y of [5.18, 2.67, 0.15]) {
        const L = z - z0, n = Math.round(L / 2.8); k.sheet((u, v) => { const a = v * PI; return [X + sx * (0.12 + 0.42 * sin(a * 0.9) + 0.1 * v), y + 0.06 - v * 0.62, sx < 0 ? z0 + u * L : z - u * L]; }, n * 6, 7, V, { jit: 0, top: '#a8283a' });
        k.box(0.62, 0.1, L, X + sx * 0.28, y + 0.1, z0 + L / 2, O); k.box(0.3, 0.09, L, X + sx * 0.16, y - 0.6, z0 + L / 2, O); for (let i = 0; i <= n; i++) { const Z = z0 + i * L / n; k.cyl(0.075, 0.09, 2.3, X + sx * 0.12, y + 1.25, Z, O, { n: 10 }); k.lathe([[0.13, 0], [0.09, 0.08], [0.07, 0.16]], X + sx * 0.12, y + 0.12, Z, O, { n: 10 }); if (y > 1) { k.cyl(0.012, 0.012, 0.16, X + sx * 0.56, y - 0.02, Z, O, { n: 5 }); k.ball(0.085, X + sx * 0.6, y + 0.24, Z, '#ffdca0', { glow: 1.7, n: 10 }); k.lathe([[0.03, 0], [0.06, 0.1]], X + sx * 0.6, y + 0.08, Z, O, { n: 8 }); } }
        for (let i = 0; i < n * 2; i++) k.ball(0.1, X + sx * 0.55, y - 0.24, z0 + (i + 0.5) * L / n / 2, O, { sx: 0.35, sy: 1.1, n: 9 });
      }
      // Le rideau : de vrais plis, une frange d'or, la rampe au pied de la scène
      const x0 = w + 0.3, x1 = e - 0.3, W = x1 - x0; k.sheet((u, v) => { const p = u * W * 2.35 + 0.5 * sin(u * 23); return [x1 - u * W, 7.7 - v * 7.6, z - 0.35 - 0.17 * sin(p * PI) * (0.5 + 0.5 * v)]; }, 260, 10, '#b01c2c', { jit: 0, top: '#5a0c18', ombre: (N) => 0.62 + 0.5 * abs(N.z) });
      for (let i = 0; i < 7; i++) { const X0 = x1 - i * W / 7; k.sheet((u, v) => { const g = sin(u * PI); return [X0 - u * W / 7, 7.75 - v * (0.7 + 1.15 * g), z - 0.75 - 0.16 * sin(v * 9 - 0.4) * g]; }, 14, 9, '#9c1828', { jit: 0.05 }); k.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => [X0 - u * W / 7, 7.72 - 0.72 - 1.15 * sin(u * PI), z - 0.8]), 0.05, O, { n: 6 }); k.ball(0.14, X0, 6.95, z - 0.82, O, { sy: 1.6 }); }
      k.box(W, 0.12, 0.5, (x0 + x1) / 2, 0.02, z - 0.55, O); for (let i = 0; i < 18; i++) k.lathe([[0.02, 0], [0.15, 0.05], [0.16, 0.2]], x0 + (i + 0.5) * W / 18, 0.06, z - 0.8, '#ffcf80', { glow: 1.3, n: 9 });
      // Deux lustres, tout en bougies et pendeloques
      for (const Z of [8.2, -3]) { k.cyl(0.02, 0.02, 3, 0, 8.1, Z, O, { n: 5 }); k.lathe([[0.05, 1.5], [0.16, 1.3], [0.07, 1], [0.26, 0.55], [0.12, 0.1], [0.02, -0.3]], 0, 5.3, Z, O, { n: 14 }); for (const [r, h, n] of [[1.6, 0, 18], [1.05, 0.55, 12], [0.5, 1.05, 7]]) { k.ring(r, 0.04, 0, 5.4 + h, Z, O, { rx: PI / 2, n: 40 }); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, X = sin(a) * r, C = cos(a) * r; k.cyl(0.028, 0.028, 0.17, X, 5.53 + h, Z + C, '#fff2d8', { n: 6, glow: 0.9 }); k.ball(0.036, X, 5.67 + h, Z + C, '#ffe0a0', { glow: 1.9, sy: 1.8, n: 6 }); k.ball(0.045, X * 0.98, 5.27 + h, Z + C * 0.98, '#fff0d8', { glow: 0.9, sy: 1.8, n: 6 }); if (i % 2) k.tube([[X, 5.4 + h, Z + C], [X * 0.72, 5.24 + h, Z + C * 0.72], [X * 0.35, 5.7 + h, Z + C * 0.35]], 0.012, '#ffe6b0', { glow: 0.7, n: 4, fine: 7 }); } } }
    },
  },
  // ------------------------------------------------ La verrière : colonnes de fonte, palmiers, globes de lait
  verriere: {
    lum: (D) => ({ sky: '#3c5480', ground: '#1c2a26', sun: '#5a76b0', dir: [0.3, 0.8, 0.4], lamps: [...lieux(D, 4.5, [2.25], 3.7, 0.8).map((p) => [...p, '#ffc47c', 2.8, 1.25]), ...[-4, 1, 6, 11].flatMap((z) => [[2.6, 5.1, z, '#ffd6a0', 3, 0.7]])] }),
    batir(k, D) {
      const I = '#3a6a58', { e, z, w } = D; murs(k, D, 4.5, [0.02], (q) => { q.cyl(0.11, 0.14, 6, 0, 2.2, 0.35, I, { n: 12 }); q.lathe([[0.3, 0], [0.24, 0.2], [0.15, 0.5]], 0, SOL, 0.35, I, { n: 12 }); q.lathe([[0.12, 0], [0.16, 0.16], [0.3, 0.34], [0.32, 0.4]], 0, 4.7, 0.35, '#c89a4c', { n: 12 }); for (const s of [-1, 1]) { q.tube([[s * 0.1, 4.2, 0.35], [s * 0.55, 4.5, 0.35], [s * 1.05, 5.1, 0.35]], 0.045, I); q.ring(0.2, 0.024, s * 0.36, 4.75, 0.35, I, { n: 14 }); } });
      murs(k, D, 4.5, [2.25], (q) => { q.tube([[0, 4.7, 0.05], [0, 4.75, 0.5], [0, 4.3, 0.8]], 0.03, '#c89a4c'); q.cyl(0.09, 0.05, 0.12, 0, 4.06, 0.8, '#c89a4c', { n: 10 }); q.ball(0.24, 0, 3.82, 0.8, '#ffe4b8', { glow: 1.45, n: 16 }); q.box(4.3, 0.1, 0.12, 0, 3.1, 0.1, I); for (let i = 0; i < 9; i++) q.ring(0.2, 0.017, -1.9 + i * 0.475, 3.34, 0.1, I, { n: 12 }); q.box(4.3, 0.06, 0.12, 0, 3.58, 0.1, I); });
      // Les palmiers, en pots, là où le public laisse une place
      const palme = (x, y, Z, h) => { k.lathe([[0.3, 0], [0.42, 0.4], [0.46, 0.62], [0.38, 0.62]], x, y, Z, '#a8583a', { n: 16 }); k.tube([[x, y + 0.5, Z], [x + 0.08, y + h * 0.5, Z], [x - 0.04, y + h, Z]], 0.075, '#6a4a30'); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.95 + 0.35 * k.rnd(), up = 0.5 * k.rnd(); k.sheet((u, v) => { const q = (u - 0.5) * 0.3 * sin(PI * (0.08 + 0.92 * v)), R = r * v, H = y + h + (0.5 + up) * v - 1.05 * v * v; return [x + sin(a) * R + cos(a) * q, H - abs(u - 0.5) * 0.14, Z + cos(a) * R - sin(a) * q]; }, 4, 7, i % 2 ? '#3f8a54' : '#2f7048', { fin: 1, jit: 0.2 }); } };
      for (const [x, Z, h] of [[4.55, 9.9, 1.9], [-4.4, 10.2, 2.1], [-8.9, 10.2, 2], [4.5, -7.4, 1.9], [4.55, 4.2, 1.6]]) palme(x, SOL, Z, h);
    },
    vie: ({ root }) => { rai(root, [[-6, 8.4, 9, 9, 1.5], [2, 9, 12, 9, 1.4]], '#9ab8ff', 0.1); return []; },
  },
  // ------------------------------------------------ L'arène : un grand anneau de lumière dans le noir
  arene: {
    lum: () => ({ sky: '#2a3048', ground: '#0c0d14', sun: '#000', dir: [0, 1, 0], lamps: [[0, 7, 1, '#ffe0b4', 6, 1.4], [12.6, 5.6, -6, '#5a78c8', 6, 0.9], [12.6, 5.6, 6, '#5a78c8', 6, 0.9], [-6, 5.6, 19, '#5a78c8', 6, 0.9], [4, 5.6, 19, '#5a78c8', 6, 0.9], [6.2, 0.6, 5.9, '#ffb060', 2.2, 1.1], [6.2, 0.6, -4.6, '#ffb060', 2.2, 1.1]] }),
    batir(k, D) {
      const { e, z, w } = D, N = '#1c2030';
      // L'anneau : une nappe de lumière douce, suspendue juste au-dessus de la piste
      for (const [r, y, g] of [[4.6, 6.75, 1.35], [3.5, 7.3, 1.05]]) { k.ring(r, 0.085, 0, y, 1, '#ffe6c2', { rx: PI / 2, sy: 1.5, n: 72, glow: g }); k.ring(r, 0.13, 0, y + 0.17, 1, '#2a2e3c', { rx: PI / 2, sy: 1.5, n: 72 }); } for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.39; k.cyl(0.01, 0.01, 4, sin(a) * 4.6, 8.8, 1 + cos(a) * 6.9, '#4a5068', { n: 4 }); }
      // Tout en haut, des lames verticales, éclairées par le bas, ferment la salle
      murs(k, { e: e + 0.7, z: z + 0.7, w: w - 0.7 }, 1.05, [0.3], (q, i) => { q.box(0.42, 5.6, 0.34, 0, 6.2, 0.1, i % 2 ? '#5a678e' : '#444e6c', { top: '#0c0e16' }); q.box(0.05, 4.4, 0.05, 0.52, 5.6, 0.1, '#7a94d8', { glow: 0.62, top: '#10131f' }); });
      for (const [a, b, x, Z] of [[0.3, z + 14, e + 0.35, (z - 13) / 2], [e - w + 1.4, 0.3, (e + w) / 2, z + 0.35], [0.3, z + 6, w - 0.35, (z - 5) / 2]]) { k.box(a, 0.08, b, x, 3.32, Z, '#ffcf94', { glow: 1.1 }); k.box(a + 0.3, 0.3, b, x, 3.1, Z, N); }
      // Les vomitoires : la lumière chaude des couloirs
      for (const Z of [5.9, -4.6]) k.at(e - 0.3, 0, Z, -PI / 2, (q) => { q.box(1.5, 2.1, 0.12, 0, 4.4, -0.5, '#e08a44', { glow: 0.7, top: '#4a2414' }); q.box(0.7, 0.07, 0.1, 0, 5.2, -0.4, '#ffe0b0', { glow: 1.3 }); for (const s of [-1, 1]) q.box(0.16, 2.3, 0.5, s * 0.82, 4.4, -0.35, N); q.box(1.8, 0.2, 0.5, 0, 5.55, -0.35, N); });
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(0.09, 0.09, 26, s * (1.2 + i * 2.2), 9 - i * 0.2, 2, '#232838'); for (let i = 0; i < 8; i++) k.box(20, 0.09, 0.09, 0, 9.1, -8 + i * 3, '#232838');
    },
  },
};
/** Un rai de lune qui traverse la salle, poussière comprise. l : [x, y, z, longueur, largeur]. */
function rai(root, l, color, k) { for (const [x, y, z, L, w] of l) { const m = lueur(root, new THREE.CylinderGeometry(w, w * 1.7, L, 24, 1, true).translate(0, -L / 2, 0), `float f=abs(dot(n,normalize(cameraPosition-w)));float a=smoothstep(0.,.25,p.y)*smoothstep(1.02,.8,p.y);gl_FragColor=vec4(c,${k.toFixed(3)}*a*f*f*(.75+.5*fb(vec2(w.x+w.z+t*.05,w.y-t*.03)*.9)));`, { color, order: 3 }); m.position.set(x, y, z); m.rotation.set(0.2, 0, x < -4 ? 0.95 : 0.3); } }

/** Bâtit le relief d'une salle dans `root`. Rend ce qui la fait vivre. */
export function relief(root, id, { e, z, w }) {
  const S = SALLES[id]; if (!S) return null; const D = { e, z, w }, lum = S.lum(D), vit = [], api = { house: 1 }; let k = kit(9, 0), d, jour, touche;
  // En trois temps, pour que l'écran respire entre deux
  const todo = root.userData.todo ||= []; todo.push(() => S.batir(k, D), () => { d = k.bake(lum); k = null; }, () => { [jour, touche] = pose(root, { ...d, parts: quartiers(d) }, true); d = null; vit.push(halos(root, lum.lamps), ...(S.vie?.({ root }, D) || [])); });
  return { lamps: lum.lamps, vit(t, house, on, hue, h) { if (!jour) return; loin.value.setRGB(0.86, 0.86, 0.92); const q = (0.62 + 0.38 * house) * (0.08 + 0.92 * on); jour.value = q; touche.value.copy(hue).multiplyScalar(h * 0.35); api.house = q; for (const f of vit) f?.(t, 900, api); } };
}
