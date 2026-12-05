# =====================================================================
# nature_blender.py : fabrique les images des arbres autour de la maquette.
# ---------------------------------------------------------------------
# Le jeu ne lance pas ce script : il sert seulement à refaire les images
# (img/nature/*.png). On peut le lancer sans ouvrir Blender :
#   blender -b -P outils/nature_blender.py
#
# Même réglages que les bâtiments (voir batiments_blender.py) : caméra
# orthographique comme la vue isométrique du CSS, image transparente de
# 320 × 320 pixels, une case de 1 × 1 centrée en (0, 0). L'image se pose
# donc dans le jeu exactement comme celle d'un bâtiment.
#
# Un arbre a 7 états (voir DONNEES.monde dans js/data.js) :
#   sain, jauni, sec, mort, souche : ce que fait la pollution ;
#   peint : un arbre mort repeint en vert (achat « Logo vert ») ;
#   plastique : un arbre en plastique sur un socle (« Neutralité 2090 »).
# =====================================================================

import bpy
import math
import os
from mathutils import Vector

DOSSIER = r"D:\An idle game about capitalism made with an AI\img\nature"


# ---------------------------------------------------------------------
# La scène : caméra, lumière, sol qui ne garde que les ombres
# ---------------------------------------------------------------------

def preparer_scene():
    bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
    sc = bpy.context.scene

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 1.8
    cam_data.shift_y = 0.2
    cam_data.clip_end = 100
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

    soleil_data = bpy.data.lights.new("Soleil", "SUN")
    soleil_data.energy = 3.2
    soleil_data.angle = math.radians(6)
    soleil = bpy.data.objects.new("Soleil", soleil_data)
    sc.collection.objects.link(soleil)
    # Un peu plus haut que pour les bâtiments (35° au lieu de 50°) : les
    # arbres sont fins et hauts, leur ombre sortirait de l'image.
    soleil.rotation_euler = (math.radians(35), 0, math.radians(-30))

    monde = bpy.data.worlds.new("Monde")
    sc.world = monde
    monde.use_nodes = True
    monde.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.82, 0.88, 1)
    monde.node_tree.nodes["Background"].inputs[1].default_value = 0.9

    me = bpy.data.meshes.new("Sol")
    me.from_pydata([(-1.5, -1.5, 0), (1.5, -1.5, 0), (1.5, 1.5, 0), (-1.5, 1.5, 0)], [], [(0, 1, 2, 3)])
    sol = bpy.data.objects.new("Sol", me)
    sc.collection.objects.link(sol)
    sol.is_shadow_catcher = True


# ---------------------------------------------------------------------
# Matières et formes
# ---------------------------------------------------------------------

def lineaire(hexa):
    """'#4f9a4a' → couleur linéaire (ce qu'attend Blender)."""
    def canal(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (canal(hexa[1:3]), canal(hexa[3:5]), canal(hexa[5:7]), 1.0)

def matiere(nom, couleur, rugosite=0.8, emission=0.0):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = lineaire(couleur)
    p.inputs["Roughness"].default_value = rugosite
    if emission > 0:  # un peu de lumière propre : la peinture fluo
        p.inputs["Emission Color"].default_value = lineaire(couleur)
        p.inputs["Emission Strength"].default_value = emission
    return m

def marquer(ob, m, lisse=False):
    """Range l'objet dans la liste « à effacer » et lui donne sa matière."""
    ob["arbre"] = True
    ob.data.materials.append(m)
    for poly in ob.data.polygons:
        poly.use_smooth = lisse
    return ob

def tronc(x, y, r, z0, h, m, inclinaison=(0, 0)):
    """Un cylindre (tronc ou branche) qui part de (x, y, z0)."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r, depth=h, location=(0, 0, 0))
    ob = bpy.context.active_object
    # Le cylindre est centré : on remonte ses points pour qu'il parte de sa base.
    for v in ob.data.vertices:
        v.co.z += h / 2
    ob.location = (x, y, z0)
    ob.rotation_euler = (math.radians(inclinaison[0]), math.radians(inclinaison[1]), 0)
    return marquer(ob, m, lisse=True)

def boule(x, y, z, r, m, aplatie=1.0, details=1):
    """Une boule à facettes (le feuillage, style maquette)."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=details, radius=r, location=(x, y, z))
    ob = bpy.context.active_object
    ob.scale = (1, 1, aplatie)
    return marquer(ob, m)

def cone(x, y, z, r, h, m):
    """Un cône pointe en bas : une coulure de peinture."""
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r, radius2=0, depth=h, location=(x, y, z - h / 2))
    ob = bpy.context.active_object
    ob.rotation_euler = (math.radians(180), 0, 0)
    return marquer(ob, m, lisse=True)

def boite(x, y, sx, sy, z0, h, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z0 + h / 2))
    ob = bpy.context.active_object
    ob.scale = (sx, sy, h)
    return marquer(ob, m)


# ---------------------------------------------------------------------
# Les arbres
# ---------------------------------------------------------------------

BOIS = "#7a5634"
BOIS_MORT = "#6e6256"

def feuillu(couleur, taille=1.0):
    """Un arbre rond : un tronc et trois boules de feuillage."""
    tronc(0, 0, 0.05, 0, 0.42, matiere("bois", BOIS))
    m = matiere("feuilles", couleur)
    boule(0, 0, 0.55 * taille + 0.05, 0.27 * taille, m)
    boule(0.13, -0.08, 0.46 * taille, 0.2 * taille, m)
    boule(-0.1, 0.1, 0.48 * taille, 0.21 * taille, m)

def branches(m, epaisseur=1.0):
    """Le squelette d'un arbre sans feuilles."""
    tronc(0, 0, 0.05 * epaisseur, 0, 0.6, m)
    tronc(0, 0, 0.025 * epaisseur, 0.32, 0.32, m, (0, 38))
    tronc(0, 0, 0.025 * epaisseur, 0.38, 0.28, m, (-40, -10))
    tronc(0, 0, 0.02 * epaisseur, 0.45, 0.22, m, (30, -30))
    tronc(0, 0, 0.018 * epaisseur, 0.5, 0.2, m, (-20, 30))

def arbre_sain():
    feuillu("#4f9a4a")

def arbre_jauni():
    feuillu("#c8a23a", 0.92)

def arbre_sec():
    """Quelques touffes rousses sur des branches qui se voient déjà."""
    m = matiere("bois", BOIS)
    branches(m)
    feuilles = matiere("feuilles", "#9a5f2e")
    boule(0.12, -0.02, 0.6, 0.13, feuilles)
    boule(-0.1, 0.08, 0.62, 0.12, feuilles)
    boule(0.0, -0.12, 0.52, 0.1, feuilles)

def arbre_mort():
    branches(matiere("bois_mort", BOIS_MORT))

def souche():
    tronc(0, 0, 0.09, 0, 0.1, matiere("bois_mort", BOIS_MORT))
    # Le dessus, plus clair, avec un cerne.
    tronc(0, 0, 0.085, 0.1, 0.004, matiere("aubier", "#c9ab84"))
    tronc(0, 0, 0.05, 0.103, 0.003, matiere("cerne", "#a6865e"))

def arbre_peint():
    """L'arbre mort, repeint en vert fluo, avec la peinture qui coule."""
    m = matiere("peinture", "#3ee86a", rugosite=0.35, emission=0.25)
    branches(m)
    cone(0.0, 0.0, 0.32, 0.03, 0.12, m)
    cone(0.18, 0.0, 0.52, 0.018, 0.08, m)
    cone(-0.12, 0.16, 0.56, 0.015, 0.1, m)
    # Une flaque au pied.
    tronc(0.05, -0.05, 0.13, 0, 0.004, m)

def arbre_plastique():
    """Un arbre trop parfait sur un socle carré, brillant comme un jouet."""
    boite(0, 0, 0.34, 0.34, 0, 0.08, matiere("socle", "#d8d8d2"))
    tronc(0, 0, 0.035, 0.08, 0.34, matiere("tige", "#8a8f94", rugosite=0.2))
    boule(0, 0, 0.62, 0.24, matiere("plastique", "#22c55e", rugosite=0.08), details=3)

ARBRES = {
    "sain": arbre_sain,
    "jauni": arbre_jauni,
    "sec": arbre_sec,
    "mort": arbre_mort,
    "souche": souche,
    "peint": arbre_peint,
    "plastique": arbre_plastique,
}


# ---------------------------------------------------------------------
# Rendu
# ---------------------------------------------------------------------

def vider():
    for ob in list(bpy.data.objects):
        if ob.get("arbre"):
            bpy.data.objects.remove(ob, do_unlink=True)

def reduire(facteur):
    """Rapetisse tout l'arbre autour du centre de la case (au sol)."""
    for ob in bpy.data.objects:
        if ob.get("arbre"):
            ob.location = ob.location * facteur
            ob.scale = ob.scale * facteur

def nettoyer_voile(chemin, seuil=12 / 255):
    """Le sol « attrape-ombres » laisse un voile presque invisible sur
    toute l'image : on rend ces pixels complètement transparents."""
    image = bpy.data.images.load(chemin)
    pixels = list(image.pixels)
    for i in range(3, len(pixels), 4):
        if pixels[i] < seuil:
            pixels[i - 3:i + 1] = (0.0, 0.0, 0.0, 0.0)
    image.pixels[:] = pixels
    image.filepath_raw = chemin
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)

def rendre():
    preparer_scene()
    os.makedirs(DOSSIER, exist_ok=True)
    for nom, fabriquer in ARBRES.items():
        vider()
        fabriquer()
        reduire(0.85)
        chemin = os.path.join(DOSSIER, "arbre-" + nom + ".png")
        bpy.context.scene.render.filepath = chemin
        bpy.ops.render.render(write_still=True)
        nettoyer_voile(chemin)


rendre()
