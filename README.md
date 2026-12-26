# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, face à cinq adversaires. Premier à cinq touches.

Ton épée suit ton pouce :

- **Glisser à gauche ou à droite** : la lame va là, aussi loin et aussi vite que le doigt. C'est ce qui pare, bat sa
  lame, ou passe dessous en pleine attaque.
- **Taper n'importe où** : attaquer. Le tireur va chercher la distance tout seul.
- **Monter ou descendre** : avancer, reculer. D'un coup sec : bondir.

Aucune flèche, aucune consigne : tout se lit sur les lames. Il attaque du côté que la tienne laisse ouvert ; pousse-la
vers la sienne pour l'écarter, puis tape.

Rien n'est joué d'avance. Les deux épées sont simulées 540 fois par seconde : elles se heurtent, glissent, s'écartent
selon la vitesse, le bras de levier et la poigne, et ne se traversent jamais. Une touche n'existe que si la pointe
arrive sur le corps, droite et appuyée. La lame affichée est la lame simulée.

Au clavier : flèches et Espace.

```bash
npm install
npm run dev     # développement
npm test        # règles et équilibrage
npm run build   # dist/index.html, un seul fichier
```

- `src/duel.js` : règles du duel, sans rendu
- `src/steel.js` : physique des épées (chocs, levier, flexion, pointe sur le corps)
- `src/foes.js` : caractère, difficulté et allure des adversaires
- `src/audio.js` : sons, entièrement synthétisés
- `src/sculpt.js` : sculpture des corps (volumes fondus) et attache au squelette
- `src/fencer.js`, `src/world.js` : personnages animés, piste et studio
- `src/thumb.js` : gestes du pouce
- `src/main.js` : caméra, ralenti, menus
