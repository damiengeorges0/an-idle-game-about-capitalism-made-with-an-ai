// =====================================================================
// grille.js : la grille et tout ce qu'on y fait à la souris.
// ---------------------------------------------------------------------
// Un seul geste, « appuyer – glisser – relâcher », sert à tout :
// - avec un bâtiment choisi dans la boutique : on couvre une zone, puis
//   une confirmation propose de construire sur toutes les cases vides ;
// - avec « Démolir » : pareil, pour démolir tous les bâtiments de la zone ;
// - sans outil, en partant d'un bâtiment : on le déplace vers la case où
//   on relâche (échange si elle est occupée). Un simple clic (sans
//   bouger) affiche ses détails.
// Avec un outil, un clic simple est juste une zone d'une seule case.
// =====================================================================

// Le geste en cours, ou null. Exemple :
// { mode: "zone", outil: "mine_fer", depart: { x: 0, y: 0 }, arrivee: { x: 2, y: 1 } }
// mode vaut "zone" (construire/démolir) ou "deplacer".
// On mémorise l'outil au début du geste : s'il change entre-temps, le
// geste garde celui avec lequel il a commencé.
let geste = null;

// Moment où la fenêtre de confirmation a été fermée (voir debutGeste).
let confirmationFermeeA = 0;


// ---------------------------------------------------------------------
// Création de la grille (au démarrage, puis à chaque agrandissement)
// ---------------------------------------------------------------------

function construireGrille() {
  const zoneGrille = document.getElementById("grille");
  zoneGrille.innerHTML = "";

  const hauteur = etatJeu.grille.length;
  const largeur = etatJeu.grille[0].length;
  // Autant de colonnes que la grille est large ; chaque colonne prend la
  // largeur d'une case, fixée dans style.css (.case).
  zoneGrille.style.gridTemplateColumns = "repeat(" + largeur + ", max-content)";

  // Plus la grille est grande, plus les cases sont petites : la grille
  // garde à peu près la même largeur et ne pousse pas le panneau Détails
  // hors de l'écran. (70 px jusqu'à 8 × 8, 51 px en 12 × 12.)
  const taille = Math.min(70, Math.floor(620 / largeur));
  zoneGrille.style.setProperty("--taille-case", taille + "px");
  // Cases petites : on cache le nom du produit (il reste dans l'infobulle).
  zoneGrille.className = taille < 62 ? "petites-cases" : "";

  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const div = document.createElement("div");
      div.className = "case";
      div.id = "case-" + x + "-" + y;
      div.dataset.x = x; // on range les coordonnées dans la div
      div.dataset.y = y;
      zoneGrille.appendChild(div);
    }
  }
}

// Les écouteurs du geste, installés UNE seule fois (au démarrage) : si
// on les ajoutait à chaque construireGrille(), chaque agrandissement
// les doublerait et un clic compterait deux fois.
function installerGestes() {
  const zoneGrille = document.getElementById("grille");

  // « pointer » = souris, doigt ou stylet. L'appui se fait sur la grille,
  // mais on suit le mouvement et le relâchement sur toute la page (le
  // joueur peut relâcher en dehors de la grille).
  zoneGrille.addEventListener("pointerdown", debutGeste);
  document.addEventListener("pointermove", pendantGeste);
  document.addEventListener("pointerup", finGeste);

  // Parfois le navigateur ne signale jamais le relâchement (menu du clic
  // droit, Alt+Tab bouton enfoncé…). Dans ces cas-là, on annule le geste
  // pour qu'il ne reste pas « coincé ».
  document.addEventListener("pointercancel", annulerGeste);
  window.addEventListener("blur", annulerGeste);
}

// Abandonne le geste en cours sans rien faire.
function annulerGeste() {
  if (!geste) return;
  geste = null;
  mettreAJourGrille();
}

// Retrouve la case de la grille sous le pointeur, ou null.
function caseSousPointeur(evenement) {
  const element = document.elementFromPoint(evenement.clientX, evenement.clientY);
  if (!element) return null;
  const div = element.closest(".case");
  if (!div) return null;
  return { x: Number(div.dataset.x), y: Number(div.dataset.y) };
}

// Toutes les cases du rectangle entre deux coins.
function casesDuRectangle(coinA, coinB) {
  const cases = [];
  const xMin = Math.min(coinA.x, coinB.x), xMax = Math.max(coinA.x, coinB.x);
  const yMin = Math.min(coinA.y, coinB.y), yMax = Math.max(coinA.y, coinB.y);
  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      cases.push({ x: x, y: y });
    }
  }
  return cases;
}


// ---------------------------------------------------------------------
// Le geste : appuyer, glisser, relâcher
// ---------------------------------------------------------------------

function debutGeste(evenement) {
  if (evenement.button !== 0) return; // bouton gauche seulement
  if (etatJeu.terminee) return;       // partie finie : la grille est figée

  // Juste après la fermeture de la confirmation, on ignore l'appui :
  // c'est sans doute le 2e clic d'un double-clic sur « Valider ».
  if (Date.now() - confirmationFermeeA < 300) return;

  const c = caseSousPointeur(evenement);
  if (!c) return;
  evenement.preventDefault();

  if (outilChoisi !== null) {
    geste = { mode: "zone", outil: outilChoisi, depart: c, arrivee: c };
  } else if (lireCase(etatJeu, c.x, c.y)) {
    geste = { mode: "deplacer", depart: c, arrivee: c };
  } else {
    afficherAide(T.aideDepart); // clic sur une case vide sans outil
    return;
  }
  mettreAJourGrille();
}

function pendantGeste(evenement) {
  if (!geste) return;

  // Plus aucun bouton enfoncé : le relâchement nous a échappé.
  if (evenement.buttons === 0) {
    annulerGeste();
    return;
  }

  const c = caseSousPointeur(evenement);
  // On ne redessine que si le pointeur a changé de case.
  if (c && (c.x !== geste.arrivee.x || c.y !== geste.arrivee.y)) {
    geste.arrivee = c;
    mettreAJourGrille();
  }
}

function finGeste(evenement) {
  if (!geste) return;
  const g = geste;
  geste = null; // le geste est terminé, on efface la surbrillance
  mettreAJourGrille();
  // La partie s'est terminée pendant le glisser : on n'ouvre rien.
  if (etatJeu.terminee) return;

  if (g.mode === "deplacer") {
    // Lâcher un bâtiment en dehors de la grille annule le déplacement.
    if (!caseSousPointeur(evenement)) return;
    terminerDeplacement(g.depart, g.arrivee);
  } else if (g.outil === "demolir") {
    proposerDemolition(casesDuRectangle(g.depart, g.arrivee));
  } else {
    proposerConstruction(casesDuRectangle(g.depart, g.arrivee), g.outil);
  }
}


// ---------------------------------------------------------------------
// Les trois actions, avec leur confirmation
// ---------------------------------------------------------------------

function proposerConstruction(cases, idBatiment) {
  const nombre = casesVides(etatJeu, cases).length;
  if (nombre === 0) {
    afficherResultat({ ok: false, message: "aucuneCaseVide" });
    return;
  }

  const texte = remplir(T.confirmerConstruction, {
    n: nombre,
    nom: DONNEES.batiments[idBatiment].nom,
    cout: coutConstruction(etatJeu, cases, idBatiment)
  });
  demanderConfirmation(texte, function () {
    afficherResultat(construireBatiments(etatJeu, cases, idBatiment));
  });
}

function proposerDemolition(cases) {
  const nombre = casesOccupees(etatJeu, cases).length;
  if (nombre === 0) {
    afficherResultat({ ok: false, message: "aucunBatiment" });
    return;
  }

  const texte = remplir(T.confirmerDemolition, {
    n: nombre,
    montant: montantRemboursement(etatJeu, cases)
  });
  demanderConfirmation(texte, function () {
    afficherResultat(demolirBatiments(etatJeu, cases));
    afficherDetails(); // le bâtiment affiché a peut-être disparu
  });
}

function terminerDeplacement(depart, arrivee) {
  // Pas bougé : c'est un simple clic, on affiche les détails du bâtiment.
  if (depart.x === arrivee.x && depart.y === arrivee.y) {
    selection = { genre: "case", x: depart.x, y: depart.y };
    afficherDetails();
    mettreAJourAffichage();
    return;
  }

  afficherResultat(deplacerBatiment(etatJeu, depart.x, depart.y, arrivee.x, arrivee.y));

  // La sélection suit le bâtiment déplacé.
  selection = { genre: "case", x: arrivee.x, y: arrivee.y };
  afficherDetails();
  mettreAJourAffichage();
}


// ---------------------------------------------------------------------
// Dessin de la grille (à chaque tick et pendant un geste)
// ---------------------------------------------------------------------

function mettreAJourGrille() {
  // La grille a changé de taille (agrandissement) : on recrée les cases.
  const hauteur = etatJeu.grille.length;
  const largeur = etatJeu.grille[0].length;
  if (!document.getElementById("case-" + (largeur - 1) + "-" + (hauteur - 1))) {
    construireGrille();
  }
  mettreAJourAgrandissement();

  // Les cases couvertes par la zone en cours, s'il y en a une.
  let zone = [];
  if (geste && geste.mode === "zone") {
    zone = casesDuRectangle(geste.depart, geste.arrivee);
  }

  for (let y = 0; y < etatJeu.grille.length; y++) {
    for (let x = 0; x < etatJeu.grille[y].length; x++) {
      dessinerCase(x, y, zone);
    }
  }
}

function dessinerCase(x, y, zone) {
  const div = document.getElementById("case-" + x + "-" + y);
  const caseGrille = etatJeu.grille[y][x];

  // --- Classes CSS : sélection, zone, déplacement ---
  let classes = "case";
  if (selection && selection.genre === "case" && selection.x === x && selection.y === y) {
    classes += " selectionnee";
  }
  const dansZone = zone.some(function (c) { return c.x === x && c.y === y; });
  if (dansZone) {
    classes += (outilChoisi === "demolir") ? " zone-demolir" : " zone-construire";
  }
  if (geste && geste.mode === "deplacer") {
    if (geste.depart.x === x && geste.depart.y === y) classes += " deplace";
    else if (geste.arrivee.x === x && geste.arrivee.y === y) classes += " cible";
  }

  // --- Contenu ---
  if (caseGrille === null) {
    dessinerCaseVide(div, x, y);
  } else {
    classes += dessinerBatiment(div, x, y, caseGrille);
  }
  div.className = classes;
}

// Case vide. Si le joueur a choisi un bâtiment qui produit, on affiche
// la vitesse qu'il aurait ici : ça aide à bien le placer.
function dessinerCaseVide(div, x, y) {
  div.style.background = "";
  div.title = "";
  div.innerHTML = "";

  if (outilChoisi === null || outilChoisi === "demolir") return;
  if (DONNEES.batiments[outilChoisi].recettes.length === 0) return; // support

  const vitesse = detailVitesse(etatJeu, x, y, outilChoisi).vitesse;
  div.innerHTML = '<span class="apercu-vitesse ' + classeVitesse(vitesse) + '">' +
    formaterPourcent(vitesse) + "</span>";
}

// Vrai si la couleur (ex. "#d8c27a") est assez claire pour qu'un texte
// SOMBRE y soit plus lisible qu'un texte blanc. On calcule la
// « luminance relative » (la formule des règles d'accessibilité WCAG) :
// au-dessus de 0,179, le noir contraste mieux que le blanc.
function couleurClaire(couleur) {
  function canal(debut) {
    const c = parseInt(couleur.substr(debut, 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  const luminance = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
  return luminance > 0.179;
}

// Case avec un bâtiment. Renvoie les classes CSS à ajouter à la case.
function dessinerBatiment(div, x, y, caseGrille) {
  const batiment = DONNEES.batiments[caseGrille.batiment];
  div.style.background = batiment.couleur;
  const texte = couleurClaire(batiment.couleur) ? " texte-sombre" : "";

  // Bâtiment de support : pas de recette, pas de vitesse.
  if (!caseGrille.recette) {
    div.innerHTML = batiment.sigle +
      '<span class="produit-case">' + DONNEES.nomsTypes[batiment.type] + "</span>";
    div.title = batiment.nom + "\n" + descriptionSupport(batiment); // panneaux.js
    return texte;
  }

  const recette = DONNEES.recettes[caseGrille.recette];

  // Sous le sigle, on écrit ce que le bâtiment fabrique (nom de la
  // version actuelle, ex. « Panneau connecté »).
  const produits = [];
  for (const idProduit in recette.sorties) produits.push(nomProduit(etatJeu, idProduit));

  // Vitesse, affichée seulement si elle n'est pas normale (100 %).
  const vitesse = vitesseBatiment(etatJeu, x, y);
  let texteVitesse = "";
  if (classeVitesse(vitesse) !== "") {
    texteVitesse = '<span class="vitesse-case ' + classeVitesse(vitesse) + '">' +
      formaterPourcent(vitesse) + "</span>";
  }

  // Largeur de la barre de progression, en pourcentage.
  const pourcentage = Math.min(100, (caseGrille.progression / recette.dureeTicks) * 100);

  div.innerHTML = batiment.sigle +
    '<span class="produit-case">→ ' + produits.join(", ") + "</span>" +
    texteVitesse +
    '<div class="barre" style="width:' + pourcentage + '%"></div>';

  // Infobulle au survol : nom, recette complète et vitesse.
  div.title = batiment.nom + "\n" + decrireRecette(caseGrille.recette) +
    "\n" + T.vitesse + " : " + formaterPourcent(vitesse);
  if (caseGrille.enAttente) {
    div.title += "\n" + T.enAttente;
    return texte + " en-attente";
  }
  // Le bâtiment tourne (il ne manque rien) : un petit voyant clignote
  // (voir style.css).
  return texte + " actif";
}


// ---------------------------------------------------------------------
// Bouton « Agrandir la grille » (sous la grille)
// ---------------------------------------------------------------------

function clicAgrandir() {
  const suivant = agrandissementSuivant(etatJeu);
  if (!suivant) return;
  demanderConfirmation(
    remplir(T.confirmerAgrandissement, { n: suivant.taille, cout: suivant.prix }),
    function () { afficherResultat(agrandirGrille(etatJeu)); }
  );
}

// Texte du bouton (taille et prix du prochain agrandissement), grisé
// si c'est trop cher, désactivé quand la taille maximale est atteinte.
function mettreAJourAgrandissement() {
  const bouton = document.getElementById("agrandir");
  const suivant = agrandissementSuivant(etatJeu);
  if (!suivant) {
    bouton.textContent = T.grilleMaximale;
    bouton.disabled = true;
    bouton.className = "";
    return;
  }
  bouton.textContent = remplir(T.agrandir, { n: suivant.taille, cout: suivant.prix });
  bouton.disabled = false;
  bouton.className = etatJeu.argent < suivant.prix ? "trop-cher" : "";
}
