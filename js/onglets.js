// =====================================================================
// onglets.js : la disposition des petits écrans (1150 px de large ou moins).
// ---------------------------------------------------------------------
// Sur un petit écran, la maquette prend la page, et une barre d'onglets
// fixe en bas ouvre un « tiroir » qui monte du bas, par-dessus le jeu :
//   🏗 Construire (le dock), 💰 Vendre (le menu Vente),
//   📣 Communication (les achats), 🔎 Détails (le panneau Détails).
// Retoucher l'onglet ouvert referme le tiroir. Le tiroir ouvert est noté
// sur la page (body data-onglet="vendre"…) : tout le reste est dans
// style.css (partie « Petits écrans »). Sur un grand écran, la barre est
// cachée et cette note ne change rien.
// Aussi : le bouton ⚙ de la barre du haut, qui sur téléphone ouvre le
// menu des réglages (son, animations, langue).
// =====================================================================

// Les onglets, dans l'ordre de la barre : id, icône, texte, et le
// panneau de la page qu'ouvre l'onglet (pour aria-controls).
const ONGLETS = [
  { id: "construire", icone: "🏗️", texte: "ongletConstruire", panneau: "dock" },
  { id: "vendre", icone: "💰", texte: "ongletVendre", panneau: "vente" },
  { id: "communication", icone: "📣", texte: "ongletCommunication", panneau: "dock" },
  { id: "details", icone: "🔎", texte: "ongletDetails", panneau: "details" }
];

// Vrai sur un petit écran (même seuil que style.css).
const ecranEtroit = window.matchMedia("(max-width: 1150px)");

// Construit la barre d'onglets et le bouton ⚙ (une fois, au démarrage).
function construireOnglets() {
  const barre = document.getElementById("onglets");
  barre.setAttribute("aria-label", T.onglets);
  barre.innerHTML = "";
  for (const onglet of ONGLETS) {
    const bouton = document.createElement("button");
    bouton.id = "onglet-" + onglet.id;
    bouton.setAttribute("aria-controls", onglet.panneau);
    bouton.setAttribute("aria-expanded", "false");
    bouton.innerHTML = '<span class="icone-onglet" aria-hidden="true">' + onglet.icone + "</span>" +
      '<span class="texte-onglet">' + T[onglet.texte] + "</span>";
    bouton.onclick = function () {
      // L'onglet déjà ouvert se referme.
      ouvrirOnglet(document.body.dataset.onglet === onglet.id ? "" : onglet.id);
    };
    barre.appendChild(bouton);
  }
  // La pastille « achats à ta portée », sur l'onglet Communication.
  document.getElementById("onglet-communication").insertAdjacentHTML("beforeend",
    '<span class="compte" id="compte-onglet" aria-hidden="true" hidden></span>');

  // Au départ, le tiroir Construire est ouvert : c'est la première chose à faire.
  ouvrirOnglet("construire");

  // La hauteur du tiroir ouvert, pour Benji et les messages, qui se
  // posent juste au-dessus (style.css, --hauteur-tiroir).
  if (window.ResizeObserver) {
    const observateur = new ResizeObserver(mesurerTiroir);
    for (const id of ["dock", "vente", "details"]) observateur.observe(document.getElementById(id));
  }
  ecranEtroit.addEventListener("change", mesurerTiroir);

  // Le bouton ⚙ : ouvre ou ferme le menu des réglages (téléphone).
  const reglages = document.getElementById("bouton-reglages");
  reglages.textContent = "⚙️";
  reglages.setAttribute("aria-label", T.reglages);
  reglages.setAttribute("aria-controls", "reglages");
  reglages.setAttribute("aria-expanded", "false");
  reglages.onclick = function () { ouvrirReglages(!document.getElementById("hud").classList.contains("reglages-ouverts")); };
  // Un clic ailleurs referme le menu, comme le focus clavier qui en sort.
  function dehors(element) {
    return !element || !element.closest || !element.closest("#reglages, #bouton-reglages");
  }
  document.addEventListener("pointerdown", function (evenement) {
    if (dehors(evenement.target)) ouvrirReglages(false);
  });
  document.addEventListener("focusin", function (evenement) {
    if (dehors(evenement.target)) ouvrirReglages(false);
  });
  // Échap le referme aussi ; le focus revient sur ⚙ s'il était dans le menu.
  document.addEventListener("keydown", function (evenement) {
    if (evenement.key !== "Escape" || !document.getElementById("hud").classList.contains("reglages-ouverts")) return;
    const focusDedans = !dehors(document.activeElement);
    evenement.preventDefault(); // un seul effet : pas le tiroir en plus (interface.js)
    ouvrirReglages(false);
    if (focusDedans) reglages.focus();
  });
}

function ouvrirReglages(ouvert) {
  document.getElementById("hud").classList.toggle("reglages-ouverts", ouvert);
  document.getElementById("bouton-reglages").setAttribute("aria-expanded", String(ouvert));
}

// Ouvre le tiroir d'un onglet ("" : tout fermer).
function ouvrirOnglet(id) {
  if (id) document.body.dataset.onglet = id;
  else delete document.body.dataset.onglet;
  // Le tiroir Détails est fermé : toucher de nouveau le même bâtiment
  // (ou le même produit) devra le rouvrir (suivreSelectionOnglets).
  if (id !== "details") selectionVue = null;
  for (const onglet of ONGLETS) {
    const bouton = document.getElementById("onglet-" + onglet.id);
    bouton.setAttribute("aria-expanded", String(onglet.id === id));
    bouton.classList.toggle("actif", onglet.id === id);
  }
  mesurerTiroir();
}

// Note la hauteur du tiroir ouvert dans --hauteur-tiroir (0 si aucun,
// ou sur un grand écran).
function mesurerTiroir() {
  let hauteur = 0;
  const onglet = ONGLETS.find(function (o) { return o.id === document.body.dataset.onglet; });
  if (ecranEtroit.matches && onglet) hauteur = document.getElementById(onglet.panneau).offsetHeight;
  document.body.style.setProperty("--hauteur-tiroir", hauteur + "px");
}

// À chaque tick : la pastille de l'onglet Communication recopie celle du
// titre « Communication » (panneaux.js, mettreAJourCommunication).
function mettreAJourOnglets() {
  const source = document.getElementById("compte-communication");
  const pastille = document.getElementById("compte-onglet");
  if (!pastille) return;
  const cachee = !source || source.hidden;
  if (pastille.hidden !== cachee) pastille.hidden = cachee;
  if (source && pastille.textContent !== source.textContent) pastille.textContent = source.textContent;
  // (Le nom de l'onglet, lu par les lecteurs d'écran, dit le nombre.)
  const bouton = document.getElementById("onglet-communication");
  const nom = T.ongletCommunication + (cachee ? "" : " (" + remplir(T.achatsPayables, { n: source.textContent }) + ")");
  if (bouton.getAttribute("aria-label") !== nom) bouton.setAttribute("aria-label", nom);
}

// Échap, sans outil en main (interface.js) : referme le tiroir ouvert, et
// le focus revient sur son onglet s'il était dedans.
function fermerTiroirAEchap() {
  const id = document.body.dataset.onglet;
  if (!ecranEtroit.matches || !id) return;
  const onglet = ONGLETS.find(function (o) { return o.id === id; });
  const dedans = document.getElementById(onglet.panneau).contains(document.activeElement);
  ouvrirOnglet("");
  if (dedans) document.getElementById("onglet-" + id).focus();
}

// « Déplacer » dans Détails (panneaux.js) : sur un petit écran, le tiroir
// se ferme pour laisser voir la grille où poser le bâtiment.
function fermerTiroirPourGrille() {
  if (ecranEtroit.matches) ouvrirOnglet("");
}

// Le bâtiment choisi vient d'être déplacé (grille.js) : la sélection le
// suit, mais le tiroir Détails ne s'ouvre pas pour autant (au prochain
// afficherDetails). Le toucher ensuite ouvrira bien le tiroir.
let sansOuvrir = false;
function suivreSelectionSansOuvrir() {
  sansOuvrir = true;
}

// Le joueur vient de choisir un bâtiment ou un produit (panneaux.js,
// afficherDetails) : sur un petit écran, le tiroir Détails s'ouvre pour
// le montrer. Pas pendant qu'il tient un outil (il construit).
let selectionVue = null;
function suivreSelectionOnglets() {
  const cle = selection ? JSON.stringify(selection) : null;
  if (sansOuvrir) {
    sansOuvrir = false;
    // Tiroir fermé : comme après l'avoir refermé (ouvrirOnglet), toucher
    // ce bâtiment l'ouvrira.
    selectionVue = document.body.dataset.onglet === "details" ? cle : null;
    return;
  }
  if (cle === selectionVue) return;
  selectionVue = cle;
  if (cle && ecranEtroit.matches && outilChoisi === null && document.body.dataset.onglet !== "details") {
    ouvrirOnglet("details");
  }
}
