// =====================================================================
// conseiller.js : Benji, le billet de 100 $ qui donne des conseils.
// ---------------------------------------------------------------------
// Il est en bas à droite de l'écran et parle dans une bulle :
// - il RÉAGIT aux événements (premier bâtiment, démolition, achat de
//   Communication, nouveau palier, pollution qui franchit un seuil) ;
// - il donne des CONSEILS de jeu quand une situation se présente
//   (bâtiment en attente, stock qui s'entasse…) ;
// - il lance de temps en temps une MAXIME libérale, et aussi quand on
//   clique sur lui.
// On peut le faire taire : il s'endort (réglage gardé dans le navigateur)
// et se réveille quand on clique sur lui.
//
// Pour reconnaître un événement, on compare à chaque mise à jour une
// « photo » de la partie avec la précédente. Rien n'est sauvegardé :
// après un rechargement de la page, il ne répète pas ses réactions.
// Tous ses textes et ses délais sont dans data.js (DONNEES.conseiller).
// =====================================================================

// Variables du fichier (déclarées en premier, voir main.js).
let benjiEveille = true;      // faux = il dort (le joueur l'a fait taire)
let photoPrecedente = null;   // la partie à la mise à jour précédente
let derniereParole = 0;       // Date.now() de sa dernière phrase
let dernierConseil = 0;       // Date.now() de son dernier conseil
let conseilsDonnes = {};      // id du conseil → Date.now() où il l'a donné
let prochaineMaxime = 0;      // Date.now() à partir duquel il peut lancer une maxime
let attenteDepuis = 0;        // depuis quand un bâtiment est en attente (0 = aucun)
let derniereDemolition = 0;   // pour ne pas commenter chaque démolition
let texteEnReserve = null;    // phrase à dire dès qu'aucune fenêtre n'est ouverte
let reserveImportante = false; // cette phrase-là est-elle un événement (il saute) ?
let minuterieBulle = null;    // le minuteur qui referme la bulle
let minuterieParle = null;    // le minuteur qui arrête l'animation « parle »
let minuterieSortie = null;   // le minuteur qui cache la bulle à la fin de sa sortie

const C = DONNEES.conseiller; // raccourci


// ---------------------------------------------------------------------
// Construction (une fois, au démarrage : appelée par initialiserInterface)
// ---------------------------------------------------------------------

function construireConseiller() {
  benjiEveille = lireReglages().conseiller !== "non"; // effets.js

  const benji = document.getElementById("benji");
  benji.onclick = clicBenji;
  definirInfobulle(benji, function () {
    return "<p><strong>" + C.nom + "</strong></p><p>" +
      (benjiEveille ? T.aideConseiller : T.aideConseillerEndormi) + "</p>";
  });

  const fermer = document.getElementById("bulle-fermer");
  fermer.textContent = "×";
  fermer.setAttribute("aria-label", T.fermerBulle);
  fermer.onclick = fermerBulle;

  const taire = document.getElementById("bulle-taire");
  taire.textContent = T.faireTaireConseiller;
  taire.onclick = faireTaireBenji;

  // Tant que la souris est sur la bulle, elle ne se referme pas.
  const bulle = document.getElementById("bulle");
  bulle.addEventListener("mouseenter", function () { clearTimeout(minuterieBulle); });
  bulle.addEventListener("mouseleave", function () { programmerFermeture(3000); });
  // Pareil au clavier tant que le focus est dans la bulle ; Échap la ferme.
  bulle.addEventListener("focusin", function () { clearTimeout(minuterieBulle); });
  bulle.addEventListener("focusout", function (evenement) {
    if (!bulle.contains(evenement.relatedTarget)) programmerFermeture(3000);
  });
  bulle.addEventListener("keydown", function (evenement) {
    if (evenement.key !== "Escape") return;
    evenement.stopPropagation(); // ne pas reposer aussi l'outil choisi (interface.js)
    fermerBulle();
  });

  // Fin du saut : on retire la classe « saute ». Sinon l'ombre garderait
  // l'animation du saut au lieu de suivre le flottement, et la fin du
  // saut, figée, empêcherait Benji de s'écraser quand on appuie dessus.
  const conseiller = document.getElementById("conseiller");
  conseiller.addEventListener("animationend", function (evenement) {
    if (evenement.animationName === "sauter") conseiller.classList.remove("saute");
  });

  afficherEveil();

  const maintenant = Date.now();
  prochaineMaxime = maintenant + C.premiereMaxime * 1000;
  derniereParole = maintenant; // pas de conseil dès l'ouverture de la page
  photoPrecedente = photographier();

  // Partie neuve (rien construit, rien gagné) : il se présente.
  // (Pas s'il dort : le joueur l'a fait taire.)
  if (benjiEveille && photoPrecedente.batiments === 0 && etatJeu.fortune === 0) {
    parler(choisir(C.bienvenue), true);
  }
}

// Le joueur revient après une absence (appelée par afficherBilan) : la
// phrase attendra que la fenêtre du bilan soit fermée.
function annoncerRetour() {
  if (benjiEveille) parler(choisir(C.retour), true);
}

// Retour d'absence sans rien gagné (voir afficherBilan) : pas de bilan,
// juste une pique de Benji. "duree" : la durée déjà écrite (« 5 h 9 min »).
function annoncerRetourVide(duree) {
  if (benjiEveille) parler(remplir(choisir(C.retourVide), { duree: duree }), true);
}


// ---------------------------------------------------------------------
// À chaque mise à jour de l'affichage
// ---------------------------------------------------------------------

function mettreAJourConseiller() {
  const maintenant = Date.now();
  const photo = photographier();
  const evenement = chercherEvenement(photoPrecedente, photo, maintenant);
  photoPrecedente = photo;
  suivreAttente(photo, maintenant); // même quand il dort, pour rester à jour

  if (!benjiEveille || etatJeu.terminee) return;

  // Une phrase gardée pendant qu'une fenêtre était ouverte.
  if (texteEnReserve !== null && !fenetreOuverte()) {
    const texte = texteEnReserve;
    texteEnReserve = null;
    parler(texte, reserveImportante);
    return;
  }

  // Un événement passe avant tout le reste.
  if (evenement !== null) {
    parler(evenement, true);
    return;
  }

  // Sinon, il laisse un peu de silence après chaque phrase.
  if (maintenant - derniereParole < C.silenceMin * 1000) return;

  if (maintenant - dernierConseil >= C.entreConseils * 1000) {
    const conseil = chercherConseil(photo, maintenant);
    if (conseil !== null) {
      dernierConseil = maintenant;
      conseilsDonnes[conseil.id] = maintenant;
      parler(conseil.texte);
      return;
    }
  }

  if (maintenant >= prochaineMaxime) {
    parler(choisir(C.maximes));
    planifierMaxime(maintenant);
  }
}

// Les chiffres de la partie qui servent à reconnaître les événements.
function photographier() {
  let batiments = 0;
  let enAttente = false;
  for (const ligne of etatJeu.grille) {
    for (const caseGrille of ligne) {
      if (caseGrille === null) continue;
      batiments++;
      if (caseGrille.enAttente) enAttente = true;
    }
  }
  const greenwashing = {};
  for (const idAchat in DONNEES.greenwashing) {
    greenwashing[idAchat] = etatJeu.greenwashing[idAchat] === true;
  }
  return {
    batiments: batiments,
    casesLibres: etatJeu.grille.length * etatJeu.grille[0].length - batiments, // lignes × colonnes
    enAttente: enAttente,
    palier: etatJeu.palier,
    greenwashing: greenwashing,
    pollution: etatJeu.pollution / DONNEES.partie.pollutionMax * 100 // en %
  };
}

// Compare deux photos : renvoie la phrase de l'événement arrivé entre
// les deux (le plus important s'il y en a plusieurs), ou null.
function chercherEvenement(avant, apres, maintenant) {
  if (avant === null) return null;
  let texte = null;

  // Du moins important au plus important : le dernier trouvé gagne.
  if (apres.batiments < avant.batiments && maintenant - derniereDemolition > 60000) {
    derniereDemolition = maintenant;
    texte = choisir(C.demolition);
  }
  if (avant.batiments === 0 && apres.batiments > 0) {
    texte = choisir(C.premierBatiment);
  }
  for (const seuil of C.pollution) {
    if (avant.pollution < seuil.seuil && apres.pollution >= seuil.seuil) texte = seuil.texte;
  }
  for (const idAchat in apres.greenwashing) {
    if (apres.greenwashing[idAchat] && !avant.greenwashing[idAchat] && C.greenwashing[idAchat]) {
      texte = C.greenwashing[idAchat];
    }
  }
  if (apres.palier > avant.palier) {
    const palier = DONNEES.paliers.find(function (p) { return p.id === apres.palier; });
    texte = remplir(choisir(C.palier), { nom: palier ? palier.nom : "" });
  }
  return texte;
}

// Retient depuis quand un bâtiment est en attente (le conseil ne vient
// que si ça dure : une attente d'un tick est normale).
function suivreAttente(photo, maintenant) {
  if (!photo.enAttente) attenteDepuis = 0;
  else if (attenteDepuis === 0) attenteDepuis = maintenant;
}

// Le premier conseil dont la situation se présente et qui n'a pas été
// donné récemment : { id, texte }, ou null.
function chercherConseil(photo, maintenant) {
  const situations = [];

  if (attenteDepuis > 0 && maintenant - attenteDepuis >= 10000) {
    situations.push({ id: "batimentEnAttente" });
  }

  // Les produits mis en vente : vendus dès qu'ils sortent (prix trop bas),
  // ou qui s'entassent (prix trop haut, ou pas assez de demande).
  for (const idProduit in DONNEES.produits) {
    // estAVendre, lireStock, lireFacteurPrix (etat.js) : valeur par défaut
    // pour un produit absent d'une vieille sauvegarde.
    if (!estAVendre(etatJeu, idProduit)) continue;
    const stock = lireStock(etatJeu, idProduit);
    const produit = { produit: nomProduit(etatJeu, idProduit) }; // moteur.js
    if (stock < 1 && lireFacteurPrix(etatJeu, idProduit) <= 1 && (etatJeu.gainsVentes[idProduit] || 0) >= 50) {
      situations.push({ id: "monterPrix", valeurs: produit });
    } else if (stock >= 60) {
      situations.push({ id: "stockQuiDort", valeurs: produit });
    }
  }

  const agrandissement = agrandissementSuivant(etatJeu); // moteur.js
  if (photo.casesLibres === 0 && agrandissement && etatJeu.argent >= agrandissement.prix) {
    situations.push({ id: "agrandir" });
  } else if (photo.casesLibres > 0 && etatJeu.argent >= 3000) {
    situations.push({ id: "argentQuiDort" });
  }

  for (const situation of situations) {
    const textes = C.conseils[situation.id];
    if (!textes) continue; // conseil absent de data.js
    const donne = conseilsDonnes[situation.id] || 0;
    if (donne > 0 && maintenant - donne < C.memeConseil * 1000) continue;
    return { id: situation.id, texte: remplir(choisir(textes), situation.valeurs) };
  }
  return null;
}

// Prochaine maxime spontanée : entre entreMaximesMin et entreMaximesMax.
function planifierMaxime(maintenant) {
  const ecart = C.entreMaximesMin + Math.random() * (C.entreMaximesMax - C.entreMaximesMin);
  prochaineMaxime = maintenant + ecart * 1000;
}


// ---------------------------------------------------------------------
// La bulle
// ---------------------------------------------------------------------

// Benji dit "texte". Si une fenêtre (bilan, confirmation…) est ouverte,
// la phrase attend qu'elle soit fermée.
// "important" : c'est un événement, il fait un petit saut avant de parler.
function parler(texte, important) {
  if (fenetreOuverte()) {
    // Une phrase importante en réserve (le retour, un événement) n'est pas
    // remplacée par un simple conseil ou une maxime.
    if (texteEnReserve !== null && reserveImportante && important !== true) return;
    texteEnReserve = texte;
    reserveImportante = important === true;
    return;
  }
  derniereParole = Date.now();

  document.getElementById("bulle-texte").textContent = texte;
  document.getElementById("bulle-taire").hidden = !benjiEveille;
  const bulle = document.getElementById("bulle");
  clearTimeout(minuterieSortie); // la bulle était peut-être en train de partir
  bulle.classList.remove("sort");
  bulle.hidden = false;
  rejouerAnimation(bulle, "apparait"); // effets.js
  jouerSon("benji", texte);            // sons.js

  // Pour les lecteurs d'écran : une zone « live » toujours présente.
  document.getElementById("conseiller-annonce").textContent = C.nom + T.deuxPoints + texte;

  // Il bouge la bouche et les bras pendant qu'il parle : plus la phrase
  // est longue, plus il parle longtemps (entre 1,2 et 4 secondes).
  const conseiller = document.getElementById("conseiller");
  conseiller.classList.add("parle");
  clearTimeout(minuterieParle);
  minuterieParle = setTimeout(function () { conseiller.classList.remove("parle"); },
    Math.max(1200, Math.min(4000, texte.length * 40)));
  // Un événement : il saute (il s'écrase, bondit, retombe).
  if (important === true) rejouerAnimation(conseiller, "saute");

  programmerFermeture(Math.min(C.bulleMaxMs, C.bulleBaseMs + texte.length * C.bulleParLettreMs));
}

function programmerFermeture(delaiMs) {
  clearTimeout(minuterieBulle);
  minuterieBulle = setTimeout(fermerBulle, delaiMs);
}

// La bulle part (une courte animation de sortie), puis est cachée.
function fermerBulle() {
  clearTimeout(minuterieBulle);
  const bulle = document.getElementById("bulle");
  if (bulle.hidden) return;
  // La bulle part : il arrête de parler (bouche et bras).
  clearTimeout(minuterieParle);
  document.getElementById("conseiller").classList.remove("parle");
  // Le focus était dans la bulle (bouton Fermer) : on le rend à Benji.
  if (bulle.contains(document.activeElement)) document.getElementById("benji").focus();
  if (mouvementReduit()) { // effets.js : pas d'animation, on cache tout de suite
    bulle.hidden = true;
    return;
  }
  bulle.classList.add("sort");
  clearTimeout(minuterieSortie);
  minuterieSortie = setTimeout(function () {
    bulle.hidden = true;
    bulle.classList.remove("sort");
  }, 160); // la durée de l'animation « bulle-sort » (style.css)
}

// Vrai si une fenêtre (dialog) est ouverte : elle cacherait la bulle.
function fenetreOuverte() {
  return document.querySelector("dialog[open]") !== null;
}

// Un texte au hasard dans une liste (ou le texte lui-même).
function choisir(liste) {
  if (!Array.isArray(liste)) return liste;
  return liste[Math.floor(Math.random() * liste.length)];
}


// ---------------------------------------------------------------------
// Clic sur Benji, le faire taire, le réveiller
// ---------------------------------------------------------------------

function clicBenji() {
  const maintenant = Date.now();
  if (!benjiEveille) {
    benjiEveille = true;
    ecrireReglage("conseiller", "oui"); // effets.js
    afficherEveil();
    planifierMaxime(maintenant);
    parler(choisir(C.reveil), true);
    return;
  }
  // Éveillé : une maxime. (Et on repousse la prochaine maxime spontanée.)
  parler(choisir(C.maximes));
  planifierMaxime(maintenant);
}

function faireTaireBenji() {
  benjiEveille = false;
  ecrireReglage("conseiller", "non");
  texteEnReserve = null;
  afficherEveil();
  // Le bouton cliqué va disparaître : focus sur Benji. Avant parler(),
  // sinon la sortie du focus de la bulle raccourcirait la dernière phrase.
  document.getElementById("benji").focus();
  parler(C.auRevoir); // dernière phrase, sans le bouton « Faire taire »
}

// Les yeux ouverts ou fermés (et les « z » quand il dort).
function afficherEveil() {
  document.getElementById("conseiller").classList.toggle("endormi", !benjiEveille);
  document.getElementById("benji").setAttribute("aria-label",
    C.nom + T.deuxPoints + (benjiEveille ? T.aideConseiller : T.aideConseillerEndormi));
}
