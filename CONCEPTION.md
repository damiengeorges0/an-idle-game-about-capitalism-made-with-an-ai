# Jeu d'usine idle : conception v1

## Pitch

Tu es le patron d'une usine et ton seul but est de devenir le plus riche possible, quoi qu'il en coûte. Mi-idle, mi-city builder : tu places des bâtiments sur une grille, tu montes des chaînes de production, et la planète paie la note.

- **Genre** : idle / incrémental avec grille et chaînes de production.
- **Ton** : satire du capitalisme et de la surproduction, portée par les mécaniques plutôt que par les textes seuls.
- **Objectif du projet** : sortir une v1 complète et jouable du début à la fin. Le contenu en plus viendra en mises à jour.
- **Durée d'une partie v1** : environ 45 minutes (mesurée avec un joueur simulé : palier 2 vers 7 min, palier 3 vers 19 min, palier 4 vers 31 min, fin vers 45 min).
- **Nom du jeu** : An idle game about capitalism made with an AI.

## Boucle de jeu

La boucle tient en une phrase : produire, vendre, réinvestir, débloquer plus complexe.

1. Les extracteurs sortent des matières premières en continu (fer, charbon, sable, puis cuivre, pétrole, silicium).
2. Les ateliers transforment ces matières en produits, selon des recettes.
3. Tu vends les produits au marché, au prix que tu choisis, dans la limite de la demande : l'argent rentre.
4. Tu achètes de nouveaux bâtiments, du greenwashing, de nouvelles versions de produits et des cases de grille.
5. Un palier atteint débloque de nouvelles recettes plus rentables.

Tout tourne tout seul, même onglet fermé (gains hors ligne calculés au retour). Le joueur agit surtout sur l'organisation de la grille et les choix d'achat, pas sur du clic répétitif.

## Grille et bâtiments

La grille est le cœur du jeu : bien placer ses bâtiments rapporte plus que d'en empiler.

- **Grille de départ** : 6 × 6 cases, agrandissable contre de l'argent (+1 ligne et +1 colonne par achat, jusqu'à 12 × 12 en v1). Les cases rétrécissent quand la grille grandit.
- **Un bâtiment = une case**, pour garder le code et l'interface simples.
- **Transport automatique** : pas de convoyeurs à poser. Les ressources vont dans un stock commun, chaque atelier y puise.
- **Adjacence** : certains voisinages donnent des bonus. Exemples : une fonderie à côté d'une mine de fer produit 20 % plus vite ; un centre logistique accélère de 25 % les ateliers autour.
- **Pollution locale** : les bâtiments lourds polluent les cases voisines et réduisent leur rendement, d'où un vrai choix de placement.

| Type | Rôle | Exemples |
| --- | --- | --- |
| Extracteur | Produit une matière première | Mine de fer, mine de cuivre, carrière de silicium |
| Atelier | Transforme selon une recette | Fonderie, tréfilerie, usine de puces, chaîne d'assemblage |
| Support | Bonus aux voisins | Centre logistique, bureau marketing |

**Vente** : pas de bâtiment dédié. Dans le menu Vente, le joueur coche les produits à vendre, et ils partent automatiquement à chaque tick. Il règle le prix de chaque produit (de la moitié au triple du prix de base) : plus c'est cher, moins les clients achètent par seconde. Le bon prix est celui où la demande suit la production. Au palier 2, l'achat « Tarification dynamique » (5 000) ajoute un bouton « Auto » par produit : le prix monte d'un cran quand le stock est presque vide et baisse quand il s'accumule (toutes les 5 secondes), jusqu'à ce qu'un clic sur − ou + reprenne la main.

## Paliers et produits

La v1 compte 23 produits sur 3 paliers : 6 matières, 10 composants et 7 produits finis. Chaque palier ajoute les trois types, et les produits finis des derniers paliers réutilisent les composants des premiers.

| Produit | Palier | Type | Recette |
| --- | --- | --- | --- |
| Fer | 1 | Matière | Mine de fer |
| Charbon | 1 | Matière | Mine de charbon |
| Sable | 1 | Matière | Carrière de sable |
| Plaque de fer | 1 | Composant | Fer |
| Vis | 1 | Composant | Fer |
| Acier | 1 | Composant | Fer + charbon |
| Verre | 1 | Composant | Sable + charbon |
| Panneau | 1 | Produit fini | Plaque de fer + vis |
| Bouteille | 1 | Produit fini | Verre |
| Cuivre | 2 | Matière | Mine de cuivre |
| Pétrole | 2 | Matière | Puits de pétrole |
| Silicium | 2 | Matière | Carrière de silicium |
| Câble | 2 | Composant | Cuivre |
| Plastique | 2 | Composant | Pétrole |
| Puce | 2 | Composant | Silicium + cuivre |
| Lampe | 2 | Produit fini | Verre + câble |
| Jouet en plastique | 2 | Produit fini | Plastique |
| Grille-pain | 2 | Produit fini | Acier + câble + plastique |
| Boîtier | 3 | Composant | Plastique + vis |
| Écran | 3 | Composant | Verre + puce |
| Batterie | 3 | Composant | Cuivre + plastique |
| Ordinateur | 3 | Produit fini | Boîtier + écran + puce + câble |
| Smartphone | 3 | Produit fini | Écran + batterie + puce |

Tout se vend : plus un produit est haut dans la chaîne, plus il rapporte. Les paliers 2 et 3 s'ouvrent chacun à une fortune cible. Les quantités par recette et ces montants seront fixés à l'équilibrage. D'autres produits s'ajouteront au fur et à mesure, en complétant simplement le fichier de config.

## Mécaniques satiriques

La satire passe par les règles du jeu : ce qui rapporte le plus est toujours ce qui abîme le plus.

- **Pollution mondiale** : une jauge qui ne fait que monter. Chaque fabrication l'augmente, beaucoup plus pour les bâtiments lourds, et le stock jeté pollue aussi. Aucun moyen de la faire baisser.
- **Greenwashing** : des achats qui maquillent l'affichage de la jauge (logo vert : jauge repeinte en vert et minorée ; rapport RSE : minorée ; « neutralité carbone 2090 » : remplacée par un slogan). Ils ne changent rien à la vraie pollution, toujours lisible « en annexe » dans l'infobulle, mais donnent un petit bonus de demande, car les clients aiment le vert. Exception : le lobbying ne maquille pas que la jauge, il repousse vraiment la fin de partie de 5 points (fin à 105 %).
- **Marketing** : le bureau marketing (bâtiment de support, palier 2) augmente la demande de tous les produits, où qu'il soit sur la grille.
- **Obsolescence** : sortir une nouvelle version d'un produit fini (« Panneau connecté », « Ordinateur pour grille-pain »…) coûte de l'argent et augmente son prix sans faire fuir les clients ; le stock de l'ancienne version part à la benne, ce qui pollue. Rentable, donc obligatoire.
- **Événements** (à partir du palier 3, un toutes les 3 à 5 minutes, jamais pendant une absence) : grève (payer une prime, ou l'usine tourne 50 % moins vite pendant 1 min), scandale (acheter le silence, ou la demande baisse de 30 % pendant 2 min), canicule (sans choix : usines −20 % pendant 1 min, seulement au-delà de 40 % de pollution et d'autant plus fréquente qu'elle monte). Le prix vaut un quart de ce que l'effet ferait perdre (d'après les gains de la dernière minute), et il sort aussi de la fortune, donc du score : payer et subir se valent à peu près, c'est un vrai choix. Un bandeau en haut montre l'effet en cours et le temps qu'il reste.
- **Ton des textes** : descriptions des bâtiments façon communication d'entreprise, et annonces aux seuils de pollution et de fortune (« Record de croissance ! La rivière a changé de couleur. »). Les annonces vouvoient le joueur : c'est l'entreprise qui parle.

Pas de morale assénée : le jeu laisse le joueur constater lui-même où mène l'optimisation.

## Fin de partie

La partie se termine quand la jauge de pollution atteint 100 % (105 % avec l'achat « lobbying », qui relève le seuil légal) : tu es l'homme le plus riche d'une planète inhabitable. La fin ne peut pas arriver pendant une absence : l'usine se met en pause à 95 % de pollution, et la fin se joue devant le joueur à son retour. On peut aussi finir autrement : accepter l'offre de rachat d'un fonds (60 % de la fortune en plus vers 300 000, puis 30 % vers 600 000) ou s'acheter un billet pour Mars (fortune ×1,5).

- **Écran de fin** : fortune finale, temps de jeu, nombre de produits vendus, record, et un dernier message ironique (« Félicitations, vos actionnaires sont ravis. Il n'en reste aucun. »). On ne peut pas le fermer : la seule issue est une nouvelle planète.
- **Score** = fortune atteinte. Plus tu as été efficace, plus tu as pollué vite : la tension entre les deux fait le sel du jeu.
- **Rejouer** : bouton « Nouvelle planète », avec ton meilleur score gardé en mémoire.

Pour ajouter du contenu plus tard, on insère des paliers avant cette fin, sans toucher à la fin elle-même.

## Périmètre v1 et plus tard

Règle d'or : rien de la colonne « Plus tard » n'entre dans le code avant que la v1 soit sortie.

| v1 (à finir) | Plus tard (mises à jour) |
| --- | --- |
| 4 paliers (le 4e : l'IA) | Paliers 5 et plus (voitures, robots, fusées…) |
| Grille 6 × 6 à 12 × 12 | Plusieurs usines ou plusieurs cartes |
| Pollution, greenwashing (lobbying compris), marketing, obsolescence, événements (grève, scandale, canicule) | Employés, procès |
| Plusieurs fins (pollution, rachat, Mars), un score, rejouer | Prestige avec contraintes, succès |
| Sauvegarde locale + gains hors ligne | Classement en ligne |
| Maquette 3D en CSS, bâtiments dessinés avec Blender, icônes, animations | Sons, musique |

La v1 est « finie » quand une personne qui ne connaît pas le jeu peut faire une partie complète jusqu'à l'écran de fin.

## Stack technique et étapes

Jeu navigateur en HTML/CSS/JavaScript, sans framework lourd, pour aller vite et pouvoir l'emballer plus tard (Electron ou Tauri) si tu vises Steam.

- **Rendu** : grille en HTML/CSS (une div par case), pas de canvas. Le CSS l'incline en vue isométrique (caméra fixe) ; chaque bâtiment est une image rendue à l'avance avec Blender (style « industriel coloré » : brique, tôle, béton, cheminées rayées, chaque bâtiment garde sa couleur), posée debout sur sa case et tournée vers la caméra. Pas de bibliothèque 3D dans le jeu.
- **Interface** : le moins de texte possible. Le dock montre des vignettes (bâtiment en 3D + prix), le menu Vente des lignes compactes avec icônes ; recettes, effets et descriptions sont dans les infobulles au survol, et en entier dans le panneau Détails au clic. Les messages passent dans un bandeau en bas de l'écran.
- **Animations** : construction, démolition, déplacement, objets qui sortent des bâtiments, fumée, compteur d'argent, jauge de pollution ; le ciel jaunit avec la vraie pollution (le greenwashing ne maquille que la jauge). Un bouton règle les animations (comme le système, activées, désactivées).
- **Données** : recettes, bâtiments et paliers dans un fichier de config, pour ajouter du contenu sans toucher au moteur.
- **Boucle** : un tick par seconde ; sauvegarde dans le localStorage toutes les 30 secondes.
- **Publication** : itch.io, lien sous les vidéos. Le fichier `jeu-pour-itch-io.zip` (index.html, style.css, js/, img/) s'envoie comme projet HTML jouable dans le navigateur.

Étapes, une par session, chacune testée avant la suivante :

1. Grille vide, placement et suppression d'un bâtiment, argent de départ.
2. Palier 1 complet : extracteurs, ateliers et produits du palier 1, vente. Première partie jouable, même moche.
3. Sauvegarde locale et gains hors ligne.
4. Paliers 2 et 3.
5. Adjacence et pollution locale.
6. Jauge de pollution, greenwashing, marketing, obsolescence.
7. Écran de fin et score.
8. Équilibrage, textes ironiques, habillage, agrandissement de la grille. Puis sortie sur itch.io.
9. Refonte visuelle : maquette 3D isométrique, interface épurée (icônes et infobulles), animations.
10. Style « usine » : bâtiments modélisés et rendus avec Blender.

État : les étapes 1 à 10 sont faites ; il reste la mise en ligne du style « usine » (GitHub Pages) et sur itch.io.
