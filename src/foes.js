// Les adversaires. « look » pilote le modèle 3D, le reste pilote le duel.
export const FOES = [
  {
    name: 'Gaston', title: 'Le gourmand', tip: 'Il attaque tout droit. Pare, puis riposte !',
    win: 'Oh ! Bien joué. On mange ?', lose: 'La prochaine sera la bonne, va.',
    wind: 0.66, counter: 0, parryOn: 0.34, tempo: [1.7, 2.9], trick: 0, parry: 0.1, cover: 0.75, riposte: 0.35, punish: 0.2, bite: 0.85, dist: 2.62, dance: 1.1, speed: 0.75, reach: 2.95, assist: true,
    look: { w: 1.14, h: 0.98, leg: 0.95, arm: 1.12, head: 1.02, skin: '#f3b196', hair: '#6b3a20', brow: -0.25, moustache: true, color: '#d8452a', shoes: '#f6ecd8' }, light: 0,
  },
  {
    name: 'Philippine', title: "L'échassière", tip: 'Bras interminables : bondis en arrière, puis punis-la.',
    win: 'Tu es entré dans ma distance. Bravo.', lose: 'Trop loin pour toi, trop près pour moi.',
    wind: 0.54, counter: 0.1, parryOn: 0.29, tempo: [1.3, 2.3], trick: 0, parry: 0.3, cover: 0.85, riposte: 0.5, punish: 0.5, bite: 0.75, dist: 2.85, dance: 1.5, speed: 0.95, reach: 3.2, assist: true,
    look: { w: 0.72, h: 1.16, leg: 1.3, arm: 0.8, head: 0.86, skin: '#e9a988', hair: '#c2471d', brow: 0.2, lashes: true, bun: true, color: '#1f8a78', shoes: '#1f8a78' }, light: 1,
  },
  {
    name: 'Momo', title: 'La puce', tip: 'Il feinte ! Attends sa vraie attaque avant de parer.',
    win: 'Hé, tu as tout vu venir !', lose: 'Gauche ? Non, droite ! Ha ha !',
    wind: 0.45, counter: 0.15, tempo: [0.9, 1.9], trick: 0.5, parry: 0.28, cover: 0.8, riposte: 0.6, punish: 0.5, bite: 0.65, dist: 2.6, dance: 2.8, speed: 1.35, reach: 2.9,
    look: { w: 0.86, h: 0.8, leg: 0.82, arm: 0.88, head: 0.98, skin: '#8d5638', hair: '#231711', brow: 0.05, smile: true, color: '#f0a81e', shoes: '#f0a81e' }, light: 0,
  },
  {
    name: 'Odile', title: 'La forteresse', tip: 'Elle pare tout. Feinte d’un côté, touche de l’autre.',
    win: 'Une feinte... Quelle insolence. J’adore.', lose: 'On ne passe pas, mon petit.',
    wind: 0.46, counter: 0.3, tempo: [1.6, 2.8], trick: 0.1, parry: 0.85, cover: 0.97, riposte: 0.85, punish: 0.6, bite: 0.88, dist: 2.55, dance: 1, speed: 0.8, reach: 2.95,
    look: { w: 1.04, h: 1.06, leg: 1.02, arm: 1, head: 0.95, skin: '#f0b9a2', hair: '#8a8791', brow: 0.15, lashes: true, glasses: true, bun: true, color: '#7a3a8c', shoes: '#3a2a44' }, light: 2,
  },
  {
    name: 'Maître Anselme', title: 'Le vieux renard', tip: 'Il apprend tes habitudes. Varie tes attaques.',
    win: 'L’élève a dépassé le maître.', lose: 'Encore. Recommence. Toujours.',
    wind: 0.38, counter: 0.42, tempo: [0.9, 2], trick: 0.32, parry: 0.5, cover: 0.94, riposte: 0.85, punish: 0.8, bite: 0.6, dist: 2.68, dance: 1.7, speed: 1.15, reach: 3.0, learns: true,
    look: { w: 0.88, h: 1.04, leg: 1.08, arm: 0.9, head: 0.96, skin: '#e8b499', hair: '#f1eee8', brow: 0.2, moustache: true, beard: true, color: '#23262e', shoes: '#23262e' }, light: 2,
  },
];
