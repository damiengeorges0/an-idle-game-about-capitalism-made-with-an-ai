// =====================================================================
// grille.js : la grille (une maquette en 3D) et tout ce qu'on y fait à
// la souris.
// ---------------------------------------------------------------------
// La 3D : la grille est une simple grille de div (une par case), que le
// CSS incline (vue « isométrique », caméra fixe) : c'est le sol, qui
// reçoit les clics. Les bâtiments sont des images rendues en 3D avec
// Blender (img/batiments/), posées à plat dans un calque au-dessus de la
// grille (#batiments) : chaque case y a son « emplacement », placé sur
// le coin avant de la case à l'écran. (Des images debout dans la 3D du
// CSS clignotaient sur certains navigateurs.) Voir style.css, partie « 3D ».
//
// Un seul geste, « appuyer – glisser – relâcher », sert à tout :
// - avec un bâtiment choisi dans le dock : on couvre une zone, puis
//   une confirmation propose de construire sur toutes les cases vides ;
// - avec « Démolir » : pareil, pour démolir tous les bâtiments de la zone ;
// - sans outil, en partant d'un bâtiment : on le déplace vers la case où
//   on relâche (échange si elle est occupée). Un simple clic (sans
//   bouger) affiche ses détails.
// Avec un outil, un clic simple est juste une zone d'une seule case.
// Un clic droit ou Échap reposent l'outil.
// Sans glisser : « Déplacer », dans le menu d'un bâtiment, le soulève ;
// un clic (ou Entrée) sur une autre case l'y pose.
//
// Au clavier, la grille est un seul arrêt de Tab : on y promène un
// curseur (la case qui a le focus) avec les flèches. Entrée ou Espace
// font le « clic » ; Suppr démolit ; la touche Menu (ou Maj+F10) ouvre
// le menu du bâtiment. Voir toucheGrille.
// =====================================================================

// Le geste en cours, ou null. Exemple :
// { mode: "zone", outil: "mine_fer", depart: { x: 0, y: 0 }, arrivee: { x: 2, y: 1 } }
// mode vaut "zone" (construire/démolir), "deplacer", ou "poser" (un
// bâtiment glissé depuis le dock : voir debutGlisserDepuisDock).
// On mémorise l'outil au début du geste : s'il change entre-temps, le
// geste garde celui avec lequel il a commencé. On retient aussi le
// pointeur (geste.pointeur) : au doigt, un 2e doigt posé pendant le
// geste est ignoré au lieu de le détourner.
// Un bâtiment soulevé par « Déplacer » (voir soulever) est un geste
// "deplacer" avec sansGlisser: true et pointeur: null.
let geste = null;

// Moment où la fenêtre de confirmation a été fermée (voir debutGeste).
let confirmationFermeeA = 0;

// La case sous la souris (pour l'aperçu du bâtiment à poser), ou null.
let caseSurvolee = null;

// Le curseur du clavier : la seule case atteignable avec Tab (les autres
// le sont avec les flèches).
let curseur = { x: 0, y: 0 };

// Moment où la touche Menu (ou Maj+F10) a ouvert le menu d'un bâtiment :
// le navigateur envoie juste après un « clic droit », qu'on ignore.
let menuClavierA = 0;

// L'aide du clavier n'est montrée qu'une fois par partie ouverte.
let aideClavierMontree = false;

// Ce que chaque case affichait au dernier dessin, pour savoir ce qui a
// changé (et l'animer) : { "2-3": { batiment: "fonderie", fabrications: 12 } }.
let dejaDessine = {};

// Au prochain dessin, ne rien animer (premier affichage, agrandissement :
// les bâtiments déjà là ne doivent pas « pousser » à nouveau).
let dessinSansAnimation = true;

// Cases où un bâtiment vient d'arriver par déplacement : il « atterrit »
// au lieu d'être construit.
let atterrissages = [];

// Au plus tant d'objets qui sortent des bâtiments à chaque dessin (sur une
// grande usine, ça resterait lisible et fluide).
const MAX_OBJETS_PAR_DESSIN = 24;


// ---------------------------------------------------------------------
// Création de la grille (au démarrage, puis à chaque agrandissement)
// ---------------------------------------------------------------------

function construireGrille() {
  const zoneGrille = document.getElementById("grille");
  const calque = document.getElementById("batiments");
  const ancienneTaille = zoneGrille.children.length > 0 ? Math.round(Math.sqrt(zoneGrille.children.length)) : 0;
  // Une case avait le focus clavier : on le rendra à la nouvelle.
  const avaitLeFocus = zoneGrille.contains(document.activeElement);
  // (Oublié avant de vider : le « focusout » de la case retirée ne doit
  // pas redessiner une grille à moitié construite.)
  caseSurvolee = null;
  zoneGrille.innerHTML = "";
  calque.innerHTML = "";

  const hauteur = etatJeu.grille.length;
  const largeur = etatJeu.grille[0].length;
  zoneGrille.style.gridTemplateColumns = "repeat(" + largeur + ", var(--taille-case))";
  // Le curseur reste dans la grille.
  curseur = { x: Math.min(curseur.x, largeur - 1), y: Math.min(curseur.y, hauteur - 1) };

  ajusterTailleCases();

  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const div = document.createElement("div");
      div.className = "case";
      div.id = "case-" + x + "-" + y;
      div.dataset.x = x; // on range les coordonnées dans la div
      div.dataset.y = y;
      // Au clavier : seule la case du curseur est dans l'ordre de Tab.
      // Pour les lecteurs d'écran, chaque case est un bouton qui dit ce
      // qu'il y a dessus (voir dessinerCase) et où elle est.
      div.tabIndex = (x === curseur.x && y === curseur.y) ? 0 : -1;
      div.setAttribute("role", "button");
      div.setAttribute("aria-label", nomCase(x, y, null));
      // Cases gagnées par un agrandissement : elles apparaissent en douceur.
      if (ancienneTaille > 0 && (x >= ancienneTaille || y >= ancienneTaille)) {
        div.style.animationDelay = ((x + y) * 25) + "ms";
        div.classList.add("nouvelle");
        // On retire la classe à la fin (et au plus tard après 2 s).
        const retirer = function () { div.classList.remove("nouvelle"); };
        div.addEventListener("animationend", retirer, { once: true });
        setTimeout(retirer, 2000);
      }
      definirInfobulle(div, function () { return infobulleCase(x, y); });
      zoneGrille.appendChild(div);

      // Son « emplacement » dans le calque des bâtiments : un point posé
      // pile sur le coin avant de la case, à l'écran (calcul dans style.css,
      // avec --x et --y). Plus une case est devant (x + y grand), plus son
      // emplacement passe au-dessus des autres.
      const emplacement = document.createElement("div");
      emplacement.className = "emplacement";
      emplacement.id = "emplacement-" + x + "-" + y;
      emplacement.style.setProperty("--x", x);
      emplacement.style.setProperty("--y", y);
      emplacement.style.zIndex = x + y;
      calque.appendChild(emplacement);
    }
  }

  // Tout est neuf : on oublie l'ancien dessin, sans animer ce qui existe.
  dejaDessine = {};
  dessinSansAnimation = true;

  if (avaitLeFocus) document.getElementById("case-" + curseur.x + "-" + curseur.y).focus({ preventScroll: true });
}

// Taille d'une case : la maquette, vue en biais, est environ 1,4 fois
// plus large que la grille. On la fait tenir dans la colonne du centre :
// plus la grille est grande (ou la fenêtre petite), plus les cases sont
// petites. Appelée aussi quand la fenêtre change de taille.
function ajusterTailleCases() {
  const scene = document.getElementById("scene");
  const largeur = etatJeu.grille[0].length;
  const place = Math.min(scene.clientWidth || 700, 900);
  // (largeur + 1,6) : on garde de la place pour l'herbe, les arbres et la
  // rivière autour du plateau (monde.js).
  // (Au moins 30 px, sauf sur un téléphone : une grande grille y
  // déborderait de l'écran. 16 px au plus petit.)
  const minimum = place < 500 ? 16 : 30;
  let taille = Math.min(86, Math.floor(place * 0.94 / ((largeur + 1.6) * 1.414)));
  // Petit écran (onglets.js) : la maquette tient aussi en hauteur, sous
  // la barre du haut et au-dessus de la barre d'onglets (sa hauteur vaut
  // environ cases × 0,74 + 1,6 cases, voir #scene dans style.css).
  if (typeof ecranEtroit !== "undefined" && ecranEtroit.matches) {
    const hauteur = window.innerHeight - 180;
    taille = Math.min(taille, Math.floor(hauteur / (largeur * 0.74 + 1.6)));
  }
  taille = Math.max(minimum, taille);
  scene.style.setProperty("--taille-case", taille + "px");
  scene.style.setProperty("--cases", largeur);
  scene.classList.toggle("petites-cases", taille < 48);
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
  // Le clavier : le curseur suit le focus.
  zoneGrille.addEventListener("keydown", toucheGrille);
  zoneGrille.addEventListener("focusin", entreeFocusGrille);
  zoneGrille.addEventListener("focusout", function (evenement) {
    // Le focus quitte la grille : plus d'aperçu sous le curseur.
    if (zoneGrille.contains(evenement.relatedTarget)) return;
    if (caseSurvolee) {
      caseSurvolee = null;
      mettreAJourGrille();
    }
  });
  document.addEventListener("pointermove", pendantGeste);
  document.addEventListener("pointerup", finGeste);

  // Survol : aperçu « fantôme » du bâtiment à poser.
  zoneGrille.addEventListener("pointermove", survolGrille);
  zoneGrille.addEventListener("pointerleave", function () {
    if (caseSurvolee) {
      caseSurvolee = null;
      mettreAJourGrille();
    }
  });

  // Clic droit sur la grille : on repose l'outil (sans menu du navigateur).
  // Sans outil, sur un bâtiment : un petit menu (changer de recette,
  // démolir). Au doigt, un appui long envoie aussi ce « clic droit ».
  zoneGrille.addEventListener("contextmenu", function (evenement) {
    evenement.preventDefault();
    // Ce « clic droit » vient de la touche Menu : toucheGrille a déjà
    // ouvert le menu (ou reposé l'outil).
    if (Date.now() - menuClavierA < 1000) return;
    // Un geste en cours (bouton gauche encore appuyé, ou doigt posé pour
    // l'appui long) est abandonné : sinon, au relâchement, il déplacerait
    // le bâtiment ou ouvrirait une construction derrière le menu.
    // Un bâtiment soulevé est juste reposé (pas de menu en plus).
    const soulevait = geste && geste.sansGlisser;
    annulerGeste();
    if (soulevait || etatJeu.terminee) return; // partie finie : la grille est figée
    if (outilChoisi !== null) {
      choisirOutil(null); // panneaux.js
      return;
    }
    const c = caseSousPointeur(evenement);
    if (c && lireCase(etatJeu, c.x, c.y)) ouvrirMenuBatiment(c.x, c.y, evenement.clientX, evenement.clientY);
  });

  // La fenêtre change de taille : la maquette suit.
  window.addEventListener("resize", ajusterTailleCases);

  // Parfois le navigateur ne signale jamais le relâchement (menu du clic
  // droit, Alt+Tab bouton enfoncé…). Dans ces cas-là, on annule le geste
  // pour qu'il ne reste pas « coincé ».
  document.addEventListener("pointercancel", function (evenement) {
    if (geste && evenement.pointerId === geste.pointeur) annulerGeste();
  });
  // (Un bâtiment soulevé par « Déplacer » n'a pas de bouton enfoncé : il
  // reste soulevé.)
  window.addEventListener("blur", function () {
    if (geste && !geste.sansGlisser) annulerGeste();
  });
}

// Abandonne le geste en cours sans rien faire.
function annulerGeste() {
  if (!geste) return;
  const g = geste;
  geste = null;
  if (g.sansGlisser) cacherAideDeplacer();
  if (g.mode === "poser") {
    retirerImageGlissee();
    // Le bâtiment glissé était devenu l'outil : on remet celui d'avant
    // (souvent aucun). Au doigt, faire défiler le dock en partant d'une
    // tuile annule ainsi le glisser sans rien changer.
    if (g.glisse && outilChoisi !== g.outilAvant) choisirOutil(g.outilAvant); // panneaux.js
  }
  mettreAJourGrille();
}

// Un appui commence alors qu'un geste est déjà en cours. Renvoie vrai
// s'il faut ignorer ce nouvel appui : c'est un autre doigt. Si c'est le
// même pointeur (souris), l'ancien geste était resté coincé (relâchement
// manqué) : on l'abandonne et on laisse le nouveau commencer.
function gesteDejaEnCours(evenement) {
  if (!geste) return false;
  // Un bâtiment soulevé par « Déplacer » : on le repose et on continue.
  if (geste.sansGlisser) {
    annulerGeste();
    return false;
  }
  if (evenement.pointerId !== geste.pointeur) return true;
  annulerGeste();
  return false;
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

// La souris passe sur la grille (sans geste) : on retient la case pour
// y montrer le bâtiment choisi en transparence.
function survolGrille(evenement) {
  // Un bâtiment soulevé par « Déplacer » suit la souris.
  if (geste && geste.sansGlisser) {
    const cible = caseSousPointeur(evenement);
    if (cible && (cible.x !== geste.arrivee.x || cible.y !== geste.arrivee.y)) {
      geste.arrivee = cible;
      mettreAJourGrille();
    }
    return;
  }
  if (geste || outilChoisi === null) return;
  const c = caseSousPointeur(evenement);
  const change = !c || !caseSurvolee || c.x !== caseSurvolee.x || c.y !== caseSurvolee.y;
  if (change) {
    caseSurvolee = c;
    mettreAJourGrille();
  }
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

  // Un bâtiment soulevé par « Déplacer » : ce clic choisit son arrivée.
  if (geste && geste.sansGlisser) {
    poserBatimentSouleve(c);
    return;
  }
  if (gesteDejaEnCours(evenement)) return;

  if (outilChoisi !== null) {
    geste = { mode: "zone", outil: outilChoisi, depart: c, arrivee: c, pointeur: evenement.pointerId };
  } else if (lireCase(etatJeu, c.x, c.y)) {
    geste = { mode: "deplacer", depart: c, arrivee: c, pointeur: evenement.pointerId };
  } else {
    afficherAide(texteAideDepart()); // clic sur une case vide sans outil (interface.js)
    return;
  }
  mettreAJourGrille();
}

function pendantGeste(evenement) {
  if (!geste || evenement.pointerId !== geste.pointeur) return;

  // Plus aucun bouton enfoncé : le relâchement nous a échappé.
  if (evenement.buttons === 0) {
    annulerGeste();
    return;
  }

  if (geste.mode === "poser") {
    pendantGlisserDepuisDock(evenement);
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
  if (!geste || evenement.pointerId !== geste.pointeur) return;
  if (geste.mode === "poser") {
    finGlisserDepuisDock(evenement);
    return;
  }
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
// Menu du clic droit sur un bâtiment
// ---------------------------------------------------------------------
// Une liste de boutons près du pointeur : les recettes (si le bâtiment
// en a plusieurs ; celle en cours est cochée), puis « Démolir », avec le
// montant remboursé. Il se ferme au choix, à Échap, ou au clic ailleurs.
// Au clavier : flèches haut et bas, Début, Fin, Entrée ; Tab le ferme.

// Le menu ouvert : { x, y, caseGrille, focusAvant }, ou null.
// caseGrille est l'objet du bâtiment visé : s'il n'est plus à sa place
// (déplacé, démoli entre-temps), le menu se ferme sans rien faire.
let menuBatiment = null;

function ouvrirMenuBatiment(x, y, ecranX, ecranY) {
  fermerMenuBatiment();
  const caseGrille = lireCase(etatJeu, x, y);
  const batiment = DONNEES.batiments[caseGrille.batiment];
  menuBatiment = { x: x, y: y, caseGrille: caseGrille, focusAvant: document.activeElement };

  const menu = document.createElement("div");
  menu.id = "menu-batiment";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", batiment.nom);
  // Pas de menu du navigateur par-dessus le nôtre.
  menu.addEventListener("contextmenu", function (evenement) { evenement.preventDefault(); });

  const titre = document.createElement("p");
  titre.className = "titre-menu";
  titre.textContent = batiment.nom;
  titre.setAttribute("aria-hidden", "true"); // déjà le nom du menu
  menu.appendChild(titre);

  // Les recettes, seulement s'il y a un choix à faire.
  if (batiment.recettes.length > 1) {
    for (const idRecette of batiment.recettes) {
      const choisie = idRecette === caseGrille.recette;
      ajouterChoixMenu(menu, recetteEnIcones(idRecette), choisie ? "choisie" : "", function () {
        if (choisie) return;
        afficherResultat(changerRecette(etatJeu, x, y, idRecette));
      }, DONNEES.recettes[idRecette].nom, choisie);
    }
  }

  // Déplacer sans glisser (au clavier, ou si glisser est malcommode).
  ajouterChoixMenu(menu,
    '<span aria-hidden="true">' + T.iconeDeplacer + "</span> " + echapper(T.menuDeplacer),
    "", function () { soulever(x, y); });

  const montant = montantRemboursement(etatJeu, [{ x: x, y: y }]);
  ajouterChoixMenu(menu,
    '<span aria-hidden="true">' + T.iconeDemolir + "</span> " +
    echapper(remplir(T.menuDemolir, { montant: formaterArgent(montant) })),
    "danger", function () {
      const resultat = demolirBatiments(etatJeu, [{ x: x, y: y }]);
      afficherResultat(resultat);
      if (resultat.ok) { secouer(0.3); jouerSon("demolir"); } // effets.js, sons.js
    });

  // Mis d'abord en haut à gauche, pour mesurer sa vraie taille.
  menu.style.left = "0px";
  menu.style.top = "0px";
  document.body.appendChild(menu);

  // Placé au pointeur, sans dépasser de la fenêtre.
  const largeur = menu.offsetWidth, hauteur = menu.offsetHeight;
  menu.style.left = Math.max(4, Math.min(ecranX, window.innerWidth - largeur - 4)) + "px";
  menu.style.top = Math.max(4, Math.min(ecranY, window.innerHeight - hauteur - 4)) + "px";
  menu.querySelector("button").focus({ preventScroll: true });

  // Fermer : clic ailleurs, Échap, défilement ou redimensionnement.
  setTimeout(function () { // (pas le clic droit qui vient d'ouvrir le menu)
    document.addEventListener("pointerdown", fermerSiDehors, true);
  }, 0);
  document.addEventListener("keydown", fermerAEchap, true);
  window.addEventListener("scroll", fermerMenuBatiment, true);
  window.addEventListener("resize", fermerMenuBatiment);
}

// Ajoute une ligne au menu. html : son contenu (déjà échappé) ;
// nomLu : ce que lit un lecteur d'écran (sinon le texte de la ligne).
function ajouterChoixMenu(menu, html, classe, action, nomLu, coche) {
  const bouton = document.createElement("button");
  bouton.className = "choix-menu " + classe;
  bouton.innerHTML = html;
  if (nomLu !== undefined) {
    bouton.setAttribute("role", "menuitemradio");
    bouton.setAttribute("aria-checked", coche ? "true" : "false");
    bouton.setAttribute("aria-label", nomLu);
  } else {
    bouton.setAttribute("role", "menuitem");
  }
  bouton.onclick = function () {
    // Le bâtiment n'est plus là (ou la partie est finie) : on ne fait rien.
    const valide = menuBatiment && !etatJeu.terminee &&
      lireCase(etatJeu, menuBatiment.x, menuBatiment.y) === menuBatiment.caseGrille;
    fermerMenuBatiment(true);
    if (!valide) return;
    action();
    afficherDetails();       // la recette ou le bâtiment ont changé
    mettreAJourAffichage();
  };
  menu.appendChild(bouton);
}

// rendreFocus : remettre le focus clavier là où il était avant le menu
// (fermeture au clavier ou par un choix ; pas au clic ailleurs).
function fermerMenuBatiment(rendreFocus) {
  const menu = document.getElementById("menu-batiment");
  const focusAvant = menuBatiment ? menuBatiment.focusAvant : null;
  menuBatiment = null;
  if (menu) {
    const avaitLeFocus = menu.contains(document.activeElement);
    menu.remove();
    if (rendreFocus === true && avaitLeFocus && focusAvant && focusAvant.isConnected && focusAvant.focus) {
      focusAvant.focus({ preventScroll: true });
    }
  }
  document.removeEventListener("pointerdown", fermerSiDehors, true);
  document.removeEventListener("keydown", fermerAEchap, true);
  window.removeEventListener("scroll", fermerMenuBatiment, true);
  window.removeEventListener("resize", fermerMenuBatiment);
}

function fermerSiDehors(evenement) {
  const menu = document.getElementById("menu-batiment");
  if (menu && !menu.contains(evenement.target)) fermerMenuBatiment();
}

// Les touches du clavier pendant que le menu est ouvert.
function fermerAEchap(evenement) {
  if (evenement.key === "Escape" || evenement.key === "Tab") {
    // Échap (ou Tab) ferme le menu, rien d'autre : interface.js ne doit
    // pas en plus reposer l'outil ou fermer autre chose.
    evenement.preventDefault();
    evenement.stopPropagation();
    fermerMenuBatiment(true);
    return;
  }
  // Flèches, Début, Fin : passer d'une ligne du menu à l'autre.
  const menu = document.getElementById("menu-batiment");
  if (!menu) return;
  const choix = Array.from(menu.querySelectorAll("button"));
  let i = choix.indexOf(document.activeElement);
  if (evenement.key === "ArrowDown") i = (i + 1) % choix.length;
  else if (evenement.key === "ArrowUp") i = (i - 1 + choix.length) % choix.length;
  else if (evenement.key === "Home") i = 0;
  else if (evenement.key === "End") i = choix.length - 1;
  else return;
  evenement.preventDefault(); // la page ne défile pas
  choix[i].focus();
}

// À chaque mise à jour de la grille (tick, action) : le menu se ferme si
// la partie est finie ou si son bâtiment n'est plus à sa place.
function verifierMenuBatiment() {
  if (!menuBatiment) return;
  if (etatJeu.terminee || lireCase(etatJeu, menuBatiment.x, menuBatiment.y) !== menuBatiment.caseGrille) {
    fermerMenuBatiment();
  }
}


// ---------------------------------------------------------------------
// Déplacer sans glisser, et le clavier
// ---------------------------------------------------------------------

// « Déplacer » (menu du bâtiment) : le bâtiment est soulevé. C'est un
// geste comme le glisser, mais sans pointeur (pointeur: null) : la souris
// ou le curseur du clavier choisissent l'arrivée, un clic ou Entrée l'y
// posent, Échap ou un clic droit l'annulent.
function soulever(x, y) {
  geste = {
    mode: "deplacer", sansGlisser: true, pointeur: null,
    depart: { x: x, y: y }, arrivee: { x: x, y: y },
    caseGrille: lireCase(etatJeu, x, y) // pour voir s'il est toujours là
  };
  caseSurvolee = null;
  afficherAide(texteAideDeplacer()); // interface.js
  mettreAJourGrille();
}

// Pose le bâtiment soulevé sur la case c (échange si elle est occupée ;
// sur sa propre case, c'est un simple clic : il est sélectionné).
function poserBatimentSouleve(c) {
  const g = geste;
  geste = null;
  cacherAideDeplacer();
  mettreAJourGrille();
  if (etatJeu.terminee) return;
  // Posé sur sa propre case : le déplacement est annulé. Le bâtiment est
  // sélectionné, sans rouvrir le tiroir Détails sur un petit écran.
  if (c.x === g.depart.x && c.y === g.depart.y) {
    selection = { genre: "case", x: c.x, y: c.y };
    if (typeof suivreSelectionSansOuvrir === "function") suivreSelectionSansOuvrir(); // onglets.js
    afficherDetails();
    mettreAJourAffichage();
    return;
  }
  terminerDeplacement(g.depart, c);
}

// À chaque dessin : le bâtiment soulevé a disparu (démoli) ou la partie
// est finie : on le lâche.
function verifierBatimentSouleve() {
  if (!geste || !geste.sansGlisser) return;
  if (etatJeu.terminee || lireCase(etatJeu, geste.depart.x, geste.depart.y) !== geste.caseGrille) {
    geste = null;
    cacherAideDeplacer();
  }
}

// Le bâtiment soulevé est posé ou lâché : l'aide « Déplacer », si elle
// est encore affichée, s'en va (un autre message, lui, reste).
function cacherAideDeplacer() {
  if (document.getElementById("message").textContent === texteAideDeplacer()) cacherMessage(); // interface.js
}

// La consigne « Déplacer » : au doigt, elle parle de toucher, sans Échap.
function texteAideDeplacer() {
  return window.matchMedia("(pointer: coarse)").matches ? T.aideDeplacerDoigt : T.aideDeplacer;
}

// Ce que dit un lecteur d'écran sur une case : « Mine de fer (3, 2) »,
// « Case vide (1, 1) ». (Les coordonnées comptent à partir de 1.)
function nomCase(x, y, idBatiment) {
  return remplir(T.nomCase, {
    nom: idBatiment ? DONNEES.batiments[idBatiment].nom : T.caseVide,
    x: String(x + 1), y: String(y + 1) // (texte : pas d'espace des milliers)
  });
}

// Met le curseur sur la case (x, y) (et lui donne le focus si demandé).
function placerCurseur(x, y, donnerFocus) {
  const ancienne = document.getElementById("case-" + curseur.x + "-" + curseur.y);
  const nouvelle = document.getElementById("case-" + x + "-" + y);
  if (!nouvelle) return;
  if (ancienne) ancienne.tabIndex = -1;
  nouvelle.tabIndex = 0;
  curseur = { x: x, y: y };
  if (donnerFocus) nouvelle.focus();
}

// Une case reçoit le focus (Tab, flèches) : elle devient le curseur. Le
// bâtiment choisi (ou soulevé) s'y montre en aperçu, comme sous la souris.
function entreeFocusGrille(evenement) {
  const div = evenement.target.closest(".case");
  if (!div) return;
  const x = Number(div.dataset.x), y = Number(div.dataset.y);
  placerCurseur(x, y, false);
  if (!div.matches(":focus-visible")) return; // (un clic de souris : rien de plus)

  if (geste && geste.sansGlisser) {
    geste.arrivee = { x: x, y: y };
  } else if (!geste && outilChoisi !== null) {
    caseSurvolee = { x: x, y: y };
  }
  mettreAJourGrille();

  // La première fois, on rappelle les touches (sauf si une aide est en cours).
  if (!aideClavierMontree && outilChoisi === null && !geste) {
    aideClavierMontree = true;
    afficherAide(T.aideClavierGrille); // interface.js
  }
}

// Les touches, quand une case a le focus.
function toucheGrille(evenement) {
  const div = evenement.target.closest(".case");
  if (!div || evenement.altKey || evenement.ctrlKey || evenement.metaKey) return;
  const x = Number(div.dataset.x), y = Number(div.dataset.y);
  const largeur = etatJeu.grille[0].length, hauteur = etatJeu.grille.length;
  const touche = evenement.key;

  // Flèches : le curseur avance d'une case (dans le sens des coordonnées :
  // à l'écran, → descend vers la droite et ↓ vers la gauche). Début et
  // Fin : première et dernière case de la rangée.
  const pas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[touche];
  if (pas || touche === "Home" || touche === "End") {
    evenement.preventDefault(); // la page ne défile pas
    let nx = x, ny = y;
    if (pas) {
      nx = Math.max(0, Math.min(largeur - 1, x + pas[0]));
      ny = Math.max(0, Math.min(hauteur - 1, y + pas[1]));
    } else {
      nx = touche === "Home" ? 0 : largeur - 1;
    }
    if (nx !== x || ny !== y) placerCurseur(nx, ny, true); // (focusin fait le reste)
    return;
  }

  // Touche Menu, ou Maj+F10 : le menu du bâtiment, au coin de la case.
  // (Avec un outil choisi, elle le repose, comme le clic droit.)
  if (touche === "ContextMenu" || (touche === "F10" && evenement.shiftKey)) {
    evenement.preventDefault();
    menuClavierA = Date.now();
    const soulevait = geste && geste.sansGlisser;
    annulerGeste(); // (un bâtiment soulevé est juste reposé)
    if (soulevait || etatJeu.terminee) return;
    if (outilChoisi !== null) {
      choisirOutil(null); // panneaux.js
      return;
    }
    if (lireCase(etatJeu, x, y)) {
      const cadre = div.getBoundingClientRect();
      ouvrirMenuBatiment(x, y, cadre.left + cadre.width / 2, cadre.top + cadre.height / 2);
    }
    return;
  }

  if (evenement.shiftKey) return;
  if (touche !== "Enter" && touche !== " " && touche !== "Delete" && touche !== "Backspace") return;
  evenement.preventDefault();
  if (evenement.repeat || etatJeu.terminee) return; // (touche gardée enfoncée : une seule fois)

  // Suppr (ou Retour arrière) : démolir le bâtiment de la case.
  if (touche === "Delete" || touche === "Backspace") {
    annulerGeste();
    if (lireCase(etatJeu, x, y)) proposerDemolition([{ x: x, y: y }]);
    return;
  }

  // Entrée ou Espace : comme un clic sur la case.
  if (geste && geste.sansGlisser) {
    poserBatimentSouleve({ x: x, y: y });
  } else if (outilChoisi === "demolir") {
    proposerDemolition([{ x: x, y: y }]);
  } else if (outilChoisi !== null) {
    proposerConstruction([{ x: x, y: y }], outilChoisi);
  } else if (lireCase(etatJeu, x, y)) {
    terminerDeplacement({ x: x, y: y }, { x: x, y: y }); // sélectionne le bâtiment
  } else {
    afficherAide(T.aideClavierGrille); // case vide sans outil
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

  // Un seul bâtiment : on construit tout de suite. Une zone de plusieurs
  // cases coûte plus cher : on demande confirmation.
  if (nombre === 1) {
    construireEtReposerOutil(cases, idBatiment);
    return;
  }
  const texte = remplir(T.confirmerConstruction, {
    n: nombre,
    nom: DONNEES.batiments[idBatiment].nom,
    cout: coutConstruction(etatJeu, cases, idBatiment)
  });
  demanderConfirmation(texte, function () {
    construireEtReposerOutil(cases, idBatiment);
  }, T.boutonConstruire);
}

// Construit, puis quitte le mode construction si ça a marché (on n'a
// pas à appuyer sur Échap après chaque bâtiment). En cas d'échec (pas
// assez d'argent…), l'outil reste choisi pour réessayer ailleurs.
function construireEtReposerOutil(cases, idBatiment) {
  const resultat = construireBatiments(etatJeu, cases, idBatiment);
  if (resultat.ok) jouerSon("construire"); // sons.js
  if (resultat.ok && outilChoisi === idBatiment) choisirOutil(null); // panneaux.js
  afficherResultat(resultat); // après : choisirOutil(null) efface le bandeau
}


// ---------------------------------------------------------------------
// Glisser un bâtiment du dock jusqu'à la grille
// ---------------------------------------------------------------------
// On appuie sur une tuile du dock, on glisse jusqu'à une case vide et on
// relâche : le bâtiment est construit là. Tant qu'on n'a pas bougé de
// quelques pixels, ce n'est qu'un clic (la tuile choisit l'outil, comme
// avant). Pendant le glisser, une petite image du bâtiment suit le
// pointeur hors de la grille ; sur la grille, c'est l'aperçu transparent
// de la case visée qui le remplace.

const SEUIL_GLISSER = 6; // pixels à parcourir avant que ce soit un glisser

// Vrai si le dernier appui sur une tuile du dock est devenu un glisser :
// le « clic » que le navigateur envoie parfois ensuite sur la tuile ne
// doit alors pas choisir l'outil (voir panneaux.js).
let dernierAppuiAGlisse = false;

// Appelée par panneaux.js quand on appuie sur une tuile de bâtiment.
function debutGlisserDepuisDock(evenement, idBatiment) {
  dernierAppuiAGlisse = false;
  if (evenement.button !== 0 || etatJeu.terminee) return;
  if (gesteDejaEnCours(evenement)) return;
  // Au doigt, le navigateur « attache » le pointeur à la tuile : on le
  // libère pour que la grille sous le doigt soit bien trouvée.
  if (evenement.target.hasPointerCapture && evenement.target.hasPointerCapture(evenement.pointerId)) {
    evenement.target.releasePointerCapture(evenement.pointerId);
  }
  geste = {
    mode: "poser",
    outil: idBatiment,
    depart: null,
    arrivee: null,        // case visée, ou null hors de la grille
    x0: evenement.clientX, // point de départ, pour le seuil
    y0: evenement.clientY,
    glisse: false,         // vrai une fois le seuil franchi
    outilAvant: outilChoisi, // remis si le glisser est annulé
    pointeur: evenement.pointerId
  };
}

function pendantGlisserDepuisDock(evenement) {
  const g = geste;
  if (!g.glisse) {
    const distance = Math.hypot(evenement.clientX - g.x0, evenement.clientY - g.y0);
    if (distance < SEUIL_GLISSER) return;
    g.glisse = true;
    dernierAppuiAGlisse = true;
    // Le bâtiment glissé devient l'outil (aperçu, vitesse prévue…).
    // choisirOutil() abandonne le geste en cours : on le remet après.
    if (outilChoisi !== g.outil) choisirOutil(g.outil); // panneaux.js
    geste = g;
    creerImageGlissee(g.outil);
  }
  evenement.preventDefault(); // pas de sélection de texte pendant le glisser

  const c = caseSousPointeur(evenement);
  const image = document.getElementById("image-glissee");
  if (image) {
    image.style.left = evenement.clientX + "px";
    image.style.top = evenement.clientY + "px";
    image.hidden = !!c; // sur la grille, l'aperçu de la case suffit
  }
  const avant = g.arrivee;
  if (!c !== !avant || (c && (c.x !== avant.x || c.y !== avant.y))) {
    g.arrivee = c;
    mettreAJourGrille();
  }
}

function finGlisserDepuisDock(evenement) {
  const g = geste;
  geste = null;
  retirerImageGlissee();
  if (!g.glisse) return; // simple clic : la tuile s'en occupe

  const c = caseSousPointeur(evenement);
  if (!c || etatJeu.terminee) {
    choisirOutil(null); // lâché hors de la grille : on annule
    return;
  }
  // On construit (ou on explique pourquoi c'est impossible : case
  // occupée, pas assez d'argent…), puis on repose l'outil dans tous les
  // cas : le glisser est fini. (Le message vient après choisirOutil(),
  // qui efface le bandeau.)
  const resultat = lireCase(etatJeu, c.x, c.y)
    ? { ok: false, message: "aucuneCaseVide" }
    : construireBatiments(etatJeu, [c], g.outil);
  if (resultat.ok) jouerSon("construire"); // sons.js
  choisirOutil(null); // panneaux.js
  afficherResultat(resultat);
}

// La petite image du bâtiment qui suit le pointeur hors de la grille.
function creerImageGlissee(idBatiment) {
  retirerImageGlissee();
  const image = creerMiniature(idBatiment); // panneaux.js
  image.id = "image-glissee";
  image.hidden = true; // montrée au premier mouvement
  document.body.appendChild(image);
}

function retirerImageGlissee() {
  const image = document.getElementById("image-glissee");
  if (image) image.remove();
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
    const resultat = demolirBatiments(etatJeu, cases);
    afficherResultat(resultat);
    if (resultat.ok) { secouer(Math.min(0.6, 0.25 + nombre * 0.05)); jouerSon("demolir"); } // effets.js, sons.js
    afficherDetails(); // le bâtiment affiché a peut-être disparu
  }, T.boutonDemolir);
}

function terminerDeplacement(depart, arrivee) {
  // Pas bougé : c'est un simple clic, on affiche les détails du bâtiment.
  if (depart.x === arrivee.x && depart.y === arrivee.y) {
    selection = { genre: "case", x: depart.x, y: depart.y };
    afficherDetails();
    mettreAJourAffichage();
    return;
  }

  const resultat = deplacerBatiment(etatJeu, depart.x, depart.y, arrivee.x, arrivee.y);
  afficherResultat(resultat);
  // Les bâtiments déplacés (deux en cas d'échange) atterrissent.
  if (resultat.ok) { atterrissages = [arrivee, depart]; jouerSon("deplacer"); } // sons.js

  // La sélection suit le bâtiment déplacé (sans ouvrir le tiroir Détails
  // sur un petit écran : le joueur range son usine, onglets.js).
  selection = { genre: "case", x: arrivee.x, y: arrivee.y };
  if (typeof suivreSelectionSansOuvrir === "function") suivreSelectionSansOuvrir();
  afficherDetails();
  mettreAJourAffichage();
}


// Vitesse qu'aurait le bâtiment de la case « depart » une fois posé sur
// « arrivee », ou null s'il ne produit rien. On la calcule sur une copie
// de la grille où le déplacement est déjà fait : le bâtiment ne compte
// plus à son ancienne place (et, en cas d'échange, l'autre y est).
function vitesseApresDeplacement(depart, arrivee) {
  const caseGrille = lireCase(etatJeu, depart.x, depart.y);
  if (!caseGrille || !caseGrille.recette) return null;
  const grille = etatJeu.grille.map(function (ligne) { return ligne.slice(); });
  grille[depart.y][depart.x] = grille[arrivee.y][arrivee.x];
  grille[arrivee.y][arrivee.x] = caseGrille;
  return detailVitesse({ grille: grille }, arrivee.x, arrivee.y, caseGrille.batiment).vitesse; // moteur.js
}


// ---------------------------------------------------------------------
// Un bâtiment (sert aussi aux vignettes du dock)
// ---------------------------------------------------------------------

// Icône affichée au-dessus du bâtiment : celle du bâtiment, sinon celle de ce
// qu'il fabrique (recette donnée, ou sa première recette).
function iconeBatiment(idBatiment, idRecette) {
  const batiment = DONNEES.batiments[idBatiment];
  if (batiment.icone) return batiment.icone;
  const recette = DONNEES.recettes[idRecette || batiment.recettes[0]];
  if (!recette) return "";
  const premier = Object.keys(recette.sorties)[0];
  return DONNEES.produits[premier] ? DONNEES.produits[premier].icone || "" : "";
}

// Repères de l'image d'un bâtiment (voir « images » dans data.js).
// Valeurs par défaut si un bâtiment n'a pas encore ses repères.
function reperesImage(idBatiment) {
  return DONNEES.images.reperes[idBatiment] || { haut: 0.4, cheminee: null };
}

// Hauteur du sommet d'un bâtiment à l'écran, au-dessus du coin avant de
// sa case, en part de la taille d'une case. (L'image fait 1,8 case de
// large et le coin avant est à 89,64 % de sa hauteur.)
function hauteurImage(idBatiment) {
  return (0.8964 - reperesImage(idBatiment).haut) * 1.8;
}

// Crée un bâtiment. Son dessin est une image (rendue avec Blender), dont
// le point d'accroche est le coin avant de sa case :
// <div class="bat">                  point d'accroche (taille nulle)
//   <div class="sprite">             (garde l'objet qui s'envole)
//     <div class="corps">            l'image et ce qui bouge avec elle
//       dessin (image de fond), barre de progression, fumée, icône
// Les animations (pousser, s'écraser, respirer) se jouent sur « corps ».
// Tout est en 2D : le bâtiment va dans l'emplacement de sa case, dans le
// calque #batiments posé à plat sur la grille (pas dans la case en 3D).
function creerVolume(idBatiment) {
  const batiment = DONNEES.batiments[idBatiment];
  const reperes = reperesImage(idBatiment);

  const bat = document.createElement("div");
  bat.className = "bat type-" + batiment.type;
  bat.style.setProperty("--haut", reperes.haut);

  let html =
    '<div class="sprite"><div class="corps">' +
    '<div class="dessin" style="background-image:url(' + DONNEES.images.dossier + idBatiment + '.png)"></div>';
  if (batiment.recettes.length > 0) {
    html += '<span class="piste-progres"><span class="progres"></span></span>';
  }
  if (reperes.cheminee) {
    // Les bâtiments qui polluent leurs voisins crachent une fumée plus sombre.
    const style = ' style="left:' + reperes.cheminee[0] * 100 + "%;top:" + reperes.cheminee[1] * 100 + '%"';
    const classe = "fumee" + (batiment.pollutionLocale ? " sale" : "");
    html += '<span class="' + classe + '"' + style + "></span>" +
      '<span class="' + classe + '"' + style + "></span>";
  }
  html += '<span class="enseigne">' + iconeBatiment(idBatiment) + "</span>";
  html += "</div></div>";
  bat.innerHTML = html;
  return bat;
}


// ---------------------------------------------------------------------
// Dessin de la grille (à chaque tick et pendant un geste)
// ---------------------------------------------------------------------
// Les volumes ne sont créés qu'à l'arrivée d'un bâtiment : à chaque tick
// on change seulement leurs classes et variables. Sinon, la fumée et les
// animations repartiraient de zéro toutes les secondes.

function mettreAJourGrille() {
  // La grille a changé de taille (agrandissement) : on recrée les cases.
  const hauteur = etatJeu.grille.length;
  const largeur = etatJeu.grille[0].length;
  if (!document.getElementById("case-" + (largeur - 1) + "-" + (hauteur - 1))) {
    construireGrille();
  }
  mettreAJourAgrandissement();
  verifierMenuBatiment();
  verifierBatimentSouleve();

  // Les cases couvertes par la zone en cours, s'il y en a une.
  let zone = [];
  if (geste && geste.mode === "poser") {
    if (geste.arrivee) zone = [geste.arrivee]; // la case visée par le glisser
  } else if (geste && geste.mode === "zone") {
    zone = casesDuRectangle(geste.depart, geste.arrivee);
  } else if (!geste && caseSurvolee && outilChoisi !== null) {
    zone = [caseSurvolee]; // simple survol : une seule case
  }

  const budget = { objets: dessinSansAnimation ? 0 : MAX_OBJETS_PAR_DESSIN };
  for (let y = 0; y < etatJeu.grille.length; y++) {
    for (let x = 0; x < etatJeu.grille[y].length; x++) {
      dessinerCase(x, y, zone, budget);
    }
  }
  dessinSansAnimation = false;
  atterrissages = [];
}

// Classes de la case recopiées sur son emplacement (voir dessinerCase) :
// actif (fumée), en attente, sélection, zone à démolir, déplacement.
const CLASSES_EMPLACEMENT = ["actif", "en-attente", "selectionnee", "zone-demolir", "deplace"];

function dessinerCase(x, y, zone, budget) {
  const div = document.getElementById("case-" + x + "-" + y); // le sol
  const emplacement = document.getElementById("emplacement-" + x + "-" + y); // le bâtiment
  const caseGrille = etatJeu.grille[y][x];
  const cle = x + "-" + y;
  const idBatiment = caseGrille ? caseGrille.batiment : null;
  let avant = dejaDessine[cle] || { batiment: null, fabrications: 0 };
  // Un bâtiment arrive par déplacement : on recrée toujours son volume
  // (même s'il remplace un bâtiment du même type, lors d'un échange).
  const arrive = atterrissages.some(function (c) { return c.x === x && c.y === y; });
  if (arrive && idBatiment) avant = { batiment: null, fabrications: 0 };

  // --- Classes de la case (le sol) : sélection, zone, déplacement ---
  const dansZone = zone.some(function (c) { return c.x === x && c.y === y; });
  div.classList.toggle("selectionnee",
    !!(selection && selection.genre === "case" && selection.x === x && selection.y === y));
  div.classList.toggle("zone-construire", dansZone && outilChoisi !== "demolir");
  div.classList.toggle("zone-demolir", dansZone && outilChoisi === "demolir");
  const deplacement = geste && geste.mode === "deplacer";
  div.classList.toggle("deplace", !!(deplacement && geste.depart.x === x && geste.depart.y === y));
  div.classList.toggle("cible", !!(deplacement && geste.arrivee.x === x && geste.arrivee.y === y &&
    (geste.arrivee.x !== geste.depart.x || geste.arrivee.y !== geste.depart.y)));

  // --- Le bâtiment a changé : on retire l'ancien volume, on crée le nouveau ---
  if (avant.batiment !== idBatiment) {
    const ancien = emplacement.querySelector(".bat:not(.fantome)");
    if (ancien) {
      if (!dessinSansAnimation && !arrive && !idBatiment) {
        effondrer(emplacement, ancien); // démolition
      } else {
        ancien.remove();
      }
    }
    // Hauteur du bâtiment de la case : l'étiquette de vitesse se pose au-dessus.
    emplacement.style.setProperty("--hcase", idBatiment ? hauteurImage(idBatiment) : 0);
    // Nom lu par les lecteurs d'écran (la case ne montre qu'une image).
    div.setAttribute("aria-label", nomCase(x, y, idBatiment));
    if (idBatiment) {
      const volume = creerVolume(idBatiment);
      emplacement.appendChild(volume);
      if (!dessinSansAnimation && !mouvementReduit()) {
        volume.classList.add(arrive ? "atterrit" : "pousse");
        if (!arrive) elementEphemere(emplacement, "poussiere");
      }
    }
  }

  // --- Contenu ---
  if (caseGrille === null) {
    dessinerCaseVide(div, emplacement, x, y, dansZone);
  } else {
    retirerFantome(emplacement);
    dessinerBatiment(div, emplacement, x, y, caseGrille, avant, budget);
  }

  // Case visée par un déplacement : la vitesse qu'aurait le bâtiment là
  // (comme l'aperçu d'une construction), pour bien choisir où le poser.
  if (div.classList.contains("cible")) {
    const vitesse = vitesseApresDeplacement(geste.depart, { x: x, y: y });
    // (Bâtiment de support : pas d'étiquette, pas même la flèche du
    // bâtiment qui occupe la case, puisqu'il va en partir.)
    etiquette(emplacement, vitesse === null ? "" : formaterPourcent(vitesse),
      "apercu-vitesse " + classeVitesse(vitesse || 1));
  }

  // L'emplacement reprend les classes de la case dont le CSS des bâtiments
  // se sert (et seulement celles-là : « nouvelle », par exemple, n'a pas
  // de sens ici). Une case vide sélectionnée a déjà son anneau au sol :
  // pas besoin des bords avant par-dessus.
  for (const classe of CLASSES_EMPLACEMENT) {
    let garder = div.classList.contains(classe);
    if (classe === "selectionnee" && caseGrille === null) garder = false;
    emplacement.classList.toggle(classe, garder);
  }

  dejaDessine[cle] = {
    batiment: idBatiment,
    fabrications: caseGrille ? caseGrille.fabrications || 0 : 0
  };
}

// Démolition : une copie de l'ancien volume s'enfonce dans un nuage de
// poussière, puis disparaît.
function effondrer(div, volume) {
  if (mouvementReduit()) {
    volume.remove();
    return;
  }
  volume.classList.add("effondre");
  // L'animation se joue sur « corps », à l'intérieur : on attend la
  // fin de « effondre » (et pas celle d'un objet qui s'envolait encore).
  volume.addEventListener("animationend", function (evenement) {
    if (evenement.animationName === "effondre") volume.remove();
  });
  setTimeout(function () { volume.remove(); }, 1000);
  elementEphemere(div, "poussiere grosse");
}

// Aperçu en transparence du bâtiment qu'on s'apprête à poser.
// (div : l'emplacement de la case, dans le calque des bâtiments.)
function montrerFantome(div, idBatiment) {
  let fantome = div.querySelector(".fantome");
  if (fantome && fantome.dataset.batiment !== idBatiment) {
    fantome.remove();
    fantome = null;
  }
  if (!fantome) {
    fantome = creerVolume(idBatiment);
    fantome.classList.add("fantome");
    fantome.dataset.batiment = idBatiment;
    div.appendChild(fantome);
  }
  return fantome;
}

function retirerFantome(div) {
  const fantome = div.querySelector(".fantome");
  if (fantome) fantome.remove();
}

// Petite étiquette posée au-dessus d'une case (vitesse prévue, etc.).
// Une seule par case ; texte vide = pas d'étiquette.
// (div : l'emplacement de la case, dans le calque des bâtiments.)
function etiquette(div, texte, classe) {
  let element = div.querySelector(".etiquette");
  if (!texte) {
    if (element) element.remove();
    return;
  }
  if (!element) {
    element = document.createElement("span");
    div.appendChild(element);
  }
  element.className = "etiquette " + classe;
  element.textContent = texte;
}

// Case vide. Si le joueur a choisi un bâtiment qui produit, on affiche
// la vitesse qu'il aurait ici : ça aide à bien le placer.
function dessinerCaseVide(div, emplacement, x, y, dansZone) {
  div.classList.remove("actif", "en-attente");

  // Aperçu : le bâtiment choisi sous la souris (ou dans la zone), ou le
  // bâtiment déplacé au-dessus de sa case d'arrivée.
  let apercu = null;
  if (dansZone && outilChoisi !== null && outilChoisi !== "demolir") apercu = outilChoisi;
  if (div.classList.contains("cible")) apercu = lireCase(etatJeu, geste.depart.x, geste.depart.y).batiment;
  if (apercu) montrerFantome(emplacement, apercu);
  else retirerFantome(emplacement);

  if (outilChoisi === null || outilChoisi === "demolir" ||
      DONNEES.batiments[outilChoisi].recettes.length === 0) {
    etiquette(emplacement, "");
    return;
  }
  // Vitesse normale (100 %) : rien à signaler, sauf sous la souris.
  const vitesse = detailVitesse(etatJeu, x, y, outilChoisi).vitesse;
  const classe = classeVitesse(vitesse);
  etiquette(emplacement, (classe || dansZone) ? formaterPourcent(vitesse) : "", "apercu-vitesse " + classe);
}

// Case avec un bâtiment : état (tourne, en attente), barre de
// progression, objets qui sortent, vitesse si elle n'est pas normale.
function dessinerBatiment(div, emplacement, x, y, caseGrille, avant, budget) {
  const volume = emplacement.querySelector(".bat:not(.fantome):not(.effondre)");
  if (!volume) return;

  // Bâtiment de support : il ne produit rien.
  if (!caseGrille.recette) {
    div.classList.remove("actif", "en-attente");
    etiquette(emplacement, "");
    return;
  }

  const recette = DONNEES.recettes[caseGrille.recette];
  div.classList.toggle("en-attente", caseGrille.enAttente);
  div.classList.toggle("actif", !caseGrille.enAttente);

  // L'icône au-dessus du bâtiment suit la recette choisie (ex. verre ou bouteille).
  const enseigne = volume.querySelector(".enseigne");
  const icone = iconeBatiment(caseGrille.batiment, caseGrille.recette);
  if (enseigne.textContent !== icone) enseigne.textContent = icone;

  // Barre de progression devant le socle : quand elle repart à zéro, pas de
  // transition (sinon on la verrait reculer).
  const pourcentage = Math.min(100, (caseGrille.progression / recette.dureeTicks) * 100);
  const progres = volume.querySelector(".progres");
  const ancienPourcentage = Number(progres.dataset.p || 0);
  progres.classList.toggle("sans-transition", pourcentage < ancienPourcentage);
  progres.dataset.p = pourcentage;
  progres.style.width = pourcentage + "%";

  // Une ou plusieurs fabrications terminées depuis le dernier dessin :
  // l'objet fabriqué sort du sommet, et le bâtiment « respire ».
  const nouvelles = (caseGrille.fabrications || 0) - avant.fabrications;
  if (nouvelles > 0 && avant.batiment === caseGrille.batiment && budget.objets > 0 && !mouvementReduit()) {
    budget.objets--;
    const sortie = Object.keys(recette.sorties)[0];
    // L'objet part du sommet du bâtiment (dans le « sprite », pour qu'il
    // ne suive pas l'écrasement du bâtiment qui respire).
    const objet = elementEphemere(volume.querySelector(".sprite"), "objet", DONNEES.produits[sortie].icone);
    // Un léger décalage au hasard : les bâtiments ne battent pas tous en même temps.
    objet.style.animationDelay = Math.floor(Math.random() * 400) + "ms";
    // (animate() plutôt qu'une classe CSS : relancer une classe force le
    // navigateur à recalculer la page, ce qui coûte cher sur 144 cases.)
    volume.querySelector(".corps").animate(
      [{ scale: "1 1" }, { scale: "1.05 0.9", offset: 0.35 }, { scale: "1 1" }],
      { duration: 350, easing: "ease-out" }
    );
  }

  // Vitesse : une petite flèche si elle n'est pas normale (le chiffre
  // est dans l'infobulle et dans Détails).
  const classe = classeVitesse(vitesseBatiment(etatJeu, x, y));
  const fleche = classe === "rapide" ? T.iconeRapide : (classe === "lent" ? T.iconeLent : "");
  etiquette(emplacement, fleche, "vitesse-case " + classe);
}

// Infobulle d'une case (calculée au moment du survol).
function infobulleCase(x, y) {
  const caseGrille = lireCase(etatJeu, x, y);
  if (!caseGrille) {
    if (outilChoisi && outilChoisi !== "demolir") return infobulleBatiment(outilChoisi, x, y); // panneaux.js
    return "";
  }
  return infobulleBatiment(caseGrille.batiment, x, y, caseGrille);
}


// ---------------------------------------------------------------------
// Bouton « Agrandir la grille » (sous la maquette)
// ---------------------------------------------------------------------

function clicAgrandir() {
  const suivant = agrandissementSuivant(etatJeu);
  if (!suivant) return;
  demanderConfirmation(
    remplir(T.confirmerAgrandissement, { n: suivant.taille, cout: suivant.prix }),
    function () {
      const resultat = agrandirGrille(etatJeu);
      if (resultat.ok) jouerSon("agrandir"); // sons.js
      afficherResultat(resultat);
    },
    T.boutonAgrandir
  );
}

// Texte du bouton (taille et prix du prochain agrandissement), grisé
// si c'est trop cher, caché quand la taille maximale est atteinte.
function mettreAJourAgrandissement() {
  const bouton = document.getElementById("agrandir");
  const suivant = agrandissementSuivant(etatJeu);
  if (!suivant) {
    bouton.hidden = true;
    return;
  }
  const html = '<span aria-hidden="true">' + T.iconeAgrandir + "</span> " +
    remplir(T.agrandir, { n: suivant.taille }) +
    ' <span class="prix">' + formaterArgent(suivant.prix) + "</span>";
  if (bouton.innerHTML !== html) bouton.innerHTML = html;
  bouton.hidden = false;
  bouton.classList.toggle("trop-cher", etatJeu.argent < suivant.prix);
}
