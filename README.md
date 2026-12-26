# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Premier à cinq touches.

Un seul pouce, trois gestes qu'on ne peut pas confondre :

- **Doigt posé qui glisse** : avancer, reculer, et diriger sa lame pour bloquer. Ne frappe jamais.
- **Taper** : attaquer.
- **Balayer la lame adverse** : la chasser pour ouvrir sa garde.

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
