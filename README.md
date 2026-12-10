# KEVFUGUE · la Course des toits

Un runner infini original, jouable dans le navigateur (téléphone d'abord).

Ombrelune est une ville de toits d'ardoise, de cheminées et de lanternes. Ses messagers livrent le courrier en courant de toit en toit, poursuivis par **la Brume**, une nappe violette aux yeux d'ambre qui rattrape les distraits.

## Jouer

- **Glisse** à gauche ou à droite pour changer de couloir (trois couloirs).
- **Glisse vers le haut** pour sauter (murets, trous entre les toits, caisses), **vers le bas** pour glisser sous les fanions. En l'air, glisser fait plonger.
- **Frôle** les cheminées et les nacelles, saute et glisse au ras des obstacles : l'**élan** se remplit.
- Élan plein : **tape deux fois** (ou le bouton FUGUE) pour la **Fugue**, trois secondes où tu fonces à travers tout.
- Trébucher contre un mur fait approcher la Brume. Deux trébuchements rapprochés, et elle t'attrape.
- Clavier : flèches ou ZQSD/WASD, Maj ou F pour la Fugue, P ou Échap pour la pause. Manette acceptée.

## Premiers pas et lisibilité

Le jeu suit une grille de qualité tirée des jeux mobiles les plus téléchargés ; chaque point est mesuré par un test.

- **Accueil** : un seul gros bouton, le pli « Livrer », centré à 75,5 % de la hauteur (zone du pouce), 280 × 72 px. Missions, Messagers et Défi sont trois petits timbres à plat, tout en bas. Un toucher suffit pour jouer.
- **Premier geste guidé** : à la première course, une main fantôme mime le glissement à faire (celui qui franchit l'obstacle qui arrive), le coureur reste éclairé, le reste s'assombrit et le monde tourne au ralenti. Elle ne prend aucun toucher. Dès le premier geste, elle s'efface pour de bon (drapeau `premierGeste` de la sauvegarde) ; les règles suivantes arrivent une à la fois, en jouant.
- **Fin de course** : la chute dit pourquoi en une ligne et se relance en un toucher (« Repartir » avec un sceau, « Nouvelle tournée » sans). Les résultats arrivent en file, toutes les 300 ms : un titre qui change d'une belle course à l'autre (8 titres), le score, une phrase qui nomme la performance, les missions, et la prochaine récompense en dernier. « Nouvelle tournée » est utilisable tout de suite.
- **Lisibilité** : toutes les cibles font au moins 48 px et aucun texte n'est sous 12 px ; tous les textes tiennent 4,5:1 (ceux posés sur le ciel ont un papier opaque ou une pastille de nuit) ; aucune information n'est portée par la couleur seule (coche, tampon « Livré », cadenas, niveau en chiffres) ; abricot, cire, violet et papier restent distincts en protanopie, deutéranopie et tritanopie (ΔE ≥ 10).

## Les jalons des toits (1.7.0)

Comme les panneaux de distance des grands jeux de course, des banderoles « par avion » tendues au-dessus du toit disent le chemin parcouru (`src/render/jalons.ts`, dessinées dans `scene.ts`) :

- la première, à 50 m, se voit dès le départ et se franchit vers la cinquième seconde ; ensuite une tous les 100 m ;
- le record de distance du joueur est une banderole rouge à couronne (« Record 180 m ») : la franchir la fait éclater en confettis, avec le son du record, un éclair et « Record de distance battu ! » ;
- la toile flotte, claque au passage, et tout est dessiné à plat (quelques aplats et un texte) pour rester léger sur Android.

![Avant / après](docs/captures/jalons-avant-apres.webp)

## Les pigeons d'Ombrelune (1.6.0)

La ville vit dès la première seconde (`src/render/pigeons.ts`) :

- une nuée de onze pigeons picore juste devant le messager ; au départ, elle s'envole dans un froissement d'ailes, en semant quelques plumes ;
- une deuxième nuée attend vers la quatrième seconde, puis une environ tous les 55 m ;
- les oiseaux montent et s'écartent au-dessus de la tête du messager. Ils sont décoratifs (aucune collision) et leur vol ne dépend que de la distance, au ralenti comme en Fugue.

![Avant / après](docs/captures/pigeons-avant-apres.webp)

## Identité : la sacoche du messager (1.5.0)

L'interface est faite de ce que le messager porte dans sa sacoche. Rien n'a changé dans la course elle-même.

- **Matière** : papier à lettres crème, encre violette, cire corail. Les panneaux sont des feuilles, les petits compteurs des étiquettes aux coins coupés.
- **Lettrage** : Yellowtail pour les titres (embarquée dans `src/fonts/yellowtail/`, licence Apache 2.0), Baloo 2 pour le reste.
- **Bouton** : le pli à livrer, une enveloppe au liseré « par avion » fermée d'un sceau de cire. Il n'y en a qu'un par écran.
- **Vocabulaire** : on ne joue pas, on livre. « Livrer », « Nouvelle tournée », « Finir la tournée », missions tamponnées « Livré ».
- **Mouvement** : le titre est un timbre d'Ombrelune oblitéré par la poste des toits ; il bat doucement au vent.
- **En course** : bordereau du score, bande d'élan « par avion », sceau de la Fugue, consignes en télégramme. Les plumes volent toujours jusqu'au compteur.
- Palette : `#3A2A6B`, `#F7B267`, `#F25C54`, `#F4F1DE`. Les feuilles de style sont rangées par objet dans `src/styles/` (`papier.css`, `titre.css`, `menus.css`, `hud.css`, `guide.css`, `fin.css`), la papeterie dans `src/ui/poste.ts`.

## Sensations de course (1.4.0)

- **Les plumes volent jusqu'au compteur** : chaque plume ramassée jaillit du messager en arc, file vers le compteur, et le compteur sursaute à son arrivée. Il compte les plumes une fois posées.
- **Traits de vitesse** : de fins traits filent de l'horizon vers les bords. Ils sont légers au départ, grandissent avec la vitesse, fouettent à chaque départ et à chaque relance, et deviennent dorés en Fugue. Ils ne passent jamais devant le coureur.
- **Séries de frôlements** : les frôlements rapprochés s'enchaînent (« Frôlé ×2 », « Audacieux ×3 », « Casse-cou ×5 », « Intouchable ×8 »). Le mot grossit avec la série, et le téléphone vibre un peu plus fort.
- **Chute figée** : au choc, l'image se fige 0,6 s. Elle zoome sur le messager, une onde blanche part de lui, les bords rougissent et les couleurs s'éteignent. Le bilan s'ouvre ensuite. Le bouton retour reste actif pendant ce temps.
- En mouvement réduit, il n'y a ni zoom ni arrêt sur image, et les plumes comptent tout de suite. Les vibrations passent toutes par le réglage. La logique est dans `src/render/juice.ts`, avec ses tests.

![Avant / après](docs/captures/sensations-avant-apres.webp)

## Contenu

- **4 quartiers** qui se succèdent tous les 1 200 m, chacun avec son heure du jour, son ciel peint et sa musique : les Toits d'Ardoise (crépuscule), le Marché des Lanternes (nuit de fête), le Quartier des Horloges (heure bleue), les Serres Suspendues (aube).
- **8 obstacles** : muret, fanion, cheminée, caisses (on court dessus), rampe, palissade, nacelle de téléphérique qui fonce vers toi, trou entre deux toits.
- **25 motifs** d'obstacles sur 4 paliers de difficulté, chacun vérifié franchissable par un robot.
- **4 bonus** améliorables sur 5 niveaux : aimant, parapluie (encaisse un choc), cerf-volant (on survole les toits), plumes ×2.
- **7 messagers** avec chacun un pouvoir : Lou, Tiago, Maïa, Sacha, Noor, Vieux Gus, et Fil le ramoneur (débloqué au rang 8).
- **Missions** : trois à la fois, 17 modèles. Les trois accomplies font monter le rang, donc le multiplicateur de score (jusqu'à ×31), et donnent un sceau de cire.
- **Sceaux de cire** : ils permettent de repartir après une chute (1, puis 2, puis 4…).
- **Défi du jour** : la même course pour tout le monde, avec des règles du jour (vent arrière, plumes d'or, brume tenace, mains nues, nuit sans lune) et un objectif de score.

## Technique

- TypeScript strict, Vite, aucune dépendance à l'exécution (polices Yellowtail et Baloo 2 embarquées).
- `src/core` : simulation pure et déterministe, sans DOM (physique, motifs, course, robot, missions, profil, sauvegarde, défi, guide des premiers pas dans `guide.ts`, mots de fin de course dans `praise.ts`).
- `src/render` : rendu Canvas 2D en pseudo-3D (ciels peints pré-rendus, immeubles, obstacles, coureurs dessinés en vectoriel, particules recyclées).
- `src/ui` : application, écrans (`screens.ts`, fins de course dans `fin.ts`, pli, timbre et tampons dans `poste.ts`), HUD, main fantôme, commandes tactiles, sons et musique synthétisés (Web Audio).
- Pas de temps fixe à 60 Hz, qualité graphique automatique (la résolution baisse si l'appareil peine).
- Sauvegarde versionnée (v4) avec somme de contrôle, copie de secours, migrations depuis v1, v2 et v3, correction des valeurs absurdes, code de transfert entre appareils (les codes KF3 de la version précédente se chargent toujours).
- Hors ligne après la première visite (service worker), installable (manifeste).

## Tests

```bash
npm ci
npm test          # types + tests unitaires + build + parcours robot dans Chromium
npm run unit      # tests unitaires seuls
npm run e2e       # grille + parcours de bout en bout (après npm run build)
npm run e2e:grille   # la grille seule (deux téléphones, une minute)
PARCOURS=complet npm run e2e   # + une course de 12 000 m
```

- **Tests unitaires** : habillage (`tests/unit/habillage.test.ts` : police embarquée et sa licence, verbe, formes, animations limitées à `transform` et `opacity`, mouvement réduit, cibles, HUD sans allocation par image), guide des premiers pas, mots de fin de course, palette (contrastes, daltonisme, jamais la couleur seule), physique du coureur (saut, glissade, plongeon, rampe, caisses, trous, chocs frontaux et latéraux), course (graines, bonus, Fugue, Brume, relance, quartiers), chaque motif franchi par le robot à vitesse lente et maximale (et en miroir), robot qui court 5 000 m sur dix graines, missions, boutique, défi, sauvegarde (corruption, secours, migrations, transfert).
- **Grille** (`tests/e2e/grille.mjs`), sur deux téléphones debout (412 × 915 et 360 × 640) : taille et position du bouton d'accueil, un toucher avant de jouer, main fantôme visible, traversée par le doigt, puis disparue pour de bon, premier geste en moins de 10 s, chute relancée en un toucher, résultats en file, l'habillage (verbe « Livrer », pli, timbres dentelés, Yellowtail chargée sans appel distant), et sur chaque écran les cibles (48 px), la taille des textes (12 px) et le contraste réel de chaque texte, mesuré sur les pixels peints derrière lui (`tests/e2e/grille-kit.mjs`).
- **Parcours de bout en bout** : un robot joue au doigt dans un navigateur au format téléphone. Il demande au jeu le geste conseillé et le fait par un vrai glissement : menus, course, pause, quatre quartiers, chute, relance, résultats, rechargement, migration d'une vieille sauvegarde, boutique, défi du jour, sauvegarde corrompue, code de transfert, réglages.
- La CI GitHub Actions bloque sur tout cela, puis publie le site sur GitHub Pages.

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevfugue/releases/latest/download/kevfugue.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés du jeu lui-même (le messager sur les toits d'Ombrelune).
- Bouton retour :
  - en course, il met en pause ; en pause, il fait repartir ;
  - après une chute, il montre le résultat ;
  - le résultat et les écrans du menu ramènent à l'accueil ;
  - à l'accueil, il quitte l'appli.
- Quand l'appli passe derrière, la course se met en pause, le son se coupe et le profil est sauvegardé.
- Tout est embarqué : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`tests/e2e/android.mjs`) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `tests/e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevfugue` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.
