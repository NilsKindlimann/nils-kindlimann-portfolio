# Baut aus den Deko-Sammlungen der Blender-Szene eine sehr leichte Web-Datei (room-decor.glb).
# Aufruf: /Applications/Blender.app/Contents/MacOS/Blender -b blender/scene/desk-scene.blend --python blender/decor-prep.py -- <out.glb> [Sammlung …]
# Arbeitet nur im Speicher: die .blend-Datei wird nicht verändert.
#
# Pro Sammlung: alle Teile zu einem Objekt, stark vereinfacht, eine kleine Farbtextur (Farbe aller Materialien
# plus Selbstverschattung, vom Original auf die vereinfachte Form gebacken). Keine Normal-, Rauheits- oder Metall-Texturen.
import bpy, sys, math
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/room-decor.glb'
ONLY = argv[1:]

# Sammlung → (Name im Web, Dreiecke, Texturgrösse, Rauheit, kleinste Teilgrösse fürs Gitter in m)
PROPS = {
    'Mansion Door': ('decor-door', 2500, 512, 0.6, 0.05),
    'Leather Chesterfield Treble Sofa': ('decor-sofa', 6000, 512, 0.55, 0.06),
    'Green Wood Accent Cabinet': ('decor-cabinet', 3500, 512, 0.6, 0.0),
    'Orchidee': ('decor-flower', 1500, 256, 0.6, 0.0),
    'Old Lamp Table': ('decor-lamptable', 1800, 256, 0.45, 0.0),
    'Drafting Table': ('decor-drafting', 2500, 256, 0.6, 0.0),
    'Persian Carpet': ('decor-carpet', 60, 1024, 0.95, 0.0),
    'Binder Notebook': ('decor-binder', 700, 256, 0.6, 0.0),
    'Pencil and pen holder': ('decor-penholder', 2500, 256, 0.5, 0.0),
    'Individual Book Collection 1': ('decor-books', 700, 256, 0.85, 0.0),
    'Cutting Mat': ('decor-mat', 8, 512, 0.5, 0.0),
}

D = bpy.data
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.use_denoising = False
scene.render.bake.margin = 6
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)


def activate(o, also=()):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for x in (*also, o):
        x.hide_set(False); x.select_set(True)
    bpy.context.view_layer.objects.active = o


LIFT = {'Mansion Door': 1.9, 'Leather Chesterfield Treble Sofa': 1.7, 'Green Wood Accent Cabinet': 1.5, 'Drafting Table': 1.5, 'Old Lamp Table': 1.3}

# Drahtgitter und ähnlich feine Teile lassen sich nicht vereinfachen: hier wird jedes Teil zu seiner Hülle
HULL = {'Pencil and pen holder'}


def to_hull(me):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me)
    r = bmesh.ops.convex_hull(bm, input=bm.verts, use_existing_faces=False)
    hull = {g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in hull], context='FACES')
    bm.to_mesh(me); bm.free()


def flatten(objs, name, hull=False):
    """Sichtbare Meshes mit allen Modifikatoren zu einem Objekt in Weltkoordinaten."""
    dg = bpy.context.evaluated_depsgraph_get()
    made = []
    for o in objs:
        me = D.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        if not len(me.polygons):
            D.meshes.remove(me); continue
        if hull: to_hull(me)
        c = D.objects.new(f'_{name}_{len(made)}', me)
        scene.collection.objects.link(c)
        c.matrix_world = o.matrix_world.copy()
        if hull and tris(c) > 160:  # jede Hülle einzeln begrenzen, sonst wird der Becher zum Keil
            m = c.modifiers.new('dec', 'DECIMATE'); m.ratio = 160 / tris(c)
            with bpy.context.temp_override(object=c, active_object=c):
                bpy.ops.object.modifier_apply(modifier='dec')
        made.append(c)
    if not made: return None
    activate(made[0], made[1:])
    if len(made) > 1: bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    made[0].name = name
    return made[0]


def fix_materials(o):
    """Glas und andere Materialien ohne Principled-Shader: einfache helle Fläche, sonst backt es schwarz."""
    for i, sl in enumerate(o.material_slots):
        m = sl.material
        ok = m and m.use_nodes and any(n.type == 'BSDF_PRINCIPLED' for n in m.node_tree.nodes)
        if not ok:
            nm = D.materials.new('_glass'); nm.use_nodes = True
            b = next(n for n in nm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            b.inputs['Base Color'].default_value = (0.55, 0.66, 0.62, 1)
            o.material_slots[i].material = nm


# Teil einer Sammlung als eigener Gegenstand: Name → (Sammlung, oberstes Objekt). Dünne Blätter brauchen
# einen kurzen Bake-Abstand, zusammen mit dem Schrank würden sie schwarz.
PART = {'Orchidee': ('Green Wood Accent Cabinet', 'pot')}


# Sehr dünne Teile (Blätter, Blüten) lassen sich nicht sauber backen: Farbe pro Fläche aus dem Material, ohne Textur
VCOL = {'Orchidee'}


def mat_color(m):
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.use_nodes else None
    if not b: return (0.5, 0.5, 0.5, 1)
    l = b.inputs['Base Color'].links
    img = next((n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.size[0]), None) if l else None
    if img:  # Mittelwert der Farbtextur
        px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, img.channels)
        px = px[px[:, 3] > 0.5] if img.channels == 4 and (px[:, 3] > 0.5).any() else px
        c = px[:, :3].mean(axis=0)
        return (float(c[0]), float(c[1]), float(c[2]), 1)
    return tuple(b.inputs['Base Color'].default_value)


def prep_vcol(cname, lo, web, target, rough):
    cols = [mat_color(sl.material) for sl in lo.material_slots] or [(0.5, 0.5, 0.5, 1)]
    for a in list(lo.data.color_attributes): lo.data.color_attributes.remove(a)
    attr = lo.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for poly in lo.data.polygons:
        c = cols[min(poly.material_index, len(cols) - 1)]
        for li in poly.loop_indices: attr.data[li].color = c
    activate(lo)
    t0 = tris(lo)
    if t0 > target:
        m = lo.modifiers.new('dec', 'DECIMATE'); m.ratio = target / t0
        bpy.ops.object.modifier_apply(modifier='dec')
    for l in list(lo.data.uv_layers): lo.data.uv_layers.remove(l)
    lo.data.materials.clear()
    mat = D.materials.new(web); mat.use_nodes = True
    nt = mat.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    mat.use_backface_culling = False
    lo.data.materials.append(mat)
    lo.data.color_attributes.active_color = lo.data.color_attributes['Col']
    lo.data.color_attributes.render_color_index = 0
    bpy.ops.object.shade_smooth()
    lo['decor'] = cname
    print(f'[decor] {cname}: {t0} → {tris(lo)} Dreiecke, Farbe pro Fläche (keine Textur)')
    return lo


def prep(cname):
    web, target, res, rough, min_part = PROPS[cname]
    col = D.collections[PART[cname][0] if cname in PART else cname]
    objs = [o for o in col.all_objects if o.type == 'MESH' and not o.hide_get() and not o.hide_render and not o.hide_viewport]
    for part, (c, top) in PART.items():
        sub = {D.objects[top], *D.objects[top].children_recursive}
        if part == cname: objs = [o for o in objs if o in sub]
        elif c == cname: objs = [o for o in objs if o not in sub]
    size = max((max(o.dimensions) for o in objs), default=1)
    hi = flatten(objs, f'{web}-hi')
    # Gitter fürs Web: winzige Teile (Polsternägel, Beschläge) weglassen, sie landen als Farbe in der Textur
    lo_src = [o for o in objs if max(o.dimensions) >= min_part] or objs
    for o in lo_src:  # Unterteilung fürs leichte Gitter aus
        for md in o.modifiers:
            if md.type == 'SUBSURF': md.show_viewport = False
    lo = flatten(lo_src, web, hull=cname in HULL)
    if cname in VCOL:
        D.objects.remove(hi, do_unlink=True)
        return prep_vcol(cname, lo, web, target, rough)
    fix_materials(hi)
    dims = hi.dimensions
    size = max(dims)
    activate(lo)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=size * 0.0005)
    bpy.ops.object.mode_set(mode='OBJECT')
    t0 = tris(lo)
    if min(dims) < size * 0.02:  # flach (Teppich, Matte): eine Fläche mit Rand genügt
        m = lo.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(25)
        bpy.ops.object.modifier_apply(modifier='dec')
    if tris(lo) > target:
        m = lo.modifiers.new('dec', 'DECIMATE'); m.ratio = target / tris(lo)
        bpy.ops.object.modifier_apply(modifier='dec')
    lo.data.materials.clear()
    for l in list(lo.data.uv_layers): lo.data.uv_layers.remove(l)
    for a in [a for a in lo.data.color_attributes]: lo.data.color_attributes.remove(a)
    lo.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.006)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth()
    try: lo.modifiers.new('wn', 'WEIGHTED_NORMAL'); bpy.ops.object.modifier_apply(modifier='wn')
    except Exception: pass

    img = D.images.new(f'{web}_color', res, res, alpha=False)
    ao = D.images.new(f'{web}_ao', res, res, alpha=False); ao.colorspace_settings.name = 'Non-Color'
    mat = D.materials.new(web); mat.use_nodes = True
    nt = mat.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = 0
    lo.data.materials.append(mat)
    nt.nodes.active = tex

    # 1) Farbe vom Original auf das leichte Gitter
    others = [x for x in scene.objects if x not in (hi, lo) and not x.hide_render]
    for x in others: x.hide_render = True
    scene.cycles.samples = 4
    bk = scene.render.bake
    bk.use_pass_direct = False; bk.use_pass_indirect = False; bk.use_pass_color = True
    activate(lo, [hi])
    ext = max(0.002, size * 0.012)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_selected_to_active=True, cage_extrusion=ext,
                        max_ray_distance=ext * 3, use_clear=True, margin=6)
    # 2) Selbstverschattung vom Original (weiche Kontaktschatten, vom Licht unabhängig)
    tex.image = ao
    scene.cycles.samples = 24
    bpy.ops.object.bake(type='AO', use_selected_to_active=True, cage_extrusion=ext, max_ray_distance=ext * 3,
                        use_clear=True, margin=6)
    for x in others: x.hide_render = False
    c = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    a = np.array(ao.pixels[:], dtype=np.float32).reshape(-1, 4)
    # Dunkles Holz und Leder wirken im schwachen Raumlicht fast schwarz: Farbe anheben (kostet zur Laufzeit nichts)
    c[:, :3] = np.clip(c[:, :3] * LIFT.get(cname, 1.0) * (0.6 + 0.4 * a[:, :3]), 0, 1)
    img.pixels.foreach_set(c.ravel()); img.update(); img.pack()
    D.images.remove(ao)
    tex.image = img
    nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
    D.objects.remove(hi, do_unlink=True)
    lo['decor'] = cname
    print(f'[decor] {cname}: {t0} → {tris(lo)} Dreiecke, {res}px')
    return lo


names = [n for n in PROPS if (not ONLY or n in ONLY) and (n in D.collections or n in PART)]
done = []
for n in names:
    try:
        o = prep(n)
        if o: done.append(o)
    except Exception as e:
        import traceback; traceback.print_exc()
        print('[decor] fehlgeschlagen:', n, e)
        if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')

bpy.ops.object.select_all(action='DESELECT')
for o in done: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_animations=False,
                          export_image_format='WEBP', export_lights=False, export_cameras=False, export_yup=True)
print('[decor] exportiert:', OUT, 'Dreiecke gesamt:', sum(tris(o) for o in done))
