# Touché !

Jeu d'escrime mobile en 3D, jouable au pouce, Premier à cinq touches.

Une règle : lire les lames. Glisser au hasard et taper en boucle ne gagne contre personne (`test/duel.test.js` le vérifie).

- **Sa lame arrive : glisse vers elle.** Le temps ralentit : ta lame est verte, la sienne est rouge, un trait va de l'une à l'autre.
- **Tu tapes de loin : il pare.** Le temps ralentit, sa lame ferme un côté : glisse de l'autre, et tu passes. Vers sa lame, il te chasse et riposte.
- **Il charge de loin : tire vers le bas.** Tu recules, il finit dans le vide. Parer marche aussi.
- **Un petit point s'allume sur lui : tape,** n'importe où. Après ta parade, ton esquive, ou quand il baisse sa lame. La touche part d'un seul élan.

Quand tu marques, les lampes du lieu et les bords de la piste passent au vert ; quand c'est lui, au rouge. La lumière est dans le décor : rien n'est peint sur l'écran.

Plus il est fort, moins il laisse de temps : une parade vive l'ouvre, une parade tardive te sauve sans plus, et il change de côté si tu te couvres trop tôt. Les maîtres enchaînent : seule la dernière parade les ouvre. Un seul geste compte par attaque : le mauvais côté t'engage. Une lame tenue au même endroit couvre, sans rien ouvrir. À ne faire que parer, il te lit : il feinte ta parade et se referme plus vite ; attaque, et il doit de nouveau se garder. Mené au score, il se réveille. Le jeu suit ta forme (de -5 à 12) : gagner largement le durcit, perdre le détend.

On ne vise pas : ton tireur choisit lui-même où piquer, au corps surtout. Lame baissée, l'attaque passe droit ; sinon il se défend, une à trois fois selon son niveau. Marteler ne lance rien : une seule attaque part.

En plus, pour qui veut : tirer vers soi pendant le ralenti esquive ; partir du doigt vers le haut ou le bas fait avancer ou
reculer.
Quelques adversaires, et eux seuls, cherchent le fer : pousse sa lame, et file de l'autre côté quand il pousse de tout son poids.

Ces gestes s'apprennent en jouant : la première fois, le temps attend ton doigt. « Revoir les gestes », dans la pause, les remontre.

Rien n'est joué d'avance. Les deux épées sont simulées 540 fois par seconde : elles se heurtent, glissent, s'écartent
selon la vitesse, le bras de levier et la poigne, et ne se traversent jamais. Une touche n'existe que si la pointe
arrive sur le corps, droite et appuyée. La lame affichée est la lame simulée.

## Essais

Cinq façons de tenir l'épée au pouce, contre le même adversaire, pour choisir celle qui restera (`src/pistes.js`). Aucune ne montre où aller : on lit les lames.

- **Lame et double tape** : le pouce guide la pointe partout ; double tape au milieu, on avance ou on touche ; en bas, on recule.
- **Lame libre** : tout le pouce à l'épée, les pas se font seuls.
- **Lame et jambes** : pousser au-delà de la course de la lame fait marcher. Quand il attaque, tout le pouce est à la lame : tirer vers le bas la baisse et pare, sans reculer.
- **La distance** : le pouce marche, la tape pique ou pare.
- **Les coups tracés** : le trait du doigt est le chemin de la lame.

La main tient l'épée comme en salle : en bas, elle reste en place et c'est la pointe qui descend ; de près, le bras se replie. Le temps se retient quand une pointe arrive et repart au contact. `test/essais.test.js` vérifie que taper au hasard perd et que reculer sans cesse ne suffit pas.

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
- `src/pistes.js`, `src/fer.js`, `src/socle.js` : les essais, leur moteur (la lame suit la main, les fers se poussent) et sa base
- `src/carnet.js` : le rapport des essais, à copier ou rangé dans la base privée de la page.
- `src/tuto.js` : le mini tuto du premier essai, quatre gestes appris en les faisant
- `src/main.js` : caméra, ralenti, déroulé
