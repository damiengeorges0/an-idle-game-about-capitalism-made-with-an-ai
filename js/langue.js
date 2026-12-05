// =====================================================================
// langue.js : choisit la langue du jeu (français ou anglais).
// ---------------------------------------------------------------------
// Chargé juste après data.js et anglais.js, AVANT tous les autres
// fichiers : il remplace les textes français de DONNEES par les textes
// anglais si besoin, et le reste du jeu n'y voit que du feu.
//
// La langue choisie :
// 1. celle que le joueur a choisie avec le bouton FR / EN (rangée dans
//    ses réglages, voir effets.js) ;
// 2. sinon, celle du navigateur : français si le navigateur est en
//    français, anglais sinon.
// =====================================================================

// "fr" ou "en". (Les réglages sont relus ici directement : effets.js,
// qui sait les lire, n'est pas encore chargé.)
const LANGUE = choisirLangue();

function choisirLangue() {
  try {
    const reglages = JSON.parse(localStorage.getItem(DONNEES.partie.cleReglages));
    if (reglages && (reglages.langue === "fr" || reglages.langue === "en")) return reglages.langue;
  } catch (erreur) {
    // Stockage bloqué ou illisible : on suit le navigateur.
  }
  const langues = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
  return String(langues[0]).toLowerCase().indexOf("fr") === 0 ? "fr" : "en";
}

// Copie les textes de "traduction" par-dessus ceux de "cible", à la même
// place. Seuls les textes changent : les nombres, les prix, les id…
// restent ceux de data.js.
// - un objet : on descend dedans ;
// - une liste d'objets (paliers, bilanFin…) : élément par élément, dans
//   le même ordre ({} pour un élément qui n'a rien à traduire) ;
// - un texte ou une liste de textes (blagues, brèves…) : remplacé en
//   entier (la liste anglaise peut avoir une autre longueur).
function fusionnerTraduction(cible, traduction, chemin) {
  for (const cle in traduction) {
    const valeur = traduction[cle];
    const ici = chemin + "." + cle;
    if (!(cle in cible)) {
      console.warn("Traduction : « " + ici + " » n'existe pas dans data.js."); // faute de frappe ?
      continue;
    }
    const listeDObjets = Array.isArray(valeur) && valeur.length > 0 &&
      valeur[0] !== null && typeof valeur[0] === "object" && !Array.isArray(valeur[0]);
    if (listeDObjets) {
      valeur.forEach(function (element, i) {
        if (cible[cle][i]) fusionnerTraduction(cible[cle][i], element, ici + "[" + i + "]");
      });
    } else if (valeur !== null && typeof valeur === "object" && !Array.isArray(valeur)) {
      fusionnerTraduction(cible[cle], valeur, ici);
    } else {
      cible[cle] = valeur;
    }
  }
}

if (LANGUE === "en") fusionnerTraduction(DONNEES, DONNEES_EN, "DONNEES");
document.documentElement.lang = LANGUE; // pour les lecteurs d'écran et la césure
