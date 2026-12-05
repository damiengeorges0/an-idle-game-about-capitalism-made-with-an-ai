// =====================================================================
// actualites.js : le bandeau d'actualités, en bas de l'écran.
// ---------------------------------------------------------------------
// Une chaîne d'info en continu (« TDN ») dont les titres défilent de
// droite à gauche. À chaque tour, on prépare une nouvelle série :
//   1. les titres sur ce que le joueur vient de faire (événements
//      repérés en comparant deux « photos » de la partie, comme Benji) ;
//   2. un titre sur sa partie, avec ses vrais chiffres ;
//   3. un titre de la « ligne éditoriale » de la chaîne (propagande) ;
//   4. des brèves du monde, choisies selon l'état du monde (monde.js).
// Le défilement s'arrête tant que la souris (ou le focus) est dessus,
// pour pouvoir lire. Sans animation (réglage ✨ ou système), les titres
// s'affichent un par un, sans bouger.
// Tous les textes et réglages : DONNEES.actualites (data.js).
// =====================================================================

// Variables du fichier. (Tous les scripts partagent les mêmes noms : on
// évite les noms trop courants comme « enPause » ou « reprendre ».)
let photoActualites = null;   // la partie à la mise à jour précédente
let titresEnAttente = [];     // titres d'événements, pour le prochain tour
let titresDuTour = [];        // les titres du tour en cours
let numeroTitre = 0;          // sans animation : le titre affiché
let minuterieActualites = null; // le minuteur de la fin du tour (ou du titre)
let finPrevue = 0;            // Date.now() où ce minuteur doit sonner
let resteEnPause = 0;         // en pause : le temps qu'il restait (ms)
let actualitesEnPause = false;
let pauseDurable = false;      // pause demandée avec le bouton (l'étiquette)
let suiteActualites = null;   // ce qu'il faut faire quand le minuteur sonne

const A = DONNEES.actualites; // raccourci


// Construit le bandeau (une fois, au démarrage : appelée par initialiserInterface).
function construireActualites() {
  const bandeau = document.getElementById("actualites");
  bandeau.setAttribute("aria-label", T.actualites);
  document.getElementById("chaine").textContent = T.chaine;
  document.getElementById("en-direct").textContent = T.enDirect;
  // L'étiquette sert aussi de bouton pause, qui tient jusqu'au clic
  // suivant (utile au doigt, où il n'y a pas de survol).
  const etiquette = document.getElementById("etiquette-chaine");
  // Nom pour les lecteurs d'écran : « TDN, pause du bandeau d'actualités »
  // (aria-pressed dit si la pause est active).
  etiquette.setAttribute("aria-label", T.chaine + ", " + T.pauseBandeau);
  etiquette.onclick = basculerPauseActualites;
  definirInfobulle(etiquette, function () {
    return "<p>" + T.aideChaine + "</p><p class=\"aide\">" + T.aidePauseActualites + "</p>";
  });

  // Pause tant que la souris ou le focus clavier est sur le bandeau.
  bandeau.addEventListener("mouseenter", mettreActualitesEnPause);
  bandeau.addEventListener("mouseleave", reprendreActualites);
  bandeau.addEventListener("focusin", mettreActualitesEnPause);
  bandeau.addEventListener("focusout", reprendreActualites);

  photoActualites = photographierActualites();
  nouveauTour();
}

// À chaque mise à jour de l'affichage : on repère ce qui a changé et on
// garde les titres correspondants pour le prochain tour.
function mettreAJourActualites() {
  // Le joueur a changé le réglage ✨ (ou celui du système) en cours de
  // tour : on reprend ce tour tout de suite dans le bon mode (sinon le
  // texte resterait figé à gauche, ou on attendrait la fin du titre).
  const piste = document.getElementById("piste-actualites");
  if (mouvementReduit() !== piste.classList.contains("fixe")) {
    numeroTitre = 0;
    if (mouvementReduit()) afficherTitreFixe();
    else lancerDefilement();
  }
  // Onglet caché : le navigateur retarde les minuteurs (jusqu'à une
  // minute). Au retour, le tour est fini depuis longtemps : on n'attend pas.
  if (!actualitesEnPause && suiteActualites && Date.now() > finPrevue + 1000) {
    suiteActualites();
  }

  const photo = photographierActualites();
  const avant = photoActualites;
  photoActualites = photo;
  if (avant === null || etatJeu.terminee) return;

  // Une « clé » par sorte d'événement : si le joueur monte dix fois le
  // prix du même produit avant le prochain tour, on n'en garde qu'un titre.
  if (avant.batiments === 0 && photo.batiments > 0) annoncerActualite("premier", A.premierBatiment);
  else if (photo.batiments < avant.batiments) annoncerActualite("demolition", A.demolition);

  if (photo.taille > avant.taille) annoncerActualite("agrandir", remplir(A.agrandir, { n: String(photo.taille) }));

  if (photo.palier > avant.palier) {
    const palier = DONNEES.paliers.find(function (p) { return p.id === photo.palier; });
    annoncerActualite("palier", remplir(A.palier, { nom: palier ? palier.nom : "" }));
  }

  for (const idAchat in DONNEES.greenwashing) {
    if (photo.greenwashing[idAchat] && !avant.greenwashing[idAchat] && A.greenwashing[idAchat]) {
      annoncerActualite("achat-" + idAchat, A.greenwashing[idAchat]);
    }
  }

  for (const seuil of A.fortune) {
    if (avant.fortune < seuil.seuil && photo.fortune >= seuil.seuil) annoncerActualite("fortune-" + seuil.seuil, seuil.texte);
  }

  for (const idProduit in DONNEES.produits) {
    const produit = { produit: nomProduit(etatJeu, idProduit) }; // moteur.js
    if (photo.versions[idProduit] > avant.versions[idProduit]) {
      annoncerActualite("version-" + idProduit, remplir(A.nouvelleVersion, produit));
    }
    if (photo.prix[idProduit] > avant.prix[idProduit]) annoncerActualite("prix-" + idProduit, remplir(A.prixHausse, produit));
    if (photo.prix[idProduit] < avant.prix[idProduit]) annoncerActualite("prix-" + idProduit, remplir(A.prixBaisse, produit));
  }
}

// Les chiffres de la partie qui servent à repérer les événements.
function photographierActualites() {
  let batiments = 0;
  for (const ligne of etatJeu.grille) {
    for (const caseGrille of ligne) {
      if (caseGrille !== null) batiments++;
    }
  }
  const greenwashing = {};
  for (const idAchat in DONNEES.greenwashing) {
    greenwashing[idAchat] = etatJeu.greenwashing[idAchat] === true;
  }
  const versions = {};
  const prix = {};
  for (const idProduit in DONNEES.produits) {
    versions[idProduit] = lireVersion(etatJeu, idProduit); // etat.js
    prix[idProduit] = lireFacteurPrix(etatJeu, idProduit); // etat.js
  }
  return {
    batiments: batiments,
    taille: etatJeu.grille.length,
    palier: etatJeu.palier,
    fortune: etatJeu.fortune,
    greenwashing: greenwashing,
    versions: versions,
    prix: prix
  };
}

// Garde un titre pour le prochain tour. Un titre de même clé déjà en
// attente est remplacé (on garde le plus récent).
function annoncerActualite(cle, texte) {
  titresEnAttente = titresEnAttente.filter(function (titre) { return titre.cle !== cle; });
  titresEnAttente.push({ cle: cle, texte: texte });
}

// Les vrais chiffres, pour remplir les titres.
function chiffresActualites() {
  return {
    entreprise: T.entreprise,
    fortune: Math.floor(etatJeu.fortune),
    vendus: etatJeu.produitsVendus,
    batiments: photoActualites ? photoActualites.batiments : 0,
    monnaie: T.monnaie
  };
}


// ---------------------------------------------------------------------
// Le défilement
// ---------------------------------------------------------------------

// Prépare et lance un nouveau tour de titres.
function nouveauTour() {
  clearTimeout(minuterieActualites);
  const chiffres = chiffresActualites();

  // 1. Les événements, 2. un titre sur la partie, 3. la ligne
  // éditoriale, 4. des brèves du monde.
  const titres = titresEnAttente.map(function (titre) { return titre.texte; });
  titresEnAttente = [];
  // (Pas de titre sur la partie tant qu'elle n'a rien vendu : « 0 produits
  // vendus » ne ferait pas la une.)
  if (etatJeu.produitsVendus > 0) titres.push(choisir(A.partie)); // conseiller.js
  titres.push(choisir(A.propagande));
  const pollution = etatJeu.pollution / DONNEES.partie.pollutionMax * 100;
  // (Sponsor de la COP : des brèves rassurantes, quel que soit le monde.)
  const breves = (achatFait("brevesRassurantes") ? A.brevesRassurantes // monde.js
    : A.breves[etatPourPollution(pollution, 0)]).slice();
  // (Influenceurs : une de leurs brèves à chaque tour.)
  if (achatFait("brevesInfluenceurs")) titres.push(choisir(A.brevesInfluenceurs)); // conseiller.js
  while (titres.length < A.titresParTour && breves.length > 0) {
    // Une brève au hasard, retirée de la liste pour ne pas la répéter.
    titres.push(breves.splice(Math.floor(Math.random() * breves.length), 1)[0]);
  }
  titresDuTour = titres.map(function (texte) { return remplir(texte, chiffres); });
  numeroTitre = 0;

  if (mouvementReduit()) { // effets.js
    afficherTitreFixe();
  } else {
    lancerDefilement();
  }
}

// Avec animation : tous les titres à la suite, qui traversent le bandeau.
function lancerDefilement() {
  const piste = document.getElementById("piste-actualites");
  piste.classList.remove("fixe");
  remplirPiste(titresDuTour);

  // Le texte part du bord droit et sort par la gauche : il parcourt la
  // largeur du bandeau plus sa propre largeur, à vitesse constante.
  const largeurBandeau = document.getElementById("fenetre-actualites").clientWidth;
  const distance = largeurBandeau + piste.scrollWidth;
  const dureeMs = distance / A.vitesse * 1000;
  piste.style.setProperty("--depart", largeurBandeau + "px");
  piste.style.animationDuration = dureeMs + "ms";
  rejouerAnimation(piste, "defile"); // effets.js
  piste.style.animationPlayState = actualitesEnPause ? "paused" : "running";

  programmerSuite(dureeMs, nouveauTour);
}

// Sans animation : un titre à la fois, puis le suivant.
function afficherTitreFixe() {
  const piste = document.getElementById("piste-actualites");
  piste.classList.remove("defile");
  piste.classList.add("fixe");
  remplirPiste([titresDuTour[numeroTitre]]);
  programmerSuite(A.secondesParTitre * 1000, function () {
    numeroTitre++;
    if (numeroTitre >= titresDuTour.length || !mouvementReduit()) nouveauTour();
    else afficherTitreFixe();
  });
}

// Met les titres dans la piste, séparés par un losange.
function remplirPiste(titres) {
  const piste = document.getElementById("piste-actualites");
  piste.innerHTML = "";
  titres.forEach(function (texte, i) {
    if (i > 0) {
      const separateur = document.createElement("span");
      separateur.className = "separateur";
      separateur.setAttribute("aria-hidden", "true");
      separateur.textContent = "◆";
      piste.appendChild(separateur);
    }
    const titre = document.createElement("span");
    titre.textContent = texte; // textContent : jamais de HTML
    piste.appendChild(titre);
  });
}

// Le minuteur de la suite. En pause, il est arrêté et on retient le
// temps qu'il restait (voir mettreActualitesEnPause / reprendreActualites).
function programmerSuite(delaiMs, suite) {
  clearTimeout(minuterieActualites);
  suiteActualites = suite;
  if (actualitesEnPause) {
    resteEnPause = delaiMs;
    return;
  }
  finPrevue = Date.now() + delaiMs;
  minuterieActualites = setTimeout(suite, delaiMs);
}

function mettreActualitesEnPause() {
  if (actualitesEnPause) return;
  actualitesEnPause = true;
  clearTimeout(minuterieActualites);
  resteEnPause = Math.max(0, finPrevue - Date.now());
  document.getElementById("piste-actualites").style.animationPlayState = "paused";
}

function reprendreActualites(evenement) {
  if (pauseDurable) return; // le joueur a demandé la pause : elle tient
  const bandeau = document.getElementById("actualites");
  // Le focus passe d'un élément du bandeau à un autre, ou la souris est
  // encore dessus : on reste en pause.
  if (evenement && evenement.type === "focusout" && bandeau.contains(evenement.relatedTarget)) return;
  if (bandeau.matches(":hover") || bandeau.contains(document.activeElement)) return;
  relancerActualites();
}

// Fin de la pause : le défilement (ou le minuteur) repart d'où il en était.
function relancerActualites() {
  if (!actualitesEnPause) return;
  actualitesEnPause = false;
  document.getElementById("piste-actualites").style.animationPlayState = "running";
  programmerSuite(resteEnPause, suiteActualites);
}

// Le bouton pause (l'étiquette de la chaîne) : une pause qui tient même
// quand la souris s'en va, jusqu'au clic suivant.
function basculerPauseActualites() {
  pauseDurable = !pauseDurable;
  const etiquette = document.getElementById("etiquette-chaine");
  etiquette.setAttribute("aria-pressed", String(pauseDurable));
  etiquette.classList.toggle("en-pause", pauseDurable);
  document.getElementById("en-direct").textContent = pauseDurable ? T.enPause : T.enDirect;
  if (pauseDurable) mettreActualitesEnPause();
  else relancerActualites();
}
