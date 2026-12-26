# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Cinq vies pour venir à bout de chacun.

L'épée suit le pouce. Deux gestes suffisent :

1. **Balayer la lame adverse** pour l'écarter, au repos ou quand elle brille.
2. **Toucher la cible dorée** pour piquer, jusqu'à trois fois de suite.

Le combat ne s'arrête jamais. Il y a aussi les rafales (une parade par coup), les lames
bloquées (frotter pour repousser) et l'Assaut, quand la fougue est pleine : on frappe partout.

```bash
npm install
npm run dev     # développement
npm test        # règles et équilibrage
npm run build   # dist/index.html, un seul fichier
```

- `src/duel.js` : règles du duel, sans rendu
- `src/foes.js` : caractère, difficulté et allure des adversaires
- `src/audio.js` : sons et musique, entièrement synthétisés
- `src/fencer.js`, `src/world.js` : personnages et décor
- `src/main.js` : caméra, pouce, bras du joueur, prise en main, menus
