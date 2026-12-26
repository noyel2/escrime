// Le tournoi. « look » pilote le modèle 3D, le reste pilote l'assaut :
// tell = durée de préparation visible, react / track = retard et constance à suivre ta lame, hand = vitesse de la main,
// evade = esquive ton balayage, counter = contre-riposte, reflex = parade de dernière seconde, change = dégagement, dist = marge gardée, nerve = attaque si tu avances,
// punish = profite d'une fente trop courte, recover = temps à découvert après une attaque manquée.
export const FOES = [
  {
    name: 'Gaston', round: 'Poule', style: 'Puissant, mais prévisible', tip: 'Il montre longtemps d’où il attaque. Écarte sa lame, puis tape.',
    win: 'Bien vu. Tu as pris ton temps.', lose: 'Regarde ma lame, pas mon masque.', assist: true,
    tell: 0.62, reach: 2.4, speed: 0.95, dist: 0.18, dance: 1.1, tempo: [1.30, 2.30], react: 0.5, track: 0.3, hand: 5, evade: 0.05, counter: 0, reflex: 0.12, riposte: 0.4, change: 0, nerve: 0.2, punish: 0.25, recover: 0.95,
    look: { build: { leg: 0.86, tor: 0.57, sw: 0.232, cw: 0.232, cd: 0.17, ww: 0.198, wd: 0.162, hw: 0.178, hd: 0.15, arm: 0.082, fore: 0.064, thigh: 0.106, calf: 0.073, neck: 0.08, pec: 0.075, head: 1.02, jaw: 0.1 }, skin: '#f0b090', hair: '#5a2f1a', style: 'court', moustache: true, brow: 1.3, color: '#e23d28', trim: '#7d1712', eye: '#4a7a9a' }, light: '#f4694c',
  },
  {
    name: 'Philippine', round: 'Huitième de finale', style: 'Une allonge immense', tip: 'Elle touche de loin. Recule au bon moment, puis punis-la.',
    win: 'Tu es entré dans ma distance.', lose: 'Tu étais à portée depuis longtemps.', assist: true,
    tell: 0.5, reach: 2.68, speed: 1.1, dist: 0.2, dance: 1.4, tempo: [1.08, 2.02], react: 0.42, track: 0.5, hand: 6, evade: 0.4, counter: 0.15, reflex: 0.15, riposte: 0.5, change: 0.1, nerve: 0.5, punish: 0.45, recover: 0.95,
    look: { build: { leg: 1.0, tor: 0.53, sw: 0.16, cw: 0.15, cd: 0.112, ww: 0.112, wd: 0.09, hw: 0.146, hd: 0.115, arm: 0.049, fore: 0.042, thigh: 0.084, calf: 0.054, neck: 0.046, pec: 0.05, head: 0.92, jaw: 0.074 }, skin: '#f2b79a', hair: '#c4501f', style: 'queue', femme: true, brow: 0.75, color: '#0d9c86', trim: '#075a50', eye: '#3a7d52' }, light: '#1fae9b',
  },
  {
    name: 'Momo', round: 'Quart de finale', style: 'Vif et rusé', tip: 'Il esquive ta lame. Enchaîne gauche, droite.',
    win: 'Tu as attendu. C’est rare.', lose: 'Tu pars toujours trop tôt.',
    tell: 0.44, reach: 2.35, speed: 1.45, dist: 0.24, dance: 2.2, tempo: [0.79, 1.58], react: 0.28, track: 0.65, hand: 8, evade: 0.52, counter: 0.35, reflex: 0.2, riposte: 0.6, change: 0.55, nerve: 0.8, punish: 0.5, recover: 0.7,
    look: { build: { leg: 0.85, tor: 0.51, sw: 0.196, cw: 0.186, cd: 0.132, ww: 0.14, wd: 0.108, hw: 0.148, hd: 0.125, arm: 0.069, fore: 0.055, thigh: 0.097, calf: 0.066, neck: 0.063, pec: 0.062, head: 0.97, jaw: 0.086 }, skin: '#8d5433', hair: '#231712', style: 'boucles', brow: 1, color: '#f0a412', trim: '#2b2b38', eye: '#3a2214' }, light: '#f7b733',
  },
  {
    name: 'Odile', round: 'Demi-finale', style: 'Une défense de fer', tip: 'Elle se remet vite. Écarte sa lame et tape aussitôt.',
    win: 'Une vraie feinte. Enfin.', lose: 'Je savais où tu allais.',
    tell: 0.39, reach: 2.42, speed: 1.1, dist: 0.12, dance: 1, tempo: [1.58, 2.74], react: 0.24, track: 0.97, hand: 11, evade: 0.55, counter: 0.5, reflex: 0.42, riposte: 0.9, change: 0.2, nerve: 0.4, punish: 0.7, recover: 0.7,
    look: { build: { leg: 0.91, tor: 0.53, sw: 0.184, cw: 0.174, cd: 0.13, ww: 0.138, wd: 0.112, hw: 0.17, hd: 0.14, arm: 0.06, fore: 0.049, thigh: 0.102, calf: 0.066, neck: 0.052, pec: 0.058, head: 0.95, jaw: 0.08 }, skin: '#e9ab8d', hair: '#2f3040', style: 'carre', femme: true, brow: 0.85, color: '#8447c6', trim: '#3f1d6b', eye: '#5b4a8a' }, light: '#9b6be0',
  },
  {
    name: 'Anselme', round: 'Finale', style: 'Maître d’armes', tip: 'Il n’a pas de défaut. Crée-lui-en un.',
    win: 'Il n’y a plus rien à t’apprendre.', lose: 'Patience. L’escrime est une conversation.',
    tell: 0.33, reach: 2.45, speed: 1.4, dist: 0.18, dance: 1.6, tempo: [0.94, 2.02], react: 0.2, track: 0.94, hand: 12, evade: 0.6, counter: 0.6, reflex: 0.5, riposte: 0.9, change: 0.42, nerve: 1.2, punish: 0.8, recover: 0.6,
    look: { build: { leg: 0.97, tor: 0.57, sw: 0.208, cw: 0.19, cd: 0.13, ww: 0.144, wd: 0.112, hw: 0.15, hd: 0.122, arm: 0.06, fore: 0.05, thigh: 0.086, calf: 0.058, neck: 0.058, pec: 0.055, head: 0.97, jaw: 0.084 }, skin: '#e2a585', hair: '#eeeae2', style: 'arriere', barbe: true, moustache: true, brow: 1.2, color: '#20283f', trim: '#c79a3b', eye: '#56788a' }, light: '#3d5a94',
  },
];
