// =====================================================================
// grille.js : la grille (une maquette en 3D) et tout ce qu'on y fait à
// la souris.
// ---------------------------------------------------------------------
// La 3D : la grille est une simple grille de div (une par case), que le
// CSS incline (vue « isométrique », caméra fixe). Dans une case, un
// bâtiment est une image rendue en 3D avec Blender (img/batiments/),
// posée debout et tournée vers nous. Voir style.css, partie « 3D ».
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
// =====================================================================

// Le geste en cours, ou null. Exemple :
// { mode: "zone", outil: "mine_fer", depart: { x: 0, y: 0 }, arrivee: { x: 2, y: 1 } }
// mode vaut "zone" (construire/démolir) ou "deplacer".
// On mémorise l'outil au début du geste : s'il change entre-temps, le
// geste garde celui avec lequel il a commencé.
let geste = null;

// Moment où la fenêtre de confirmation a été fermée (voir debutGeste).
let confirmationFermeeA = 0;

// La case sous la souris (pour l'aperçu du bâtiment à poser), ou null.
let caseSurvolee = null;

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
  const ancienneTaille = zoneGrille.children.length > 0 ? Math.round(Math.sqrt(zoneGrille.children.length)) : 0;
  zoneGrille.innerHTML = "";

  const hauteur = etatJeu.grille.length;
  const largeur = etatJeu.grille[0].length;
  zoneGrille.style.gridTemplateColumns = "repeat(" + largeur + ", var(--taille-case))";

  ajusterTailleCases();

  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const div = document.createElement("div");
      div.className = "case";
      div.id = "case-" + x + "-" + y;
      div.dataset.x = x; // on range les coordonnées dans la div
      div.dataset.y = y;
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
    }
  }

  // Tout est neuf : on oublie l'ancien dessin, sans animer ce qui existe.
  dejaDessine = {};
  dessinSansAnimation = true;
}

// Taille d'une case : la maquette, vue en biais, est environ 1,4 fois
// plus large que la grille. On la fait tenir dans la colonne du centre :
// plus la grille est grande (ou la fenêtre petite), plus les cases sont
// petites. Appelée aussi quand la fenêtre change de taille.
function ajusterTailleCases() {
  const scene = document.getElementById("scene");
  const largeur = etatJeu.grille[0].length;
  const place = Math.min(scene.clientWidth || 700, 900);
  const taille = Math.max(30, Math.min(86, Math.floor(place * 0.94 / (largeur * 1.414))));
  scene.style.setProperty("--taille-case", taille + "px");
  scene.style.setProperty("--cases", largeur);
  document.getElementById("grille").className = taille < 48 ? "petites-cases" : "";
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

  // Survol : aperçu « fantôme » du bâtiment à poser.
  zoneGrille.addEventListener("pointermove", survolGrille);
  zoneGrille.addEventListener("pointerleave", function () {
    if (caseSurvolee) {
      caseSurvolee = null;
      mettreAJourGrille();
    }
  });

  // Clic droit sur la grille : on repose l'outil (sans menu du navigateur).
  zoneGrille.addEventListener("contextmenu", function (evenement) {
    evenement.preventDefault();
    if (outilChoisi !== null) choisirOutil(null); // panneaux.js
  });

  // La fenêtre change de taille : la maquette suit.
  window.addEventListener("resize", ajusterTailleCases);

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

// La souris passe sur la grille (sans geste) : on retient la case pour
// y montrer le bâtiment choisi en transparence.
function survolGrille(evenement) {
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
    const resultat = demolirBatiments(etatJeu, cases);
    afficherResultat(resultat);
    if (resultat.ok) secouer(Math.min(0.6, 0.25 + nombre * 0.05)); // effets.js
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

  const resultat = deplacerBatiment(etatJeu, depart.x, depart.y, arrivee.x, arrivee.y);
  afficherResultat(resultat);
  // Les bâtiments déplacés (deux en cas d'échange) atterrissent.
  if (resultat.ok) atterrissages = [arrivee, depart];

  // La sélection suit le bâtiment déplacé.
  selection = { genre: "case", x: arrivee.x, y: arrivee.y };
  afficherDetails();
  mettreAJourAffichage();
}


// ---------------------------------------------------------------------
// Un bâtiment en 3D (sert aussi aux vignettes du dock)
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

// Crée un bâtiment. Son dessin est une image (rendue avec Blender), posée
// debout sur le coin avant de la case et toujours tournée vers nous :
// <div class="bat">                  occupe la case (garde le 3D)
//   <div class="sprite">             point d'accroche : le coin avant
//     <div class="corps">            l'image et ce qui bouge avec elle
//       <img class="dessin">, barre de progression, fumée, icône
// Les animations (pousser, s'écraser, respirer) se jouent sur « corps ».
function creerVolume(idBatiment) {
  const batiment = DONNEES.batiments[idBatiment];
  const reperes = reperesImage(idBatiment);

  const bat = document.createElement("div");
  bat.className = "bat type-" + batiment.type;
  bat.style.setProperty("--haut", reperes.haut);

  let html =
    '<div class="sprite"><div class="corps">' +
    '<img class="dessin" alt="" draggable="false" src="' + DONNEES.images.dossier + idBatiment + '.png">';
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

  // Les cases couvertes par la zone en cours, s'il y en a une.
  let zone = [];
  if (geste && geste.mode === "zone") {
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

function dessinerCase(x, y, zone, budget) {
  const div = document.getElementById("case-" + x + "-" + y);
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
    const ancien = div.querySelector(".bat:not(.fantome)");
    if (ancien) {
      if (!dessinSansAnimation && !arrive && !idBatiment) {
        effondrer(div, ancien); // démolition
      } else {
        ancien.remove();
      }
    }
    // Hauteur du bâtiment de la case : l'étiquette de vitesse se pose au-dessus.
    div.style.setProperty("--hcase", idBatiment ? hauteurImage(idBatiment) : 0);
    // Nom lu par les lecteurs d'écran (la case ne montre qu'une icône).
    if (idBatiment) div.setAttribute("aria-label", DONNEES.batiments[idBatiment].nom);
    else div.removeAttribute("aria-label");
    if (idBatiment) {
      const volume = creerVolume(idBatiment);
      div.appendChild(volume);
      if (!dessinSansAnimation && !mouvementReduit()) {
        volume.classList.add(arrive ? "atterrit" : "pousse");
        if (!arrive) elementEphemere(div, "poussiere");
      }
    }
  }

  // --- Contenu ---
  if (caseGrille === null) {
    dessinerCaseVide(div, x, y, dansZone);
  } else {
    retirerFantome(div);
    dessinerBatiment(div, x, y, caseGrille, avant, budget);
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
function dessinerCaseVide(div, x, y, dansZone) {
  div.classList.remove("actif", "en-attente");

  // Aperçu : le bâtiment choisi sous la souris (ou dans la zone), ou le
  // bâtiment déplacé au-dessus de sa case d'arrivée.
  let apercu = null;
  if (dansZone && outilChoisi !== null && outilChoisi !== "demolir") apercu = outilChoisi;
  if (div.classList.contains("cible")) apercu = lireCase(etatJeu, geste.depart.x, geste.depart.y).batiment;
  if (apercu) montrerFantome(div, apercu);
  else retirerFantome(div);

  if (outilChoisi === null || outilChoisi === "demolir" ||
      DONNEES.batiments[outilChoisi].recettes.length === 0) {
    etiquette(div, "");
    return;
  }
  // Vitesse normale (100 %) : rien à signaler, sauf sous la souris.
  const vitesse = detailVitesse(etatJeu, x, y, outilChoisi).vitesse;
  const classe = classeVitesse(vitesse);
  etiquette(div, (classe || dansZone) ? formaterPourcent(vitesse) : "", "apercu-vitesse " + classe);
}

// Case avec un bâtiment : état (tourne, en attente), barre de
// progression, objets qui sortent, vitesse si elle n'est pas normale.
function dessinerBatiment(div, x, y, caseGrille, avant, budget) {
  const volume = div.querySelector(".bat:not(.fantome):not(.effondre)");
  if (!volume) return;

  // Bâtiment de support : il ne produit rien.
  if (!caseGrille.recette) {
    div.classList.remove("actif", "en-attente");
    etiquette(div, "");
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
  etiquette(div, fleche, "vitesse-case " + classe);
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
    function () { afficherResultat(agrandirGrille(etatJeu)); }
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
