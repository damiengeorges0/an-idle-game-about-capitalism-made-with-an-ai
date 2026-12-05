// =====================================================================
// main.js : démarrage du jeu, boucle principale et sauvegarde.
// =====================================================================

// Variables du fichier, déclarées EN PREMIER : les fonctions plus bas
// les utilisent dès le démarrage (une variable « let » utilisée avant
// sa ligne de déclaration provoque une erreur).
let absence = null;             // bilan cumulé pendant que l'onglet est caché (voir plus bas)
let sauvegardeBloquee = false;  // le navigateur refuse la sauvegarde
let autreOngletActif = false;   // le jeu a été ouvert dans un autre onglet
let partieRemplacee = false;    // « Nouvelle planète » : ne plus sauvegarder l'ancienne partie

// Mode admin : la page a été ouverte avec « ?admin » à la fin de
// l'adresse. On joue alors dans un bac à sable (voir admin.js et
// sauvegarde.js) : la vraie partie et le record ne sont jamais touchés.
const modeAdmin = new URLSearchParams(location.search).has("admin");

// 1. On reprend la partie sauvegardée, ou on en crée une neuve.
const chargement = modeAdmin ? chargerPartieAdmin() : chargerPartie();
const etat = chargement.etat || creerEtatInitial();

// 2. Gains hors ligne : on joue d'un coup tout le temps écoulé depuis
//    la dernière visite (plafonné, voir DONNEES.partie.absenceMaxMs).
//    On note le palier d'avant, pour annoncer ceux débloqués entre-temps.
const palierAvantAbsence = etat.palier;
const dejaTerminee = etat.terminee; // partie finie lors d'une visite précédente
const bilanDepart = rattraperTemps(etat, Date.now(), estUneAbsence());

// 3. On construit la page, puis on prévient le joueur si besoin.
initialiserInterface(etat, palierAvantAbsence);

if (chargement.statut === "illisible") {
  afficherAide(T.sauvegardeIllisible);
}
if (etat.terminee) {
  // Partie finie : l'écran de fin remplace le bilan. Si elle vient de
  // finir pendant le rattrapage d'une vraie absence (pas un simple
  // rechargement de la page), c'est arrivé « pendant l'absence ».
  terminerPartie(!dejaTerminee && bilanDepart.dureeMs >= DONNEES.partie.absenceMinBilanMs);
} else {
  montrerBilanSiAbsenceLongue(bilanDepart);
}


// ---------------------------------------------------------------------
// Fin de partie
// ---------------------------------------------------------------------

// Compare le score au record (une seule fois par partie, même si la
// page est rechargée), sauvegarde tout de suite, puis affiche l'écran
// de fin. "pendantAbsence" est retenu dans l'état : après un
// rechargement, l'écran de fin le dit encore.
function terminerPartie(pendantAbsence) {
  if (!etat.finEnregistree) {
    etat.ancienRecord = lireRecord();
    if (etat.fortune > etat.ancienRecord && !modeAdmin) enregistrerRecord(etat.fortune);
    etat.finEnregistree = true;
    etat.finPendantAbsence = pendantAbsence;
    enregistrer(); // tout de suite : un plantage ne doit pas fausser le record affiché
    if (!pendantAbsence) jouerSon("fin"); // sons.js
  }
  afficherFin(etat.finPendantAbsence, nouvellePlanete);
}

// « Nouvelle planète » : on enregistre une partie neuve à la place de
// l'ancienne, puis on recharge la page, qui repart de zéro. Le record,
// rangé à part, est conservé.
function nouvellePlanete() {
  partieRemplacee = true; // l'ancienne partie ne doit plus être sauvegardée

  // Mode admin : on repart d'une partie neuve dans le bac à sable.
  if (modeAdmin) {
    sauvegarderPartieAdmin(creerEtatInitial());
    location.reload();
    return;
  }

  // Un autre onglet a peut-être déjà lancé une nouvelle planète : on ne
  // l'écrase pas, on recharge simplement pour la reprendre.
  const actuelle = chargerPartie().etat;
  if (actuelle && !actuelle.terminee) {
    location.reload();
    return;
  }

  if (!sauvegarderPartie(creerEtatInitial())) {
    effacerPartie(); // sinon, au rechargement, on retrouverait l'ancienne partie
  }
  location.reload();
}


// ---------------------------------------------------------------------
// Bilans d'absence
// ---------------------------------------------------------------------
// Un « bilan » est ce que renvoie rattraperTemps() :
// { dureeMs, ticks, plafonne, pause, argentGagne, pollutionAjoutee }.

// Le temps à rattraper est-il une absence (page fermée, ordinateur en
// veille) et pas un simple rechargement ? Même seuil que pour le bilan.
// (Une fonction déclarée avec « function » peut servir avant sa ligne.)
function estUneAbsence() {
  return Date.now() - etat.dernierTick >= DONNEES.partie.absenceMinBilanMs;
}

// Le bilan n'est montré que si l'absence a duré assez longtemps.
function montrerBilanSiAbsenceLongue(bilan) {
  if (bilan.dureeMs >= DONNEES.partie.absenceMinBilanMs) {
    afficherBilan(bilan);
  }
}

// Pendant que l'onglet est caché, le navigateur ne réveille la page que
// de temps en temps. On additionne ces petits rattrapages ici, et on
// montre un seul bilan quand le joueur revient sur l'onglet.
// absence (déclarée en haut du fichier) : null = l'onglet est visible.

function bilanVide() {
  return { dureeMs: 0, ticks: 0, plafonne: false, pause: false, argentGagne: 0, pollutionAjoutee: 0 };
}

function ajouterAuBilan(total, bilan) {
  total.dureeMs += bilan.dureeMs;
  total.ticks += bilan.ticks;
  total.argentGagne += bilan.argentGagne;
  total.pollutionAjoutee += bilan.pollutionAjoutee;
  total.plafonne = total.plafonne || bilan.plafonne;
  total.pause = total.pause || bilan.pause;
}


// ---------------------------------------------------------------------
// La boucle
// ---------------------------------------------------------------------
// Régulièrement, on joue les ticks écoulés depuis le dernier calcul.
// Pourquoi ne pas simplement jouer 1 tick à chaque appel ? Parce que le
// navigateur ralentit (voire endort) une page en arrière-plan : en
// comptant le temps réel, on ne perd rien. C'est le même calcul que pour
// les gains hors ligne.

function boucle() {
  if (etat.terminee) return; // partie finie : plus rien ne bouge

  const bilan = rattraperTemps(etat, Date.now(), absence !== null || estUneAbsence());
  if (bilan.ticks <= 0) return;

  // La partie vient de se terminer. Onglet caché ou longue mise en
  // veille : c'est arrivé « pendant l'absence ».
  if (etat.terminee) {
    mettreAJourAffichage();
    terminerPartie(absence !== null || bilan.dureeMs >= DONNEES.partie.absenceMinBilanMs);
    return;
  }

  if (absence) {
    ajouterAuBilan(absence, bilan); // onglet caché : bilan au retour
  } else {
    // Onglet visible mais ordinateur mis en veille longtemps : bilan tout de suite.
    montrerBilanSiAbsenceLongue(bilan);
  }

  mettreAJourAffichage();
  // Une offre de rachat ? Pas onglet caché : le joueur la verra au
  // prochain tour, après son bilan d'absence.
  if (!absence) verifierOffreRachat(); // interface.js
  // Un événement (grève, scandale…) ? Jamais onglet caché non plus.
  if (!absence) verifierEvenement(); // interface.js
}

// On vérifie 4 fois par tick : le décalage entre deux ticks reste faible.
setInterval(boucle, DONNEES.partie.dureeTickMs / 4);

// Le joueur quitte l'onglet ou y revient.
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "hidden") {
    enregistrer();
    absence = bilanVide();
  } else {
    boucle(); // on rattrape tout de suite le temps passé ailleurs
    const total = absence;
    absence = null;
    if (total && !etat.terminee) montrerBilanSiAbsenceLongue(total);
  }
});

// Page ouverte dans un onglet déjà caché (onglet restauré en arrière-plan) :
// le joueur n'est pas là, c'est une absence dès le départ.
if (document.visibilityState === "hidden") absence = bilanVide();


// ---------------------------------------------------------------------
// Sauvegarde
// ---------------------------------------------------------------------

// (sauvegardeBloquee, autreOngletActif et partieRemplacee sont
// déclarées en haut du fichier.)

// Si le jeu est ouvert dans deux onglets, chacun écraserait la sauvegarde
// de l'autre. Le navigateur prévient un onglet quand un AUTRE onglet
// modifie la sauvegarde : dans ce cas, celui-ci arrête de sauvegarder
// et laisse la main au plus récent.
window.addEventListener("storage", function (evenement) {
  // (En mode admin, la vraie partie peut bien changer ailleurs : le bac
  // à sable ne l'écrase jamais.)
  if (evenement.key === DONNEES.partie.cleSauvegarde && !modeAdmin) {
    autreOngletActif = true;
    afficherAide(T.autreOnglet, true); // reste affiché
  }
});

// Sauvegarde, et prévient le joueur (une seule fois) si c'est impossible.
function enregistrer() {
  if (autreOngletActif || partieRemplacee) return;
  if (modeAdmin) {
    sauvegarderPartieAdmin(etat); // le bac à sable, jamais la vraie partie
    return;
  }

  if (!sauvegarderPartie(etat) && !sauvegardeBloquee) {
    sauvegardeBloquee = true;
    afficherAide(T.sauvegardeImpossible, true); // reste affiché
  }
}

// On sauvegarde tout de suite (le rattrapage a changé l'état)…
enregistrer();

// …puis régulièrement…
setInterval(enregistrer, DONNEES.partie.intervalleSauvegardeMs);

// …et quand le joueur ferme la page. (Le changement d'onglet est géré
// plus haut, avec les bilans d'absence.)
window.addEventListener("pagehide", enregistrer);
