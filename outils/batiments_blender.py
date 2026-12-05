# =====================================================================
# batiments_blender.py : fabrique les images des bâtiments du jeu.
# ---------------------------------------------------------------------
# À lancer DANS Blender (onglet Scripting, ou via l'add-on MCP), ou
# sans ouvrir Blender, pour refaire seulement certains bâtiments :
#   blender -b -P outils/batiments_blender.py -- data_center centrale_gaz
# (sans nom après « -- » : tous les bâtiments).
# Le script n'est pas utilisé par le jeu : il sert seulement à refaire
# les images (img/batiments/*.png) si on change un bâtiment.
#
# Principe : une scène vide, une caméra orthographique réglée comme la
# vue isométrique du CSS (rotateX(60deg) rotateZ(45deg)), un sol qui ne
# garde que les ombres, puis, pour chaque bâtiment, un petit modèle
# fabriqué ici avec des boîtes et des cylindres, rendu en PNG
# transparent de 320 × 320 pixels.
#
# Repères (dans Blender) : une case fait 1 × 1, centrée en (0, 0).
# L'axe X va vers l'est (la droite de la case dans le jeu), l'axe −Y
# vers le sud (le bas de la case). On voit donc les faces sud et est.
#
# Le script écrit aussi img/batiments/reperes.json : pour chaque
# bâtiment, où se trouve le haut de sa cheminée dans l'image (pour la
# fumée) et le haut du bâtiment (pour l'icône et les objets qui sortent).
# =====================================================================

import bpy
import math
import json
import os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

DOSSIER = r"D:\An idle game about capitalism made with an AI\img\batiments"

# Couleurs des bâtiments : les mêmes que dans js/data.js.
COULEURS = {
    "mine_fer": "#8a8a8a", "mine_charbon": "#555555", "carriere_sable": "#d8c27a",
    "fonderie": "#b5562b", "visserie": "#6b7b8c", "verrerie": "#7ec8d8",
    "assemblage": "#4a7a3a", "entrepot": "#a0522d",
    "mine_cuivre": "#b87333", "puits_petrole": "#2b2b2b", "carriere_silicium": "#9aa5b1",
    "trefilerie": "#d9822b", "plasturgie": "#e04f9f", "usine_puces": "#3a6ea5",
    "electromenager": "#c9a227", "bureau_marketing": "#d36ba6",
    "atelier_boitiers": "#5f6b73", "usine_ecrans": "#1f8a8a", "usine_batteries": "#6a994e",
    "chaine_hightech": "#7b2cbf",
    "centrale_gaz": "#8d99ae", "data_center": "#2b4c7e", "usine_objets": "#e07a2f",
}


# ---------------------------------------------------------------------
# La scène : caméra, lumière, sol qui ne garde que les ombres
# ---------------------------------------------------------------------

def preparer_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    # Caméra orthographique = vue du CSS rotateX(60deg) rotateZ(45deg).
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 1.8
    cam_data.shift_y = 0.2
    cam = bpy.data.objects.new("Cam", cam_data)
    sc.collection.objects.link(cam)
    cam.rotation_euler = (math.radians(60), 0, math.radians(45))
    direction = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))
    cam.location = -direction * 20
    sc.camera = cam

    sc.render.engine = "CYCLES"
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 320
    sc.render.resolution_y = 320
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"

    # Lumière : un soleil et un ciel doux.
    soleil_data = bpy.data.lights.new("Soleil", "SUN")
    soleil_data.energy = 3.2
    soleil_data.angle = math.radians(6)
    soleil = bpy.data.objects.new("Soleil", soleil_data)
    sc.collection.objects.link(soleil)
    soleil.rotation_euler = (math.radians(50), 0, math.radians(-30))
    monde = bpy.data.worlds.new("Monde")
    sc.world = monde
    monde.use_nodes = True
    monde.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.82, 0.88, 1)
    monde.node_tree.nodes["Background"].inputs[1].default_value = 0.9

    # Sol « attrape-ombres » : seule l'ombre des bâtiments reste dans l'image.
    me = bpy.data.meshes.new("Sol")
    me.from_pydata([(-1.5, -1.5, 0), (1.5, -1.5, 0), (1.5, 1.5, 0), (-1.5, 1.5, 0)], [], [(0, 1, 2, 3)])
    sol = bpy.data.objects.new("Sol", me)
    sc.collection.objects.link(sol)
    sol.is_shadow_catcher = True


# ---------------------------------------------------------------------
# Couleurs et matières
# ---------------------------------------------------------------------

def lineaire(hexa, facteur=1.0):
    """'#b5562b' → couleur linéaire (ce qu'attend Blender), assombrie si facteur < 1."""
    def canal(c):
        c = int(c, 16) / 255
        c = c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        return min(1.0, c * facteur)
    return (canal(hexa[1:3]), canal(hexa[3:5]), canal(hexa[5:7]), 1.0)

_cache = {}

def matiere(nom, couleur, rugosite=0.7, metal=0.0, emission=0.0):
    """Matière simple (couleur unie). couleur : '#rrggbb' ou tuple linéaire."""
    cle = (nom, str(couleur), rugosite, metal, emission)
    if cle in _cache:
        return _cache[cle]
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    rgba = lineaire(couleur) if isinstance(couleur, str) else couleur
    p.inputs["Base Color"].default_value = rgba
    p.inputs["Roughness"].default_value = rugosite
    p.inputs["Metallic"].default_value = metal
    if emission > 0:
        p.inputs["Emission Color"].default_value = rgba
        p.inputs["Emission Strength"].default_value = emission
    _cache[cle] = m
    return m

def brique(couleur):
    """Mur de briques dans la couleur du bâtiment (joints clairs)."""
    cle = ("brique", couleur)
    if cle in _cache:
        return _cache[cle]
    m = bpy.data.materials.new("Brique " + couleur)
    m.use_nodes = True
    arbre = m.node_tree
    p = arbre.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value = 0.85
    coord = arbre.nodes.new("ShaderNodeTexCoord")
    separe = arbre.nodes.new("ShaderNodeSeparateXYZ")
    somme = arbre.nodes.new("ShaderNodeMath"); somme.operation = "ADD"
    combine = arbre.nodes.new("ShaderNodeCombineXYZ")
    briques = arbre.nodes.new("ShaderNodeTexBrick")
    briques.inputs["Scale"].default_value = 9.0
    briques.inputs["Mortar Size"].default_value = 0.012
    briques.inputs["Color1"].default_value = lineaire(couleur)
    briques.inputs["Color2"].default_value = lineaire(couleur, 0.78)
    briques.inputs["Mortar"].default_value = lineaire(couleur, 1.6)
    arbre.links.new(coord.outputs["Object"], separe.inputs[0])
    arbre.links.new(separe.outputs[0], somme.inputs[0])
    arbre.links.new(separe.outputs[1], somme.inputs[1])
    arbre.links.new(somme.outputs[0], combine.inputs[0])
    arbre.links.new(separe.outputs[2], combine.inputs[1])
    arbre.links.new(combine.outputs[0], briques.inputs["Vector"])
    arbre.links.new(briques.outputs["Color"], p.inputs["Base Color"])
    _cache[cle] = m
    return m

def toles(couleur):
    """Bardage en tôle ondulée (bandes verticales)."""
    cle = ("tole", couleur)
    if cle in _cache:
        return _cache[cle]
    m = bpy.data.materials.new("Tole " + couleur)
    m.use_nodes = True
    arbre = m.node_tree
    p = arbre.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value = 0.5
    p.inputs["Metallic"].default_value = 0.3
    coord = arbre.nodes.new("ShaderNodeTexCoord")
    onde = arbre.nodes.new("ShaderNodeTexWave")
    onde.wave_type = "BANDS"; onde.bands_direction = "DIAGONAL"
    onde.inputs["Scale"].default_value = 14
    rampe = arbre.nodes.new("ShaderNodeValToRGB")
    rampe.color_ramp.elements[0].color = lineaire(couleur, 0.8)
    rampe.color_ramp.elements[1].color = lineaire(couleur, 1.1)
    arbre.links.new(coord.outputs["Object"], onde.inputs["Vector"])
    arbre.links.new(onde.outputs["Fac"], rampe.inputs[0])
    arbre.links.new(rampe.outputs["Color"], p.inputs["Base Color"])
    _cache[cle] = m
    return m

VITRE = None
GRIS_TOIT = None
SOMBRE = None
ROUGE = None
BLANC = None
BETON = None

def matieres_communes():
    global VITRE, GRIS_TOIT, SOMBRE, ROUGE, BLANC, BETON
    VITRE = matiere("Vitre", "#f3d9a0", rugosite=0.2, emission=0.45)      # fenêtres éclairées
    GRIS_TOIT = matiere("Toit", "#7d8287", rugosite=0.45, metal=0.5)
    SOMBRE = matiere("Sombre", "#2c2f33", rugosite=0.6)
    ROUGE = matiere("Rouge", "#c0392b", rugosite=0.6)
    BLANC = matiere("Blanc", "#eeeeea", rugosite=0.6)
    BETON = matiere("Beton", "#b9b6ad", rugosite=0.9)


# ---------------------------------------------------------------------
# Formes de base
# ---------------------------------------------------------------------

def objet(nom, sommets, faces, matieres, index_matieres=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(sommets, [], faces)
    for m in matieres:
        me.materials.append(m)
    if index_matieres:
        for i, poly in enumerate(me.polygons):
            poly.material_index = index_matieres[i]
    me.update()
    ob = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(ob)
    ob["batiment"] = True
    return ob

def boite(cx, cy, sx, sy, z0, h, m, rotation=0.0):
    """Boîte de centre (cx, cy), de taille sx × sy, de z0 à z0 + h."""
    x0, x1, y0, y1 = -sx / 2, sx / 2, -sy / 2, sy / 2
    s = [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0),
         (x0, y0, h), (x1, y0, h), (x1, y1, h), (x0, y1, h)]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)]
    ob = objet("boite", s, f, [m])
    ob.location = (cx, cy, z0)
    ob.rotation_euler = (0, 0, rotation)
    return ob

def cylindre(cx, cy, r, z0, h, m, segments=20, axe="Z"):
    s, f = [], []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        s.append((r * math.cos(a), r * math.sin(a), 0))
        s.append((r * math.cos(a), r * math.sin(a), h))
    for i in range(segments):
        j = (i + 1) % segments
        f.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    f.append(tuple(2 * i + 1 for i in range(segments)))
    f.append(tuple(2 * i for i in reversed(range(segments))))
    ob = objet("cylindre", s, f, [m])
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.location = (cx, cy, z0)
    if axe == "X":
        ob.rotation_euler = (0, math.radians(90), 0)
    elif axe == "Y":
        ob.rotation_euler = (math.radians(90), 0, 0)
    return ob

def cone(cx, cy, r, z0, h, m, segments=24):
    s = [(0, 0, h)]
    for i in range(segments):
        a = 2 * math.pi * i / segments
        s.append((r * math.cos(a), r * math.sin(a), 0))
    f = [(0, 1 + i, 1 + (i + 1) % segments) for i in range(segments)]
    ob = objet("cone", s, f, [m])
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.location = (cx, cy, z0)
    return ob

def voute(cx, cy, sx, sy, z0, hauteur, m, segments=16):
    """Toit en voûte (demi-cylindre aplati), dans la longueur des X."""
    x0, x1 = cx - sx / 2, cx + sx / 2
    s = []
    for i in range(segments + 1):
        a = math.pi * i / segments
        y = cy + (sy / 2) * math.cos(a)
        z = z0 + hauteur * math.sin(a)
        s.append((x0, y, z))
        s.append((x1, y, z))
    f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(segments)]
    f.append(tuple(2 * i for i in range(segments + 1)))
    f.append(tuple(2 * i + 1 for i in reversed(range(segments + 1))))
    ob = objet("voute", s, f, [m])
    for p in ob.data.polygons[:segments]:
        p.use_smooth = True
    return ob

def cheminee(cx, cy, r, z0, h, segments=4):
    """Grande cheminée d'usine rayée rouge et blanc. Renvoie le point du haut."""
    hauteur_bande = h / segments
    for i in range(segments):
        cylindre(cx, cy, r * (1 - 0.06 * i), z0 + i * hauteur_bande, hauteur_bande,
                 ROUGE if i % 2 == 0 else BLANC)
    cylindre(cx, cy, r * 0.8, z0 + h, 0.02, SOMBRE)
    return (cx, cy, z0 + h + 0.02)

def sheds(cx, cy, sx, sy, z0, nombre, hauteur, m_toit):
    """Toit en dents de scie : des prismes dont la pente en tôle regarde
    le sud (vers la caméra) et la face verticale vitrée regarde le nord,
    comme dans les vraies usines."""
    profondeur = sy / nombre
    verriere = matiere("Verriere", "#9fb7c4", rugosite=0.15, metal=0.2)
    for i in range(nombre):
        y0 = cy - sy / 2 + i * profondeur
        y1 = y0 + profondeur
        x0, x1 = cx - sx / 2, cx + sx / 2
        s = [(x0, y0, z0), (x1, y0, z0), (x0, y1, z0), (x1, y1, z0),
             (x0, y1, z0 + hauteur), (x1, y1, z0 + hauteur)]
        f = [(0, 1, 5, 4),      # pente du toit (vers la caméra)
             (3, 2, 4, 5),      # verrière (vers le nord)
             (0, 4, 2), (1, 3, 5)]
        objet("shed", s, f, [m_toit, verriere], [0, 1, 0, 0])
        # Une arête claire en haut de chaque dent : on lit mieux le relief.
        boite(cx, y1 - 0.006, sx, 0.012, z0 + hauteur - 0.006, 0.012, matiere("Arete", "#c4c8cc", 0.4, 0.5))

def porte_quai(cx, z0, largeur, hauteur, y_face):
    """Porte de quai (rideau métallique) sur la face sud."""
    boite(cx, y_face - 0.004, largeur, 0.012, z0, hauteur, SOMBRE)
    for k in range(3):
        boite(cx, y_face - 0.012, largeur * 0.92, 0.006, z0 + hauteur * (0.2 + 0.28 * k), 0.012,
              matiere("Rail", "#6a6f75", metal=0.6))

def fenetres_est(x_face, cy, largeur, z, hauteur):
    """Bande de fenêtres éclairées sur la face est."""
    boite(x_face + 0.004, cy, 0.01, largeur, z, hauteur, VITRE)

def fenetres_sud(cx, y_face, largeur, z, hauteur):
    boite(cx, y_face - 0.004, largeur, 0.01, z, hauteur, VITRE)


# ---------------------------------------------------------------------
# Les modèles (un par famille de bâtiments)
# ---------------------------------------------------------------------
# Chacun renvoie le point du haut de la cheminée (ou None) et la
# hauteur du point le plus haut du bâtiment.

def usine_sheds(couleur, h=0.5, cheminees=1, extra=None):
    """Atelier classique : murs de briques, toit en sheds, cheminée rayée."""
    murs = h * 0.62
    boite(0, 0, 0.84, 0.84, 0, 0.04, BETON)                         # socle
    boite(0, 0, 0.8, 0.8, 0.04, murs, brique(couleur))
    boite(0, 0, 0.82, 0.82, 0.04 + murs, 0.03, matiere("Corniche", couleur, 0.6))
    sheds(0, 0.02, 0.78, 0.76, 0.07 + murs, 3, h * 0.32, GRIS_TOIT)
    porte_quai(-0.18, 0.04, 0.22, murs * 0.7, -0.4)
    fenetres_sud(0.18, -0.4, 0.3, 0.04 + murs * 0.45, murs * 0.25)
    fenetres_est(0.4, 0.0, 0.6, 0.04 + murs * 0.45, murs * 0.25)
    haut = None
    positions = [(0.26, 0.26), (-0.26, 0.26)]
    for i in range(cheminees):
        px, py = positions[i]
        haut_i = cheminee(px, py, 0.065, 0.04 + murs, h * 0.75 + 0.12)
        if haut is None:
            haut = haut_i
    if extra:
        extra(couleur, murs)
    return haut, max(h + 0.12, (haut[2] if haut else 0))

def mine(couleur, tas):
    """Chevalement de mine (tour en poutrelles et sa molette), petite
    salle des machines en briques et tas de minerai."""
    boite(0, 0, 0.86, 0.86, 0, 0.03, BETON)
    boite(-0.15, -0.12, 0.42, 0.36, 0.03, 0.2, brique("#8e5040"))
    boite(-0.15, -0.12, 0.44, 0.38, 0.23, 0.025, GRIS_TOIT)
    fenetres_sud(-0.15, -0.30, 0.25, 0.1, 0.05)
    acier = matiere("Acier " + couleur, couleur, 0.5, 0.4)
    # Quatre montants inclinés vers le haut, des traverses, la molette.
    base, haut_tour, cx, cy = 0.13, 0.62, 0.18, 0.18
    for dx in (-1, 1):
        for dy in (-1, 1):
            pied = Vector((cx + dx * base, cy + dy * base, 0.03))
            sommet = Vector((cx + dx * 0.05, cy + dy * 0.05, haut_tour))
            milieu = (pied + sommet) / 2
            longueur = (sommet - pied).length
            ob = boite(milieu.x, milieu.y, 0.025, 0.025, 0, longueur, acier)
            direction = (sommet - pied).normalized()
            ob.rotation_mode = "QUATERNION"
            ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(direction)
            ob.location = pied
    for z, demi in ((0.22, 0.105), (0.42, 0.08)):
        boite(cx, cy - demi, demi * 2, 0.02, z, 0.02, acier)
        boite(cx + demi, cy, 0.02, demi * 2, z, 0.02, acier)
    boite(cx, cy, 0.14, 0.14, haut_tour, 0.03, acier)
    roue = cylindre(cx, cy + 0.02, 0.1, -0.012, 0.024, SOMBRE, axe="Y")
    roue.location = (cx, cy - 0.01, haut_tour + 0.1)
    cone(0.22, -0.22, 0.17, 0.03, 0.14, matiere("Tas " + tas, tas, 0.95))
    return None, haut_tour + 0.2

def carriere(couleur):
    """Carrière : grand tas de matière, tapis roulant, cabane."""
    boite(0, 0, 0.86, 0.86, 0, 0.03, BETON)
    cone(-0.08, 0.1, 0.33, 0.03, 0.34, matiere("Tas " + couleur, couleur, 0.95))
    tapis = boite(0.2, -0.1, 0.07, 0.5, 0, 0.02, SOMBRE)
    tapis.location = (0.22, -0.1, 0.16)
    tapis.rotation_euler = (math.radians(-22), 0, math.radians(-50))
    boite(0.25, -0.27, 0.22, 0.18, 0.03, 0.14, matiere("Cabane", "#e2b23c", 0.6))
    boite(0.25, -0.27, 0.24, 0.2, 0.17, 0.02, GRIS_TOIT)
    fenetres_sud(0.25, -0.36, 0.12, 0.07, 0.04)
    return None, 0.4

def puits(couleur):
    """Puits de pétrole : chevalet de pompage et cuve de stockage."""
    boite(0, 0, 0.86, 0.86, 0, 0.03, BETON)
    cuve = matiere("Cuve " + couleur, couleur, 0.4, 0.3)
    cylindre(-0.18, 0.18, 0.2, 0.03, 0.36, cuve)
    cylindre(-0.18, 0.18, 0.205, 0.22, 0.04, ROUGE)
    cylindre(-0.18, 0.18, 0.19, 0.39, 0.02, matiere("Toit cuve", "#55595e", 0.5, 0.4))
    orange = matiere("Pompe", "#e07b24", 0.5, 0.3)
    boite(0.2, -0.15, 0.3, 0.1, 0.03, 0.04, SOMBRE)
    for dx in (-0.06, 0.06):                                     # chevalet en A
        boite(0.2 + dx, -0.15, 0.025, 0.025, 0.07, 0.26, orange)
    balancier = boite(0.2, -0.15, 0.42, 0.04, 0, 0.04, orange)
    balancier.location = (0.2, -0.15, 0.33)
    balancier.rotation_euler = (0, math.radians(-12), 0)
    tete = boite(0.4, -0.15, 0.05, 0.06, 0, 0.12, orange)
    tete.location = (0.4, -0.15, 0.25)
    return None, 0.45

def entrepot(couleur):
    """Entrepôt : bardage en tôle, toit arrondi, quais et palettes."""
    boite(0, 0, 0.88, 0.88, 0, 0.03, BETON)
    boite(0, 0.04, 0.82, 0.7, 0.03, 0.26, toles(couleur))
    voute(0, 0.04, 0.84, 0.72, 0.29, 0.14, GRIS_TOIT)
    for x in (-0.22, 0.08):
        porte_quai(x, 0.03, 0.2, 0.18, -0.31)
    caisse = matiere("Caisse", "#b98a4e", 0.8)
    for x, y in ((0.3, -0.38), (0.36, -0.36)):
        boite(x, y, 0.07, 0.07, 0.03, 0.06, caisse)
    fenetres_est(0.41, 0.04, 0.5, 0.19, 0.035)
    return None, 0.45

def bureau(couleur):
    """Bureau marketing : tour vitrée et grand panneau publicitaire."""
    boite(0, 0, 0.86, 0.86, 0, 0.03, BETON)
    boite(-0.05, 0.05, 0.5, 0.5, 0.03, 0.62, matiere("Facade " + couleur, couleur, 0.4))
    for k in range(5):                                           # étages vitrés
        z = 0.08 + k * 0.11
        fenetres_sud(-0.05, -0.2, 0.46, z, 0.06)
        fenetres_est(0.2, 0.05, 0.46, z, 0.06)
    boite(-0.05, 0.05, 0.52, 0.52, 0.65, 0.03, SOMBRE)
    acier = matiere("Pied panneau", "#55595e", 0.5, 0.5)
    for x in (-0.18, 0.08):
        boite(x, 0.12, 0.02, 0.02, 0.68, 0.12, acier)
    boite(-0.05, 0.12, 0.42, 0.02, 0.78, 0.17, BLANC)
    boite(-0.05, 0.11, 0.38, 0.015, 0.795, 0.14, matiere("Pub", "#ffcc33", 0.4, emission=0.6))
    return None, 0.97

def usine_moderne(couleur, h=0.6, bouches=3):
    """Usine moderne (électronique) : panneaux lisses, grande baie vitrée,
    caissons de ventilation sur le toit."""
    boite(0, 0, 0.86, 0.86, 0, 0.03, BETON)
    facade = matiere("Panneau " + couleur, couleur, 0.35, 0.1)
    boite(0, 0, 0.8, 0.8, 0.03, h, facade)
    boite(0, -0.03, 0.8, 0.76, 0.03 + h * 0.35, h * 0.3, VITRE)     # bandeau vitré
    boite(0, 0, 0.78, 0.78, 0.03 + h * 0.35, h * 0.3, VITRE)
    boite(0, 0, 0.82, 0.82, 0.03 + h, 0.025, BLANC)
    for i in range(bouches):
        x = -0.24 + i * 0.22
        boite(x, 0.15, 0.14, 0.18, 0.055 + h, 0.07, matiere("Clim", "#c9cdd1", 0.5, 0.4))
        cylindre(x, 0.15, 0.04, 0.125 + h, 0.01, SOMBRE)
    porte_quai(-0.2, 0.03, 0.2, h * 0.3, -0.4)
    haut = cheminee(0.28, 0.28, 0.045, 0.055 + h, 0.22, segments=2)
    return haut, h + 0.3

def tour_refroidissement(cx, cy, r_bas, r_taille, r_haut, z0, h, m, segments=28, anneaux=10):
    """Tour de refroidissement : un cylindre resserré à la taille
    (hyperboloïde), ouvert en haut."""
    s, f = [], []
    for k in range(anneaux + 1):
        t = k / anneaux
        # Rayon : du bas à la taille (aux 2/3), puis s'évase un peu en haut.
        if t < 0.66:
            r = r_bas + (r_taille - r_bas) * math.sin(t / 0.66 * math.pi / 2)
        else:
            r = r_taille + (r_haut - r_taille) * ((t - 0.66) / 0.34) ** 2
        for i in range(segments):
            a = 2 * math.pi * i / segments
            s.append((r * math.cos(a), r * math.sin(a), h * t))
    for k in range(anneaux):
        for i in range(segments):
            j = (i + 1) % segments
            f.append((k * segments + i, k * segments + j, (k + 1) * segments + j, (k + 1) * segments + i))
    ob = objet("tour", s, f, [m])
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.location = (cx, cy, z0)
    # L'intérieur sombre, vu par l'ouverture.
    cylindre(cx, cy, r_haut * 0.96, z0 + h - 0.04, 0.035, SOMBRE)
    return (cx, cy, z0 + h)

def centrale(couleur):
    """Centrale à gaz : une grande tour de refroidissement (sa vapeur
    sert de fumée), la salle des turbines et sa cheminée."""
    boite(0, 0, 0.86, 0.86, 0, 0.03, BETON)
    beton_tour = matiere("Tour", "#c9c6bd", 0.85)
    haut = tour_refroidissement(-0.12, 0.12, 0.3, 0.2, 0.23, 0.03, 0.78, beton_tour)
    # Une bande de couleur sur la tour (la couleur du bâtiment).
    cylindre(-0.12, 0.12, 0.233, 0.03 + 0.62, 0.05, matiere("Bande " + couleur, couleur, 0.5))
    salle = matiere("Turbines " + couleur, couleur, 0.5, 0.2)
    boite(0.22, -0.2, 0.36, 0.34, 0.03, 0.24, salle)
    boite(0.22, -0.2, 0.38, 0.36, 0.27, 0.025, BLANC)
    fenetres_sud(0.22, -0.37, 0.26, 0.1, 0.06)
    fenetres_est(0.4, -0.2, 0.24, 0.1, 0.06)
    # Transformateurs devant.
    for x in (-0.3, -0.16):
        boite(x, -0.32, 0.09, 0.09, 0.03, 0.1, matiere("Transfo", "#5b6670", 0.5, 0.5))
    cheminee(0.32, 0.0, 0.04, 0.03, 0.42, segments=4)
    return haut, 0.81

def data_center(couleur):
    """Data center : un grand bloc sans fenêtres, des lignes de
    lumières bleues, et le toit couvert de climatiseurs."""
    boite(0, 0, 0.86, 0.86, 0, 0.03, BETON)
    bloc = matiere("Bloc " + couleur, couleur, 0.4, 0.3)
    boite(0, 0, 0.8, 0.8, 0.03, 0.34, bloc)
    boite(0, 0, 0.82, 0.82, 0.37, 0.02, matiere("Rebord", "#9aa3ab", 0.4, 0.5))
    led = matiere("LED", "#4cc9f0", 0.3, emission=3)
    for k in range(3):
        z = 0.1 + k * 0.08
        boite(0.05, -0.405, 0.6, 0.008, z, 0.012, led)     # face sud
        boite(0.405, 0.05, 0.008, 0.6, z, 0.012, led)      # face est
    porte_quai(-0.27, 0.03, 0.14, 0.12, -0.4)
    # Les climatiseurs : 3 × 3 caissons avec leur ventilateur.
    clim = matiere("Clim", "#c9cdd1", 0.5, 0.4)
    haut = None
    for i in range(3):
        for j in range(3):
            x, y = -0.24 + i * 0.24, -0.24 + j * 0.24
            boite(x, y, 0.17, 0.17, 0.39, 0.06, clim)
            cylindre(x, y, 0.06, 0.45, 0.008, SOMBRE)
            if i == 2 and j == 2:
                haut = (x, y, 0.46)  # l'air chaud sort d'ici
    # Une antenne.
    cylindre(-0.3, 0.3, 0.008, 0.39, 0.28, matiere("Antenne", "#8a9096", 0.4, 0.6), segments=8)
    cylindre(-0.3, 0.3, 0.02, 0.66, 0.015, ROUGE, segments=8)
    return haut, 0.68

def usine_connectee(couleur):
    """Usine d'objets connectés : une usine moderne coiffée d'une
    enceinte géante qui écoute le quartier."""
    haut, h = usine_moderne(couleur, 0.5, 2)
    z = 0.03 + 0.5 + 0.025
    cylindre(-0.14, -0.08, 0.12, z, 0.22, matiere("Enceinte", "#26292d", 0.5))
    cylindre(-0.14, -0.08, 0.125, z + 0.2, 0.02, matiere("Anneau " + couleur, couleur, 0.3, emission=2.5))
    return haut, max(h, z + 0.24)

def four(couleur, murs):
    """Haut fourneau rond accolé à la fonderie."""
    cylindre(-0.28, -0.28, 0.12, 0.04, murs + 0.18, matiere("Fourneau", "#3d3a38", 0.7, 0.3))
    cylindre(-0.28, -0.28, 0.06, 0.04, murs * 0.4, matiere("Lave", "#ff7a1a", 0.3, emission=4))

def silos(couleur, murs):
    """Silos de granulés accolés à l'usine de plastique."""
    blanc = matiere("Silo", "#e9e7e1", 0.4, 0.3)
    for x in (-0.3, -0.12):
        cylindre(x, -0.33, 0.08, 0.04, murs + 0.22, blanc)
        cone(x, -0.33, 0.08, 0.26 + murs, 0.06, blanc)

def coupole(couleur, murs):
    """Four à verre en coupole, devant la verrerie."""
    cylindre(-0.27, -0.3, 0.1, 0.04, 0.12, brique("#8e5040"))
    cone(-0.27, -0.3, 0.1, 0.16, 0.07, brique("#8e5040"))

def cuves(couleur, murs):
    """Petites cuves de produits chimiques (batteries)."""
    jaune = matiere("Cuve chimique", "#d8c23a", 0.4, 0.3)
    for x in (-0.32, -0.16):
        cylindre(x, -0.34, 0.06, 0.04, murs * 0.8, jaune)

# Quel modèle pour quel bâtiment (hauteurs prises dans js/data.js).
MODELES = {
    "mine_fer":          lambda c: mine(c, "#6e5a4a"),
    "mine_charbon":      lambda c: mine(c, "#1e1e1e"),
    "mine_cuivre":       lambda c: mine(c, "#b5652a"),
    "carriere_sable":    lambda c: carriere(c),
    "carriere_silicium": lambda c: carriere(c),
    "puits_petrole":     lambda c: puits(c),
    "fonderie":          lambda c: usine_sheds(c, 0.5, cheminees=2, extra=four),
    "visserie":          lambda c: usine_sheds(c, 0.42),
    "verrerie":          lambda c: usine_sheds(c, 0.48, extra=coupole),
    "assemblage":        lambda c: usine_sheds(c, 0.5),
    "trefilerie":        lambda c: usine_sheds(c, 0.46),
    "plasturgie":        lambda c: usine_sheds(c, 0.5, cheminees=2, extra=silos),
    "electromenager":    lambda c: usine_sheds(c, 0.5),
    "atelier_boitiers":  lambda c: usine_sheds(c, 0.5),
    "usine_batteries":   lambda c: usine_sheds(c, 0.52, extra=cuves),
    "usine_puces":       lambda c: usine_moderne(c, 0.5, 2),
    "usine_ecrans":      lambda c: usine_moderne(c, 0.62, 3),
    "chaine_hightech":   lambda c: usine_moderne(c, 0.72, 3),
    "entrepot":          lambda c: entrepot(c),
    "bureau_marketing":  lambda c: bureau(c),
    "centrale_gaz":      lambda c: centrale(c),
    "data_center":       lambda c: data_center(c),
    "usine_objets":      lambda c: usine_connectee(c),
}


# ---------------------------------------------------------------------
# Rendu
# ---------------------------------------------------------------------

def vider():
    for ob in list(bpy.data.objects):
        if ob.get("batiment"):
            bpy.data.objects.remove(ob, do_unlink=True)
    for me in list(bpy.data.meshes):
        if me.users == 0:
            bpy.data.meshes.remove(me)

def ecran(point):
    """Position d'un point 3D dans l'image (fractions, origine en haut à gauche)."""
    sc = bpy.context.scene
    v = world_to_camera_view(sc, sc.camera, Vector(point))
    return [round(v.x, 4), round(1 - v.y, 4)]

def nettoyer_voile(chemin, seuil=12 / 255):
    """Le sol « attrape-ombres » laisse un voile presque invisible (alpha
    très faible) sur toute l'image : dans le jeu, on verrait un cadre
    autour de chaque bâtiment. On rend ces pixels complètement transparents."""
    image = bpy.data.images.load(chemin)
    pixels = list(image.pixels)  # r, g, b, a, r, g, b, a…
    for i in range(3, len(pixels), 4):
        if pixels[i] < seuil:
            pixels[i - 3:i + 1] = (0.0, 0.0, 0.0, 0.0)
    image.pixels[:] = pixels
    image.filepath_raw = chemin
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)


def rendre(ids=None):
    matieres_communes()
    os.makedirs(DOSSIER, exist_ok=True)
    chemin_reperes = os.path.join(DOSSIER, "reperes.json")
    reperes = {}
    if os.path.exists(chemin_reperes):
        with open(chemin_reperes, encoding="utf-8") as f:
            reperes = json.load(f)
    for ident in (ids or MODELES.keys()):
        vider()
        haut_cheminee, haut = MODELES[ident](COULEURS[ident])
        bpy.context.scene.render.filepath = os.path.join(DOSSIER, ident + ".png")
        bpy.ops.render.render(write_still=True)
        nettoyer_voile(bpy.context.scene.render.filepath)
        reperes[ident] = {
            "cheminee": ecran(haut_cheminee) if haut_cheminee else None,
            "haut": ecran((0, 0, haut))[1],
        }
    with open(chemin_reperes, "w", encoding="utf-8") as f:
        json.dump(reperes, f, indent=1, ensure_ascii=False)
    return reperes


# Lancé avec « blender -b -P outils/batiments_blender.py -- id1 id2 » :
# on prépare la scène, puis on rend les bâtiments demandés (tous sinon).
if bpy.app.background:
    import sys
    noms = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    preparer_scene()
    print(json.dumps(rendre(noms or None)))
