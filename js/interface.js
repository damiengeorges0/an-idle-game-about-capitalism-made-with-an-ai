// =====================================================================
// interface.js : le socle de l'interface.
// ---------------------------------------------------------------------
// - les variables de l'interface (outil choisi, sélection…),
// - les petits utilitaires d'affichage (textes, nombres),
// - la fenêtre de confirmation,
// - le démarrage de la page et la mise à jour à chaque tick.
//
// Le reste est rangé dans :
// - effets.js    : les petites animations (compteurs, secousse…),
// - grille.js    : la maquette 3D (clics, glisser, zones, déplacement),
// - panneaux.js  : le dock, le menu Vente et le panneau Détails.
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

// Affiche un nombre dans le format de la langue, avec au plus 2 décimales.
// Ex. : 1234.5 → « 1 234,5 » en français, « 1,234.5 » en anglais.
function formaterNombre(nombre) {
  return nombre.toLocaleString(T.locale, { maximumFractionDigits: 2 });
}

// Affiche un montant avec le symbole de la monnaie, ex. « 120 $ »
// (« $120 » en anglais : voir T.formatArgent). Le signe moins passe
// devant : « -$5 » plutôt que « $-5 ».
function formaterArgent(montant) {
  if (montant < 0) return "-" + formaterArgent(-montant);
  return remplir(T.formatArgent, { n: formaterNombre(montant) });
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

// Échappe un texte avant de le mettre dans du HTML (au cas où un nom de
// data.js contiendrait un jour < > & ou des guillemets).
function echapper(texte) {
  return String(texte).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Une recette en icônes, pour les vignettes et les infobulles :
// « 2 🪨 → 1 🔲 2 s ». Chaque icône garde le nom du produit en infobulle
// du navigateur (title) et pour les lecteurs d'écran.
function recetteEnIcones(idRecette) {
  const recette = DONNEES.recettes[idRecette];
  function quantites(liste) {
    const morceaux = [];
    for (const idProduit in liste) {
      const produit = DONNEES.produits[idProduit];
      morceaux.push('<span class="qte">' + liste[idProduit] +
        ' <span class="ic" role="img" aria-label="' + echapper(produit.nom) + '" title="' + echapper(produit.nom) + '">' +
        echapper(produit.icone || produit.nom) + "</span></span>");
    }
    return morceaux.join(" + ");
  }
  return '<span class="recette">' + quantites(recette.entrees) + ' <span class="fleche">→</span> ' +
    quantites(recette.sorties) + ' <span class="duree">' +
    formaterNombre(dureeEnSecondes(idRecette)) + " " + T.secondes + "</span></span>";
}

// Décrit une recette : « 2 Fer → 1 Plaque de fer (2 s) ».
// Pour un extracteur (pas d'entrée) : « → 1 Fer (1 s) ».
function decrireRecette(idRecette) {
  const recette = DONNEES.recettes[idRecette];
  return decrireQuantites(recette.entrees) + " → " +
    decrireQuantites(recette.sorties) +
    " (" + formaterNombre(dureeEnSecondes(idRecette)) + " " + T.secondes + ")";
}

// ---------------------------------------------------------------------
// Bandeau de message (en bas de l'écran)
// ---------------------------------------------------------------------
// Il apparaît, reste quelques secondes, puis s'efface. "genre" change
// sa couleur : "" (info), "erreur" ou "communique" (annonces ironiques,
// qui restent plus longtemps). "persistant" : il ne s'efface pas seul.

let minuterieMessage = null;
// Avertissement important (autre onglet, sauvegarde impossible) : il
// revient dès que le message suivant s'efface.
let messagePersistant = null;

function montrerMessage(texte, genre, persistant) {
  if (persistant) messagePersistant = { texte: texte, genre: genre };
  const zone = document.getElementById("message");
  zone.textContent = texte;
  zone.className = "visible " + (genre || "");
  clearTimeout(minuterieMessage);
  if (persistant) return;
  // Le temps de lecture grandit avec la longueur du texte.
  const duree = Math.min(12000, 2500 + texte.length * 55) * (genre === "communique" ? 1.3 : 1);
  minuterieMessage = setTimeout(cacherMessage, duree);
}

function cacherMessage() {
  clearTimeout(minuterieMessage);
  if (messagePersistant) {
    montrerMessage(messagePersistant.texte, messagePersistant.genre, true);
    return;
  }
  const zone = document.getElementById("message");
  zone.classList.remove("visible");
}

// Affiche le résultat d'une action du moteur.
// "resultat" vaut { ok, message, valeurs }.
function afficherResultat(resultat) {
  montrerMessage(remplir(T[resultat.message], resultat.valeurs), resultat.ok ? "" : "erreur");
}

// Affiche un simple texte d'aide (pas une erreur).
function afficherAide(texte, persistant) {
  montrerMessage(texte, "", persistant);
}


// ---------------------------------------------------------------------
// Infobulles
// ---------------------------------------------------------------------
// Une seule infobulle pour toute la page. Chaque élément qui en a une
// reçoit une fonction qui fabrique son contenu (du HTML) au moment où
// elle s'affiche : il est donc toujours à jour (prix, vitesse…).
//   definirInfobulle(bouton, function () { return "<strong>Mine</strong>"; });
// Elle suit la souris, ou se place sous l'élément quand on y arrive au
// clavier (touche Tab).

function definirInfobulle(element, fabriquerContenu) {
  element.infobulle = fabriquerContenu;
}

// L'élément (ou son parent le plus proche) qui a une infobulle, ou null.
function porteurInfobulle(element) {
  while (element && element !== document.body) {
    if (element.infobulle) return element;
    element = element.parentElement;
  }
  return null;
}

let porteurActuel = null;
let minuterieInfobulle = null;

function installerInfobulles() {
  const bulle = document.getElementById("infobulle");

  function cacher() {
    clearTimeout(minuterieInfobulle);
    if (porteurActuel) porteurActuel.removeAttribute("aria-describedby");
    porteurActuel = null;
    bulle.classList.remove("visible");
  }

  // Remplit et montre la bulle. x, y : où la placer (coin haut gauche).
  function montrer(porteur, x, y) {
    const contenu = porteur.infobulle();
    if (!contenu) {
      bulle.classList.remove("visible");
      return;
    }
    bulle.innerHTML = contenu;
    bulle.classList.add("visible");
    // Les lecteurs d'écran lisent la bulle avec l'élément.
    porteur.setAttribute("aria-describedby", "infobulle");
    placer(x, y);
  }

  // Garde la bulle dans la fenêtre.
  function placer(x, y) {
    const largeur = bulle.offsetWidth, hauteur = bulle.offsetHeight;
    const gauche = Math.min(x + 16, window.innerWidth - largeur - 8);
    let haut = y + 20;
    if (haut + hauteur > window.innerHeight - 8) haut = y - hauteur - 12;
    bulle.style.left = Math.max(8, gauche) + "px";
    bulle.style.top = Math.max(8, haut) + "px";
  }

  document.addEventListener("pointerover", function (evenement) {
    if (geste) return; // pendant un glisser sur la grille, pas de bulle
    const porteur = porteurInfobulle(evenement.target);
    if (porteur === porteurActuel) return;
    if (!porteur) { cacher(); return; }
    porteurActuel = porteur;
    clearTimeout(minuterieInfobulle);
    const x = evenement.clientX, y = evenement.clientY;
    // Petit délai pour la première bulle (sinon elles clignotent quand on
    // traverse la page) ; aucun délai quand une bulle est déjà ouverte.
    const delai = bulle.classList.contains("visible") ? 0 : 350;
    minuterieInfobulle = setTimeout(function () {
      if (porteurActuel === porteur) montrer(porteur, x, y);
    }, delai);
  });

  document.addEventListener("pointermove", function (evenement) {
    if (geste) { cacher(); return; }
    if (bulle.classList.contains("visible")) placer(evenement.clientX, evenement.clientY);
  });
  // Un appui cache la bulle… sauf au doigt sur l'élément qui vient de
  // l'ouvrir : au toucher, « pointerover » arrive juste avant
  // « pointerdown », et la bulle n'apparaîtrait jamais. Elle reste alors
  // jusqu'au prochain appui ailleurs (ou 6 secondes).
  document.addEventListener("pointerdown", function (evenement) {
    if (evenement.pointerType === "touch" && porteurActuel &&
        porteurInfobulle(evenement.target) === porteurActuel) {
      clearTimeout(minuterieInfobulle);
      const porteur = porteurActuel;
      montrer(porteur, evenement.clientX, evenement.clientY);
      minuterieInfobulle = setTimeout(function () { if (porteurActuel === porteur) cacher(); }, 6000);
      return;
    }
    cacher();
  });
  // Au doigt, la page défile : la bulle s'en va.
  document.addEventListener("pointercancel", cacher);

  // Au clavier : la bulle s'ouvre sous l'élément qui reçoit le focus.
  document.addEventListener("focusin", function (evenement) {
    const porteur = porteurInfobulle(evenement.target);
    if (!porteur || !evenement.target.matches(":focus-visible")) return;
    porteurActuel = porteur;
    const cadre = porteur.getBoundingClientRect();
    montrer(porteur, cadre.left, cadre.bottom - 12);
  });
  document.addEventListener("focusout", cacher);
  document.addEventListener("keydown", function (evenement) {
    if (evenement.key !== "Escape") return;
    // (Bulle ouverte : Échap ne fait que la fermer, pas le tiroir aussi.)
    if (bulle.classList.contains("visible")) evenement.preventDefault();
    cacher();
  });
}


// ---------------------------------------------------------------------
// Fenêtre de confirmation
// ---------------------------------------------------------------------
// demanderConfirmation("Construire 3 mines ?", function () { ... }, T.boutonConstruire);
// La fonction n'est appelée que si le joueur clique sur le bouton
// d'action, qui dit ce qu'il fait (« Construire »…, sinon « Valider »).
// Échap ou « Annuler » ferment la fenêtre sans rien faire.

// "siNon" (facultatif) : appelée si le joueur répond non, de quelque
// façon que ce soit (bouton Non, Échap).
function demanderConfirmation(texte, siOui, libelleOui, libelleNon, siNon) {
  if (etatJeu.terminee) return; // rien à confirmer après la fin de partie
  let oui = false;

  const fenetre = document.getElementById("confirmation");
  document.getElementById("confirmation-texte").textContent = texte;
  document.getElementById("confirmation-oui").textContent = libelleOui || T.oui;
  document.getElementById("confirmation-non").textContent = libelleNon || T.non;

  document.getElementById("confirmation-oui").onclick = function () {
    oui = true;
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
    // (Fenêtre fermée par l'écran de fin : la partie est finie, plus rien à faire.)
    if (!oui && siNon && !etatJeu.terminee) {
      siNon();
      mettreAJourAffichage();
    }
  };

  fenetre.showModal();
}


// ---------------------------------------------------------------------
// Fenêtre de bilan après une absence
// ---------------------------------------------------------------------
// "bilan" est ce que renvoie rattraperTemps() (moteur.js).

function afficherBilan(bilan) {
  // Rien gagné ni produit (usine vide ou à l'arrêt) : pas de fenêtre,
  // Benji le dit. (Produire sans vendre pollue : là, le bilan le montre.)
  if (!(bilan.argentGagne > 0) && !(bilan.pollutionAjoutee > 0) && !bilan.pause) {
    annoncerRetourVide(formaterDuree(bilan.dureeMs)); // conseiller.js
    return;
  }
  let texte = remplir(T.bilanTexte, {
    duree: formaterDuree(bilan.dureeMs),
    montant: bilan.argentGagne
  });
  if (bilan.pollutionAjoutee > 0) {
    texte += " " + remplir(T.bilanPollution, {
      n: Math.floor(bilan.pollutionAjoutee / DONNEES.partie.pollutionMax * 1000) / 10
    });
  }
  if (bilan.pause) {
    texte += " " + remplir(T.bilanPause, {
      n: Math.round(DONNEES.partie.pollutionMaxAbsence / DONNEES.partie.pollutionMax * 100)
    });
  } else if (bilan.plafonne) {
    texte += " " + remplir(T.bilanPlafond, { duree: formaterDuree(DONNEES.partie.absenceMaxMs) });
  }

  const fenetre = document.getElementById("bilan");
  document.getElementById("bilan-titre").textContent = T.bilanTitre;
  document.getElementById("bilan-texte").textContent = texte;
  document.getElementById("bilan-ok").textContent = T.bilanOk;
  document.getElementById("bilan-ok").onclick = function () { fenetre.close(); };

  if (!fenetre.open) fenetre.showModal();
  annoncerRetour(); // conseiller.js : Benji parlera une fois le bilan fermé
}


// La consigne de départ : au doigt, elle parle de toucher plutôt que de glisser.
function texteAideDepart() {
  return window.matchMedia("(pointer: coarse)").matches ? T.aideDepartDoigt : T.aideDepart;
}

// L'écran de fin de partie est dans fin.js (afficherFin).


// ---------------------------------------------------------------------
// Démarrage de la page (appelé une seule fois, par main.js)
// ---------------------------------------------------------------------

// "palierDejaAnnonce" : le palier qu'avait le joueur avant son absence.
// Les paliers débloqués depuis seront annoncés au premier affichage.
function initialiserInterface(etat, palierDejaAnnonce) {
  etatJeu = etat;

  // Textes fixes de la page, lus dans la config.
  document.title = T.titre;
  document.getElementById("titre").textContent = T.titre; // lu par les lecteurs d'écran
  document.getElementById("icone-pollution").textContent = T.iconePollution;
  document.getElementById("confirmation-oui").textContent = T.oui;
  document.getElementById("confirmation-non").textContent = T.non;
  document.getElementById("dock").setAttribute("aria-label", T.boutique);
  document.getElementById("vente").setAttribute("aria-label", T.vente);
  document.getElementById("tableau-vente").setAttribute("aria-label", T.vente);
  document.getElementById("txt-vendre").textContent = T.vendreAuto;
  document.getElementById("txt-baisser").textContent = T.baisserPrix;
  document.getElementById("txt-monter").textContent = T.monterPrix;
  document.getElementById("txt-auto").textContent = T.prixAutoLibelle;
  document.getElementById("grille").setAttribute("aria-label", T.maquette);
  document.getElementById("lien-evitement").textContent = T.allerAuJeu;
  document.getElementById("details").setAttribute("aria-label", T.infoTitre);

  // Les textes d'aide de la barre du haut passent dans les infobulles.
  definirInfobulle(document.getElementById("bloc-argent"), function () {
    return "<strong>" + T.argent + "</strong>";
  });
  definirInfobulle(document.getElementById("bloc-fortune"), function () {
    return "<p><strong>" + T.fortune + T.deuxPoints + formaterArgent(etatJeu.fortune) + "</strong></p><p>" +
      document.getElementById("prochain-palier").textContent + "</p><p class=\"aide\">" + T.aideFortune + "</p>";
  });
  definirInfobulle(document.getElementById("bloc-pollution"), infobullePollution);
  // Atteignables au clavier (touche Tab), pour lire leur infobulle.
  for (const id of ["bloc-argent", "bloc-fortune", "bloc-pollution"]) {
    document.getElementById(id).tabIndex = 0;
  }

  installerInfobulles();
  installerReglageAnimations(); // effets.js
  installerReglageLangue();     // effets.js
  installerReglageSon();        // sons.js
  construireGrille();   // grille.js
  installerGestes();    // grille.js
  document.getElementById("agrandir").onclick = clicAgrandir; // grille.js
  construireBoutique(); // panneaux.js
  construireCommunication(); // panneaux.js
  construireVitrine();  // vitrine.js
  construireConseiller(); // conseiller.js
  construireMonde();      // monde.js
  construireActualites(); // actualites.js
  construireVente();    // panneaux.js
  afficherDetails();    // panneaux.js
  construireOnglets();  // onglets.js (petits écrans)
  // (Au doigt, la consigne parle de toucher plutôt que de glisser.)
  afficherAide(texteAideDepart());
  palierAffiche = palierDejaAnnonce;

  // Échap repose l'outil choisi.
  // Échap lâche aussi un bâtiment en cours de déplacement.
  // Sinon, sur un petit écran, il referme le tiroir ouvert (onglets.js).
  document.addEventListener("keydown", function (evenement) {
    if (evenement.key !== "Escape" || document.querySelector("dialog[open]")) return;
    const rienEnMain = geste === null && outilChoisi === null; // geste : grille.js
    annulerGeste();
    if (outilChoisi !== null) choisirOutil(null);
    // (Pas si cet appui a déjà fermé autre chose : bulle, menu ⚙, son.)
    if (rienEnMain && !evenement.defaultPrevented && typeof fermerTiroirAEchap === "function") fermerTiroirAEchap();
  });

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

  // Les nouveautés du dock apparaissent une à une (pas au démarrage).
  if (ancien !== null && !mouvementReduit()) {
    let delai = 0;
    for (const idBatiment of batimentsDisponibles(etatJeu)) {
      if (DONNEES.batiments[idBatiment].palier <= ancien) continue;
      const tuile = document.getElementById("outil-" + idBatiment);
      // (Pas pour un palier replié d'office, s'il en est venu plusieurs
      // d'un coup : l'animation attendrait sa réouverture.)
      if (tuile.closest(".tuiles[hidden]")) continue;
      tuile.style.animationDelay = delai + "ms";
      tuile.classList.add("nouveaute");
      tuile.addEventListener("animationend", function () { tuile.classList.remove("nouveaute"); }, { once: true });
      delai += 90;
    }
    rejouerAnimation(document.getElementById("bloc-fortune"), "palier-gagne");
  }
  if (ancien !== null) jouerSon("palier"); // sons.js (pas au démarrage)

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
    // Un seuil de pollution franchi : la maquette tremble (effets.js),
    // et la jauge tressaute.
    if (palierAffiche !== null) {
      secouer(0.45);
      rejouerAnimation(document.getElementById("bloc-pollution"), "tressaute");
      jouerSon("pollution"); // sons.js
    }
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
// La barre se remplit entre le palier actuel et le suivant.
function mettreAJourFortune() {
  const suivant = prochainPalier(etatJeu);
  const actuel = DONNEES.paliers.find(function (p) { return p.id === etatJeu.palier; });
  const depart = actuel ? actuel.fortuneCible : 0;
  ecrire("prochain-palier", suivant
    ? remplir(T.prochainPalier, { nom: suivant.nom, montant: suivant.fortuneCible })
    : T.tousPaliers);
  ecrire("palier", nomPalier(etatJeu.palier));

  // Fortune affichée « fortune / objectif ».
  const texte = suivant
    ? formaterArgent(etatJeu.fortune) + " / " + formaterArgent(suivant.fortuneCible)
    : formaterArgent(etatJeu.fortune);
  ecrire("fortune", texte);

  const part = suivant ? (etatJeu.fortune - depart) / (suivant.fortuneCible - depart) : 1;
  document.getElementById("barre-palier").style.width = Math.max(0, Math.min(100, part * 100)) + "%";
}

// Jauge de pollution mondiale, telle que le greenwashing la montre.
// L'infobulle donne toujours les chiffres réels (« en annexe »).
// Le ciel, lui, suit la VRAIE pollution : on ne maquille pas le ciel.
function mettreAJourPollution() {
  const affichee = pollutionAffichee(etatJeu);
  const jauge = document.getElementById("jauge");
  const remplie = document.getElementById("jauge-remplie");

  if (affichee.masquee) {
    // « Neutralité carbone 2090 » : plus de jauge, un slogan.
    jauge.hidden = true;
    ecrire("pollution", T.jaugeMasquee);
  } else {
    jauge.hidden = false;
    remplie.style.width = Math.min(100, affichee.valeur / DONNEES.partie.pollutionMax * 100) + "%";
    ecrire("pollution", formaterPollution(affichee.valeur));
  }
  remplie.classList.toggle("verte", affichee.verte);

  const reelle = Math.min(1, etatJeu.pollution / DONNEES.partie.pollutionMax);
  document.getElementById("smog").style.opacity = Math.min(1, reelle * 1.2);
  // Au-delà de 75 %, la jauge (et l'icône) s'affolent doucement.
  document.getElementById("bloc-pollution").classList.toggle("alerte", reelle >= 0.75);
}

// Infobulle de la jauge : à quoi elle sert, et les chiffres réels si
// le joueur a acheté du greenwashing.
function infobullePollution() {
  let html = "<p><strong>" + T.pollution + "</strong></p><p>" + T.aidePollution + "</p>";
  if (Object.keys(etatJeu.greenwashing).length > 0) {
    html += '<p class="aide">' + remplir(T.chiffresReels, {
      n: Math.floor(etatJeu.pollution / DONNEES.partie.pollutionMax * 1000) / 10
    }) + "</p>";
  }
  return html;
}

// Argent : le compteur défile, et la différence s'envole à côté
// (« +12 $ » en vert pour les ventes, « −120 $ » en rouge pour les achats).
let dernierArgent = null;
let derniereFortune = null;

function mettreAJourArgent() {
  const argent = etatJeu.argent;
  animerNombre(document.getElementById("argent"), argent, formaterArgent); // effets.js

  if (dernierArgent !== null) {
    const gains = document.getElementById("gains");
    const ventes = etatJeu.fortune - derniereFortune;   // gagné en vendant
    const autre = argent - dernierArgent - ventes;       // dépensé (< 0) ou remboursé (> 0)
    if (ventes >= 0.01) {
      texteVolant(gains, "+" + formaterArgent(Math.round(ventes * 100) / 100), "gain");
      jouerSon("caisse"); // sons.js (au plus toutes les 8 secondes)
    }
    if (autre <= -0.01) texteVolant(gains, "−" + formaterArgent(Math.round(-autre * 100) / 100), "perte");
    if (autre >= 0.01) texteVolant(gains, "+" + formaterArgent(Math.round(autre * 100) / 100), "gain");
  }
  dernierArgent = argent;
  derniereFortune = etatJeu.fortune;
}


// ---------------------------------------------------------------------
// Mise à jour à chaque tick (et après chaque action du joueur)
// ---------------------------------------------------------------------

function mettreAJourAffichage() {
  // Palier débloqué et annonces : un seul affichage, palier d'abord (sinon
  // le second message effacerait le premier).
  const messages = verifierNouveauPalier().concat(verifierAnnonces());
  if (messages.length > 0) montrerMessage(messages.join(" "), "communique");

  mettreAJourArgent();
  mettreAJourFortune();
  mettreAJourPollution();

  mettreAJourGrille();       // grille.js
  mettreAJourBoutique();     // panneaux.js
  mettreAJourCommunication(); // panneaux.js
  mettreAJourVitrine();      // vitrine.js
  mettreAJourConseiller();   // conseiller.js
  mettreAJourMonde();        // monde.js
  mettreAJourActualites();   // actualites.js
  mettreAJourVente();        // panneaux.js
  mettreAJourTableauDeBord(); // panneaux.js (après la Vente : elle compte les gains)
  mettreAJourOnglets();      // onglets.js (après la Communication : il recopie sa pastille)
  mettreAJourProgression();  // panneaux.js
  mettreAJourEvenement();
  mettreAJourSon();          // sons.js
}

// ---------------------------------------------------------------------
// Les événements (grève, scandale, canicule)
// ---------------------------------------------------------------------

// Les mots à remplacer dans les textes d'un événement.
function valeursEvenement(id, prix) {
  const evenement = DONNEES.evenements[id];
  return {
    prix: prix,
    duree: formaterDuree(evenement.dureeTicks * DONNEES.partie.dureeTickMs),
    n: Math.round((1 - evenement.facteur) * 100)
  };
}

// Est-ce le moment d'un événement (moteur.js, tirerEvenement) ? Appelée
// par main.js à chaque tour de boucle, jamais onglet caché, et seulement
// quand aucune fenêtre n'est ouverte : l'événement attend son tour.
function verifierEvenement() {
  if (document.querySelector("dialog[open]")) return;
  const tirage = tirerEvenement(etatJeu, Math.random);
  if (!tirage) return;
  const evenement = DONNEES.evenements[tirage.id];
  const valeurs = valeursEvenement(tirage.id, tirage.prix);
  const subi = evenement.icone + " " + remplir(evenement.messageSubi, valeurs);
  jouerSon("pollution"); // sons.js : le petit signal d'alerte

  // Sans prix : l'effet a déjà commencé, on prévient.
  if (!tirage.prix) {
    afficherAide(subi);
    mettreAJourAffichage();
    return;
  }
  // Avec un prix : payer, ou subir (bouton Non ou Échap).
  demanderConfirmation(
    evenement.icone + " " + remplir(evenement.texte, valeurs) + " " + T.evenementScore,
    function () {
      const resultat = payerEvenement(etatJeu, tirage.id, tirage.prix);
      afficherAide(resultat.ok ? remplir(evenement.messagePaye, valeurs) : subi);
    },
    evenement.boutonPayer,
    evenement.boutonRefuser,
    function () {
      subirEvenement(etatJeu, tirage.id);
      afficherAide(subi);
    }
  );
}

// Le bandeau du haut : l'événement en cours et le temps qu'il reste
// (caché s'il n'y en a pas).
function mettreAJourEvenement() {
  const bloc = document.getElementById("bloc-evenement");
  const effets = etatJeu.effets.filter(function (effet) { return effet.finTick > etatJeu.ticksJoues; });
  if (effets.length === 0 || etatJeu.terminee) {
    if (!bloc.hidden) bloc.hidden = true;
    return;
  }
  const textes = effets.map(function (effet) {
    const evenement = DONNEES.evenements[effet.id];
    const n = Math.round((1 - effet.facteur) * 100);
    const reste = formaterDuree((effet.finTick - etatJeu.ticksJoues) * DONNEES.partie.dureeTickMs);
    return evenement.icone + " " + evenement.nom + T.deuxPoints +
      remplir(effet.type === "vitesse" ? T.evenementVitesse : T.evenementDemande, { n: n }) +
      ", " + remplir(T.evenementReste, { duree: reste });
  });
  // Un effet par ligne (deux à la fois : seulement si l'un suit l'autre de près).
  ecrire("evenement", textes.join("\n"));
  if (bloc.hidden) bloc.hidden = false;
}

// Une offre de rachat arrive (moteur.js, offreRachat) : on la montre
// dans la fenêtre de confirmation, dès qu'aucune autre fenêtre n'est
// ouverte (bilan d'absence compris : main.js l'appelle à chaque tour de
// boucle, après le bilan, et jamais onglet caché). Elle est notée tout de suite : la refuser (ou fermer la
// fenêtre) la fait disparaître pour de bon.
function verifierOffreRachat() {
  const offre = offreRachat(etatJeu);
  if (!offre || document.querySelector("dialog[open]")) return;
  noterOffreRachat(etatJeu);
  demanderConfirmation(
    remplir(T.offreRachat, { entreprise: T.entreprise, prix: offre.prix }),
    function () {
      if (accepterRachat(etatJeu, offre.prix).ok) terminerPartie(false); // main.js
    },
    T.boutonVendreUsine,
    T.boutonRefuser
  );
}
