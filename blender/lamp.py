# Pilzlampe nach Concept A (docs/img/concept/concept-a-warm-abend.jpg).
# Headless:  blender -b --factory-startup --python blender/lamp.py -- <out.glb> [preview-dir]
# Konvention (src/objects.js): Ursprung Mitte Unterseite, +Z im three.js = vorne, Meter.
# Benannte Teile: 'cap' = leuchtender Teil (setLamp ändert dessen Emission), Licht kommt im Code dazu.
import bpy, bmesh, math, sys, os
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/lamp.glb'
PREVIEW = argv[1] if len(argv) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def hex_rgb(h):
    h = h.lstrip('#')
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb) + (1,)

def material(name, color, rough=0.6, emit=None, strength=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = hex_rgb(color)
    bsdf.inputs['Roughness'].default_value = rough
    if emit:
        bsdf.inputs['Emission Color'].default_value = hex_rgb(emit)
        bsdf.inputs['Emission Strength'].default_value = strength
    if sheen:
        bsdf.inputs['Sheen Weight'].default_value = sheen
    return m

def lathe(name, profile, mat, segments=64):
    """profile: [(r, h)] in Metern, um die Hochachse gedreht. Blender: Z hoch."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, h)) for r, h in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=segments, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    me.materials.append(mat)
    return ob

def arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

# ---------- Masse (aus dem Concept abgelesen, Gesamthöhe ~24 cm) ----------
SHADE_R = 0.105      # Schirmradius (Referenzblatt: Kuppel fast halbkugelig)
RIM_Y = 0.145        # Unterkante Schirm
DOME_H = 0.088       # Höhe der Kuppel
WALL = 0.009         # Schirmstärke, Rand weich gerundet
STEM_TOP = 0.152     # Stiel reicht in den Schirm hinein

# Stiel: leicht konisch, unten weich gerundet, oben in den Schirm
stem_profile = [(0, 0)] + arc(0.041, 0.007, 0.007, -math.pi / 2, 0, 6) + [
    (0.0478, 0.016), (0.0455, 0.045), (0.0410, 0.09), (0.0365, 0.13), (0.0350, STEM_TOP), (0, STEM_TOP)]
stem_mat = material('lampe-stiel', '#f1dcc0', rough=0.55, emit='#ffc27a', strength=1.0)
stem = lathe('cap', stem_profile, stem_mat)   # 'cap' = leuchtet, wird von setLamp gedimmt

# Schirm: Kuppel aussen (Superellipse, oben flacher), runder Rand, innen zurück
def dome(r, h, y0, n=20, p=2.25):
    pts = []
    for i in range(n + 1):
        t = (math.pi / 2) * i / n          # 0 = Scheitel, pi/2 = Rand
        x = r * math.sin(t) ** (2 / p)
        y = y0 + h * math.cos(t) ** (2 / p)
        pts.append((x, y))
    return pts

outer = dome(SHADE_R, DOME_H, RIM_Y)
inner = dome(SHADE_R - WALL, DOME_H - WALL * 1.4, RIM_Y)[::-1]
rim = arc(SHADE_R - WALL / 2, RIM_Y, WALL / 2, 0, -math.pi, 6)
shade_profile = [(0, outer[0][1])] + outer[1:] + rim[1:-1] + inner[:-1] + [(0, inner[-1][1])]
shade_mat = material('lampe-schirm', '#c25a34', rough=0.9)  # ohne Sheen: wird im glTF sonst lila-glänzend
shade = lathe('shade', shade_profile, shade_mat)

# Innenseite des Schirms leicht warm leuchtend (Licht vom Stiel), als eigenes Material
glow_mat = material('lampe-schirm-innen', '#f2c48e', rough=0.6, emit='#ffb866', strength=0.6)
shade_in = lathe('shade-inner', [(0, inner[-1][1] - 0.0005)] + [(x * 0.995, y - 0.0005) for x, y in inner[::-1][1:]], glow_mat)

for ob in (stem, shade, shade_in):
    ob.data.update()

# ---------- Export ----------
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True,
                          export_lights=False, export_cameras=False, use_selection=False)
print('EXPORT', OUT)

# ---------- Vorschau-Renders zum Vergleich mit dem Concept ----------
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)
    world = bpy.data.worlds.new('w'); scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = hex_rgb('#d9d2c8'); bg.inputs['Strength'].default_value = 0.9
    engines = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    scene.render.engine = next(e for e in engines if 'EEVEE' in e)
    scene.render.resolution_x, scene.render.resolution_y = 900, 900
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    # Tischplatte
    bpy.ops.mesh.primitive_plane_add(size=1.2)
    table = bpy.context.active_object
    table.data.materials.append(material('tisch', '#a8693f', rough=0.5))
    # Licht: weiche Fläche von vorne oben + Punktlicht im Schirm
    key = bpy.data.lights.new('key', 'AREA'); key.energy = 40; key.size = 1.0
    ko = bpy.data.objects.new('key', key); scene.collection.objects.link(ko)
    ko.location = (0.5, -0.6, 0.8); ko.rotation_euler = (math.radians(50), 0, math.radians(40))
    bulb = bpy.data.lights.new('bulb', 'POINT'); bulb.energy = 6; bulb.color = (1, 0.72, 0.42); bulb.shadow_soft_size = 0.02
    bo = bpy.data.objects.new('bulb', bulb); scene.collection.objects.link(bo); bo.location = (0, 0, 0.15)

    cam_data = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_data)
    scene.collection.objects.link(cam); scene.camera = cam
    def shot(name, loc, ortho=False):
        cam.location = loc
        d = Vector((0, 0, 0.12)) - Vector(loc)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam_data.type = 'ORTHO' if ortho else 'PERSP'
        cam_data.ortho_scale = 0.32
        cam_data.lens = 70
        scene.render.filepath = os.path.join(PREVIEW, name)
        bpy.ops.render.render(write_still=True)
    shot('lamp-front.png', (0, -1.0, 0.12), ortho=True)
    shot('lamp-34.png', (0.55, -0.65, 0.42))
    print('PREVIEW', PREVIEW)
