# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, Premier à cinq touches.

Une seule règle, la même pour les deux tireurs : **lame devant lame, c'est paré ; lame ailleurs, ça touche.** Rien n'est tiré au sort.

- **Glisser à gauche ou à droite** pose ta lame de ce côté, et elle y reste. Devant la sienne quand il attaque : parade, et il est ouvert.
- **Taper** n'importe où attaque droit devant ta lame. Si la sienne n'y est pas, tu touches.
- **Glisser pendant ton attaque**, une fois sa parade partie : ta lame passe sous la sienne et ressort de l'autre côté (le dégagement).
- **Tirer vers le bas** quand il attaque : tu recules, il finit dans le vide, il est ouvert.

Lui aussi suit cette règle. Il attaque le côté que ta lame ne garde pas. Sa garde suit la tienne, avec le retard de ses réflexes : c'est ce retard qu'on exploite. S'il voit ta lame l'attendre trop tôt, il peut changer de côté ; au dernier moment, il ne peut plus. Un bon tireur retient tes derniers coups (« Il attend… », sous son nom) : il faut varier. Attaquer dans son attaque se paie. Agiter la lame la fait trembler : elle ne tient plus rien, le temps de se poser.

Tout va à vitesse réelle, dans un seul cadre : ta lame est verte, la sienne rouge. Un trait blanc montre où aller, un petit point s'allume quand taper touche : il ne ment jamais. Les deux s'enlèvent dans les réglages. La première fois, le temps attend ton doigt ; « Revoir les gestes », dans la pause, les remontre. Partir du doigt vers le haut ou le bas fait marcher.

Quand tu marques, les lampes du lieu et les bords de la piste passent au vert ; quand c'est lui, au rouge. La lumière est dans le décor : rien n'est peint sur l'écran. On ne vise pas : ton tireur choisit lui-même où piquer, au corps surtout.

Le jeu suit ta forme (de -5 à 20) : gagner largement le durcit, perdre le détend. Glisser au hasard et taper en boucle ne gagne pas (`test/duel.test.js` le vérifie avec des joueurs simulés).

Les deux épées sont simulées 540 fois par seconde : elles se heurtent, glissent, s'écartent selon la vitesse et le bras de levier, et ne se traversent jamais.

## Autour du duel

- **Carrière** : cent tireurs au classement mondial, des saisons de huit semaines, des tournois à élimination directe.
  Une défaite par tournoi se rattrape au repêchage. Un rival se retrouve, un défi pimente chaque assaut.
- **Partie rapide** : une salle, un tireur, un adversaire. Battre une tête connue en carrière permet de l'incarner.
- **Boutique** : épées, tenues, masques, coiffes, couleurs. Les épées donnent des qualités, les tenues et les masques rapportent des écus.
- **Escrimeur** : cinq qualités à monter, et une médaille par façon de toucher (bronze, argent, or).
- **Légendes** : trente-sept boss, chacun dans son monde avec son public : mousquetaire, pirate, hors-la-loi, reine du carnaval,
  gladiatrice, viking, samouraï, pharaonne, chevalier, vampire, androïde, L'Ombre, le champion du monde, la duelliste masquée,
  le maître aveugle, le tireur des rues, la baronne aux miroirs, le chef de train, le prince englouti,
  la forgeronne, l'acrobate, la patineuse, le maître de la pluie, la marionnettiste, le gardien de phare,
  puis quatre qui ne tiennent pas une épée : le bûcheron et sa hache, la cavalière et son sabre courbe, le paladin et son espadon, la gardienne et sa lance ;
  la duelliste qui frappe en rafale de ses deux mains, rapière et dague, le danseur de feu et son bâton, le gentleman à la canne-épée, la moissonneuse et sa faux ;
  enfin les jumelles qui se relaient, la dompteuse, son fouet et son poignard, l'hoplite et son bouclier, le colosse et sa massue. Chacun a sa manière de se battre ; le vaincre
  donne son trophée, et permet de l'incarner chez lui en partie rapide.
- **Cinq salles** : salle d'armes, château, opéra, verrière, grande arène.

La carrière ne touche jamais aux règles : sans qualité, le duel est exactement le même.

Au clavier : flèches et Espace.

```bash
npm install
npm run dev     # développement
npm test        # règles et équilibrage
npm run build   # dist/index.html, et les affiches des Légendes à côté (dist/affiches)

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
- `src/affine.js` : l'allègement. Faces de décor jamais visibles retirées, ombres en silhouettes simplifiées, public sans détails plus fins qu'un pixel. Si la caméra va ailleurs, élargir `VUES`
- `src/thumbs.js`, `tools/vignettes.cjs` : photographient les articles de la boutique dans `src/vignettes.webp`
- `src/halls.js`, `src/arena.js` : les cinq salles
- `src/audio.js` : sons, entièrement synthétisés
- `src/sculpt.js` : sculpture des corps (volumes fondus) et attache au squelette
- `src/fencer.js`, `src/world.js` : personnages animés, piste et lumière
- `src/thumb.js` : gestes du pouce
- `src/main.js` : caméra, aides, déroulé
