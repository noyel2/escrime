# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Premier à cinq touches.

Tout se pilote d'un pouce, posé n'importe où :

- **Glisser** haut ou bas pour avancer et rompre, à gauche ou à droite pour placer sa lame.
- **Coup sec vers le haut** : la fente. **Coup sec vers le bas** : la retraite.

La parade n'est pas un bouton : il suffit que ta lame soit du côté où la sienne arrive. On touche
quand on est à portée et que la ligne visée est ouverte. L'arbitre raconte chaque phrase d'armes,
revue de profil au ralenti. Au clavier : flèches, Espace pour la fente, Maj pour rompre.

```bash
npm install
npm run dev     # développement
npm test        # règles et équilibrage
npm run build   # dist/index.html, un seul fichier
```

- `src/duel.js` : règles du duel, sans rendu
- `src/foes.js` : caractère, difficulté et allure des adversaires
- `src/audio.js` : sons, entièrement synthétisés
- `src/fencer.js`, `src/world.js` : personnages et décor
- `src/thumb.js` : gestes du pouce
- `src/main.js` : caméra, ralenti, leçon, menus
