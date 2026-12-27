# Leichte Web-Version der Bonsai-Kiefer (BlenderKit, blender/scene/assets/models/bonsai-pine_…) für blender/room/build.mjs.
# Aufruf: Blender -b --factory-startup --python blender/room/bonsai.py -- <bonsai-pine.blend> <out.glb>
# Liest die .blend nur. Äste, Schale und Erde werden vereinfacht; aus 330 000 Nadelflächen werden
# 2300 kleine Dreiecke an zufälligen Stellen der Nadelpolster. Farben an den Eckpunkten, keine Textur.
import bpy, sys, random
import numpy as np
from mathutils import Vector

SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
LEAVES, LEAF = 2300, 0.019  # Anzahl und Kantenlänge (m)
TARGET = {'Bark': 1300, 'Pot': 500, 'Soil': 160}
COLOR = {'Bark': (0.16, 0.085, 0.045), 'Pot': (0.20, 0.075, 0.04), 'Soil': (0.055, 0.075, 0.025)}

bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(SRC) as (src, dst):
    dst.objects = [n for n in src.objects if n.startswith('Bonsai No02')]
scene = bpy.context.scene
random.seed(4)
parts = []


def paint(me, color):
    """color(Punkt) → RGB je Ecke"""
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for l in me.loops: attr.data[l.index].color = (*color(me.vertices[l.vertex_index].co, l.index), 1)


def trunk(o):
    """Stamm als Rohr: die Rinde ist eine offene Hülle aus losen Stücken, beim Vereinfachen verschwindet sie.
    Die Mitte wird scheibenweise von unten nach oben verfolgt, der Radius nimmt nach oben ab."""
    pts = np.array([o.matrix_world @ v.co for v in o.data.vertices])
    path, mid = [], None
    for z in np.arange(0.14, 0.92, 0.04):
        s = pts[abs(pts[:, 2] - z) < 0.02]
        if mid is not None: s = s[np.hypot(*(s[:, :2] - mid).T) < 0.06]
        if len(s) < 8: break
        now = s[:, :2].mean(0)
        mid = now if mid is None else mid * 0.4 + now * 0.6
        path.append((*mid, z))
    path.insert(0, (*path[0][:2], 0.1))
    verts, faces, N = [], [], 9
    for i, (x, y, z) in enumerate(path):
        r = 0.05 * (1 - i / len(path)) ** 0.8 + 0.006 + (0.02 if i == 0 else 0)
        for k in range(N):
            a = 2 * np.pi * k / N
            q = r * (1 + 0.16 * np.sin(a * 3 + i * 0.7))  # leicht knorrig
            verts.append((x + np.cos(a) * q, y + np.sin(a) * q, z))
        if i: faces += [((i - 1) * N + k, (i - 1) * N + (k + 1) % N, i * N + (k + 1) % N, i * N + k) for k in range(N)]
    me = bpy.data.meshes.new('trunk')
    me.from_pydata(verts, [], faces)
    paint(me, lambda p, i: [c * (0.8 + 0.4 * abs(np.sin(p.z * 90 + p.x * 40))) for c in COLOR['Bark']])
    for p in me.polygons: p.use_smooth = True
    t = bpy.data.objects.new('trunk', me)
    scene.collection.objects.link(t)
    return t


for o in dst.objects:
    scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    kind = o.name.split()[-1]
    if kind == 'Needle':
        me = o.data
        faces = random.sample(range(len(me.polygons)), LEAVES)
        verts, tris, tone = [], [], []
        top = max(v.co.z for v in me.vertices)
        for i, f in enumerate(faces):
            c = o.matrix_world @ me.polygons[f].center
            n = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0.9, 0.6))).normalized()
            u = n.orthogonal().normalized()
            u.rotate(__import__('mathutils').Quaternion(n, random.random() * 6.28))
            w = n.cross(u)
            s = LEAF * random.uniform(0.7, 1.4)
            verts += [c + u * s, c - u * s * 0.5 + w * s * 0.8, c - u * s * 0.5 - w * s * 0.8]
            tris.append((3 * i, 3 * i + 1, 3 * i + 2))
            k = random.uniform(0.55, 1.15)
            tone.append((0.105 * k, 0.21 * k, 0.05 * k))
        nm = bpy.data.meshes.new('leaves')
        nm.from_pydata(verts, [], tris)
        paint(nm, lambda p, i: tone[i // 3])
        parts.append(bpy.data.objects.new('leaves', nm))
        scene.collection.objects.link(parts[-1])
        bpy.data.objects.remove(o)
        continue
    bpy.context.view_layer.objects.active = o
    if kind == 'Bark': parts.append(trunk(o))
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m = o.modifiers.new('dec', 'DECIMATE')
    m.ratio = min(1, TARGET[kind] / n)
    bpy.ops.object.modifier_apply(modifier='dec')
    base = COLOR[kind]
    paint(o.data, lambda p, i: [c * (0.75 + 0.5 * abs(np.sin(p.x * 61 + p.z * 47 + p.y * 53))) for c in base])
    for p in o.data.polygons: p.use_smooth = True
    parts.append(o)

mat = bpy.data.materials.new('decor-bonsai')
mat.use_nodes = True
b = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
vc = mat.node_tree.nodes.new('ShaderNodeVertexColor')
vc.layer_name = 'Col'
mat.node_tree.links.new(vc.outputs['Color'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.8
mat.use_backface_culling = False
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    for l in list(o.data.uv_layers): o.data.uv_layers.remove(l)
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
o = bpy.context.object
o.matrix_world, o.parent = o.matrix_world.copy(), None  # hing an einem Empty, das nicht in der Szene liegt
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
o.name = o.data.name = 'decor-bonsai'
o.data.color_attributes.active_color = o.data.color_attributes['Col']
o.data.color_attributes.render_color_index = 0
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_lights=False, export_cameras=False, export_yup=True)
print('[bonsai]', sum(len(p.vertices) - 2 for p in o.data.polygons), 'Dreiecke', o.dimensions)
