// =====================================================================
// data.js : TOUTE la configuration du jeu.
// ---------------------------------------------------------------------
// Le moteur ne contient aucune donnée : pour ajouter un produit, une
// recette ou un bâtiment, il suffit de compléter ce fichier.
//
// Règles à respecter :
// - Chaque clé (ex. "plaque_fer") est un identifiant unique, utilisé
//   partout ailleurs pour désigner l'élément.
// - Les valeurs (prix, quantités, durées) ont été équilibrées à l'étape 8
//   pour une partie d'environ 45 minutes : les modifier change la durée
//   d'une partie.
// - Une durée est comptée en ticks (1 tick = partie.dureeTickMs).
// =====================================================================

const DONNEES = {

  // --- Réglages généraux de la partie --------------------------------
  partie: {
    argentDepart: 400,            // argent au lancement d'une partie
    dureeTickMs: 1000,            // durée d'un tick, en millisecondes
    grilleDepart: 6,              // la grille fait grilleDepart × grilleDepart cases
    grilleMax: 12,                // taille maximale de la grille
    // Prix de chaque agrandissement de la grille (+1 ligne et +1 colonne) :
    // le 1er passe de grilleDepart à grilleDepart + 1, et ainsi de suite.
    // Il faut autant de prix que d'agrandissements (grilleMax − grilleDepart).
    prixAgrandissement: [2000, 8000, 20000, 45000, 80000, 130000],
    remboursementSuppression: 0.5, // part du prix rendue quand on démolit (0.5 = 50 %)
    vitesseMin: 0.2,              // vitesse minimale d'un bâtiment, malgré la pollution (0.2 = 20 %)

    // Sauvegarde et gains hors ligne
    cleSauvegarde: "usine-sauvegarde",  // nom de la sauvegarde dans le navigateur
    cleSauvegardeIllisible: "usine-sauvegarde-illisible", // copie gardée d'une sauvegarde illisible
    cleRecord: "usine-record",          // meilleur score, gardé d'une partie à l'autre
    cleReglages: "usine-reglages",      // réglages du joueur (animations, Benji), gardés d'une partie à l'autre
    cleAdmin: "usine-admin",            // la partie du mode admin (bac à sable, dans sessionStorage)
    intervalleSauvegardeMs: 30000,      // sauvegarde automatique toutes les 30 s
    absenceMaxMs: 8 * 60 * 60 * 1000,   // gains hors ligne plafonnés à 8 h
    absenceMinBilanMs: 60 * 1000,       // bilan affiché seulement après 1 min d'absence
    // Pendant une absence, l'usine s'arrête quand la pollution atteint
    // ce niveau (sur pollutionMax) : la fin se joue devant le joueur.
    pollutionMaxAbsence: 95,

    // Historique de la partie (la courbe de l'écran de fin)
    ticksParPointHistorique: 60,  // un point (fortune, pollution) par minute de jeu
    pointsHistoriqueMax: 240,     // au-delà, on garde un point sur deux
    tauxDonsFin: 0.0001,          // « dons aux associations » du bilan : 0,01 % de la fortune
    // Rachat par un fonds : une offre arrive quand la fortune passe chacun
    // de ces seuils (une fois par seuil). Prix proposé : une part de la
    // fortune, donnée pour chaque seuil dans rachatParts (même ordre).
    // La 2e est plus basse : en fin de partie, il reste peu à gagner, et
    // vendre doit rester un pari. Accepter termine la partie (fin « Rachat »).
    rachatSeuils: [300000, 600000],
    rachatParts: [0.6, 0.3],
    // Événements (grève, scandale, canicule : voir « evenements » plus
    // bas) : ils tombent à partir de ce palier, un toutes les
    // evenementsIntervalle[0] à [1] secondes (au hasard). Jamais pendant
    // une absence : celui qui tombe pendant ce temps attend le retour.
    evenementsPalier: 3,
    evenementsIntervalle: [180, 300],
    // La une de la fin « pollution » change selon la partie (textes.fins) :
    // « rapide » si elle a duré moins que ça, sinon « maquillee » avec au
    // moins tant d'achats de Communication, sinon « riche » au-delà de
    // cette fortune, sinon la une normale.
    uneRapideMinutes: 25,
    uneMaquilleeAchats: 5,
    uneRicheFortune: 650000,
    // Le lien du jeu, ajouté au bilan qu'on copie à la fin pour le partager.
    lienJeu: "https://damiengeorges0.github.io/an-idle-game-about-capitalism-made-with-an-ai/",

    // Prix et demande
    // Le joueur règle le prix de chaque produit : un « facteur » appliqué
    // au prix de base (1 = prix de base, 1.5 = 50 % plus cher).
    facteurPrixMin: 0.5,  // prix le plus bas possible (0.5 = moitié prix). Doit rester > 0.
    facteurPrixMax: 3,    // prix le plus haut possible (3 = trois fois plus cher)
    pasPrix: 0.1,         // un clic sur − ou + change le prix de 10 %
    // Plus le prix monte, moins les clients achètent :
    //   demande = demande de base ÷ facteur^elasticite
    // Avec 2 : prix × 2 → demande ÷ 4.
    elasticite: 2,
    // Tarification dynamique (achat « prixAuto », moteur.js ajusterPrixAuto) :
    // tous les prixAutoIntervalle ticks, le prix d'un produit en « Auto »
    // monte d'un cran si son stock est sous prixAutoStockBas, et baisse
    // d'un cran s'il dépasse prixAutoStockHaut.
    prixAutoIntervalle: 5,
    prixAutoStockBas: 3,
    prixAutoStockHaut: 15,

    // Obsolescence : chaque nouvelle version d'un produit le rend plus
    // cher (0.25 = +25 % du prix de base par version).
    bonusPrixVersion: 0.25,

    // Pollution mondiale (jauge de 0 à pollutionMax, elle ne baisse jamais).
    // Quand elle atteint pollutionMax, la partie est terminée.
    pollutionMax: 100,
    pollutionParUniteJetee: 0.01  // pollution de chaque produit jeté (ancienne version)
  },

  // --- Paliers ---------------------------------------------------------
  // Le premier palier de la liste est ouvert au début de la partie.
  // Les suivants s'ouvrent quand la FORTUNE (tout l'argent gagné en
  // vendant depuis le début, même s'il a été dépensé) atteint fortuneCible.
  // RÈGLES : les paliers sont rangés par fortuneCible croissante, et
  // leurs id sont des nombres croissants dans l'ordre de la liste (pour
  // insérer un palier, renuméroter ceux d'après). Le champ « palier » des
  // produits et des bâtiments désigne cet id.
  // messageDeblocage : texte affiché quand le palier s'ouvre.
  paliers: [
    { id: 1, nom: "Palier 1", fortuneCible: 0,     messageDeblocage: "" },
    { id: 2, nom: "Palier 2", fortuneCible: 15000,  messageDeblocage: "Palier 2 : expansion internationale ! Cuivre, pétrole, silicium, et un bureau marketing pour créer des besoins. Nouveaux bâtiments disponibles." },
    { id: 3, nom: "Palier 3", fortuneCible: 80000,  messageDeblocage: "Palier 3 : l'électronique ! Des produits conçus pour durer exactement jusqu'à la version suivante. Nouveaux bâtiments disponibles." },
    { id: 4, nom: "Palier 4", fortuneCible: 220000, messageDeblocage: "Palier 4 : l'intelligence artificielle ! Elle consomme l'électricité d'un pays pour écrire des poèmes. Nouveaux bâtiments disponibles, et un billet pour Mars." }
  ],

  // --- Produits --------------------------------------------------------
  // palier : id du palier à partir duquel le produit apparaît.
  // type : "matiere", "composant" ou "fini".
  // prixVente : prix de base d'une unité (le joueur peut le changer
  //             dans le menu Vente, voir partie.facteurPrixMin/Max).
  // demande : combien d'unités les clients achètent par tick (= par
  //           seconde, avec dureeTickMs à 1000) au prix de base. Ce qui
  //           n'est pas acheté reste en stock.
  // icone : petit dessin (emoji) qui représente le produit partout dans
  //         l'interface (au-dessus des bâtiments, menu Vente, recettes).
  // venduParDefaut : la case « Vendre » est-elle cochée au départ ?
  //   Un produit coché est vendu automatiquement à chaque tick.
  // versions (facultatif) : les nouvelles versions que le joueur peut
  //   sortir (obsolescence), dans l'ordre. nom : nouveau nom du produit ;
  //   prix : ce que coûte la sortie de cette version. Chaque version
  //   ajoute partie.bonusPrixVersion au prix, et l'ancien stock est jeté.
  // L'ORDRE de cette liste est l'ordre d'affichage dans le menu Vente.
  produits: {
    fer:        { nom: "Fer", icone: "🪨",           palier: 1, type: "matiere",   prixVente: 1,  demande: 5,   venduParDefaut: false },
    charbon:    { nom: "Charbon", icone: "⚫",       palier: 1, type: "matiere",   prixVente: 1,  demande: 5,   venduParDefaut: false },
    sable:      { nom: "Sable", icone: "⏳",         palier: 1, type: "matiere",   prixVente: 1,  demande: 5,   venduParDefaut: false },
    plaque_fer: { nom: "Plaque de fer", icone: "🔲", palier: 1, type: "composant", prixVente: 4,  demande: 3,   venduParDefaut: false },
    vis:        { nom: "Vis", icone: "🔩",           palier: 1, type: "composant", prixVente: 1,  demande: 8,   venduParDefaut: false },
    acier:      { nom: "Acier", icone: "⛓️",         palier: 1, type: "composant", prixVente: 8,  demande: 2,   venduParDefaut: false },
    verre:      { nom: "Verre", icone: "🧊",         palier: 1, type: "composant", prixVente: 5,  demande: 2,   venduParDefaut: false },
    panneau:    { nom: "Panneau", icone: "🪧",       palier: 1, type: "fini",      prixVente: 20, demande: 1.5, venduParDefaut: true,
                  versions: [{ nom: "Panneau connecté", prix: 1600 },
                             { nom: "Panneau connecté Pro", prix: 6000 },
                             { nom: "Panneau connecté Pro Max", prix: 20000 }] },
    bouteille:  { nom: "Bouteille", icone: "🧴",     palier: 1, type: "fini",      prixVente: 12, demande: 2,   venduParDefaut: true,
                  versions: [{ nom: "Bouteille intelligente", prix: 1000 },
                             { nom: "Bouteille intelligente 2", prix: 4000 },
                             { nom: "Bouteille d'eau premium (vide)", prix: 16000 }] },

    cuivre:       { nom: "Cuivre", icone: "🟠",             palier: 2, type: "matiere",   prixVente: 2,  demande: 5,   venduParDefaut: false },
    petrole:      { nom: "Pétrole", icone: "🛢️",            palier: 2, type: "matiere",   prixVente: 3,  demande: 5,   venduParDefaut: false },
    silicium:     { nom: "Silicium", icone: "💠",           palier: 2, type: "matiere",   prixVente: 3,  demande: 5,   venduParDefaut: false },
    cable:        { nom: "Câble", icone: "🔌",              palier: 2, type: "composant", prixVente: 2,  demande: 6,   venduParDefaut: false },
    plastique:    { nom: "Plastique", icone: "🧪",          palier: 2, type: "composant", prixVente: 8,  demande: 3,   venduParDefaut: false },
    puce:         { nom: "Puce", icone: "💾",               palier: 2, type: "composant", prixVente: 15, demande: 2,   venduParDefaut: false },
    lampe:        { nom: "Lampe", icone: "💡",              palier: 2, type: "fini",      prixVente: 18, demande: 1.5, venduParDefaut: true,
                    versions: [{ nom: "Lampe connectée", prix: 6000 },
                               { nom: "Lampe à abonnement", prix: 20000 },
                               { nom: "Lampe à abonnement Premium", prix: 60000 }] },
    jouet:        { nom: "Jouet en plastique", icone: "🧸", palier: 2, type: "fini",      prixVente: 15, demande: 2,   venduParDefaut: true,
                    versions: [{ nom: "Jouet éducatif", prix: 5000 },
                               { nom: "Jouet à collectionner", prix: 16000 },
                               { nom: "Jouet à collectionner (édition limitée)", prix: 50000 }] },
    grille_pain:  { nom: "Grille-pain", icone: "🍞",        palier: 2, type: "fini",      prixVente: 45, demande: 1,   venduParDefaut: true,
                    versions: [{ nom: "Grille-pain connecté", prix: 12000 },
                               { nom: "Grille-pain avec IA", prix: 40000 },
                               { nom: "Grille-pain avec IA (pain non inclus)", prix: 60000 }] },

    boitier:      { nom: "Boîtier", icone: "📦",            palier: 3, type: "composant", prixVente: 30,  demande: 1.5, venduParDefaut: false },
    ecran:        { nom: "Écran", icone: "🖥️",              palier: 3, type: "composant", prixVente: 40,  demande: 1,   venduParDefaut: false },
    batterie:     { nom: "Batterie", icone: "🔋",           palier: 3, type: "composant", prixVente: 25,  demande: 1.5, venduParDefaut: false },
    ordinateur:   { nom: "Ordinateur", icone: "💻",         palier: 3, type: "fini",      prixVente: 250, demande: 0.4, venduParDefaut: true,
                    versions: [{ nom: "Ordinateur ultra-fin", prix: 25000 },
                               { nom: "Ordinateur pour grille-pain", prix: 60000 },
                               { nom: "Ordinateur sans aucun port", prix: 120000 }] },
    smartphone:   { nom: "Smartphone", icone: "📱",         palier: 3, type: "fini",      prixVente: 180, demande: 0.5, venduParDefaut: true,
                    versions: [{ nom: "Smartphone 2", prix: 20000 },
                               { nom: "Smartphone 2S (le même)", prix: 50000 },
                               { nom: "Smartphone Pro Max Ultra", prix: 100000 }] },
    electricite:  { nom: "Électricité", icone: "⚡",        palier: 4, type: "composant", prixVente: 15,  demande: 3,   venduParDefaut: false },
    assistant_ia: { nom: "Assistant IA", icone: "🤖",       palier: 4, type: "fini",      prixVente: 400, demande: 0.4, venduParDefaut: true,
                    versions: [{ nom: "Assistant IA 2", prix: 40000 },
                               { nom: "Assistant IA Pro (hallucine moins)", prix: 120000 },
                               { nom: "Assistant IA Ultra (bêta permanente)", prix: 300000 }] },
    abonnement:   { nom: "Abonnement premium", icone: "💳", palier: 4, type: "fini",      prixVente: 60,  demande: 2,   venduParDefaut: true,
                    versions: [{ nom: "Abonnement premium+", prix: 30000 },
                               { nom: "Abonnement premium+ sans pub (avec pub)", prix: 90000 }] },
    enceinte:     { nom: "Enceinte connectée", icone: "🔊", palier: 4, type: "fini",      prixVente: 220, demande: 0.5, venduParDefaut: true,
                    versions: [{ nom: "Enceinte connectée 2 (écoute mieux)", prix: 50000 },
                               { nom: "Enceinte connectée 3 (répond avant la question)", prix: 150000 }] }
  },

  // --- Recettes --------------------------------------------------------
  // entrees : ce qui est retiré du stock au DÉBUT de la fabrication.
  // sorties : ce qui est ajouté au stock à la FIN de la fabrication.
  // dureeTicks : nombre de ticks pour fabriquer une fois.
  // Un extracteur est simplement une recette sans entrée.
  recettes: {
    extraire_fer:     { nom: "Extraire du fer",     entrees: {},                        sorties: { fer: 1 },        dureeTicks: 1 },
    extraire_charbon: { nom: "Extraire du charbon", entrees: {},                        sorties: { charbon: 1 },    dureeTicks: 1 },
    extraire_sable:   { nom: "Extraire du sable",   entrees: {},                        sorties: { sable: 1 },      dureeTicks: 1 },
    plaque_fer:       { nom: "Plaque de fer",       entrees: { fer: 2 },                sorties: { plaque_fer: 1 }, dureeTicks: 2 },
    acier:            { nom: "Acier",               entrees: { fer: 2, charbon: 1 },    sorties: { acier: 1 },      dureeTicks: 3 },
    vis:              { nom: "Vis",                 entrees: { fer: 1 },                sorties: { vis: 2 },        dureeTicks: 1 },
    verre:            { nom: "Verre",               entrees: { sable: 2, charbon: 1 },  sorties: { verre: 1 },      dureeTicks: 3 },
    bouteille:        { nom: "Bouteille",           entrees: { verre: 1 },              sorties: { bouteille: 1 },  dureeTicks: 2 },
    panneau:          { nom: "Panneau",             entrees: { plaque_fer: 1, vis: 4 }, sorties: { panneau: 1 },    dureeTicks: 4 },

    extraire_cuivre:   { nom: "Extraire du cuivre",   entrees: {},                                     sorties: { cuivre: 1 },      dureeTicks: 1 },
    extraire_petrole:  { nom: "Pomper du pétrole",    entrees: {},                                     sorties: { petrole: 1 },     dureeTicks: 1 },
    extraire_silicium: { nom: "Extraire du silicium", entrees: {},                                     sorties: { silicium: 1 },    dureeTicks: 1 },
    cable:             { nom: "Câble",                entrees: { cuivre: 1 },                          sorties: { cable: 2 },       dureeTicks: 2 },
    plastique:         { nom: "Plastique",            entrees: { petrole: 2 },                         sorties: { plastique: 1 },   dureeTicks: 2 },
    jouet:             { nom: "Jouet en plastique",   entrees: { plastique: 1 },                       sorties: { jouet: 1 },       dureeTicks: 2 },
    puce:              { nom: "Puce",                 entrees: { silicium: 2, cuivre: 1 },             sorties: { puce: 1 },        dureeTicks: 4 },
    lampe:             { nom: "Lampe",                entrees: { verre: 1, cable: 2 },                 sorties: { lampe: 1 },       dureeTicks: 3 },
    grille_pain:       { nom: "Grille-pain",          entrees: { acier: 1, cable: 2, plastique: 1 },   sorties: { grille_pain: 1 }, dureeTicks: 5 },

    boitier:           { nom: "Boîtier",              entrees: { plastique: 2, vis: 4 },               sorties: { boitier: 1 },     dureeTicks: 3 },
    ecran:             { nom: "Écran",                entrees: { verre: 1, puce: 1 },                  sorties: { ecran: 1 },       dureeTicks: 4 },
    batterie:          { nom: "Batterie",             entrees: { cuivre: 2, plastique: 1 },            sorties: { batterie: 1 },    dureeTicks: 3 },
    ordinateur:        { nom: "Ordinateur",           entrees: { boitier: 1, ecran: 1, puce: 2, cable: 4 }, sorties: { ordinateur: 1 }, dureeTicks: 6 },
    smartphone:        { nom: "Smartphone",           entrees: { ecran: 1, batterie: 1, puce: 1 },     sorties: { smartphone: 1 },  dureeTicks: 5 },

    electricite:       { nom: "Électricité",          entrees: { petrole: 1 },                         sorties: { electricite: 3 }, dureeTicks: 2 },
    assistant_ia:      { nom: "Assistant IA",         entrees: { puce: 2, electricite: 4 },            sorties: { assistant_ia: 1 }, dureeTicks: 6 },
    abonnement:        { nom: "Abonnement premium",   entrees: { electricite: 2 },                     sorties: { abonnement: 1 },  dureeTicks: 2 },
    enceinte:          { nom: "Enceinte connectée",   entrees: { plastique: 2, puce: 1, cable: 2 },    sorties: { enceinte: 1 },    dureeTicks: 5 }
  },

  // --- Bâtiments -------------------------------------------------------
  // type : "extracteur", "atelier" ou "support" (affiché au joueur).
  //        Un support ne produit rien : il améliore ses voisins.
  // palier : id du palier à partir duquel on peut le construire. Ranger
  //          les bâtiments par palier (la boutique affiche un titre à
  //          chaque changement de palier dans cette liste).
  // sigle : texte court (n'est plus affiché depuis la maquette 3D ; gardé
  //         pour ne pas casser une config existante).
  // couleur : couleur principale du dessin. Le jeu ne la lit plus (le
  //           dessin est une image) ; outils/batiments_blender.py en
  //           garde une copie : changer les deux, puis refaire l'image.
  // icone (facultatif) : petite icône affichée au-dessus du bâtiment.
  //        Sans icône, on prend celle du premier produit de sa première
  //        recette. (Son dessin, lui, est une image : voir « images » plus bas.)
  // description : petite phrase « communication d'entreprise » (boutique
  //               et panneau Détails).
  // recettes : recettes possibles ; la première est choisie à la pose.
  //            S'il y en a plusieurs, le joueur peut en changer.
  //            Liste vide [] pour un support.
  //
  // Effets sur les VOISINS (les 4 cases qui touchent un côté) :
  // bonusVoisins (facultatif) : liste de bonus de vitesse donnés aux
  //   voisins. Chaque bonus vise des bâtiments précis ("batiments") et/ou
  //   tous les bâtiments d'un type ("types").
  //   Ex. : { batiments: ["fonderie"], bonus: 0.2 } → les fonderies
  //   voisines vont 20 % plus vite.
  // pollutionLocale (facultatif) : vitesse retirée à chaque voisin
  //   (0.1 = −10 %). Le bâtiment ne se pollue pas lui-même.
  // Les effets s'additionnent ; la vitesse ne descend jamais sous
  // partie.vitesseMin.
  //
  // pollutionMondiale (facultatif) : ce que chaque fabrication terminée
  //   ajoute à la jauge de pollution mondiale (en points de jauge, sur
  //   partie.pollutionMax).
  // bonusDemande (facultatif, pour un support) : chaque exemplaire posé
  //   sur la grille augmente la demande de TOUS les produits
  //   (0.15 = +15 %), où qu'il soit placé.
  batiments: {
    mine_fer:       { nom: "Mine de fer", description: "Nous rendons à la terre ce qu'elle nous a donné : des trous.",
                      sigle: "Fer",    type: "extracteur", palier: 1, prix: 40, couleur: "#8a8a8a", recettes: ["extraire_fer"], pollutionMondiale: 0.00016,
                      bonusVoisins: [{ batiments: ["fonderie", "visserie"], bonus: 0.2 }] },
    mine_charbon:   { nom: "Mine de charbon", description: "L'énergie d'hier, pour les profits de demain.",
                      sigle: "Charb.", type: "extracteur", palier: 1, prix: 40, couleur: "#555555", recettes: ["extraire_charbon"], pollutionMondiale: 0.00064,
                      bonusVoisins: [{ batiments: ["fonderie", "verrerie"], bonus: 0.2 }], pollutionLocale: 0.1 },
    carriere_sable: { nom: "Carrière de sable", description: "Une ressource infinie, comme nos ambitions. (Elle ne l'est pas.)",
                      sigle: "Sable",  type: "extracteur", palier: 1, prix: 40, couleur: "#d8c27a", recettes: ["extraire_sable"], pollutionMondiale: 0.00016,
                      bonusVoisins: [{ batiments: ["verrerie"], bonus: 0.2 }] },
    fonderie:       { nom: "Fonderie", description: "Chaleur humaine garantie dans un rayon de 3 km.",
                      sigle: "Fond.",  type: "atelier",    palier: 1, prix: 120, couleur: "#b5562b", recettes: ["plaque_fer", "acier"], pollutionMondiale: 0.0024,
                      pollutionLocale: 0.1 },
    visserie:       { nom: "Atelier de visserie", description: "Chaque vis est unique. Sauf toutes les autres.",
                      sigle: "Vis",    type: "atelier",    palier: 1, prix: 100, couleur: "#6b7b8c", recettes: ["vis"], pollutionMondiale: 0.00016 },
    verrerie:       { nom: "Verrerie", description: "La transparence est une valeur de l'entreprise. Surtout pour le verre.",
                      sigle: "Verr.",  type: "atelier",    palier: 1, prix: 120, couleur: "#7ec8d8", recettes: ["verre", "bouteille"], pollutionMondiale: 0.00128 },
    assemblage:     { nom: "Chaîne d'assemblage", description: "Nos opérateurs assemblent des panneaux avec passion, faute d'alternative.",
                      sigle: "Assem.", type: "atelier",    palier: 1, prix: 200, couleur: "#4a7a3a", recettes: ["panneau"], pollutionMondiale: 0.00096 },
    entrepot:       { nom: "Centre logistique", icone: "🚚", description: "Flux tendus : les ateliers autour ne s'arrêtent jamais. Les livreurs non plus.",
                      sigle: "Logist.",  type: "support",    palier: 1, prix: 160, couleur: "#a0522d", recettes: [],
                      bonusVoisins: [{ types: ["atelier"], bonus: 0.25 }] },

    mine_cuivre:       { nom: "Mine de cuivre", description: "Le cuivre conduit l'électricité. Et notre croissance.",

                         sigle: "Cuivre", type: "extracteur", palier: 2, prix: 240,  couleur: "#b87333", recettes: ["extraire_cuivre"], pollutionMondiale: 0.00024,
                         bonusVoisins: [{ batiments: ["trefilerie", "usine_puces"], bonus: 0.2 }] },
    puits_petrole:     { nom: "Puits de pétrole", description: "Une énergie fossile, pour des bénéfices qui, eux, ne le seront jamais.",
                         sigle: "Pétr.",  type: "extracteur", palier: 2, prix: 240,  couleur: "#2b2b2b", recettes: ["extraire_petrole"], pollutionMondiale: 0.00096,
                         bonusVoisins: [{ batiments: ["plasturgie"], bonus: 0.2 }], pollutionLocale: 0.15 },
    carriere_silicium: { nom: "Carrière de silicium", description: "Du sable, mais avec un diplôme d'ingénieur.",
                         sigle: "Silic.", type: "extracteur", palier: 2, prix: 240,  couleur: "#9aa5b1", recettes: ["extraire_silicium"], pollutionMondiale: 0.00024,
                         bonusVoisins: [{ batiments: ["usine_puces"], bonus: 0.2 }] },
    trefilerie:        { nom: "Tréfilerie", description: "Nous tirons sur les fils. Et sur les prix.",
                         sigle: "Tréf.",  type: "atelier",    palier: 2, prix: 480, couleur: "#d9822b", recettes: ["cable"], pollutionMondiale: 0.00064 },
    plasturgie:        { nom: "Usine de plastique", description: "Le plastique dure 500 ans. Nos garanties, 6 mois.",
                         sigle: "Plast.", type: "atelier",    palier: 2, prix: 600, couleur: "#e04f9f", recettes: ["plastique", "jouet"], pollutionMondiale: 0.00192,
                         pollutionLocale: 0.15 },
    usine_puces:       { nom: "Usine de puces", description: "Plus petites chaque année. Comme nos impôts.",
                         sigle: "Puces",  type: "atelier",    palier: 2, prix: 800, couleur: "#3a6ea5", recettes: ["puce"], pollutionMondiale: 0.00256,
                         bonusVoisins: [{ batiments: ["usine_ecrans"], bonus: 0.15 }] },
    electromenager:    { nom: "Atelier d'électroménager", description: "L'innovation au service du pain grillé.",
                         sigle: "Élec.", type: "atelier",    palier: 2, prix: 800, couleur: "#c9a227", recettes: ["lampe", "grille_pain"], pollutionMondiale: 0.00192 },
    bureau_marketing:  { nom: "Bureau marketing", icone: "📣", description: "Vous ne saviez pas que vous en aviez besoin. Nous, si.",
                         sigle: "Mark.",  type: "support",    palier: 2, prix: 1200, couleur: "#d36ba6", recettes: [],
                         bonusDemande: 0.15 },

    atelier_boitiers:  { nom: "Atelier de boîtiers", description: "Des boîtiers impossibles à ouvrir, pour votre sécurité. Surtout la nôtre.",

                         sigle: "Boît.",  type: "atelier",    palier: 3, prix: 1600, couleur: "#5f6b73", recettes: ["boitier"], pollutionMondiale: 0.0016 },
    usine_ecrans:      { nom: "Usine d'écrans", description: "Des écrans toujours plus grands, pour ne plus voir la fenêtre.",
                         sigle: "Écran",  type: "atelier",    palier: 3, prix: 2400, couleur: "#1f8a8a", recettes: ["ecran"], pollutionMondiale: 0.0032,
                         bonusVoisins: [{ batiments: ["chaine_hightech"], bonus: 0.15 }] },
    usine_batteries:   { nom: "Usine de batteries", description: "Une autonomie record : 18 mois, puis plus rien.",
                         sigle: "Batt.",  type: "atelier",    palier: 3, prix: 2000, couleur: "#6a994e", recettes: ["batterie"], pollutionMondiale: 0.004,
                         pollutionLocale: 0.1 },
    chaine_hightech:   { nom: "Chaîne high-tech", description: "Le progrès, en série, en couleurs et bientôt en version 2.",
                         sigle: "Hi-tech", type: "atelier",   palier: 3, prix: 3200, couleur: "#7b2cbf", recettes: ["ordinateur", "smartphone"], pollutionMondiale: 0.0048 },
    centrale_gaz:      { nom: "Centrale à gaz", description: "Une énergie de transition. Vers quoi, on ne sait pas encore.",
                         sigle: "Centr.", type: "atelier",    palier: 4, prix: 6000, couleur: "#8d99ae", recettes: ["electricite"], pollutionMondiale: 0.006,
                         bonusVoisins: [{ batiments: ["data_center"], bonus: 0.2 }] },
    data_center:       { nom: "Data center", description: "Il refroidit nos serveurs. Et réchauffe tout le reste.",
                         sigle: "Data", type: "atelier",      palier: 4, prix: 9000, couleur: "#2b4c7e", recettes: ["assistant_ia", "abonnement"], pollutionMondiale: 0.005 },
    usine_objets:      { nom: "Usine d'objets connectés", description: "Des objets qui vous écoutent. Pour mieux vous comprendre, et vous vendre.",
                         sigle: "Objets", type: "atelier",    palier: 4, prix: 7000, couleur: "#e07a2f", recettes: ["enceinte"], pollutionMondiale: 0.0045 }
  },

  // --- Greenwashing ----------------------------------------------------
  // Des achats (une seule fois chacun) qui embellissent l'AFFICHAGE de la
  // jauge de pollution, sans rien changer à la vraie pollution.
  // palier : id du palier à partir duquel on peut l'acheter.
  // reductionAffichee : la jauge affichée baisse de cette part
  //   (0.3 = elle montre 30 % de moins que la réalité). Les achats se cumulent.
  // jaugeVerte : la barre de la jauge devient verte.
  // masqueJauge : la jauge est remplacée par un slogan (textes.jaugeMasquee).
  // bonusDemande : les clients aiment le vert (0.05 = +5 % de demande
  //   pour tous les produits).
  // Ce qu'on VOIT à l'écran une fois l'achat fait (facultatif) :
  // logoVert : le logo de l'entreprise (barre du haut) et la fumée des
  //   cheminées deviennent verts. La pollution, elle, ne change pas.
  // ouvreRapport : ajoute sous la maquette (en bas à gauche) un rapport qu'on peut
  //   ouvrir et lire (pages dans « rapportRSE » plus bas).
  // compteARebours : ajoute sous la maquette (en bas à gauche) un badge qui compte
  //   les jours jusqu'à cette date (année-mois-jour).
  // repeintArbres : les arbres secs et morts autour de la maquette sont
  //   repeints en vert fluo (voir « monde » plus bas).
  // arbresPlastique : les souches sont remplacées par des arbres en plastique.
  // arbreEnPot : un jeune arbre en pot apparaît au bord de la maquette.
  // tauxDons : les « dons aux associations » (bilan de fin, rapport RSE)
  //   passent à cette part de la fortune (au lieu de partie.tauxDonsFin).
  // brevesRassurantes : le bandeau TDN ne parle plus du climat (il prend
  //   ses brèves dans actualites.brevesRassurantes).
  // brevesInfluenceurs : chaque tour du bandeau TDN ajoute une brève prise
  //   dans actualites.brevesInfluenceurs.
  // reductionElasticite : les prix hauts font moins fuir les clients
  //   (l'élasticité, partie.elasticite, baisse d'autant).
  // labelProduits : un petit label vert à côté des produits finis, dans
  //   le tableau Vente.
  // compteurArbres : un badge dans la vitrine compte les arbres « promis »
  //   (un par produit vendu depuis le début de la partie).
  // relevementSeuil : la partie finit plus tard, à pollutionMax + ce
  //   nombre (la jauge dépasse alors 100 %).
  // finMars : l'acheter termine la partie (fin « Mars », textes.fins.mars).
  // prixAuto : une case « Auto » par produit dans le menu Vente ; le prix
  //   se règle alors tout seul (partie.prixAutoIntervalle…).
  // multiplicateurFortune : au départ, la fortune est multipliée par ce
  //   nombre (« crypto martienne »). Elle compte dans le score.
  // Chaque achat a aussi son badge dans la vitrine (sous la maquette), et
  // peut avoir une réplique de Benji et un titre TDN (même id).
  // L'ORDRE de cette liste est l'ordre d'affichage.
  greenwashing: {
    logo_vert:       { nom: "Logo vert", icone: "🌿",                   palier: 1, prix: 1000,
                       description: "Le même logo, mais en vert.",
                       reductionAffichee: 0.3, jaugeVerte: true, bonusDemande: 0.05,
                       logoVert: true, repeintArbres: true },
    tarification_dynamique: { nom: "Tarification dynamique", icone: "📈", palier: 2, prix: 5000,
                       description: "Le prix dépend de la demande, de ton humeur et du niveau de batterie du client.",
                       prixAuto: true },
    rapport_rse:     { nom: "Rapport RSE de 200 pages", icone: "📘",    palier: 2, prix: 10000,
                       description: "Personne ne le lira. C'est le but.",
                       reductionAffichee: 0.4, bonusDemande: 0.05,
                       ouvreRapport: true },
    influenceurs:    { nom: "Influenceurs green", icone: "🤳",          palier: 2, prix: 15000,
                       description: "Des influenceurs vantent nos produits « écoresponsables ». Depuis leur jet privé.",
                       bonusDemande: 0.1, brevesInfluenceurs: true },
    compensation_carbone: { nom: "Compensation carbone", icone: "🌱", palier: 2, prix: 20000,
                       description: "Nous plantons des arbres. Ailleurs. Sur un terrain qui n'existe pas encore.",
                       reductionAffichee: 0.2, arbreEnPot: true, bonusDemande: 0.1 },
    fondation:       { nom: "Fondation philanthropique", icone: "🎗️", palier: 2, prix: 25000,
                       description: "Une fondation à ton nom. Défiscalisée, évidemment.",
                       bonusDemande: 0.1, tauxDons: 0.001 },
    label_vert:      { nom: "Label « Vert certifié »", icone: "🏷️",     palier: 2, prix: 30000,
                       description: "Certifié vert par un organisme indépendant : nous. Collé sur chaque produit.",
                       reductionElasticite: 0.5, labelProduits: true },
    sponsor_cop:     { nom: "Sponsor de la COP", icone: "🎤", palier: 3, prix: 40000,
                       description: "Le sommet sur le climat, présenté par toi. Climatisé, évidemment.",
                       bonusDemande: 0.15, brevesRassurantes: true },
    arbre_par_vente: { nom: "Un arbre par produit vendu", icone: "🌳",  palier: 3, prix: 50000,
                       description: "Pour chaque produit vendu, nous promettons un arbre. Les promesses poussent très vite.",
                       bonusDemande: 0.05, compteurArbres: true },
    neutralite_2090: { nom: "« Neutralité carbone 2090 »", icone: "🌍", palier: 3, prix: 60000,
                       description: "Un engagement ferme, pour dans très longtemps.",
                       masqueJauge: true, bonusDemande: 0.1,
                       compteARebours: "2090-01-01", arbresPlastique: true },
    lobbying:        { nom: "Lobbying", icone: "🤝",                    palier: 3, prix: 80000,
                       description: "Un lobbyiste a fait relever le seuil légal de pollution. Ce qui était grave est devenu réglementaire.",
                       reductionAffichee: 0.25, relevementSeuil: 5 },
    billet_mars:     { nom: "Billet pour Mars", icone: "🚀",            palier: 4, prix: 150000,
                       description: "Un aller simple, pour toi seul. La planète, elle, reste ici.",
                       finMars: true, multiplicateurFortune: 1.5 }
  },

  // --- Événements ----------------------------------------------------
  // Ils tombent de temps en temps à partir de partie.evenementsPalier.
  // effet : "vitesse" (tous les bâtiments) ou "demande" (tous les
  //   produits), multipliée par « facteur » pendant dureeTicks.
  // prixPerte (facultatif) : le joueur peut payer pour éviter l'effet.
  //   Le prix vaut ce que l'effet lui ferait perdre (calculé sur ses
  //   gains de la dernière minute), multiplié par prixPerte. Il sort de la
  //   caisse ET de la fortune (le score). Sans prixPerte, l'effet
  //   s'applique tout de suite.
  // pollutionMin (facultatif) : l'événement ne tombe qu'au-delà de cette
  //   pollution (en %), et d'autant plus souvent qu'elle est haute.
  // Mots à remplacer dans les textes : {prix} {monnaie} {duree} {n}
  //   ({n} = la baisse en %, calculée depuis « facteur »).
  evenements: {
    greve: { nom: "Grève", icone: "✊", prixPerte: 0.25, effet: "vitesse", facteur: 0.5, dureeTicks: 60,
             texte: "Grève ! Les ouvriers réclament une prime de {prix} {monnaie}. Sinon, l'usine tourne {n} % moins vite pendant {duree}.",
             boutonPayer: "Payer la prime", boutonRefuser: "Laisser faire",
             messagePaye: "Prime versée. Les ouvriers reprennent le travail, les actionnaires reprennent des couleurs.",
             messageSubi: "Grève : l'usine tourne {n} % moins vite pendant {duree}. Les dividendes, eux, ne font jamais grève." },
    scandale: { nom: "Scandale", icone: "📰", prixPerte: 0.25, effet: "demande", facteur: 0.7, dureeTicks: 120,
             texte: "Scandale ! Une fuite toxique fait la une. Pour {prix} {monnaie}, les médias regarderont ailleurs. Sinon, la demande baisse de {n} % pendant {duree}.",
             boutonPayer: "Acheter le silence", boutonRefuser: "Assumer (un peu)",
             messagePaye: "Affaire classée. Le journaliste a été promu, très loin.",
             messageSubi: "Scandale : la demande baisse de {n} % pendant {duree}. Les clients reviendront : ils reviennent toujours." },
    canicule: { nom: "Canicule", icone: "🥵", effet: "vitesse", facteur: 0.8, dureeTicks: 60, pollutionMin: 40,
             messageSubi: "Canicule : les usines surchauffent et tournent {n} % moins vite pendant {duree}. Aucun rapport avec nous, évidemment." }
  },

  // --- Le monde autour de la maquette -----------------------------------
  // Une rangée d'arbres, une rivière et des oiseaux, qui s'abîment avec la
  // VRAIE pollution (le greenwashing ne trompe ni le ciel ni la rivière :
  // il repeint seulement les arbres). Voir monde.js.
  monde: {
    // Seuils de pollution (en % de la jauge) qui font passer le monde d'un
    // état au suivant : sous 15 % → état 0, de 15 à 35 % → état 1, etc.
    seuils: [15, 35, 60, 85],
    // L'image de l'arbre à chaque état (img/nature/arbre-<nom>.png).
    arbres: ["sain", "jauni", "sec", "mort", "souche"],
    // Chaque arbre a ses seuils décalés d'au plus ce nombre de points (en
    // plus ou en moins) : ils ne changent pas tous en même temps.
    ecartArbres: 6,
    // Avec un achat « repeintArbres », ces états-là sont repeints.
    arbresRepeints: ["sec", "mort"],
    arbrePeint: "peint",
    // Avec un achat « arbresPlastique », les souches deviennent :
    arbrePlastique: "plastique",
    // L'arbre en pot de l'achat « arbreEnPot » (un dessin, emoji).
    arbreEnPot: "🪴",
    // Nombre d'oiseaux dans le ciel, à chaque état.
    oiseaux: [5, 3, 1, 0, 0],
    // Nombre de poissons morts qui flottent sur la rivière, à chaque état.
    poissons: [0, 0, 0, 1, 3],
    // À partir de cet état, il pleut (de la pluie acide).
    etatPluie: 4
  },

  // --- Le rapport RSE ---------------------------------------------------
  // Les pages du rapport qu'on ouvre depuis la vitrine (achat « ouvreRapport »).
  // Une page = son numéro (affiché en bas), un titre et des lignes. Les mots entre accolades sont
  // remplacés par les VRAIS chiffres de la partie :
  //   {entreprise} {annee} {fortune} {vendus} {batiments} {cheminees}
  //   {duree} {pollutionAffichee} {pollutionReelle} {dons} {tauxDons} {monnaie}
  // image (facultatif) : quelques émojis en grand, comme une illustration.
  // annexe: true : la page est imprimée « en blanc sur blanc » (texte
  //   très pâle, il faut le sélectionner pour bien le lire).
  rapportRSE: [
    { numero: 1, titre: "Rapport de responsabilité sociétale {annee}",
      image: "🌳 🌳 🌳",
      lignes: ["{entreprise}",
               "200 pages d'engagements sincères.",
               "Imprimé sur papier recyclé à 3 %."] },
    { numero: 2, titre: "Le mot du Président",
      lignes: ["Chères parties prenantes,",
               "Cette année encore, nous avons placé la planète au cœur de notre stratégie. Juste à côté de la fortune, qui atteint {fortune} {monnaie}.",
               "La richesse ruisselle. Patience : elle finira bien par arriver en bas."] },
    { numero: 3, titre: "Nos chiffres clés",
      lignes: ["{vendus} produits vendus : autant de sourires.",
               "{batiments} sites industriels, dont {cheminees} équipés de cheminées dernier cri.",
               "Pollution mesurée : {pollutionAffichee} (mesurée par nos soins).",
               "Arbres plantés : 3 (photo en couverture)."] },
    { numero: 4, titre: "Notre engagement social",
      lignes: ["Dons aux associations : {dons} {monnaie}, soit {tauxDons} de la fortune. Chaque centime compte.",
               "Satisfaction des salariés : 100 % (sondage réalisé par la direction).",
               "{duree} d'activité sans un seul jour de grève, faute de syndicat."] },
    { numero: "5 à 186", titre: "Pages 5 à 186",
      lignes: ["Laissées blanches pour économiser le papier."] },
    { numero: 187, titre: "Annexe, page 187",
      annexe: true,
      lignes: ["Pollution réelle : {pollutionReelle}.",
               "Cette page n'existe pas."] }
  ],

  // --- Benji, le conseiller ----------------------------------------------
  // Un billet de 100 $ qui apparaît en bas à droite et vante, dans une
  // bulle, les vertus du marché (voir conseiller.js). Il tutoie le joueur.
  // Quand une liste contient plusieurs textes, il en choisit un au hasard.
  // Les mots entre accolades sont remplacés au moment où il parle.
  conseiller: {
    nom: "Benji",
    // Les délais, en secondes.
    premiereMaxime: 90,        // avant sa première maxime spontanée
    entreMaximesMin: 120,      // puis une maxime toutes les 2 à 3 minutes
    entreMaximesMax: 180,
    entreConseils: 45,         // au moins ce délai entre deux conseils
    memeConseil: 300,          // avant de redonner le MÊME conseil
    silenceMin: 20,            // pas de conseil ni de maxime moins de 20 s après sa dernière phrase
    // Durée d'affichage de la bulle : base + un peu par lettre, plafonnée.
    bulleBaseMs: 5000,
    bulleParLettreMs: 55,
    bulleMaxMs: 15000,

    // Réactions aux événements (une fois chacune, au moment où ça arrive).
    bienvenue: ["Bienvenue chez Trickle Down Industries ! Je suis Benji, ton conseiller. Glisse un bâtiment sur la grille : la richesse ne se crée pas toute seule. Enfin, si, mais il faut l'aider."],
    retour: ["Te revoilà ! Pendant ton absence, l'argent a continué de travailler. Lui, au moins.",
             "Rebonjour ! Tes usines n'ont pas pris de pause. Elles n'en ont pas le droit."],
    // Retour d'absence sans rien gagné ({duree} : « 5 h 9 min »).
    retourVide: ["{duree} d'absence, 0 $ gagné. Ton usine a fait exactement comme toi : rien.",
                 "{duree} sans rien vendre. Même les actionnaires commencent à s'inquiéter."],
    premierBatiment: ["Ton premier bâtiment ! Je suis ému. On dirait un petit marché qui s'ouvre."],
    demolition: ["Restructuration ! Les marchés adorent.",
                 "Démolir, c'est créer de la place pour la croissance. Schumpeter appelait ça la destruction créatrice. Moi j'appelle ça mardi."],
    palier: ["{nom} ! La croissance ne s'arrête jamais. Sauf à la fin.",
             "{nom} débloqué ! Ce n'est pas de la chance, c'est du mérite. Surtout du capital de départ."],
    // Un texte par achat de Communication (même id que dans « greenwashing »).
    greenwashing: {
      logo_vert:       "Superbe, ce logo vert ! Rien n'a changé, mais tout le monde se sent mieux. C'est ça, la magie du marketing.",
      rapport_rse:     "200 pages ! Personne ne les lira, mais tout le monde dira qu'il les a lues. Tu peux le feuilleter, il est en bas à gauche de la maquette.",
      neutralite_2090: "2090 ! D'ici là, on aura tous des voitures volantes. Le problème se réglera tout seul, c'est le marché qui le dit.",
      compensation_carbone: "Un arbre en pot ! Il compense tout. Ne lui demande pas comment, c'est un secret industriel.",
      tarification_dynamique: "Tarification dynamique ! Coche « Auto » dans le menu Vente : le prix monte quand ça se vend, baisse quand ça traîne. Un algorithme, c'est comme un patron, mais il ne dort jamais.",
      fondation: "Ta propre fondation ! Tu donnes un peu, l'État te rembourse beaucoup. La générosité, c'est rentable.",
      sponsor_cop: "Sponsor du sommet sur le climat ! Si tu ne peux pas battre les écolos, achète-leur un micro.",
      influenceurs: "Des influenceurs ! Ils ne savent pas ce qu'on fabrique, mais ils l'adorent. C'est ça, l'authenticité.",
      label_vert: "Notre propre label ! On s'est audités nous-mêmes : résultat excellent. Quelle surprise.",
      arbre_par_vente: "Un arbre par produit vendu ! Promettre ne coûte rien. Planter, si. Donc on promet.",
      lobbying: "Le seuil légal a été relevé ! On ne pollue pas plus qu'avant : c'est la loi qui pollue moins.",
      billet_mars: "Mars ! Pas d'air, pas d'eau, pas de syndicats. Le paradis."
    },
    // Quand la VRAIE pollution franchit un seuil (en % de la jauge).
    pollution: [
      { seuil: 25, texte: "Un peu de fumée ? C'est l'odeur de la prospérité." },
      { seuil: 50, texte: "La moitié de la jauge ! Rassure-toi : la planète a une résilience remarquable. Elle s'adaptera. Nous, on a déjà des actions dans la climatisation." },
      { seuil: 75, texte: "Les écolos s'agitent. Ignore-les : s'ils avaient raison, ils seraient riches." },
      { seuil: 90, texte: "Tout va très bien. Si quelque chose n'allait pas, le prix l'indiquerait." }
    ],
    // Quand on clique sur lui alors qu'il dort, puis s'il est renvoyé.
    reveil: ["Je suis de retour ! La croissance n'attend pas.", "Tu m'as manqué. Enfin, mes commissions m'ont manqué."],
    auRevoir: "D'accord, je me tais. Le marché, lui, ne dort jamais. Clique sur moi pour me réveiller.",

    // Conseils de jeu, donnés quand leur situation se présente (le code
    // qui reconnaît chaque situation est dans conseiller.js, au même nom).
    // {produit} = le nom du produit concerné.
    conseils: {
      batimentEnAttente: ["Un bâtiment en attente, c'est un actif qui dort. Il lui manque des ingrédients : construis à côté ce qu'il lui faut. La main invisible ne le fera pas pour toi.",
                          "Une de tes usines ne produit rien. Chez nous, on appelle ça un fonctionnaire. Donne-lui ses ingrédients."],
      monterPrix: ["« {produit} » s'arrache dès que ça sort de l'usine. Monte le prix ! Si les clients achètent tout, c'est que c'est trop bon marché."],
      stockQuiDort: ["Le stock de « {produit} » s'entasse dans la cour. Baisse un peu le prix, ou crée le besoin avec du marketing. Un stock qui ne se vend pas, c'est du capital immobilisé."],
      argentQuiDort: ["Tout cet argent qui dort sur ton compte ! Investis : un dollar qui ne travaille pas est un dollar paresseux."],
      agrandir: ["Plus de place ? Le marché n'a pas de limites, ta parcelle non plus. Agrandis-la !"]
    },

    // Maximes lancées de temps en temps, et quand on clique sur lui.
    maximes: [
      "Le saviez-tu ? Chaque dollar que tu gagnes finit par ruisseler vers les plus pauvres. Les premières gouttes sont attendues pour 2090.",
      "La pollution, c'est juste une externalité. Et ce qui est externe, par définition, ce n'est pas ton problème.",
      "Les impôts, c'est du vol. Les routes, en revanche, c'est gratuit.",
      "Un salarié heureux est un salarié trop payé.",
      "Ne dis pas « crise », dis « opportunité de marché ».",
      "La concurrence est saine. C'est pour ça qu'il faut la racheter le plus vite possible.",
      "Le marché s'autorégule. S'il ne le fait pas, c'est qu'il n'y a pas encore assez de marché.",
      "Si tu travailles dur, tu peux devenir riche. Si tu es déjà riche, c'est encore plus simple.",
      "L'État doit rester en dehors de l'économie. Sauf pour les subventions, là on est d'accord.",
      "Le PIB ne compte pas l'air pur. C'est donc qu'il ne vaut rien.",
      "Penser à long terme, c'est penser au prochain trimestre.",
      "Le changement climatique ? Encore un marché à conquérir.",
      "Moi, je suis un billet de 100 $. Ma seule valeur, c'est que tout le monde y croit. Comme pour le reste.",
      "Le ruissellement, c'est comme la gravité : ça marche à tous les coups. Sauf vers le bas.",
      "Une entreprise n'a qu'une responsabilité sociale : faire des profits. C'est un économiste qui l'a dit, alors c'est de la science."
    ]
  },

  // --- Le bandeau d'actualités -------------------------------------------
  // Une chaîne d'info en continu, en bas de l'écran (voir actualites.js).
  // À chaque tour du bandeau : d'abord les titres sur ce que le joueur
  // vient de faire (événements), puis un titre sur sa partie, puis un
  // titre de la ligne éditoriale (propagande), puis des brèves du monde,
  // qui empirent avec la VRAIE pollution.
  // Les mots entre accolades sont remplacés au moment de l'affichage.
  actualites: {
    vitesse: 70,       // vitesse du défilement, en pixels par seconde
    titresParTour: 5,  // nombre de titres par tour (au moins)
    secondesParTitre: 7, // sans animation : chaque titre reste affiché ce temps-là

    // Brèves du monde, une liste par état du monde (0 à 4, voir « monde »).
    breves: [
      [ "Météo : grand soleil et air pur. Profitez-en, ça ne durera pas.",
        "Un rapport de l'ONU alerte sur le climat. Le rapport a été classé.",
        "Sondage : 72 % des gens veulent consommer moins. 100 % veulent un nouveau téléphone.",
        "Une start-up lève 40 millions pour livrer des glaçons en 10 minutes.",
        "Sport : le match de ce soir est sponsorisé par une compagnie pétrolière." ],
      [ "Été record : 3 °C au-dessus des normales. Les ventes de ventilateurs s'envolent.",
        "Les abeilles se font rares. Des drones pollinisateurs bientôt en vente.",
        "Sécheresse : arrosage interdit, sauf pour les golfs.",
        "Un député propose de taxer la pollution. Il a été réélu ailleurs.",
        "Les marchés saluent une croissance « verte » (le graphique est vert)." ],
      [ "Canicule en avril : on parle désormais d'« été long ».",
        "La rivière change de couleur. Une marque de soda dépose la teinte.",
        "Les ours polaires déménagent : l'immobilier arctique s'envole.",
        "Pénurie d'eau : la bouteille atteint le prix d'un téléphone.",
        "Les assureurs excluent désormais « la météo » de leurs contrats." ],
      [ "Masques anti-pollution : la collection automne-hiver est arrivée.",
        "Évacuation des côtes : excellente nouvelle pour l'immobilier à l'intérieur des terres.",
        "Les derniers moineaux sont recherchés. Une récompense est offerte.",
        "Le gouvernement crée une commission chargée de réfléchir à une commission.",
        "Les milliardaires achètent des bunkers. Enfin un marché durable." ],
      [ "Pluies acides : pensez à rentrer votre voiture. Et vos poumons.",
        "Dernière heure : l'air respirable passe en abonnement premium.",
        "Les scientifiques n'ont plus rien à dire. Ils l'avaient dit.",
        "La Bourse bat son record historique. Personne pour le fêter dehors.",
        "Météo : brun, puis brun foncé. Une fusée de milliardaire décolle vers Mars (places limitées)." ]
    ],

    // Achat « brevesRassurantes » (Sponsor de la COP) : ces brèves
    // remplacent celles du monde, quel que soit son état.
    brevesRassurantes: [
      "Climat : tout va bien, rappelle le sommet sponsorisé par l'industrie.",
      "Météo : temps de saison. La saison est nouvelle, mais elle est de saison.",
      "Les scientifiques invités au sommet ont été remplacés par des experts plus optimistes.",
      "Un rapport conclut que la planète a déjà connu pire. Avant les humains, certes.",
      "Le sommet s'achève sur un accord ambitieux : se revoir l'an prochain.",
      "Selon nos sources, le ciel brun serait une tendance déco."
    ],
    // Achat « brevesInfluenceurs » : une de ces brèves à chaque tour.
    brevesInfluenceurs: [
      "Une influenceuse déballe 40 produits {entreprise} en direct : « Tellement écoresponsable. »",
      "Routine du matin : se lever à 5 h, méditer, commander un nouveau produit {entreprise}.",
      "« J'ai réduit mon empreinte carbone en achetant la version Pro », confie un influenceur.",
      "Vlog : 24 h dans la vie d'un produit {entreprise}. Spoiler : il finit à la décharge.",
      "Un influenceur plante un arbre en story. L'arbre a été retiré après le tournage."
    ],

    // Un titre sur la partie du joueur, à chaque tour (vrais chiffres :
    // {entreprise} {fortune} {vendus} {batiments} {monnaie}).
    partie: [
      "{entreprise} vaut désormais {fortune} {monnaie}. Les analystes parlent d'un « modèle ».",
      "{vendus} produits vendus par {entreprise} : la croissance est solide, selon la croissance.",
      "{batiments} usines {entreprise} en activité : l'emploi local progresse, les robots aussi.",
      "Interview : le PDG de {entreprise} explique qu'il s'est fait tout seul (avec un peu d'aide de papa).",
      "Grâce aux mines de {entreprise}, des milliers d'emplois ont été créés dans des pays défavorisés. Les enfants y apprennent un métier très tôt.",
      "Exploitation minière : les habitants remercient {entreprise} pour ce magnifique trou."
    ],

    // La ligne éditoriale de la chaîne : un titre de ce genre à chaque
    // tour, quel que soit l'état du monde. (Mêmes mots à remplacer que
    // « partie » ci-dessus.)
    propagande: [
      "Grâce à l'extraction du cobalt, des villages entiers ont désormais un accès direct à notre chaîne d'approvisionnement.",
      "Travail des enfants : une ONG s'indigne. Le secteur parle de « stages de découverte ».",
      "Délocalisation : l'usine part en Asie, le siège aux Bahamas. Seuls les problèmes restent ici.",
      "Un économiste rappelle que le salaire minimum détruit l'emploi.",
      "Les syndicats réclament des pauses. Un éditorialiste dénonce une dérive soviétique.",
      "Retraites : on vit plus vieux, on travaillera donc jusqu'au bout. C'est mathématique.",
      "Assurance chômage : les chômeurs sont priés de traverser la rue.",
      "Un député propose de nationaliser l'eau. On a retrouvé un exemplaire du Capital chez lui.",
      "Santé : un think tank propose de remplacer les hôpitaux par des cagnottes en ligne.",
      "Impôt sur la fortune : les milliardaires menacent de partir.",
      "Éditorial : « La solidarité, c'est le goulag avec des formulaires. »",
      "Les salariés demandent une augmentation. La direction offre un baby-foot et une charte des valeurs.",
      "Le ruissellement est confirmé : des gouttes ont été aperçues.",
      "Grève des transports : un chroniqueur réclame l'armée.",
      "Services publics « trop chers » : c'est la conclusion d'un rapport financé par des cliniques privées.",
      "Un pays nordique heureux malgré des impôts élevés : nos experts parlent d'une anomalie statistique.",
      "Aides sociales bientôt conditionnées à 15 heures de travail gratuit. Les aides aux entreprises restent sans condition, par respect.",
      "Le partage des richesses ? « Du communisme », répond un héritier de la troisième génération.",
      "Les dividendes battent un record. Les salaires restent « raisonnables », selon les dividendes.",
      "Les cotisations sociales s'appellent désormais « charges ». Les dividendes s'appellent toujours « mérite ».",
      "Le mur de Berlin est tombé il y a plus de 35 ans. Nos éditorialistes montent toujours la garde.",
      "Une infirmière demande des moyens. Un ministre lui conseille de « se réinventer ».",
      "Code du travail : 3 000 pages, beaucoup trop lourd. Nos conditions d'utilisation (80 pages) se lisent très bien.",
      "Débat : faut-il encore des congés payés ? Notre panel de six PDG est partagé entre « non » et « certainement pas »."
    ],

    // Titres quand le joueur fait quelque chose (montrés au tour suivant).
    premierBatiment: "Une nouvelle usine ouvre ses portes : « un projet d'avenir », assure le maire, actionnaire.",
    demolition: "Restructuration chez {entreprise} : le site est rasé, les salariés sont « libérés ».",
    agrandir: "{entreprise} s'agrandit ({n} × {n}). Le terrain était un parc ; il le reste dans nos cœurs.",
    palier: "{entreprise} change de dimension ({nom}). Ses concurrents dénoncent de la « concurrence déloyale », c'est-à-dire de la concurrence.",
    prixHausse: "Hausse du prix de « {produit} » : les clients saluent une montée en gamme.",
    prixBaisse: "« {produit} » en promotion : on va enfin pouvoir en racheter un deuxième.",
    nouvelleVersion: "{produit} : la nouvelle version est sortie. L'ancienne cesse mystérieusement de fonctionner.",
    // Un titre par achat de Communication (même id que dans « greenwashing »).
    greenwashing: {
      logo_vert:       "{entreprise} passe au vert. Les experts saluent un changement de logo historique.",
      rapport_rse:     "Le rapport RSE de {entreprise} (200 pages) salué par tous ceux qui ne l'ont pas lu.",
      neutralite_2090: "{entreprise} promet la neutralité carbone pour 2090. Les arbres sont priés de patienter.",
      compensation_carbone: "{entreprise} compense ses émissions en plantant un arbre. En pot. Il va très bien, merci.",
      tarification_dynamique: "{entreprise} adopte la tarification dynamique : les prix varient désormais selon la météo, l'humeur et la batterie du client.",
      fondation: "La Fondation {entreprise} remet un chèque géant à une association. Le chèque a coûté plus cher que le don.",
      sponsor_cop: "Le sommet sur le climat, présenté par {entreprise} : « une avancée historique », selon {entreprise}.",
      influenceurs: "Tendance : les influenceurs adoptent le mode de vie {entreprise}. Code promo PLANETE10.",
      label_vert: "{entreprise} obtient le label « Vert certifié ». Le jury, composé de {entreprise}, salue un travail exemplaire.",
      arbre_par_vente: "{entreprise} promet un arbre par produit vendu. Les pépiniéristes attendent toujours le bon de commande.",
      lobbying: "Le seuil légal de pollution relevé « pour simplifier la vie des entreprises ». {entreprise} salue une loi de bon sens.",
      billet_mars: "Le patron de {entreprise} s'envole pour Mars. « Je reviendrai quand ce sera réparé. »"
    },
    // Quand la fortune du joueur franchit un seuil.
    fortune: [
      { seuil: 10000,  texte: "{entreprise} dépasse les 10 000 {monnaie} : une réussite, de l'aveu même de {entreprise}." },
      { seuil: 100000, texte: "Le PDG de {entreprise} invité à donner une conférence sur le mérite." },
      { seuil: 250000, texte: "{entreprise} entre en Bourse. Le cours monte, l'air descend." }
    ]
  },

  // --- Le bilan de fin de partie ---------------------------------------
  // Une ligne par statistique de l'écran de fin (voir fin.js) : un
  // libellé, une valeur et une petite note ironique. Mots remplacés :
  //   {fortune} {duree} {vendus} {batiments} {communication} {dons} {tauxDons}
  //   {arbresVivants} {arbres} {plastique} {oiseaux} {pollutionReelle}
  //   {pollutionAffichee} {monnaie}
  // noteSiPlastique / noteSiMaquille : remplacent la note si le joueur a
  // des arbres en plastique / a acheté du greenwashing.
  bilanFin: [
    { libelle: "Fortune finale (ton score)", valeur: "{fortune} {monnaie}",
      note: "Un chiffre qui fait rêver. Personne ne dort plus, de toute façon." },
    { libelle: "Durée de la partie", valeur: "{duree}",
      note: "Il avait fallu 4,5 milliards d'années pour faire la planète." },
    { libelle: "Produits vendus", valeur: "{vendus}",
      note: "Tous encore sous garantie. La garantie, elle, a expiré." },
    { libelle: "Bâtiments construits", valeur: "{batiments}",
      note: "Autant d'emplois créés (pour des robots)." },
    { libelle: "Budget communication", valeur: "{communication} {monnaie}",
      note: "Budget dépollution : 0 {monnaie}. Un équilibre parfait." },
    { libelle: "Dons aux associations", valeur: "{dons} {monnaie}",
      note: "{tauxDons} de la fortune. Chaque centime a été compté." },
    { libelle: "Arbres encore debout", valeur: "{arbresVivants} sur {arbres}",
      note: "Les survivants sont en observation.",
      noteSiPlastique: "Sans compter les {plastique} arbres en plastique, garantis deux ans." },
    { libelle: "Oiseaux dans le ciel", valeur: "{oiseaux}",
      note: "Ils ont migré. Pour de bon." },
    { libelle: "Pollution réelle", valeur: "{pollutionReelle}",
      note: "Tu n'as même pas maquillé les chiffres. Une honnêteté rare.",
      noteSiMaquille: "Affichée : {pollutionAffichee}. L'écart a été jugé non significatif." }
  ],

  // --- Mode admin -----------------------------------------------------
  // Pour tester le jeu : on ouvre la page avec « ?admin » à la fin de
  // l'adresse (ex. index.html?admin). Voir admin.js. Rien de ce qui se
  // passe en mode admin n'est enregistré dans la vraie partie.
  admin: {
    vitesses: [1, 10, 60],      // boutons « vitesse × n »
    sauts: [1, 10, 30],         // boutons « + n minutes » de production d'un coup
    argent: [1000, 10000, 100000], // boutons « + n $ »
    // Le bilan d'absence de test (bouton « Bilan d'absence »).
    bilanTest: { dureeMs: 2 * 60 * 60 * 1000, argentGagne: 5000, pollutionAjoutee: 5 },

    // Scénarios tout prêts, photographiés pendant une partie simulée.
    // La grille est écrite ligne par ligne, une lettre par case
    // (« . » = case vide) ; la légende dit quel bâtiment et quelle
    // recette chaque lettre désigne (« bâtiment/recette », ou juste le
    // bâtiment s'il n'a pas de recette). Le reste (palier, annonces…)
    // est recalculé.
    legende: {
      a: "verrerie/bouteille",
      b: "verrerie/verre",
      c: "carriere_sable/extraire_sable",
      d: "mine_charbon/extraire_charbon",
      e: "fonderie/plaque_fer",
      f: "assemblage/panneau",
      g: "mine_fer/extraire_fer",
      h: "visserie/vis",
      i: "entrepot",
      j: "electromenager/lampe",
      k: "puits_petrole/extraire_petrole",
      l: "mine_cuivre/extraire_cuivre",
      m: "trefilerie/cable",
      n: "plasturgie/plastique",
      o: "electromenager/grille_pain",
      p: "fonderie/acier",
      q: "plasturgie/jouet",
      r: "usine_ecrans/ecran",
      s: "chaine_hightech/ordinateur",
      t: "usine_puces/puce",
      u: "carriere_silicium/extraire_silicium",
      v: "atelier_boitiers/boitier",
      w: "usine_batteries/batterie",
      x: "chaine_hightech/smartphone"
    },
    scenarios: [
      { id: "debut", nom: "Début de partie", description: "Une partie neuve, grille vide." },
      { id: "palier2", nom: "Palier 2 tout juste", description: "7 min : le palier 2 vient de s'ouvrir.",
        argent: 321, fortune: 16421, pollution: 4.2, ticksJoues: 451, produitsVendus: 1162, batimentsConstruits: 50,
        greenwashing: ["logo_vert"],
        grille: [
          "abcdefg.",
          "ghabege.",
          "cbiicab.",
          "fgffbfib",
          "gedfghb.",
          "cbfieag.",
          "degaiah.",
          "........"
        ] },
      { id: "palier3", nom: "Palier 3 tout juste", description: "19 min : l'électronique arrive, pollution 22 %.",
        argent: 35813, fortune: 80193, pollution: 22.5, ticksJoues: 1126, produitsVendus: 6241, batimentsConstruits: 100,
        greenwashing: ["logo_vert"],
        grille: [
          "abcdefggdj",
          "ghabegecbk",
          "cbiicabclm",
          "fgffbfibkn",
          "gedfghbinm",
          "cbfieagbim",
          "degaiahgdk",
          "mbcioggpok",
          "kciqjiincn",
          "kjjimqnoiq"
        ] },
      { id: "milieu", nom: "Mi-partie", description: "31 min : le palier 4 vient de s'ouvrir, pollution 52 %, la grille fait 11 × 11.",
        argent: 3805, fortune: 220365, pollution: 51.8, ticksJoues: 1835, produitsVendus: 12529, batimentsConstruits: 107,
        greenwashing: ["logo_vert"],
        grille: [
          "abcdefggdjl",
          "ghabegecbk.",
          "cbiicabclmc",
          "fgffbfibkn.",
          "gedfghbinmk",
          "cbfieagbim.",
          "degaiahgdk.",
          "mbcioggpok.",
          "kciqjiincn.",
          "kjjimqnoiq.",
          ".ilm....b.."
        ] },
      { id: "finProche", nom: "Fin proche", description: "43 min : pollution 90 %, grille pleine.",
        argent: 9954, fortune: 352314, pollution: 90.3, ticksJoues: 2561, produitsVendus: 22810, batimentsConstruits: 144,
        greenwashing: ["logo_vert"],
        grille: [
          "abcdefggdjlg",
          "ghabegecbkhc",
          "cbiicabclmci",
          "fgffbfibkndn",
          "gedfghbinmkn",
          "cbfieagbimrs",
          "degaiahgdktu",
          "mbcioggpokdn",
          "kciqjiincntk",
          "kjjimqnoiqut",
          "bilmslvibrcg",
          "dptciwlbixct"
        ] },
      { id: "derniereMinute", nom: "Dernières secondes", description: "45 min : pollution 99,5 %. La fin arrive dans une dizaine de secondes.",
        argent: 52461, fortune: 394821, pollution: 99.5, ticksJoues: 2706, produitsVendus: 24892, batimentsConstruits: 144,
        greenwashing: ["logo_vert"],
        grille: [
          "abcdefggdjlg",
          "ghabegecbkhc",
          "cbiicabclmci",
          "fgffbfibkndn",
          "gedfghbinmkn",
          "cbfieagbimrs",
          "degaiahgdktu",
          "mbcioggpokdn",
          "kciqjiincntk",
          "kjjimqnoiqut",
          "bilmslvibrcg",
          "dptciwlbixct"
        ] }
    ]
  },

  // --- Annonces --------------------------------------------------------
  // Messages affichés une seule fois, quand la pollution mondiale (en
  // points de jauge) ou la fortune atteint un seuil. Ranger par seuil
  // croissant. Ils annoncent les VRAIS seuils, même si le greenwashing
  // maquille la jauge. Ils vouvoient le joueur exprès : c'est l'entreprise
  // qui parle (l'interface, elle, tutoie). {argentDepart} est remplacé
  // par l'argent de départ.
  messagesPollution: [
    { seuil: 5,  texte: "Communiqué : nos cheminées produisent désormais des nuages. Un service gratuit offert aux riverains." },
    { seuil: 10, texte: "Record de croissance ! La rivière a changé de couleur." },
    { seuil: 20, texte: "Les oiseaux migrent plus tôt cette année. Nos analystes y voient un signe de dynamisme." },
    { seuil: 30, texte: "Pénurie d'eau potable dans la région : excellente nouvelle pour notre gamme de bouteilles." },
    { seuil: 40, texte: "Le soleil est voilé en permanence. Nos salariés économisent la crème solaire." },
    { seuil: 50, texte: "La moitié des espèces a disparu. L'autre moitié est en cours d'optimisation." },
    { seuil: 60, texte: "Les assureurs ne couvrent plus la région. Nous non plus, d'ailleurs." },
    { seuil: 70, texte: "Les saisons ont fusionné. Notre calendrier marketing en est grandement simplifié." },
    { seuil: 80, texte: "Évacuation des villes côtières. Le marché de la valise est en plein essor (nous n'en vendons pas)." },
    { seuil: 90, texte: "Les derniers scientifiques ont démissionné. Le conseil d'administration salue la fin des polémiques." },
    { seuil: 95, texte: "Il reste de l'air respirable pour quelques jours. Profitez-en, c'est en promotion." }
  ],
  messagesFortune: [
    { seuil: 5000,    texte: "Votre usine fait la une du journal local. Le journal local a été racheté. Par vous." },
    { seuil: 50000,   texte: "Votre fortune dépasse le PIB du village voisin. Le village voisin n'existe plus." },
    { seuil: 200000,  texte: "Vous entrez au classement des patrons les plus admirés. Admirés par qui, la question reste ouverte." },
    { seuil: 300000,  texte: "Votre fortune dépasse celle de votre arrière-grand-père, fondateur de l'entreprise. Comme lui, vous êtes parti de rien (et de {argentDepart} {monnaie})." }
  ],

  // --- Images des bâtiments ---------------------------------------------
  // Chaque bâtiment a son dessin : <dossier><id du bâtiment>.png (image
  // carrée, fond transparent, rendue avec Blender par outils/batiments_blender.py).
  // L'image fait 1,8 fois la largeur d'une case ; le coin avant de la case
  // est au point (50 %, 89,64 %) de l'image.
  // reperes : mesurés par le script Blender, en part de l'image (0 = bord
  //   haut ou gauche, 1 = bord bas ou droit) :
  //   haut : hauteur du point le plus haut du bâtiment (on y pose l'icône) ;
  //   cheminee : [x, y] du haut de la cheminée, d'où sort la fumée quand le
  //              bâtiment tourne (null : pas de cheminée, pas de fumée).
  images: {
    dossier: "img/batiments/",
    reperes: {
      fonderie:          { haut: 0.284, cheminee: [0.704, 0.284] },
      mine_fer:          { haut: 0.305, cheminee: null },
      entrepot:          { haut: 0.483, cheminee: null },
      chaine_hightech:   { haut: 0.209, cheminee: [0.720, 0.212] },
      centrale_gaz:      { haut: 0.310, cheminee: [0.500, 0.263] },
      data_center:       { haut: 0.373, cheminee: [0.689, 0.479] },
      usine_objets:      { haut: 0.315, cheminee: [0.720, 0.318] },
      puits_petrole:     { haut: 0.483, cheminee: null },
      carriere_sable:    { haut: 0.507, cheminee: null },
      bureau_marketing:  { haut: 0.233, cheminee: null },
      mine_charbon:      { haut: 0.305, cheminee: null },
      mine_cuivre:       { haut: 0.305, cheminee: null },
      carriere_silicium: { haut: 0.507, cheminee: null },
      visserie:          { haut: 0.337, cheminee: [0.704, 0.337] },
      verrerie:          { haut: 0.297, cheminee: [0.704, 0.297] },
      assemblage:        { haut: 0.284, cheminee: [0.704, 0.284] },
      trefilerie:        { haut: 0.310, cheminee: [0.704, 0.310] },
      plasturgie:        { haut: 0.284, cheminee: [0.704, 0.284] },
      electromenager:    { haut: 0.284, cheminee: [0.704, 0.284] },
      atelier_boitiers:  { haut: 0.284, cheminee: [0.704, 0.284] },
      usine_batteries:   { haut: 0.271, cheminee: [0.704, 0.271] },
      usine_puces:       { haut: 0.315, cheminee: [0.720, 0.318] },
      usine_ecrans:      { haut: 0.257, cheminee: [0.720, 0.260] }
    }
  },

  // Noms des types au pluriel (pour « Bonus pour tous les ateliers »).
  nomsTypesPluriel: {
    extracteur: "extracteurs",
    atelier: "ateliers",
    support: "supports"
  },

  // Noms affichés des types de bâtiment et de produit.
  nomsTypes: {
    extracteur: "Extracteur",
    atelier: "Atelier",
    support: "Support",
    matiere: "Matière première",
    composant: "Composant",
    fini: "Produit fini"
  },

  // --- Textes affichés -------------------------------------------------
  // Tous les textes de l'interface sont ici, pour pouvoir les réécrire
  // (ton ironique) sans toucher au code.
  // Les mots entre accolades, comme {n} ou {montant}, sont remplacés
  // par des valeurs au moment de l'affichage. {monnaie} est remplacé
  // par le texte « monnaie » ci-dessous.
  textes: {
    titre: "An idle game about capitalism made with an AI",
    // Langue : la mise en forme des nombres et des dates (« 1 234,5 »,
    // « 5 décembre 2026 »), les deux-points (espace avant en français),
    // et l'ordre du montant et de la monnaie (« 120 $ » ; « $120 » en anglais).
    locale: "fr-FR",
    // \u00A0 : une espace insécable (« 120 $ » ne se coupe jamais en fin de ligne).
    deuxPoints: "\u00A0: ",
    formatArgent: "{n}\u00A0{monnaie}",
    // Le bouton de langue (barre du haut) propose l'AUTRE langue.
    boutonLangue: "EN",
    aideLangue: "Play in English",
    // L'entreprise du joueur, et son logo dans la barre du haut.
    entreprise: "Trickle Down Industries",
    aideLogo: "La richesse ruisselle. Un jour.",
    aideLogoVert: "Le même logo, mais en vert. Les cheminées aussi, d'ailleurs.",
    // La vitrine des communications, à côté de la maquette.
    vitrine: "Communication de l'entreprise",
    etiquetteRapport: "Rapport RSE",
    aideRapport: "200 pages. Clique pour le lire, personne ne le saura.",
    pageRapport: "p. {n} / 200",
    pagePrecedente: "Page précédente",
    pageSuivante: "Page suivante",
    fermerRapport: "Refermer (soulagé)",
    compteARebours: "J−{n}",
    // Le rachat par un fonds d'investissement (voir partie.rachatSeuils).
    offreRachat: "Le fonds Vulture Capital Partners propose de racheter {entreprise} pour {prix} {monnaie}. Accepter termine la partie : ton score sera ta fortune, plus le prix de vente. Refuser : tu continues, et l'offre ne reviendra pas avant longtemps.",
    boutonVendreUsine: "Vendre l'usine",
    boutonRefuser: "Refuser",
    aideCompteARebours: "Neutralité carbone le {date}. Engagement ferme. Encore {n} jours à tenir.",
    compteAReboursFini: "Neutralité carbone : on y est presque.",
    // Le bandeau d'actualités (ses titres sont plus haut, dans « actualites »).
    chaine: "TDN",
    enDirect: "En direct",
    enPause: "En pause",
    aidePauseActualites: "Clique pour arrêter le bandeau (ou le relancer).",
    aideChaine: "Trickle Down News, la chaîne d'info indépendante. Détenue à 100 % par Trickle Down Industries.",
    actualites: "Actualités",
    // Benji, le conseiller (ses répliques sont plus haut, dans « conseiller »).
    aideConseiller: "Ton conseiller financier. Clique sur lui pour un conseil.",
    aideConseillerEndormi: "Benji dort. Clique sur lui pour le réveiller.",
    fermerBulle: "Fermer",
    faireTaireConseiller: "Faire taire Benji",
    monnaie: "$",
    argent: "Argent",
    fortune: "Fortune",
    aideFortune: "Fortune = tout l'argent gagné en vendant depuis le début, même s'il a été dépensé.",
    prochainPalier: "Prochain palier ({nom}) à {montant} {monnaie} de fortune",
    tousPaliers: "Tous les paliers sont débloqués",
    // Voisinage (bonus et pollution)
    vitesse: "Vitesse",
    pourcent: "{n}\u00A0%",
    // Bouton des animations (barre du haut). « auto » suit le réglage
    // « moins d'animations » du système.
    iconeAnimations: "✨",
    animationsAuto: "Animations : comme le système ({etat})",
    animationsOui: "Animations : activées",
    animationsNon: "Animations : désactivées",
    animationsSysteme: "le système les réduit",
    animationsSystemeNon: "activées",
    aideAnimations: "Clique pour changer.",
    // Bouton du son (barre du haut, sons.js).
    iconeSon: "🔊",
    iconeSonCoupe: "🔇",
    sonOui: "Son : activé",
    sonNon: "Son : coupé",
    aideSon: "Clique pour régler la musique et les bruitages.",
    reglagesSon: "Réglages du son",
    volumeMusique: "Musique",
    volumeBruitages: "Bruitages",
    couperSon: "Couper tout le son",
    iconeRapide: "▲",  // sur un bâtiment plus rapide que la normale
    iconeLent: "▼",    // sur un bâtiment ralenti
    aideVoisinage: "Les voisins d'une case sont les 4 cases qui touchent un de ses côtés. Choisis un bâtiment : chaque case vide affiche la vitesse qu'il y aurait.",
    effetBonus: "+{n} % grâce à : {nom}",
    effetPollution: "−{n} % à cause de la pollution de : {nom}",
    aucunEffet: "Aucun voisin ne l'influence.",
    boutiqueBonus: "Bonus +{n} % pour : {cibles} (voisins)",
    boutiquePollution: "Pollue : −{n} % à chaque voisin",
    tousLes: "tous les {type}",
    descriptionSupport: "Ne produit rien : améliore ses voisins.",
    descriptionMarketing: "Ne produit rien : augmente la demande de tous les produits.",
    boutiqueDemande: "Demande +{n} % pour tous les produits (où qu'il soit)",
    effetDemande: "Demande +{n} % pour tous les produits",
    effetPrixAuto: "Une case « Auto » par produit dans le menu Vente : le prix se règle tout seul.",
    boutiquePollutionMondiale: "Pollution mondiale : +{n} % par fabrication",

    // Pollution mondiale et greenwashing
    pollution: "Pollution mondiale",
    iconePollution: "🏭",
    aidePollution: "Monte à chaque fabrication. Ne baisse jamais.",
    chiffresReels: "Chiffres réels (en annexe, page 187) : {n} %",
    jaugeMasquee: "Neutralité carbone 2090 : en bonne voie ✓",
    communication: "Communication",
    aideCommunication: "Pour une image plus verte. La pollution, elle, ne change pas.",
    achatsPayables: "Achats à ta portée : {n}",
    // Petits écrans : la barre d'onglets du bas (onglets.js) et le menu ⚙.
    onglets: "Panneaux",
    ongletConstruire: "Construire",
    ongletVendre: "Vendre",
    ongletCommunication: "Communication",
    ongletDetails: "Détails",
    reglages: "Réglages",
    aideRepliPalier: "Clique sur le titre d'un palier pour replier ou rouvrir ses bâtiments.",
    greenwashingAchete: "Acquis ✓",
    effetAffichage: "Jauge affichée : −{n} %",
    effetSeuil: "La fin arrive à {n} % de pollution au lieu de 100 %",
    effetJaugeVerte: "Jauge repeinte en vert",
    effetMasque: "Remplace la jauge par un slogan",
    effetRepeint: "Les arbres secs et morts sont repeints en vert",
    effetPlastique: "Les souches deviennent des arbres en plastique",
    effetArbreEnPot: "Un jeune arbre en pot, bien en vue",
    effetDons: "Dons aux associations : {n} % de la fortune",
    effetBreves: "Le bandeau TDN n'annonce plus que des bonnes nouvelles",
    effetBrevesInfluenceurs: "Des influenceurs s'invitent dans le bandeau TDN",
    effetElasticite: "Les prix hauts font moins fuir les clients",
    effetLabel: "Un label vert sur chaque produit fini (tableau Vente)",
    effetCompteurArbres: "Un compteur d'arbres promis dans la vitrine",
    effetFinMars: "Termine la partie : tu pars avant la fin du monde, et ta fortune est convertie en crypto martienne (×{n})",
    confirmerMars: "Acheter « {nom} » pour {cout} {monnaie} ? La partie se termine : tu quittes la Terre, et ta fortune est convertie en crypto martienne (×{n}).",
    boutonPartir: "Partir",
    compteurArbres: "{n} promis",
    aideCompteurArbres: "Arbres promis : {n}. Arbres plantés : 0. Livraison prévue : bientôt.",
    greenwashingFait: "« {nom} » : l'opinion publique est rassurée.",
    dejaAchete: "Déjà acquis.",
    pasEncoreDisponible: "Pas encore disponible.",

    // Fin de partie : la une d'une édition spéciale de TDN (voir fin.js),
    // avec la courbe de la partie et le bilan (« bilanFin », plus haut).
    finJournal: "Trickle Down News",
    finEdition: "Édition spéciale du {date}. Prix : tout.",
    // La une de l'écran de fin, selon la fin (voir partie.une… et fin.js).
    // Mots à remplacer : {entreprise} {fortune} {duree} {pollutionAffichee}
    // {pollutionReelle} {prixRachat} {bonusMars} {monnaie}, et dans « partage »
    // (le texte copié pour partager son score) {lien} = partie.lienJeu.
    fins: {
      pollution: {
        titre: "Fin du monde : {entreprise} annonce des résultats record",
        texte: "La pollution mondiale a atteint {pollutionReelle}. Tu es la personne la plus riche d'une planète inhabitable.",
        message: "Félicitations, vos actionnaires sont ravis. Il n'en reste aucun.",
        partage: "J'ai mené {entreprise} jusqu'à {fortune} {monnaie} de fortune en {duree}. La planète, elle, est finie tout court. {lien}"
      },
      rapide: {
        titre: "Record de vitesse : {entreprise} achève la planète en {duree}",
        texte: "La pollution mondiale a atteint {pollutionReelle} en un temps record. Les analystes saluent une efficacité « sans précédent, et sans suite ».",
        message: "Félicitations : il fallait des millénaires, tu l'as fait pendant une pause café.",
        partage: "J'ai fini la planète en {duree} avec {entreprise} ({fortune} {monnaie} de fortune). Qui dit mieux ? {lien}"
      },
      maquillee: {
        titre: "Fin du monde : selon {entreprise}, la pollution « reste maîtrisée »",
        texte: "La jauge officielle affichait {pollutionAffichee}. La vraie a atteint {pollutionReelle}. La planète, elle, n'a pas lu le rapport RSE.",
        message: "Félicitations pour cette communication exemplaire. Il ne reste personne pour la lire.",
        partage: "J'ai mené {entreprise} jusqu'à {fortune} {monnaie} en {duree}. Pollution officielle : {pollutionAffichee}. Réelle : {pollutionReelle}. {lien}"
      },
      riche: {
        titre: "{entreprise}, première fortune d'une planète inhabitable",
        texte: "La pollution mondiale a atteint {pollutionReelle}, mais ta fortune atteint {fortune} {monnaie}. Il n'y a plus rien à acheter, mais quel chiffre.",
        message: "Félicitations : tu es riche. Dans une monnaie qui ne vaut plus rien.",
        partage: "J'ai mené {entreprise} jusqu'à {fortune} {monnaie} de fortune en {duree}. Il n'y a plus de planète pour les dépenser. {lien}"
      },
      mars: {
        titre: "Le patron de {entreprise} quitte la Terre : « Je reviendrai quand ce sera réparé »",
        texte: "Tu as pris un aller simple pour Mars. Convertie en crypto martienne, ta fortune vaut maintenant {fortune} {monnaie} (+{bonusMars} {monnaie} au décollage). Pollution laissée derrière toi : {pollutionReelle}. Quelqu'un d'autre s'en occupera.",
        message: "Félicitations : tu as gagné. Au sens où tu es le seul à partir.",
        partage: "J'ai mené {entreprise} jusqu'à {fortune} {monnaie} en {duree}, puis je suis parti sur Mars. La Terre ? Pas mon problème. {lien}"
      },
      rachat: {
        titre: "{entreprise} rachetée par Vulture Capital : « des synergies »",
        texte: "Tu as vendu l'usine pour {prixRachat} {monnaie} et tu t'es retiré à temps. Les cheminées fument toujours, mais ce n'est plus ton problème.",
        message: "Félicitations : tu as vendu au plus haut. Les acheteurs hériteront du reste.",
        partage: "J'ai revendu {entreprise} pour {prixRachat} {monnaie} ({fortune} {monnaie} de fortune) en {duree}. La pollution est livrée avec. {lien}"
      }
    },
    finAbsence: "C'est arrivé pendant ton absence : ton usine a fini le travail sans toi.",
    finLegende: "Notre graphique préféré : tout monte.",
    finCourbeFortune: "Fortune",
    finCourbePollution: "Pollution",
    finCourbeDebut: "Début",
    finCourbeDescription: "Courbe de la partie : la fortune monte jusqu'à {fortune} {monnaie} pendant que la pollution monte jusqu'à {pollutionReelle}, en {duree}.",
    finBilanTitre: "Le bilan en chiffres",
    finCopier: "Copier mon bilan",
    finCopie: "Bilan copié !",
    finCopieRatee: "Copie impossible ici : sélectionne le texte ci-dessus pour le copier.",
    finRecord: "Meilleur score : {montant} {monnaie}",
    finNouveauRecord: "Nouveau record ! (ancien : {montant} {monnaie})",
    finPremierRecord: "Premier record enregistré.",
    finAnnexe: "Les chiffres réels étaient en annexe, page 187.",
    nouvellePlanete: "Nouvelle planète",
    partieTerminee: "La partie est terminée.",

    // Obsolescence
    version: "Version actuelle",
    versionOriginale: "originale",
    sortirVersion: "Sortir « {nom} » — {cout} {monnaie}",
    aideVersion: "Chaque version : prix +{n} % du prix de base, sans faire fuir les clients. Le stock de l'ancienne version devient invendable et part à la benne (ce qui pollue).",
    confirmerVersion: "Sortir « {nom} » pour {cout} {monnaie} ? Tout le stock de l'ancienne version (actuellement {n}) partira à la benne.",
    confirmerAchat: "Acheter « {nom} » pour {cout} {monnaie} ?",
    toutesVersions: "Toutes les versions sont sorties. Pour l'instant.",
    versionSortie: "« {nom} » est sorti ! {n} ancien(s) exemplaire(s) part(ent) à la benne.",
    aucuneVersion: "Ce produit n'a pas de nouvelle version.",
    secondes: "s",
    minutes: "min",
    heures: "h",

    // Sauvegarde et retour après une absence
    bilanTitre: "Pendant ton absence",
    bilanTexte: "Ton usine a tourné toute seule pendant {duree}. Gain : {montant} {monnaie}.",
    bilanPollution: "Pollution mondiale : +{n} %.",
    bilanPlafond: "(Les gains hors ligne sont limités à {duree}.)",
    // Un événement en cours (bandeau du haut, voir interface.js).
    evenementVitesse: "usines −{n} %",
    evenementDemande: "demande −{n} %",
    evenementReste: "encore {duree}",
    evenementScore: "(Payer baisse aussi ta fortune, donc ton score.)",
    bilanPause: "À {n} % de pollution, l'usine s'est mise en pause : la fin du monde, ça se regarde en direct.",
    bilanOk: "Reprendre la partie",
    sauvegardeIllisible: "Sauvegarde illisible : une nouvelle partie commence. (Une copie de l'ancienne a été gardée.)",
    sauvegardeImpossible: "Impossible de sauvegarder dans ce navigateur : quitte la navigation privée, sinon la partie sera perdue à la fermeture de l'onglet.",
    autreOnglet: "Le jeu est ouvert dans un autre onglet : cet onglet ne sauvegarde plus. Ferme-le.",

    // Boutique
    boutique: "Construire",
    demolir: "Démolir",
    iconeDemolir: "🧨",
    annuler: "Annuler (Échap)",
    annulerCourt: "Annuler", // sous la vignette, sur un petit écran
    iconeAnnuler: "✕",
    aideDemolir: "Rembourse la moitié du prix.",
    aideBoutique: "Glisse un bâtiment jusqu'à une case vide pour le construire. Ou clique dessus, puis garde le bouton appuyé sur la grille pour couvrir une zone.",

    // Panneau d'information
    infoTitre: "Détails",
    aucuneSelection: "Clique sur un bâtiment ou sur un produit pour voir comment il est fabriqué.",
    // Le tableau de bord du panneau Détails (quand rien n'est choisi).
    tableauBord: "Ton empire",
    meilleursProduits: "Ce qui rapporte le plus",
    aucuneVente: "Rien ne se vend pour l'instant.",
    batimentsArret: "⚠️ Bâtiments à l'arrêt, faute de matières : {n} (voir)",
    aucunArret: "Tous les bâtiments tournent.",
    prochainPalierDans: "{nom} dans environ {duree}, à ce rythme.",
    prochainPalierSansGains: "{nom} : il faut d'abord vendre quelque chose.",
    iconeDetails: "🔎",
    recette: "Recette",
    choisirRecette: "Choisir une recette",
    menuDemolir: "Démolir (+{montant})",
    menuDeplacer: "Déplacer",
    iconeDeplacer: "✋",
    progression: "Progression",
    enAttente: "En attente de matières",
    fabricationDe: "Comment fabriquer : {nom}",
    fabriquePar: "fabriqué par",
    extraitPar: "extrait par",
    aucuneRecette: "aucun bâtiment ne le fabrique",
    utiliseDans: "Sert à fabriquer",
    utiliseNulle: "Ne sert à rien d'autre qu'à être vendu.",

    // Menu Vente
    vente: "Vente",
    aideVente: "Les produits cochés sont vendus automatiquement, dans la limite de la demande. Plus le prix est haut, moins les clients achètent. Clique sur un nom pour sa fabrication et ses nouvelles versions.",
    produit: "Produit",
    quantite: "Stock",
    matieresEtComposants: "Matières et composants ({n})",
    aideMatieresRepliees: "Clique pour montrer ou cacher les matières et composants. Ceux que tu vends restent toujours visibles.",
    vendre: "Vendre",
    prix: "Prix",
    demande: "Demande",
    parSeconde: "{n}\u00A0/s",
    prixMoins: "−",
    prixPlus: "+",
    baisserPrix: "Baisser le prix",
    monterPrix: "Monter le prix",
    vendreAuto: "Vendre automatiquement",
    prixAuto: "Auto",
    prixAutoLibelle: "Prix auto",
    aidePrixAuto: "<p><strong>Prix automatique</strong></p><p>Le prix monte quand le stock se vide et baisse quand il s'accumule : tout ce que tu produis se vend, au prix le plus haut possible. Un clic sur − ou + reprend la main.</p>",
    gains: "Gains",
    gainsNuls: "–", // aucune vente ces dernières secondes
    aideMarge: "Demande = ce que les clients achètent par seconde à ce prix. Gains = argent que rapportent chaque seconde les ventes de ce produit (moyenne des dernières secondes). Au survol : la marge par unité (prix − valeur des ingrédients) ; si elle est négative, mieux vaut vendre les ingrédients (ouvre « Matières et composants » en bas du tableau).",
    bonusDemandeTotal: "Demande de tous les produits : +{n} % (marketing et image de marque).",
    detailPrix: "{n} % du prix de base",
    detailMarge: "Marge par unité : {marge} (ingrédients : {cout} {monnaie})",
    prixMin: "Prix minimum atteint.",
    prixMax: "Prix maximum atteint.",

    // Agrandissement de la grille
    agrandir: "Agrandir\u00A0: {n}\u00A0×\u00A0{n}",
    iconeAgrandir: "⤢",
    grilleMaximale: "Taille maximale atteinte",
    confirmerAgrandissement: "Agrandir la grille à {n} × {n} pour {cout} {monnaie} ?",
    grilleAgrandie: "La grille fait maintenant {n} × {n} cases.",

    // Grille et confirmations
    aideDepart: "Glisse un bâtiment de la liste jusqu'à une case vide. Glisse un bâtiment posé pour le déplacer.",
    aideDepartDoigt: "Touche un bâtiment dans Construire, puis une case vide. Glisse un bâtiment posé pour le déplacer. Pour démolir : 🧨, au bout de la liste.",
    aideDeplacerDoigt: "Déplacer : touche la case d'arrivée (ou sa propre case pour annuler).",
    aideDeplacer: "Déplacer : clique sur la case d'arrivée (au clavier : flèches, puis Entrée). Échap pour annuler.",
    aideClavierGrille: "Au clavier : les flèches promènent le curseur, Entrée construit ou choisit, Suppr démolit, la touche Menu (ou Maj+F10) ouvre le menu du bâtiment.",
    nomCase: "{nom} ({x}, {y})",
    caseVide: "Case vide",
    modeConstruction: "Construire : {nom}. Clique sur une case, ou garde appuyé et glisse pour une zone.",
    modeDemolition: "Démolir : clique sur un bâtiment, ou garde appuyé et glisse pour une zone.",
    confirmerConstruction: "Construire {n} × {nom} pour {cout} {monnaie} ?",
    confirmerDemolition: "Démolir {n} bâtiment(s) ? Remboursement : {montant} {monnaie}. Les fabrications en cours seront perdues.",
    oui: "Valider",
    // Le bouton de confirmation dit l'action (au lieu de « Valider »).
    boutonConstruire: "Construire",
    boutonDemolir: "Démolir",
    boutonAgrandir: "Agrandir",
    boutonAcheter: "Acheter",
    boutonNouvelleVersion: "Lancer la version",
    // Lecteurs d'écran.
    allerAuJeu: "Aller au jeu",
    maquette: "Maquette de l'usine",
    pauseBandeau: "pause du bandeau d'actualités",
    non: "Annuler",
    batimentsConstruits: "{n} bâtiment(s) construit(s).",
    batimentsDemolis: "{n} bâtiment(s) démoli(s). Remboursé : {montant} {monnaie}.",
    batimentDeplace: "Bâtiment déplacé.",
    recetteChangee: "Recette changée. (Les ingrédients de la fabrication en cours sont perdus.)",
    recetteInvalide: "Ce bâtiment ne sait pas faire cette recette.",
    pasAssezArgent: "Pas assez d'argent : il faut {cout} {monnaie}.",
    aucuneCaseVide: "Aucune case vide dans cette zone : glisse sur des cases libres.",
    aucunBatiment: "Aucun bâtiment dans cette zone : glisse sur des bâtiments à démolir.",

    // Mode admin (voir admin.js)
    adminOuvrir: "🛠 Admin",
    adminAide: "Bac à sable : rien n'est enregistré dans ta vraie partie, ni dans ton record.",
    adminScenarios: "Scénarios",
    adminReglages: "Réglages",
    adminArgent: "+{n} {monnaie}",
    adminPollution: "Pollution réelle : {n} %",
    adminPalier: "Palier suivant",
    adminEvenement: "Événement",
    adminAgrandir: "Agrandir la grille",
    adminCommunication: "Communication achetée",
    adminTemps: "Temps",
    adminVitesse: "× {n}",
    adminSauter: "+{n} min",
    adminMoments: "Moments",
    adminFin: "Écran de fin",
    adminBilan: "Bilan d'absence",
    adminBenji: "Benji parle",
    adminBreves: "Nouvelles brèves",
    adminRecommencer: "Recommencer le bac à sable",
    adminQuitter: "Revenir à ma vraie partie"
  }
};
