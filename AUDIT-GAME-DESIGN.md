# Audit de game design

Fait le 5 décembre 2026 avec le skill game-design-theory (grille MDA : règles → comportements → ressenti), le bot de simulation (`node bot.js`, deux profils : « normal » et « greenwashing ») et un calcul de rentabilité de chaque chaîne de production à partir de `js/data.js`. Relu et vérifié le même jour : toutes les simulations ont été relancées, et des variantes du bot ont été ajoutées (sans palier 3, sans versions, absence de 8 h, seuils de paliers modifiés…).

**Comment lire les chiffres du bot.** Le bot est un joueur simple, pas un joueur parfait. Le profil « greenwashing » achète les achats de greenwashing dès qu'il a leur prix en caisse (le profil normal attend d'avoir le double) ; c'est ce profil qui sert de base aux variantes (plafond de bâtiments, bureaux marketing, label). Un petit changement dans ses choix peut déplacer le résultat de 5 à 10 % : seuls les gros écarts comptent.

## Ce qui marche

- **Le message passe par les règles, pas seulement par les textes.** Bot greenwashing avec un nombre de bâtiments plafonné : 40 bâtiments → partie de 133 min, 407 000 ; sans plafond → 51 min, 760 000. Être sobre fait durer la planète mais rapporte moins : le jeu punit la retenue, exactement ce que la satire veut faire ressentir.
- **Les paliers montent en valeur par case et par pollution.** En comptant toute la chaîne (mines comprises), un bâtiment du palier 4 rapporte 9,6 à 16,7 $/s, contre 1,5 à 1,7 au palier 1 et 1,5 à 2,5 au palier 2. Il pollue aussi moins par dollar gagné (3 à 6 $ par 0,001 % de pollution, contre 1 à 2 aux paliers 1 et 2). Monter de palier est donc le bon choix sur une grille pleine, et démolir l'ancien pour reconstruire du neuf devient une vraie décision.
- **Le bureau marketing est un vrai choix.** 5 bureaux : +33 % de fortune ; 10 bureaux : +41 % ; 20 bureaux : −10 % (ils prennent la place des usines). Il y a un optimum à trouver, pas une stratégie dominante.
- **Les versions rapportent.** Sans aucune nouvelle version, le bot finit à 362 000 au lieu de 415 000 (−13 %), et 666 000 au lieu de 760 000 pour le profil greenwashing (−12 %). L'obsolescence est rentable, comme le jeu veut le montrer.
- **Le label vert aide** (+11 % de fortune pour le bot greenwashing : 760 000 contre 682 000 sans son effet), même si en théorie il baisse un peu la demande des produits vendus moins cher que le prix de base.
- **Le début est rapide** : palier 2 en 7 minutes pour les deux bots.

## Mesures du rythme

| Moment | Bot normal | Bot greenwashing |
|---|---|---|
| Palier 2 (15 000) | 7 min | 7 min |
| Palier 3 (120 000) | 23 min | 22 min |
| Palier 4 (180 000) | 29 min | 27 min |
| Pollution 50 % | 30 min | 33 min |
| 1re offre de rachat (300 000) | 38 min | 36 min |
| Fin (pollution 100 %) | 45 min, 415 000 | 51 min, 760 000 |

## Les problèmes, du plus important au moins important

### 1. Fermer l'onglet finit presque toujours la partie

L'usine tourne hors ligne jusqu'à 8 h, et la pollution aussi (`rattraperTemps` joue les mêmes ticks que le jeu en direct, pollution comprise). Rien ne s'arrête tout seul : les mines produisent même quand le stock ne se vend plus, et chaque fabrication pollue. Mesures avec le bot normal, qui joue un moment puis part 8 h :

| Joué avant de partir | Pollution au départ | La planète meurt après… |
|---|---|---|
| 2 min | 0,3 % | 6 h d'absence |
| 5 min | 2 % | 2 h 10 |
| 15 min | 15 % | 43 min |
| 30 min | 50 % | 18 min |

Une seule nuit d'absence suffit donc à finir la partie, même après 2 minutes de jeu. Le joueur revient sur l'écran de fin sans avoir rien vu du palier 3 ni du palier 4. C'est cohérent avec le message (« la planète n'attend pas »), mais c'est l'inverse de ce qu'on attend d'un jeu idle, où l'absence est une récompense. C'est aussi le problème qui touche le plus de joueurs : tous ceux qui ferment l'onglet.

**Pistes, au choix :** garder (c'est voulu) en le disant clairement au premier lancement ; ou plafonner l'absence pour qu'elle ne puisse pas dépasser, par exemple, 95 % de pollution (la fin se joue alors devant le joueur).

### 2. Le palier 3 est un palier de passage

Le palier 4 arrive 5 à 6 minutes après le palier 3 (seuils à 120 000 puis 180 000). À ce moment, la grille est pleine : ce qui compte, c'est ce que rapporte une case. Par case, le palier 3 rapporte 2 fois plus que les paliers 1 et 2, mais 2 à 4 fois moins que le palier 4 (4,3 à 4,7 $/s contre 9,6 à 16,7). Ses chaînes sont aussi les plus longues : il faut 58 bâtiments (toute la chaîne) pour fabriquer un ordinateur par seconde, et 19 à 23 bâtiments pour servir toute la demande de base d'un ordinateur ou d'un smartphone (90 à 100 $/s). L'assistant IA du palier 4 demande moins de 10 bâtiments pour 160 $/s. Et le palier 4 n'a pas besoin des pièces du palier 3 (boîtier, écran, batterie).

La preuve au bot greenwashing :
- sans rien construire du palier 3 : 805 000 (au lieu de 760 000, l'écart est dans le bruit du bot) ;
- sans rien construire du palier 4 : 632 000 (−17 %).

Sauter l'électronique ne coûte donc rien, alors que sauter l'IA coûte cher. (Le bot normal, lui, ne construit aucun bâtiment des paliers 3 et 4, mais c'est une limite de sa façon de choisir, pas une preuve.)

À l'inverse, le palier 2 dure 15 minutes (de 7 à 22-23 min) sans nouveau bâtiment, avec seulement les agrandissements, les versions et le greenwashing : c'est le plus long creux de la partie.

**Pistes :** rapprocher le palier 3 et éloigner le palier 4, et/ou rendre l'électronique plus rentable (demande des ordinateurs et smartphones plus forte, chaînes plus courtes). Essai au bot avec les seuils 70 000 et 250 000 : palier 3 à 17 min, palier 4 à 32-33 min ; le bot normal construit enfin de l'électronique et finit à 500 000 (au lieu de 415 000), le bot greenwashing ne change pas (763 000). À affiner avec le bot.

**Traité (seuils).** Seuils retenus : 80 000 pour le palier 3 et 220 000 pour le palier 4 (au lieu de 120 000 et 180 000). Mesures au bot :

| Moment | Bot normal | Bot greenwashing | Bot marketing |
|---|---|---|---|
| Palier 2 (15 000) | 7 min | 7 min | 7 min |
| Palier 3 (80 000) | 19 min | 18 min | 18 min |
| Palier 4 (220 000) | 31 min | 30 min | 30 min |
| 1re offre de rachat (300 000) | 35 min | 36 min | 36 min |
| Fin (pollution 100 %) | 44 min, 513 000 | 51 min, 761 000 | 54 min, 683 000 |

Chaque palier dure maintenant 11 à 12 minutes, et il reste 13 à 24 minutes après le palier 4. Le bot normal construit enfin de l'électronique (smartphones, ordinateurs, puces, écrans). La rentabilité de l'électronique par case n'a pas changé : l'autre piste reste ouverte.

### 3. Le rachat et Mars sont toujours de mauvaises affaires

Le score est la fortune. Accepter le rachat ajoute 20 % de la fortune du moment (l'offre est arrondie au millier), puis arrête la partie. La première offre arrive quand la fortune passe 300 000 : accepter donne donc environ 360 000. Ce que rapporte la partie si on refuse :

| Profil de bot | Fortune à 300 000 | Si on refuse, fin à… | Perte si on accepte |
|---|---|---|---|
| Normal | 38 min | 45 min, 415 000 | −55 000 (−13 %) |
| Greenwashing | 36 min | 51 min, 760 000 | −400 000 (−53 %) |
| Greenwashing + 10 bureaux marketing | 33 min | 48 min, 1 072 000 | −712 000 (−66 %) |
| Normal + 10 bureaux marketing | 32 min | 49 min, 1 251 000 | −891 000 (−71 %) |
| Greenwashing plafonné à 40 bâtiments | 99 min | 133 min, 407 000 | −47 000 (−12 %) |

La deuxième offre (à 800 000, donc environ 960 000 si on accepte) n'arrive qu'aux bots qui ont des bureaux marketing, vers 43 à 49 min. Elle est presque à l'équilibre : −5 % avec 5 bureaux, −10 % et −23 % avec 10 bureaux. C'est la seule fois où accepter se discute.

Le billet pour Mars coûte 250 000 **en caisse**, et il arrête la partie sans rien ajouter à la fortune. Comme la fortune ne baisse jamais, partir pour Mars donne toujours un score plus bas que continuer, quel que soit le moment. En plus, la caisse n'atteint 250 000 que tard : jamais chez les bots normal et greenwashing (au plus 80 000 et 133 000, qu'ils dépensent en agrandissements), et seulement entre 42 et 54 min chez les bots à bureaux marketing, à quelques minutes de la fin (85 min chez le bot plafonné à 40 bâtiments, qui n'a plus rien à acheter). Ces deux fins sont donc des fins « pour voir », presque jamais un vrai choix.

**Pistes, au choix :**
- les laisser telles quelles (fins narratives, c'est assumé) ;
- rendre le rachat tentant : un prix qui tient compte de ce qu'il reste à gagner (par exemple 60 % de la fortune : à 300 000, accepter donnerait 480 000, mieux que le bot normal et moins bien que le bot greenwashing), pour qu'accepter soit un vrai pari ;
- donner à Mars un intérêt de score (par exemple : le record de la fin Mars est compté à part, ou la fortune emportée est doublée « en crypto martienne »), et baisser son prix.

**Traité.** Le fonds propose maintenant 60 % de la fortune à sa 1re offre (au lieu de 20 %), et sa 2e offre arrive à 600 000 (au lieu de 800 000) avec 30 % de la fortune. Le billet pour Mars coûte 150 000 (au lieu de 250 000) et, au départ, la fortune est multipliée par 1,5 (« crypto martienne ») : ce gain compte dans le score. Mesures au bot :

- sans Mars ni rachat : le bot normal finit à 513 000, le bot greenwashing à 761 000 ;
- en économisant pour Mars : le bot normal part à 38 min avec 551 000 ; le bot greenwashing obtient de 518 000 (épargne dès 31 min) à 911 000 (épargne dès 45 min) ;
- accepter la 1re offre de rachat (vers 35 min) donne environ 480 000 ;
- la 2e offre (600 000, vers 47 min pour le profil greenwashing) donne environ 780 000, à peu près autant que continuer (761 000).

Les deux fins sont donc de vrais choix : Mars rapporte plus que continuer si on part assez tard, et la 1re offre est un pari. La 2e offre a d'abord été essayée à 60 % (environ 960 000 : accepter battait toujours le fait de continuer), d'où les 30 %.

### 4. La fin de partie manque de nouveautés

Après le palier 4 (vers 27-29 min), il reste 16 à 24 minutes de jeu sans nouveau bâtiment. Il ne se passe plus rien de neuf à part l'offre de rachat (vers 36-38 min) : il reste les versions, le greenwashing et les derniers agrandissements. La pollution passe de 50 % à 100 % sans que le joueur puisse agir dessus : la jauge ne baisse jamais, aucun achat ne baisse la vraie pollution (ils baissent seulement la jauge affichée), on ne peut pas mettre un bâtiment en pause, et rien ne la ralentit à part démolir.

**Pistes :** des événements en fin de partie (grève, scandale, canicule qui ralentit les usines, subvention « transition » détournée) ; un ou deux achats de fin de palier 4 ; ou simplement le rééquilibrage du point 2, qui décale le palier 4 et raccourcit ce creux (avec 250 000, il reste encore 12 à 18 minutes après le palier 4).

**Traité.** Des événements tombent à partir du palier 3, un toutes les 3 à 5 minutes (jamais pendant une absence) : grève (payer, ou usines −50 % pendant 1 min), scandale (payer, ou demande −30 % pendant 2 min), canicule (sans choix, usines −20 % pendant 1 min, au-delà de 40 % de pollution et plus fréquente quand elle monte). Mesures au bot normal (12 parties par façon de jouer, sans événement : 44 min, 513 000) :

- 6 ou 7 événements par partie, à peu près autant de chaque sorte ;
- toujours subir : 483 000 en moyenne (de 442 000 à 520 000, environ −6 %), partie un peu plus longue (45 à 47 min) ;
- toujours payer : 534 000 en moyenne (de 487 000 à 655 000), soit autant ou plus que sans événement.

Payer semblait donc meilleur : le prix (20 à 25 % de la caisse) ne touchait pas la fortune (le score), et en fin de partie la caisse sert de moins en moins. **Corrigé :** ce qu'on paie sort aussi de la fortune, et le prix vaut maintenant un quart de ce que l'effet ferait perdre (gains de la dernière minute × ticks perdus × 0,25). Un prix égal à la perte entière rendait payer bien pire (443 000 à 465 000 en moyenne), car le stock amortit une bonne partie de la perte. Avec le quart, sur 16 parties chacun : toujours subir 483 000, toujours payer 489 000 (écart dans le bruit du bot). Les événements coûtent environ 5 % de fortune, quel que soit le choix.

### 5. Le greenwashing sans effet de jeu ne sera acheté que pour la blague

Le lobbying (80 000) et la compensation carbone (20 000) ne font que maquiller la jauge. Pour un joueur qui cherche le score, ce sont des dépenses perdues ; ils comptent seulement pour la une « maquillée » (5 achats). C'est un choix de satire défendable ; si on veut qu'ils soient achetés, il leur faut un petit effet en jeu. Le texte du lobbying dit déjà qu'il « fait relever le seuil légal de pollution », alors qu'en vrai il baisse seulement la jauge affichée de 25 % : il pourrait, par exemple, relever réellement la limite de pollution de quelques points (« ce qui était grave est devenu réglementaire »).

**Traité.** Le lobbying repousse vraiment la fin : la partie se termine à 105 % de pollution au lieu de 100 % (la jauge maquillée reste). La compensation carbone donne +10 % de demande, comme les autres achats de communication. Mesures au bot greenwashing (sans lobbying : 51 min, 810 000) : lobbying acheté vers 43 min, fin à 53 min avec 850 000 (+5 %) ; économiser pour l'acheter dès le palier 3 coûte plus qu'il ne rapporte (756 000 à 804 000). C'est donc un achat de fin de partie, à bien placer.

### 6. L'entrepôt ne stocke rien

L'entrepôt n'a qu'un effet : +25 % de vitesse aux ateliers qui le touchent. C'est le plus gros bonus de voisinage du jeu, et il marche sur tous les ateliers (les bots en posent 15 à 19). Mais son nom et sa description (« Stocker, c'est déjà un peu vendre. ») font croire qu'il sert au stock, qui est de toute façon illimité. Un joueur peut passer à côté du meilleur bâtiment de soutien. **Piste :** le renommer (par exemple « Centre logistique ») ou dire clairement son effet dans la description.

**Traité.** L'entrepôt s'appelle maintenant « Centre logistique » (🚚) : « Flux tendus : les ateliers autour ne s'arrêtent jamais. Les livreurs non plus. » Le nom dit enfin ce qu'il fait ; son identifiant reste `entrepot`, donc les sauvegardes ne changent pas, et le dessin d'entrepôt va toujours.

### 7. Le prix de vente a une seule bonne réponse

L'élasticité vaut 2 : baisser le prix de moitié multiplie la demande par 4, donc la recette par 2. Tant qu'il y a du stock, baisser le prix rapporte toujours plus ; quand le stock est vide, il faut le monter. La bonne règle est donc simple (« le stock monte → moins cher, le stock est vide → plus cher ») et c'est celle du bot : le prix est un réglage à surveiller, pas une décision. Ce n'est pas grave pour un jeu idle, mais le prix pourrait devenir plus intéressant (par exemple un produit de luxe peu sensible au prix, où monter le prix rapporte vraiment).

**Traité.** Au palier 2, un achat de Communication « Tarification dynamique » (📈, 5 000) : « Le prix dépend de la demande, de ton humeur et du niveau de batterie du client. » Il ajoute un bouton « Auto » à chaque ligne du menu Vente ; le prix se règle alors tout seul, toutes les 5 secondes, avec la règle du bot (stock sous 3 → +10 %, stock au-dessus de 15 → −10 %), aussi pendant une absence. Cocher « Auto » met le produit en vente ; toucher à − ou + reprend la main. Mesures au bot : un joueur qui ne touche jamais aux prix finit à 354 000, le même avec l'achat à 497 000, et un joueur qui règle tout à la main toutes les 5 secondes à 503 000. Le prix reste un réglage, mais on peut maintenant le confier à une machine, ce qui va bien à un jeu idle (et à la satire).

## Ce que je recommande de faire en premier

1. Décider ce que fait l'absence (point 1) : c'est rapide à régler et c'est ce qui touche le plus de joueurs.
2. Rééquilibrer les seuils des paliers 3 et 4 (point 2), en vérifiant au bot.
3. Décider du sens des fins rachat et Mars (point 3).
4. Le reste selon tes envies.
