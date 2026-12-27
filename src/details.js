import { cordon, touffes, cailloux, palmier, botte } from './batisse.js';

import { palais } from './univers.js';

// Ce qui fait vrai : pour chaque monde, ses matières, et tout ce que les gens y ont laissé.
const { PI, sin, cos, abs } = Math;
const semis = (k, n, x0, x1, z0, z1, s = 1) => Array.from({ length: n }, () => [x0 + (x1 - x0) * k.rnd(), z0 + (z1 - z0) * k.rnd(), s * (0.7 + 0.6 * k.rnd())]);
/** couleur → matière, là où la teinte seule tromperait. */
export const MATIERES = {
  village: { '#8b8175': 'bloc', '#a59a98': 'bloc', '#48588a': 'tuile', '#d8c096': 'crepi', '#c99a72': 'crepi', '#e0d0ac': 'crepi', '#b98f78': 'crepi', '#cfb58c': 'crepi', '#7a6a5c': 'brique', '#d6ae54': 'chaume', '#8a7d70': 'bloc', '#8d857e': 'bloc', '#6d3426': 'planche' },
  navire: { '#5f3b23': 'planche', '#74492c': 'planche', '#5a3822': 'planche', '#6a4428': 'bois', '#cfc3a4': 'etoffe', '#c2b594': 'etoffe', '#26282e': 'metal' },
  ouest: { '#b8764a': 'bois', '#8a5a44': 'bois', '#a88a5a': 'bois', '#7a5a5a': 'bois', '#c08a5a': 'bois', '#7a5636': 'planche', '#6a4428': 'planche', '#7a4a30': 'planche', '#d8c4a0': 'etoffe' },
  venise: { '#c9866c': 'crepi', '#d8b080': 'crepi', '#b8706a': 'crepi', '#cfa08a': 'crepi', '#a87a8a': 'crepi', '#e8dcc8': 'peint', '#d8ccbc': 'bloc', '#cfc4b8': 'bloc', '#b86a50': 'brique', '#c87a5c': 'brique', '#cbb0a4': 'bloc', '#7a90a8': 'metal', '#d89a8a': 'crepi' },
  colisee: { '#d8b48a': 'bloc', '#b08a62': 'bloc', '#a8805a': 'bloc', '#c09a70': 'roc', '#e0c4a0': 'bloc', '#a8242a': 'etoffe', '#e8d8bc': 'crepi', '#f4e6d0': 'crepi' },
  fjord: { '#6a7886': 'roc', '#56616c': 'roc', '#c8d8e6': 'sable', '#6a5038': 'chaume', '#6a4c34': 'bois', '#d8c8a4': 'etoffe', '#b0302e': 'etoffe' },
  temple: { '#2c3442': 'tuile', '#8a8580': 'bloc', '#8d8784': 'bloc', '#e8dcc4': 'crepi', '#7e7a7e': 'roc', '#77747a': 'roc', '#8e8a88': 'crepi', '#c23a2a': 'bois', '#b8342c': 'bois', '#e896a8': 'feuille', '#d88a9c': 'feuille', '#6a5a88': 'roc' },
  nil: { '#d2ae78': 'crepi', '#c9a672': 'bloc', '#b89468': 'bloc', '#c49a66': 'bloc', '#b08a5a': 'bloc', '#c9a270': 'crepi', '#a8845a': 'bloc', '#4a4470': 'bloc', '#e0b050': 'peint', '#c9a060': 'crepi' },
  lices: { '#cfc6b4': 'bloc', '#3e62a0': 'tuile', '#6a8a4c': 'sable', '#9a7448': 'planche', '#efe4cc': 'bois', '#b51f2e': 'etoffe', '#f4ead2': 'etoffe', '#2f56b0': 'etoffe', '#2e6a44': 'etoffe', '#e6c04a': 'etoffe' },
  crypte: { '#4a4452': 'bloc', '#443e4c': 'bloc', '#7a7484': 'crepi', '#5a5464': 'crepi', '#6a6474': 'roc', '#2a1a1c': 'bois' },
  station: { '#c8d2dc': 'peint', '#7c8896': 'metal', '#8894a2': 'metal', '#28303c': 'peint', '#e87a34': 'peint' },
  miroir: { '#1a1e30': 'metal', '#3a4266': 'crepi', '#0c1020': 'peint', '#2a3050': 'roc', '#141830': 'roc' },
  bal: { '#e2d3bc': 'peint', '#c9b698': 'peint', '#d2a349': 'metal', '#d8aa50': 'metal' },
  monastere: { '#4a3426': 'bois', '#3c4258': 'tuile', '#dbe6f6': 'sable' },
  parking: { '#5a5870': 'crepi', '#46445a': 'crepi', '#23222e': 'metal' },
  glaces: { '#1c1a28': 'peint' },
  express: { '#1f4038': 'peint', '#c99a4a': 'metal', '#1b1c22': 'metal', '#5a1f2c': 'peint', '#2c3a38': 'metal' },
  volcan: { '#4a434e': 'bloc', '#38323c': 'bloc', '#2c2b34': 'metal', '#a8743a': 'metal' },
  abysse: { '#a9c8c4': 'bloc', '#7fa5a6': 'bloc', '#f2dccb': 'peint', '#8fb4ae': 'crepi', '#739a98': 'crepi', '#d8b070': 'metal' },
  foret: { '#d6e2f2': 'sable', '#7a5234': 'bois', '#5c3c26': 'bois' },
  dunes: { '#b8824e': 'sable', '#8a5a3c': 'sable' },
  abbaye: { '#b4b2bc': 'bloc', '#8e8e9c': 'bloc', '#74758a': 'tuile' },
  pont: { '#c4beb4': 'bloc', '#a09a94': 'bloc', '#b02c26': 'peint', '#7e1e1e': 'bois', '#dca63e': 'metal', '#2f6e60': 'tuile' },
  patio: { '#ead8bc': 'crepi', '#d8bf98': 'crepi', '#efe6d6': 'peint', '#b0583a': 'tuile', '#191a22': 'metal' },
  lagon: { '#d8c09a': 'sable', '#a8886a': 'sable', '#7a6a3c': 'chaume', '#9a8348': 'chaume' },
  horloge: { '#d8a040': 'metal', '#a86e28': 'metal', '#b8623a': 'metal', '#1c1d28': 'metal', '#2a2c3a': 'metal' },
  moisson: { '#d8a04a': 'chaume', '#a86e30': 'chaume', '#cbb89c': 'crepi' },
  chapiteau: { '#d2a349': 'metal', '#e6d6b8': 'peint', '#28356e': 'peint', '#8e2434': 'peint' },
};
export const DETAILS = {
  village(k) {
    cordon(k, [[2.25, -7.4], [2.25, 8.1]], 'corde'); cordon(k, [[1.5, 9.3], [5, 8.6]], 'corde'); cordon(k, [[-1.5, 9.3], [-5, 8.6]], 'corde');
    for (const z of [-5.7, -2.2, 1.2, 4.7]) k.at(2.22, 0.62, z, -PI / 2, (q) => { q.slab([[-0.3, 0], [0.3, 0], [0.3, -0.36], [0, -0.52], [-0.3, -0.36]], 0.02, 0, 0, 0.02, '#24479c', { m: 'etoffe' }); q.box(0.05, 0.3, 0.02, 0, -0.2, 0.035, '#e6c04a'); q.box(0.2, 0.05, 0.02, 0, -0.16, 0.035, '#e6c04a'); });
    // Enseignes, bottes de paille, paniers
    k.at(5.4, 0, 14.2, PI + 0.62, (q) => { q.box(1, 0.06, 0.06, 0.2, 3.3, 0.75, '#1f1a18', { ry: PI / 2 }); q.cyl(0.42, 0.42, 0.07, 0.2, 2.75, 1, '#7a4a28', { rz: PI / 2, rx: 0, n: 20 }); q.ring(0.42, 0.03, 0.2, 2.75, 1, '#d8a53c', { ry: PI / 2 }); });
    botte(k, 6.2, 8, 0.4); botte(k, 6.4, 8.6, 1.2); botte(k, 6.3, 8.2, 0.7, 1, 0.42); botte(k, -4.6, 14, 0.3); for (const [x, z, c] of [[5.6, -2.5, '#c23a2a'], [5.5, 3.1, '#d8a23a'], [-4.2, 11.6, '#7a2a4a']]) k.at(x, -0.1, z, 0, (q) => { q.lathe([[0.2, 0], [0.28, 0.26], [0.27, 0.28]], 0, 0, 0, '#a67c44', { m: 'chaume' }); for (let i = 0; i < 12; i++) q.ball(0.075, sin(i * 2.4) * 0.04 * (i % 5), 0.28 + 0.03 * (i % 3), cos(i * 2.4) * 0.04 * (i % 5), c, { n: 7, jit: 0.3 }); });
    touffes(k, [...semis(k, 26, 5.4, 7.6, -9, 9), ...semis(k, 16, -8.6, -7.4, -8, 10), ...semis(k, 14, -6, 6, 21, 25)], '#5f7a38', ['#e6d08a', '#d87a8a']); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.at(s * (2.2 + i * 0.25), -0.1, 19 + i * 1.4, 0, (q) => { q.box(0.5, 0.42, 0.5, 0, 0.2, 0, '#8d857e'); q.ball(0.34, 0, 0.62, 0, '#4e6b34', { n: 10, m: 'feuille' }); for (let j = 0; j < 7; j++) q.ball(0.06, sin(j * 2.4) * 0.26, 0.7 + 0.1 * cos(j * 3), cos(j * 2.4) * 0.26, '#d86a8a', { n: 6 }); });
  },
  navire(k) {
    cordon(k, [[2.25, -7], [2.25, 8.4]], 'corde', { c: '#4a2e1c', f: '#b89a68' }); 
    // Boulets, filets, cordages, voiles roulées
    for (const [x, z] of [[2.5, 9.3], [-3.2, 8.9], [4.1, 8.3]]) for (let j = 0, r = 3; r > 0; j++, r--) for (let a = 0; a < r; a++) for (let b = 0; b < r; b++) k.ball(0.115, x + (a - (r - 1) / 2) * 0.23, 0.0 + j * 0.17, z + (b - (r - 1) / 2) * 0.23, '#25262c', { n: 10, m: 'metal' }); 
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { k.tube([[s * 4.8, 1.9, 13.2 + i * 0.4], [s * (4.1 - i * 0.05), 3.1, 13.3 + i * 0.4]], 0.018, '#c2a878', { n: 4 }); } for (let i = 0; i < 3; i++) k.cyl(0.13, 0.13, 2.2, 3.9, 0.04 + i * 0.05, -7.4 + i * 0.27, '#cfc3a4', { rx: PI / 2, m: 'etoffe', n: 10 });
    for (const x of [-3.4, -2.2, 2.2, 3.4]) { k.ring(0.26, 0.055, x, 2.3, 12.98, '#d8cdb4', { n: 18 }); } for (let i = 0; i < 11; i++) k.tube([[-5.2 + i, 1.86, 12.86], [-4.7 + i, 1.6, 12.8], [-4.2 + i, 1.86, 12.86]], 0.03, '#c2a878', { n: 5 });
    // Une île au loin, son fort, ses palmiers
    k.at(23, -3, 42, 0, (q) => { q.ball(9, 0, -5.2, 0, '#2a3a4e', { sx: 1.6, n: 24, m: 'roc', grain: 2, glow: 0.8 }); q.box(4, 2.6, 3, 0, 4.4, 0, '#33425a', { glow: 0.8, m: 'bloc' }); for (const s of [-1, 1]) { q.cyl(1.1, 1.2, 3.8, s * 2.2, 4.8, -1.2, '#33425a', { n: 14, glow: 0.8, m: 'bloc' }); for (let i = 0; i < 6; i++) q.box(0.42, 0.45, 0.42, s * 2.2 + sin(i * 1.05) * 0.95, 6.9, -1.2 + cos(i * 1.05) * 0.95, '#33425a', { glow: 0.8 }); } for (let i = 0; i < 4; i++) q.box(0.26, 0.4, 0.1, -1.4 + i * 0.95, 4.8, -1.55, '#ffb858', { glow: 1.5 }); });
  },
  ouest(k) {
    cordon(k, [[2.3, -7.2], [2.3, 7.6]], 'rail'); cordon(k, [[1.5, 9.2], [4.6, 8.6]], 'rail'); cordon(k, [[-1.5, 9.2], [-4.6, 8.6]], 'rail');
    botte(k, 5.3, -7.2, 0.4); botte(k, 5.2, -7.9, 1.3); botte(k, 5.3, -7.5, 0.8, 1, 0.42); botte(k, -4.6, 12.1, 0.5); for (const [x, z, r] of [[5.4, 7.6, 0.2], [-5.2, 14.8, -0.3]]) k.at(x, -0.1, z, r, (q) => { q.box(2, 0.5, 0.7, 0, 0.3, 0, '#6a4428', { m: 'planche' }); q.box(1.85, 0.04, 0.56, 0, 0.5, 0, '#4a7a8a', { m: 'peint' }); });
    for (const [x, z] of [[2.6, 12.6], [-3.1, 12.8]]) k.at(x, -0.1, z, 0.5, (q) => { q.ring(0.55, 0.06, 0, 0.5, 0, '#4a2e1c', { rx: 0.18 }); for (let j = 0; j < 6; j++) q.box(1.04, 0.05, 0.04, 0, 0.5, 0, '#5a3a24', { rz: j * PI / 6, rx: 0 }); q.cyl(0.1, 0.1, 0.12, 0, 0.5, 0, '#3a2418', { rx: PI / 2 }); });
    touffes(k, [...semis(k, 30, 3.8, 5.4, -10, 11, 1.2), ...semis(k, 24, -6, 6, 13, 32, 1.4), ...semis(k, 12, -9, -5, -8, 10, 1.2)], '#a88a4a'); cailloux(k, [...semis(k, 10, -5, 5, 15, 32, 0.32), ...semis(k, 8, 3.9, 5, -9, 9, 0.16)], '#a0705a');
    // Un crâne de bœuf sur sa potence, l'arche d'entrée du bourg
    k.at(0, -0.1, 21, 0, (q) => { for (const s of [-1, 1]) { q.cyl(0.15, 0.19, 5, s * 3.3, 2.5, 0, '#5a3822', { n: 9 }); q.box(0.9, 0.12, 0.12, s * 2.95, 4.2, 0, '#5a3822', { rz: -s * 0.8 }); } q.cyl(0.14, 0.14, 8, 0, 4.9, 0, '#5a3822', { rz: PI / 2, n: 9 }); q.box(3.6, 0.9, 0.12, 0, 4.1, -0.05, '#7a4e2e', { m: 'planche' }); q.box(3.7, 0.08, 0.16, 0, 4.56, -0.05, '#3a2418'); q.box(3.7, 0.08, 0.16, 0, 3.64, -0.05, '#3a2418'); for (let i = 0; i < 9; i++) q.box(0.2, 0.4, 0.04, (i - 4) * 0.34, 4.1, -0.13, '#e8d2a0', { jit: 0 }); for (const s of [-1, 1]) q.tube([[s * 0.16, 5.35, -0.1], [s * 0.6, 5.45, -0.1], [s * 0.85, 5.85, -0.1]], 0.05, '#e8dcc4', { n: 6 }); q.ball(0.24, 0, 5.28, -0.1, '#e8dcc4', { sy: 1.2, sz: 0.7 }); q.ball(0.15, 0, 5, -0.14, '#e8dcc4', { sy: 1.4, sz: 0.7 }); for (const s of [-1, 1]) q.ball(0.06, s * 0.1, 5.3, -0.26, '#2a1a14', { n: 7 }); });
  },
  venise(k) {
    cordon(k, [[2.25, -7.4], [2.25, 8.3]], 'velours', { f: '#7a1f5a' }); cordon(k, [[1.5, 9.4], [4.2, 8.7]], 'velours', { f: '#7a1f5a' }); cordon(k, [[-1.5, 9.4], [-6, 7.8]], 'velours', { f: '#7a1f5a' });
    for (const [x, z] of [[3.9, -7.6], [-2.3, 12], [2.5, 12], [-6.8, 11.6]]) k.at(x, -0.1, z, 0, (q) => { q.box(0.9, 0.5, 0.9, 0, 0.25, 0, '#cfc4b8', { m: 'bloc' }); q.lathe([[0.2, 0], [0.16, 0.1], [0.34, 0.45], [0.42, 0.55], [0.38, 0.57]], 0, 0.5, 0, '#d8ccb8'); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.09 * Math.sqrt(i); q.ball(0.13, sin(a) * r, 1.16 - r * 0.4, cos(a) * r, i % 3 ? '#4e6b44' : q.pick(['#e05a8a', '#f0c04a', '#e8e0d0']), { n: 8, m: i % 3 ? 'feuille' : 'peint' }); } });
    [4, -2.5, -9, -15.6].forEach((x, i) => palais(k, x, 31 + (i % 2) * 1.5, PI, { w: 6.4, etages: 3 + (i % 2), c: ['#d8b080', '#c9866c', '#a87a8a', '#cfa08a'][i] })); for (let i = 0; i < 7; i++) { const x = -2.2 - i * 1.5; k.cyl(0.08, 0.09, 3, x, 0.3, 14.4 + (i % 3) * 0.5, '#e8dcc8', { n: 8 }); for (let j = 0; j < 6; j++) k.cyl(0.086, 0.086, 0.22, x, -0.7 + j * 0.46, 14.4 + (i % 3) * 0.5, i % 2 ? '#2a4a9a' : '#b8242c', { n: 8 }); k.ball(0.12, x, 1.85, 14.4 + (i % 3) * 0.5, '#e6b84a'); }
    // Mâts à flammes, masques de fête sur les arcades
    for (const [x, z] of [[-4.6, 12.4], [4.3, 12.4]]) { k.cyl(0.06, 0.09, 6.4, x, 3.1, z, '#b8242c', { n: 9 }); k.ball(0.16, x, 6.4, z, '#e6b84a'); k.lathe([[0.42, 0], [0.36, 0.2], [0.2, 0.32], [0.14, 0.6]], x, -0.1, z, '#d8ccb8'); }
  },
  colisee(k) {
    for (const [x, z, h] of [[5.6, 9.2, 1.4], [-5.2, 10, 0.9]]) k.at(x, -0.1, z, k.rnd() * 6, (q) => { q.cyl(0.62, 0.66, 0.24, 0, 0.12, 0, '#d8c4a4', { n: 18, m: 'crepi' }); q.cyl(0.46, 0.5, h, 0, h / 2 + 0.2, 0, '#e0ceb0', { n: 18, m: 'crepi' }); for (let i = 0; i < 12; i++) q.box(0.05, h, 0.05, sin(i * PI / 6) * 0.48, h / 2 + 0.2, cos(i * PI / 6) * 0.48, '#efe0c4', { ry: i * PI / 6 }); q.cyl(0.44, 0.44, 1.5, 1.2, 0.42, 0.5, '#e0ceb0', { rz: PI / 2, ry: 0.4, n: 18, m: 'crepi' }); });
    cailloux(k, [...semis(k, 9, 4.6, 6.6, -6, 10, 0.2), ...semis(k, 6, -6, -3, 7, 11, 0.2)], '#c0a07c');
    // Râtelier d'armes, chars de combat au repos
    k.at(5.9, -0.1, 7.4, -PI / 2 - 0.3, (q) => { q.box(2.2, 0.08, 0.1, 0, 1.2, 0, '#5a3a24'); q.box(2.2, 0.08, 0.1, 0, 0.35, 0.12, '#5a3a24'); for (const s of [-1, 1]) q.box(0.1, 1.5, 0.1, s * 1.05, 0.7, 0, '#5a3a24'); for (let i = 0; i < 5; i++) { const x = -0.8 + i * 0.4; if (i % 2) { q.cyl(0.02, 0.02, 2.2, x, 1.1, 0.08, '#6a4428', { n: 6, rx: -0.08 }); q.cone(0.06, 0.3, x, 2.32, -0.02, '#c8ccd2', { n: 4 }); } else { q.box(0.07, 0.95, 0.02, x, 0.85, 0.1, '#c8ccd2', { rx: -0.08, m: 'metal' }); q.box(0.24, 0.05, 0.06, x, 1.32, 0.06, '#d8a44a'); q.cyl(0.025, 0.025, 0.2, x, 1.43, 0.05, '#5a3a24', { n: 6 }); } } });
    k.at(-4.8, -0.1, 12, 2.6, (q) => { for (const s of [-1, 1]) { q.ring(0.5, 0.05, s * 0.62, 0.5, 0, '#6a4428', { ry: PI / 2 }); for (let j = 0; j < 4; j++) q.box(0.04, 0.96, 0.05, s * 0.62, 0.5, 0, '#d8a44a', { rx: j * PI / 4 }); } q.sheet((u, v) => { const a = (u - 0.5) * PI * 1.1; return [sin(a) * 0.5, 0.5 + v * (0.75 + 0.1 * cos(a)), cos(a) * 0.55]; }, 12, 4, '#a8242a', { m: 'peint', dos: '#5a2a20' }); q.sheet((u, v) => { const a = (u - 0.5) * PI * 1.1; return [sin(a) * 0.52, 1.2 + v * 0.08 + 0.1 * cos(a), cos(a) * 0.57]; }, 12, 1, '#e0b050'); q.box(0.07, 0.07, 1.8, 0, 0.5, 1.2, '#6a4428'); });
  },
  fjord(k) {
    cordon(k, [[2.35, -7.2], [2.35, 7.9]], 'corde', { c: '#4a3426', f: '#a89468', r: 0.07, h: 0.78 }); cordon(k, [[1.5, 9.4], [4.4, 8.8]], 'corde', { c: '#4a3426', r: 0.07, h: 0.78 }); 
    for (const [x, z, s] of [...semis(k, 22, 2.3, 2.6, -7, 8, 0.22), ...semis(k, 14, 5.4, 8, -9, 9, 0.8), ...semis(k, 12, -8.4, -6.4, -8, 12, 0.7), ...semis(k, 6, -4.4, -2.9, 12, 14, 0.5)]) k.ball(s, x, -0.14, z, '#dce8f4', { n: 12, sy: 0.42, sx: 1.4, ry: k.rnd() * 6, m: 'sable', jit: 0.05 });
    // Séchoir à poissons, tas de bois, boucliers, barque retournée
    k.at(6, -0.1, 4.2, -PI / 2, (q) => { for (const s of [-1, 1]) for (const a of [-1, 1]) q.cyl(0.05, 0.06, 2.3, s * 1.1, 1.1, a * 0.3, '#4a3426', { rx: a * 0.26, n: 7 }); q.cyl(0.05, 0.05, 2.6, 0, 2.1, 0, '#4a3426', { rz: PI / 2, n: 7 }); for (let i = 0; i < 8; i++) { const x = -0.95 + i * 0.27; q.ball(0.085, x, 1.72, 0, '#a8b4bc', { sy: 3, sz: 0.5, n: 9, m: 'metal' }); q.cone(0.07, 0.14, x, 1.42, 0, '#8a98a2', { n: 4 }); } }); for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) k.cyl(0.13, 0.13, 1.1, 6.3, 0.02 + j * 0.22, -4.4 + i * 0.27 + j * 0.13, '#6a4c34', { rz: PI / 2, n: 9, jit: 0.3 });
    k.at(-5.4, 0.1, 13.6, 0.7, (q) => { q.sheet((u, v) => { const x = (u - 0.5) * 2, w = 0.62 * (1 - abs(x) ** 2.4), a = v * PI; return [x * 1.9, 0.62 * sin(a) * (1 - 0.3 * x * x), cos(a) * w]; }, 18, 8, '#5a3a26', { m: 'planche' }); q.ball(0.6, 0, 0.42, 0, '#dce8f4', { sx: 2.2, sy: 0.5, sz: 0.7, m: 'sable' }); });
    touffes(k, semis(k, 20, 5.2, 8, -9, 9, 1.1), '#7a6a48');
  },
  temple(k) {
    cordon(k, [[2.3, -7], [2.3, 7.9]], 'bambou'); cordon(k, [[1.6, 9.9], [5, 8.9]], 'bambou'); cordon(k, [[-1.6, 9.9], [-5, 8.9]], 'bambou');
    // Pins taillés, mousse, bambous, azalées
    for (const [x, z, h] of [[6.1, 9.6, 2.6], [-6.6, 9.8, 2.8], [5.4, -8.6, 2.4], [-6.4, 13.6, 3]]) k.at(x, -0.1, z, k.rnd() * 6, (q) => { q.tube([[0, 0, 0], [0.25, h * 0.35, 0.1], [-0.15, h * 0.65, 0], [0.1, h * 0.95, 0]], 0.08, '#3a2a22', { n: 7 }); for (const [a, y, r] of [[0.6, 0.45, 0.62], [3.6, 0.62, 0.55], [1.8, 0.78, 0.48], [0, 1, 0.42]]) for (let j = 0; j < 5; j++) q.ball(r * 0.55, sin(a) * 0.55 * (y < 1) + sin(j * 1.26) * r * 0.55, h * y, cos(a) * 0.55 * (y < 1) + cos(j * 1.26) * r * 0.55, '#3f6a48', { sy: 0.42, n: 10, jit: 0.25, m: 'feuille' }); });
    for (const [x, z, s] of [...semis(k, 16, 3.9, 5, -7, 9, 0.24), ...semis(k, 12, -7.6, -5, 6, 14, 0.4), ...semis(k, 10, 2.6, 6, 11, 16, 0.4)]) k.ball(s, x, -0.13, z, '#5f7f48', { n: 10, sy: 0.4, sx: 1.4, m: 'feuille', jit: 0.25 }); for (const [x, z] of [[4.9, 10.8], [-4.9, 10.6], [6, 12], [-6, 12.2], [3.4, 14.8], [-3.2, 15]]) { k.ball(0.55, x, 0.2, z, '#4a7048', { sy: 0.75, n: 12, m: 'feuille' }); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.5 * Math.sqrt(i / 22); k.ball(0.07, x + sin(a) * r, 0.22 + 0.42 * Math.sqrt(Math.max(0, 1 - (r / 0.55) ** 2)), z + cos(a) * r, i % 3 ? '#e05a86' : '#f4b0c4', { n: 6, fin: 1 }); } }
    for (let i = 0; i < 16; i++) { const x = -9.2 - (i % 4) * 0.5, z = -8 + i * 1.35, h = 5 + 2 * k.rnd(); k.cyl(0.05, 0.065, h, x, h / 2, z, '#7a9a52', { n: 7, rz: (k.rnd() - 0.5) * 0.1 }); for (let j = 0; j < 4; j++) k.ball(0.5, x + (k.rnd() - 0.5), h * (0.6 + j * 0.13), z + (k.rnd() - 0.5), '#6a9050', { sy: 0.4, n: 8, m: 'feuille', jit: 0.3, fin: 1 }); }
    // Corde sacrée du grand torii
    k.at(0, 0, 13, 0, (q) => { q.tube([[-1.7, 3.72, -0.12], [-0.8, 3.5, -0.2], [0, 3.42, -0.22], [0.8, 3.5, -0.2], [1.7, 3.72, -0.12]], 0.085, '#d8bf86', { n: 8, fine: 16, m: 'chaume' }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) q.box(0.15, 0.17, 0.012, -1.1 + i * 0.55 + (j % 2) * 0.07, 3.36 - j * 0.15 + 0.05 * abs(i - 2), -0.24, '#f4efe4', { rz: 0.3 * (j % 2 ? 1 : -1) }); });
  },
  nil(k) {
    cordon(k, [[2.3, -7.2], [2.3, 7.8]], 'velours', { f: '#1d4f8c' }); cordon(k, [[1.6, 9.4], [5, 8.4]], 'velours', { f: '#1d4f8c' }); cordon(k, [[-1.6, 9.4], [-5, 8.4]], 'velours', { f: '#1d4f8c' });
    for (const [x, z, h] of [[-7.6, 11, 5.4], [8.6, 12.4, 5.8], [-8.6, 15.4, 6.4], [9.4, 18.4, 6.4], [-8.4, -9, 5], [-7.8, 21, 6.6], [8.2, 24, 6.2]]) palmier(k, x, z, h);
    // Bassin aux lotus, sphinx, offrandes
    for (const s of [-1, 1]) { k.at(s * 3.6, -0.1, 15.8, PI, (q) => { q.box(1.3, 0.8, 2.8, 0, 0.4, 0, '#c9a672', { m: 'bloc' }); q.box(0.78, 0.6, 1.9, 0, 1.1, -0.2, '#d2ae78', { r: 0.18, m: 'crepi' }); for (const i of [-1, 1]) q.box(0.24, 0.24, 1.1, i * 0.27, 0.92, 1, '#d2ae78', { r: 0.08, m: 'crepi' }); q.ball(0.34, 0, 1.85, 0.62, '#d2ae78', { m: 'crepi' }); q.slab([[-0.34, 0], [0.34, 0], [0.42, -0.72], [0.2, -0.78], [-0.2, -0.78], [-0.42, -0.72]], 0.5, 0, 2.02, 0.45, '#2a5f98', { m: 'peint' }); for (let i = 0; i < 4; i++) q.box(0.8 - i * 0.02, 0.05, 0.52, 0, 1.92 - i * 0.16, 0.45, '#e0b050'); q.ball(0.4, 0, 2, 0.42, '#e0b050', { sy: 0.8 }); for (const i of [-1, 1]) q.ball(0.05, i * 0.12, 1.9, 0.94, '#1c1a20', { sx: 1.6, sz: 0.4 }); q.box(0.09, 0.3, 0.09, 0, 1.48, 0.88, '#2a5f98'); }); }
    for (const [x, z] of [[5.3, -3], [5.3, 4.2], [-4.6, 10.6]]) k.at(x, -0.1, z, 0.3, (q) => { q.box(1.1, 0.5, 0.7, 0, 0.25, 0, '#c9a672', { m: 'bloc' }); for (let i = 0; i < 12; i++) q.ball(0.1, -0.35 + (i % 4) * 0.23, 0.58 + 0.12 * (i / 8 | 0), -0.18 + (i / 4 | 0) * 0.17, q.pick(['#c94a34', '#e0b050', '#6f8a3a', '#7a2a4a']), { n: 8 }); });
    for (const [x, z] of semis(k, 18, -6.6, 6.6, 12, 27)) k.ball(0.4, x, -0.2, z, '#d0b080', { sy: 0.3, sx: 1.6, n: 10, m: 'sable' });
  },
  lices(k) {
    // La lice blanche, ses écus, et l'herbe à son pied
    cordon(k, [[2.35, -7.2], [2.35, 7.9]], 'rail', { c: '#efe4cc', f: '#f4ead2' }); const E = [['#b51f2e', '#e6c04a'], ['#2f56b0', '#f4ead2'], ['#2e6a44', '#e6c04a'], ['#5a2a6a', '#f4ead2']]; for (let i = 0; i < 8; i++) k.at(2.3, 0.42, -6.3 + i * 1.88, -PI / 2, (q) => { const [a, b] = E[i % 4]; q.slab([[-0.27, 0.32], [0, 0.32], [0, -0.42], [-0.25, -0.08]], 0.05, 0, 0, 0.05, a, { m: 'peint' }); q.slab([[0, 0.32], [0.27, 0.32], [0.25, -0.08], [0, -0.42]], 0.05, 0, 0, 0.05, b, { m: 'peint' }); q.ball(0.06, 0, 0, 0.08, '#d8d8dc', { n: 8 }); });
    touffes(k, [...semis(k, 30, 2.2, 2.6, -7, 8, 0.9), ...semis(k, 40, -6, 7, 9.4, 17, 1.2), ...semis(k, 24, -8.4, -5, -8, 9, 1.2)], '#6f9440', ['#f4ead2', '#e6c04a', '#d86a7a', '#8aa0e0']); botte(k, -5.4, 10.2, 0.5); botte(k, -5.6, 10.8, 1.2); botte(k, 5.4, 10.6, -0.4);
    for (const [x, z] of [[-3.2, 13.6], [6.2, 13.2]]) k.at(x, -0.1, z, 0.4, (q) => { for (let i = 0; i < 6; i++) q.cyl(0.03, 0.05, 3.4, (i - 2.5) * 0.12, 1.65, 0.1 * sin(i * 3), ['#b51f2e', '#f4ead2', '#2f56b0', '#e6c04a', '#2e6a44', '#f4ead2'][i], { n: 7, rz: (i - 2.5) * 0.05, rx: 0.06, m: 'peint' }); q.cyl(0.34, 0.3, 0.8, 0, 0.4, 0, '#6a4628', { n: 14, m: 'planche' }); });
    cailloux(k, semis(k, 8, 3.6, 5.4, 10, 16, 0.18), '#a8a498');
  },
  crypte(k) {
    cordon(k, [[2.3, -7], [2.3, 7.9]], 'chaine'); cordon(k, [[1.5, 9.4], [4.4, 8.5]], 'chaine'); cordon(k, [[-1.5, 9.4], [-4.8, 8.5]], 'chaine');
    // Cierges au pied des piliers, crânes, tentures, toiles
    for (const [x, z] of [[5.4, -7], [5.4, -2.4], [5.4, 2.2], [5.4, 6.6], [4, 12], [-4, 12], [4, 16.2], [-4, 16.2]]) for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.09 * Math.sqrt(i + 1), h = 0.14 + 0.3 * k.rnd(); k.cyl(0.05, 0.06, h, x + sin(a) * r * 2, h / 2 - 0.1, z + cos(a) * r * 2, '#e0d2b4', { n: 8, m: 'peint' }); k.ball(0.032, x + sin(a) * r * 2, h - 0.04, z + cos(a) * r * 2, '#ffb858', { glow: 2, sy: 1.7, n: 6 }); }
    for (const s of [-1, 1]) for (const z of [13.8, 18.2]) k.sheet((u, v) => [s * (4.7 - 0.12 * sin(u * 24)), 5.2 - 4 * v * (1 - 0.12 * sin(u * PI)), z + (u - 0.5) * 1.5], 18, 6, '#8a1626', { m: 'etoffe', dos: '#5a0f1c' }); for (const [x, z] of [[4.7, 10.6], [-5.4, 11.6]]) k.at(x, -0.1, z, PI, (q) => { q.box(1.3, 0.5, 0.6, 0, 0.25, 0, '#5a5464', { m: 'roc' }); for (let i = 0; i < 3; i++) { const X = -0.36 + i * 0.36; q.ball(0.13, X, 0.64, 0, '#d8ccb4', { sy: 1.05, n: 10 }); q.box(0.13, 0.09, 0.14, X, 0.54, 0.05, '#d8ccb4', { r: 0.03 }); for (const c of [-1, 1]) q.ball(0.034, X + c * 0.05, 0.64, 0.11, '#17131c', { n: 6 }); } });
    for (const [x, z] of [[-2.6, 13.4], [2.6, 13.4], [-7, 9.4]]) k.at(x, -0.1, z, PI + (x > 0 ? -0.2 : 0.2), (q) => { q.slab([[-0.42, 0], [0.42, 0], [0.42, 0.9], [0.24, 1.2], [0, 1.3], [-0.24, 1.2], [-0.42, 0.9]], 0.16, 0, 0, 0, '#6a6474', { m: 'roc' }); q.box(0.08, 0.5, 0.03, 0, 0.75, 0.09, '#443e4c'); q.box(0.3, 0.08, 0.03, 0, 0.86, 0.09, '#443e4c'); });
  },
  station(k) {
    cordon(k, [[2.35, -7.2], [2.35, 7.9]], 'verre'); cordon(k, [[1.6, 9.6], [5.2, 8.7]], 'verre'); cordon(k, [[-1.6, 9.6], [-5.2, 8.7]], 'verre');
    // Serre de bord : la verdure dans l'espace ; conduites, fûts, bras articulé
    for (const [x, z] of [[3.6, 12.6], [-3.4, 12.8], [6.2, 11.8]]) k.at(x, -0.1, z, 0, (q) => { q.box(1.5, 0.5, 0.7, 0, 0.25, 0, '#c8d2dc', { r: 0.08 }); q.box(1.4, 0.03, 0.72, 0, 0.42, 0, '#7affb0', { glow: 1.1 }); for (let i = 0; i < 16; i++) q.ball(0.14 + 0.08 * q.rnd(), -0.58 + (i % 8) * 0.165, 0.6 + 0.24 * q.rnd(), (q.rnd() - 0.5) * 0.4, '#4a9a5a', { n: 8, m: 'feuille', jit: 0.4 }); for (let i = 0; i < 5; i++) q.ball(0.06, -0.5 + i * 0.25, 0.86, 0.1, q.pick(['#ff9ac0', '#ffe070', '#fff']), { n: 6 }); });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { k.tube([[s * 9.7, 1.6 + i * 0.22, -14], [s * 9.7, 1.6 + i * 0.22, 11]], 0.07, i % 2 ? '#e87a34' : '#8a96a4', { n: 8, m: 'metal' }); } for (let i = 0; i < 5; i++) { k.cyl(0.32, 0.32, 0.9, 6 + (i % 3) * 0.5, 0.35, -11 + i * 0.6, i % 2 ? '#d8b040' : '#c8d2dc', { n: 16, m: 'peint' }); k.ring(0.325, 0.02, 6 + (i % 3) * 0.5, 0.55, -11 + i * 0.6, '#28303c', { rx: PI / 2 }); }
    k.at(-5.6, 0, 10.6, 0.8, (q) => { q.cyl(0.5, 0.6, 0.4, 0, 0.1, 0, '#28303c', { n: 18 }); q.cyl(0.24, 0.3, 0.6, 0, 0.5, 0, '#e87a34', { n: 14 }); q.box(0.26, 1.9, 0.3, 0.4, 1.6, 0, '#e4eaf0', { rz: -0.45, r: 0.06 }); q.ball(0.26, 0.82, 2.45, 0, '#28303c'); q.box(0.2, 1.7, 0.24, 1.5, 2.1, 0, '#e4eaf0', { rz: -2, r: 0.05 }); q.ball(0.17, 2.24, 1.74, 0, '#e87a34'); for (const s of [-1, 1]) q.box(0.05, 0.36, 0.08, 2.3 + s * 0.09, 1.5, 0, '#8a96a4', { rz: s * 0.2 }); });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.box(0.02, 0.5, 1.1, s * 9.84, 0.45, -11.8 + i * 4.6, i % 2 ? '#1a4a60' : '#e87a34', { glow: i % 2 ? 0.9 : 0 });
  },
  miroir(k) {
    // Des cristaux au bord de la piste, des dalles qui flottent sur l'eau noire
    const eclat = (x, z, h, r) => k.at(x, -0.12, z, k.rnd() * 6, (q) => { const t = 0.16 * (q.rnd() - 0.5), o = { n: 6, rz: t, jit: 0.15 }; q.cyl(r * 0.8, r, h * 0.72, 0, h * 0.36, 0, '#232c58', { ...o, top: '#5a6ab8', glow: 0.8 }); q.cone(r * 0.8, h * 0.28, -t * h * 0.5, h * 0.86, 0, '#5a6ab8', { ...o, top: '#aab8f4', glow: 0.8 }); });
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) eclat(2.32 + (k.rnd() - 0.5) * 0.34, -7 + i * 1.85 + (k.rnd() - 0.5) * 0.44, 0.22 + 0.5 * k.rnd() ** 2, 0.05 + 0.035 * k.rnd()); for (const [x, z] of [[1.7, 11.6], [-1.7, 11.8], [2.6, 15], [-2.4, 15.4]]) for (let j = 0; j < 6; j++) eclat(x + (k.rnd() - 0.5) * 0.7, z + (k.rnd() - 0.5) * 0.7, 0.4 + 1.3 * k.rnd() ** 1.6, 0.09 + 0.06 * k.rnd());
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = s * (1.9 + 4 * k.rnd()), z = 9 + 12 * k.rnd(); k.cyl(0.5 + 0.4 * k.rnd(), 0.4, 0.09, x, -0.1, z, '#2a3050', { n: 6, ry: k.rnd() * 6, m: 'roc' }); }
  },
  bal(k) { const v = { f: '#6a1f34' }; cordon(k, [[2.25, -7.4], [2.25, 8.3]], 'velours', v); cordon(k, [[1.5, 9.2], [4.8, 8.5]], 'velours', v); cordon(k, [[-1.5, 9.2], [-6, 7.8]], 'velours', v); },
  monastere(k) { const c = { c: '#4a3426', f: '#a8946c' }; cordon(k, [[2.25, -7.2], [2.25, 8.2]], 'corde', c); cordon(k, [[1.5, 9.2], [4.8, 8.6]], 'corde', c); cordon(k, [[-1.5, 9.2], [-5, 8.6]], 'corde', c); },
  parking(k) { cordon(k, [[2.25, -7.4], [2.25, 8.2]], 'chaine'); cordon(k, [[1.5, 9.2], [4, 8.7]], 'chaine'); cordon(k, [[-1.5, 9.2], [-4.4, 8.7]], 'chaine'); },
  glaces(k) { const v = { c: '#aeb6cc', f: '#5a2670' }; cordon(k, [[2.25, -7.4], [2.25, 8.3]], 'velours', v); cordon(k, [[1.5, 9.2], [4.8, 8.5]], 'velours', v); cordon(k, [[-1.5, 9.2], [-6, 7.8]], 'velours', v); },
  volcan(k) { cordon(k, [[2.25, -7.4], [2.25, 8.2]], 'chaine'); cordon(k, [[1.5, 9.2], [4.4, 8.7]], 'chaine'); cordon(k, [[-1.5, 9.2], [-4.6, 8.5]], 'chaine'); },
  abysse(k) { const c = { c: '#d8b070', f: '#c8b890' }; cordon(k, [[2.25, -7.2], [2.25, 8.2]], 'corde', c); cordon(k, [[1.5, 9.2], [4.4, 8.6]], 'corde', c); cordon(k, [[-1.5, 9.2], [-4.6, 8.4]], 'corde', c); },
  bambous(k) { const c = { c: '#5a6a3a', f: '#a8946a' }; cordon(k, [[2.25, -7.2], [2.25, 8.2]], 'corde', c); },
  abbaye(k) { const v = { c: '#c8983c', f: '#24468e' }; cordon(k, [[2.25, -7.4], [2.25, 8.2]], 'velours', v); cordon(k, [[1.5, 9.4], [4.8, 8.4]], 'velours', v); cordon(k, [[-1.5, 9.4], [-4, 8.6]], 'velours', v); },
  pont(k) { const c = { c: '#b02c26', f: '#dca63e' }; cordon(k, [[2.2, -8.6], [2.2, 11.4]], 'corde', c); cordon(k, [[-2.2, -8.6], [-2.2, 10.8]], 'corde', c); },
  patio(k) { const v = { c: '#191a22', f: '#b0202c' }; cordon(k, [[2.25, -7.4], [2.25, 8.2]], 'velours', v); cordon(k, [[1.5, 9.2], [3.6, 8.6]], 'velours', v); cordon(k, [[-1.5, 9.2], [-3, 8.8]], 'velours', v); },
  horloge(k) { const v = { c: '#d8a040', f: '#5a1c2c' }; cordon(k, [[2.25, -7.4], [2.25, 8.2]], 'velours', v); cordon(k, [[1.5, 9.4], [4.4, 8.2]], 'velours', v); cordon(k, [[-1.5, 9.4], [-4, 8.2]], 'velours', v); },
  chapiteau(k) { const v = { f: '#8e2434' }; cordon(k, [[2.25, -7.4], [2.25, 8.2]], 'velours', v); },
};
