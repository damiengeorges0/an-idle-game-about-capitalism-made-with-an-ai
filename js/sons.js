// =====================================================================
// sons.js : les bruitages et le ronronnement de l'usine.
// ---------------------------------------------------------------------
// Aucun fichier son : tout est fabriqué par le navigateur (Web Audio),
// avec des oscillateurs (des notes) et du bruit blanc filtré (des chocs,
// des souffles). Comme effets.js, ce fichier ne change aucune règle du
// jeu : il ne fait que sonoriser ce qui vient de se passer.
//
// - jouerSon("construire") joue un bruitage (la liste est dans RECETTES).
//   Les sons fréquents (la caisse, Benji…) ont un délai minimum entre
//   deux lectures, pour ne pas fatiguer l'oreille sur 45 minutes.
// - L'ambiance : un ronronnement d'usine très doux, qui s'épaissit avec
//   la VRAIE pollution (comme le ciel : le greenwashing ne la maquille pas).
// - Le bouton 🔊 de la barre du haut coupe tout. Réglage rangé avec les
//   autres (« son » : "oui" ou "non"), activé par défaut.
//
// Les navigateurs interdisent le son avant le premier geste du joueur :
// rien ne joue avant son premier clic ou sa première touche.
//
// Le circuit : chaque son → bruitages ou ambiance → volume général
// → limiteur (pour que plusieurs sons ensemble ne saturent jamais)
// → haut-parleurs.
// =====================================================================

let reglageSon = lireReglages().son === "non" ? "non" : "oui"; // effets.js

let contexte = null;   // le moteur audio du navigateur (créé au premier geste)
let volumeGeneral = null;
let busBruitages = null;
let busAmbiance = null;
let ambiance = null;   // { filtre, volume } du ronronnement
let bruitBlanc = null; // une seconde de bruit, réutilisée par tous les sons
const derniereLecture = {}; // nom du son → moment de sa dernière lecture (ms)
let dernierSon = 0;    // moment du dernier bruitage joué, quel qu'il soit

// Délai minimum entre deux lectures du même son (ms).
const DELAIS_SONS = { caisse: 8000, benji: 800, clic: 50, prixHaut: 50, prixBas: 50 };

// Volume général (de 0 à 1) : de la marge, pour que tout reste doux.
const VOLUME_GENERAL = 0.6;


// ---------------------------------------------------------------------
// Démarrage et réglage
// ---------------------------------------------------------------------

// Crée le moteur audio et son circuit. Appelée au premier geste du joueur.
function demarrerAudio() {
  if (reglageSon !== "oui") return;
  if (contexte) {
    // Créé mais mis en pause : par le navigateur, après le bouton 🔇, ou
    // « interrupted » sur iPhone (un appel, une autre appli qui joue).
    if (contexte.state !== "running" && !document.hidden) reprendreAudio();
    return;
  }
  const Moteur = window.AudioContext || window.webkitAudioContext;
  if (!Moteur) return; // navigateur sans Web Audio : le jeu reste muet

  contexte = new Moteur();
  const limiteur = contexte.createDynamicsCompressor();
  limiteur.threshold.value = -6;
  limiteur.ratio.value = 12;
  limiteur.attack.value = 0.003;
  limiteur.release.value = 0.25;
  limiteur.connect(contexte.destination);

  volumeGeneral = contexte.createGain();
  volumeGeneral.gain.value = VOLUME_GENERAL;
  volumeGeneral.connect(limiteur);

  busBruitages = contexte.createGain();
  busBruitages.connect(volumeGeneral);
  busAmbiance = contexte.createGain();
  busAmbiance.connect(volumeGeneral);

  // Une seconde de bruit blanc (des valeurs au hasard entre -1 et 1).
  bruitBlanc = contexte.createBuffer(1, contexte.sampleRate, contexte.sampleRate);
  const donnees = bruitBlanc.getChannelData(0);
  for (let i = 0; i < donnees.length; i++) donnees[i] = Math.random() * 2 - 1;

  demarrerAmbiance();
}

// Relance le moteur audio, puis remet l'ambiance au bon niveau (la
// partie a pu finir pendant la pause). resume() peut échouer sans geste
// du joueur : ce n'est pas grave, le prochain geste réessaiera.
function reprendreAudio() {
  const promesse = contexte.resume();
  if (promesse) promesse.then(mettreAJourSon, function () {});
}

// Le bouton passe de « activé » à « coupé » et inversement.
function changerReglageSon() {
  reglageSon = reglageSon === "oui" ? "non" : "oui";
  ecrireReglage("son", reglageSon); // effets.js
  if (reglageSon === "oui") {
    demarrerAudio(); // crée le moteur, ou le relance
  } else if (contexte) {
    contexte.suspend(); // plus rien ne joue, et le navigateur se repose
  }
  appliquerReglageSon();
}

// Le bouton affiche le réglage actuel (barré quand le son est coupé).
function appliquerReglageSon() {
  const bouton = document.getElementById("bouton-son");
  const texte = reglageSon === "oui" ? T.sonOui : T.sonNon;
  bouton.textContent = reglageSon === "oui" ? T.iconeSon : T.iconeSonCoupe;
  bouton.setAttribute("aria-label", texte);
  bouton.classList.toggle("barre", reglageSon !== "oui");
  definirInfobulle(bouton, function () { return "<strong>" + texte + "</strong><p class=\"aide\">" + T.aideSon + "</p>"; });
}

// Installe le bouton et les écouteurs (une fois, au démarrage : appelée
// par initialiserInterface).
function installerReglageSon() {
  document.getElementById("bouton-son").onclick = changerReglageSon;
  appliquerReglageSon();

  // Le premier geste du joueur débloque le son. (« click » en plus : sur
  // iPhone, un simple appui sur l'écran ne suffit pas toujours.)
  document.addEventListener("pointerdown", demarrerAudio, true);
  document.addEventListener("click", demarrerAudio, true);
  document.addEventListener("keydown", demarrerAudio, true);

  // Un petit clic pour chaque bouton, sauf si l'action a déjà son propre
  // son (il vient d'être joué : l'écouteur passe après celui du bouton).
  document.addEventListener("click", function (evenement) {
    if (!evenement.target.closest || !evenement.target.closest("button")) return;
    if (performance.now() - dernierSon < 80) return;
    jouerSon("clic");
  });

  // Onglet caché : silence (l'usine tourne toujours, mais sans bruit).
  document.addEventListener("visibilitychange", function () {
    if (!contexte || reglageSon !== "oui") return;
    if (document.hidden) contexte.suspend();
    else reprendreAudio();
  });
}


// ---------------------------------------------------------------------
// Jouer un son
// ---------------------------------------------------------------------

// Joue le bruitage "nom" (voir RECETTES). "texte" : la phrase de Benji.
function jouerSon(nom, texte) {
  if (!contexte || reglageSon !== "oui" || contexte.state !== "running") return;
  const maintenant = performance.now();
  const delai = DELAIS_SONS[nom] || 0;
  if (derniereLecture[nom] !== undefined && maintenant - derniereLecture[nom] < delai) return;
  derniereLecture[nom] = maintenant;
  dernierSon = maintenant;
  RECETTES[nom](contexte.currentTime + 0.01, texte);
}

// Un petit écart au hasard (± 4 %) : le même son répété ne sonne pas
// comme une machine.
function varier() {
  return 1 + (Math.random() - 0.5) * 0.08;
}

// Une note : un oscillateur qui attaque vite puis s'éteint en douceur.
// options : type ("sine", "triangle", "square", "sawtooth"), volume,
// glisse (la fréquence d'arrivée, pour une note qui monte ou descend).
function note(frequence, debut, duree, options) {
  const o = options || {};
  const oscillateur = contexte.createOscillator();
  oscillateur.type = o.type || "sine";
  oscillateur.frequency.setValueAtTime(frequence, debut);
  if (o.glisse) oscillateur.frequency.exponentialRampToValueAtTime(o.glisse, debut + duree);
  oscillateur.connect(enveloppe(debut, duree, o.volume || 0.2));
  oscillateur.start(debut);
  oscillateur.stop(debut + duree + 0.05);
}

// Un souffle ou un choc : du bruit blanc passé dans un filtre.
// options : volume, filtre ("lowpass", "bandpass", "highpass"),
// frequence du filtre, glisse (sa fréquence d'arrivée), q (sa finesse).
function bruit(debut, duree, options) {
  const o = options || {};
  const source = contexte.createBufferSource();
  source.buffer = bruitBlanc;
  source.loop = true;
  const filtre = contexte.createBiquadFilter();
  filtre.type = o.filtre || "bandpass";
  filtre.frequency.setValueAtTime(o.frequence || 1000, debut);
  if (o.glisse) filtre.frequency.exponentialRampToValueAtTime(o.glisse, debut + duree);
  filtre.Q.value = o.q || 1;
  source.connect(filtre);
  filtre.connect(enveloppe(debut, duree, o.volume || 0.2));
  source.start(debut);
  source.stop(debut + duree + 0.05);
}

// Le volume d'un son dans le temps : monte en 5 ms, puis s'éteint en
// douceur jusqu'à la fin. Renvoie l'entrée où brancher le son.
function enveloppe(debut, duree, volume) {
  const gain = contexte.createGain();
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.linearRampToValueAtTime(volume, debut + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  gain.connect(busBruitages);
  return gain;
}

// Une suite de notes (fréquences), espacées de "pas" secondes.
function arpege(frequences, debut, pas, duree, options) {
  frequences.forEach(function (frequence, i) {
    note(frequence, debut + i * pas, duree, options);
  });
}

// Les recettes : une fonction par bruitage. "t" : le moment où il commence.
const RECETTES = {
  // Un bâtiment posé : un « chtonk » (coup sourd + choc métallique).
  construire: function (t) {
    const v = varier();
    note(150 * v, t, 0.18, { volume: 0.35, glisse: 55 });
    bruit(t, 0.06, { volume: 0.18, frequence: 2500 * v });
    note(900 * v, t + 0.03, 0.05, { type: "square", volume: 0.05 });
  },
  // Un bâtiment démoli : un éboulement qui s'étouffe.
  demolir: function (t) {
    bruit(t, 0.45, { volume: 0.3, filtre: "lowpass", frequence: 1800, glisse: 200 });
    note(90 * varier(), t, 0.4, { volume: 0.4, glisse: 35 });
  },
  // Un bâtiment déplacé : un souffle, puis il se pose.
  deplacer: function (t) {
    bruit(t, 0.22, { volume: 0.18, frequence: 600, glisse: 2400, q: 2 });
    note(140 * varier(), t + 0.18, 0.15, { volume: 0.35, glisse: 60 });
  },
  // La grille agrandie : un coup sourd et deux notes qui montent.
  agrandir: function (t) {
    note(110, t, 0.25, { volume: 0.45, glisse: 50 });
    arpege([523, 784], t + 0.08, 0.1, 0.3, { type: "triangle", volume: 0.15 });
  },
  // Les prix : un petit « bip » qui monte ou qui descend.
  prixHaut: function (t) {
    arpege([880, 1175], t, 0.05, 0.07, { type: "square", volume: 0.06 });
  },
  prixBas: function (t) {
    arpege([1175, 880], t, 0.05, 0.07, { type: "square", volume: 0.06 });
  },
  // Un bouton : un tic à peine audible.
  clic: function (t) {
    note(1800 * varier(), t, 0.025, { type: "triangle", volume: 0.06 });
  },
  // Les ventes : le « ka-ching » d'une caisse enregistreuse.
  caisse: function (t) {
    bruit(t, 0.05, { volume: 0.15, filtre: "highpass", frequence: 3000 });
    note(2093, t + 0.05, 0.5, { type: "triangle", volume: 0.09 });
    note(2637, t + 0.09, 0.6, { volume: 0.07 });
  },
  // Un palier gagné : une petite fanfare.
  palier: function (t) {
    arpege([523, 659, 784], t, 0.09, 0.2, { type: "triangle", volume: 0.3 });
    note(1047, t + 0.27, 0.7, { type: "triangle", volume: 0.32 });
    note(523, t + 0.27, 0.7, { type: "square", volume: 0.06 });
  },
  // Un seuil de pollution franchi : une sirène grave, deux fois.
  pollution: function (t) {
    const oscillateur = contexte.createOscillator();
    oscillateur.type = "sawtooth";
    const f = oscillateur.frequency;
    f.setValueAtTime(330, t);
    f.linearRampToValueAtTime(494, t + 0.4);
    f.linearRampToValueAtTime(330, t + 0.8);
    f.linearRampToValueAtTime(494, t + 1.2);
    f.linearRampToValueAtTime(330, t + 1.6);
    const filtre = contexte.createBiquadFilter();
    filtre.type = "lowpass";
    filtre.frequency.value = 1200;
    oscillateur.connect(filtre);
    filtre.connect(enveloppe(t, 1.7, 0.3));
    oscillateur.start(t);
    oscillateur.stop(t + 1.75);
  },
  // Un achat de greenwashing : le carillon d'une publicité.
  greenwashing: function (t) {
    arpege([784, 659, 1047], t, 0.16, 0.6, { volume: 0.16 });
    arpege([1568, 1319, 2093], t, 0.16, 0.3, { volume: 0.03 });
  },
  // Une nouvelle version d'un produit : « ta-daa ».
  nouvelleVersion: function (t) {
    note(659, t, 0.1, { type: "triangle", volume: 0.16 });
    note(988, t + 0.1, 0.45, { type: "triangle", volume: 0.18 });
  },
  // La fin de la partie : un accord triomphant… qui se dégonfle.
  fin: function (t) {
    for (const frequence of [262, 330, 392, 523]) {
      const oscillateur = contexte.createOscillator();
      oscillateur.type = "triangle";
      oscillateur.frequency.setValueAtTime(frequence, t);
      oscillateur.frequency.setValueAtTime(frequence, t + 1.2);
      oscillateur.frequency.exponentialRampToValueAtTime(frequence * 0.7, t + 2.6);
      oscillateur.connect(enveloppe(t, 2.8, 0.16));
      oscillateur.start(t);
      oscillateur.stop(t + 2.85);
    }
  },
  // Benji parle : des petits « blablas » (une syllabe par douzaine de
  // lettres, entre 3 et 10).
  benji: function (t, texte) {
    const syllabes = Math.max(3, Math.min(10, Math.round(String(texte || "").length / 12)));
    for (let i = 0; i < syllabes; i++) {
      note(300 + Math.random() * 220, t + i * 0.075, 0.06, { type: "triangle", volume: 0.12 });
    }
  }
};


// ---------------------------------------------------------------------
// L'ambiance : le ronronnement de l'usine
// ---------------------------------------------------------------------
// Deux notes graves presque pareilles (elles « battent » un peu, comme un
// moteur) et un souffle, passés dans un filtre. Plus la planète est
// polluée, plus le filtre s'ouvre et plus c'est fort.

function demarrerAmbiance() {
  const filtre = contexte.createBiquadFilter();
  filtre.type = "lowpass";
  filtre.frequency.value = 180;
  filtre.Q.value = 0.7;
  const volume = contexte.createGain();
  volume.gain.value = 0;
  filtre.connect(volume);
  volume.connect(busAmbiance);

  for (const frequence of [55, 55.7]) {
    const moteur = contexte.createOscillator();
    moteur.type = "sawtooth";
    moteur.frequency.value = frequence;
    moteur.connect(filtre);
    moteur.start();
  }
  const souffle = contexte.createBufferSource();
  souffle.buffer = bruitBlanc;
  souffle.loop = true;
  const volumeSouffle = contexte.createGain();
  volumeSouffle.gain.value = 0.3;
  souffle.connect(volumeSouffle);
  volumeSouffle.connect(filtre);
  souffle.start();

  ambiance = { filtre: filtre, volume: volume };
  mettreAJourSon(); // le bon niveau tout de suite
}

// À chaque tick : le ronronnement suit la vraie pollution (de 0 à 1).
// Partie finie : il s'éteint. Son coupé ou onglet caché : on n'y touche
// pas (le temps audio est arrêté, les consignes s'empileraient sans être
// jouées) : reprendreAudio() remet le bon niveau à la reprise.
function mettreAJourSon() {
  if (!ambiance || contexte.state !== "running") return;
  const p = Math.min(1, etatJeu.pollution / DONNEES.partie.pollutionMax);
  const volume = etatJeu.terminee ? 0 : 0.03 + 0.09 * p;
  // setTargetAtTime : on glisse vers la nouvelle valeur (pas de saut audible).
  ambiance.volume.gain.setTargetAtTime(volume, contexte.currentTime, 1.5);
  ambiance.filtre.frequency.setTargetAtTime(180 + 900 * p, contexte.currentTime, 1.5);
}
