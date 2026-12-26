# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Premier à cinq touches.

Un seul pouce, trois gestes qu'on ne peut pas confondre :

- **Monter, descendre** (doigt posé) : avancer, reculer. Ne frappe jamais.
- **Gauche, droite** : taper la lame adverse, à tout moment, autant qu'on veut. Elle part du côté du
  geste et l'autre côté s'ouvre. Pendant son attaque, cela la dévie.
- **Taper là où l'on veut toucher** : corps, tête, main ou jambe.

Au clavier : flèches et Espace.

```bash
npm install
npm run dev     # développement
npm test        # règles et équilibrage
npm run build   # dist/index.html, un seul fichier
```

- `src/duel.js` : règles du duel, sans rendu
- `src/foes.js` : caractère, difficulté et allure des adversaires
- `src/audio.js` : sons, entièrement synthétisés
- `src/sculpt.js` : sculpture des corps (volumes fondus) et attache au squelette
- `src/fencer.js`, `src/world.js` : personnages animés, piste et studio
- `src/thumb.js` : gestes du pouce
- `src/main.js` : caméra, ralenti, leçon, menus
