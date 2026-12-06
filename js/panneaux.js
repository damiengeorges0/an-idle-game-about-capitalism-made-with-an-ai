// =====================================================================
// panneaux.js : le dock (bâtiments et Communication, à gauche), le menu
// Vente (sous la maquette) et le panneau Détails (à droite).
// ---------------------------------------------------------------------
// Peu de texte à l'écran : une vignette montre le bâtiment en 3D et son
// prix ; tout le reste (recettes, effets, description) est dans
// l'infobulle au survol, et en entier dans Détails au clic.
// =====================================================================


// ---------------------------------------------------------------------
// Dock : les bâtiments
// ---------------------------------------------------------------------

// Les paliers repliés dans le dock (leurs id). Quand un palier s'ouvre,
// ceux d'au moins deux paliers plus tôt se replient tout seuls (au
// palier 4, on construit rarement des mines de fer) : la Communication,
// en bas du dock, remonte dans l'écran. Un clic sur le titre d'un palier
// le rouvre ou le replie. (Pas sauvegardé : un réglage d'affichage.)
const paliersReplies = new Set();
let palierDuRepli = null; // le palier pour lequel le repli automatique a été fait

function replierVieuxPaliers() {
  if (palierDuRepli === etatJeu.palier) return;
  // Nouvelle partie (le palier a baissé) : tout est rouvert.
  const position = DONNEES.paliers.findIndex(function (p) { return p.id === etatJeu.palier; });
  const avant = DONNEES.paliers.findIndex(function (p) { return p.id === palierDuRepli; });
  if (palierDuRepli === null || position < avant) paliersReplies.clear();
  palierDuRepli = etatJeu.palier;
  // (Sauf le palier du bâtiment choisi comme outil : sa vignette
  // sélectionnée resterait cachée.)
  const palierOutil = (outilChoisi && DONNEES.batiments[outilChoisi]) ? DONNEES.batiments[outilChoisi].palier : null;
  DONNEES.paliers.forEach(function (palier, i) {
    if (i <= position - 2 && palier.id !== palierOutil) paliersReplies.add(palier.id);
  });
}

// Une vignette par bâtiment disponible, rangées par palier, puis les
// outils « Démolir » et « Annuler ».
function construireBoutique() {
  const zone = document.getElementById("boutique");
  zone.innerHTML = "";
  replierVieuxPaliers();

  let palierPrecedent = null;
  let groupe = null;
  for (const idBatiment of batimentsDisponibles(etatJeu)) {
    const batiment = DONNEES.batiments[idBatiment];

    // Au début de chaque palier, son titre : un bouton qui replie ou
    // rouvre ses vignettes (▾ ouvert, ▸ replié, voir style.css).
    if (batiment.palier !== palierPrecedent) {
      const idPalier = batiment.palier;
      palierPrecedent = idPalier;
      const titre = document.createElement("button");
      titre.className = "separateur repliable avec-aide";
      titre.textContent = nomPalier(idPalier);
      titre.setAttribute("aria-controls", "tuiles-palier-" + idPalier);
      // L'aide du dock (construire, voisinage) est dans son infobulle.
      definirInfobulle(titre, function () {
        return "<p>" + T.aideBoutique + "</p><p class=\"aide\">" + T.aideVoisinage + "</p>" +
          "<p class=\"aide\">" + T.aideRepliPalier + "</p>";
      });
      zone.appendChild(titre);
      groupe = document.createElement("div");
      groupe.className = "tuiles";
      groupe.id = "tuiles-palier-" + idPalier;
      zone.appendChild(groupe);

      const vignettes = groupe;
      const montrer = function () {
        const replie = paliersReplies.has(idPalier);
        vignettes.hidden = replie;
        titre.setAttribute("aria-expanded", String(!replie));
      };
      titre.onclick = function () {
        if (paliersReplies.has(idPalier)) paliersReplies.delete(idPalier);
        else paliersReplies.add(idPalier);
        montrer();
      };
      montrer();
    }

    const bouton = document.createElement("button");
    bouton.id = "outil-" + idBatiment;
    bouton.className = "tuile";
    bouton.setAttribute("aria-label", batiment.nom + ", " + formaterArgent(batiment.prix) +
      (batiment.description ? ". " + batiment.description : ""));
    bouton.appendChild(creerMiniature(idBatiment));
    const prix = document.createElement("span");
    prix.className = "prix";
    prix.textContent = formaterArgent(batiment.prix);
    bouton.appendChild(prix);

    definirInfobulle(bouton, function () { return infobulleBatiment(idBatiment); });
    // Clic : choisir ce bâtiment comme outil. Appuyer et glisser jusqu'à
    // la grille : le construire directement (grille.js).
    bouton.addEventListener("pointerdown", function (evenement) {
      debutGlisserDepuisDock(evenement, idBatiment);
    });
    bouton.onclick = function (evenement) {
      // Le navigateur peut envoyer un clic juste après un glisser : on
      // l'ignore. (Entrée ou Espace au clavier donnent un clic avec
      // detail = 0 : celui-là choisit toujours l'outil.)
      if (evenement.detail > 0 && dernierAppuiAGlisse) return;
      choisirOutil(idBatiment);
    };
    groupe.appendChild(bouton);
  }

  // Les deux outils, côte à côte.
  const outils = document.createElement("div");
  outils.className = "tuiles outils";
  zone.appendChild(outils);

  const boutonDemolir = creerTuileOutil("outil-demolir", T.iconeDemolir, T.demolir);
  definirInfobulle(boutonDemolir, function () {
    return "<strong>" + T.demolir + "</strong><p>" + T.aideDemolir + "</p>";
  });
  boutonDemolir.onclick = function () { choisirOutil("demolir"); };
  outils.appendChild(boutonDemolir);

  const boutonAnnuler = creerTuileOutil("outil-annuler", T.iconeAnnuler, T.annuler, T.annulerCourt);
  definirInfobulle(boutonAnnuler, function () { return "<strong>" + T.annuler + "</strong>"; });
  boutonAnnuler.onclick = function () {
    choisirOutil(null);
    // Le bouton se cache (rien à annuler) : le focus clavier passe à côté.
    document.getElementById("outil-demolir").focus({ preventScroll: true });
  };
  outils.appendChild(boutonAnnuler);
}

// Vignette d'outil : une grosse icône et un mot. « nomCourt » (facultatif)
// remplace le nom sur un petit écran, où la vignette est étroite (style.css).
function creerTuileOutil(id, icone, nom, nomCourt) {
  const bouton = document.createElement("button");
  bouton.id = id;
  bouton.className = "tuile outil";
  const texte = nomCourt
    ? '<span class="nom-long">' + nom + '</span><span class="nom-court">' + nomCourt + "</span>"
    : nom;
  bouton.innerHTML = '<span class="icone-outil" aria-hidden="true">' + icone + "</span>" +
    '<span class="prix">' + texte + "</span>";
  return bouton;
}

// Vignette d'un seul bâtiment (son image, accrochée comme sur la
// grille), pour le dock et les Détails.
function creerMiniature(idBatiment) {
  const cadre = document.createElement("span");
  cadre.className = "miniature";
  cadre.setAttribute("aria-hidden", "true");
  const scene = document.createElement("span");
  scene.className = "mini-scene";
  scene.appendChild(creerVolume(idBatiment)); // grille.js
  cadre.appendChild(scene);
  return cadre;
}

// Textes des bonus qu'un bâtiment donne à ses voisins, par exemple
// « Bonus +20 % pour : Fonderie, Atelier de visserie (voisins) ».
function decrireBonusVoisins(batiment) {
  const textes = [];
  for (const bonus of batiment.bonusVoisins || []) {
    const cibles = [];
    for (const idCible of bonus.batiments || []) {
      cibles.push(DONNEES.batiments[idCible].nom);
    }
    for (const type of bonus.types || []) {
      cibles.push(remplir(T.tousLes, { type: DONNEES.nomsTypesPluriel[type] }));
    }
    textes.push(remplir(T.boutiqueBonus, { n: Math.round(bonus.bonus * 100), cibles: cibles.join(", ") }));
  }
  return textes;
}

// Les effets d'un bâtiment, une ligne par effet : bonus aux voisins,
// bonus de demande, pollution locale et pollution mondiale.
// Renvoie [{ texte: "...", classe: "effet-bonus" ou "effet-pollution" }].
function decrireEffets(batiment) {
  const lignes = [];
  for (const texte of decrireBonusVoisins(batiment)) {
    lignes.push({ texte: texte, classe: "effet-bonus" });
  }
  if (batiment.bonusDemande) {
    lignes.push({
      texte: remplir(T.boutiqueDemande, { n: Math.round(batiment.bonusDemande * 100) }),
      classe: "effet-bonus"
    });
  }
  if (batiment.pollutionLocale) {
    lignes.push({
      texte: remplir(T.boutiquePollution, { n: Math.round(batiment.pollutionLocale * 100) }),
      classe: "effet-pollution"
    });
  }
  if (batiment.pollutionMondiale) {
    // Valeurs minuscules (0,0002 %) : on garde 4 décimales.
    const pourcent = batiment.pollutionMondiale / DONNEES.partie.pollutionMax * 100;
    lignes.push({
      texte: remplir(T.boutiquePollutionMondiale, {
        n: pourcent.toLocaleString(T.locale, { maximumFractionDigits: 4 })
      }),
      classe: "effet-pollution"
    });
  }
  return lignes;
}

// Description d'un bâtiment de support (qui ne produit rien).
function descriptionSupport(batiment) {
  return batiment.bonusDemande ? T.descriptionMarketing : T.descriptionSupport;
}

// Infobulle d'un bâtiment (dock ou grille) : nom, prix, description,
// recettes en icônes, effets. Sur la grille (x, y donnés), on ajoute
// sa vitesse à cet endroit.
function infobulleBatiment(idBatiment, x, y, caseGrille) {
  const batiment = DONNEES.batiments[idBatiment];
  let html = '<p class="ib-titre"><strong>' + batiment.nom + "</strong>";
  if (!caseGrille) html += ' <span class="ib-prix">' + formaterArgent(batiment.prix) + "</span>";
  html += "</p>";
  if (batiment.description) html += '<p class="ib-description">' + batiment.description + "</p>";

  if (batiment.recettes.length === 0) {
    html += "<p>" + descriptionSupport(batiment) + "</p>";
  }
  for (const idRecette of batiment.recettes) {
    // Sur la grille, on montre seulement la recette choisie.
    if (caseGrille && caseGrille.recette !== idRecette) continue;
    html += '<p class="ib-recette">' + recetteEnIcones(idRecette) + "</p>";
  }
  for (const effet of decrireEffets(batiment)) {
    html += '<p class="' + effet.classe + '">' + effet.texte + "</p>";
  }

  if (typeof x === "number" && batiment.recettes.length > 0) {
    const vitesse = detailVitesse(etatJeu, x, y, idBatiment).vitesse;
    html += '<p class="ib-vitesse">' + T.vitesse + T.deuxPoints + "<strong class=\"" + classeVitesse(vitesse) + '">' +
      formaterPourcent(vitesse) + "</strong></p>";
  }
  if (caseGrille && caseGrille.enAttente) html += '<p class="effet-pollution">' + T.enAttente + "</p>";
  return html;
}

// Le joueur choisit un outil dans le dock.
function choisirOutil(outil) {
  // Recliquer sur l'outil déjà choisi l'annule.
  outilChoisi = (outil === outilChoisi) ? null : outil;
  geste = null; // un éventuel geste en cours sur la grille est abandonné

  if (outilChoisi === null) {
    caseSurvolee = null;
    cacherMessage(); // interface.js
  } else if (outilChoisi === "demolir") {
    afficherAide(T.modeDemolition);
  } else {
    afficherAide(remplir(T.modeConstruction, { nom: DONNEES.batiments[outilChoisi].nom }));
  }
  document.body.classList.toggle("outil-demolir", outilChoisi === "demolir");
  document.body.classList.toggle("outil-construire", outilChoisi !== null && outilChoisi !== "demolir");
  mettreAJourAffichage();
}

// Met en évidence l'outil choisi, et grise les bâtiments trop chers.
function mettreAJourBoutique() {
  for (const idBatiment of batimentsDisponibles(etatJeu)) {
    const bouton = document.getElementById("outil-" + idBatiment);
    if (!bouton) continue; // sécurité : bouton absent du dock
    bouton.classList.toggle("selectionne", outilChoisi === idBatiment);
    bouton.classList.toggle("trop-cher", etatJeu.argent < DONNEES.batiments[idBatiment].prix);
    bouton.setAttribute("aria-pressed", outilChoisi === idBatiment ? "true" : "false");
  }
  const demolir = document.getElementById("outil-demolir");
  demolir.classList.toggle("selectionne", outilChoisi === "demolir");
  demolir.setAttribute("aria-pressed", outilChoisi === "demolir" ? "true" : "false");
  // « Annuler » ne se montre qu'avec un outil en main.
  const annuler = document.getElementById("outil-annuler");
  if (annuler.hidden !== (outilChoisi === null)) annuler.hidden = (outilChoisi === null);
}


// ---------------------------------------------------------------------
// Communication (greenwashing)
// ---------------------------------------------------------------------

// Une vignette par achat de greenwashing disponible (selon le palier).
function construireCommunication() {
  const zone = document.getElementById("communication");
  zone.innerHTML = "";
  const achats = greenwashingDisponibles(etatJeu);
  if (achats.length === 0) return;

  const titre = document.createElement("p");
  titre.className = "separateur";
  titre.textContent = T.communication;
  // Le nombre d'achats payables, en pastille (voir mettreAJourCommunication) ;
  // les lecteurs d'écran lisent la phrase cachée à côté.
  titre.insertAdjacentHTML("beforeend",
    ' <span class="compte" id="compte-communication" aria-hidden="true" hidden></span>' +
    '<span class="sr-only" id="compte-communication-lu"></span>');
  definirInfobulle(titre, function () { return T.aideCommunication; });
  titre.tabIndex = 0;
  titre.classList.add("avec-aide");
  zone.appendChild(titre);

  const groupe = document.createElement("div");
  groupe.className = "tuiles";
  zone.appendChild(groupe);

  for (const idAchat of achats) {
    const achat = DONNEES.greenwashing[idAchat];
    const bouton = document.createElement("button");
    bouton.id = "achat-" + idAchat;
    bouton.className = "tuile achat";
    bouton.setAttribute("aria-label", achat.nom);
    bouton.innerHTML = '<span class="icone-outil" aria-hidden="true">' + (achat.icone || "") + "</span>" +
      '<span class="prix" id="prix-achat-' + idAchat + '"></span>';
    definirInfobulle(bouton, function () { return infobulleAchat(idAchat); });

    bouton.onclick = function () {
      // (Le billet pour Mars prévient qu'il termine la partie.)
      const texte = achat.finMars ? T.confirmerMars : T.confirmerAchat;
      demanderConfirmation(remplir(texte, { nom: achat.nom, cout: achat.prix, n: achat.multiplicateurFortune }), function () {
        const resultat = acheterGreenwashing(etatJeu, idAchat);
        if (resultat.ok && etatJeu.terminee) {
          terminerPartie(false); // main.js : départ pour Mars
          return;
        }
        afficherResultat(resultat);
        // La jauge se fait repeindre : petite animation.
        if (resultat.ok) {
          rejouerAnimation(document.getElementById("bloc-pollution"), "repeinte");
          jouerSon("greenwashing"); // sons.js
        }
      }, achat.finMars ? T.boutonPartir : T.boutonAcheter);
    };
    groupe.appendChild(bouton);
  }
}

// Infobulle d'un achat : nom, description, effets annoncés.
function infobulleAchat(idAchat) {
  const achat = DONNEES.greenwashing[idAchat];
  let html = '<p class="ib-titre"><strong>' + achat.nom + '</strong> <span class="ib-prix">' +
    formaterArgent(achat.prix) + "</span></p>" +
    '<p class="ib-description">' + achat.description + "</p>";
  return html + effetsAchat(achat);
}

// Les effets en jeu d'un achat de Communication, en paragraphes HTML
// (servent aussi aux infobulles de la vitrine, vitrine.js).
function effetsAchat(achat) {
  let html = "";
  if (achat.reductionAffichee) html += "<p>" + remplir(T.effetAffichage, { n: Math.round(achat.reductionAffichee * 100) }) + "</p>";
  if (achat.relevementSeuil) {
    html += '<p class="effet-bonus">' + remplir(T.effetSeuil, {
      n: Math.round((DONNEES.partie.pollutionMax + achat.relevementSeuil) / DONNEES.partie.pollutionMax * 100)
    }) + "</p>";
  }
  if (achat.jaugeVerte) html += "<p>" + T.effetJaugeVerte + "</p>";
  if (achat.masqueJauge) html += "<p>" + T.effetMasque + "</p>";
  if (achat.repeintArbres) html += "<p>" + T.effetRepeint + "</p>";
  if (achat.arbresPlastique) html += "<p>" + T.effetPlastique + "</p>";
  if (achat.arbreEnPot) html += "<p>" + T.effetArbreEnPot + "</p>";
  if (achat.tauxDons) html += "<p>" + remplir(T.effetDons, { n: achat.tauxDons * 100 }) + "</p>";
  if (achat.brevesRassurantes) html += "<p>" + T.effetBreves + "</p>";
  if (achat.brevesInfluenceurs) html += "<p>" + T.effetBrevesInfluenceurs + "</p>";
  if (achat.reductionElasticite) html += "<p>" + T.effetElasticite + "</p>";
  if (achat.labelProduits) html += "<p>" + T.effetLabel + "</p>";
  if (achat.compteurArbres) html += "<p>" + T.effetCompteurArbres + "</p>";
  if (achat.finMars) html += "<p>" + remplir(T.effetFinMars, { n: achat.multiplicateurFortune }) + "</p>";
  if (achat.prixAuto) html += '<p class="effet-bonus">' + T.effetPrixAuto + "</p>";
  if (achat.bonusDemande) {
    html += '<p class="effet-bonus">' + remplir(T.effetDemande, { n: Math.round(achat.bonusDemande * 100) }) + "</p>";
  }
  return html;
}

// Achats faits : vignette désactivée, « Acquis ✓ » à la place du prix.
// Trop chers : grisés, comme dans le dock.
function mettreAJourCommunication() {
  let payables = 0;
  for (const idAchat of greenwashingDisponibles(etatJeu)) {
    const bouton = document.getElementById("achat-" + idAchat);
    if (!bouton) continue; // sécurité : vignette absente
    const achat = DONNEES.greenwashing[idAchat];
    const achete = etatJeu.greenwashing[idAchat] === true;

    bouton.disabled = achete;
    bouton.classList.toggle("achete", achete);
    bouton.classList.toggle("trop-cher", !achete && etatJeu.argent < achat.prix);
    if (!achete && etatJeu.argent >= achat.prix) payables++;
    document.getElementById("prix-achat-" + idAchat).textContent =
      achete ? T.greenwashingAchete : formaterArgent(achat.prix);
  }

  // La pastille du titre : combien d'achats le joueur peut payer.
  const compte = document.getElementById("compte-communication");
  if (!compte) return; // (pas encore de Communication)
  if (compte.hidden !== (payables === 0)) compte.hidden = payables === 0;
  ecrire("compte-communication", String(payables));
  ecrire("compte-communication-lu", payables > 0 ? remplir(T.achatsPayables, { n: payables }) : "");
}


// ---------------------------------------------------------------------
// Menu Vente
// ---------------------------------------------------------------------
// Une ligne compacte par produit débloqué :
// [icône nom] [stock] [interrupteur Vendre] [− prix +] [demande] [gains /s]

function construireVente() {
  const entete = document.getElementById("entete-vente");
  entete.innerHTML = "";
  const colonnes = [
    { texte: T.produit, aide: T.aideVente },
    { texte: T.quantite },
    { texte: T.vendre, aide: T.vendreAuto },
    { texte: T.prix },
    { texte: T.demande, aide: T.aideMarge },
    { texte: T.gains, aide: T.aideMarge }
  ];
  for (const colonne of colonnes) {
    const cellule = document.createElement("span");
    cellule.setAttribute("role", "columnheader");
    cellule.textContent = colonne.texte;
    if (colonne.aide) {
      cellule.className = "avec-aide";
      cellule.tabIndex = 0;
      definirInfobulle(cellule, function () { return colonne.aide; });
    }
    entete.appendChild(cellule);
  }

  const corps = document.getElementById("lignes-vente");
  corps.innerHTML = "";

  // Les produits finis d'abord, puis les matières et composants, sous un
  // titre qui les replie (voir matieresRepliees).
  const debloques = Object.keys(DONNEES.produits).filter(function (idProduit) {
    return DONNEES.produits[idProduit].palier <= etatJeu.palier;
  });
  const finis = debloques.filter(function (idProduit) { return DONNEES.produits[idProduit].type === "fini"; });
  const autres = debloques.filter(function (idProduit) { return DONNEES.produits[idProduit].type !== "fini"; });

  for (const idProduit of finis.concat(autres)) {
    const produit = DONNEES.produits[idProduit];
    if (idProduit === autres[0]) corps.appendChild(creerTitreMatieres(autres, colonnes.length));

    const ligne = document.createElement("div");
    ligne.className = "ligne-vente type-" + produit.type;
    ligne.id = "ligne-" + idProduit;
    ligne.setAttribute("role", "row");
    ligne.innerHTML =
      // (Le bouton du nom est dans une cellule : le rôle « cell » posé
      // plus bas ne doit pas lui faire perdre son rôle de bouton.)
      '<span class="cellule-produit"><button class="lien-produit" id="lien-' + idProduit + '">' +
        '<span class="icone-produit" aria-hidden="true">' + (produit.icone || "") + "</span>" +
        '<span class="nom-produit" id="nom-' + idProduit + '"></span></button></span>' +
      '<span class="nombre" id="stock-' + idProduit + '"></span>' +
      // aria-labelledby : « Vendre automatiquement Fer », « Baisser le prix Fer »…
      // (textes cachés dans index.html + le nom du produit, qui change
      // avec les nouvelles versions).
      '<label class="interrupteur"><input type="checkbox" id="vendre-' + idProduit + '"' +
        ' aria-labelledby="txt-vendre nom-' + idProduit + '"><span class="glissiere"></span></label>' +
      '<span class="reglage-prix">' +
        '<button class="bouton-prix" id="moins-' + idProduit + '" aria-labelledby="txt-baisser nom-' + idProduit + '">' + T.prixMoins + "</button>" +
        '<span class="nombre" id="prix-' + idProduit + '"></span>' +
        '<button class="bouton-prix" id="plus-' + idProduit + '" aria-labelledby="txt-monter nom-' + idProduit + '">' + T.prixPlus + "</button>" +
        // « Auto » : caché tant que la tarification dynamique n'est pas achetée.
        '<button class="bouton-auto" id="auto-' + idProduit + '" aria-pressed="false" hidden' +
          ' aria-labelledby="txt-auto nom-' + idProduit + '">' + T.prixAuto + "</button>" +
      "</span>" +
      '<span class="demande"><span class="barre-demande"><span id="barre-demande-' + idProduit + '"></span></span>' +
        '<span class="nombre" id="demande-' + idProduit + '"></span></span>' +
      '<span class="nombre" id="gains-' + idProduit + '"></span>';
    // Chaque morceau de la ligne est une cellule du tableau (lecteurs d'écran).
    for (const morceau of ligne.children) morceau.setAttribute("role", "cell");
    corps.appendChild(ligne);

    // Boutons de prix : un cran plus bas ou plus haut.
    document.getElementById("moins-" + idProduit).onclick = function () { clicPrix(idProduit, -1); };
    document.getElementById("plus-" + idProduit).onclick = function () { clicPrix(idProduit, 1); };

    // « Auto » : le prix se règle tout seul (moteur.js, ajusterPrixAuto).
    const boutonAuto = document.getElementById("auto-" + idProduit);
    definirInfobulle(boutonAuto, function () { return T.aidePrixAuto; });
    boutonAuto.onclick = function () {
      const resultat = reglerPrixAuto(etatJeu, idProduit, !etatJeu.prixAuto[idProduit]);
      if (!resultat.ok) afficherResultat(resultat);
      // (Cocher « Auto » met aussi le produit en vente.)
      document.getElementById("vendre-" + idProduit).checked = estAVendre(etatJeu, idProduit);
      mettreAJourVente();
    };

    // Clic sur le nom : le panneau Détails montre comment le fabriquer.
    document.getElementById("lien-" + idProduit).onclick = function () {
      selection = { genre: "produit", id: idProduit };
      afficherDetails();
      mettreAJourAffichage();
    };

    // L'interrupteur modifie directement l'état.
    const caseACocher = document.getElementById("vendre-" + idProduit);
    caseACocher.checked = estAVendre(etatJeu, idProduit);
    caseACocher.onchange = function () {
      etatJeu.aVendre[idProduit] = caseACocher.checked;
      // Plus de vente : plus de prix automatique non plus.
      if (!caseACocher.checked) delete etatJeu.prixAuto[idProduit];
      // (Groupe replié : la ligne reste là, voir matieresGardees.)
      if (!caseACocher.checked) matieresGardees.add(idProduit);
      mettreAJourVente();
    };

    const cellulePrix = document.getElementById("prix-" + idProduit);
    definirInfobulle(cellulePrix, function () {
      return remplir(T.detailPrix, {
        n: Math.round(prixVente(etatJeu, idProduit) / DONNEES.produits[idProduit].prixVente * 100)
      });
    });
    const celluleGains = document.getElementById("gains-" + idProduit);
    definirInfobulle(celluleGains, function () {
      const cout = valeurIngredients(etatJeu, idProduit);
      const marge = Math.round((prixVente(etatJeu, idProduit) - cout) * 100) / 100;
      return remplir(T.detailMarge, { marge: (marge > 0 ? "+" : "") + formaterArgent(marge), cout: cout });
    });
  }
}

// Les matières et composants du menu Vente sont-ils repliés ? Au début,
// oui : ce sont les produits finis qui rapportent. Une matière mise en
// vente reste visible même repliée. (Pas sauvegardé : un réglage d'affichage.)
let matieresRepliees = true;
// Matières dont le joueur vient d'arrêter la vente, groupe replié : leur
// ligne reste visible (elle ne disparaît pas sous la souris, on peut
// recocher) jusqu'au prochain clic sur le titre.
const matieresGardees = new Set();

// La ligne-titre « Matières et composants (14) » : un bouton qui replie
// ou rouvre ces lignes (▾ ouvert, ▸ replié, comme les paliers du dock).
// matieres : les identifiants des produits du groupe ; nombreColonnes :
// celles du tableau (la seule cellule de la ligne les couvre toutes).
function creerTitreMatieres(matieres, nombreColonnes) {
  const ligne = document.createElement("div");
  ligne.className = "ligne-vente titre-groupe";
  ligne.setAttribute("role", "row");
  const cellule = document.createElement("span");
  cellule.setAttribute("role", "cell");
  // (Pour les lecteurs d'écran : une cellule sur toute la largeur.)
  cellule.setAttribute("aria-colspan", String(nombreColonnes));
  const bouton = document.createElement("button");
  bouton.className = "separateur repliable";
  bouton.id = "titre-matieres";
  bouton.textContent = remplir(T.matieresEtComposants, { n: matieres.length });
  // Les lignes que ce bouton montre ou cache (comme les titres du dock).
  bouton.setAttribute("aria-controls", matieres.map(function (id) { return "ligne-" + id; }).join(" "));
  bouton.setAttribute("aria-expanded", String(!matieresRepliees));
  definirInfobulle(bouton, function () { return T.aideMatieresRepliees; });
  bouton.onclick = function () {
    matieresRepliees = !matieresRepliees;
    matieresGardees.clear();
    bouton.setAttribute("aria-expanded", String(!matieresRepliees));
    mettreAJourVente();
  };
  cellule.appendChild(bouton);
  ligne.appendChild(cellule);
  return ligne;
}

// Gains par seconde de chaque produit. Le moteur compte l'argent rapporté
// par les ventes de chaque produit depuis le début (etatJeu.gainsVentes) ;
// on en garde les dernières valeurs, une par tick, et on fait la moyenne
// sur quelques secondes (les ventes tombent par unités entières : seconde
// par seconde, le chiffre sauterait sans arrêt).
const SECONDES_MOYENNE_GAINS = 8;
let historiqueGains = []; // [{ tick: 120, totaux: { fer: 812, ... } }, ...] du plus ancien au plus récent

function retenirGains() {
  const dernier = historiqueGains[historiqueGains.length - 1];
  // Nouvelle partie (le compteur de ticks est revenu en arrière) : on oublie tout.
  if (dernier && etatJeu.ticksJoues < dernier.tick) historiqueGains = [];
  else if (dernier && dernier.tick === etatJeu.ticksJoues) return; // pas de nouveau tick
  historiqueGains.push({ tick: etatJeu.ticksJoues, totaux: Object.assign({}, etatJeu.gainsVentes) });
  const ticksGardes = SECONDES_MOYENNE_GAINS * 1000 / DONNEES.partie.dureeTickMs;
  while (historiqueGains.length > 1 && etatJeu.ticksJoues - historiqueGains[0].tick > ticksGardes) {
    historiqueGains.shift();
  }
}

// Faux juste après le chargement de la page (ou un retour d'absence) :
// il faut au moins deux ticks retenus pour calculer des gains.
function gainsConnus() {
  return historiqueGains.length >= 2;
}

// Argent rapporté par seconde par les ventes d'un produit, ces dernières secondes.
function gainsParSeconde(idProduit) {
  const premier = historiqueGains[0];
  const dernier = historiqueGains[historiqueGains.length - 1];
  if (!premier || dernier.tick === premier.tick) return 0;
  const gagne = (dernier.totaux[idProduit] || 0) - (premier.totaux[idProduit] || 0);
  const secondes = (dernier.tick - premier.tick) * DONNEES.partie.dureeTickMs / 1000;
  return Math.max(0, gagne / secondes);
}

// Le joueur clique sur − ou + à côté d'un prix.
// Toucher au prix à la main reprend la main sur le prix automatique.
function clicPrix(idProduit, sens) {
  if (etatJeu.prixAuto[idProduit]) reglerPrixAuto(etatJeu, idProduit, false);
  const resultat = changerPrix(etatJeu, idProduit, sens);
  if (!resultat.ok) afficherResultat(resultat); // prix minimum ou maximum atteint
  else {
    rejouerAnimation(document.getElementById("prix-" + idProduit), sens > 0 ? "monte" : "descend");
    jouerSon(sens > 0 ? "prixHaut" : "prixBas"); // sons.js
  }
  mettreAJourAffichage();
}

function mettreAJourVente() {
  // Le bonus de demande est le même pour tous les produits.
  const multiplicateur = multiplicateurDemande(etatJeu);
  const ticksParSeconde = 1000 / DONNEES.partie.dureeTickMs;
  // Tarification dynamique achetée : les boutons « Auto » apparaissent
  // (la colonne du prix s'élargit, voir style.css).
  const avecAuto = aPrixAuto(etatJeu);
  document.getElementById("vente").classList.toggle("avec-prix-auto", avecAuto);
  retenirGains();

  for (const idProduit in DONNEES.produits) {
    const celluleStock = document.getElementById("stock-" + idProduit);
    if (!celluleStock) continue; // produit pas encore débloqué

    const prix = prixVente(etatJeu, idProduit);
    const demandeBase = DONNEES.produits[idProduit].demande * ticksParSeconde;
    const demande = demandeParTick(etatJeu, idProduit, multiplicateur) * ticksParSeconde;
    const stock = lireStock(etatJeu, idProduit);
    const aVendre = estAVendre(etatJeu, idProduit);

    // Le nom change quand une nouvelle version sort.
    ecrire("nom-" + idProduit, nomProduit(etatJeu, idProduit));
    ecrire("stock-" + idProduit, formaterNombre(stock));
    ecrire("prix-" + idProduit, formaterArgent(prix));
    const boutonAuto = document.getElementById("auto-" + idProduit);
    const auto = avecAuto && etatJeu.prixAuto[idProduit] === true;
    if (boutonAuto.hidden === avecAuto) boutonAuto.hidden = !avecAuto;
    if (boutonAuto.getAttribute("aria-pressed") !== String(auto)) boutonAuto.setAttribute("aria-pressed", String(auto));
    ecrire("demande-" + idProduit, remplir(T.parSeconde, { n: Math.round(demande * 100) / 100 }));
    // La petite barre compare la demande à celle du prix de base (pleine = 2 fois plus).
    document.getElementById("barre-demande-" + idProduit).style.width =
      Math.min(100, demande / demandeBase * 50) + "%";

    // Gains par seconde : au dixième sous 10, à l'unité au-dessus.
    const gains = gainsParSeconde(idProduit);
    const arrondi = gains < 10 ? Math.round(gains * 10) / 10 : Math.round(gains);
    ecrire("gains-" + idProduit, arrondi > 0 ? "+" + remplir(T.parSeconde, { n: formaterArgent(arrondi) }) : T.gainsNuls);
    document.getElementById("gains-" + idProduit).className = "nombre " + (arrondi > 0 ? "positif" : "");

    // Ligne éteinte : ni stock ni vente.
    const ligne = document.getElementById("ligne-" + idProduit);
    ligne.classList.toggle("eteinte", stock === 0 && !aVendre);
    // Matières repliées : seules celles en vente restent visibles.
    const cachee = matieresRepliees && DONNEES.produits[idProduit].type !== "fini" && !aVendre &&
      !matieresGardees.has(idProduit) &&
      !(selection && selection.genre === "produit" && selection.id === idProduit); // (le produit choisi reste là)
    if (ligne.hidden !== cachee) ligne.hidden = cachee;
    ligne.classList.toggle("en-vente", aVendre);
    ligne.classList.toggle("choisi", !!(selection && selection.genre === "produit" && selection.id === idProduit));
  }

  // Bouton « Sortir une nouvelle version » du panneau Détails : grisé
  // si le joueur n'a pas de quoi payer.
  const boutonVersion = document.getElementById("bouton-version");
  if (boutonVersion && selection && selection.genre === "produit") {
    const suivante = versionSuivante(etatJeu, selection.id);
    boutonVersion.classList.toggle("trop-cher", !!(suivante && etatJeu.argent < suivante.prix));
  }

  // Sous la liste : le bonus de demande total, s'il y en a un.
  const bonus = Math.round((multiplicateur - 1) * 100);
  ecrire("bonus-demande", bonus !== 0 ? remplir(T.bonusDemandeTotal, { n: bonus }) : "");
}

// Change le texte d'un élément seulement s'il a changé (évite de
// toucher la page pour rien à chaque tick).
function ecrire(id, texte) {
  const element = document.getElementById(id);
  if (element && element.textContent !== texte) element.textContent = texte;
}


// ---------------------------------------------------------------------
// Panneau Détails
// ---------------------------------------------------------------------
// Reconstruit seulement quand la sélection change (sinon la liste
// déroulante se refermerait toute seule à chaque tick).

function afficherDetails() {
  const zone = document.getElementById("info");

  // Si le bâtiment sélectionné a disparu (démoli), on oublie la sélection.
  if (selection && selection.genre === "case" && !lireCase(etatJeu, selection.x, selection.y)) {
    selection = null;
  }

  zone.innerHTML = "";
  if (!selection) {
    construireTableauDeBord(zone);
  } else if (selection.genre === "case") {
    afficherDetailsBatiment(zone);
  } else {
    afficherDetailsProduit(zone, selection.id);
  }
  rejouerAnimation(zone, "apparait");
  // Petit écran : une nouvelle sélection ouvre le tiroir Détails (onglets.js).
  if (typeof suivreSelectionOnglets === "function") suivreSelectionOnglets();
}

// --- Rien de choisi : le tableau de bord ---
// Gains par seconde, les produits qui rapportent le plus, les bâtiments
// à l'arrêt et le temps avant le prochain palier. Construit ici, rempli
// à chaque tick par mettreAJourTableauDeBord.
function construireTableauDeBord(zone) {
  zone.innerHTML =
    '<div class="tableau-bord">' +
      '<h2 class="titre-bord">' + T.tableauBord + "</h2>" +
      '<p class="gains-total"><span class="etiquette-bord">' + T.gains + '</span> <strong id="bord-gains"></strong></p>' +
      '<p class="etiquette-bord">' + T.meilleursProduits + "</p>" +
      '<ol id="bord-produits" class="bord-produits"></ol>' +
      '<p id="bord-vide" class="aide" hidden>' + T.aucuneVente + "</p>" +
      '<button id="bord-arret" class="bord-arret"></button>' +
      '<p id="bord-palier"></p>' +
      '<p class="aide bord-astuce"><span aria-hidden="true">' + T.iconeDetails + "</span> " + T.aucuneSelection + "</p>" +
    "</div>";
  // Les bâtiments à l'arrêt : chaque clic en montre un autre dans Détails.
  document.getElementById("bord-arret").onclick = function () {
    const arretes = batimentsALArret();
    if (arretes.length === 0) return;
    indexArret = indexArret % arretes.length;
    selection = { genre: "case", x: arretes[indexArret].x, y: arretes[indexArret].y };
    indexArret++;
    afficherDetails();
    mettreAJourAffichage();
    // Le bouton vient de disparaître : le focus va sur le titre du
    // bâtiment montré (sinon, au clavier, il retomberait en haut de la page).
    const titre = document.querySelector("#info h2");
    if (titre) {
      titre.tabIndex = -1;
      titre.focus({ preventScroll: true });
    }
  };
  mettreAJourTableauDeBord();
}

let indexArret = 0; // le prochain bâtiment à l'arrêt à montrer

// Les cases dont le bâtiment attend des matières, ligne par ligne.
function batimentsALArret() {
  const liste = [];
  etatJeu.grille.forEach(function (ligne, y) {
    ligne.forEach(function (caseGrille, x) {
      if (caseGrille && caseGrille.recette && caseGrille.enAttente) liste.push({ x: x, y: y });
    });
  });
  return liste;
}

// À chaque tick, si le tableau de bord est affiché.
function mettreAJourTableauDeBord() {
  if (selection || !document.getElementById("bord-gains")) return;

  // Gains : la somme des produits, sur les dernières secondes (menu Vente).
  // Juste après le chargement, on ne les connaît pas encore : « … » plutôt
  // que « rien ne se vend » pendant une seconde.
  const connus = gainsConnus();
  const gains = [];
  let total = 0;
  for (const idProduit in DONNEES.produits) {
    const parSeconde = gainsParSeconde(idProduit);
    total += parSeconde;
    if (parSeconde > 0) gains.push({ id: idProduit, n: parSeconde });
  }
  const arrondi = function (n) { return n < 10 ? Math.round(n * 10) / 10 : Math.round(n); };
  ecrire("bord-gains", connus ? remplir(T.parSeconde, { n: formaterArgent(arrondi(total)) }) : "…");

  // Les trois produits qui rapportent le plus (réécrits seulement s'ils changent).
  gains.sort(function (a, b) { return b.n - a.n; });
  const html = gains.slice(0, 3).map(function (g) {
    return '<li><span aria-hidden="true">' + (DONNEES.produits[g.id].icone || "") + "</span> " +
      nomProduit(etatJeu, g.id) + ' <span class="nombre">+' +
      remplir(T.parSeconde, { n: formaterArgent(arrondi(g.n)) }) + "</span></li>";
  }).join("");
  const liste = document.getElementById("bord-produits");
  if (liste.innerHTML !== html) liste.innerHTML = html;
  const vide = document.getElementById("bord-vide");
  const cacherVide = gains.length > 0 || !connus;
  if (vide.hidden !== cacherVide) vide.hidden = cacherVide;

  // Les bâtiments à l'arrêt.
  const arretes = batimentsALArret().length;
  const bouton = document.getElementById("bord-arret");
  ecrire("bord-arret", arretes > 0 ? remplir(T.batimentsArret, { n: arretes }) : T.aucunArret);
  bouton.disabled = arretes === 0;
  bouton.classList.toggle("alerte", arretes > 0);

  // Le prochain palier, au rythme des gains actuels.
  const suivant = prochainPalier(etatJeu); // moteur.js
  let texte = "";
  if (suivant && connus) {
    const manque = suivant.fortuneCible - etatJeu.fortune;
    texte = total > 0
      ? remplir(T.prochainPalierDans, { nom: nomPalier(suivant.id), duree: formaterDuree(manque / total * 1000) })
      : remplir(T.prochainPalierSansGains, { nom: nomPalier(suivant.id) });
  }
  ecrire("bord-palier", texte);
}

// Ajoute un paragraphe (texte simple) à une zone et le renvoie.
function paragraphe(zone, texte, classe) {
  const p = document.createElement("p");
  p.textContent = texte;
  if (classe) p.className = classe;
  zone.appendChild(p);
  return p;
}

// --- Un bâtiment de la grille ---
function afficherDetailsBatiment(zone) {
  const x = selection.x, y = selection.y;
  const caseGrille = lireCase(etatJeu, x, y);
  const batiment = DONNEES.batiments[caseGrille.batiment];

  // En-tête : le bâtiment en 3D, son nom et son type.
  const entete = document.createElement("div");
  entete.className = "entete-details";
  entete.appendChild(creerMiniature(caseGrille.batiment));
  const titre = document.createElement("div");
  titre.innerHTML = "<h2>" + batiment.nom + '</h2><p class="type">' + DONNEES.nomsTypes[batiment.type] + "</p>";
  entete.appendChild(titre);
  zone.appendChild(entete);

  if (batiment.description) paragraphe(zone, batiment.description, "description");

  // Effets de ce bâtiment (voisins, demande, pollution).
  for (const effet of decrireEffets(batiment)) paragraphe(zone, effet.texte, effet.classe);

  // Déplacer et Démolir : les mêmes choix que le menu du clic droit, mais
  // visibles (au doigt, sur iPhone, l'appui long n'ouvre pas ce menu).
  const actions = document.createElement("div");
  actions.className = "actions-batiment";
  const deplacer = document.createElement("button");
  deplacer.innerHTML = '<span aria-hidden="true">' + T.iconeDeplacer + "</span> " + echapper(T.menuDeplacer);
  deplacer.onclick = function () {
    if (etatJeu.terminee || lireCase(etatJeu, x, y) !== caseGrille) return;
    // Sur un petit écran, le tiroir se ferme pour laisser voir la grille.
    if (typeof fermerTiroirPourGrille === "function") fermerTiroirPourGrille(); // onglets.js
    soulever(x, y); // grille.js
    // Le focus clavier passe sur la case du bâtiment (la grille elle-même
    // n'en prend pas) : les flèches promènent alors le bâtiment soulevé.
    placerCurseur(x, y, false); // grille.js
    const caseDiv = document.getElementById("case-" + x + "-" + y);
    if (caseDiv) caseDiv.focus({ preventScroll: true });
  };
  actions.appendChild(deplacer);
  const demolir = document.createElement("button");
  demolir.className = "danger";
  demolir.innerHTML = '<span aria-hidden="true">' + T.iconeDemolir + "</span> " +
    echapper(remplir(T.menuDemolir, { montant: formaterArgent(montantRemboursement(etatJeu, [{ x: x, y: y }])) }));
  demolir.onclick = function () {
    if (etatJeu.terminee || lireCase(etatJeu, x, y) !== caseGrille) return;
    proposerDemolition([{ x: x, y: y }]); // grille.js : demande confirmation
  };
  actions.appendChild(demolir);
  zone.appendChild(actions);

  // Bâtiment de support : il ne produit rien, rien d'autre à afficher.
  if (!caseGrille.recette) {
    paragraphe(zone, descriptionSupport(batiment));
    return;
  }

  // Plusieurs recettes possibles : des boutons pour choisir.
  if (batiment.recettes.length > 1) {
    const choix = document.createElement("div");
    choix.className = "choix-recette";
    choix.setAttribute("role", "radiogroup");
    choix.setAttribute("aria-label", T.choisirRecette);
    for (const idRecette of batiment.recettes) {
      const bouton = document.createElement("button");
      bouton.setAttribute("role", "radio");
      bouton.setAttribute("aria-checked", idRecette === caseGrille.recette ? "true" : "false");
      bouton.className = idRecette === caseGrille.recette ? "choisie" : "";
      bouton.innerHTML = recetteEnIcones(idRecette);
      definirInfobulle(bouton, function () { return DONNEES.recettes[idRecette].nom; });
      bouton.onclick = function () {
        if (idRecette === lireCase(etatJeu, x, y).recette) return;
        afficherResultat(changerRecette(etatJeu, x, y, idRecette));
        afficherDetails();
        mettreAJourAffichage();
      };
      choix.appendChild(bouton);
    }
    zone.appendChild(choix);
  } else {
    const recette = document.createElement("p");
    recette.className = "recette-icones";
    recette.innerHTML = recetteEnIcones(caseGrille.recette);
    zone.appendChild(recette);
  }

  // Barre de progression et vitesse : mises à jour à chaque tick par
  // mettreAJourProgression() (les voisins peuvent changer).
  const progression = document.createElement("div");
  progression.id = "info-progression";
  progression.innerHTML = '<span class="barre-fine"><span id="info-barre"></span></span><span id="info-etat"></span>';
  zone.appendChild(progression);

  const vitesse = document.createElement("div");
  vitesse.id = "info-vitesse";
  zone.appendChild(vitesse);

  // Et, pour chaque produit fabriqué, d'où viennent ses ingrédients.
  for (const idProduit in DONNEES.recettes[caseGrille.recette].sorties) {
    zone.appendChild(creerArbreFabrication(idProduit));
  }
}

// --- Un produit ---
function afficherDetailsProduit(zone, idProduit) {
  const produit = DONNEES.produits[idProduit];
  const entete = document.createElement("div");
  entete.className = "entete-details";
  entete.innerHTML = '<span class="grosse-icone" aria-hidden="true">' + (produit.icone || "") + "</span>" +
    "<div><h2>" + nomProduit(etatJeu, idProduit) + '</h2><p class="type">' +
    DONNEES.nomsTypes[produit.type] + "</p></div>";
  zone.appendChild(entete);

  // Obsolescence : version actuelle et bouton pour sortir la suivante.
  if (produit.versions && produit.versions.length > 0) {
    afficherVersions(zone, idProduit);
  }

  zone.appendChild(creerArbreFabrication(idProduit));

  // À quoi sert ce produit ?
  const utilisations = recettesQuiUtilisent(idProduit);
  if (utilisations.length === 0) {
    paragraphe(zone, T.utiliseNulle, "aide");
  } else {
    const noms = utilisations.map(function (idRecette) { return DONNEES.recettes[idRecette].nom; });
    paragraphe(zone, T.utiliseDans + T.deuxPoints + noms.join(", ") + ".", "aide");
  }
}

// Bloc « Version actuelle » d'un produit, avec le bouton pour sortir la
// version suivante (s'il en reste une).
function afficherVersions(zone, idProduit) {
  const version = lireVersion(etatJeu, idProduit);
  paragraphe(zone, T.version + T.deuxPoints + (version === 0 ? T.versionOriginale : nomProduit(etatJeu, idProduit)));

  const suivante = versionSuivante(etatJeu, idProduit);
  if (!suivante) {
    paragraphe(zone, T.toutesVersions, "aide");
    return;
  }

  const bouton = document.createElement("button");
  bouton.className = "bouton-version";
  bouton.id = "bouton-version";
  bouton.textContent = remplir(T.sortirVersion, { nom: suivante.nom, cout: suivante.prix });
  definirInfobulle(bouton, function () {
    return remplir(T.aideVersion, { n: Math.round(DONNEES.partie.bonusPrixVersion * 100) });
  });
  bouton.onclick = function () {
    // La confirmation rappelle combien d'exemplaires partiront à la benne.
    const texte = remplir(T.confirmerVersion, {
      nom: suivante.nom,
      cout: suivante.prix,
      n: lireStock(etatJeu, idProduit)
    });
    demanderConfirmation(texte, function () {
      const resultat = sortirNouvelleVersion(etatJeu, idProduit);
      if (resultat.ok) jouerSon("nouvelleVersion"); // sons.js
      afficherResultat(resultat);
      afficherDetails(); // nouveau nom, bouton de la version d'après
      const ligne = document.getElementById("ligne-" + idProduit);
      if (ligne) rejouerAnimation(ligne, "nouvelle-version");
    }, T.boutonNouvelleVersion);
  };
  zone.appendChild(bouton);
}

// L'arbre de fabrication d'un produit, sous forme de liste imbriquée :
//   🪧 Panneau ← Chaîne d'assemblage : 1 🔲 + 4 🔩 → 1 🪧 (4 s)
//     🔲 Plaque de fer ← Fonderie : 2 🪨 → 1 🔲 (2 s)
//       🪨 Fer ← Mine de fer : → 1 🪨 (1 s)
function creerArbreFabrication(idProduit) {
  const liste = document.createElement("ul");
  liste.className = "arbre";
  liste.appendChild(creerNoeud(idProduit, 0));
  return liste;
}

function creerNoeud(idProduit, profondeur) {
  const li = document.createElement("li");
  const recettes = recettesQuiProduisent(idProduit);
  const produit = DONNEES.produits[idProduit];
  const nom = '<span class="noeud-produit">' + (produit.icone || "") + " <strong>" +
    nomProduit(etatJeu, idProduit) + "</strong></span>"; // nom de la version actuelle

  if (recettes.length === 0) {
    li.innerHTML = nom + ' <span class="aide">' + T.aucuneRecette + "</span>";
    return li;
  }

  // On décrit la première recette qui fabrique ce produit.
  const idRecette = recettes[0];
  const recette = DONNEES.recettes[idRecette];
  const nomsBatiments = batimentsAvecRecette(idRecette).map(function (id) {
    return DONNEES.batiments[id].nom;
  });
  const estExtrait = Object.keys(recette.entrees).length === 0;

  li.innerHTML = nom + ' <span class="aide">' + (estExtrait ? T.extraitPar : T.fabriquePar) + " " +
    nomsBatiments.join(" / ") + "</span>";
  if (!estExtrait) {
    li.innerHTML += ' <span class="detail-recette">' + recetteEnIcones(idRecette) + "</span>";
  }

  // Les ingrédients, un niveau plus bas. (La limite de profondeur évite
  // une boucle infinie si une recette se référençait elle-même.)
  if (!estExtrait && profondeur < 10) {
    const sousListe = document.createElement("ul");
    sousListe.className = "arbre";
    for (const idEntree in recette.entrees) {
      sousListe.appendChild(creerNoeud(idEntree, profondeur + 1));
    }
    li.appendChild(sousListe);
  }
  return li;
}

// À chaque tick, pour le bâtiment sélectionné : la barre de progression,
// sa vitesse et le détail des voisins qui l'influencent.
function mettreAJourProgression() {
  const zone = document.getElementById("info-progression");
  if (!zone || !selection || selection.genre !== "case") return;

  const caseGrille = lireCase(etatJeu, selection.x, selection.y);
  if (!caseGrille || !caseGrille.recette) return;

  const duree = DONNEES.recettes[caseGrille.recette].dureeTicks;
  const barre = document.getElementById("info-barre");
  const pourcentage = Math.min(100, caseGrille.progression / duree * 100);
  // Quand une fabrication recommence, la barre repart de zéro sans
  // animation (sinon on la verrait reculer).
  barre.classList.toggle("sans-transition", pourcentage < Number(barre.dataset.p || 0));
  barre.dataset.p = pourcentage;
  barre.style.width = pourcentage + "%";
  zone.classList.toggle("en-attente", caseGrille.enAttente);
  ecrire("info-etat", caseGrille.enAttente ? T.enAttente :
    T.progression + T.deuxPoints + formaterNombre(caseGrille.progression) + " / " + duree);

  // Vitesse : un titre, puis une ligne par voisin qui l'influence.
  const detail = detailVitesse(etatJeu, selection.x, selection.y, caseGrille.batiment);
  let html = "<p><strong>" + T.vitesse + T.deuxPoints +
    '<span class="' + classeVitesse(detail.vitesse) + '">' + formaterPourcent(detail.vitesse) +
    "</span></strong></p>";
  if (detail.effets.length === 0) {
    html += '<p class="aide">' + T.aucunEffet + "</p>";
  }
  for (const effet of detail.effets) {
    const texte = remplir(effet.valeur > 0 ? T.effetBonus : T.effetPollution, {
      n: Math.round(Math.abs(effet.valeur) * 100),
      nom: DONNEES.batiments[effet.batiment].nom
    });
    html += '<p class="' + (effet.valeur > 0 ? "effet-bonus" : "effet-pollution") + '">' + texte + "</p>";
  }
  // Un événement en cours (grève, canicule) ralentit toutes les usines :
  // il n'est pas compté dans la vitesse ci-dessus, on le rappelle ici.
  for (const effet of etatJeu.effets) {
    if (effet.type !== "vitesse" || effet.finTick <= etatJeu.ticksJoues) continue;
    const evenement = DONNEES.evenements[effet.id];
    html += '<p class="effet-pollution">' + evenement.icone + " " + evenement.nom + T.deuxPoints +
      remplir(T.evenementVitesse, { n: Math.round((1 - effet.facteur) * 100) }) + "</p>";
  }
  const vitesse = document.getElementById("info-vitesse");
  if (vitesse.innerHTML !== html) vitesse.innerHTML = html;
}
