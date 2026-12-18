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
# Deko-Sammlungen kommen über blender/decor-prep.py in eine eigene, leichte Datei (room-decor.glb)
DECOR = ['Mansion Door', 'Leather Chesterfield Treble Sofa', 'Green Wood Accent Cabinet', 'Old Lamp Table', 'Drafting Table',
         'Persian Carpet', 'Binder Notebook', 'Pencil and pen holder', 'Individual Book Collection 1', 'Cutting Mat',
         'Classic Interior Door', 'Hilfslinien Raum']
for cname in ['Alt (ersetzt)', *DECOR]:
    c = D.collections.get(cname)
    if c:
        for o in list(c.all_objects):
            if o.name in D.objects: D.objects.remove(o, do_unlink=True)
for o in list(D.objects):
    if o.name.startswith('WGT-') or o.name == 'metarig':
        D.objects.remove(o, do_unlink=True)

# 1b) Mac Studio wird nicht gebraucht
ms = D.objects.get('empty_macstudio')
if ms: remove_tree(ms)

# 1c) Fensterglas entfernen: das Glas ist im Original nur über den Alpha-Kanal durchsichtig, das geht beim
# Backen verloren. Ohne Glasflächen sieht man durch das Fenster auf den Ausblick dahinter.
win = D.objects.get('window.001')
if win:
    import bmesh
    bm = bmesh.new(); bm.from_mesh(win.data)
    glass = [f for f in bm.faces if abs(f.normal.z) > 0.98 and f.calc_center_median().z < 0.0108
             and abs(f.calc_center_median().x) < 0.4 and 0.11 < f.calc_center_median().y < 1.6]
    print('[web-prep] Fensterglas:', len(glass), 'Flächen entfernt')
    bmesh.ops.delete(bm, geom=glass, context='FACES')
    bm.to_mesh(win.data); bm.free()

# 2) Katze: nur die Animationen behalten, die die Website braucht
for a in list(D.actions):
    if a.name.startswith(('Cat', 'cat', 'FP', 'P cat', 'feline')) and a.name not in CAT_ACTIONS:
        D.actions.remove(a)

# 3) Bonsai-Nadeln: weniger Partikel, einfachere Nadel, dann echte Geometrie
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')  # nach einem Fehler nicht im Edit-Modus hängen bleiben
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
    # Nur wirklich schwere Modelle vereinfachen, und sanft: zu starkes Vereinfachen zerreisst die UVs (Tisch!)
    if t > 15000 and o.name not in KEEP_FULL:
        target = max(10000, t * 0.35)
        m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = target / t
        try:
            with bpy.context.temp_override(object=o, active_object=o):
                bpy.ops.object.modifier_apply(modifier='dec')
        except Exception as e:
            print('[web-prep] Decimate', o.name, e)
    total += tris(o)
print('[web-prep] Dreiecke gesamt:', total)

# 4b) Prozedurale Materialien backen: Farbe, Rauheit, Metall, Leuchten → eigene Texturen pro Objekt, ein einfaches Material
CAT_FUR = 'BaseColor_white mail lion_lion 9(making mail hair )_new hai.063'
if CAT_FUR in D.objects: D.objects.remove(D.objects[CAT_FUR], do_unlink=True)  # Fell-Streifen: im Web unruhig

def principled_in(mat):
    return next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if mat and mat.use_nodes else None

def is_procedural(mat):
    if not mat or not mat.use_nodes: return False
    nt = mat.node_tree
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
    if not out or not out.inputs['Surface'].links: return False
    sh = out.inputs['Surface'].links[0].from_node
    if sh.type != 'BSDF_PRINCIPLED': return True
    for name in ('Base Color', 'Roughness', 'Metallic'):
        l = sh.inputs[name].links
        if l and l[0].from_node.type not in ('TEX_IMAGE', 'SEPARATE_COLOR', 'SEPRGB'): return True
    return any(n.type == 'TEX_IMAGE' and n.image and n.image.source == 'TILED' for n in nt.nodes)

# Vorhangringe: hängen an Constraints, die der Export verliert (schweben sonst), und sind kaum sichtbar → weg
for o in [o for o in D.objects if o.name.startswith('Anneau')]: D.objects.remove(o, do_unlink=True)
# Vorhangringe (40 Kopien eines Meshes) vorher zu einem Objekt zusammenfassen
rings = [o for o in D.objects if o.type == 'MESH' and o.name.startswith('Anneau') and o.visible_get()]
if len(rings) > 1:
    bpy.ops.object.select_all(action='DESELECT')
    for o in rings: o.select_set(True)
    bpy.context.view_layer.objects.active = rings[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.join()

scene.render.engine = 'CYCLES'
scene.cycles.samples = 4
scene.cycles.use_denoising = False
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    scene.cycles.device = 'GPU'
except Exception as e:
    print('[web-prep] GPU nicht verfügbar, CPU', e)
scene.render.bake.margin = 4

def size_for(o):
    d = max(o.dimensions)
    return 1024 if d > 0.25 else 512

def bake_object(o):
    mats = [s.material for s in o.material_slots if s.material]
    if not mats: return
    if o.data.users > 1: o.data = o.data.copy()
    res = size_for(o)
    uv = o.data.uv_layers.new(name='bake')
    o.data.uv_layers.active = uv
    activate(o)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    imgs = {k: D.images.new(f'{o.name}_{k}', res, res, alpha=(k == 'color')) for k in ('color', 'rough', 'metal', 'emit')}
    for k in ('rough', 'metal'): imgs[k].colorspace_settings.name = 'Non-Color'
    # Ziel-Bildknoten in jedes Material (aktiv), Original-UV der Texturen bleibt erhalten
    holders = []
    for m in set(mats):
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = '_bake'
        m.node_tree.nodes.active = n; holders.append((m, n))
    def run(kind, img, **kw):
        for m, n in holders: n.image = img; m.node_tree.nodes.active = n
        bpy.ops.object.bake(type=kind, use_clear=True, margin=4, **kw)
    scene.render.bake.use_pass_direct = False; scene.render.bake.use_pass_indirect = False; scene.render.bake.use_pass_color = True
    run('DIFFUSE', imgs['color'], pass_filter={'COLOR'})
    run('ROUGHNESS', imgs['rough'])
    run('EMIT', imgs['emit'])
    # Metall: Metallic-Wert jedes Materials kurz als Leuchten ausgeben und backen
    swaps = []
    for m, n in holders:
        nt = m.node_tree; out = next(x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL' and x.is_active_output)
        old = out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].links else None
        em = nt.nodes.new('ShaderNodeEmission'); bsdf = principled_in(m)
        if bsdf and bsdf.inputs['Metallic'].links: nt.links.new(bsdf.inputs['Metallic'].links[0].from_socket, em.inputs['Strength'])
        else: em.inputs['Strength'].default_value = bsdf.inputs['Metallic'].default_value if bsdf else 0.0
        em.inputs['Color'].default_value = (1, 1, 1, 1)
        nt.links.new(em.outputs[0], out.inputs['Surface']); swaps.append((nt, out, old, em))
    run('EMIT', imgs['metal'])
    for nt, out, old, em in swaps:
        nt.nodes.remove(em)
        if old: nt.links.new(old, out.inputs['Surface'])
    for m, n in holders: m.node_tree.nodes.remove(n)
    for img in imgs.values(): img.pack()
    # Neues, einfaches Material mit den gebackenen Texturen
    nm = D.materials.new(f'{o.name}_baked'); nm.use_nodes = True
    nt = nm.node_tree; b = principled_in(nm)
    def tex(img, x):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; t.location = (x, 0)
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'bake'; nt.links.new(uvn.outputs[0], t.inputs['Vector'])
        return t
    nt.links.new(tex(imgs['color'], -600).outputs['Color'], b.inputs['Base Color'])
    nt.links.new(tex(imgs['rough'], -900).outputs['Color'], b.inputs['Roughness'])
    nt.links.new(tex(imgs['metal'], -1200).outputs['Color'], b.inputs['Metallic'])
    px = imgs['emit'].pixels[:]
    emit_used = any(max(px[i], px[i + 1], px[i + 2]) > 0.02 for i in range(0, len(px), 4 * 37))  # nur RGB, nicht Alpha
    if emit_used:
        nt.links.new(tex(imgs['emit'], -1500).outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 1.0
    else:
        D.images.remove(imgs['emit'])
    o.data.materials.clear(); o.data.materials.append(nm)
    # Nur die Bake-UV behalten (glTF nimmt sonst die erste)
    for l in [l for l in o.data.uv_layers if l.name != 'bake']: o.data.uv_layers.remove(l)
    print(f'[web-prep] gebacken: {o.name} ({res}px, {len(set(mats))} Materialien{", leuchtet" if emit_used else ""})')

targets = [o for o in D.objects if o.type == 'MESH' and o.visible_get() and o.name != 'bonsai-needles' and any(is_procedural(s.material) for s in o.material_slots)]
needles = D.objects.get('bonsai-needles')
if needles: targets.append(needles)
print('[web-prep] zu backen:', len(targets))
for o in targets:
    try: bake_object(o)
    except Exception as e: print('[web-prep] Backen fehlgeschlagen', o.name, e)

# 4c) Ambient Occlusion backen: weiche Kontaktschatten pro Objekt, passt zu jedem Licht (Tag/Nacht bleibt dynamisch)
def gltf_output_group():
    g = D.node_groups.get('glTF Material Output')
    if g: return g
    g = D.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    return g

def top_root(x):
    while x.parent: x = x.parent
    return x

def bake_ao(o):
    if o.data.users > 1: o.data = o.data.copy()
    # eigenes Material pro Objekt (die AO-Textur gehört zu diesem Objekt)
    for i, sl in enumerate(o.material_slots):
        if sl.material and sl.material.users > 1:
            o.material_slots[i].material = sl.material.copy()
    uvname = 'bake' if 'bake' in o.data.uv_layers else 'ao'
    if uvname == 'ao':
        if len(o.data.uv_layers) >= 2:
            for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
        if len(o.data.uv_layers) == 0: o.data.uv_layers.new(name='UVMap')
        uv = o.data.uv_layers.new(name='ao')
        o.data.uv_layers.active = uv
        activate(o)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
        bpy.ops.object.mode_set(mode='OBJECT')
        o.data.uv_layers[0].active_render = True
    else:
        activate(o)
    res = 1024 if max(o.dimensions) > 0.6 else 512
    img = D.images.new(f'{o.name}_ao', res, res); img.colorspace_settings.name = 'Non-Color'
    holders = []
    for sl in o.material_slots:
        m = sl.material
        if not m or not m.use_nodes: continue
        nt = m.node_tree
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; t.name = '_ao'
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = uvname; nt.links.new(uvn.outputs[0], t.inputs['Vector'])
        nt.nodes.active = t; holders.append((m, t))
    if not holders: return
    o.data.uv_layers.active = o.data.uv_layers[uvname]
    # Nur Selbstverschattung: andere Modelle ausblenden. Am Handy stehen die Dinge anders,
    # mitgebackene Kontaktschatten wären dort Geisterschatten. Kontakt macht das Echtzeitlicht.
    me = top_root(o)
    hidden = [x for x in scene.objects if top_root(x) is not me and not x.hide_render]
    for x in hidden: x.hide_render = True
    try:
        bpy.ops.object.bake(type='AO', use_clear=True, margin=4)
    finally:
        for x in hidden: x.hide_render = False
    img.pack()
    grp = gltf_output_group()
    for m, t in holders:
        nt = m.node_tree
        gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = grp
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(t.outputs['Color'], sep.inputs['Color']); nt.links.new(sep.outputs[0], gn.inputs['Occlusion'])

scene.cycles.samples = 48
scene.world.light_settings.distance = 0.25 if hasattr(scene.world, 'light_settings') else 0
ao_targets = [o for o in D.objects if o.type == 'MESH' and o.visible_get() and len(o.data.polygons) and max(o.dimensions) > 0.03
              and not any(m.type == 'ARMATURE' for m in o.modifiers) and max(o.dimensions) < 8]
print('[web-prep] AO für', len(ao_targets), 'Objekte')
for o in ao_targets:
    try: bake_ao(o)
    except Exception as e:
        print('[web-prep] AO fehlgeschlagen', o.name, e)
        if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')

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
