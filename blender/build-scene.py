# Baut aus dem Export der Website (blender/scene/desk-scene.glb) eine Blender-Szene zum Weiterbauen.
# Aufruf: /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python blender/build-scene.py
# Ergebnis: blender/scene/desk-scene.blend (nicht im Git, zu gross; jederzeit neu erzeugbar)
import bpy, json, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
SCENE_DIR = os.path.join(HERE, 'scene')
INTERACTIVE = ['monitor', 'macbook', 'phone', 'sketchbook', 'card', 'window', 'lamp', 'cat']
DECO = ['plant', 'mug', 'mouse', 'keyboard', 'shelf']
ROOM = ['floor', 'wall', 'desk', 'room']

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(SCENE_DIR, 'desk-scene.glb'))
scene = bpy.context.scene
live = json.load(open(os.path.join(SCENE_DIR, 'layout-live.json')))

def coll(name, color=None):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    if color: c.color_tag = color
    return c

C = {'Interaktiv': coll('Interaktiv', 'COLOR_04'), 'Deko': coll('Deko', 'COLOR_05'), 'Raum': coll('Raum', 'COLOR_07'),
     'Licht': coll('Licht', 'COLOR_03'), 'Neu': coll('Neu (eigene Modelle)', 'COLOR_01')}

def move_tree(obj, target):
    for o in [obj, *obj.children_recursive]:
        for c in list(o.users_collection): c.objects.unlink(o)
        target.objects.link(o)

tops = [o for o in scene.objects if o.parent is None]
for o in tops:
    o.rotation_mode = 'XYZ'  # Import kommt als Quaternion; Euler Z = Drehung auf dem Tisch, einfacher zu bearbeiten
for o in tops:
    base = o.name.split('.')[0]
    if base in INTERACTIVE: move_tree(o, C['Interaktiv'])
    elif base in DECO: move_tree(o, C['Deko'])
    elif base in ROOM: move_tree(o, C['Raum'])
    elif o.type == 'LIGHT' or (o.children and all(ch.type == 'LIGHT' for ch in o.children_recursive)): move_tree(o, C['Licht'])
    else:  # Hilfsknoten aus three.js (Licht-Ziele usw.)
        for x in [o, *o.children_recursive]: bpy.data.objects.remove(x, do_unlink=True)

# Kamera wie die Desktop-Übersicht der Website (three.js: y oben, Blender: z oben → (x, -z, y))
t2b = lambda v: Vector((v[0], -v[2], v[1]))
cam = bpy.data.cameras.new('Übersicht')
cam.sensor_fit = 'VERTICAL'
cam.angle_y = math.radians(live['camera']['fov'])
cam.clip_start = 0.01
co = bpy.data.objects.new('Kamera Übersicht', cam)
scene.collection.objects.link(co)
co.location = t2b(live['camera']['pos'])
direction = t2b([0, 0.2, -0.2]) - co.location
co.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
scene.camera = co
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080

# Regeln als Textblock in der Datei (Scripting-Tab → Text «LIESMICH»)
txt = bpy.data.texts.new('LIESMICH')
txt.write(open(os.path.join(HERE, 'README.md'), encoding='utf-8').read())

scene.unit_settings.system = 'METRIC'
world = bpy.data.worlds.new('Raumlicht')  # three.js-Hemisphärenlicht gibt es im glTF nicht: etwas Umgebungslicht
world.use_nodes = True
next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND').inputs[1].default_value = 0.6
scene.world = world
out = os.path.join(SCENE_DIR, 'desk-scene.blend')
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
print('[build-scene] gespeichert:', out, '| Objekte:', sorted(o.name for o in scene.objects if o.parent is None))
