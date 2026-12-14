# Baut aus deiner Blender-Szene eine leichte Web-Version (Vorschau, noch ohne Backen).
# Aufruf: /Applications/Blender.app/Contents/MacOS/Blender -b blender/scene/desk-scene.blend --python blender/web-prep.py -- <out.glb>
# Arbeitet nur im Speicher: die .blend-Datei wird nicht verändert.
import bpy, sys, math

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/scene-preview.glb'
MAX_TEX = 1024
CAT_ACTIONS = ['Cat Idle seated (1_144)', 'Cat sleeping on belly (1_143)', 'Cat licking (1-143)', 'Cat yawning (1_168)']
KEEP_FULL = {'feline ', 'BaseColor_white mail lion_lion 9(making mail hair )_new hai.063'}  # Katze: Haut bleibt (Rig)

D = bpy.data
scene = bpy.context.scene
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons) if o.type == 'MESH' else 0

# 1) Weg: ersetzte Modelle, Rig-Hilfsformen, zweites Rig
def remove_tree(o):
    for x in [*o.children_recursive, o]:
        D.objects.remove(x, do_unlink=True)
for cname in ['Alt (ersetzt)']:
    c = D.collections.get(cname)
    if c:
        for o in list(c.all_objects):
            if o.name in D.objects: D.objects.remove(o, do_unlink=True)
for o in list(D.objects):
    if o.name.startswith('WGT-') or o.name == 'metarig':
        D.objects.remove(o, do_unlink=True)

# 2) Katze: nur die Animationen behalten, die die Website braucht
for a in list(D.actions):
    if a.name.startswith(('Cat', 'cat', 'FP', 'P cat', 'feline')) and a.name not in CAT_ACTIONS:
        D.actions.remove(a)

# 3) Bonsai-Nadeln: weniger Partikel, einfachere Nadel, dann echte Geometrie
def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = o

needle = D.objects.get('needle')
if needle:  # Nadel selbst vorher vereinfachen und anwenden, sonst teilen 700 Kopien ein Mesh mit Modifikatoren
    m = needle.modifiers.new('dec', 'DECIMATE'); m.ratio = 0.15
    for md in list(needle.modifiers):
        with bpy.context.temp_override(object=needle, active_object=needle):
            bpy.ops.object.modifier_apply(modifier=md.name)
for o in list(D.objects):
    for ps in getattr(o, 'particle_systems', []):
        ps.settings.count = min(ps.settings.count, 700)
        ps.settings.child_type = 'NONE'

for o in [o for o in D.objects if o.type == 'MESH' and o.particle_systems]:
    before = set(D.objects)
    activate(o)
    bpy.ops.object.duplicates_make_real()
    made = [x for x in D.objects if x not in before and x.type == 'MESH']
    for md in [md for md in o.modifiers if md.type == 'PARTICLE_SYSTEM']:
        o.modifiers.remove(md)
    if made:  # alle Nadeln zu einem Objekt
        bpy.ops.object.select_all(action='DESELECT')
        for x in made: x.select_set(True)
        bpy.context.view_layer.objects.active = made[0]
        bpy.ops.object.make_single_user(object=True, obdata=True)
        bpy.ops.object.join()
        made[0].name = 'bonsai-needles'
if needle: D.objects.remove(needle, do_unlink=True)

# 4) Modifikatoren anwenden (Unterteilung aus, Rig bleibt), dann zu schwere Teile vereinfachen
# Meshes mit Shape Keys (z. B. Vorhang auf/zu): aktuelle Form übernehmen, so wie sie gerade aussieht
dg = bpy.context.evaluated_depsgraph_get()
for o in [o for o in D.objects if o.type == 'MESH' and o.data.shape_keys and not any(m.type == 'ARMATURE' for m in o.modifiers)]:
    for md in list(o.modifiers):
        if md.type == 'SUBSURF': md.show_viewport = False
    me = D.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear()
    o.data = me
for o in [o for o in D.objects if o.type == 'MESH' and o.visible_get()]:
    for md in list(o.modifiers):
        if md.type == 'SUBSURF':
            o.modifiers.remove(md)
    for md in list(o.modifiers):
        if md.type == 'ARMATURE': continue
        try:
            with bpy.context.temp_override(object=o, active_object=o):
                bpy.ops.object.modifier_apply(modifier=md.name)
        except Exception as e:
            print('[web-prep] Modifikator', o.name, md.name, e)
            o.modifiers.remove(md)

total = 0
for o in [o for o in D.objects if o.type == 'MESH' and o.visible_get()]:
    t = tris(o)
    if t > 4000 and o.name not in KEEP_FULL:
        target = max(3000, min(12000, t * 0.2))
        m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = target / t
        try:
            with bpy.context.temp_override(object=o, active_object=o):
                bpy.ops.object.modifier_apply(modifier='dec')
        except Exception as e:
            print('[web-prep] Decimate', o.name, e)
    total += tris(o)
print('[web-prep] Dreiecke gesamt:', total)

# 5) Texturen verkleinern (UDIM geht im Web nicht, bleibt fürs Backen)
for img in D.images:
    if img.source == 'TILED' or not img.has_data and img.size[0] == 0: continue
    w, h = img.size
    if max(w, h) > MAX_TEX:
        f = MAX_TEX / max(w, h)
        try: img.scale(max(1, int(w * f)), max(1, int(h * f)))
        except Exception as e: print('[web-prep] Bild', img.name, e)

# 6) Export: nur Sichtbares, Animationen der Katze, Bilder als WebP
bpy.ops.object.select_all(action='DESELECT')
fmt = 'WEBP'
try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_visible=True, export_apply=False,
                              export_animations=True, export_animation_mode='ACTIONS', export_image_format=fmt,
                              export_lights=False, export_cameras=False, export_yup=True)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_visible=True, export_image_format='JPEG')
print('[web-prep] exportiert:', OUT)

# 7) Texturen ohne Bild (z. B. UDIM) aus dem GLB entfernen, sonst bricht der Loader ab
import json, struct
def clean_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    imgs = len(j.get('images', []))
    def ok(t):
        if t.get('source') is not None and t['source'] < imgs: return True
        return any(isinstance(v, dict) and v.get('source') is not None for v in t.get('extensions', {}).values())
    bad = {i for i, t in enumerate(j.get('textures', [])) if not ok(t)}
    def strip(node):
        if isinstance(node, dict):
            for k in list(node):
                v = node[k]
                if isinstance(v, dict) and 'index' in v and v.get('index') in bad and k.lower().endswith('texture'):
                    del node[k]
                else:
                    strip(v)
        elif isinstance(node, list):
            for v in node: strip(v)
    strip(j.get('materials', []))
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    rest = b[20 + jl:]
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest
    open(path, 'wb').write(out)
    print('[web-prep] Texturen ohne Bild entfernt:', len(bad))
clean_glb(OUT)
