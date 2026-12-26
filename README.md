# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Premier à cinq touches.

| Geste | Action |
|---|---|
| Balayer vers le haut | Fente |
| Balayer à gauche ou à droite | Parade de quarte ou de sixte |
| Balayer vers le bas | Bond en arrière |
| Taper à gauche ou à droite | Feinte |
| Glisser et maintenir | Avancer, reculer, choisir le côté visé |

Au clavier : flèches (fente, parades, bond), espace (feinte), W/S (marcher), A/D (viser).

```bash
npm install
npm run dev     # développement
npm test        # règles, gestes, équilibrage
npm run build   # dist/index.html, un seul fichier
```

- `src/duel.js` : règles du duel, sans rendu
- `src/foes.js` : caractère, difficulté et allure des adversaires
- `src/thumb.js` : lecture des gestes
- `src/fencer.js`, `src/world.js` : personnages et décor
- `src/main.js` : caméra, bras du joueur, leçon, menus
