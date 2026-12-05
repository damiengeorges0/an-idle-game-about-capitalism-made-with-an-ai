// =====================================================================
// moteur.js : les règles du jeu.
// ---------------------------------------------------------------------
// Ce fichier ne touche JAMAIS à la page HTML : il ne fait que modifier
// l'état. C'est ce qui permet de rejouer des milliers de ticks d'un coup
// pour les gains hors ligne (voir rattraperTemps).
// =====================================================================


// ---------------------------------------------------------------------
// Vitesse des bâtiments (voisinage)
// ---------------------------------------------------------------------

// Vitesse d'un bâtiment : combien sa progression avance à chaque tick.
// 1 = vitesse normale, 1.2 = 20 % plus vite, 0.9 = 10 % plus lent.
function vitesseBatiment(etat, x, y) {
  const caseGrille = lireCase(etat, x, y);
  if (!caseGrille) return 1;
  return detailVitesse(etat, x, y, caseGrille.batiment).vitesse;
}

// Les 4 voisins d'une case : les cases qui touchent un de ses côtés.
const DIRECTIONS_VOISINS = [
  { dx: 0, dy: -1 }, // en haut
  { dx: 1, dy: 0 },  // à droite
  { dx: 0, dy: 1 },  // en bas
  { dx: -1, dy: 0 }  // à gauche
];

// Calcule la vitesse qu'aurait le bâtiment "idBatiment" sur la case
// (x, y), et la liste des voisins qui l'influencent.
// On peut l'appeler pour une case vide : c'est ainsi que l'interface
// montre la vitesse AVANT de construire.
// Renvoie : { vitesse: 1.1, effets: [{ batiment: "mine_fer", valeur: 0.2 }, ...] }
// (valeur positive = bonus, négative = pollution)
function detailVitesse(etat, x, y, idBatiment) {
  const type = DONNEES.batiments[idBatiment].type;
  const effets = [];

  for (const d of DIRECTIONS_VOISINS) {
    const voisin = lireCase(etat, x + d.dx, y + d.dy);
    if (!voisin) continue; // case vide ou hors de la grille

    const defVoisin = DONNEES.batiments[voisin.batiment];

    // Bonus que ce voisin donne à notre bâtiment.
    for (const bonus of defVoisin.bonusVoisins || []) {
      const viseCeBatiment = (bonus.batiments || []).indexOf(idBatiment) !== -1;
      const viseCeType = (bonus.types || []).indexOf(type) !== -1;
      // Number(...) || 0 : un bonus mal écrit dans la config (texte,
      // faute de frappe) compte pour 0 au lieu de fausser le calcul.
      if (viseCeBatiment || viseCeType) {
        effets.push({ batiment: voisin.batiment, valeur: Number(bonus.bonus) || 0 });
      }
    }

    // Pollution de ce voisin.
    if (defVoisin.pollutionLocale) {
      effets.push({ batiment: voisin.batiment, valeur: -(Number(defVoisin.pollutionLocale) || 0) });
    }
  }

  // Vitesse = 1 + somme des effets, jamais sous le minimum.
  let vitesse = 1;
  for (const effet of effets) vitesse += effet.valeur;
  vitesse = Math.max(DONNEES.partie.vitesseMin, vitesse);

  return { vitesse: vitesse, effets: effets };
}

// ---------------------------------------------------------------------
// Prix, demande et pollution mondiale
// ---------------------------------------------------------------------

// Prix de vente d'une unité de produit :
//   prix de base × (1 + bonus des nouvelles versions) × prix choisi.
// Ex. : panneau à 20 $, 1 nouvelle version (+25 %), prix choisi × 1,2
//       → 20 × 1,25 × 1,2 = 30 $.
// Arrondi au centime.
function prixVente(etat, idProduit) {
  const produit = DONNEES.produits[idProduit];
  const bonusVersions = 1 + lireVersion(etat, idProduit) * DONNEES.partie.bonusPrixVersion;
  const prix = produit.prixVente * bonusVersions * lireFacteurPrix(etat, idProduit);
  return Math.round(prix * 100) / 100;
}

// Multiplicateur de demande commun à tous les produits :
//   1 + bonus de chaque bureau marketing posé + bonus du greenwashing.
// Ex. : 2 bureaux (+15 % chacun) et un logo vert (+5 %) → 1,35.
function multiplicateurDemande(etat) {
  let multiplicateur = 1;

  for (const ligne of etat.grille) {
    for (const caseGrille of ligne) {
      if (caseGrille) multiplicateur += Number(DONNEES.batiments[caseGrille.batiment].bonusDemande) || 0;
    }
  }
  for (const idAchat in DONNEES.greenwashing) {
    if (etat.greenwashing[idAchat]) multiplicateur += Number(DONNEES.greenwashing[idAchat].bonusDemande) || 0;
  }
  // Un événement en cours (scandale) peut faire baisser la demande.
  return multiplicateur * facteurEvenements(etat, "demande");
}

// Combien d'unités de ce produit les clients achètent par tick, au prix
// choisi par le joueur. Plus le prix est haut, plus la demande baisse :
//   demande de base × multiplicateur ÷ facteur de prix ^ élasticité
// (Le bonus des nouvelles versions ne fait PAS baisser la demande :
// c'est ce qui rend l'obsolescence rentable.)
// "multiplicateur" : ce que renvoie multiplicateurDemande().
function demandeParTick(etat, idProduit, multiplicateur) {
  const demandeBase = Number(DONNEES.produits[idProduit].demande) || 0;
  const facteur = lireFacteurPrix(etat, idProduit);
  return demandeBase * multiplicateur / Math.pow(facteur, elasticite(etat));
}

// L'élasticité de la demande : partie.elasticite, moins la baisse des
// achats « reductionElasticite » (label vert : les clients regardent
// moins le prix). Jamais sous 0,5.
function elasticite(etat) {
  let valeur = DONNEES.partie.elasticite;
  for (const idAchat in DONNEES.greenwashing) {
    if (etat.greenwashing[idAchat]) valeur -= Number(DONNEES.greenwashing[idAchat].reductionElasticite) || 0;
  }
  return Math.max(0.5, valeur);
}

// Ajoute de la pollution à la jauge mondiale (sans dépasser la fin).
function ajouterPollution(etat, quantite) {
  etat.pollution = Math.min(pollutionFin(etat), etat.pollution + quantite);
}

// La pollution à laquelle la partie se termine : partie.pollutionMax,
// plus les achats « relevementSeuil » (lobbying : le seuil légal a été
// relevé, la planète n'a pas été prévenue).
function pollutionFin(etat) {
  let fin = DONNEES.partie.pollutionMax;
  for (const idAchat in DONNEES.greenwashing) {
    if (etat.greenwashing[idAchat]) fin += Number(DONNEES.greenwashing[idAchat].relevementSeuil) || 0;
  }
  return fin;
}

// La part de la fortune donnée aux associations (bilan de fin, rapport
// RSE) : partie.tauxDonsFin, ou plus avec un achat « tauxDons ».
function tauxDons(etat) {
  let taux = DONNEES.partie.tauxDonsFin;
  for (const idAchat in DONNEES.greenwashing) {
    const achat = DONNEES.greenwashing[idAchat];
    if (etat.greenwashing[idAchat] && achat.tauxDons > taux) taux = achat.tauxDons;
  }
  return taux;
}

// Ce que la jauge de pollution doit AFFICHER, après greenwashing.
// Renvoie { valeur: 12.6, verte: true, masquee: false }.
// La vraie valeur, elle, reste etat.pollution.
function pollutionAffichee(etat) {
  let valeur = etat.pollution;
  let verte = false;
  let masquee = false;

  for (const idAchat in DONNEES.greenwashing) {
    if (!etat.greenwashing[idAchat]) continue;
    const achat = DONNEES.greenwashing[idAchat];
    valeur = valeur * (1 - (Number(achat.reductionAffichee) || 0));
    if (achat.jaugeVerte) verte = true;
    if (achat.masqueJauge) masquee = true;
  }
  return { valeur: Math.max(0, valeur), verte: verte, masquee: masquee };
}

// Nom actuel d'un produit : celui de sa dernière version sortie
// (« Panneau connecté Pro »), ou son nom d'origine.
function nomProduit(etat, idProduit) {
  const produit = DONNEES.produits[idProduit];
  const version = lireVersion(etat, idProduit);
  if (version > 0 && produit.versions && produit.versions[version - 1]) {
    return produit.versions[version - 1].nom;
  }
  return produit.nom;
}

// La prochaine version que le joueur peut sortir ({ nom, prix }), ou
// null s'il n'y en a plus (ou si le produit n'en a pas).
function versionSuivante(etat, idProduit) {
  const versions = DONNEES.produits[idProduit].versions || [];
  return versions[lireVersion(etat, idProduit)] || null;
}


// ---------------------------------------------------------------------
// Le tick : ce qui se passe à chaque seconde de jeu
// ---------------------------------------------------------------------

// "conditions" (facultatif) : ce que renvoie preparerTicks(). S'il est
// absent, on le calcule.
// Une fois la partie terminée, plus rien ne bouge.
function avancerUnTick(etat, conditions) {
  if (etat.terminee) return;
  // La jauge a pu être remplie entre deux ticks (stock jeté par une
  // nouvelle version) : la partie se termine sans produire ni vendre.
  if (etat.pollution >= pollutionFin(etat)) {
    etat.terminee = true;
    noterHistorique(etat); // le dernier point de la courbe (pollution à 100 %)
    return;
  }
  conditions = conditions || preparerTicks(etat);
  produire(etat, conditions.vitesses);
  vendre(etat, conditions.multiplicateurDemande);
  ajusterPrixAuto(etat);
  debloquerPaliers(etat);
  etat.ticksJoues += 1;

  // 4. Fin de partie : la jauge de pollution est pleine.
  if (etat.pollution >= pollutionFin(etat)) {
    etat.terminee = true;
  }

  // 5. Un point d'historique par minute, et un dernier à la fin.
  if (etat.terminee || etat.ticksJoues % DONNEES.partie.ticksParPointHistorique === 0) {
    noterHistorique(etat);
  }
}

// Ajoute un point [tick, fortune, pollution] à l'historique (il sert
// seulement à dessiner la courbe de l'écran de fin). Si la liste devient
// trop longue (très longue partie), on garde un point sur deux : la
// courbe reste la même, en moins détaillée.
function noterHistorique(etat) {
  etat.historique.push([etat.ticksJoues, Math.floor(etat.fortune), etat.pollution]);
  if (etat.historique.length > DONNEES.partie.pointsHistoriqueMax) {
    etat.historique = etat.historique.filter(function (point, i) {
      return i % 2 === 1 || i === etat.historique.length - 1;
    });
  }
}

// Ce qui ne change pas pendant une série de ticks : la vitesse de chaque
// case et le multiplicateur de demande. La grille et les achats ne
// bougent pas pendant qu'on joue des ticks (le joueur agit entre deux
// ticks), donc on les calcule une seule fois pour toute la série : c'est
// ce qui rend les gains hors ligne rapides (des milliers de ticks d'un coup).
// Les effets des événements (grève, canicule…) ont une fin : "jusqua"
// est le tick où le premier se termine, pour recalculer à ce moment-là
// (voir rattraperTemps).
function preparerTicks(etat) {
  // Les effets terminés sont oubliés.
  etat.effets = etat.effets.filter(function (effet) { return effet.finTick > etat.ticksJoues; });
  const facteurVitesse = facteurEvenements(etat, "vitesse");
  const vitesses = calculerVitesses(etat).map(function (ligne) {
    return ligne.map(function (vitesse) { return vitesse * facteurVitesse; });
  });
  let jusqua = Infinity;
  for (const effet of etat.effets) jusqua = Math.min(jusqua, effet.finTick);
  return {
    vitesses: vitesses,
    multiplicateurDemande: multiplicateurDemande(etat),
    jusqua: jusqua
  };
}

// Vitesse de chaque case de la grille : vitesses[y][x].
function calculerVitesses(etat) {
  const vitesses = [];
  for (let y = 0; y < etat.grille.length; y++) {
    const ligne = [];
    for (let x = 0; x < etat.grille[y].length; x++) {
      ligne.push(vitesseBatiment(etat, x, y));
    }
    vitesses.push(ligne);
  }
  return vitesses;
}

// Joue tous les ticks écoulés depuis etat.dernierTick jusqu'à "maintenant"
// (une date en millisecondes, comme Date.now()).
// Sert à la fois :
// - pendant le jeu, quand le navigateur a ralenti la page (onglet caché) ;
// - au chargement, pour les gains hors ligne.
// Le temps rattrapé est plafonné à DONNEES.partie.absenceMaxMs.
// "enAbsence" : le joueur n'était pas là (onglet caché, page fermée,
// ordinateur en veille). L'usine s'arrête alors quand la pollution
// atteint DONNEES.partie.pollutionMaxAbsence : la fin du monde se joue
// toujours devant le joueur, jamais pendant qu'il dort.
// Renvoie un bilan : { dureeMs, ticks, plafonne, pause, argentGagne, pollutionAjoutee }
// ("ticks" compte les ticks écoulés, même ceux sautés après la fin de
// partie ou pendant la pause ; "pause" : l'usine s'est arrêtée en route).
function rattraperTemps(etat, maintenant, enAbsence) {
  const dureeTick = DONNEES.partie.dureeTickMs;
  const argentAvant = etat.argent;
  const pollutionAvant = etat.pollution;
  let ecart = maintenant - etat.dernierTick;

  // Horloge de l'ordinateur reculée : on repart de maintenant.
  if (ecart < 0) {
    etat.dernierTick = maintenant;
    ecart = 0;
  }

  // Absence trop longue : on ne joue que le maximum autorisé, et le
  // reste du temps est perdu.
  let plafonne = false;
  if (ecart > DONNEES.partie.absenceMaxMs) {
    plafonne = true;
    etat.dernierTick = maintenant - DONNEES.partie.absenceMaxMs;
  }

  // Vitesses et demande sont calculées une fois pour toute la série.
  const ticks = Math.floor((maintenant - etat.dernierTick) / dureeTick);
  const conditions = preparerTicks(etat);
  // On s'arrête au tick exact où la partie se termine : la fortune est
  // comptée jusqu'à ce moment-là. Pendant une absence, on s'arrête plus
  // tôt, à la limite de pollution (le temps restant est perdu, comme
  // au-delà de absenceMaxMs).
  const limite = enAbsence === true ? DONNEES.partie.pollutionMaxAbsence : Infinity;
  let pause = false;
  let conditionsEnCours = conditions;
  for (let i = 0; i < ticks && !etat.terminee; i++) {
    if (etat.pollution >= limite) {
      pause = true;
      break;
    }
    // Un événement vient de se terminer : vitesses et demande changent.
    if (etat.ticksJoues >= conditionsEnCours.jusqua) conditionsEnCours = preparerTicks(etat);
    avancerUnTick(etat, conditionsEnCours);
  }

  // On avance l'horloge du nombre exact de ticks écoulés (et non pas à
  // "maintenant") pour ne pas perdre les fractions de tick. Si la partie
  // s'est terminée en route, les ticks restants sont simplement sautés.
  etat.dernierTick += ticks * dureeTick;

  return {
    dureeMs: ecart,
    ticks: ticks,
    plafonne: plafonne,
    pause: pause,
    argentGagne: etat.argent - argentAvant,
    pollutionAjoutee: etat.pollution - pollutionAvant
  };
}

// 1. Production : on parcourt la grille dans le sens de lecture
//    (ligne par ligne, de gauche à droite). En cas de pénurie, les
//    bâtiments en haut à gauche sont servis en premier.
//    "vitesses" vient de calculerVitesses() (via preparerTicks).
function produire(etat, vitesses) {
  for (let y = 0; y < etat.grille.length; y++) {
    for (let x = 0; x < etat.grille[y].length; x++) {
      const caseGrille = etat.grille[y][x];

      // Case vide ou bâtiment sans recette (support) : rien à produire.
      if (caseGrille === null || !caseGrille.recette) continue;

      avancerFabrication(etat, caseGrille, vitesses[y][x]);
    }
  }
}

// Fait avancer la fabrication d'un bâtiment de "avance" (sa vitesse).
// Exemple : une mine à 1,2 (bonus de 20 %) avec une recette d'1 tick
// produit 1 fer à chaque tick, et un 2e tous les 5 ticks : ce qui
// dépasse la fin d'une fabrication compte pour la suivante.
function avancerFabrication(etat, caseGrille, avance) {
  const recette = DONNEES.recettes[caseGrille.recette];

  // Sécurité : avec une durée nulle, négative ou absente dans la config
  // (ou une vitesse qui n'est pas un nombre), la boucle ci-dessous ne
  // s'arrêterait jamais et la page se figerait. On ne produit rien.
  if (!(recette.dureeTicks > 0) || !(avance > 0) || !isFinite(avance)) return;

  while (true) {
    // Début d'une fabrication : on prend les ingrédients maintenant,
    // pour que deux ateliers ne comptent pas sur le même stock.
    if (!caseGrille.enCours) {
      if (!stockSuffisant(etat, recette.entrees)) {
        caseGrille.enAttente = true; // il manque des matières
        return;
      }
      retirerDuStock(etat, recette.entrees);
      caseGrille.enCours = true;
      caseGrille.enAttente = false;
    }

    // Pas assez d'avance pour finir : on avance et on s'arrête là.
    const reste = recette.dureeTicks - caseGrille.progression;
    if (avance < reste) {
      caseGrille.progression += avance;
      return;
    }

    // Fabrication terminée : on livre le résultat, et la planète paie.
    // S'il reste de l'avance, la boucle recommence une nouvelle fabrication.
    avance -= reste;
    ajouterAuStock(etat, recette.sorties);
    ajouterPollution(etat, Number(DONNEES.batiments[caseGrille.batiment].pollutionMondiale) || 0);
    caseGrille.progression = 0;
    caseGrille.enCours = false;
    // Compteur des fabrications terminées : l'interface s'en sert pour
    // faire « sortir » un objet du bâtiment (il ne change pas les règles).
    caseGrille.fabrications = (caseGrille.fabrications || 0) + 1;
    if (avance <= 0) return;
  }
}

// 2. Vente : pour chaque produit coché « Vendre », les clients achètent
//    au plus « demandeParTick » unités, au prix choisi. Le reste attend
//    en stock.
//    La demande peut être fractionnaire (0,4 unité par tick) alors qu'on
//    vend des unités entières : la fraction non vendue est gardée dans
//    etat.reliquatVente et s'ajoute au tick suivant. Ex. : 0,4 par tick
//    → une vente aux ticks 3, 5, 8, 10… (soit bien 0,4 par tick en moyenne).
//    Quand c'est le stock qui manque, la demande non servie est perdue :
//    on ne garde que la fraction d'unité (sinon on vendrait plus que la
//    demande affichée au tick suivant).
//    "multiplicateur" : ce que renvoie multiplicateurDemande().
function vendre(etat, multiplicateur) {
  for (const idProduit in DONNEES.produits) {
    if (!estAVendre(etat, idProduit)) continue;

    const capacite = (etat.reliquatVente[idProduit] || 0) + demandeParTick(etat, idProduit, multiplicateur);
    const possible = Math.floor(capacite);
    const quantite = Math.min(lireStock(etat, idProduit), possible);
    // "|| 0" : une demande mal écrite dans la config (NaN) ne doit pas
    // contaminer l'état.
    etat.reliquatVente[idProduit] = (capacite - possible) || 0;
    // !(quantite > 0) écarte aussi NaN (une comparaison avec NaN est
    // toujours fausse).
    if (!(quantite > 0)) continue;

    const gain = quantite * prixVente(etat, idProduit);
    etat.stock[idProduit] -= quantite;
    etat.produitsVendus += quantite;
    etat.argent += gain;
    etat.fortune += gain; // la fortune compte tout ce qui a été gagné
    etat.gainsVentes[idProduit] = (etat.gainsVentes[idProduit] || 0) + gain;
  }
}

// Tarification dynamique (achat « prixAuto ») : tous les
// partie.prixAutoIntervalle ticks, le prix de chaque produit en « Auto »
// (et en vente) bouge d'un cran : plus cher si le stock est presque vide
// (les clients achètent plus vite qu'on ne produit), moins cher s'il
// s'accumule. Le prix se cale ainsi là où la demande égale la
// production : tout se vend, au prix le plus haut possible.
function ajusterPrixAuto(etat) {
  const partie = DONNEES.partie;
  if (etat.ticksJoues % partie.prixAutoIntervalle !== 0) return;
  if (!aPrixAuto(etat)) return;
  for (const idProduit in etat.prixAuto) {
    const produit = DONNEES.produits[idProduit];
    if (!etat.prixAuto[idProduit] || !produit || produit.palier > etat.palier) continue;
    if (!estAVendre(etat, idProduit)) continue;
    const stock = lireStock(etat, idProduit);
    // (changerPrix refuse de dépasser le prix minimum ou maximum.)
    if (stock > partie.prixAutoStockHaut) changerPrix(etat, idProduit, -1);
    else if (stock < partie.prixAutoStockBas) changerPrix(etat, idProduit, 1);
  }
}

// Le joueur a-t-il acheté la tarification dynamique ?
function aPrixAuto(etat) {
  for (const idAchat in DONNEES.greenwashing) {
    if (etat.greenwashing[idAchat] && DONNEES.greenwashing[idAchat].prixAuto) return true;
  }
  return false;
}

// Le joueur coche ou décoche « Auto » pour un produit. Cocher met aussi
// le produit en vente (un prix automatique sans vente ne sert à rien).
function reglerPrixAuto(etat, idProduit, actif) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  if (!aPrixAuto(etat)) return { ok: false, message: "pasEncoreDisponible" };
  const produit = DONNEES.produits[idProduit];
  if (!produit || produit.palier > etat.palier) return { ok: false, message: "pasEncoreDisponible" };
  if (actif) {
    etat.prixAuto[idProduit] = true;
    etat.aVendre[idProduit] = true;
  } else {
    delete etat.prixAuto[idProduit];
  }
  return { ok: true };
}

// 3. Paliers : chaque palier dont la fortune cible est atteinte s'ouvre.
//    (Plusieurs d'un coup si besoin, par exemple après une longue absence.)
function debloquerPaliers(etat) {
  let suivant = prochainPalier(etat);
  while (suivant && etat.fortune >= suivant.fortuneCible) {
    etat.palier = suivant.id;
    suivant = prochainPalier(etat);
  }
}

// Le palier qui suit le palier actuel dans la config, ou null s'il n'y
// en a plus.
function prochainPalier(etat) {
  const position = DONNEES.paliers.findIndex(function (p) { return p.id === etat.palier; });
  return DONNEES.paliers[position + 1] || null;
}


// ---------------------------------------------------------------------
// Lecture de la config (pour expliquer les recettes au joueur)
// ---------------------------------------------------------------------
// Ces fonctions ne modifient rien : elles cherchent dans DONNEES.

// Les recettes qui fabriquent ce produit (en sortie).
function recettesQuiProduisent(idProduit) {
  const liste = [];
  for (const idRecette in DONNEES.recettes) {
    if (DONNEES.recettes[idRecette].sorties[idProduit]) liste.push(idRecette);
  }
  return liste;
}

// Les recettes qui consomment ce produit (en entrée).
function recettesQuiUtilisent(idProduit) {
  const liste = [];
  for (const idRecette in DONNEES.recettes) {
    if (DONNEES.recettes[idRecette].entrees[idProduit]) liste.push(idRecette);
  }
  return liste;
}

// Les bâtiments capables de faire cette recette.
function batimentsAvecRecette(idRecette) {
  const liste = [];
  for (const idBatiment in DONNEES.batiments) {
    const recettes = DONNEES.batiments[idBatiment].recettes || [];
    if (recettes.indexOf(idRecette) !== -1) liste.push(idBatiment);
  }
  return liste;
}

// Valeur des ingrédients nécessaires pour UNE unité de ce produit,
// s'ils étaient vendus tels quels. Sert à calculer la marge.
// On prend la première recette qui fabrique le produit ; une matière
// première (recette sans entrée) vaut donc 0.
function valeurIngredients(etat, idProduit) {
  const recettes = recettesQuiProduisent(idProduit);
  if (recettes.length === 0) return 0;

  const recette = DONNEES.recettes[recettes[0]];
  let valeur = 0;
  for (const idEntree in recette.entrees) {
    valeur += recette.entrees[idEntree] * prixVente(etat, idEntree);
  }
  // La recette peut sortir plusieurs unités (ex. 1 fer → 2 vis).
  return valeur / recette.sorties[idProduit];
}


// ---------------------------------------------------------------------
// Actions du joueur
// ---------------------------------------------------------------------
// Chaque action renvoie un résultat : { ok: true/false, message: "cle",
// valeurs: {...} }. "message" est une clé de DONNEES.textes, et
// "valeurs" les nombres à insérer dans ce texte. L'interface affiche.
// Quand la partie est terminée, toutes les actions sont refusées.
// "cases" est une liste de coordonnées : [{ x: 0, y: 0 }, ...].

// Les bâtiments que le joueur a le droit d'acheter (selon son palier).
function batimentsDisponibles(etat) {
  const liste = [];
  for (const idBatiment in DONNEES.batiments) {
    if (DONNEES.batiments[idBatiment].palier <= etat.palier) {
      liste.push(idBatiment);
    }
  }
  return liste;
}

// Garde seulement les cases vides (ou seulement les occupées).
function casesVides(etat, cases) {
  return cases.filter(function (c) { return lireCase(etat, c.x, c.y) === null; });
}
function casesOccupees(etat, cases) {
  return cases.filter(function (c) { return lireCase(etat, c.x, c.y); });
}

// Ce que coûte la construction de ce bâtiment sur ces cases (vides seulement).
function coutConstruction(etat, cases, idBatiment) {
  return casesVides(etat, cases).length * DONNEES.batiments[idBatiment].prix;
}

// Ce que rapporte la démolition des bâtiments de ces cases.
function montantRemboursement(etat, cases) {
  let total = 0;
  for (const c of casesOccupees(etat, cases)) {
    const batiment = DONNEES.batiments[lireCase(etat, c.x, c.y).batiment];
    total += Math.floor(batiment.prix * DONNEES.partie.remboursementSuppression);
  }
  return total;
}

// Construire un bâtiment sur chaque case vide de la liste.
// Tout ou rien : s'il manque de l'argent, rien n'est construit.
function construireBatiments(etat, cases, idBatiment) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const vides = casesVides(etat, cases);
  if (vides.length === 0) {
    return { ok: false, message: "aucuneCaseVide" };
  }

  const cout = coutConstruction(etat, cases, idBatiment);
  if (etat.argent < cout) {
    return { ok: false, message: "pasAssezArgent", valeurs: { cout: cout } };
  }

  const batiment = DONNEES.batiments[idBatiment];
  for (const c of vides) {
    etat.grille[c.y][c.x] = {
      batiment: idBatiment,
      recette: batiment.recettes[0] || null, // première recette (null pour un support)
      progression: 0,
      enCours: false,
      enAttente: false,
      fabrications: 0
    };
  }
  etat.argent -= cout;
  etat.batimentsConstruits += vides.length;
  return { ok: true, message: "batimentsConstruits", valeurs: { n: vides.length } };
}

// Démolir les bâtiments de la liste. Une partie du prix est rendue.
// Les ingrédients d'une fabrication en cours sont perdus.
function demolirBatiments(etat, cases) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const occupees = casesOccupees(etat, cases);
  if (occupees.length === 0) {
    return { ok: false, message: "aucunBatiment" };
  }

  const montant = montantRemboursement(etat, cases);
  for (const c of occupees) {
    etat.grille[c.y][c.x] = null;
  }
  etat.argent += montant;
  return { ok: true, message: "batimentsDemolis", valeurs: { n: occupees.length, montant: montant } };
}

// Déplacer le bâtiment de (x1, y1) vers (x2, y2). Gratuit.
// Si la case d'arrivée est occupée, les deux bâtiments échangent leur place.
// Le bâtiment garde sa recette et sa fabrication en cours.
function deplacerBatiment(etat, x1, y1, x2, y2) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const depart = lireCase(etat, x1, y1);
  const arrivee = lireCase(etat, x2, y2);
  if (!depart || arrivee === undefined) {
    return { ok: false, message: "aucunBatiment" };
  }

  etat.grille[y2][x2] = depart;
  etat.grille[y1][x1] = arrivee; // null si la case d'arrivée était vide
  return { ok: true, message: "batimentDeplace" };
}

// Changer la recette d'un atelier. La fabrication en cours est perdue.
function changerRecette(etat, x, y, idRecette) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const caseGrille = lireCase(etat, x, y);
  if (!caseGrille) {
    return { ok: false, message: "aucunBatiment" };
  }

  // Sécurité : la recette doit faire partie de celles du bâtiment.
  const batiment = DONNEES.batiments[caseGrille.batiment];
  if (batiment.recettes.indexOf(idRecette) === -1) {
    return { ok: false, message: "recetteInvalide" };
  }

  caseGrille.recette = idRecette;
  caseGrille.progression = 0;
  caseGrille.enCours = false;
  caseGrille.enAttente = false;
  return { ok: true, message: "recetteChangee" };
}

// Changer le prix d'un produit d'un cran : sens = +1 (plus cher) ou −1.
// Le prix reste entre partie.facteurPrixMin et partie.facteurPrixMax.
function changerPrix(etat, idProduit, sens) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const partie = DONNEES.partie;
  let facteur = lireFacteurPrix(etat, idProduit) + sens * partie.pasPrix;
  // Arrondi à 2 décimales : 0,1 + 0,2 ne fait pas tout à fait 0,3 en
  // informatique, et on veut des prix « ronds ».
  facteur = Math.round(facteur * 100) / 100;

  if (facteur < partie.facteurPrixMin - 1e-9) return { ok: false, message: "prixMin" };
  if (facteur > partie.facteurPrixMax + 1e-9) return { ok: false, message: "prixMax" };

  etat.facteurPrix[idProduit] = facteur;
  return { ok: true };
}

// Obsolescence : sortir la version suivante d'un produit.
// Le prix augmente pour de bon, mais tout le stock de l'ancienne
// version devient invendable : il est jeté, et ça pollue.
function sortirNouvelleVersion(etat, idProduit) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const version = versionSuivante(etat, idProduit);
  if (!version) {
    return { ok: false, message: "aucuneVersion" };
  }
  if (DONNEES.produits[idProduit].palier > etat.palier) {
    return { ok: false, message: "pasEncoreDisponible" };
  }
  if (etat.argent < version.prix) {
    return { ok: false, message: "pasAssezArgent", valeurs: { cout: version.prix } };
  }

  const jetes = lireStock(etat, idProduit);
  etat.argent -= version.prix;
  etat.versions[idProduit] = lireVersion(etat, idProduit) + 1;
  etat.stock[idProduit] = 0;
  ajouterPollution(etat, jetes * DONNEES.partie.pollutionParUniteJetee);

  return { ok: true, message: "versionSortie", valeurs: { nom: version.nom, n: jetes } };
}

// Les achats de greenwashing que le joueur peut voir (selon son palier).
function greenwashingDisponibles(etat) {
  const liste = [];
  for (const idAchat in DONNEES.greenwashing) {
    if (DONNEES.greenwashing[idAchat].palier <= etat.palier) liste.push(idAchat);
  }
  return liste;
}

// Acheter un greenwashing (une seule fois chacun).
function acheterGreenwashing(etat, idAchat) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const achat = DONNEES.greenwashing[idAchat];
  if (etat.greenwashing[idAchat]) {
    return { ok: false, message: "dejaAchete" };
  }
  if (achat.palier > etat.palier) {
    return { ok: false, message: "pasEncoreDisponible" };
  }
  if (etat.argent < achat.prix) {
    return { ok: false, message: "pasAssezArgent", valeurs: { cout: achat.prix } };
  }

  etat.argent -= achat.prix;
  etat.greenwashing[idAchat] = true;
  // Billet pour Mars : la fortune est convertie en « crypto martienne »
  // (multipliée), puis la partie se termine (fin « Mars »).
  if (achat.finMars) {
    const multiplicateur = Number(achat.multiplicateurFortune) || 1;
    const bonus = Math.max(0, Math.round(etat.fortune * (multiplicateur - 1))); // arrondi : pas de centimes
    etat.fortune += bonus;
    etat.argent += bonus;
    etat.bonusMars = bonus;
    etat.fin = "mars";
    etat.terminee = true;
    noterHistorique(etat); // le dernier point de la courbe
  }
  return { ok: true, message: "greenwashingFait", valeurs: { nom: achat.nom } };
}

// ---------------------------------------------------------------------
// Le rachat par un fonds d'investissement (fin « Rachat »)
// ---------------------------------------------------------------------
// Quand la fortune passe un seuil de partie.rachatSeuils, une offre
// arrive (interface.js la montre). Elle n'est faite qu'une fois par
// seuil : etat.offresRachat compte les seuils déjà proposés.

// ---------------------------------------------------------------------
// Les événements : grève, scandale, canicule (DONNEES.evenements)
// ---------------------------------------------------------------------
// Un événement en cours est un « effet » : { id, type, facteur, finTick },
// rangé dans etat.effets. type : "vitesse" ou "demande".

// Produit des facteurs des effets en cours de ce type (1 = aucun effet).
function facteurEvenements(etat, type) {
  let facteur = 1;
  for (const effet of etat.effets) {
    if (effet.type === type && effet.finTick > etat.ticksJoues) facteur *= effet.facteur;
  }
  return facteur;
}

// Nombre de ticks avant le prochain événement, au hasard dans
// partie.evenementsIntervalle. "hasard" : un nombre entre 0 et 1.
function delaiEvenement(hasard) {
  const intervalle = DONNEES.partie.evenementsIntervalle;
  return Math.round(intervalle[0] + hasard * (intervalle[1] - intervalle[0]));
}

// Est-ce le moment d'un événement ? Renvoie { id, prix } (prix = 0 s'il
// n'y a pas le choix de payer), ou null. Un événement sans prix
// s'applique tout de suite ; pour les autres, l'interface demande au
// joueur (payerEvenement ou subirEvenement).
// "hasard" : une fonction qui renvoie un nombre entre 0 et 1 (Math.random).
// N'est jamais appelée pendant une absence (main.js).
function tirerEvenement(etat, hasard) {
  if (etat.terminee) return null;
  // Un événement déjà tiré attend la réponse du joueur (page rechargée
  // pendant la question, par exemple) : on le repose, sans en tirer un autre.
  if (etat.evenementEnAttente) return etat.evenementEnAttente;
  if (etat.palier < DONNEES.partie.evenementsPalier) return null;
  // Premier passage au bon palier : on fixe la date du premier événement.
  if (etat.prochainEvenement === 0) {
    etat.prochainEvenement = etat.ticksJoues + delaiEvenement(hasard());
    return null;
  }
  if (etat.ticksJoues < etat.prochainEvenement) return null;
  etat.prochainEvenement = etat.ticksJoues + delaiEvenement(hasard());

  // Les candidats, avec leur poids (jamais deux fois de suite le même).
  const pourcent = etat.pollution / DONNEES.partie.pollutionMax * 100;
  const candidats = [];
  let total = 0;
  for (const id in DONNEES.evenements) {
    const evenement = DONNEES.evenements[id];
    if (id === etat.dernierEvenement) continue;
    const minimum = Number(evenement.pollutionMin) || 0;
    if (pourcent < minimum) continue;
    // Avec un seuil de pollution, le poids grandit avec la pollution
    // (canicule : 1 à 50 %, 2 à 100 %).
    const poids = minimum > 0 ? pourcent / 50 : 1;
    candidats.push({ id: id, poids: poids });
    total += poids;
  }
  if (candidats.length === 0) return null;

  let tirage = hasard() * total;
  let choisi = candidats[candidats.length - 1].id;
  for (const candidat of candidats) {
    tirage -= candidat.poids;
    if (tirage < 0) {
      choisi = candidat.id;
      break;
    }
  }
  etat.dernierEvenement = choisi;

  const evenement = DONNEES.evenements[choisi];
  if (!evenement.prixPerte) {
    subirEvenement(etat, choisi);
    return { id: choisi, prix: 0 };
  }
  // Le prix : ce que l'effet ferait perdre (gains par tick × ticks
  // perdus), multiplié par prixPerte, arrondi à la centaine (au moins 100).
  // Il reste en attente jusqu'à la réponse (payerEvenement ou subirEvenement).
  const ticksPerdus = evenement.dureeTicks * (1 - evenement.facteur);
  const prix = Math.max(100, Math.round(gainsParTick(etat) * ticksPerdus * evenement.prixPerte / 100) * 100);
  etat.evenementEnAttente = { id: choisi, prix: prix };
  return { id: choisi, prix: prix };
}

// Ce que l'usine a gagné par tick, en moyenne, sur la dernière minute
// environ (d'après l'historique de la courbe ; depuis le début de la
// partie s'il n'y a pas encore de point assez ancien).
function gainsParTick(etat) {
  let depart = [0, 0];
  for (const point of etat.historique) {
    if (point[0] <= etat.ticksJoues - DONNEES.partie.ticksParPointHistorique) depart = point;
  }
  const ticks = etat.ticksJoues - depart[0];
  if (ticks <= 0) return 0;
  return Math.max(0, (etat.fortune - depart[1]) / ticks);
}

// L'effet de l'événement commence maintenant.
function subirEvenement(etat, id) {
  const evenement = DONNEES.evenements[id];
  etat.evenementEnAttente = null;
  etat.effets.push({
    id: id,
    type: evenement.effet,
    facteur: evenement.facteur,
    finTick: etat.ticksJoues + evenement.dureeTicks
  });
}

// Le joueur paie pour éviter l'effet. Pas assez d'argent : il le subit.
function payerEvenement(etat, id, prix) {
  if (etat.argent < prix) {
    subirEvenement(etat, id);
    return { ok: false };
  }
  etat.argent -= prix;
  // Ce qui est payé sort aussi de la fortune (le score) : sinon, payer
  // ne coûterait presque rien, et refuser ne serait jamais un choix.
  etat.fortune = Math.max(0, etat.fortune - prix);
  etat.evenementEnAttente = null;
  return { ok: true };
}


// L'offre en attente : { prix: 125000 }, ou null s'il n'y en a pas.
// Si la fortune a passé plusieurs seuils d'un coup, c'est la part du
// dernier seuil passé qui compte.
function offreRachat(etat) {
  if (etat.terminee) return null;
  const seuils = DONNEES.partie.rachatSeuils;
  let rang = etat.offresRachat;
  if (!(etat.fortune >= seuils[rang])) return null;
  while (rang + 1 < seuils.length && etat.fortune >= seuils[rang + 1]) rang++;
  const part = Number(DONNEES.partie.rachatParts[rang]) || 0;
  return { prix: Math.round(etat.fortune * part / 1000) * 1000 };
}

// L'offre a été montrée : elle ne reviendra pas. (Si la fortune a passé
// plusieurs seuils d'un coup, une seule offre est faite pour tous.)
function noterOffreRachat(etat) {
  const seuils = DONNEES.partie.rachatSeuils;
  while (etat.offresRachat < seuils.length && etat.fortune >= seuils[etat.offresRachat]) {
    etat.offresRachat += 1;
  }
}

// Le joueur accepte : il touche le prix (qui compte dans sa fortune, donc
// dans son score) et la partie se termine.
function accepterRachat(etat, prix) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  etat.argent += prix;
  etat.fortune += prix;
  etat.prixRachat = prix;
  etat.fin = "rachat";
  etat.terminee = true;
  noterHistorique(etat); // le dernier point de la courbe
  return { ok: true, message: "rachatAccepte", valeurs: { prix: prix } };
}

// Prochain agrandissement de la grille : { taille: 7, prix: 500 }, ou
// null si la grille a atteint sa taille maximale.
function agrandissementSuivant(etat) {
  const partie = DONNEES.partie;
  const taille = Math.max(etat.grille.length, etat.grille[0].length);
  if (taille >= partie.grilleMax) return null;
  const prix = partie.prixAgrandissement[taille - partie.grilleDepart];
  if (!(prix >= 0)) return null; // prix absent de la config : pas d'agrandissement
  return { taille: taille + 1, prix: prix };
}

// Agrandir la grille : une colonne vide à droite et une ligne vide en
// bas. Les bâtiments déjà posés ne bougent pas.
function agrandirGrille(etat) {
  if (etat.terminee) return { ok: false, message: "partieTerminee" };
  const suivant = agrandissementSuivant(etat);
  if (!suivant) {
    return { ok: false, message: "grilleMaximale" };
  }
  if (etat.argent < suivant.prix) {
    return { ok: false, message: "pasAssezArgent", valeurs: { cout: suivant.prix } };
  }

  // Chaque ligne est complétée par des cases vides (null)…
  for (const ligne of etat.grille) {
    while (ligne.length < suivant.taille) ligne.push(null);
  }
  // …puis on ajoute les lignes manquantes.
  while (etat.grille.length < suivant.taille) {
    const ligne = [];
    for (let x = 0; x < suivant.taille; x++) ligne.push(null);
    etat.grille.push(ligne);
  }

  etat.argent -= suivant.prix;
  return { ok: true, message: "grilleAgrandie", valeurs: { n: suivant.taille } };
}
