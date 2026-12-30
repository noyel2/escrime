// La boutique. Une épée aide un peu à l'escrime ; une tenue ou un masque, c'est de l'allure : le public paie pour la voir (prime en %).
import { TABARD } from './foes.js';
import { BOSS } from './boss.js';

const du = (id) => { const f = BOSS.find((x) => x.id === id); return { won: id, how: `Bats ${f.name}`, look: f.look }; };

export const QUALITES = [
  ['oeil', 'Œil', 'Tu vois partir ses attaques plus tôt'], ['poigne', 'Poigne', 'Ton fer ébranle le sien'], ['doigte', 'Doigté', 'Tes changements de côté le trompent'],
  ['detente', 'Détente', 'Tes fentes le prennent de vitesse'], ['calme', 'Sang-froid', 'Après ta parade, il reste ouvert'],
];
/** Ce que tes qualités changent : jamais tes gestes, seulement ce que l'adversaire arrive à faire contre toi. */
export function tune(f, q = {}) {
  const n = (k) => Math.min(13, q[k] || 0), dim = (v, k) => v * (1 - k);
  return { ...f, tell: f.tell * (1 + 0.022 * n('oeil')), window: f.window * (1 + 0.006 * n('oeil')), solid: f.solid / (1 + 0.04 * n('poigne')), fer: f.fer.map((v) => dim(v, 0.022 * n('poigne'))), follow: dim(f.follow, 0.03 * n('doigte')), evade: dim(f.evade, 0.02 * n('doigte')),
    guard: dim(f.guard, 0.016 * n('detente')), react: f.react * (1 + 0.03 * n('detente')), recover: f.recover * (1 + 0.02 * n('calme')), punish: dim(f.punish, 0.03 * n('calme')) };
}

export const EPEES = [
  { id: 'club', n: 'Lame de club', p: 0, q: {}, sword: {} },
  { id: 'bronze', n: 'Vieille garde', p: 250, q: { poigne: 1 }, sword: { cup: '#a8763f', grip: '#4a2f1e' } },
  { id: 'azur', n: 'Coup droit', p: 500, q: { detente: 1 }, sword: { cup: '#2f62d8', rim: '#dfe6f2', grip: '#18213c' } },
  { id: 'ajouree', n: 'Dentelle', p: 900, q: { doigte: 2 }, sword: { kind: 'ajouree', cup: '#dfe3ea', grip: '#5a1f28' } },
  { id: 'nuit', n: 'Nuit noire', p: 1500, q: { oeil: 2 }, sword: { cup: '#191b23', blade: '#8f96a6', grip: '#0e0f14', rim: '#c9ccd6' } },
  { id: 'colichemarde', n: 'Colichemarde', p: 2400, q: { doigte: 2, detente: 1 }, sword: { kind: 'quillons', cup: '#c8a45a', grip: '#2f3a5a' } },
  { id: 'rapiere', n: 'Rapière de Tolède', p: 3800, q: { poigne: 2, detente: 2 }, sword: { kind: 'branches', cup: '#b9bec8', grip: '#3a1a16' } },
  { id: 'cygne', n: 'Le Cygne', p: 6000, q: { calme: 3, oeil: 2 }, sword: { kind: 'ajouree', cup: '#fbf7ee', rim: '#e0b452', grip: '#f3ede0' } },
  { id: 'excellence', n: 'Lame des rois', p: 0, won: 'M', how: 'Gagne le Championnat du monde', q: { oeil: 2, poigne: 2, detente: 2 }, sword: { kind: 'branches', cup: '#f2c14a', rim: '#fff1c4', grip: '#1c2038', blade: '#fff3d6' } },
  ...[['sabre', 'Sabre d’abordage', 'pirate', { detente: 3, poigne: 1 }], ['croisee', 'Lame du tournoi', 'chevalier', { poigne: 4, calme: 1 }], ['katana', 'Lame du temple', 'samourai', { oeil: 3, detente: 2 }], ['plasma', 'Fleuret de lumière', 'astronaute', { doigte: 3, oeil: 3 }]].map(([id, n, b, q]) => { const { look, ...x } = du(b); return { id, n, p: 0, q, sword: look.sword, ...x }; }),
];
const BAND = 'c = mix(c, uB, line(u+.035,.009));';
export const TENUES = [
  { id: 'club', n: 'Tenue de club', p: 0, b: 0, dress: { cut: 'flancs' } },
  { id: 'blanche', n: 'La blanche', p: 150, b: 3, dress: { cut: 'uni', sock: '#fbf6ee', band: 'c = mix(c, uA, line(u+.04,.014));' } },
  { id: 'echarpe', n: 'L’écharpe', p: 350, b: 5, dress: { cut: 'diagonale', print: 'uW' } },
  { id: 'chevrons', n: 'Chevrons', p: 550, b: 7, dress: { cut: 'chevrons' } },
  { id: 'manches', n: 'Bicolore', p: 800, b: 9, dress: { cut: 'manches', leg: 'c = mix(c, uB, line(sd,.022)*out1);' } },
  { id: 'eclair', n: 'L’éclair', p: 1100, b: 11, dress: { cut: 'eclair', glove: '#1f2430', shoe: '#1f2430', breeches: '#1f2430' } },
  { id: 'marine', n: 'Officier', p: 1600, b: 14, dress: { cut: 'galon', jacket: '#22305a', sock: '#22305a', shoe: '#1b2440', band: BAND, print: 'uB' }, trim: '#e0b452' },
  { id: 'arlequin', n: 'Arlequin', p: 2300, b: 17, dress: { cut: 'arlequin', band: BAND } },
  { id: 'mousquetaire', n: 'Mousquetaire', p: 3400, b: 21, dress: { ...TABARD, breeches: '#4a3a34', sock: '#f6efe2', shoe: '#3a261c', glove: '#7a4a2c', gaunt: '#7a4a2c' }, trim: '#d8b04a', cape: { kind: 'cape', len: 0.96, wide: 1.02, lining: '#f6efe2', trim: '#d8b04a' } },
  { id: 'nocturne', n: 'Nocturne', p: 5200, b: 26, dress: { cut: 'galon', jacket: '#191a21', breeches: '#191a21', sock: '#191a21', shoe: '#101116', glove: '#101116', band: BAND, print: 'uB' }, trim: '#d8b04a' },
  { id: 'ombre', n: 'L’étoffe de l’Ombre', p: 0, b: 31, dress: { cut: 'galon', jacket: '#12131a', breeches: '#12131a', sock: '#0d0e14', shoe: '#0b0c11', glove: '#0b0c11', gaunt: '#12131a', sole: '#9fb4ff', band: BAND, print: 'uB' }, trim: '#9fb4ff', cape: { kind: 'cape', len: 1.1, wide: 1.04, color: '#0f1017', lining: '#28304e', haillon: 1, folds: 7.5, soft: 0.7 }, ...(({ won, how }) => ({ won, how }))(du('ombre')) },
  (({ look, ...x }) => ({ id: 'champion', n: 'Tenue mondiale', p: 0, b: 33, dress: look.dress, trim: look.trim, ...x }))(du('champion')),
  { id: 'or', n: 'Numéro un', p: 0, won: 'rang1', how: 'Deviens numéro un mondial', b: 35, dress: { cut: 'galon', jacket: '#f3ead4', breeches: '#f3ead4', sock: '#e0b452', shoe: '#f3ead4', sole: '#e0b452', glove: '#e0b452', gaunt: '#e0b452', print: 'uB', band: 'c = mix(c, uW, line(u+.035,.009));' }, trim: '#d89c2a' },
];
export const MASQUES = [
  { id: 'nu', n: 'Treillis', p: 0, b: 0, mask: { motif: 'nu' } },
  { id: 'bandes', n: 'Rayé', p: 150, b: 3, mask: { motif: 'bandes' } },
  { id: 'sabre', n: 'Balafre', p: 300, b: 4, mask: { motif: 'sabre' } },
  { id: 'moustache', n: 'Belle moustache', p: 450, b: 6, mask: { motif: 'moustache', color: '#f6efe2' } },
  { id: 'damier', n: 'Damier', p: 650, b: 7, mask: { motif: 'damier', color: '#f6efe2', mesh: '#2a2d38' } },
  { id: 'losange', n: 'Losange', p: 900, b: 9, mask: { motif: 'losange', mesh: '#3a3f4e' } },
  { id: 'larme', n: 'Pierrot', p: 1300, b: 12, mask: { motif: 'larme', color: '#1a1c26', mesh: '#e9e5db' } },
  { id: 'flamme', n: 'Brasier', p: 1900, b: 15, mask: { motif: 'flamme', color: '#ff7a2a', mesh: '#2a1a1c', shell: '#2a2024' } },
  { id: 'loup', n: 'Carnaval', p: 2700, b: 18, mask: { motif: 'loup', color: '#e8b84a', mesh: '#23263a' } },
  { id: 'crane', n: 'Vanité', p: 3900, b: 22, mask: { motif: 'crane', color: '#15161c', mesh: '#ece6d8', shell: '#22242e', bib: '#22242e' } },
  { id: 'maitre', n: 'Croix du maître', p: 0, won: 'anselme', how: 'Bats Anselme en tournoi', b: 24, mask: { motif: 'croix', color: '#d8a845', mesh: '#23262f', shell: '#20283f', bib: '#20283f' } },
  { id: 'corbeau', n: 'Le Corbeau', p: 0, won: 'corbeau', how: 'Bats Le Corbeau en tournoi', b: 30, mask: { motif: 'corbeau', color: '#c21a32', mesh: '#0e0f14', shell: '#14151b', bib: '#14151b' } },
  (({ look, ...x }) => ({ id: 'champion', n: 'Visière mondiale', p: 0, b: 28, mask: look.mask, ...x }))(du('champion')),
];
/** Les coiffes : les trophées des Légendes, et trois qu'on trouve chez le chapelier. */
export const COIFFES = [
  { id: 'nue', n: 'Sans coiffe', p: 0, b: 0 },
  { id: 'capuche', n: 'Capuche', p: 600, b: 4, hat: { k: 'capuche', c: '#4a4e5c', c2: '#c9ccd6' } },
  { id: 'feutre', n: 'Feutre noir', p: 1400, b: 8, hat: { k: 'feutre', c: '#17181f', c2: '#c9ccd6', c3: '#d3202f', c5: '#d3202f' } },
  { id: 'gibus', n: 'Haut-de-forme', p: 2600, b: 12, hat: { k: 'haut', c: '#1c1d26', c2: '#e0b452', c3: '#e0b452' } },
  ...[['mousquetaire', 'Chapeau à plume', 8], ['pirate', 'Tricorne', 9], ['cowboy', 'Stetson', 9], ['venitienne', 'Coiffe de bal', 11], ['gladiatrice', 'Casque d’arène', 11], ['viking', 'Casque à cornes', 13], ['samourai', 'Kabuto', 13], ['pharaonne', 'Némès', 13], ['chevalier', 'Heaume', 14], ['vampire', 'Chapeau du Comte', 17], ['astronaute', 'Bulle', 17], ['ombre', 'Capuche de l’Ombre', 22], ['isaure', 'Perruque de bal', 14], ['tadeusz', 'Bandeau du maître', 17], ['kai', 'Casquette de Kaï', 12], ['ysolde', 'Couronne d’éclats', 22], ['silas', 'Képi de l’Express', 13], ['neree', 'Couronne d’Ys', 15], ['brunhalde', 'Casque de forge', 18], ['zephyrin', 'Bonnet à grelots', 23], ['oksana', 'Kokochnik de givre', 15], ['hojin', 'Kasa du sage', 24], ['lucrece', 'Croix des marionnettes', 19], ['gaspard', 'Suroît du gardien', 18], ['torvald', 'Toque du trappeur', 15], ['leila', 'Chèche d’indigo', 19], ['aldric', 'Auréole du paladin', 25], ['mei', 'Coiffe du phénix', 20], ['triana', 'Mantille de dentelle', 21], ['manoa', 'Couronne du lagon', 16], ['edmund', 'Haut-de-forme', 23], ['seraphine', 'Capeline des moissons', 20], ['jumelles', 'Shako des hussardes', 18], ['devika', 'Coiffe de Jaipur', 21], ['kassandra', 'Casque corinthien', 22], ['goro', 'Chignon du colosse', 24]].map(([b, n, bonus]) => { const { look, ...x } = du(b); return { id: b, n, p: 0, b: bonus, hat: ['tadeusz', 'brunhalde', 'oksana', 'hojin', 'gaspard', 'torvald', 'jumelles', 'devika'].includes(b) ? { ...look.hat, imberbe: 1 } : look.hat, ...x }; }),
];
export const COULEURS = [['Bleu', '#2563eb', '#142a63'], ['Rouge', '#d3202f', '#5e0f18'], ['Vert', '#159a5b', '#0a4428'], ['Or', '#e6a417', '#4a3410'], ['Violet', '#7c43d0', '#371a66'], ['Rose', '#e84f92', '#6e1a40'], ['Orange', '#ee6a1f', '#6a2a0a'], ['Turquoise', '#12a3a8', '#084a4e'], ['Ardoise', '#4a5670', '#1c2230'], ['Noir', '#1d1f28', '#c9ccd6']];
export const RAYONS = { epees: EPEES, tenues: TENUES, masques: MASQUES, coiffes: COIFFES };
export const item = (rayon, id) => RAYONS[rayon].find((x) => x.id === id) || RAYONS[rayon][0];

/** Quatre silhouettes. Mêmes longueurs de bras et de jambes : l'escrime ne change pas avec elles. */
export const CORPS = [
  { n: 'Athlétique', build: { leg: 0.92, tor: 0.55, sw: 0.194, cw: 0.182, cd: 0.13, ww: 0.146, wd: 0.112, hw: 0.152, hd: 0.125, arm: 0.068, fore: 0.052, thigh: 0.094, calf: 0.061, neck: 0.06, head: 1, jaw: 0.083 } },
  { n: 'Élancée', femme: true, build: { leg: 0.92, tor: 0.55, sw: 0.178, cw: 0.16, cd: 0.118, ww: 0.126, wd: 0.1, hw: 0.158, hd: 0.128, arm: 0.058, fore: 0.046, thigh: 0.092, calf: 0.057, neck: 0.049, head: 0.98, jaw: 0.076 } },
  { n: 'Robuste', build: { leg: 0.92, tor: 0.55, sw: 0.214, cw: 0.206, cd: 0.15, ww: 0.184, wd: 0.146, hw: 0.178, hd: 0.146, arm: 0.078, fore: 0.058, thigh: 0.106, calf: 0.068, neck: 0.07, head: 1.03, jaw: 0.092 } },
  { n: 'Puissante', femme: true, build: { leg: 0.92, tor: 0.55, sw: 0.188, cw: 0.176, cd: 0.13, ww: 0.15, wd: 0.12, hw: 0.184, hd: 0.15, arm: 0.066, fore: 0.05, thigh: 0.106, calf: 0.065, neck: 0.053, head: 1, jaw: 0.08 } },
];
export const PEAUX = ['#f6cdb0', '#efb493', '#dba07a', '#c48660', '#a56b45', '#824d2f', '#5f3824'];
export const CHEVEUX = [['Court', 'court'], ['Mèche', 'meche'], ['Arrière', 'arriere'], ['Boucles', 'boucles'], ['Carré', 'carre'], ['Queue', 'queue']];
export const TEINTES = ['#17131a', '#4a2c1c', '#8a5a30', '#d3a24a', '#b5491f', '#9a9aa2', '#c23a6a', '#3a78d0'];

/** Le modèle de ton escrimeur, d'après ce qu'il porte. */
export function lookOf(c) {
  const t = item('tenues', c.eq.tenues), m = item('masques', c.eq.masques), e = item('epees', c.eq.epees), h = item('coiffes', c.eq.coiffes), [, color, dark] = COULEURS[c.eq.couleur] || COULEURS[0], b = CORPS[c.corps] || CORPS[0];
  return { build: b.build, femme: b.femme, skin: PEAUX[c.peau] || PEAUX[1], hair: TEINTES[c.teinte] || TEINTES[1], style: c.coiffe || 'meche', brow: 1.05, color, trim: t.trim || dark, eye: '#5a3a22', back: 'FRA', mask: m.mask, dress: { sole: color, ...t.dress }, sword: e.sword, ...(h.hat && { hat: h.hat }), ...(t.cape && { etoffes: [{ color, ...t.cape }] }) };
}
