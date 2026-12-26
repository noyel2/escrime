// Le tournoi. « look » pilote le modèle 3D, le reste pilote l'assaut :
// guard = ferme la ligne sur ton attaque, follow = suit ton changement de côté, counter = pare ta riposte, slip = rompt d'un bond, stop = se laisse prendre en préparation,
// window = secondes réelles laissées par le ralenti, tell = préparation, trick = feinte, chain = enchaîne, fleche = attaque de loin, evade = dérobe quand tu bats,
// force = corps à corps, solid = tenue de la garde, dance / bounce = rythme des déplacements, tempo = pause entre deux initiatives.
export const FOES = [
  {
    name: 'Gaston', round: 'Poule', style: 'Puissant, mais prévisible', tip: 'Il attaque droit devant. Pare, puis tape.',
    win: 'Bien vu. Tu as pris ton temps.', lose: 'Regarde ma lame, pas mon masque.', assist: true,
    guard: 0.5, counter: 0.2, follow: 0.05, slip: 0.04, stop: 0.9, window: 0.95, tell: 0.42, trick: 0, chain: 0.2, fleche: 0, evade: 0.03, riposte: 0.55, nerve: 0.1, punish: 0.25, force: 0.55, solid: 1, recover: 1, react: 0.5, hand: 6, reach: 2.4, speed: 1.1, dist: 0.3, dance: 0.8, tempo: [0.9, 1.8], assist: true, bounce: 0.7,
    look: { build: { leg: 0.86, tor: 0.57, sw: 0.232, cw: 0.232, cd: 0.17, ww: 0.198, wd: 0.162, hw: 0.178, hd: 0.15, arm: 0.082, fore: 0.064, thigh: 0.106, calf: 0.073, neck: 0.08, pec: 0.075, head: 1.02, jaw: 0.1 }, skin: '#f0b090', hair: '#5a2f1a', style: 'court', moustache: true, brow: 1.3, color: '#e23d28', trim: '#7d1712', eye: '#4a7a9a' }, light: '#f4694c',
  },
  {
    name: 'Philippine', round: 'Huitième de finale', style: 'Une allonge immense', tip: 'Elle part de très loin. Pare sa flèche, ne recule pas.',
    win: 'Tu es entré dans ma distance.', lose: 'Tu étais à portée depuis longtemps.', assist: true,
    guard: 0.66, counter: 0.42, follow: 0.3, slip: 0.16, stop: 0.6, window: 0.74, tell: 0.36, trick: 0.12, chain: 0.38, fleche: 0.35, evade: 0.18, riposte: 0.7, nerve: 0.3, punish: 0.45, force: 0.6, solid: 1.15, recover: 0.95, react: 0.42, hand: 7, reach: 2.6, speed: 1.3, dist: 0.32, dance: 1, tempo: [0.75, 1.6], bounce: 1,
    look: { build: { leg: 1.0, tor: 0.53, sw: 0.16, cw: 0.15, cd: 0.112, ww: 0.112, wd: 0.09, hw: 0.146, hd: 0.115, arm: 0.049, fore: 0.042, thigh: 0.084, calf: 0.054, neck: 0.046, pec: 0.05, head: 0.92, jaw: 0.074 }, skin: '#f2b79a', hair: '#c4501f', style: 'queue', femme: true, brow: 0.75, color: '#0d9c86', trim: '#075a50', eye: '#3a7d52' }, light: '#1fae9b',
  },
  {
    name: 'Momo', round: 'Quart de finale', style: 'Vif et rusé', tip: 'Il feinte. Flèche creuse : attends qu’il change de côté.',
    win: 'Tu as attendu. C’est rare.', lose: 'Tu pars toujours trop tôt.',
    guard: 0.78, counter: 0.55, follow: 0.45, slip: 0.22, stop: 0.45, window: 0.7, tell: 0.3, trick: 0.38, chain: 0.6, fleche: 0.12, evade: 0.24, riposte: 0.8, nerve: 0.55, punish: 0.55, force: 0.7, solid: 1.25, recover: 0.85, react: 0.3, hand: 9, reach: 2.38, speed: 1.6, dist: 0.3, dance: 1.4, tempo: [0.5, 1.2], bounce: 1.35,
    look: { build: { leg: 0.85, tor: 0.51, sw: 0.196, cw: 0.186, cd: 0.132, ww: 0.14, wd: 0.108, hw: 0.148, hd: 0.125, arm: 0.069, fore: 0.055, thigh: 0.097, calf: 0.066, neck: 0.063, pec: 0.062, head: 0.97, jaw: 0.086 }, skin: '#8d5433', hair: '#231712', style: 'boucles', brow: 1, color: '#f0a412', trim: '#2b2b38', eye: '#3a2214' }, light: '#f7b733',
  },
  {
    name: 'Odile', round: 'Demi-finale', style: 'Une défense de fer', tip: 'Elle pare presque tout. Quand elle ferme, passe de l’autre côté.',
    win: 'Une vraie feinte. Enfin.', lose: 'Je savais où tu allais.',
    guard: 0.92, counter: 0.72, follow: 0.6, slip: 0.1, stop: 0.3, window: 0.66, tell: 0.3, trick: 0.18, chain: 0.55, fleche: 0.06, evade: 0.26, riposte: 0.95, nerve: 0.45, punish: 0.7, force: 0.95, solid: 1.6, recover: 0.8, react: 0.25, hand: 11, reach: 2.42, speed: 1.3, dist: 0.24, dance: 0.8, tempo: [0.75, 1.5], bounce: 0.6,
    look: { build: { leg: 0.91, tor: 0.53, sw: 0.184, cw: 0.174, cd: 0.13, ww: 0.138, wd: 0.112, hw: 0.17, hd: 0.14, arm: 0.06, fore: 0.049, thigh: 0.102, calf: 0.066, neck: 0.052, pec: 0.058, head: 0.95, jaw: 0.08 }, skin: '#e9ab8d', hair: '#2f3040', style: 'carre', femme: true, brow: 0.85, color: '#8447c6', trim: '#3f1d6b', eye: '#5b4a8a' }, light: '#9b6be0',
  },
  {
    name: 'Anselme', round: 'Finale', style: 'Maître d’armes', tip: 'Il enchaîne. Une parade parfaite l’arrête net.',
    win: 'Il n’y a plus rien à t’apprendre.', lose: 'Patience. L’escrime est une conversation.',
    guard: 0.94, counter: 0.75, follow: 0.7, slip: 0.2, stop: 0.2, window: 0.56, tell: 0.26, trick: 0.36, chain: 0.74, fleche: 0.25, evade: 0.34, riposte: 0.95, nerve: 0.75, punish: 0.8, force: 0.9, solid: 1.7, recover: 0.75, react: 0.2, hand: 12, reach: 2.45, speed: 1.6, dist: 0.28, dance: 1.1, tempo: [0.45, 1.15], bounce: 0.9,
    look: { build: { leg: 0.97, tor: 0.57, sw: 0.208, cw: 0.19, cd: 0.13, ww: 0.144, wd: 0.112, hw: 0.15, hd: 0.122, arm: 0.06, fore: 0.05, thigh: 0.086, calf: 0.058, neck: 0.058, pec: 0.055, head: 0.97, jaw: 0.084 }, skin: '#e2a585', hair: '#eeeae2', style: 'arriere', barbe: true, moustache: true, brow: 1.2, color: '#20283f', trim: '#c79a3b', eye: '#56788a' }, light: '#3d5a94',
  },
];
