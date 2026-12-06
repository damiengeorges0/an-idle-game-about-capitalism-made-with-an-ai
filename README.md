# An idle game about capitalism made with an AI

Tu es le patron d'une usine et ton seul but est de devenir le plus riche possible, quoi qu'il en coûte. Mi-idle, mi-city builder : tu places des bâtiments sur une maquette en 3D, tu montes des chaînes de production, tu fixes tes prix… et la planète paie la note (regarde le ciel).

**Jouer dans le navigateur :** https://damiengeorges0.github.io/an-idle-game-about-capitalism-made-with-an-ai/

Une partie dure environ 45 minutes. Elle se termine quand la jauge de pollution mondiale atteint 100 % (105 % si tu as acheté le lobbying) : ton score est ta fortune finale.

## Comment jouer

- **Construire :** choisis un bâtiment à gauche, puis clique sur une case de la grille. Garde le bouton appuyé pour couvrir une zone. Glisse un bâtiment posé pour le déplacer. Clic droit ou Échap pour reposer l'outil. Sans glisser : clic droit sur un bâtiment, « Déplacer », puis clic sur la case d'arrivée. Un clic sur le titre d'un palier replie ses bâtiments (les vieux paliers se replient tout seuls).
- **Au clavier :** Tab jusqu'à la grille, les flèches promènent le curseur, Entrée construit ou choisit, Suppr démolit, la touche Menu (ou Maj+F10) ouvre le menu du bâtiment.
- **Infos :** survole n'importe quoi pour une infobulle ; clique sur un bâtiment ou un produit pour tous les détails.
- **Voisinage :** certains bâtiments accélèrent leurs voisins (▲), d'autres les polluent (▼). Sur la grille, seuls les ▼ restent affichés ; les ▲ apparaissent quand tu choisis un bâtiment à construire. Quand un bâtiment est choisi, les cases vides montrent la vitesse qu'il y aurait.
- **Vendre :** dans le menu Vente, active la vente des produits et règle leur prix. Les matières et composants sont repliés sous les produits finis (un clic sur leur titre les montre). Plus c'est cher, moins les clients achètent. Au palier 2, la « Tarification dynamique » ajoute un bouton « Auto » qui règle le prix tout seul.
- **Progresser :** la fortune débloque les paliers 2, 3 et 4, avec de nouvelles matières, de nouveaux bâtiments, l'électronique puis l'intelligence artificielle.
- **Finir :** la planète meurt quand la pollution atteint 100 % (105 % avec le lobbying ; la une du journal change selon ta façon de jouer). Tu peux aussi accepter l'offre de rachat d'un fonds d'investissement, ou t'acheter un billet pour Mars.
- **Événements :** à partir du palier 3, toutes les 3 à 5 minutes : une grève ou un scandale (payer pour l'étouffer, ou subir un ralentissement), et des canicules quand la pollution dépasse 40 %.
- **Satire :** greenwashing pour maquiller la jauge, bureau marketing pour créer des besoins, nouvelles versions de produits pour rendre les anciennes invendables.
- L'usine tourne aussi onglet fermé (jusqu'à 8 h), et la partie est sauvegardée dans le navigateur. Pendant ton absence, elle se met en pause à 95 % de pollution : la fin se joue toujours devant toi.
- Le bouton 🔊 en haut à droite règle le volume de la musique d'ascenseur et des bruitages, ou coupe tout (sons fabriqués par le navigateur, sans fichier son).
- Le bouton ✨ en haut à droite règle les animations (comme le système, activées ou désactivées).
- **Petit écran (tablette, téléphone) :** la maquette prend la page, et une barre d'onglets en bas ouvre Construire, Vendre, Communication ou Détails dans un tiroir. Touche un bâtiment dans Construire, puis une case. Sur téléphone, le son, les animations et la langue sont dans le menu ⚙.

## Lancer le jeu en local

Aucune installation : ouvre `index.html` dans un navigateur.

## Organisation du code

JavaScript sans framework ni étape de build, commenté en français.

| Fichier | Rôle |
| --- | --- |
| `js/data.js` | **Toutes les données du jeu** : bâtiments, recettes, produits, paliers, prix, textes affichés. |
| `js/etat.js` | L'état de la partie (ce qui est sauvegardé). |
| `js/moteur.js` | Les règles du jeu (production, ventes, pollution, actions du joueur). Ne touche jamais à la page. |
| `js/sauvegarde.js` | Sauvegarde dans le navigateur, meilleur score. |
| `js/interface.js` | Utilitaires d'affichage, infobulles, messages, fenêtres, mise à jour à chaque seconde. |
| `js/effets.js` | Les petites animations (compteurs, secousse) et le réglage des animations. |
| `js/sons.js` | Les bruitages et la musique, synthétisés avec Web Audio, et le bouton du son. |
| `js/grille.js` | La maquette en 3D (CSS, une div par case) et les gestes à la souris. |
| `js/panneaux.js` | Dock des bâtiments, Communication, menu Vente, panneau Détails. |
| `js/onglets.js` | La disposition des petits écrans : barre d'onglets en bas, tiroirs, menu ⚙. |
| `style.css` | L'habillage, la 3D et les animations. |
| `img/batiments/` | Les dessins des bâtiments (une image par bâtiment, fond transparent). |
| `outils/batiments_blender.py` | Le script Blender qui fabrique ces dessins (modèles, matières, rendu) et mesure leurs repères. |
| `js/main.js` | Démarrage, boucle de jeu, sauvegarde automatique, fin de partie. |

Pour ajouter un produit, une recette ou un bâtiment, ou pour réécrire un texte, il suffit de modifier `js/data.js` : le moteur ne contient aucune donnée. Un nouveau bâtiment a aussi besoin de son dessin : ajoute son modèle dans `outils/batiments_blender.py`, lance le script dans Blender (fonction `rendre`), puis recopie ses repères (`img/batiments/reperes.json`) dans la partie « images » de `js/data.js`.

La conception complète du jeu est dans [CONCEPTION.md](CONCEPTION.md).
