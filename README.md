# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Premier à cinq touches.

Deux gestes suffisent :

- **Taper n'importe où** : attaquer. Le tireur va chercher la distance tout seul.
- **Glisser dans le sens de la flèche** : parer son attaque, ou passer de l'autre côté quand il bloque.

Le temps s'étire quand un geste est attendu. Les trois premières touches montrent les gestes, sans leçon à part.

Pour aller plus loin : monter ou descendre le pouce pour avancer ou reculer, coup sec pour bondir en avant ou
esquiver en arrière, glisser hors attaque pour battre sa lame et user sa garde (la jauge sous son nom), parer au
dernier moment (flèche dorée) pour une parade parfaite. Une feinte ne montre pas de flèche : attends-la.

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
