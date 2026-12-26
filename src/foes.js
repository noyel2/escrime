// Les adversaires. « look » pilote le modèle 3D, le reste pilote le duel (durées en secondes, probabilités de 0 à 1) :
// strike = temps pour parer, open = temps pour piquer, slip = esquive un balayage, trick = fausse attaque,
// chain = attaque à nouveau après une parade, save = pare une pique au dernier moment, drop = s'ouvre tout seul.
export const FOES = [
  {
    name: 'Gaston', title: 'Le gourmand', tip: "Balaye sa lame, puis pique la cible !",
    win: 'Oh ! Bien joué. On mange ?', lose: 'La prochaine sera la bonne, va.',
    tempo: [0.9, 1.6], wind: 0.7, strike: 1.0, open: 1.6, slip: 0.05, trick: 0, chain: 0, save: 0, drop: 0.4, assist: true,
    look: { w: 1.14, h: 0.98, leg: 0.95, arm: 1.12, head: 1.02, skin: '#f3b196', hair: '#6b3a20', brow: -0.25, moustache: true, color: '#d8452a', shoes: '#f6ecd8' }, light: 0,
  },
  {
    name: 'Philippine', title: "L'échassière", tip: "Elle enchaîne : après une parade, attends-toi à une autre.",
    win: 'Même mes grands bras n’ont pas suffi !', lose: 'Trop loin pour toi, trop près pour moi.',
    tempo: [0.7, 1.4], wind: 0.6, strike: 0.78, open: 1.15, slip: 0.15, trick: 0, chain: 0.4, save: 0.05, drop: 0.25, assist: true,
    look: { w: 0.72, h: 1.16, leg: 1.3, arm: 0.8, head: 0.86, skin: '#e9a988', hair: '#c2471d', brow: 0.2, lashes: true, bun: true, color: '#1f8a78', shoes: '#1f8a78' }, light: 1,
  },
  {
    name: 'Momo', title: 'La puce', tip: "Il fait semblant ! Attends que sa lame brille.",
    win: 'Hé, tu as tout vu venir !', lose: 'Gauche ? Non, droite ! Ha ha !',
    tempo: [0.4, 1], wind: 0.46, strike: 0.66, open: 0.95, slip: 0.25, trick: 0.5, chain: 0.15, save: 0.08, drop: 0.2,
    look: { w: 0.86, h: 0.8, leg: 0.82, arm: 0.88, head: 0.98, skin: '#8d5638', hair: '#231711', brow: 0.05, smile: true, color: '#f0a81e', shoes: '#f0a81e' }, light: 0,
  },
  {
    name: 'Odile', title: 'La forteresse', tip: "Elle ne s'ouvre jamais seule. À toi d'écarter sa lame.",
    win: 'On a franchi mes murs. J’adore.', lose: 'On ne passe pas, mon petit.',
    tempo: [0.9, 1.7], wind: 0.5, strike: 0.58, open: 0.84, slip: 0.3, trick: 0.1, chain: 0.3, save: 0.35, drop: 0,
    look: { w: 1.04, h: 1.06, leg: 1.02, arm: 1, head: 0.95, skin: '#f0b9a2', hair: '#8a8791', brow: 0.15, lashes: true, glasses: true, bun: true, color: '#7a3a8c', shoes: '#3a2a44' }, light: 2,
  },
  {
    name: 'Maître Anselme', title: 'Le vieux renard', tip: "Il sait tout faire. Garde ton calme.",
    win: 'L’élève a dépassé le maître.', lose: 'Encore. Recommence. Toujours.',
    tempo: [0.4, 1.1], wind: 0.4, strike: 0.5, open: 0.74, slip: 0.35, trick: 0.35, chain: 0.45, save: 0.25, drop: 0.08,
    look: { w: 0.88, h: 1.04, leg: 1.08, arm: 0.9, head: 0.96, skin: '#e8b499', hair: '#f1eee8', brow: 0.2, moustache: true, beard: true, color: '#23262e', shoes: '#23262e' }, light: 2,
  },
];
