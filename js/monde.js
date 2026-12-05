// =====================================================================
// monde.js : le monde autour de la maquette, qui s'abîme avec la pollution.
// ---------------------------------------------------------------------
// - une bande d'herbe le long du bord gauche du plateau, avec une rangée
//   d'arbres (images rendues avec Blender, voir outils/nature_blender.py) ;
// - une rivière le long du bord droit, où flottent des poissons morts ;
// - des oiseaux dans le ciel, et de la pluie acide à la fin.
//
// Tout suit la VRAIE pollution (etatJeu.pollution) : le greenwashing
// maquille la jauge, pas le monde. Seule exception, voulue : les arbres
// morts peuvent être repeints en vert, ou remplacés par du plastique,
// et un arbre en pot (« Compensation carbone ») ne craint rien.
//
// L'état du monde (0 = intact … 4 = fini) est mis sur <body> dans
// l'attribut data-monde : les couleurs de l'herbe et de l'eau, la pluie,
// etc. sont dans style.css. Réglages et seuils : DONNEES.monde (data.js).
// =====================================================================

// Variables du fichier.
let tailleMondeConstruit = 0; // taille de la grille quand les arbres ont été placés
let etatMondeAffiche = -1;    // le dernier état du monde affiché
let imagesArbres = [];        // l'image affichée par chaque arbre (pour ne changer que ce qui change)

// Construit les oiseaux et les poissons (une fois, au démarrage).
function construireMonde() {
  const M = DONNEES.monde;

  // Les oiseaux : autant que l'état qui en a le plus. On cache ceux en
  // trop selon l'état (voir mettreAJourMonde).
  const ciel = document.getElementById("oiseaux");
  ciel.innerHTML = "";
  const nombreOiseaux = Math.max.apply(null, M.oiseaux);
  for (let i = 0; i < nombreOiseaux; i++) {
    const oiseau = document.createElement("div");
    oiseau.className = "oiseau";
    // Chacun vole à sa hauteur, à sa vitesse, et part à son moment.
    oiseau.style.top = (8 + ((i * 47) % 28)) + "%";
    oiseau.style.animationDuration = (22 + ((i * 13) % 14)) + "s";
    oiseau.style.animationDelay = (-i * 7) + "s";
    oiseau.style.setProperty("--i", i); // pour les étaler quand rien ne bouge (style.css)
    oiseau.innerHTML = '<svg viewBox="0 0 24 10"><path d="M1 5Q6 0 12 6Q18 0 23 5"/></svg>';
    ciel.appendChild(oiseau);
  }

  // Les poissons morts, posés à plat sur la rivière.
  const riviere = document.getElementById("riviere");
  riviere.querySelectorAll(".poisson").forEach(function (p) { p.remove(); });
  const nombrePoissons = Math.max.apply(null, M.poissons);
  for (let i = 0; i < nombrePoissons; i++) {
    const poisson = document.createElement("span");
    poisson.className = "poisson";
    poisson.textContent = "🐟";
    poisson.style.left = (18 + i * 27) + "%";
    poisson.style.animationDelay = (-i * 1.3) + "s";
    riviere.appendChild(poisson);
  }

  // Oiseaux et poissons viennent d'être recréés, tous visibles : on force
  // mettreAJourMonde à recacher ceux en trop.
  etatMondeAffiche = -1;
}

// À chaque mise à jour de l'affichage.
function mettreAJourMonde() {
  const M = DONNEES.monde;
  const taille = etatJeu.grille.length;
  const pollution = etatJeu.pollution / DONNEES.partie.pollutionMax * 100; // en %

  // La grille a grandi : on replace la rangée d'arbres.
  if (taille !== tailleMondeConstruit) placerArbres(taille);

  // L'état général du monde : herbe, eau, oiseaux, pluie.
  const etat = etatPourPollution(pollution, 0);
  if (etat !== etatMondeAffiche) {
    etatMondeAffiche = etat;
    document.body.dataset.monde = etat;
    document.querySelectorAll("#oiseaux .oiseau").forEach(function (oiseau, i) {
      oiseau.hidden = i >= M.oiseaux[etat];
    });
    document.querySelectorAll("#riviere .poisson").forEach(function (poisson, i) {
      poisson.hidden = i >= M.poissons[etat];
    });
    document.getElementById("pluie").hidden = etat < M.etatPluie;
  }

  // L'arbre en pot (achat « arbreEnPot »).
  const pot = document.getElementById("arbre-en-pot");
  const potVisible = achatFait("arbreEnPot");
  if (pot.hidden === potVisible) pot.hidden = !potVisible; // (seulement si ça change)

  // Chaque arbre, avec ses seuils à lui, et le maquillage acheté.
  for (let i = 0; i < taille; i++) {
    const image = imageArbre(i, pollution);
    if (imagesArbres[i] === image) continue; // rien de changé pour cet arbre

    const arbre = document.getElementById("arbre-" + i);
    arbre.style.backgroundImage = "url(img/nature/arbre-" + image + ".png)";
    // Un petit sursaut quand il change (pas au premier affichage).
    if (imagesArbres[i] !== undefined) rejouerAnimation(arbre, "change"); // effets.js
    imagesArbres[i] = image;
  }
}

// Place un arbre au bord gauche du plateau, en face de chaque ligne.
// Ils utilisent les mêmes « emplacements » que les bâtiments (style.css),
// sur une colonne imaginaire x = −1.
function placerArbres(taille) {
  const calque = document.getElementById("nature");
  calque.innerHTML = "";
  imagesArbres = [];
  for (let y = 0; y < taille; y++) {
    const emplacement = document.createElement("div");
    emplacement.className = "emplacement";
    emplacement.style.setProperty("--x", -1);
    emplacement.style.setProperty("--y", y);
    emplacement.style.zIndex = y - 1; // x + y, comme les bâtiments

    const arbre = document.createElement("div");
    arbre.className = "arbre-monde"; // pas « arbre » : déjà pris (panneaux.js)
    arbre.id = "arbre-" + y;
    // Le sursaut fini, on retire la classe « change » : sinon elle
    // remplacerait pour toujours l'animation du vent (style.css).
    arbre.addEventListener("animationend", function (evenement) {
      if (evenement.animationName === "changer-arbre") arbre.classList.remove("change");
    });
    // Tailles un peu différentes, et le vent ne les balance pas ensemble.
    arbre.style.setProperty("--taille-arbre", 0.85 + ((y * 7) % 5) * 0.06);
    arbre.style.animationDelay = (-((y * 11) % 7) * 0.6) + "s";
    emplacement.appendChild(arbre);
    calque.appendChild(emplacement);
  }

  // L'arbre en pot de la « Compensation carbone » : au bout de la rangée,
  // côté joueur. Caché tant que l'achat n'est pas fait (mettreAJourMonde).
  const emplacementPot = document.createElement("div");
  emplacementPot.className = "emplacement";
  emplacementPot.style.setProperty("--x", -1);
  emplacementPot.style.setProperty("--y", taille);
  emplacementPot.style.zIndex = taille - 1;
  const pot = document.createElement("div");
  pot.className = "arbre-en-pot";
  pot.id = "arbre-en-pot";
  pot.textContent = DONNEES.monde.arbreEnPot;
  pot.hidden = !achatFait("arbreEnPot");
  emplacementPot.appendChild(pot);
  calque.appendChild(emplacementPot);

  tailleMondeConstruit = taille;
}

// L'image de l'arbre n° i (« sain », « mort », « peint »…) pour une
// pollution donnée (en %), avec le maquillage acheté. Sert aussi à
// l'écran de fin, pour compter les arbres.
function imageArbre(i, pollution) {
  const M = DONNEES.monde;
  let image = M.arbres[etatPourPollution(pollution, decalageArbre(i))];
  if (achatFait("repeintArbres") && M.arbresRepeints.indexOf(image) !== -1) image = M.arbrePeint;
  if (achatFait("arbresPlastique") && image === M.arbres[M.arbres.length - 1]) image = M.arbrePlastique;
  return image;
}

// L'état (0 à 4) pour une pollution donnée, avec un décalage des seuils
// (en points de %, positif = l'arbre résiste plus longtemps).
function etatPourPollution(pollution, decalage) {
  let etat = 0;
  for (const seuil of DONNEES.monde.seuils) {
    if (pollution >= seuil + decalage) etat++;
  }
  return etat;
}

// Le décalage des seuils de l'arbre n° i : toujours le même pour un
// arbre donné (pas de hasard, sinon les arbres changeraient au hasard
// à chaque rechargement), entre −ecartArbres et +ecartArbres.
function decalageArbre(i) {
  const ecart = DONNEES.monde.ecartArbres;
  return ((i * 37) % (2 * ecart + 1)) - ecart;
}

// Vrai si un achat de Communication qui a ce champ (ex. « repeintArbres »)
// a été fait.
function achatFait(champ) {
  for (const idAchat in DONNEES.greenwashing) {
    if (DONNEES.greenwashing[idAchat][champ] && etatJeu.greenwashing[idAchat] === true) return true;
  }
  return false;
}
