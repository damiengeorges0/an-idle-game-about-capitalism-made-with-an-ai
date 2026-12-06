# Audit de l'interface (UI/UX)

Fait le 6 décembre 2026 avec le skill `game-ui-ux`, dans le navigateur intégré (`?admin`, scénario « Mi-partie » : palier 4, grille 12 × 12 pleine). Trois tailles d'écran : 1440 × 900 (ordinateur), 1024 × 768 (petit portable, tablette en paysage) et 375 × 812 (téléphone). Les tailles de texte, les contrastes et les cibles de clic ont été mesurés par script.

## Ce qui marche

- **Contrastes :** un seul texte sous 4,5:1 (l'argent en vert, 4,04:1), et c'est un gros chiffre de 24 px, pour lequel 3:1 suffit.
- **Tailles de texte :** tout le texte fait au moins 11 px, sauf les étiquettes de vitesse de la grille (voir le point 5).
- **Clavier et lecteurs d'écran :**
  - la grille se joue aux flèches ;
  - le menu Vente est un vrai tableau, et chaque bouton y porte le nom du produit ;
  - les messages sont annoncés (`aria-live`) et les infobulles sont lues avec leur élément ;
  - les fenêtres sont des `<dialog>` modales, qui gardent le focus.
- **Animations :** le réglage du système est respecté, et un bouton permet de les couper.
- **Petites cibles :** les interrupteurs et les boutons − et + sont petits à l'œil, mais leur zone de clic est agrandie.
- **Console :** aucune erreur.

## Les problèmes, du plus important au moins important

### 1. Sous 1 150 px de large, on ne voit jamais l'usine et les commandes ensemble

Sous 1 150 px, tout passe sur une seule colonne : le dock des bâtiments (650 px de haut), puis la maquette, puis le menu Vente, puis le panneau Détails. À 1024 × 768 :

| Zone | Commence à |
|---|---|
| Maquette | 732 px (l'écran fait 768 px) |
| Menu Vente | 1 246 px |
| Panneau Détails | 2 297 px |

La page fait 3,3 écrans de haut. À l'ouverture, on ne voit presque que le dock. Pour glisser un bâtiment vers la grille, il faut défiler pendant le geste. Les ventes et l'usine ne sont jamais visibles en même temps. Ça touche les petits portables, les tablettes et les fenêtres à moitié d'écran.

**Piste :** sous 1 150 px, transformer le dock en une seule rangée de vignettes qui défile de côté, juste sous la barre du haut. La maquette remonte alors dans le premier écran. Le menu Vente et le panneau Détails peuvent devenir deux onglets sous la maquette.

**Traité (avec le point 2).** Sous 1 150 px, la maquette prend la page, et une barre d'onglets fixe en bas (🏗️ Construire, 💰 Vendre, 📣 Communication, 🔎 Détails) ouvre un tiroir qui monte du bas, par-dessus le jeu. Retoucher l'onglet ouvert referme le tiroir. Construire est une seule rangée de vignettes qui défile de côté, ouverte au départ. Choisir un bâtiment ou un produit ouvre Détails tout seul. L'onglet Communication porte la pastille des achats à ta portée. À 1024 × 768, toute la maquette tient au-dessus de la rangée Construire.

### 2. Sur téléphone, la barre du haut cache l'usine et le menu Vente est coupé

À 375 px de large :

- **La barre du haut reste collée et prend environ 200 px** : argent, palier, pollution et boutons, sur trois lignes et demie. En défilant, elle recouvre la moitié de la maquette.
- **La grille déborde à gauche de l'écran.**
- **Le menu Vente est coupé à droite** : on voit le produit, le stock, l'interrupteur et le bouton −. Le prix, le bouton +, la demande et les gains sont hors de l'écran, et il faut faire défiler le tableau de côté.
- **Les consignes parlent de souris** : « Glisse un bâtiment de la liste jusqu'à une case vide ». Leur bulle recouvre aussi Benji.

**Pistes :**
- une barre du haut sur une seule ligne (argent et jauge), avec le son, les animations et la langue dans un petit menu ;
- sur téléphone, le menu Vente sur deux lignes par produit (nom et stock, puis vente, prix et gains) ;
- des consignes au doigt (« Touche un bâtiment, puis une case »).

**Traité.** Sous 680 px, la barre du haut tient sur une ligne : l'argent, la jauge, et un bouton ⚙ qui ouvre le son, les animations et la langue. La grille ne déborde plus (cases jusqu'à 16 px sur téléphone), et la page fait juste la largeur de l'écran. Le menu Vente passe sur deux lignes par produit : nom et stock, puis vente, prix et gains. Sur un écran tactile, la consigne de départ parle de toucher. Benji et les messages se posent au-dessus du tiroir ouvert.

### 3. Les achats de Communication sont cachés en bas du dock

La section Communication est sous le dernier palier de bâtiments. Au palier 4, sur un écran de 1440 × 900, elle commence à 947 px : sous le bas de l'écran, dans un dock qui défile (1 212 px de contenu pour 802 px visibles). Rien n'indique qu'il y a quelque chose plus bas.

Pourtant, c'est là que se trouvent le greenwashing, la tarification dynamique, le lobbying et le billet pour Mars : les décisions les plus importantes de la fin de partie. Un joueur peut finir sans jamais les voir.

**Pistes :**
- replier automatiquement les paliers de bâtiments anciens (on construit peu de mines de fer au palier 4) ;
- ou donner à Communication sa propre zone, par exemple sous la vitrine ;
- au minimum, une pastille « nouvel achat disponible » sur le dock.

**Traité.** Les titres de palier du dock sont devenus des boutons (▾ ouvert, ▸ replié) : un clic replie ou rouvre leurs vignettes. Quand un palier s'ouvre, ceux d'au moins deux paliers plus tôt se replient tout seuls (au palier 3, le palier 1 ; au palier 4, les paliers 1 et 2), et le joueur peut les rouvrir. Le titre « Communication » porte une pastille verte avec le nombre d'achats à ta portée (lue « Achats à ta portée : 7 » par les lecteurs d'écran). Au palier 4, en 1440 × 900, la Communication tient maintenant en entier dans l'écran (de 494 à 821 px), et le dock ne défile plus. Sous 1 150 px de large, la Communication a maintenant son propre onglet (voir les points 1 et 2), avec la même pastille.

### 4. Le menu Vente devient très long

En fin de partie, le tableau a 27 lignes. Il commence à 539 px sur un écran de 900 px, donc presque tout est sous le bas de l'écran. La plupart des lignes sont des matières et des composants qu'on ne vend pas (interrupteur éteint, gains « – »). Les produits finis, ceux qui rapportent, sont noyés au milieu.

**Pistes :**
- deux groupes : « Produits finis » toujours ouverts, et « Matières et composants (14) » repliés par défaut ;
- ou mettre en haut les produits en vente.

**Traité.** Les produits finis sont en haut du tableau. En dessous, une ligne-titre « Matières et composants (17) » replie les autres, et elle est repliée au départ. Une matière mise en vente reste toujours visible, et une matière dont on vient d'arrêter la vente reste là jusqu'au prochain clic sur le titre, pour pouvoir la recocher. Au palier 4, le tableau passe de 28 lignes à 11, et de 1 033 px de haut à 446 px.

### 5. Les étiquettes de vitesse encombrent une grande usine

Sur une grille 12 × 12, 77 pastilles ▲ ou ▼ restent affichées en permanence au-dessus des bâtiments. Elles sont écrites en 9 px, donc illisibles, et elles cachent les bâtiments et les icônes de ce qu'ils fabriquent. Sur téléphone, la maquette devient un nuage de pastilles.

**Pistes :**
- n'afficher que les ▼ (les problèmes à régler) ;
- ou afficher les ▲ et les ▼ seulement quand un outil est choisi, ou au survol d'un bâtiment.

**Traité.** La grille ne montre plus que les ▼ (les bâtiments ralentis, à régler). Les ▲ reviennent quand on choisit un bâtiment à construire, et la vitesse reste dans l'infobulle et dans le panneau Détails. Au palier 4, la grille montre 34 pastilles au lieu de 77.

### 6. Un bilan d'absence vide

Sur une partie neuve, sans aucun bâtiment, revenir après 5 h affiche quand même « Ton usine a tourné toute seule pendant 5 h 9 min. Gain : 0 $. », avec un bouton à cliquer avant de pouvoir jouer.

**Piste :** ne pas montrer le bilan quand rien n'a été gagné ni produit. Ou en faire une réplique de Benji, du genre : « Pendant 5 h, ton usine n'a rien fait. Comme toi. »

**Traité.** Quand rien n'a été gagné, il n'y a plus de fenêtre : Benji le dit dans sa bulle (« 5 h 9 min d'absence, 0 $ gagné. Ton usine a fait exactement comme toi : rien. »), et on peut jouer tout de suite.

### 7. Le panneau Détails est vide la plupart du temps

Tant que rien n'est choisi, la colonne de droite montre un grand cadre avec une loupe et « Clique sur un bâtiment ou sur un produit pour voir comment il est fabriqué. » C'est le meilleur emplacement de l'écran, et il est vide.

**Piste :** quand rien n'est choisi, y mettre un tableau de bord :
- les gains par seconde ;
- les trois produits qui rapportent le plus ;
- les bâtiments à l'arrêt, faute de matières ;
- l'événement en cours ;
- le temps estimé avant le prochain palier.

**Traité.** Quand rien n'est choisi, le panneau montre « Ton empire » :
- les gains par seconde ;
- les trois produits qui rapportent le plus ;
- un bouton « Bâtiments à l'arrêt, faute de matières : 12 (voir) », dont chaque clic montre un autre de ces bâtiments dans Détails ;
- le temps estimé avant le prochain palier, au rythme actuel ;
- en bas, le rappel qu'un clic sur un bâtiment ou un produit donne ses détails.

### 8. Petits détails

- **Bouton « Annuler (Échap) » :** il reste toujours visible dans le dock, grisé, même quand aucun outil n'est choisi. On pourrait ne le montrer qu'avec un outil choisi.
- **En-têtes avec une aide** (palier, « Communication », colonnes du menu Vente) : leur zone de survol ne fait que 12 px de haut. Ça marche, mais il faut viser.

**Traité.** « Annuler » n'apparaît qu'avec un outil en main. Les titres de palier, « Communication » et les en-têtes du menu Vente ont une zone de survol plus haute (5 à 6 px de plus en haut et en bas), sans rien décaler. Et, après la relecture des petits écrans : le panneau Détails d'un bâtiment a deux boutons, « Déplacer » et « Démolir » (sur iPhone, l'appui long n'ouvre pas le menu du bâtiment) ; déplacer un bâtiment n'ouvre plus le tiroir Détails ; Échap, sans outil en main, referme le tiroir ouvert.

## Ce que je recommande de faire en premier

1. **Le point 3 (Communication cachée)** : rapide, et il touche tous les joueurs sur ordinateur.
2. **Les points 4 et 5** : petits changements, gros gain de lisibilité en fin de partie.
3. **Les points 1 et 2 (petits écrans)** : c'est le plus gros chantier. C'est à faire avant de publier, si le jeu doit se jouer sur tablette ou sur téléphone. **Fait.**
