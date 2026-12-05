// =====================================================================
// vitrine.js : ce que les achats de Communication changent à l'écran.
// ---------------------------------------------------------------------
// - le logo de l'entreprise, dans la barre du haut : il devient vert
//   avec un achat « logoVert », et la fumée des cheminées aussi
//   (classe « logo-vert » sur la page, voir style.css) ;
// - la vitrine, en bas à gauche de la maquette : un objet par achat fait.
//   Le rapport RSE (achat « ouvreRapport ») s'ouvre et se feuillette ;
//   le compte à rebours (achat « compteARebours ») compte les jours ; les
//   autres achats (le logo vert…) sont un simple badge. Au survol, chaque
//   objet rappelle ce que l'achat change en jeu.
// Tous les textes et les pages du rapport sont dans data.js.
// =====================================================================

// La page du rapport RSE affichée (0 = la couverture).
let pageRapport = 0;

// Construit le logo, la vitrine et les boutons du rapport (une seule
// fois, au démarrage : appelée par initialiserInterface).
function construireVitrine() {
  // Le logo de l'entreprise, et son infobulle (le slogan change avec le vert).
  const logo = document.getElementById("logo-entreprise");
  document.getElementById("nom-entreprise").textContent = T.entreprise;
  logo.tabIndex = 0; // atteignable au clavier, pour lire l'infobulle
  // Pour les lecteurs d'écran : une image qui porte le nom de l'entreprise
  // (sur petit écran, le nom écrit à côté du logo est caché).
  logo.setAttribute("role", "img");
  logo.setAttribute("aria-label", T.entreprise);
  definirInfobulle(logo, function () {
    const vert = document.body.classList.contains("logo-vert");
    return "<p><strong>" + T.entreprise + "</strong></p><p>" +
      (vert ? T.aideLogoVert : T.aideLogo) + "</p>";
  });

  // La vitrine : un objet par achat. Ils restent cachés tant que
  // l'achat n'est pas fait (voir mettreAJourVitrine).
  const vitrine = document.getElementById("vitrine");
  vitrine.setAttribute("aria-label", T.vitrine);
  vitrine.innerHTML = "";

  for (const idAchat in DONNEES.greenwashing) {
    const achat = DONNEES.greenwashing[idAchat];
    let objet;

    if (achat.ouvreRapport) {
      // Le rapport : un bouton qui ouvre la fenêtre de lecture.
      objet = document.createElement("button");
      objet.className = "objet-vitrine rapport";
      objet.innerHTML = '<span class="icone" aria-hidden="true">' + achat.icone + "</span>" +
        '<span class="nom-vitrine">' + T.etiquetteRapport + "</span>";
      objet.onclick = ouvrirRapport;
      objet.setAttribute("aria-label", T.etiquetteRapport); // (sur petit écran, seule l'icône se voit)
      definirInfobulle(objet, function () {
        return "<p><strong>" + achat.nom + "</strong></p><p>" + T.aideRapport + "</p>" + effetsAchat(achat); // panneaux.js
      });
    } else if (achat.compteurArbres) {
      // Le compteur d'arbres promis : un badge, comme le compte à rebours.
      objet = document.createElement("span");
      objet.className = "objet-vitrine compte-a-rebours";
      objet.tabIndex = 0;
      objet.setAttribute("role", "group");
      objet.setAttribute("aria-label", achat.nom);
      objet.innerHTML = '<span class="icone" aria-hidden="true">' + achat.icone + "</span>" +
        '<span class="nombre" id="arbres-' + idAchat + '"></span>';
      definirInfobulle(objet, function () {
        return "<p><strong>" + achat.nom + "</strong></p><p>" +
          remplir(T.aideCompteurArbres, { n: etatJeu.produitsVendus }) + "</p>" + effetsAchat(achat); // panneaux.js
      });
    } else if (achat.compteARebours) {
      // Le compte à rebours : un badge (on ne clique pas dessus, mais il
      // est atteignable au clavier pour lire son infobulle).
      objet = document.createElement("span");
      objet.className = "objet-vitrine compte-a-rebours";
      objet.tabIndex = 0;
      // Lu « Neutralité carbone 2090, J−23 000 » : le nom, puis le nombre.
      objet.setAttribute("role", "group");
      objet.setAttribute("aria-label", achat.nom);
      objet.innerHTML = '<span class="icone" aria-hidden="true">' + achat.icone + "</span>" +
        '<span class="nombre" id="jours-' + idAchat + '"></span>';
      definirInfobulle(objet, function () {
        const jours = joursAvant(achat.compteARebours);
        return "<p><strong>" + achat.nom + "</strong></p><p>" +
          (jours > 0
            ? remplir(T.aideCompteARebours, { date: dateEnToutesLettres(achat.compteARebours), n: jours })
            : T.compteAReboursFini) + "</p>" + effetsAchat(achat); // panneaux.js
      });
    } else {
      // Les autres achats : un badge avec l'icône et le nom (pas de clic,
      // mais atteignable au clavier pour lire son infobulle).
      objet = document.createElement("span");
      objet.className = "objet-vitrine";
      objet.tabIndex = 0;
      objet.setAttribute("role", "img"); // un badge avec un nom, même si seule l'icône se voit
      objet.setAttribute("aria-label", achat.nom);
      objet.innerHTML = '<span class="icone" aria-hidden="true">' + achat.icone + "</span>" +
        '<span class="nom-vitrine">' + achat.nom + "</span>";
      definirInfobulle(objet, function () {
        return "<p><strong>" + achat.nom + "</strong></p><p>" + achat.description + "</p>" + effetsAchat(achat); // panneaux.js
      });
    }

    objet.id = "vitrine-" + idAchat;
    objet.hidden = true;
    vitrine.appendChild(objet);
  }

  // La fenêtre du rapport : ses trois boutons.
  const precedent = document.getElementById("rapport-precedent");
  const suivant = document.getElementById("rapport-suivant");
  const fermer = document.getElementById("rapport-fermer");
  precedent.textContent = "‹";
  precedent.setAttribute("aria-label", T.pagePrecedente);
  suivant.textContent = "›";
  suivant.setAttribute("aria-label", T.pageSuivante);
  fermer.textContent = T.fermerRapport;
  precedent.onclick = function () { tournerPage(-1); };
  suivant.onclick = function () { tournerPage(1); };
  fermer.onclick = function () { document.getElementById("rapport").close(); };
}

// À chaque tick : logo vert ou non, objets de la vitrine montrés ou
// cachés, nombre de jours du compte à rebours.
function mettreAJourVitrine() {
  let logoVert = false;
  let label = false;
  let objetsVisibles = 0;

  for (const idAchat in DONNEES.greenwashing) {
    const achat = DONNEES.greenwashing[idAchat];
    const achete = etatJeu.greenwashing[idAchat] === true;
    if (achete && achat.logoVert) logoVert = true;
    if (achete && achat.labelProduits) label = true;

    const objet = document.getElementById("vitrine-" + idAchat);
    if (objet.hidden === achete) objet.hidden = !achete; // (seulement si ça change)
    if (!achete) continue;
    objetsVisibles++;

    if (achat.compteARebours) {
      const jours = joursAvant(achat.compteARebours);
      ecrire("jours-" + idAchat, remplir(T.compteARebours, { n: jours }));
    }
    if (achat.compteurArbres) {
      ecrire("arbres-" + idAchat, remplir(T.compteurArbres, { n: etatJeu.produitsVendus }));
    }
  }

  document.body.classList.toggle("logo-vert", logoVert);
  // Le label vert : un badge à côté des produits finis (tableau Vente).
  document.body.classList.toggle("label-vert", label);
  // (seulement si ça change : rien à réécrire à chaque tick)
  const vitrine = document.getElementById("vitrine");
  if (vitrine.hidden !== (objetsVisibles === 0)) vitrine.hidden = objetsVisibles === 0;
}


// ---------------------------------------------------------------------
// Le compte à rebours
// ---------------------------------------------------------------------

// Une date « 2090-01-01 » lue à minuit, heure locale.
function lireDate(texte) {
  return new Date(texte + "T00:00:00");
}

// Nombre de jours (arrondi au-dessus) d'ici à la date. Jamais négatif.
// On compte avec la VRAIE date du jour : le badge descend d'un par jour.
function joursAvant(texte) {
  const ecart = lireDate(texte).getTime() - Date.now();
  return Math.max(0, Math.ceil(ecart / 86400000)); // 86 400 000 ms = un jour
}

// « 1 janvier 2090 ».
function dateEnToutesLettres(texte) {
  return lireDate(texte).toLocaleDateString(T.locale, { day: "numeric", month: "long", year: "numeric" });
}


// ---------------------------------------------------------------------
// Le rapport RSE
// ---------------------------------------------------------------------

// Ouvre le rapport sur sa couverture.
function ouvrirRapport() {
  pageRapport = 0;
  afficherPageRapport();
  const fenetre = document.getElementById("rapport");
  if (!fenetre.open) fenetre.showModal();
}

// Page suivante (sens = 1) ou précédente (sens = -1).
function tournerPage(sens) {
  const derniere = DONNEES.rapportRSE.length - 1;
  pageRapport = Math.max(0, Math.min(derniere, pageRapport + sens));
  afficherPageRapport();
}

// Les vrais chiffres de la partie, pour remplir les pages du rapport.
function chiffresDuRapport() {
  let batiments = 0;
  let cheminees = 0;
  for (const ligne of etatJeu.grille) {
    for (const caseGrille of ligne) {
      if (caseGrille === null) continue;
      batiments++;
      const batiment = DONNEES.batiments[caseGrille.batiment];
      if (batiment && batiment.pollutionMondiale > 0) cheminees++;
    }
  }
  return {
    entreprise: T.entreprise,
    annee: String(new Date().getFullYear()), // texte : un nombre serait écrit « 2 026 »
    fortune: Math.floor(etatJeu.fortune),
    vendus: etatJeu.produitsVendus,
    batiments: batiments,
    cheminees: cheminees,
    duree: formaterDuree(etatJeu.ticksJoues * DONNEES.partie.dureeTickMs),
    pollutionAffichee: formaterPollution(pollutionAffichee(etatJeu).valeur),
    pollutionReelle: formaterPollution(etatJeu.pollution),
    dons: Math.floor(etatJeu.fortune * tauxDons(etatJeu)), // moteur.js
    tauxDons: remplir(T.pourcent, { n: tauxDons(etatJeu) * 100 }), // « 0,01 % »
    monnaie: T.monnaie
  };
}

// Dessine la page « pageRapport » dans la fenêtre.
function afficherPageRapport() {
  const page = DONNEES.rapportRSE[pageRapport];
  const chiffres = chiffresDuRapport();

  document.getElementById("rapport-feuille").classList.toggle("annexe", page.annexe === true);
  const image = document.getElementById("rapport-image");
  image.textContent = page.image || "";
  image.hidden = !page.image;
  document.getElementById("rapport-titre").textContent = remplir(page.titre, chiffres);

  const lignes = document.getElementById("rapport-lignes");
  lignes.innerHTML = "";
  for (const texte of page.lignes) {
    const paragraphe = document.createElement("p");
    paragraphe.textContent = remplir(texte, chiffres); // textContent : jamais de HTML
    lignes.appendChild(paragraphe);
  }
  document.getElementById("rapport-numero").textContent = remplir(T.pageRapport, { n: String(page.numero) });

  // Pas de page avant la couverture, ni après l'annexe. Si le bouton
  // qu'on vient d'utiliser devient inactif, le focus passe à « Refermer »
  // (sinon il serait perdu, au clavier).
  const precedent = document.getElementById("rapport-precedent");
  const suivant = document.getElementById("rapport-suivant");
  const actif = document.activeElement;
  precedent.disabled = pageRapport === 0;
  suivant.disabled = pageRapport === DONNEES.rapportRSE.length - 1;
  if ((actif === precedent || actif === suivant) && actif.disabled) {
    document.getElementById("rapport-fermer").focus();
  }
}
