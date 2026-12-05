// =====================================================================
// fin.js : l'écran de fin de partie (pollution à 100 %, rachat ou Mars).
// ---------------------------------------------------------------------
// Il prend la forme de la une d'une édition spéciale de « Trickle Down
// News » : un gros titre, la courbe de la partie (fortune et pollution,
// tirées de etatJeu.historique), le bilan en chiffres avec une note
// ironique par ligne, le record, et deux boutons : copier son bilan
// (pour le partager) et recommencer sur une nouvelle planète.
// Textes : T.fin… et DONNEES.bilanFin (data.js).
// =====================================================================

// Affiche l'écran de fin. "pendantAbsence" : la fin est arrivée pendant
// que le joueur n'était pas là. "siNouvellePlanete" : ce que fait le
// bouton « Nouvelle planète » (main.js).
function afficherFin(pendantAbsence, siNouvellePlanete) {
  annulerGeste(); // grille.js : un glisser en cours est abandonné

  // Les autres fenêtres (confirmation, bilan, rapport) n'ont plus de sens.
  for (const id of ["confirmation", "bilan", "rapport"]) {
    const autre = document.getElementById(id);
    if (autre.open) autre.close();
  }

  const chiffres = chiffresDeFin();

  // L'en-tête du journal et le gros titre.
  document.getElementById("fin-journal").textContent = T.finJournal;
  document.getElementById("fin-edition").textContent = remplir(T.finEdition, {
    date: new Date().toLocaleDateString(T.locale, { day: "numeric", month: "long", year: "numeric" })
  });
  // La une : selon la fin, et pour la pollution, selon la partie.
  const une = T.fins[choisirUne(chiffres)];
  document.getElementById("fin-titre").textContent = remplir(une.titre, chiffres);
  document.getElementById("fin-texte").textContent = remplir(une.texte, chiffres) +
    (pendantAbsence ? " " + T.finAbsence : "");

  dessinerCourbe(chiffres);
  remplirBilan(chiffres);

  // Record : battu (ou premier), sinon on rappelle le meilleur score.
  let record;
  if (etatJeu.fortune > etatJeu.ancienRecord) {
    record = etatJeu.ancienRecord > 0
      ? remplir(T.finNouveauRecord, { montant: etatJeu.ancienRecord })
      : T.finPremierRecord;
  } else {
    record = remplir(T.finRecord, { montant: etatJeu.ancienRecord });
  }
  document.getElementById("fin-record").textContent = record;
  document.getElementById("fin-annexe").textContent = chiffres.maquille ? T.finAnnexe : "";
  document.querySelector("#fin-message em").textContent = remplir(une.message, chiffres);

  // Les boutons.
  const copier = document.getElementById("fin-copier");
  copier.textContent = T.finCopier;
  copier.onclick = function () { copierBilan(chiffres, une); };
  document.getElementById("fin-partage").hidden = true;

  const nouvelle = document.getElementById("fin-nouvelle");
  nouvelle.textContent = T.nouvellePlanete;
  nouvelle.onclick = siNouvellePlanete;

  // Échap ne doit pas fermer cette fenêtre : la seule issue est une
  // nouvelle planète. On l'empêche, et comme certains navigateurs la
  // ferment quand même (2e appui sur Échap), on la rouvre aussitôt.
  const fenetre = document.getElementById("fin");
  fenetre.oncancel = function (evenement) { evenement.preventDefault(); };
  fenetre.onclose = function () { fenetre.showModal(); };
  if (!fenetre.open) fenetre.showModal();
  fenetre.scrollTop = 0; // le haut de la une, même si la fenêtre était déjà ouverte
}

// Quelle une (textes.fins) pour cette partie : "rachat" ou "mars", ou pour la
// pollution, selon la façon de jouer : "rapide" (partie courte), sinon
// "maquillee" (beaucoup de Communication), sinon "riche" (grosse
// fortune), sinon la une normale, "pollution".
function choisirUne(chiffres) {
  const partie = DONNEES.partie;
  if (etatJeu.fin === "rachat" || etatJeu.fin === "mars") return etatJeu.fin;
  if (etatJeu.ticksJoues * partie.dureeTickMs < partie.uneRapideMinutes * 60000) return "rapide";
  if (chiffres.achats >= partie.uneMaquilleeAchats) return "maquillee";
  if (etatJeu.fortune >= partie.uneRicheFortune) return "riche";
  return "pollution";
}

// Tous les chiffres du bilan, déjà mis en forme (textes) quand il le faut.
function chiffresDeFin() {
  const pollution = etatJeu.pollution / DONNEES.partie.pollutionMax * 100; // en %
  const taille = etatJeu.grille.length;

  // Les arbres autour de la maquette (même calcul que monde.js).
  let arbresVivants = 0;
  let plastique = 0;
  for (let i = 0; i < taille; i++) {
    const image = imageArbre(i, pollution); // monde.js
    if (image === DONNEES.monde.arbrePlastique) plastique++;
    else if (["sain", "jauni", "sec"].indexOf(image) !== -1) arbresVivants++;
  }

  // L'argent dépensé en Communication (greenwashing).
  let communication = 0;
  let achats = 0;
  for (const idAchat in DONNEES.greenwashing) {
    if (etatJeu.greenwashing[idAchat] === true) {
      communication += DONNEES.greenwashing[idAchat].prix;
      achats++;
    }
  }

  const affichee = pollutionAffichee(etatJeu); // moteur.js
  return {
    entreprise: T.entreprise,
    fortune: Math.floor(etatJeu.fortune),
    prixRachat: etatJeu.prixRachat,
    bonusMars: Math.floor(etatJeu.bonusMars),
    duree: formaterDuree(etatJeu.ticksJoues * DONNEES.partie.dureeTickMs),
    vendus: etatJeu.produitsVendus,
    batiments: etatJeu.batimentsConstruits,
    communication: communication,
    dons: Math.floor(etatJeu.fortune * tauxDons(etatJeu)), // moteur.js
    tauxDons: remplir(T.pourcent, { n: tauxDons(etatJeu) * 100 }), // « 0,01 % »
    arbres: taille,
    arbresVivants: arbresVivants,
    plastique: plastique,
    oiseaux: DONNEES.monde.oiseaux[etatPourPollution(pollution, 0)], // monde.js
    pollutionReelle: formaterPollution(etatJeu.pollution),
    pollutionAffichee: affichee.masquee ? T.jaugeMasquee : formaterPollution(affichee.valeur),
    monnaie: T.monnaie,
    // Pas des mots à remplacer : servent à choisir les notes et la une.
    maquille: achats > 0,
    achats: achats
  };
}

// Le bilan : une ligne par statistique (libellé, valeur, note ironique).
function remplirBilan(chiffres) {
  document.getElementById("fin-bilan-titre").textContent = T.finBilanTitre;
  const liste = document.getElementById("fin-stats");
  liste.innerHTML = "";
  for (const ligne of DONNEES.bilanFin) {
    let note = ligne.note;
    if (ligne.noteSiPlastique && chiffres.plastique > 0) note = ligne.noteSiPlastique;
    if (ligne.noteSiMaquille && chiffres.maquille) note = ligne.noteSiMaquille;

    const bloc = document.createElement("div");
    const libelle = document.createElement("dt");
    libelle.textContent = ligne.libelle;
    const valeur = document.createElement("dd");
    valeur.className = "valeur";
    valeur.textContent = remplir(ligne.valeur, chiffres);
    const remarque = document.createElement("dd");
    remarque.className = "note";
    remarque.textContent = remplir(note, chiffres);
    bloc.append(libelle, valeur, remarque);
    liste.appendChild(bloc);
  }
}


// ---------------------------------------------------------------------
// La courbe de la partie
// ---------------------------------------------------------------------

// Dessine deux courbes en SVG : la fortune (rapportée à la fortune
// finale) et la pollution (rapportée à la jauge pleine). Sans au moins
// deux points (partie commencée avant l'historique), pas de courbe.
function dessinerCourbe(chiffres) {
  const figure = document.getElementById("fin-figure");
  const points = [[0, 0, 0]].concat(etatJeu.historique);
  if (points.length < 3) {
    figure.hidden = true;
    return;
  }
  figure.hidden = false;

  const largeur = 520;
  const hauteur = 170;
  const marge = 8;
  const dernierTick = points[points.length - 1][0] || 1;
  const fortuneMax = Math.max(1, ...points.map(function (p) { return p[1]; }));
  // (Avec le lobbying, la pollution a pu dépasser pollutionMax.)
  const pollutionMax = Math.max(DONNEES.partie.pollutionMax, ...points.map(function (p) { return p[2]; }));

  // Coordonnées d'un point : le temps de gauche à droite, la valeur de
  // bas en haut (0 en bas, le maximum en haut).
  function trace(indice, maximum) {
    return points.map(function (p) {
      const x = marge + p[0] / dernierTick * (largeur - 2 * marge);
      const y = hauteur - marge - Math.min(1, p[indice] / maximum) * (hauteur - 2 * marge);
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
  }
  const fortune = trace(1, fortuneMax);
  const pollution = trace(2, pollutionMax);
  const bas = hauteur - marge;

  // La surface sous la pollution est remplie (une tache brune qui grandit).
  document.getElementById("fin-courbe").innerHTML =
    '<svg viewBox="0 0 ' + largeur + " " + hauteur + '" role="img" aria-label="' +
      echapper(remplir(T.finCourbeDescription, chiffres)) + '">' +
      '<line class="axe" x1="' + marge + '" y1="' + bas + '" x2="' + (largeur - marge) + '" y2="' + bas + '"/>' +
      '<polygon class="aire-pollution" points="' + marge + "," + bas + " " + pollution + " " + (largeur - marge) + "," + bas + '"/>' +
      '<polyline class="courbe-pollution" points="' + pollution + '"/>' +
      '<polyline class="courbe-fortune" points="' + fortune + '"/>' +
    "</svg>";

  document.getElementById("fin-legende").innerHTML =
    '<span class="cle-fortune">' + echapper(T.finCourbeFortune) + "</span>" +
    '<span class="cle-pollution">' + echapper(T.finCourbePollution) + "</span>" +
    "<span>" + echapper(T.finLegende) + "</span>";
  document.getElementById("fin-axe").innerHTML =
    "<span>" + echapper(T.finCourbeDebut) + "</span><span>" + echapper(chiffres.duree) + "</span>";
}


// ---------------------------------------------------------------------
// Copier son bilan (pour le partager)
// ---------------------------------------------------------------------

// Met un court texte dans le presse-papiers. Rien n'est envoyé sur
// Internet. Si le navigateur refuse, on affiche le texte pour que le
// joueur le copie lui-même.
function copierBilan(chiffres, une) {
  const texte = remplir(remplir(une.partage, chiffres), { lien: DONNEES.partie.lienJeu });
  const bouton = document.getElementById("fin-copier");

  function reussi() {
    bouton.textContent = T.finCopie;
    setTimeout(function () { bouton.textContent = T.finCopier; }, 2500);
  }
  function rate() {
    const zone = document.getElementById("fin-partage");
    zone.hidden = false;
    zone.querySelector(".texte").textContent = texte;
    zone.querySelector(".aide").textContent = T.finCopieRatee;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(texte).then(reussi, rate);
  } else {
    rate();
  }
}
