// =====================================================================
// sons.js : les bruitages et la musique d'ascenseur.
// ---------------------------------------------------------------------
// Aucun fichier son : tout est fabriqué par le navigateur (Web Audio),
// avec des oscillateurs (des notes) et du bruit blanc filtré (des chocs,
// des souffles). Comme effets.js, ce fichier ne change aucune règle du
// jeu : il ne fait que sonoriser ce qui vient de se passer.
//
// - jouerSon("construire") joue un bruitage (la liste est dans RECETTES).
//   Les sons fréquents (la caisse, Benji…) ont un délai minimum entre
//   deux lectures, pour ne pas fatiguer l'oreille sur 45 minutes.
// - La musique : une petite musique d'ascenseur tranquille, en boucle.
//   Seul clin d'œil : avec la VRAIE pollution (comme le ciel, le
//   greenwashing ne la maquille pas), elle se désaccorde un peu.
// - Le bouton 🔊 de la barre du haut ouvre un petit panneau : un curseur
//   pour la musique, un pour les bruitages, et « Couper tout le son ».
//   Réglages rangés avec les autres (« son » : "oui" ou "non", activé par
//   défaut ; « volumeMusique » et « volumeBruitages » : de 0 à 100).
//
// Les navigateurs interdisent le son avant le premier geste du joueur :
// rien ne joue avant son premier clic ou sa première touche.
//
// Le circuit : chaque son → bruitages ou musique → volume général
// → limiteur (pour que plusieurs sons ensemble ne saturent jamais)
// → haut-parleurs.
// =====================================================================

let reglageSon = lireReglages().son === "non" ? "non" : "oui"; // effets.js
// Les deux curseurs, de 0 à 100 (100 par défaut).
const volumes = {
  musique: volumeValide(lireReglages().volumeMusique),
  bruitages: volumeValide(lireReglages().volumeBruitages)
};

let contexte = null;   // le moteur audio du navigateur (créé au premier geste)
let volumeGeneral = null;
let busBruitages = null;
let busMusique = null;
let musique = null;    // { mesure, debut } : la prochaine mesure à programmer
let bruitBlanc = null; // une seconde de bruit, réutilisée par tous les sons
const derniereLecture = {}; // nom du son → moment de sa dernière lecture (ms)
let dernierSon = 0;    // moment du dernier bruitage joué, quel qu'il soit

// Délai minimum entre deux lectures du même son (ms).
const DELAIS_SONS = { caisse: 8000, benji: 800, clic: 50, prixHaut: 50, prixBas: 50 };

// Volume général (de 0 à 1) : de la marge, pour que tout reste doux.
const VOLUME_GENERAL = 0.6;

// Un volume enregistré, s'il est valable (sinon 100).
function volumeValide(valeur) {
  return typeof valeur === "number" && valeur >= 0 && valeur <= 100 ? valeur : 100;
}

// Un curseur (de 0 à 100) en gain (de 0 à 1). Au carré : l'oreille
// entend alors le changement sur toute la course du curseur, et pas
// seulement tout en bas.
function gainCurseur(valeur) {
  return (valeur / 100) * (valeur / 100);
}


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
  busBruitages.gain.value = gainCurseur(volumes.bruitages);
  busBruitages.connect(volumeGeneral);
  busMusique = contexte.createGain();
  busMusique.gain.value = 0;
  // Un filtre qui coupe les aigus : une musique ronde, jamais grésillante.
  const douceur = contexte.createBiquadFilter();
  douceur.type = "lowpass";
  douceur.frequency.value = 4000;
  busMusique.connect(douceur);
  douceur.connect(volumeGeneral);

  // Une seconde de bruit blanc (des valeurs au hasard entre -1 et 1).
  bruitBlanc = contexte.createBuffer(1, contexte.sampleRate, contexte.sampleRate);
  const donnees = bruitBlanc.getChannelData(0);
  for (let i = 0; i < donnees.length; i++) donnees[i] = Math.random() * 2 - 1;

  demarrerMusique();
}

// Relance le moteur audio, puis remet la musique au bon niveau (la
// partie a pu finir pendant la pause). resume() peut échouer sans geste
// du joueur : ce n'est pas grave, le prochain geste réessaiera.
function reprendreAudio() {
  const promesse = contexte.resume();
  if (promesse) promesse.then(mettreAJourSon, function () {});
}

// La case « Couper tout le son » : le son passe de « activé » à « coupé »
// et inversement.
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

// Le bouton affiche le réglage actuel : barré quand on n'entend rien
// (son coupé, ou les deux curseurs à zéro). Le panneau suit.
function appliquerReglageSon() {
  const muet = reglageSon !== "oui" || (volumes.musique === 0 && volumes.bruitages === 0);
  const bouton = document.getElementById("bouton-son");
  const texte = muet ? T.sonNon : T.sonOui;
  bouton.textContent = muet ? T.iconeSonCoupe : T.iconeSon;
  bouton.setAttribute("aria-label", texte);
  bouton.classList.toggle("barre", muet);
  definirInfobulle(bouton, function () { return "<strong>" + texte + "</strong><p class=\"aide\">" + T.aideSon + "</p>"; });
  document.getElementById("son-coupe").checked = reglageSon !== "oui";
}

// Ouvre ou ferme le panneau du son, sous le bouton.
function basculerPanneauSon(ouvrir) {
  const panneau = document.getElementById("panneau-son");
  const bouton = document.getElementById("bouton-son");
  panneau.hidden = !ouvrir;
  bouton.setAttribute("aria-expanded", String(ouvrir));
  if (!ouvrir) return;
  // Calé sous le bouton, à droite ; s'il dépasse de l'écran à gauche
  // (petit écran, boutons à gauche), on le décale vers la droite.
  panneau.style.right = "";
  const gauche = panneau.getBoundingClientRect().left;
  if (gauche < 8) panneau.style.right = (gauche - 8) + "px";
}

// Prépare le panneau du son : ses textes, ses curseurs et sa case.
function construirePanneauSon() {
  document.getElementById("panneau-son").setAttribute("aria-label", T.reglagesSon);
  document.getElementById("etiquette-volume-musique").textContent = T.volumeMusique;
  document.getElementById("etiquette-volume-bruitages").textContent = T.volumeBruitages;
  document.getElementById("etiquette-son-coupe").textContent = T.couperSon;

  for (const [cle, id, reglage] of [["musique", "volume-musique", "volumeMusique"], ["bruitages", "volume-bruitages", "volumeBruitages"]]) {
    const curseur = document.getElementById(id);
    curseur.value = volumes[cle];
    // Pendant qu'on glisse : on entend tout de suite le nouveau volume.
    curseur.addEventListener("input", function () {
      volumes[cle] = Number(curseur.value);
      mettreAJourSon(true);
      appliquerReglageSon();
    });
    // Au lâcher : on l'enregistre (et un petit son pour juger des bruitages).
    curseur.addEventListener("change", function () {
      ecrireReglage(reglage, volumes[cle]); // effets.js
      if (cle === "bruitages") jouerSon("construire");
    });
  }
  document.getElementById("son-coupe").addEventListener("change", changerReglageSon);
}

// Installe le bouton et les écouteurs (une fois, au démarrage : appelée
// par initialiserInterface).
function installerReglageSon() {
  const bouton = document.getElementById("bouton-son");
  bouton.setAttribute("aria-controls", "panneau-son");
  bouton.onclick = function () {
    basculerPanneauSon(document.getElementById("panneau-son").hidden);
  };
  construirePanneauSon();
  appliquerReglageSon();
  basculerPanneauSon(false);

  // Le panneau se ferme d'un clic ailleurs (les autres boutons de
  // réglage compris), quand le clavier en sort, ou avec Échap. Un clic sur
  // le bouton 🔊 lui-même est laissé à son onclick, qui referme.
  const panneau = document.getElementById("panneau-son");
  function dehors(element) {
    return !panneau.contains(element) && !bouton.contains(element);
  }
  document.addEventListener("pointerdown", function (evenement) {
    if (dehors(evenement.target)) basculerPanneauSon(false);
  });
  document.addEventListener("focusin", function (evenement) {
    if (dehors(evenement.target)) basculerPanneauSon(false);
  });
  document.addEventListener("keydown", function (evenement) {
    if (evenement.key !== "Escape" || panneau.hidden) return;
    // Le focus revient au bouton seulement s'il était dans le panneau
    // (pas s'il est dans une fenêtre ouverte entre-temps).
    const focusDedans = !dehors(document.activeElement);
    evenement.preventDefault(); // un seul effet : pas le tiroir en plus (interface.js)
    basculerPanneauSon(false);
    if (focusDedans) bouton.focus();
  });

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
// glisse (la fréquence d'arrivée, pour une note qui monte ou descend),
// desaccord (en centièmes de demi-ton), attaque (en secondes, 5 ms par
// défaut), bus (busBruitages par défaut).
function note(frequence, debut, duree, options) {
  const o = options || {};
  const oscillateur = contexte.createOscillator();
  oscillateur.type = o.type || "sine";
  oscillateur.frequency.setValueAtTime(frequence, debut);
  if (o.glisse) oscillateur.frequency.exponentialRampToValueAtTime(o.glisse, debut + duree);
  if (o.desaccord) oscillateur.detune.value = o.desaccord;
  oscillateur.connect(enveloppe(debut, duree, o.volume || 0.2, o.bus, o.attaque));
  oscillateur.start(debut);
  oscillateur.stop(debut + duree + 0.05);
}

// Un souffle ou un choc : du bruit blanc passé dans un filtre.
// options : volume, filtre ("lowpass", "bandpass", "highpass"),
// frequence du filtre, glisse (sa fréquence d'arrivée), q (sa finesse),
// bus (busBruitages par défaut).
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
  filtre.connect(enveloppe(debut, duree, o.volume || 0.2, o.bus));
  source.start(debut);
  source.stop(debut + duree + 0.05);
}

// Le volume d'un son dans le temps : monte en 5 ms (ou "attaque"
// secondes : plus doux, sans petit « clic »), puis s'éteint en
// douceur jusqu'à la fin, sur le bus choisi (les bruitages par défaut).
// Renvoie l'entrée où brancher le son.
function enveloppe(debut, duree, volume, bus, attaque) {
  const gain = contexte.createGain();
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.linearRampToValueAtTime(volume, debut + (attaque || 0.005));
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  gain.connect(bus || busBruitages);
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
// La musique d'ascenseur
// ---------------------------------------------------------------------
// Une boucle de 16 mesures, façon bossa-nova d'hôtel : une basse douce,
// des accords de piano électrique et une mélodie de vibraphone, le tout
// adouci par un filtre (rien d'aigu ni de grésillant). Les notes sont programmées un peu à l'avance, une
// mesure entière à la fois, dès qu'elle commence dans moins de 0,6 s :
// si le son est mis en pause, le temps audio s'arrête et rien ne
// s'accumule.

const VOLUME_MUSIQUE = 0.8;
const TEMPO_MUSIQUE = 84; // temps par minute

// Les notes en numéros MIDI (60 = do du milieu du piano).
// Un accord par mesure : sa basse et ses notes.
const ACCORDS_MUSIQUE = {
  Do7M: { basse: 48, notes: [60, 64, 67, 71] },
  Lam7: { basse: 45, notes: [57, 60, 64, 67] },
  Rem7: { basse: 50, notes: [57, 60, 62, 65] },
  Sol7: { basse: 43, notes: [59, 62, 65, 67] },
  Fa7M: { basse: 41, notes: [57, 60, 64, 65] },
  Fam7: { basse: 41, notes: [56, 60, 63, 65] },
  Mim7: { basse: 40, notes: [59, 62, 64, 67] },
  La7:  { basse: 45, notes: [57, 61, 64, 67] }
};

// Les 16 mesures : l'accord, et la mélodie ([temps de départ, durée en
// temps, note]).
const PARTITION = [
  ["Do7M", [[0, 1, 76], [1, 1, 79], [2, 2, 83]]],
  ["Lam7", [[0, 1.5, 81], [1.5, 0.5, 79], [2, 2, 76]]],
  ["Rem7", [[0, 1, 77], [1, 1, 76], [2, 1, 74], [3, 1, 72]]],
  ["Sol7", [[0, 3, 74], [3, 1, 71]]],
  ["Do7M", [[0, 1, 76], [1, 1, 79], [2, 1, 84], [3, 1, 83]]],
  ["Lam7", [[0, 2, 81], [2, 1, 79], [3, 1, 76]]],
  ["Rem7", [[0, 1, 77], [1, 1, 81], [2, 1, 79], [3, 1, 77]]],
  ["Sol7", [[0, 3, 77], [3, 1, 74]]],
  ["Fa7M", [[0, 1.5, 81], [1.5, 0.5, 79], [2, 2, 76]]],
  ["Fam7", [[0, 1.5, 80], [1.5, 0.5, 77], [2, 2, 75]]],
  ["Mim7", [[0, 1, 79], [1, 1, 76], [2, 2, 74]]],
  ["La7",  [[0, 2, 73], [2, 1, 76], [3, 1, 79]]],
  ["Rem7", [[0, 2, 77], [2, 1, 76], [3, 1, 74]]],
  ["Sol7", [[0, 1, 71], [1, 1, 74], [2, 2, 77]]],
  ["Do7M", [[0, 4, 72]]],
  ["Sol7", [[2, 1, 74], [3, 1, 71]]]
];

// La fréquence d'une note MIDI (69 = la 440 Hz).
function frequenceMidi(numero) {
  return 440 * Math.pow(2, (numero - 69) / 12);
}

// Lance la boucle (au démarrage du moteur audio). Le volume monte en
// douceur (voir mettreAJourSon).
function demarrerMusique() {
  musique = { mesure: 0, debut: contexte.currentTime + 0.3 };
  setInterval(programmerMusique, 250);
  mettreAJourSon();
}

// Programme les mesures qui commencent dans moins de 0,6 seconde.
function programmerMusique() {
  if (!musique || contexte.state !== "running" || etatJeu.terminee) return;
  const dureeMesure = 4 * 60 / TEMPO_MUSIQUE;
  // En retard (minuterie ralentie par le navigateur) : on repart d'ici,
  // plutôt que de jouer d'un coup les mesures manquées.
  if (musique.debut < contexte.currentTime) musique.debut = contexte.currentTime + 0.05;
  while (musique.debut < contexte.currentTime + 0.6) {
    jouerMesure(PARTITION[musique.mesure], musique.debut);
    musique.mesure = (musique.mesure + 1) % PARTITION.length;
    musique.debut += dureeMesure;
  }
}

// Joue une mesure de la partition à partir du moment "t".
function jouerMesure(mesure, t) {
  const temps = 60 / TEMPO_MUSIQUE; // durée d'un temps, en secondes
  const accord = ACCORDS_MUSIQUE[mesure[0]];
  // La pollution désaccorde l'ascenseur : jusqu'à ± 15 centièmes de demi-ton.
  const p = Math.min(1, etatJeu.pollution / DONNEES.partie.pollutionMax);
  function desaccord() { return (Math.random() - 0.5) * 30 * p; }

  // La basse : la fondamentale, puis la quinte (rythme de bossa).
  note(frequenceMidi(accord.basse), t, 1.4 * temps, { type: "triangle", volume: 0.16, attaque: 0.02, bus: busMusique });
  note(frequenceMidi(accord.basse + 7), t + 2 * temps, 1.4 * temps, { type: "triangle", volume: 0.12, attaque: 0.02, bus: busMusique });

  // Le piano électrique : l'accord, deux fois par mesure, à contretemps.
  for (const depart of [0, 2.5]) {
    for (const numero of accord.notes) {
      const f = frequenceMidi(numero);
      const d = desaccord();
      note(f, t + depart * temps, 1.3 * temps, { volume: 0.035, desaccord: d, attaque: 0.02, bus: busMusique });
      note(f * 2, t + depart * temps, 0.5 * temps, { volume: 0.008, desaccord: d, attaque: 0.02, bus: busMusique });
    }
  }

  // Le vibraphone : la mélodie (une note douce et son octave, plus discrète).
  for (const [depart, duree, numero] of mesure[1]) {
    const f = frequenceMidi(numero);
    const d = desaccord();
    note(f, t + depart * temps, duree * temps + 0.8, { volume: 0.07, desaccord: d, attaque: 0.02, bus: busMusique });
    note(f * 2, t + depart * temps, 0.4, { volume: 0.008, desaccord: d, attaque: 0.02, bus: busMusique });
  }
}

// À chaque tick : la musique et les bruitages au volume des curseurs.
// Partie finie : la musique s'éteint. Son coupé ou onglet caché : on n'y
// touche pas (le temps audio est arrêté, les consignes s'empileraient
// sans être jouées) : reprendreAudio() remet le bon niveau à la reprise.
// "vite" : un curseur vient de bouger, on suit sans attendre.
function mettreAJourSon(vite) {
  if (!musique || contexte.state !== "running") return;
  const volume = etatJeu.terminee ? 0 : VOLUME_MUSIQUE * gainCurseur(volumes.musique);
  // setTargetAtTime : on glisse vers la nouvelle valeur (pas de saut audible).
  const delai = vite === true ? 0.05 : 1.5;
  busMusique.gain.setTargetAtTime(volume, contexte.currentTime, delai);
  busBruitages.gain.setTargetAtTime(gainCurseur(volumes.bruitages), contexte.currentTime, 0.05);
}
