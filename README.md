# An idle game about capitalism made with an AI

Tu es le patron d'une usine et ton seul but est de devenir le plus riche possible, quoi qu'il en coûte. Mi-idle, mi-city builder : tu places des bâtiments sur une grille, tu montes des chaînes de production, tu fixes tes prix… et la planète paie la note.

**Jouer dans le navigateur :** https://damiengeorges0.github.io/an-idle-game-about-capitalism-made-with-an-ai/

Une partie dure environ 45 minutes. Elle se termine quand la jauge de pollution mondiale atteint 100 % : ton score est ta fortune finale.

## Comment jouer

- **Construire :** choisis un bâtiment à gauche, puis clique sur une case de la grille. Garde le bouton appuyé pour couvrir une zone. Glisse un bâtiment posé pour le déplacer.
- **Voisinage :** certains bâtiments accélèrent leurs voisins, d'autres les polluent. Quand un bâtiment est choisi, chaque case vide affiche la vitesse qu'il y aurait.
- **Vendre :** dans le menu Vente, coche les produits à vendre et règle leur prix. Plus c'est cher, moins les clients achètent.
- **Progresser :** la fortune débloque les paliers 2 et 3, avec de nouvelles matières, de nouveaux bâtiments et l'électronique.
- **Satire :** greenwashing pour maquiller la jauge, bureau marketing pour créer des besoins, nouvelles versions de produits pour rendre les anciennes invendables.
- L'usine tourne aussi onglet fermé (jusqu'à 8 h), et la partie est sauvegardée dans le navigateur.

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
| `js/interface.js` | Utilitaires d'affichage, fenêtres, mise à jour à chaque seconde. |
| `js/grille.js` | La grille et les gestes à la souris. |
| `js/panneaux.js` | Boutique, Communication, menu Vente, panneau Détails. |
| `js/main.js` | Démarrage, boucle de jeu, sauvegarde automatique, fin de partie. |

Pour ajouter un produit, une recette ou un bâtiment, ou pour réécrire un texte, il suffit de modifier `js/data.js` : le moteur ne contient aucune donnée.

La conception complète du jeu est dans [CONCEPTION.md](CONCEPTION.md).
