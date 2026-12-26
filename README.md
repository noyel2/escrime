# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Premier à cinq touches.

Un seul pouce, le contexte fait le reste :

- **Monter, descendre** (doigt posé) : avancer, reculer. Ne frappe jamais.
- **Coup sec vers le haut ou le bas** : bond avant, bond arrière.
- **Taper n'importe où** : attaquer. Fente, riposte, contre-attaque ou attaque bondie selon le moment.
- **Glisser à gauche ou à droite** : parer son attaque, battre sa lame, ou passer de l'autre côté en pleine
  fente quand il ferme la ligne.

Le jeu file, et le temps s'étire quand un geste est attendu : une flèche dit de quel côté glisser. Parer au
dernier moment (flèche dorée) donne une parade parfaite. Flèche creuse : c'est une feinte, attends. La jauge
sous son nom est sa garde ; vide, il perd l'équilibre. Collé à lui, c'est le corps à corps : alterne vite.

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
