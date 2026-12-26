// Le tournoi. « look » pilote le modèle 3D, le reste pilote l'assaut :
// tell = durée de préparation visible, react / track = retard et constance à suivre ta lame, hand = vitesse de la main,
// counter = contre-riposte, reflex = parade de dernière seconde, change = dégagement, dist = marge gardée, nerve = attaque si tu avances,
// punish = profite d'une fente trop courte, recover = temps à découvert après une attaque manquée.
export const FOES = [
  {
    name: 'Gaston', round: 'Poule', style: 'Puissant, mais prévisible', tip: 'Il montre longtemps où il va. Ferme cette ligne, puis riposte.',
    win: 'Bien vu. Tu as pris ton temps.', lose: 'Regarde ma lame, pas mon masque.', assist: true,
    tell: 0.62, reach: 2.4, speed: 0.95, dist: 0.18, dance: 1.1, tempo: [1.8, 3.2], react: 0.5, track: 0.3, hand: 5, counter: 0, reflex: 0.05, riposte: 0.4, change: 0, nerve: 0.2, punish: 0.25, recover: 0.95,
    look: { w: 1.0, h: 1.12, leg: 1.22, arm: 1.02, head: 0.66, skin: '#eab094', hair: '#54301d', brow: 0.12, moustache: true, color: '#c23a26', shoes: '#e9e4da' }, light: '#c23a26',
  },
  {
    name: 'Philippine', round: 'Huitième de finale', style: 'Une allonge immense', tip: 'Elle touche de loin. Romps au bon moment : elle reste fendue.',
    win: 'Tu es entré dans ma distance.', lose: 'Tu étais à portée depuis longtemps.', assist: true,
    tell: 0.5, reach: 2.68, speed: 1.1, dist: 0.2, dance: 1.4, tempo: [1.5, 2.8], react: 0.42, track: 0.5, hand: 6, counter: 0.1, reflex: 0.1, riposte: 0.5, change: 0.1, nerve: 0.5, punish: 0.45, recover: 0.95,
    look: { w: 0.74, h: 1.24, leg: 1.48, arm: 0.8, head: 0.59, skin: '#e3a487', hair: '#a53d1a', brow: 0.15, lashes: true, bun: true, color: '#1f8a78', shoes: '#e9e4da' }, light: '#1f8a78',
  },
  {
    name: 'Momo', round: 'Quart de finale', style: 'Vif, change de ligne', tip: 'Ne pare pas trop tôt : il passe sous ta lame.',
    win: 'Tu as attendu. C’est rare.', lose: 'Tu pars toujours trop tôt.',
    tell: 0.44, reach: 2.35, speed: 1.45, dist: 0.24, dance: 2.2, tempo: [1.1, 2.2], react: 0.34, track: 0.65, hand: 8, counter: 0.18, reflex: 0.15, riposte: 0.6, change: 0.55, nerve: 0.8, punish: 0.5, recover: 0.7,
    look: { w: 0.8, h: 1.0, leg: 1.16, arm: 0.84, head: 0.64, skin: '#7f4c31', hair: '#1d1410', brow: 0.1, color: '#d99a1c', shoes: '#e9e4da' }, light: '#d99a1c',
  },
  {
    name: 'Odile', round: 'Demi-finale', style: 'Une défense de fer', tip: 'Elle suit ta lame. Montre un côté, attaque de l’autre.',
    win: 'Une vraie feinte. Enfin.', lose: 'Je savais où tu allais.',
    tell: 0.39, reach: 2.42, speed: 1.1, dist: 0.12, dance: 1, tempo: [2.2, 3.8], react: 0.24, track: 0.97, hand: 11, counter: 0.4, reflex: 0.42, riposte: 0.9, change: 0.2, nerve: 0.4, punish: 0.7, recover: 0.7,
    look: { w: 0.88, h: 1.14, leg: 1.3, arm: 0.92, head: 0.62, skin: '#e6b09a', hair: '#8a8791', brow: 0.15, lashes: true, glasses: true, bun: true, color: '#7a3a8c', shoes: '#e9e4da' }, light: '#7a4a9c',
  },
  {
    name: 'Anselme', round: 'Finale', style: 'Maître d’armes', tip: 'Il n’a pas de défaut. Crée-lui-en un.',
    win: 'Il n’y a plus rien à t’apprendre.', lose: 'Patience. L’escrime est une conversation.',
    tell: 0.33, reach: 2.45, speed: 1.4, dist: 0.18, dance: 1.6, tempo: [1.3, 2.8], react: 0.2, track: 0.94, hand: 12, counter: 0.5, reflex: 0.5, riposte: 0.9, change: 0.42, nerve: 1.2, punish: 0.8, recover: 0.6,
    look: { w: 0.84, h: 1.16, leg: 1.34, arm: 0.88, head: 0.62, skin: '#dfa98d', hair: '#ece8df', brow: 0.2, moustache: true, beard: true, color: '#23262e', shoes: '#23262e' }, light: '#d8d2c4',
  },
];
