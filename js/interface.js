// =====================================================================
// interface.js : le socle de l'interface.
// ---------------------------------------------------------------------
// - les variables de l'interface (outil choisi, sélection…),
// - les petits utilitaires d'affichage (textes, nombres),
// - la fenêtre de confirmation,
// - le démarrage de la page et la mise à jour à chaque tick.
//
// Le reste est rangé dans :
// - grille.js    : la grille (clics, glisser, zones, déplacement),
// - panneaux.js  : la boutique, le menu Vente et le panneau Détails.
//
// Principe : les boutons, les cases à cocher et la liste déroulante sont
// créés une fois (et recréés seulement quand un palier s'ouvre), pour
// ne pas gêner les clics. Le contenu des cases de la grille et le bloc
// « Vitesse » du panneau Détails, eux, sont réécrits à chaque tick.
// =====================================================================

// --- Variables de l'interface (pas sauvegardées : ce n'est pas l'état
// --- de la partie, juste ce que le joueur est en train de faire). ---

let etatJeu = null;     // l'état de la partie, transmis par main.js
let outilChoisi = null; // id d'un bâtiment à construire, "demolir", ou null

// Ce qui est affiché dans le panneau Détails :
//   null                              → rien
//   { genre: "case", x: 2, y: 0 }     → un bâtiment de la grille
//   { genre: "produit", id: "vis" }   → un produit
let selection = null;

// Raccourci pour lire un texte de la config.
const T = DONNEES.textes;


// ---------------------------------------------------------------------
// Petits utilitaires
// ---------------------------------------------------------------------

// Affiche un nombre « à la française », avec au plus 2 décimales.
// Ex. : 1234.5 → « 1 234,5 »
function formaterNombre(nombre) {
  return nombre.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

// Affiche un montant avec le symbole de la monnaie, ex. « 120 $ ».
function formaterArgent(montant) {
  return formaterNombre(montant) + " " + T.monnaie;
}

// Une vitesse en pourcentage : 1.2 → « 120 % ».
function formaterPourcent(vitesse) {
  return remplir(T.pourcent, { n: Math.round(vitesse * 100) });
}

// Pollution en pourcentage de la jauge, à une décimale : « 12,4 % ».
// (On arrondit vers le bas : la jauge n'affiche jamais plus que la réalité.)
function formaterPollution(valeur) {
  const pourcent = valeur / DONNEES.partie.pollutionMax * 100;
  return remplir(T.pourcent, { n: Math.floor(pourcent * 10) / 10 });
}

// Classe CSS d'une vitesse : "rapide" (plus de 100 %), "lent" (moins de
// 100 %) ou "" (normale). On arrondit au pourcent pour ignorer les
// minuscules erreurs de calcul des nombres à virgule.
function classeVitesse(vitesse) {
  const pourcent = Math.round(vitesse * 100);
  if (pourcent > 100) return "rapide";
  if (pourcent < 100) return "lent";
  return "";
}

// Remplace {nom} dans un texte par valeurs.nom, et {monnaie} par le
// symbole de la monnaie. Les nombres sont mis en forme.
// Ex. : remplir("Remboursé : {montant} {monnaie}.", { montant: 5 })
//       → "Remboursé : 5 $."
function remplir(texte, valeurs) {
  valeurs = valeurs || {};
  for (const cle in valeurs) {
    let valeur = valeurs[cle];
    if (typeof valeur === "number") valeur = formaterNombre(valeur);
    texte = texte.split("{" + cle + "}").join(valeur);
  }
  return texte.split("{monnaie}").join(T.monnaie);
}

// Durée lisible : 45000 → « 45 s », 125000 → « 2 min 5 s »,
// 7500000 → « 2 h 5 min ». On affiche au plus deux unités.
function formaterDuree(ms) {
  const totalSecondes = Math.floor(ms / 1000);
  const heures = Math.floor(totalSecondes / 3600);
  const minutes = Math.floor((totalSecondes % 3600) / 60);
  const secondes = totalSecondes % 60;

  // On n'écrit pas la deuxième unité quand elle vaut 0 (« 8 h », pas « 8 h 0 min »).
  if (heures > 0) {
    return heures + " " + T.heures + (minutes > 0 ? " " + minutes + " " + T.minutes : "");
  }
  if (minutes > 0) {
    return minutes + " " + T.minutes + (secondes > 0 ? " " + secondes + " " + T.secondes : "");
  }
  return secondes + " " + T.secondes;
}

// Nom d'un palier tel qu'écrit dans la config (ex. « Palier 1 »).
function nomPalier(idPalier) {
  const palier = DONNEES.paliers.find(function (p) { return p.id === idPalier; });
  return palier ? palier.nom : idPalier;
}

// Durée d'une recette en secondes (dureeTicks × durée d'un tick).
function dureeEnSecondes(idRecette) {
  return DONNEES.recettes[idRecette].dureeTicks * DONNEES.partie.dureeTickMs / 1000;
}

// Décrit des quantités : { fer: 2, charbon: 1 } → « 2 Fer + 1 Charbon ».
function decrireQuantites(quantites) {
  const morceaux = [];
  for (const idProduit in quantites) {
    morceaux.push(quantites[idProduit] + " " + DONNEES.produits[idProduit].nom);
  }
  return morceaux.join(" + ");
}

// Décrit une recette : « 2 Fer → 1 Plaque de fer (2 s) ».
// Pour un extracteur (pas d'entrée) : « → 1 Fer (1 s) ».
function decrireRecette(idRecette) {
  const recette = DONNEES.recettes[idRecette];
  return decrireQuantites(recette.entrees) + " → " +
    decrireQuantites(recette.sorties) +
    " (" + formaterNombre(dureeEnSecondes(idRecette)) + " " + T.secondes + ")";
}

// Affiche dans la barre de message le résultat d'une action du moteur.
// "resultat" vaut { ok, message, valeurs }.
function afficherResultat(resultat) {
  const zone = document.getElementById("message");
  zone.textContent = remplir(T[resultat.message], resultat.valeurs);
  zone.className = resultat.ok ? "" : "erreur";
}

// Affiche un simple texte d'aide (pas une erreur).
function afficherAide(texte) {
  const zone = document.getElementById("message");
  zone.textContent = texte;
  zone.className = "";
}


// ---------------------------------------------------------------------
// Fenêtre de confirmation
// ---------------------------------------------------------------------
// demanderConfirmation("Construire 3 mines ?", function () { ... });
// La fonction n'est appelée que si le joueur clique sur « Valider ».
// Échap ou « Annuler » ferment la fenêtre sans rien faire.

function demanderConfirmation(texte, siOui) {
  if (etatJeu.terminee) return; // rien à confirmer après la fin de partie

  const fenetre = document.getElementById("confirmation");
  document.getElementById("confirmation-texte").textContent = texte;

  document.getElementById("confirmation-oui").onclick = function () {
    fenetre.close();
    siOui();
    mettreAJourAffichage();
  };
  document.getElementById("confirmation-non").onclick = function () {
    fenetre.close();
  };
  // Quelle que soit la façon de fermer (Valider, Annuler, Échap), on
  // note l'heure : grille.js ignore un clic qui suit de trop près.
  fenetre.onclose = function () {
    confirmationFermeeA = Date.now();
  };

  fenetre.showModal();
}


// ---------------------------------------------------------------------
// Fenêtre de bilan après une absence
// ---------------------------------------------------------------------
// "bilan" est ce que renvoie rattraperTemps() (moteur.js).

function afficherBilan(bilan) {
  let texte = remplir(T.bilanTexte, {
    duree: formaterDuree(bilan.dureeMs),
    montant: bilan.argentGagne
  });
  if (bilan.pollutionAjoutee > 0) {
    texte += " " + remplir(T.bilanPollution, {
      n: Math.floor(bilan.pollutionAjoutee / DONNEES.partie.pollutionMax * 1000) / 10
    });
  }
  if (bilan.plafonne) {
    texte += " " + remplir(T.bilanPlafond, { duree: formaterDuree(DONNEES.partie.absenceMaxMs) });
  }

  const fenetre = document.getElementById("bilan");
  document.getElementById("bilan-titre").textContent = T.bilanTitre;
  document.getElementById("bilan-texte").textContent = texte;
  document.getElementById("bilan-ok").textContent = T.bilanOk;
  document.getElementById("bilan-ok").onclick = function () { fenetre.close(); };

  if (!fenetre.open) fenetre.showModal();
}


// ---------------------------------------------------------------------
// Écran de fin (la pollution a atteint le maximum)
// ---------------------------------------------------------------------
// "pendantAbsence" : la fin est arrivée pendant que le joueur n'était pas là.
// "siNouvellePlanete" : fonction appelée par le bouton « Nouvelle planète ».
// Le record (etatJeu.ancienRecord) a déjà été mis à jour par main.js.

function afficherFin(pendantAbsence, siNouvellePlanete) {
  annulerGeste(); // grille.js : un glisser en cours est abandonné

  // Les autres fenêtres (confirmation, bilan) n'ont plus de sens.
  for (const id of ["confirmation", "bilan"]) {
    const autre = document.getElementById(id);
    if (autre.open) autre.close();
  }

  let texte = T.finTexte;
  if (pendantAbsence) texte += " " + T.finAbsence;

  // Statistiques de la partie.
  const stats = [
    remplir(T.finFortune, { montant: etatJeu.fortune }),
    remplir(T.finTemps, { duree: formaterDuree(etatJeu.ticksJoues * DONNEES.partie.dureeTickMs) }),
    remplir(T.finVendus, { n: etatJeu.produitsVendus })
  ];
  const liste = document.getElementById("fin-stats");
  liste.innerHTML = "";
  for (const ligne of stats) {
    const li = document.createElement("li");
    li.textContent = ligne;
    liste.appendChild(li);
  }

  // Record : battu (ou premier), sinon on rappelle le meilleur score.
  let record;
  if (etatJeu.fortune > etatJeu.ancienRecord) {
    record = etatJeu.ancienRecord > 0
      ? remplir(T.finNouveauRecord, { montant: etatJeu.ancienRecord })
      : T.finPremierRecord;
  } else {
    record = remplir(T.finRecord, { montant: etatJeu.ancienRecord });
  }

  // Petit rappel si le joueur a acheté du greenwashing.
  const aMaquille = Object.keys(etatJeu.greenwashing).length > 0;

  const fenetre = document.getElementById("fin");
  document.getElementById("fin-titre").textContent = T.finTitre;
  document.getElementById("fin-texte").textContent = texte;
  document.getElementById("fin-record").textContent = record;
  document.getElementById("fin-annexe").textContent = aMaquille ? T.finAnnexe : "";
  document.querySelector("#fin-message em").textContent = T.finMessage;

  const bouton = document.getElementById("fin-nouvelle");
  bouton.textContent = T.nouvellePlanete;
  bouton.onclick = siNouvellePlanete;

  // Échap ne doit pas fermer cette fenêtre : la seule issue est une
  // nouvelle planète. On l'empêche, et comme certains navigateurs la
  // ferment quand même (2e appui sur Échap), on la rouvre aussitôt.
  fenetre.oncancel = function (evenement) { evenement.preventDefault(); };
  fenetre.onclose = function () { fenetre.showModal(); };
  if (!fenetre.open) fenetre.showModal();
}


// ---------------------------------------------------------------------
// Démarrage de la page (appelé une seule fois, par main.js)
// ---------------------------------------------------------------------

// "palierDejaAnnonce" : le palier qu'avait le joueur avant son absence.
// Les paliers débloqués depuis seront annoncés au premier affichage.
function initialiserInterface(etat, palierDejaAnnonce) {
  etatJeu = etat;

  // Textes fixes de la page, lus dans la config.
  document.title = T.titre;
  document.getElementById("titre").textContent = T.titre;
  document.getElementById("libelle-argent").textContent = T.argent;
  document.getElementById("libelle-fortune").textContent = T.fortune;
  document.getElementById("bloc-fortune").title = T.aideFortune;
  document.getElementById("libelle-pollution").textContent = T.pollution;
  document.getElementById("titre-communication").textContent = T.communication;
  document.getElementById("aide-communication").textContent = T.aideCommunication;
  document.getElementById("titre-boutique").textContent = T.boutique;
  document.getElementById("aide-boutique").textContent = T.aideBoutique + " " + T.aideVoisinage;
  document.getElementById("titre-vente").textContent = T.vente;
  document.getElementById("aide-vente").textContent = T.aideVente;
  document.getElementById("aide-marge").textContent = T.aideMarge;
  document.getElementById("titre-info").textContent = T.infoTitre;
  document.getElementById("confirmation-oui").textContent = T.oui;
  document.getElementById("confirmation-non").textContent = T.non;

  construireGrille();   // grille.js
  installerGestes();    // grille.js
  document.getElementById("agrandir").onclick = clicAgrandir; // grille.js
  construireBoutique(); // panneaux.js
  construireCommunication(); // panneaux.js
  construireVente();    // panneaux.js
  afficherDetails();    // panneaux.js
  afficherAide(T.aideDepart);
  palierAffiche = palierDejaAnnonce;

  mettreAJourAffichage(); // annonce les paliers débloqués pendant l'absence
}

// Le palier pour lequel la boutique, la Communication et le menu Vente
// ont été construits.
let palierAffiche = null;

// Un nouveau palier s'est ouvert (pendant le jeu ou une absence) :
// on recrée la boutique, la Communication et le menu Vente pour y
// ajouter les nouveautés,
// et on prévient le joueur. Si plusieurs paliers se sont ouverts d'un
// coup, on affiche le message de chacun.
// Renvoie la liste des messages à afficher (vide si rien de neuf).
function verifierNouveauPalier() {
  if (etatJeu.palier === palierAffiche) return [];
  const ancien = palierAffiche;
  palierAffiche = etatJeu.palier;

  construireBoutique();
  construireCommunication();
  construireVente();

  const messages = DONNEES.paliers
    .filter(function (p) { return p.id > ancien && p.id <= etatJeu.palier && p.messageDeblocage; })
    .map(function (p) { return p.messageDeblocage; });
  return messages;
}

// Annonces ironiques : quand la pollution ou la fortune franchit un
// seuil de la config (messagesPollution, messagesFortune), on affiche
// le message du plus haut seuil franchi, une seule fois. Les seuils déjà
// annoncés sont rangés dans l'état (etatJeu.annonces), pour ne pas les
// répéter après un rechargement. Renvoie la liste des messages à afficher.
function verifierAnnonces() {
  const messages = [];
  const pollution = nouvelleAnnonce(DONNEES.messagesPollution, etatJeu.pollution, etatJeu.annonces.pollution);
  if (pollution) {
    etatJeu.annonces.pollution = pollution.seuil;
    messages.push(pollution.texte);
  }
  const fortune = nouvelleAnnonce(DONNEES.messagesFortune, etatJeu.fortune, etatJeu.annonces.fortune);
  if (fortune) {
    etatJeu.annonces.fortune = fortune.seuil;
    messages.push(fortune.texte);
  }
  // {argentDepart} : pour que les textes suivent la config.
  return messages.map(function (texte) {
    return remplir(texte, { argentDepart: DONNEES.partie.argentDepart });
  });
}

// Le plus haut message dont le seuil est atteint par "valeur" et pas
// encore annoncé (seuil > dejaAnnonce), ou null.
function nouvelleAnnonce(liste, valeur, dejaAnnonce) {
  let trouve = null;
  for (const message of liste || []) {
    if (message.seuil > dejaAnnonce && valeur >= message.seuil) trouve = message;
  }
  return trouve;
}

// Fortune et objectif du prochain palier, dans la barre du haut.
function mettreAJourFortune() {
  document.getElementById("fortune").textContent = formaterArgent(etatJeu.fortune);

  const suivant = prochainPalier(etatJeu);
  document.getElementById("prochain-palier").textContent = suivant
    ? remplir(T.prochainPalier, { nom: suivant.nom, montant: suivant.fortuneCible })
    : T.tousPaliers;
}

// Jauge de pollution mondiale, telle que le greenwashing la montre.
// L'infobulle donne toujours les chiffres réels (« en annexe »).
function mettreAJourPollution() {
  const affichee = pollutionAffichee(etatJeu);
  const jauge = document.getElementById("jauge");
  const remplie = document.getElementById("jauge-remplie");
  const texte = document.getElementById("pollution");

  if (affichee.masquee) {
    // « Neutralité carbone 2090 » : plus de jauge, un slogan.
    jauge.style.display = "none";
    texte.textContent = T.jaugeMasquee;
  } else {
    jauge.style.display = "";
    remplie.style.width = Math.min(100, affichee.valeur / DONNEES.partie.pollutionMax * 100) + "%";
    texte.textContent = formaterPollution(affichee.valeur);
  }
  remplie.className = affichee.verte ? "verte" : "";

  let infobulle = T.aidePollution;
  if (Object.keys(etatJeu.greenwashing).length > 0) {
    infobulle += "\n" + remplir(T.chiffresReels, {
      n: Math.floor(etatJeu.pollution / DONNEES.partie.pollutionMax * 1000) / 10
    });
  }
  document.getElementById("bloc-pollution").title = infobulle;
}


// ---------------------------------------------------------------------
// Mise à jour à chaque tick (et après chaque action du joueur)
// ---------------------------------------------------------------------

function mettreAJourAffichage() {
  // Palier débloqué et annonces : un seul affichage, palier d'abord (sinon
  // le second message effacerait le premier).
  const messages = verifierNouveauPalier().concat(verifierAnnonces());
  if (messages.length > 0) afficherAide(messages.join(" "));

  document.getElementById("argent").textContent = formaterArgent(etatJeu.argent);
  document.getElementById("palier").textContent = nomPalier(etatJeu.palier);
  mettreAJourFortune();
  mettreAJourPollution();

  mettreAJourGrille();       // grille.js
  mettreAJourBoutique();     // panneaux.js
  mettreAJourCommunication(); // panneaux.js
  mettreAJourVente();        // panneaux.js
  mettreAJourProgression();  // panneaux.js
}
