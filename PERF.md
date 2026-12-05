# Performances : mesures de référence

Mesuré le 5 décembre 2026, dans le navigateur intégré de l'app Claude (Chromium, PC de bureau), sur le bac à sable (`?admin`). Usine de test : grille 12 × 12 pleine (144 bâtiments, tous les types, tous en marche), palier 4, environ 3 500 éléments dans la page.

| Mesure | Résultat | Objectif |
|---|---|---|
| Un tick du moteur (`avancerUnTick`) | 0,06 ms | — |
| `mettreAJourAffichage` (JS seul) | 2,5 ms (médiane), 4,2 ms (max) | < 50 ms |
| Même chose, avec le recalcul de la page | 7,9 ms (médiane), 9,4 ms (max) | < 50 ms |
| Images par seconde (12 s de jeu) | ~110 i/s, 95 % des images en moins de 14 ms | 60 i/s |
| Tâches longues (> 50 ms) pendant 12 s | aucune | aucune |
| Réactivité aux clics (INP) | 144 ms au pire (choix d'un outil), 30 à 60 ms en général | ≤ 200 ms |
| Chargement (serveur local) | page chargée en 45 ms, aucun décalage de mise en page (CLS 0) | LCP ≤ 2,5 s |
| Poids téléchargé | JS 413 Ko, CSS 68 Ko, images 461 Ko (25 PNG) | — |
| Mémoire sur 30 s | stable (tas JS ~3 Mo, nombre d'éléments stable) | pas de fuite |

**Conclusion :** aucun goulot d'étranglement. Rien n'a été optimisé : selon la règle « mesurer d'abord », une optimisation sans problème mesuré ajoute de la complexité pour rien.

## Comment refaire la mesure

1. Ouvrir `index.html?admin` (navigateur visible : un onglet caché ralentit les animations et fausse tout).
2. Dans la console : passer au palier 4, agrandir la grille au maximum, la remplir avec `construireBatiments`, remplir les stocks.
3. Chronométrer `avancerUnTick` et `mettreAJourAffichage` avec `performance.now()`, puis compter les images avec `requestAnimationFrame` et observer les tâches longues (`PerformanceObserver`, type `longtask`).

## Idées essayées

| Idée | Avant → après | Décision | Pourquoi |
|---|---|---|---|
| (aucune) | — | — | Rien à corriger d'après les mesures. |
