// =====================================================================
// sauvegarde.js : enregistrer la partie dans le navigateur et la relire.
// ---------------------------------------------------------------------
// On utilise le « localStorage » : une petite mémoire propre au
// navigateur, qui survit à la fermeture de l'onglet. On y range l'état
// de la partie sous forme de texte JSON.
//
// Ce fichier ne touche pas à la page HTML et ne contient aucune règle
// du jeu : il ne fait qu'écrire et lire.
// =====================================================================

// Enregistre la partie. Renvoie true si ça a marché.
// (Ça peut échouer : navigation privée, mémoire pleine…)
function sauvegarderPartie(etat) {
  try {
    localStorage.setItem(DONNEES.partie.cleSauvegarde, JSON.stringify(etat));
    return true;
  } catch (erreur) {
    return false;
  }
}

// Relit la sauvegarde. Renvoie un objet :
//   { etat: ... , statut: "ok" }          → partie retrouvée
//   { etat: null, statut: "aucune" }      → pas de sauvegarde : nouvelle partie
//   { etat: null, statut: "illisible" }   → sauvegarde abîmée ou d'un autre
//                                           format : nouvelle partie
function chargerPartie() {
  let texte;
  try {
    texte = localStorage.getItem(DONNEES.partie.cleSauvegarde);
  } catch (erreur) {
    // Stockage inaccessible : nouvelle partie, qui ne pourra pas être
    // sauvegardée non plus (main.js prévient alors le joueur).
    return { etat: null, statut: "aucune" };
  }
  if (!texte) {
    return { etat: null, statut: "aucune" };
  }

  let donnees;
  try {
    donnees = JSON.parse(texte);
  } catch (erreur) {
    donnees = null; // texte qui n'est pas du JSON
  }

  // Sauvegarde abîmée ou d'un autre format : on ne sait pas la lire.
  // (Quand VERSION_ETAT passera à 2, c'est ici qu'on convertira les
  // sauvegardes de la version 1.)
  if (!donnees || donnees.version !== VERSION_ETAT) {
    garderCopieIllisible(texte);
    return { etat: null, statut: "illisible" };
  }

  return { etat: reparerEtat(donnees), statut: "ok" };
}

// ---------------------------------------------------------------------
// Mode admin (bac à sable)
// ---------------------------------------------------------------------
// En mode admin (voir admin.js), la partie est rangée à part, dans le
// « sessionStorage » : une mémoire qui ne sert qu'à cet onglet et qui
// s'efface quand on le ferme. La vraie sauvegarde n'est jamais touchée.

// Enregistre la partie du bac à sable. Renvoie true si ça a marché.
function sauvegarderPartieAdmin(etat) {
  try {
    sessionStorage.setItem(DONNEES.partie.cleAdmin, JSON.stringify(etat));
    return true;
  } catch (erreur) {
    return false;
  }
}

// Relit la partie du bac à sable (même réponse que chargerPartie). S'il
// n'y en a pas encore, on part d'une copie de la vraie partie, en la
// LISANT seulement : pas chargerPartie(), qui écrit dans le localStorage
// quand la sauvegarde est illisible (garderCopieIllisible).
function chargerPartieAdmin() {
  let donnees = null;
  try {
    donnees = JSON.parse(sessionStorage.getItem(DONNEES.partie.cleAdmin));
  } catch (erreur) {
    donnees = null;
  }
  if (!donnees || donnees.version !== VERSION_ETAT) {
    try {
      donnees = JSON.parse(localStorage.getItem(DONNEES.partie.cleSauvegarde));
    } catch (erreur) {
      donnees = null; // stockage refusé, ou texte qui n'est pas du JSON
    }
  }
  if (donnees && donnees.version === VERSION_ETAT) {
    return { etat: reparerEtat(donnees), statut: "ok" };
  }
  return { etat: null, statut: "aucune" }; // partie neuve dans le bac à sable
}

// Oublie la partie du bac à sable.
function effacerPartieAdmin() {
  try {
    sessionStorage.removeItem(DONNEES.partie.cleAdmin);
  } catch (erreur) {
    // Rien à oublier.
  }
}

// Efface la sauvegarde (secours de « Nouvelle planète », quand la
// nouvelle partie n'a pas pu être enregistrée par-dessus).
function effacerPartie() {
  try {
    localStorage.removeItem(DONNEES.partie.cleSauvegarde);
  } catch (erreur) {
    // Stockage inaccessible : il n'y a de toute façon rien à relire.
  }
}

// La nouvelle partie va écraser la sauvegarde illisible : on en garde
// d'abord une copie sous un autre nom, pour ne rien perdre pour de bon.
// (Exemple : une vieille copie du jeu ouverte sur une sauvegarde récente.)
function garderCopieIllisible(texte) {
  try {
    localStorage.setItem(DONNEES.partie.cleSauvegardeIllisible, texte);
  } catch (erreur) {
    // Tant pis : on ne peut rien faire de plus.
  }
}

// Fabrique un état propre à partir d'une sauvegarde.
// On part d'une partie neuve et on recopie seulement ce qui est valide.
// Ainsi :
// - un produit ajouté à la config depuis la sauvegarde reçoit sa valeur
//   par défaut ;
// - un bâtiment ou une recette retiré de la config disparaît sans planter.
function reparerEtat(sauve) {
  const etat = creerEtatInitial();

  if (estUnNombre(sauve.argent)) etat.argent = Math.max(0, sauve.argent);
  if (estUnNombre(sauve.fortune)) etat.fortune = Math.max(0, sauve.fortune);
  if (estUnNombre(sauve.dernierTick)) etat.dernierTick = sauve.dernierTick;
  if (DONNEES.paliers.some(function (p) { return p.id === sauve.palier; })) {
    etat.palier = sauve.palier;
  }

  // Fin de partie et statistiques.
  if (typeof sauve.terminee === "boolean") etat.terminee = sauve.terminee;
  if (typeof sauve.finEnregistree === "boolean") etat.finEnregistree = sauve.finEnregistree;
  if (typeof sauve.finPendantAbsence === "boolean") etat.finPendantAbsence = sauve.finPendantAbsence;
  if (["pollution", "rachat", "mars"].indexOf(sauve.fin) !== -1) etat.fin = sauve.fin;
  if (estUnNombre(sauve.offresRachat)) {
    etat.offresRachat = borner(Math.floor(sauve.offresRachat), 0, DONNEES.partie.rachatSeuils.length);
  }
  if (estUnNombre(sauve.prixRachat)) etat.prixRachat = Math.max(0, sauve.prixRachat);
  if (estUnNombre(sauve.bonusMars)) etat.bonusMars = Math.max(0, sauve.bonusMars);

  // Événements : seulement des effets valides, d'un événement qui existe.
  if (Array.isArray(sauve.effets)) {
    etat.effets = sauve.effets.filter(function (effet) {
      return effet && DONNEES.evenements[effet.id] &&
        (effet.type === "vitesse" || effet.type === "demande") &&
        estUnNombre(effet.facteur) && effet.facteur > 0 && effet.facteur <= 1 &&
        estUnNombre(effet.finTick);
    }).map(function (effet) {
      // Une fin trop lointaine (sauvegarde abîmée) est ramenée à la
      // durée normale de l'événement.
      const finMax = (estUnNombre(sauve.ticksJoues) ? sauve.ticksJoues : 0) + DONNEES.evenements[effet.id].dureeTicks;
      return { id: effet.id, type: effet.type, facteur: effet.facteur, finTick: Math.min(effet.finTick, finMax) };
    });
  }
  // Un événement qui attendait la réponse du joueur (seulement s'il a un prix).
  const attente = sauve.evenementEnAttente;
  if (attente && DONNEES.evenements[attente.id] && DONNEES.evenements[attente.id].prixPerte &&
      estUnNombre(attente.prix) && attente.prix > 0) {
    etat.evenementEnAttente = { id: attente.id, prix: attente.prix };
  }
  if (estUnNombre(sauve.prochainEvenement)) etat.prochainEvenement = Math.max(0, Math.floor(sauve.prochainEvenement));
  if (DONNEES.evenements[sauve.dernierEvenement]) etat.dernierEvenement = sauve.dernierEvenement;
  if (estUnNombre(sauve.ticksJoues)) etat.ticksJoues = Math.max(0, Math.floor(sauve.ticksJoues));
  if (estUnNombre(sauve.produitsVendus)) etat.produitsVendus = Math.max(0, Math.floor(sauve.produitsVendus));
  if (estUnNombre(sauve.batimentsConstruits)) etat.batimentsConstruits = Math.max(0, Math.floor(sauve.batimentsConstruits));
  // Historique : seulement des points [tick, fortune, pollution] valides,
  // et pas plus que le maximum (les derniers).
  if (Array.isArray(sauve.historique)) {
    etat.historique = sauve.historique.filter(function (point) {
      return Array.isArray(point) && point.length === 3 &&
        estUnNombre(point[0]) && estUnNombre(point[1]) && estUnNombre(point[2]);
    }).slice(-DONNEES.partie.pointsHistoriqueMax);
  }
  if (estUnNombre(sauve.ancienRecord)) etat.ancienRecord = Math.max(0, sauve.ancienRecord);

  // Annonces déjà faites (pour ne pas les répéter au rechargement).
  if (sauve.annonces && estUnNombre(sauve.annonces.pollution)) etat.annonces.pollution = Math.max(0, sauve.annonces.pollution);
  if (sauve.annonces && estUnNombre(sauve.annonces.fortune)) etat.annonces.fortune = Math.max(0, sauve.annonces.fortune);

  // Greenwashing : seulement les achats qui existent encore dans la config.
  for (const idAchat in DONNEES.greenwashing) {
    if (sauve.greenwashing && sauve.greenwashing[idAchat] === true) {
      etat.greenwashing[idAchat] = true;
    }
  }

  // Pollution mondiale : entre 0 et la fin de partie.
  if (estUnNombre(sauve.pollution)) {
    // (pollutionFin : la fin a pu être repoussée par le lobbying ; les
    // achats sont lus juste au-dessus.)
    etat.pollution = borner(sauve.pollution, 0, pollutionFin(etat));
  }

  // Par produit (seulement ceux qui existent encore) : stock, case
  // « Vendre », prix choisi, versions sorties, reliquat de demande,
  // argent déjà rapporté par ses ventes.
  for (const idProduit in etat.stock) {
    // Un stock est toujours un nombre entier positif.
    if (sauve.stock && estUnNombre(sauve.stock[idProduit])) {
      etat.stock[idProduit] = Math.max(0, Math.floor(sauve.stock[idProduit]));
    }
    if (sauve.aVendre && typeof sauve.aVendre[idProduit] === "boolean") {
      etat.aVendre[idProduit] = sauve.aVendre[idProduit];
    }
    // Prix : dans les limites de la config (elles ont pu changer).
    if (sauve.facteurPrix && estUnNombre(sauve.facteurPrix[idProduit])) {
      etat.facteurPrix[idProduit] = borner(sauve.facteurPrix[idProduit],
        DONNEES.partie.facteurPrixMin, DONNEES.partie.facteurPrixMax);
    }
    // Versions : un nombre entier, pas plus que de versions dans la config.
    if (sauve.versions && estUnNombre(sauve.versions[idProduit])) {
      const nbVersions = (DONNEES.produits[idProduit].versions || []).length;
      etat.versions[idProduit] = borner(Math.floor(sauve.versions[idProduit]), 0, nbVersions);
    }
    if (sauve.reliquatVente && estUnNombre(sauve.reliquatVente[idProduit])) {
      etat.reliquatVente[idProduit] = borner(sauve.reliquatVente[idProduit], 0, 1);
    }
    // (Absent des anciennes sauvegardes : on repart de 0.)
    if (sauve.gainsVentes && estUnNombre(sauve.gainsVentes[idProduit])) {
      etat.gainsVentes[idProduit] = Math.max(0, sauve.gainsVentes[idProduit]);
    }
    // Prix automatique : seulement « true », et seulement pour un produit
    // en vente (absent des anciennes sauvegardes).
    if (sauve.prixAuto && sauve.prixAuto[idProduit] === true && etat.aVendre[idProduit] === true) {
      etat.prixAuto[idProduit] = true;
    }
  }

  // Grille : on garde la taille de la sauvegarde (elle pourra avoir été
  // agrandie), bornée entre la taille de départ et la taille maximale,
  // et on recopie chaque bâtiment valide.
  if (Array.isArray(sauve.grille)) {
    // La largeur est celle de la ligne la plus longue.
    let largeurSauvee = 0;
    for (const ligneSauvee of sauve.grille) {
      if (Array.isArray(ligneSauvee)) largeurSauvee = Math.max(largeurSauvee, ligneSauvee.length);
    }
    const hauteur = borner(sauve.grille.length, DONNEES.partie.grilleDepart, DONNEES.partie.grilleMax);
    const largeur = borner(largeurSauvee, DONNEES.partie.grilleDepart, DONNEES.partie.grilleMax);

    etat.grille = [];
    for (let y = 0; y < hauteur; y++) {
      const ligne = [];
      for (let x = 0; x < largeur; x++) {
        const ligneSauvee = Array.isArray(sauve.grille[y]) ? sauve.grille[y] : [];
        ligne.push(reparerCase(ligneSauvee[x]));
      }
      etat.grille.push(ligne);
    }
  }

  // Ancienne sauvegarde sans ce compteur : on compte au moins les
  // bâtiments encore sur la grille (mieux que « 0 » sur l'écran de fin).
  if (!estUnNombre(sauve.batimentsConstruits)) {
    for (const ligne of etat.grille) {
      for (const caseGrille of ligne) {
        if (caseGrille) etat.batimentsConstruits++;
      }
    }
  }

  return etat;
}

// Renvoie une case de grille valide (un bâtiment propre, ou null).
function reparerCase(caseSauvee) {
  if (!caseSauvee || !DONNEES.batiments[caseSauvee.batiment]) {
    return null; // case vide, ou bâtiment qui n'existe plus dans la config
  }

  const batiment = DONNEES.batiments[caseSauvee.batiment];

  // Bâtiment de support : il n'a ni recette ni fabrication.
  if (batiment.recettes.length === 0) {
    return { batiment: caseSauvee.batiment, recette: null, progression: 0, enCours: false, enAttente: false, fabrications: 0 };
  }

  // Recette disparue ou interdite pour ce bâtiment : on prend la première.
  let recette = caseSauvee.recette;
  if (batiment.recettes.indexOf(recette) === -1) {
    recette = batiment.recettes[0];
  }

  // La progression doit être entre 0 et la durée de la recette (exclue).
  // Sinon la fabrication repart de zéro.
  let progression = caseSauvee.progression;
  if (recette !== caseSauvee.recette || !estUnNombre(progression) ||
      progression < 0 || progression >= DONNEES.recettes[recette].dureeTicks) {
    progression = 0;
  }

  // enCours : les ingrédients ont-ils déjà été pris ? Les sauvegardes
  // d'avant l'étape 5 n'ont pas ce champ : une fabrication commencée
  // (progression > 0) avait forcément pris ses ingrédients.
  let enCours = (typeof caseSauvee.enCours === "boolean") ? caseSauvee.enCours : progression > 0;
  if (progression === 0 && recette !== caseSauvee.recette) enCours = false;
  // Ingrédients pas encore pris : la fabrication n'a pas pu avancer.
  if (!enCours) progression = 0;

  return {
    batiment: caseSauvee.batiment,
    recette: recette,
    progression: progression,
    enCours: enCours,
    enAttente: caseSauvee.enAttente === true,
    // Nombre de fabrications terminées (pour les animations seulement).
    fabrications: (estUnNombre(caseSauvee.fabrications) && caseSauvee.fabrications >= 0) ? caseSauvee.fabrications : 0
  };
}

// ---------------------------------------------------------------------
// Meilleur score
// ---------------------------------------------------------------------
// Rangé à part (partie.cleRecord) : il survit aux nouvelles parties.

// Le meilleur score enregistré, ou 0 s'il n'y en a pas (ou s'il est illisible).
function lireRecord() {
  try {
    const valeur = Number(localStorage.getItem(DONNEES.partie.cleRecord));
    return (isFinite(valeur) && valeur > 0) ? valeur : 0;
  } catch (erreur) {
    return 0; // stockage inaccessible
  }
}

// Enregistre un nouveau meilleur score. Renvoie true si ça a marché.
function enregistrerRecord(score) {
  try {
    localStorage.setItem(DONNEES.partie.cleRecord, String(score));
    return true;
  } catch (erreur) {
    return false;
  }
}

// Vrai si la valeur est un vrai nombre (ni texte, ni NaN, ni infini).
function estUnNombre(valeur) {
  return typeof valeur === "number" && isFinite(valeur);
}

// Ramène un nombre entre un minimum et un maximum.
// Ex. : borner(20, 6, 12) → 12 ; borner(0, 6, 12) → 6.
function borner(valeur, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, valeur));
}
