// =====================================================================
// etat.js : l'état de la partie et les fonctions pour lire/modifier
// le stock.
// ---------------------------------------------------------------------
// RÈGLE IMPORTANTE : l'état ne contient que des nombres, des textes,
// des booléens, des tableaux et des objets simples. Jamais d'élément
// HTML ni de référence vers DONNEES. Ainsi, il pourra être sauvegardé
// tel quel en JSON (voir sauvegarde.js).
//
// Forme de l'état :
// {
//   version: 1,              // numéro de format, pour les futures sauvegardes
//   argent: 100,
//   fortune: 0,              // total gagné en vendant (ne baisse que si l'on paie un événement)
//   palier: 1,               // palier débloqué le plus haut
//   dernierTick: 1733300000000, // date (Date.now()) du dernier tick calculé
//   grille: [[null, {...}], ...], // grille[y][x] : null ou un bâtiment posé
//   stock:   { fer: 0, ... }, // quantité de chaque produit
//   aVendre: { fer: false, ... }, // ce produit est-il vendu automatiquement ?
//   facteurPrix: { fer: 1, ... }, // prix choisi par le joueur (1 = prix de base)
//   prixAuto: { fer: true, ... }, // prix réglé tout seul (achat « Tarification dynamique »)
//   versions: { panneau: 0, ... }, // nombre de nouvelles versions sorties (obsolescence)
//   reliquatVente: { fer: 0.4, ... }, // fraction d'unité déjà « demandée » (voir vendre)
//   gainsVentes: { fer: 812, ... }, // argent rapporté par les ventes de chaque produit
//                                   // depuis le début (le menu Vente en tire les gains par seconde)
//   pollution: 0,            // jauge de pollution mondiale (ne baisse jamais)
//   greenwashing: { logo_vert: true, ... }, // achats de greenwashing faits
//   ticksJoues: 0,           // durée de la partie, en ticks (absences comprises)
//   produitsVendus: 0,       // nombre d'unités vendues depuis le début
//   batimentsConstruits: 0,  // nombre de bâtiments construits depuis le début
//   historique: [[60, 812, 0.4], ...], // un point par minute : [tick, fortune, pollution]
//                                       // (la courbe de l'écran de fin)
//   terminee: false,         // la pollution a atteint le maximum : fin de partie
//   finEnregistree: false,   // le score de fin a été comparé au record (main.js)
//   finPendantAbsence: false, // la fin est arrivée pendant une absence
//   ancienRecord: 0,         // le record d'avant cette partie (pour l'écran de fin)
//   annonces: { pollution: 0, fortune: 0 } // plus hauts seuils déjà annoncés (messagesPollution / messagesFortune)
// }
//
// Un bâtiment posé dans la grille ressemble à :
// { batiment: "fonderie", recette: "plaque_fer", progression: 0.6,
//   enCours: true, enAttente: false, fabrications: 12 }
// - recette : null pour un bâtiment de support (il ne produit rien) ;
// - progression : où en est la fabrication (de 0 à la durée de la recette) ;
// - enCours : les ingrédients de la fabrication en cours ont été pris ;
// - enAttente : il manquait des ingrédients au dernier tick.
// - fabrications : nombre de fabrications terminées (sert seulement aux
//   animations de l'interface).
// =====================================================================

// Numéro du format de l'état. À augmenter quand la forme de l'état
// change d'une façon que les anciennes sauvegardes ne supportent pas.
const VERSION_ETAT = 1;

// Crée une partie neuve à partir de la configuration.
function creerEtatInitial() {
  const taille = DONNEES.partie.grilleDepart;

  // La grille : un tableau de lignes, chaque ligne un tableau de cases.
  const grille = [];
  for (let y = 0; y < taille; y++) {
    const ligne = [];
    for (let x = 0; x < taille; x++) {
      ligne.push(null); // null = case vide
    }
    grille.push(ligne);
  }

  // Le stock commence à 0 pour chaque produit, et la case « Vendre »
  // prend la valeur par défaut indiquée dans la config.
  // Le prix choisi part du prix de base, sans nouvelle version.
  const stock = {};
  const aVendre = {};
  const facteurPrix = {};
  const versions = {};
  const reliquatVente = {};
  const gainsVentes = {};
  for (const idProduit in DONNEES.produits) {
    stock[idProduit] = 0;
    aVendre[idProduit] = DONNEES.produits[idProduit].venduParDefaut;
    facteurPrix[idProduit] = 1;
    versions[idProduit] = 0;
    reliquatVente[idProduit] = 0;
    gainsVentes[idProduit] = 0;
  }

  return {
    version: VERSION_ETAT,
    argent: DONNEES.partie.argentDepart,
    fortune: 0, // tout l'argent gagné en vendant depuis le début (sert aux paliers),
                // moins ce qui a été payé pendant les événements (moteur.js)
    palier: DONNEES.paliers[0].id,
    dernierTick: Date.now(),
    grille: grille,
    stock: stock,
    aVendre: aVendre,
    facteurPrix: facteurPrix,
    prixAuto: {},      // id d'un produit → true si son prix se règle tout seul (moteur.js)
    versions: versions,
    reliquatVente: reliquatVente,
    gainsVentes: gainsVentes, // argent rapporté par les ventes de chaque produit
    pollution: 0,      // jauge de pollution mondiale, de 0 à partie.pollutionMax
    greenwashing: {},  // id d'un achat de greenwashing → true quand il est fait
    ticksJoues: 0,     // durée de la partie, en ticks
    produitsVendus: 0, // unités vendues depuis le début
    batimentsConstruits: 0, // bâtiments construits depuis le début
    historique: [],    // [tick, fortune, pollution], un point par minute (écran de fin)
    terminee: false,   // fin de partie (pollution au maximum, rachat ou Mars)
    fin: "pollution",  // quelle fin : "pollution", "rachat" ou "mars"
    offresRachat: 0,   // seuils de partie.rachatSeuils déjà proposés
    prixRachat: 0,     // prix touché à la fin « Rachat »
    bonusMars: 0,      // fortune gagnée au départ pour Mars (fin « Mars »)
    effets: [],        // événements en cours : { id, type, facteur, finTick } (moteur.js)
    prochainEvenement: 0, // tick du prochain événement (0 = pas encore fixé)
    dernierEvenement: "", // id du dernier événement (pas deux fois de suite)
    evenementEnAttente: null, // { id, prix } : tiré, le joueur n'a pas encore choisi
    finEnregistree: false, // score déjà comparé au record ? (voir main.js)
    finPendantAbsence: false, // fin arrivée pendant une absence ?
    ancienRecord: 0,   // record d'avant cette partie, affiché à la fin
    annonces: { pollution: 0, fortune: 0 } // seuils déjà annoncés (voir interface.js)
  };
}

// Quantité d'un produit en stock (0 si le produit n'y figure pas encore,
// par exemple un produit ajouté à la config après une sauvegarde).
function lireStock(etat, idProduit) {
  return etat.stock[idProduit] || 0;
}

// "quantites" est un objet comme { fer: 2, charbon: 1 }.
// Renvoie true si le stock contient au moins ces quantités.
function stockSuffisant(etat, quantites) {
  for (const idProduit in quantites) {
    if (lireStock(etat, idProduit) < quantites[idProduit]) {
      return false;
    }
  }
  return true;
}

// Retire ces quantités du stock (vérifier avant avec stockSuffisant).
function retirerDuStock(etat, quantites) {
  for (const idProduit in quantites) {
    etat.stock[idProduit] = lireStock(etat, idProduit) - quantites[idProduit];
  }
}

// Ajoute ces quantités au stock.
function ajouterAuStock(etat, quantites) {
  for (const idProduit in quantites) {
    etat.stock[idProduit] = lireStock(etat, idProduit) + quantites[idProduit];
  }
}

// Le produit est-il coché « Vendre » ? Si le produit n'existe pas encore
// dans l'état (produit ajouté à la config après une sauvegarde), on
// prend la valeur par défaut de la config.
function estAVendre(etat, idProduit) {
  if (etat.aVendre[idProduit] === undefined) {
    return DONNEES.produits[idProduit].venduParDefaut;
  }
  return etat.aVendre[idProduit];
}

// Prix choisi par le joueur pour ce produit (1 = prix de base).
// 1 par défaut, par exemple pour un produit ajouté à la config.
function lireFacteurPrix(etat, idProduit) {
  return etat.facteurPrix[idProduit] || 1;
}

// Nombre de nouvelles versions sorties pour ce produit (0 = l'original).
function lireVersion(etat, idProduit) {
  return etat.versions[idProduit] || 0;
}

// Renvoie la case de la grille en (x, y), ou undefined si hors grille.
function lireCase(etat, x, y) {
  if (y < 0 || y >= etat.grille.length) return undefined;
  if (x < 0 || x >= etat.grille[y].length) return undefined;
  return etat.grille[y][x];
}
