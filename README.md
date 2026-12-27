# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, Premier à cinq touches.

Ton pouce place ton épée :

- **Glisser à gauche ou à droite** : la lame s'y cale et y reste, même doigt levé. C'est ce qui pare, bat sa lame, ou
  passe dessous en pleine attaque.
- **Rester appuyé sur sa lame** : les fers se lient. Pousse pour ouvrir sa garde ; quand il pousse de tout son poids, file
  de l'autre côté et il part dans le vide.
- **Taper n'importe où** : attaquer. Le tireur va chercher la distance tout seul.
- **Doigt sur le côté, monter ou descendre** : la lame monte ou descend aussi. La tape part à cette hauteur : masque, corps, jambe.
- **Partir vers le haut ou le bas** : avancer, reculer. D'un coup sec : bondir. Le premier geste choisit entre l'épée et
  les jambes, les deux ne se mélangent pas.

Aucune flèche, aucune consigne : tout se lit sur les lames et sur les corps. Une lame basse, c'est une ouverture ; un bras
fatigué tombe, une parade réussie le remonte. Il attaque du côté que la tienne laisse ouvert ; pousse-la
vers la sienne pour l'écarter, puis tape.

Tout va à vitesse réelle, sauf un ralenti rare et franc : l'image perd ses couleurs entre deux bandes noires quand sa pointe
part, et ton premier geste relance le temps.

Rien n'est joué d'avance. Les deux épées sont simulées 540 fois par seconde : elles se heurtent, glissent, s'écartent
selon la vitesse, le bras de levier et la poigne, et ne se traversent jamais. Une touche n'existe que si la pointe
arrive sur le corps, droite et appuyée. La lame affichée est la lame simulée.

## Autour du duel

- **Carrière** : cent tireurs au classement mondial, des saisons de huit semaines, des tournois à élimination directe.
  Une défaite par tournoi se rattrape au repêchage. Un rival se retrouve, un défi pimente chaque assaut.
- **Partie rapide** : une salle, un tireur, un adversaire. Battre une tête connue en carrière permet de l'incarner.
- **Boutique** : épées, tenues, masques, coiffes, couleurs. Les épées donnent des qualités, les tenues et les masques rapportent des écus.
- **Escrimeur** : cinq qualités à monter, et une médaille par façon de toucher (bronze, argent, or).
- **Légendes** : treize boss, chacun dans son monde avec son public : mousquetaire, pirate, hors-la-loi, reine du carnaval,
  gladiatrice, viking, samouraï, pharaonne, chevalier, vampire, androïde, champion du monde et L'Ombre. Chacun a sa manière de se battre ; le vaincre
  donne son trophée, et permet de l'incarner chez lui en partie rapide.
- **Cinq salles** : salle d'armes, château, opéra, verrière, grande arène.

La carrière ne touche jamais aux règles : sans qualité, le duel est exactement le même.

Au clavier : flèches et Espace.

```bash
npm install
npm run dev     # développement
npm test        # règles et équilibrage
npm run build   # dist/index.html, un seul fichier

# après avoir changé une épée, une tenue ou un masque (Playwright requis)
npx vite build --mode vignettes --outDir /tmp/v && node tools/vignettes.cjs /tmp/v
```

- `src/duel.js` : règles du duel, sans rendu
- `src/steel.js` : physique des épées (chocs, levier, flexion, pointe sur le corps)
- `src/foes.js` : caractère, difficulté et allure des adversaires
- `src/career.js` : carrière, classement, tournois, gains (sans rendu)
- `src/gear.js` : qualités, épées, tenues, masques
- `src/ui.js` : menus. Ils disent ce qu'ils veulent voir ; la 3D suit quand elle est prête, un clic n'attend jamais
- `src/forge.js`, `src/atelier.js` : les corps sont sculptés sur d'autres cœurs, puis gardés sur le téléphone
- `src/thumbs.js`, `tools/vignettes.cjs` : photographient les articles de la boutique dans `src/vignettes.webp`
- `src/halls.js`, `src/arena.js` : les cinq salles
- `src/audio.js` : sons, entièrement synthétisés
- `src/sculpt.js` : sculpture des corps (volumes fondus) et attache au squelette
- `src/fencer.js`, `src/world.js` : personnages animés, piste et lumière
- `src/thumb.js` : gestes du pouce
- `src/main.js` : caméra, ralenti, déroulé
