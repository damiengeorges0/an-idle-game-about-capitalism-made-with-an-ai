// =====================================================================
// admin.js : le mode admin, pour tester le jeu.
// ---------------------------------------------------------------------
// On l'ouvre en ajoutant « ?admin » à la fin de l'adresse de la page
// (ex. index.html?admin). Un panneau apparaît en bas à gauche, avec :
// - des scénarios tout prêts (début, palier 2, mi-partie, fin proche…) ;
// - des réglages : argent, pollution, palier, grille, Communication ;
// - le temps : jouer plus vite, ou sauter des minutes d'un coup ;
// - des moments à déclencher : écran de fin, bilan d'absence, Benji…
//
// C'est un bac à sable : la partie est rangée à part (sauvegarde.js,
// sessionStorage), la vraie partie et le record ne sont jamais touchés
// (main.js). Exception voulue à la règle « l'interface ne change pas
// l'état elle-même » : ici, on modifie etatJeu directement, c'est le
// but d'un outil de test.
// Textes : T.admin… ; réglages et scénarios : DONNEES.admin (data.js).
// =====================================================================

// Variables du fichier.
let vitesseAdmin = 1; // le jeu va « vitesseAdmin » fois plus vite

// Construit le panneau (seulement en mode admin, voir le bas du fichier).
function construireAdmin() {
  const panneau = document.createElement("details");
  panneau.id = "admin";
  // Ouvert ou replié comme la dernière fois (le temps de cet onglet).
  const cleOuvert = DONNEES.partie.cleAdmin + "-replie";
  panneau.open = lireSession(cleOuvert) !== "oui";
  panneau.addEventListener("toggle", function () {
    ecrireSession(cleOuvert, panneau.open ? "non" : "oui");
  });

  const titre = document.createElement("summary");
  titre.textContent = T.adminOuvrir;
  panneau.appendChild(titre);

  const aide = document.createElement("p");
  aide.className = "aide";
  aide.textContent = T.adminAide;
  panneau.appendChild(aide);

  // 1. Les scénarios.
  const scenarios = sectionAdmin(panneau, T.adminScenarios);
  for (const scenario of DONNEES.admin.scenarios) {
    const bouton = boutonAdmin(scenarios, scenario.nom, function () { chargerScenario(scenario); });
    definirInfobulle(bouton, function () { return "<strong>" + echapper(scenario.nom) + "</strong><p>" + echapper(scenario.description) + "</p>"; });
  }

  // 2. Les réglages.
  const reglages = sectionAdmin(panneau, T.adminReglages);
  for (const montant of DONNEES.admin.argent) {
    boutonAdmin(reglages, remplir(T.adminArgent, { n: montant, monnaie: T.monnaie }), function () {
      etatJeu.argent += montant;
      mettreAJourAffichage();
    });
  }
  boutonAdmin(reglages, T.adminPalier, palierSuivantAdmin);
  // Un événement tout de suite (au palier des événements, au moins).
  boutonAdmin(reglages, T.adminEvenement, function () {
    etatJeu.palier = Math.max(etatJeu.palier, DONNEES.partie.evenementsPalier);
    etatJeu.prochainEvenement = Math.max(1, etatJeu.ticksJoues);
    verifierEvenement(); // interface.js
  });
  boutonAdmin(reglages, T.adminAgrandir, agrandirAdmin);

  // La pollution réelle : un curseur de 0 à 100 % (plus avec le
  // lobbying : jusqu'à la fin de partie, voir mettreAJourAdmin).
  const etiquette = document.createElement("label");
  etiquette.className = "ligne-admin";
  const texte = document.createElement("span");
  texte.id = "admin-pollution-texte";
  const curseur = document.createElement("input");
  curseur.type = "range";
  curseur.id = "admin-pollution";
  curseur.min = 0;
  curseur.max = 100;
  curseur.step = 1;
  curseur.oninput = function () { changerPollutionAdmin(Number(curseur.value)); };
  etiquette.append(texte, curseur);
  reglages.appendChild(etiquette);

  // Les achats de Communication : une case à cocher chacun.
  const titreCom = document.createElement("p");
  titreCom.className = "sous-titre";
  titreCom.textContent = T.adminCommunication;
  reglages.appendChild(titreCom);
  for (const idAchat in DONNEES.greenwashing) {
    const ligne = document.createElement("label");
    ligne.className = "ligne-admin";
    const caseACocher = document.createElement("input");
    caseACocher.type = "checkbox";
    caseACocher.checked = etatJeu.greenwashing[idAchat] === true;
    caseACocher.onchange = function () {
      if (caseACocher.checked) etatJeu.greenwashing[idAchat] = true;
      else delete etatJeu.greenwashing[idAchat];
      // La vitrine, le logo, les arbres… se reconstruisent au rechargement.
      rechargerAvec(etatJeu);
    };
    ligne.append(caseACocher, document.createTextNode(" " + DONNEES.greenwashing[idAchat].nom));
    reglages.appendChild(ligne);
  }

  // 3. Le temps.
  const temps = sectionAdmin(panneau, T.adminTemps);
  for (const vitesse of DONNEES.admin.vitesses) {
    const bouton = boutonAdmin(temps, remplir(T.adminVitesse, { n: vitesse }), function () {
      vitesseAdmin = vitesse;
      temps.querySelectorAll("[aria-pressed]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === bouton));
      });
    });
    bouton.setAttribute("aria-pressed", String(vitesse === vitesseAdmin));
  }
  for (const minutes of DONNEES.admin.sauts) {
    boutonAdmin(temps, remplir(T.adminSauter, { n: minutes }), function () { sauterAdmin(minutes); });
  }

  // 4. Les moments à déclencher.
  const moments = sectionAdmin(panneau, T.adminMoments);
  boutonAdmin(moments, T.adminFin, function () {
    // Le record à comparer, comme dans terminerPartie (main.js), en
    // lecture seule ; il sera relu si la partie se termine pour de bon.
    if (!etatJeu.finEnregistree) etatJeu.ancienRecord = lireRecord(); // sauvegarde.js
    // « Nouvelle planète » recharge simplement le bac à sable.
    afficherFin(false, function () { location.reload(); }); // fin.js
  });
  boutonAdmin(moments, T.adminBilan, function () {
    const test = DONNEES.admin.bilanTest;
    afficherBilan({ // interface.js
      dureeMs: test.dureeMs,
      ticks: Math.floor(test.dureeMs / DONNEES.partie.dureeTickMs),
      plafonne: false,
      argentGagne: test.argentGagne,
      pollutionAjoutee: test.pollutionAjoutee
    });
  });
  boutonAdmin(moments, T.adminBenji, function () {
    parler(remplir(choisir(DONNEES.conseiller.maximes), { entreprise: T.entreprise }), true); // conseiller.js
  });
  boutonAdmin(moments, T.adminBreves, function () { nouveauTour(); }); // actualites.js

  // 5. Sortir du bac à sable.
  const fin = sectionAdmin(panneau, "");
  boutonAdmin(fin, T.adminRecommencer, function () {
    effacerPartieAdmin(); // on repartira d'une copie de la vraie partie
    partieRemplacee = true; // ne pas réenregistrer le bac à sable en partant
    location.reload();
  });
  boutonAdmin(fin, T.adminQuitter, function () {
    effacerPartieAdmin();
    partieRemplacee = true;
    location.href = location.pathname; // la même page, sans « ?admin »
  });

  document.body.appendChild(panneau);
  mettreAJourAdmin();

  // La vitesse : 4 fois par seconde, on fait croire au jeu que plus de
  // temps s'est écoulé (on recule l'heure du dernier tick). La boucle
  // de main.js joue alors les ticks en plus, comme après une absence.
  setInterval(function () {
    if (vitesseAdmin > 1 && !etatJeu.terminee) {
      etatJeu.dernierTick -= (vitesseAdmin - 1) * 250;
    }
  }, 250);
  // Le curseur de pollution suit la partie.
  setInterval(mettreAJourAdmin, 1000);
}

// Lire et écrire dans le sessionStorage (il peut être refusé : tant pis).
function lireSession(cle) {
  try { return sessionStorage.getItem(cle); } catch (erreur) { return null; }
}
function ecrireSession(cle, valeur) {
  try { sessionStorage.setItem(cle, valeur); } catch (erreur) { /* rien à faire */ }
}

// Un bloc du panneau, avec son titre (pas de titre si "nom" est vide).
function sectionAdmin(panneau, nom) {
  const bloc = document.createElement("div");
  bloc.className = "section-admin";
  bloc.setAttribute("role", "group"); // les lecteurs d'écran annoncent le titre du bloc
  if (nom) {
    bloc.setAttribute("aria-label", nom);
    const titre = document.createElement("p");
    titre.className = "sous-titre";
    titre.textContent = nom;
    bloc.appendChild(titre);
  }
  panneau.appendChild(bloc);
  return bloc;
}

// Un bouton du panneau.
function boutonAdmin(parent, texte, action) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.textContent = texte;
  bouton.onclick = action;
  parent.appendChild(bouton);
  return bouton;
}

// Le curseur et le texte de la pollution (sauf pendant qu'on le tire).
function mettreAJourAdmin() {
  const pourcent = Math.round(etatJeu.pollution / DONNEES.partie.pollutionMax * 100);
  document.getElementById("admin-pollution-texte").textContent = remplir(T.adminPollution, { n: String(pourcent) });
  const curseur = document.getElementById("admin-pollution");
  // Le maximum suit la fin de partie (105 % avec le lobbying, moteur.js).
  curseur.max = Math.round(pollutionFin(etatJeu) / DONNEES.partie.pollutionMax * 100);
  if (document.activeElement !== curseur) curseur.value = pourcent;
}


// ---------------------------------------------------------------------
// Réglages en direct
// ---------------------------------------------------------------------

// Change la pollution réelle (en %). Au maximum du curseur (100 %, ou
// 105 % avec le lobbying), la partie se termine au
// tick suivant (moteur.js). Si on la baisse, les annonces des seuils
// au-dessus pourront être refaites : pratique pour les revoir.
function changerPollutionAdmin(pourcent) {
  etatJeu.pollution = pourcent / 100 * DONNEES.partie.pollutionMax;
  etatJeu.annonces.pollution = seuilDejaPasse(DONNEES.messagesPollution, etatJeu.pollution);
  mettreAJourAffichage();
  mettreAJourAdmin();
}

// Débloque le palier suivant : la fortune monte juste à son objectif.
// L'interface l'annonce comme pendant une vraie partie.
function palierSuivantAdmin() {
  const suivant = prochainPalier(etatJeu); // moteur.js
  if (!suivant) return;
  etatJeu.fortune = Math.max(etatJeu.fortune, suivant.fortuneCible);
  debloquerPaliers(etatJeu); // moteur.js
  mettreAJourAffichage();
}

// Agrandit la grille gratuitement (on donne d'abord l'argent qu'il faut).
function agrandirAdmin() {
  const suivant = agrandissementSuivant(etatJeu); // moteur.js
  if (!suivant) return;
  etatJeu.argent += suivant.prix;
  const resultat = agrandirGrille(etatJeu);
  if (!resultat.ok) etatJeu.argent -= suivant.prix; // refusé (partie finie) : on reprend l'argent
  afficherResultat(resultat);
  mettreAJourAffichage();
}

// Joue d'un coup "minutes" minutes de production.
function sauterAdmin(minutes) {
  if (etatJeu.terminee) return;
  etatJeu.dernierTick -= minutes * 60 * 1000;
  rattraperTemps(etatJeu, Date.now()); // moteur.js
  mettreAJourAffichage();
  if (etatJeu.terminee) terminerPartie(false); // main.js
}


// ---------------------------------------------------------------------
// Scénarios
// ---------------------------------------------------------------------

// Remplace la partie du bac à sable par celle du scénario, puis
// recharge la page (tout l'affichage repart de zéro, proprement).
function chargerScenario(scenario) {
  const etat = creerEtatInitial(); // etat.js
  if (scenario.grille) {
    const legende = DONNEES.admin.legende;
    etat.grille = scenario.grille.map(function (ligne) {
      return ligne.split("").map(function (lettre) {
        if (!legende[lettre]) return null; // « . » : case vide
        const morceaux = legende[lettre].split("/"); // « bâtiment/recette »
        return { batiment: morceaux[0], recette: morceaux[1] || null,
                 progression: 0, enCours: false, enAttente: false, fabrications: 0 };
      });
    });
    etat.argent = scenario.argent;
    etat.fortune = scenario.fortune;
    etat.pollution = scenario.pollution / 100 * DONNEES.partie.pollutionMax;
    etat.ticksJoues = scenario.ticksJoues;
    etat.produitsVendus = scenario.produitsVendus;
    etat.batimentsConstruits = scenario.batimentsConstruits;
    for (const idAchat of scenario.greenwashing) etat.greenwashing[idAchat] = true;
    debloquerPaliers(etat); // le palier qui va avec la fortune

    // Les annonces déjà passées ne sont pas refaites au chargement.
    etat.annonces.pollution = seuilDejaPasse(DONNEES.messagesPollution, etat.pollution);
    etat.annonces.fortune = seuilDejaPasse(DONNEES.messagesFortune, etat.fortune);

    // Une courbe approximative pour l'écran de fin : la fortune et la
    // pollution montent de plus en plus vite, jusqu'aux chiffres du scénario.
    const pas = DONNEES.partie.ticksParPointHistorique;
    for (let tick = pas; tick <= etat.ticksJoues; tick += pas) {
      const avancee = tick / etat.ticksJoues;
      etat.historique.push([tick, Math.floor(etat.fortune * avancee * avancee),
                            etat.pollution * Math.pow(avancee, 1.6)]);
    }
  }
  rechargerAvec(etat);
}

// Le plus haut seuil d'annonce déjà atteint par "valeur" (0 s'il n'y en a pas).
function seuilDejaPasse(liste, valeur) {
  let seuil = 0;
  for (const message of liste) {
    if (valeur >= message.seuil) seuil = message.seuil;
  }
  return seuil;
}

// Enregistre cette partie dans le bac à sable et recharge la page.
function rechargerAvec(etat) {
  partieRemplacee = true; // main.js : la partie affichée ne doit plus écraser celle-ci
  sauvegarderPartieAdmin(etat);
  location.reload();
}


// Le panneau n'existe qu'en mode admin (modeAdmin : main.js).
if (modeAdmin) construireAdmin();
