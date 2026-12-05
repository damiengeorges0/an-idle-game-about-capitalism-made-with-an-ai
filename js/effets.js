// =====================================================================
// effets.js : les petites animations qui rendent le jeu vivant
// (« game feel »). Aucune règle du jeu ici : ces fonctions ne font que
// décorer ce qui vient de se passer.
//
// Principe : chaque évènement (construction, fabrication, vente…)
// déclenche quelques réactions courtes et exagérées, toutes ensemble.
// Les plus fortes (secousse) sont gardées pour les évènements rares.
// Si le joueur a demandé moins de mouvement dans son système, on garde
// seulement les changements utiles (pas de secousse, pas d'envol).
// =====================================================================

// Réglage des animations, choisi avec le bouton de la barre du haut :
// "auto" (on suit le réglage « moins d'animations » du système), "oui"
// ou "non". Gardé dans le navigateur, d'une partie à l'autre.
let reglageAnimations = lireReglageAnimations();

// Tous les réglages du joueur, rangés ensemble dans le navigateur :
// { animations: "auto", conseiller: "oui" }. Un objet vide si rien n'est
// enregistré, ou si le stockage est bloqué ou illisible.
function lireReglages() {
  try {
    const reglages = JSON.parse(localStorage.getItem(DONNEES.partie.cleReglages));
    return reglages !== null && typeof reglages === "object" ? reglages : {};
  } catch (erreur) {
    return {};
  }
}

// Change UN réglage en gardant les autres.
function ecrireReglage(cle, valeur) {
  const reglages = lireReglages();
  reglages[cle] = valeur;
  try {
    localStorage.setItem(DONNEES.partie.cleReglages, JSON.stringify(reglages));
  } catch (erreur) {
    // Stockage bloqué : le réglage vaut seulement jusqu'à la fermeture de la page.
  }
}

function lireReglageAnimations() {
  const reglages = lireReglages();
  return ["auto", "oui", "non"].indexOf(reglages.animations) !== -1 ? reglages.animations : "auto";
}

// Vrai si le système demande moins d'animations.
function systemeReduitAnimations() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Vrai s'il ne faut pas animer (réglage du joueur, sinon celui du système).
function mouvementReduit() {
  if (reglageAnimations === "oui") return false;
  if (reglageAnimations === "non") return true;
  return systemeReduitAnimations();
}

// Applique le réglage : la classe « sans-animation » sur la page coupe
// toutes les animations CSS (voir la fin de style.css), et le bouton
// affiche le réglage actuel.
function appliquerReglageAnimations() {
  document.body.classList.toggle("sans-animation", mouvementReduit());
  const bouton = document.getElementById("bouton-animations");
  let texte;
  if (reglageAnimations === "oui") texte = T.animationsOui;
  else if (reglageAnimations === "non") texte = T.animationsNon;
  else texte = remplir(T.animationsAuto, { etat: systemeReduitAnimations() ? T.animationsSysteme : T.animationsSystemeNon });
  bouton.textContent = T.iconeAnimations;
  bouton.setAttribute("aria-label", texte);
  bouton.classList.toggle("barre", mouvementReduit());
  definirInfobulle(bouton, function () { return "<strong>" + texte + "</strong><p class=\"aide\">" + T.aideAnimations + "</p>"; });
}

// Le bouton passe d'un réglage au suivant : auto → oui → non → auto.
function changerReglageAnimations() {
  const suivant = { auto: "oui", oui: "non", non: "auto" };
  reglageAnimations = suivant[reglageAnimations];
  ecrireReglage("animations", reglageAnimations);
  appliquerReglageAnimations();
}

// Installe le bouton (appelé une fois au démarrage, par interface.js).
function installerReglageAnimations() {
  document.getElementById("bouton-animations").onclick = changerReglageAnimations;
  // Le joueur change le réglage de son système pendant la partie.
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", appliquerReglageAnimations);
  appliquerReglageAnimations();
}

// Le bouton de langue (FR / EN), à côté de celui des animations. Il
// affiche l'AUTRE langue ; un clic l'enregistre dans les réglages et
// recharge la page dans cette langue (langue.js), la partie continue.
function installerReglageLangue() {
  const bouton = document.getElementById("bouton-langue");
  bouton.textContent = T.boutonLangue;
  bouton.setAttribute("aria-label", T.aideLangue);
  bouton.lang = LANGUE === "fr" ? "en" : "fr"; // le texte du bouton est dans l'autre langue
  definirInfobulle(bouton, function () { return "<strong>" + T.aideLangue + "</strong>"; });
  bouton.onclick = function () {
    ecrireReglage("langue", LANGUE === "fr" ? "en" : "fr");
    enregistrer(); // main.js : la partie est sauvegardée avant de recharger
    location.reload();
  };
}

// Relance une animation CSS, même si l'élément l'a déjà jouée.
// (Retirer puis remettre la classe ne suffit pas : il faut forcer le
// navigateur à recalculer la page entre les deux, d'où offsetWidth.)
function rejouerAnimation(element, classe) {
  element.classList.remove(classe);
  void element.offsetWidth;
  element.classList.add(classe);
}

// Ajoute un élément qui se retire tout seul à la fin de son animation.
// Renvoie l'élément (pour régler sa position).
function elementEphemere(parent, classe, contenu) {
  const element = document.createElement("span");
  element.className = classe;
  element.textContent = contenu || "";
  element.setAttribute("aria-hidden", "true");
  parent.appendChild(element);
  element.addEventListener("animationend", function () { element.remove(); });
  // Sécurité : si l'animation ne se joue pas (onglet caché…), on le retire quand même.
  setTimeout(function () { element.remove(); }, 4000);
  return element;
}


// ---------------------------------------------------------------------
// Compteurs qui défilent (argent, fortune)
// ---------------------------------------------------------------------
// Au lieu de sauter de 1 200 à 1 340, le nombre défile en une demi-seconde,
// vite au début puis de plus en plus lentement.

function animerNombre(element, cible, formater) {
  const depart = (typeof element.valeurAffichee === "number") ? element.valeurAffichee : cible;
  if (element.animation) cancelAnimationFrame(element.animation);

  if (depart === cible || mouvementReduit()) {
    element.valeurAffichee = cible;
    element.textContent = formater(cible);
    return;
  }

  const duree = 500; // ms
  const debut = performance.now();
  function etape(maintenant) {
    const t = Math.min(1, (maintenant - debut) / duree);
    const adouci = 1 - Math.pow(1 - t, 3); // départ rapide, arrivée douce
    let valeur = depart + (cible - depart) * adouci;
    if (t === 1) valeur = cible; // on finit pile sur la vraie valeur
    element.valeurAffichee = valeur;
    element.textContent = formater(Math.round(valeur * 100) / 100);
    if (t < 1) element.animation = requestAnimationFrame(etape);
  }
  element.animation = requestAnimationFrame(etape);
}

// Un petit texte (« +12 $ ») qui s'envole depuis un élément puis disparaît.
function texteVolant(parent, texte, classe) {
  if (mouvementReduit()) return;
  elementEphemere(parent, "texte-volant " + (classe || ""), texte);
}


// ---------------------------------------------------------------------
// Secousse de la maquette
// ---------------------------------------------------------------------
// Méthode du « trauma » : chaque choc ajoute du trauma (de 0 à 1), qui
// redescend tout seul. La secousse vaut trauma², donc les petits chocs
// bougent à peine et les gros secouent vraiment. On additionne des
// sinus de fréquences différentes : un tremblement doux, jamais un
// grésillement. On ne bouge que la « caméra » (la scène), jamais la
// grille elle-même : les clics restent justes.

let trauma = 0;
let tempsSecousse = 0;
let secousseEnCours = false;

function secouer(quantite) {
  if (mouvementReduit()) return;
  trauma = Math.min(1, trauma + quantite);
  if (!secousseEnCours) {
    secousseEnCours = true;
    let avant = performance.now();
    requestAnimationFrame(function etape(maintenant) {
      const dt = (maintenant - avant) / 1000;
      avant = maintenant;
      trauma = Math.max(0, trauma - 1.5 * dt); // perd 1,5 par seconde
      tempsSecousse += dt * 30;
      const force = trauma * trauma;
      const scene = document.getElementById("scene");
      if (trauma === 0) {
        scene.style.translate = ""; // retour exact à la position de repos
        secousseEnCours = false;
        return;
      }
      scene.style.translate = (8 * force * Math.sin(tempsSecousse * 1.7)) + "px " +
        (5 * force * Math.sin(tempsSecousse * 2.3)) + "px";
      requestAnimationFrame(etape);
    });
  }
}
