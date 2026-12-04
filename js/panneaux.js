// =====================================================================
// panneaux.js : la boutique et la Communication (gauche), le menu Vente
// (centre) et le panneau Détails (droite).
// =====================================================================


// ---------------------------------------------------------------------
// Boutique
// ---------------------------------------------------------------------

// Crée un bouton par bâtiment disponible, avec ses recettes écrites
// dessous, puis « Démolir » et « Annuler ».
function construireBoutique() {
  const zone = document.getElementById("boutique");
  zone.innerHTML = "";

  let palierPrecedent = null;
  for (const idBatiment of batimentsDisponibles(etatJeu)) {
    const batiment = DONNEES.batiments[idBatiment];

    // Un titre au début de chaque palier (« Palier 1 », « Palier 2 »…).
    if (batiment.palier !== palierPrecedent) {
      palierPrecedent = batiment.palier;
      const titre = document.createElement("h3");
      titre.className = "titre-palier";
      titre.textContent = nomPalier(batiment.palier);
      zone.appendChild(titre);
    }

    const bouton = document.createElement("button");
    bouton.id = "outil-" + idBatiment;

    let contenu =
      '<span class="pastille" style="background:' + batiment.couleur + '"></span>' +
      '<span class="nom-batiment"><strong>' + batiment.nom + "</strong> — " +
      formaterArgent(batiment.prix) + "</span>";
    if (batiment.description) {
      contenu += '<span class="recette-boutique description">' + batiment.description + "</span>";
    }
    for (const idRecette of batiment.recettes) {
      contenu += '<span class="recette-boutique">' + decrireRecette(idRecette) + "</span>";
    }
    if (batiment.recettes.length === 0) {
      contenu += '<span class="recette-boutique">' + descriptionSupport(batiment) + "</span>";
    }
    // Effets : bonus (en vert) et pollution (en rouge).
    for (const effet of decrireEffets(batiment)) {
      contenu += '<span class="recette-boutique ' + effet.classe + '">' + effet.texte + "</span>";
    }
    bouton.innerHTML = contenu;

    bouton.onclick = function () { choisirOutil(idBatiment); };
    zone.appendChild(bouton);
  }

  const boutonDemolir = document.createElement("button");
  boutonDemolir.id = "outil-demolir";
  boutonDemolir.textContent = T.demolir;
  boutonDemolir.onclick = function () { choisirOutil("demolir"); };
  zone.appendChild(boutonDemolir);

  const boutonAnnuler = document.createElement("button");
  boutonAnnuler.textContent = T.annuler;
  boutonAnnuler.onclick = function () { choisirOutil(null); };
  zone.appendChild(boutonAnnuler);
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
        n: pourcent.toLocaleString("fr-FR", { maximumFractionDigits: 4 })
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

// Le joueur choisit un outil dans la boutique.
function choisirOutil(outil) {
  // Recliquer sur l'outil déjà choisi l'annule.
  outilChoisi = (outil === outilChoisi) ? null : outil;
  geste = null; // un éventuel geste en cours sur la grille est abandonné

  if (outilChoisi === null) {
    afficherAide(T.aideDepart);
  } else if (outilChoisi === "demolir") {
    afficherAide(T.modeDemolition);
  } else {
    afficherAide(remplir(T.modeConstruction, { nom: DONNEES.batiments[outilChoisi].nom }));
  }
  mettreAJourAffichage();
}

// Met en évidence l'outil choisi, et grise les bâtiments trop chers.
function mettreAJourBoutique() {
  for (const idBatiment of batimentsDisponibles(etatJeu)) {
    const bouton = document.getElementById("outil-" + idBatiment);
    if (!bouton) continue; // sécurité : bouton absent de la boutique
    let classes = "";
    if (outilChoisi === idBatiment) classes += " selectionne";
    if (etatJeu.argent < DONNEES.batiments[idBatiment].prix) classes += " trop-cher";
    bouton.className = classes;
  }
  document.getElementById("outil-demolir").className =
    (outilChoisi === "demolir") ? "selectionne" : "";
}


// ---------------------------------------------------------------------
// Communication (greenwashing)
// ---------------------------------------------------------------------

// Un bouton par achat de greenwashing disponible (selon le palier).
function construireCommunication() {
  const zone = document.getElementById("communication");
  zone.innerHTML = "";

  for (const idAchat of greenwashingDisponibles(etatJeu)) {
    const achat = DONNEES.greenwashing[idAchat];
    const bouton = document.createElement("button");
    bouton.id = "achat-" + idAchat;

    // Effets annoncés : ce que l'achat fait à l'affichage de la jauge,
    // et le petit bonus de demande.
    const effets = [];
    if (achat.reductionAffichee) effets.push(remplir(T.effetAffichage, { n: Math.round(achat.reductionAffichee * 100) }));
    if (achat.jaugeVerte) effets.push(T.effetJaugeVerte);
    if (achat.masqueJauge) effets.push(T.effetMasque);

    let contenu =
      '<span class="nom-batiment"><strong>' + achat.nom + "</strong> — " +
      '<span id="prix-achat-' + idAchat + '"></span></span>' +
      '<span class="recette-boutique">' + achat.description + "</span>";
    for (const effet of effets) {
      contenu += '<span class="recette-boutique">' + effet + "</span>";
    }
    if (achat.bonusDemande) {
      contenu += '<span class="recette-boutique effet-bonus">' +
        remplir(T.effetDemande, { n: Math.round(achat.bonusDemande * 100) }) + "</span>";
    }
    bouton.innerHTML = contenu;

    bouton.onclick = function () {
      demanderConfirmation(remplir(T.confirmerAchat, { nom: achat.nom, cout: achat.prix }), function () {
        afficherResultat(acheterGreenwashing(etatJeu, idAchat));
      });
    };
    zone.appendChild(bouton);
  }
}

// Achats faits : bouton désactivé, « Acquis ✓ » à la place du prix.
// Trop chers : grisés, comme dans la boutique.
function mettreAJourCommunication() {
  for (const idAchat of greenwashingDisponibles(etatJeu)) {
    const bouton = document.getElementById("achat-" + idAchat);
    if (!bouton) continue; // sécurité : bouton absent
    const achat = DONNEES.greenwashing[idAchat];
    const achete = etatJeu.greenwashing[idAchat] === true;

    bouton.disabled = achete;
    bouton.className = achete ? "achete" : (etatJeu.argent < achat.prix ? "trop-cher" : "");
    document.getElementById("prix-achat-" + idAchat).textContent =
      achete ? T.greenwashingAchete : formaterArgent(achat.prix);
  }
}


// ---------------------------------------------------------------------
// Menu Vente
// ---------------------------------------------------------------------

// Crée une ligne par produit débloqué (palier actuel ou d'avant).
function construireVente() {
  document.getElementById("entete-vente").innerHTML =
    "<th>" + T.produit + "</th><th>" + T.quantite + "</th><th>" + T.vendre + "</th>" +
    "<th>" + T.prix + "</th><th>" + T.demande + "</th><th>" + T.marge + "</th>";

  const corps = document.getElementById("lignes-vente");
  corps.innerHTML = "";

  for (const idProduit in DONNEES.produits) {
    const produit = DONNEES.produits[idProduit];
    if (produit.palier > etatJeu.palier) continue; // pas encore débloqué

    const ligne = document.createElement("tr");
    // Le prix est entouré de deux boutons − et +.
    ligne.innerHTML =
      '<td><button class="lien-produit" id="lien-' + idProduit + '"></button></td>' +
      '<td class="nombre" id="stock-' + idProduit + '"></td>' +
      '<td><input type="checkbox" id="vendre-' + idProduit + '"></td>' +
      '<td class="nombre cellule-prix">' +
        '<button class="bouton-prix" id="moins-' + idProduit + '">' + T.prixMoins + '</button>' +
        '<span id="prix-' + idProduit + '"></span>' +
        '<button class="bouton-prix" id="plus-' + idProduit + '">' + T.prixPlus + '</button></td>' +
      '<td class="nombre" id="demande-' + idProduit + '"></td>' +
      '<td class="nombre" id="marge-' + idProduit + '"></td>';
    corps.appendChild(ligne);

    // Boutons de prix : un cran plus bas ou plus haut.
    document.getElementById("moins-" + idProduit).onclick = function () {
      clicPrix(idProduit, -1);
    };
    document.getElementById("plus-" + idProduit).onclick = function () {
      clicPrix(idProduit, 1);
    };

    // Clic sur le nom : le panneau Détails montre comment le fabriquer.
    document.getElementById("lien-" + idProduit).onclick = function () {
      selection = { genre: "produit", id: idProduit };
      afficherDetails();
      mettreAJourAffichage();
    };

    // La case à cocher modifie directement l'état.
    const caseACocher = document.getElementById("vendre-" + idProduit);
    caseACocher.checked = estAVendre(etatJeu, idProduit);
    caseACocher.onchange = function () {
      etatJeu.aVendre[idProduit] = caseACocher.checked;
    };
  }
}

// Le joueur clique sur − ou + à côté d'un prix.
function clicPrix(idProduit, sens) {
  const resultat = changerPrix(etatJeu, idProduit, sens);
  if (!resultat.ok) afficherResultat(resultat); // prix minimum ou maximum atteint
  mettreAJourAffichage();
}

function mettreAJourVente() {
  // Le bonus de demande est le même pour tous les produits.
  const multiplicateur = multiplicateurDemande(etatJeu);
  const ticksParSeconde = 1000 / DONNEES.partie.dureeTickMs;

  for (const idProduit in DONNEES.produits) {
    const celluleStock = document.getElementById("stock-" + idProduit);
    if (!celluleStock) continue; // produit pas encore débloqué

    const prix = prixVente(etatJeu, idProduit);
    const cout = valeurIngredients(etatJeu, idProduit);
    const marge = prix - cout;
    const demande = demandeParTick(etatJeu, idProduit, multiplicateur) * ticksParSeconde;

    // Le nom change quand une nouvelle version sort.
    document.getElementById("lien-" + idProduit).textContent = nomProduit(etatJeu, idProduit);
    celluleStock.textContent = formaterNombre(lireStock(etatJeu, idProduit));

    const cellulePrix = document.getElementById("prix-" + idProduit);
    cellulePrix.textContent = formaterArgent(prix);
    // Rapport au prix de base de la config, versions comprises.
    cellulePrix.title = remplir(T.detailPrix, { n: Math.round(prix / DONNEES.produits[idProduit].prixVente * 100) });

    document.getElementById("demande-" + idProduit).textContent = remplir(T.parSeconde, { n: demande });

    const celluleMarge = document.getElementById("marge-" + idProduit);
    celluleMarge.textContent = formaterArgent(marge);
    celluleMarge.title = remplir(T.detailMarge, { cout: cout });
    celluleMarge.className = (marge < 0) ? "nombre negatif" : "nombre";
  }

  // Bouton « Sortir une nouvelle version » du panneau Détails : grisé
  // si le joueur n'a pas de quoi payer.
  const boutonVersion = document.getElementById("bouton-version");
  if (boutonVersion && selection && selection.genre === "produit") {
    const suivante = versionSuivante(etatJeu, selection.id);
    boutonVersion.className = "bouton-version" +
      (suivante && etatJeu.argent < suivante.prix ? " trop-cher" : "");
  }

  // Sous le tableau : le bonus de demande total, s'il y en a un.
  const bonus = Math.round((multiplicateur - 1) * 100);
  document.getElementById("bonus-demande").textContent =
    bonus !== 0 ? remplir(T.bonusDemandeTotal, { n: bonus }) : "";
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

  if (!selection) {
    zone.innerHTML = "<p>" + T.aucuneSelection + "</p>";
  } else if (selection.genre === "case") {
    afficherDetailsBatiment(zone);
  } else {
    afficherDetailsProduit(zone, selection.id);
  }
}

// --- Un bâtiment de la grille ---
function afficherDetailsBatiment(zone) {
  const x = selection.x, y = selection.y;
  const caseGrille = lireCase(etatJeu, x, y);
  const batiment = DONNEES.batiments[caseGrille.batiment];

  zone.innerHTML =
    "<p><strong>" + batiment.nom + "</strong> (" + DONNEES.nomsTypes[batiment.type] + ")</p>";
  if (batiment.description) {
    zone.innerHTML += '<p class="description">' + batiment.description + "</p>";
  }

  // Effets de ce bâtiment (voisins, demande, pollution).
  for (const effet of decrireEffets(batiment)) {
    zone.innerHTML += '<p class="' + effet.classe + '">' + effet.texte + "</p>";
  }

  // Bâtiment de support : il ne produit rien, rien d'autre à afficher.
  if (!caseGrille.recette) {
    zone.innerHTML += "<p>" + descriptionSupport(batiment) + "</p>";
    return;
  }

  // Vitesse et voisins qui l'influencent : mis à jour à chaque tick par
  // mettreAJourProgression() (les voisins peuvent changer).
  const vitesse = document.createElement("div");
  vitesse.id = "info-vitesse";
  zone.appendChild(vitesse);

  // Plusieurs recettes possibles : liste déroulante pour choisir.
  if (batiment.recettes.length > 1) {
    const label = document.createElement("p");
    label.textContent = T.choisirRecette + " :";
    zone.appendChild(label);

    const liste = document.createElement("select");
    for (const idRecette of batiment.recettes) {
      const option = document.createElement("option");
      option.value = idRecette;
      option.textContent = DONNEES.recettes[idRecette].nom;
      liste.appendChild(option);
    }
    liste.value = caseGrille.recette;
    liste.onchange = function () {
      afficherResultat(changerRecette(etatJeu, x, y, liste.value));
      afficherDetails();
      mettreAJourAffichage();
    };
    zone.appendChild(liste);
  }

  const detail = document.createElement("p");
  detail.textContent = T.recette + " : " + decrireRecette(caseGrille.recette);
  zone.appendChild(detail);

  // Mise à jour à chaque tick par mettreAJourProgression().
  const progression = document.createElement("p");
  progression.id = "info-progression";
  zone.appendChild(progression);

  // Et, pour chaque produit fabriqué, d'où viennent ses ingrédients.
  for (const idProduit in DONNEES.recettes[caseGrille.recette].sorties) {
    zone.appendChild(creerArbreFabrication(idProduit));
  }
}

// --- Un produit ---
function afficherDetailsProduit(zone, idProduit) {
  const produit = DONNEES.produits[idProduit];
  zone.innerHTML =
    "<p><strong>" + remplir(T.fabricationDe, { nom: nomProduit(etatJeu, idProduit) }) + "</strong> (" +
    DONNEES.nomsTypes[produit.type] + ")</p>";

  // Obsolescence : version actuelle et bouton pour sortir la suivante.
  if (produit.versions && produit.versions.length > 0) {
    afficherVersions(zone, idProduit);
  }

  zone.appendChild(creerArbreFabrication(idProduit));

  // À quoi sert ce produit ?
  const utilisations = recettesQuiUtilisent(idProduit);
  const paragraphe = document.createElement("p");
  if (utilisations.length === 0) {
    paragraphe.textContent = T.utiliseNulle;
  } else {
    const noms = utilisations.map(function (idRecette) { return DONNEES.recettes[idRecette].nom; });
    paragraphe.textContent = T.utiliseDans + " : " + noms.join(", ") + ".";
  }
  zone.appendChild(paragraphe);
}

// Bloc « Version actuelle » d'un produit, avec le bouton pour sortir la
// version suivante (s'il en reste une).
function afficherVersions(zone, idProduit) {
  const version = lireVersion(etatJeu, idProduit);
  const actuelle = document.createElement("p");
  actuelle.textContent = T.version + " : " +
    (version === 0 ? T.versionOriginale : nomProduit(etatJeu, idProduit));
  zone.appendChild(actuelle);

  const suivante = versionSuivante(etatJeu, idProduit);
  if (!suivante) {
    const fin = document.createElement("p");
    fin.textContent = T.toutesVersions;
    zone.appendChild(fin);
    return;
  }

  const bouton = document.createElement("button");
  bouton.className = "bouton-version";
  bouton.id = "bouton-version";
  bouton.textContent = remplir(T.sortirVersion, { nom: suivante.nom, cout: suivante.prix });
  bouton.onclick = function () {
    // La confirmation rappelle combien d'exemplaires partiront à la benne.
    const texte = remplir(T.confirmerVersion, {
      nom: suivante.nom,
      cout: suivante.prix,
      n: lireStock(etatJeu, idProduit)
    });
    demanderConfirmation(texte, function () {
      afficherResultat(sortirNouvelleVersion(etatJeu, idProduit));
      afficherDetails(); // nouveau nom, bouton de la version d'après
    });
  };
  zone.appendChild(bouton);

  const aide = document.createElement("p");
  aide.className = "aide";
  aide.textContent = remplir(T.aideVersion, { n: Math.round(DONNEES.partie.bonusPrixVersion * 100) });
  zone.appendChild(aide);
}

// L'arbre de fabrication d'un produit, sous forme de liste imbriquée :
//   Panneau — fabriqué par Chaîne d'assemblage : 1 Plaque de fer + 4 Vis → 1 Panneau (4 s)
//     Plaque de fer — fabriqué par Fonderie : 2 Fer → 1 Plaque de fer (2 s)
//       Fer — extrait par Mine de fer : → 1 Fer (1 s)
//     Vis — …
function creerArbreFabrication(idProduit) {
  const liste = document.createElement("ul");
  liste.className = "arbre";
  liste.appendChild(creerNoeud(idProduit, 0));
  return liste;
}

function creerNoeud(idProduit, profondeur) {
  const li = document.createElement("li");
  const recettes = recettesQuiProduisent(idProduit);
  const nom = nomProduit(etatJeu, idProduit); // nom de la version actuelle

  if (recettes.length === 0) {
    li.innerHTML = "<strong>" + nom + "</strong> — " + T.aucuneRecette;
    return li;
  }

  // On décrit la première recette qui fabrique ce produit.
  const idRecette = recettes[0];
  const recette = DONNEES.recettes[idRecette];
  const nomsBatiments = batimentsAvecRecette(idRecette).map(function (id) {
    return DONNEES.batiments[id].nom;
  });
  const estExtrait = Object.keys(recette.entrees).length === 0;

  li.innerHTML = "<strong>" + nom + "</strong> — " +
    (estExtrait ? T.extraitPar : T.fabriquePar) + " " + nomsBatiments.join(" / ") +
    ' <span class="detail-recette">: ' + decrireRecette(idRecette) + "</span>";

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

// À chaque tick, pour le bâtiment sélectionné : sa vitesse (avec le
// détail des voisins) et « Progression : 1 / 2 ».
function mettreAJourProgression() {
  const zone = document.getElementById("info-progression");
  if (!zone || !selection || selection.genre !== "case") return;

  const caseGrille = lireCase(etatJeu, selection.x, selection.y);
  if (!caseGrille || !caseGrille.recette) return;

  if (caseGrille.enAttente) {
    zone.textContent = T.enAttente;
  } else {
    const duree = DONNEES.recettes[caseGrille.recette].dureeTicks;
    zone.textContent = T.progression + " : " + formaterNombre(caseGrille.progression) + " / " + duree;
  }

  // Vitesse : un titre, puis une ligne par voisin qui l'influence.
  const detail = detailVitesse(etatJeu, selection.x, selection.y, caseGrille.batiment);
  let html = '<p><strong>' + T.vitesse + " : " +
    '<span class="' + classeVitesse(detail.vitesse) + '">' + formaterPourcent(detail.vitesse) +
    "</span></strong></p>";
  if (detail.effets.length === 0) {
    html += "<p>" + T.aucunEffet + "</p>";
  }
  for (const effet of detail.effets) {
    const texte = remplir(effet.valeur > 0 ? T.effetBonus : T.effetPollution, {
      n: Math.round(Math.abs(effet.valeur) * 100),
      nom: DONNEES.batiments[effet.batiment].nom
    });
    html += '<p class="' + (effet.valeur > 0 ? "effet-bonus" : "effet-pollution") + '">' + texte + "</p>";
  }
  document.getElementById("info-vitesse").innerHTML = html;
}
