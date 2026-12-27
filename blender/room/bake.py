# Schritt 2 von 3: backt das Raumlicht mit Cycles, in drei getrennten Teilen (Lampen, Tageslicht, Verdeckung).
# Aufruf: Blender -b --factory-startup --python blender/room/bake.py -- <Arbeitsordner aus build.mjs> [Samples Karte] [Samples Punkte]
# Flächen des Raums → Lichtkarte, Möbel → Werte pro Eckpunkt. Schreibt light.bin und light.json in den Arbeitsordner.
import bpy, sys, json, math
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
DIR = args[0]
SAMPLES_MAP = int(args[1]) if len(args) > 1 else 1024
SAMPLES_VERT = int(args[2]) if len(args) > 2 else 1024
info = json.load(open(f'{DIR}/room.json'))
raw = open(f'{DIR}/room.bin', 'rb').read()
R = info['room']
T = info['tile']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'; prefs.get_devices()
for d in prefs.devices: d.use = True
scene.cycles.device = 'GPU'
scene.cycles.use_adaptive_sampling = False
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 5
scene.cycles.sample_clamp_indirect = 4
world = scene.world = bpy.data.worlds.new('w')
world.use_nodes = True
background = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
background.inputs['Color'].default_value = (0, 0, 0, 1)
world.light_settings.distance = 1.1  # so weit reicht die Verdeckung

# three.js (y oben) → Blender (z oben)
zup = lambda v: (v[0], -v[2], v[1])
F = lambda key: np.frombuffer(raw, np.float32, key[1], key[0])

# Mittlere Rückstrahlung pro Oberfläche (linear), für die Farbe des Rückwurfs
ALBEDO = {'floor': (0.13, 0.065, 0.032), 'ceiling': (0.82, 0.76, 0.66), 'wall': (0.70, 0.56, 0.41)}


def material(name, color, through=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); dif.inputs['Color'].default_value = (*color, 1)
    if through:  # Stoffschirm, Vorhang: ein Teil des Lichts geht hindurch
        tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value = (*color, 1)
        mix = nt.nodes.new('ShaderNodeMixShader'); mix.inputs[0].default_value = through
        nt.links.new(dif.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
    else: nt.links.new(dif.outputs[0], out.inputs[0])
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.name = 'bake'
    nt.nodes.active = tex
    return m


objs = []
for m in info['meshes']:
    pos = F(m['position']).reshape(-1, 3).copy()
    nor = F(m['normal']).reshape(-1, 3)
    if m['at']: pos += np.array(m['at'], np.float32)
    idx = np.frombuffer(raw, np.uint32, m['index'][1], m['index'][0]).astype(np.int32)
    n = len(idx) // 3
    me = bpy.data.meshes.new(f"{m['group']}/{m['name']}")
    me.vertices.add(len(pos)); me.loops.add(len(idx)); me.polygons.add(n)
    me.vertices.foreach_set('co', np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1).ravel())
    me.loops.foreach_set('vertex_index', idx)
    me.polygons.foreach_set('loop_start', np.arange(0, len(idx), 3, dtype=np.int32))
    me.update()
    me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    me.normals_split_custom_set_from_vertices(np.stack([nor[:, 0], -nor[:, 2], nor[:, 1]], 1).tolist())
    o = bpy.data.objects.new(me.name, me); scene.collection.objects.link(o)
    shell = m['group'] == 'shell'
    if shell:
        uv = me.uv_layers.new(name='light')
        uv.data.foreach_set('uv', F(m['aLight']).reshape(-1, 2)[idx].ravel())
        col = ALBEDO.get(m['name'], ALBEDO['wall'])
        o.data.materials.append(material(me.name, col))
    else:
        col = F(m['color']).reshape(-1, 3).mean(0).tolist()
        soft = {'opal-shades': 0.55, 'linen-curtains': 0.45, 'plant-leaves': 0.3}.get(m['name'], 0)
        o.data.materials.append(material(me.name, col, soft))
        attr = me.color_attributes.new('bake', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = attr
    objs.append((o, m, len(pos)))


# ---------- Lichter ----------
def lamp(l):
    if 'aim' in l:
        d = bpy.data.lights.new('l', 'SPOT'); d.spot_size = math.radians(118); d.spot_blend = 1.0
    else: d = bpy.data.lights.new('l', 'POINT')
    d.energy = l['power']; d.shadow_soft_size = l['r']
    c = l['color']; d.color = [((int(c[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)]
    o = bpy.data.objects.new('l', d); o.location = zup(l['at']); scene.collection.objects.link(o)
    if 'aim' in l: o.rotation_euler = (Vector(zup(l['aim'])) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o


def window(center, size, direction, power):
    d = bpy.data.lights.new('w', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = power
    o = bpy.data.objects.new('w', d); o.location = zup(center); scene.collection.objects.link(o)
    o.rotation_euler = Vector(zup(direction)).to_track_quat('-Z', 'Z').to_euler()
    return o


lamps = [lamp(l) for l in info['lamps']]
D = R['DOOR']
days = [
    window((-R['W'] - 0.35, R['FLOOR'] + D['h'] / 2 + 0.2, D['z']), (D['w'] + 0.2, D['h']), (1, -0.18, 0), 150),
    window((-0.75, 0.55, R['FRONT'] + 0.03), (0.6, 0.95), (0, -0.25, 1), 45),
]
# Leuchtkörper selbst: das Licht sitzt darin und muss heraus
for o, m, n in objs:
    if m['name'] == 'opal-lights': o.visible_shadow = o.visible_diffuse = o.visible_transmission = False


def show(on, off):
    for o in on: o.hide_render = False
    for o in off: o.hide_render = True


# Diese Teile werfen im Raum keinen Schatten: der Kratzbaum steht nur am Handy da
private = [o for o, m, n in objs if m['group'] in ('room-cattree',)]


def run(o, shell, kind, samples):
    scene.cycles.samples = samples
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    kw = dict(target='IMAGE_TEXTURES' if shell else 'VERTEX_COLORS', use_clear=False, margin=4, margin_type='EXTEND')
    if kind == 'AO': bpy.ops.object.bake(type='AO', **kw)
    else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, **kw)


out = {}
blob = []
size = 0
for kind in ('LAMP', 'DAY', 'AO'):
    show(lamps if kind == 'LAMP' else days if kind == 'DAY' else [], (days if kind != 'DAY' else []) + (lamps if kind != 'LAMP' else []))
    img = bpy.data.images.new(kind, T, T, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    for o, m, n in objs:
        shell = m['group'] == 'shell'
        for p in private: p.hide_render = m['group'] != 'room-cattree'
        if shell:
            next(x for x in o.data.materials[0].node_tree.nodes if x.type == 'TEX_IMAGE').image = img
            run(o, True, kind, SAMPLES_MAP)
            continue
        run(o, False, kind, SAMPLES_VERT)
        c = np.zeros(n * 4, np.float32); o.data.color_attributes['bake'].data.foreach_get('color', c)
        c = c.reshape(-1, 4)[:, :3].astype(np.float32)
        blob.append(c.tobytes()); out[f'{kind}/{o.name}'] = [size, n]; size += c.nbytes
    px = np.zeros(T * T * 4, np.float32); img.pixels.foreach_get(px)
    c = px.reshape(-1, 4)[:, :3].astype(np.float32)
    blob.append(c.tobytes()); out[f'{kind}/map'] = [size, T * T]; size += c.nbytes
    print('[bake]', kind, 'Karte max/mittel', c.max(), c.mean())
open(f'{DIR}/light.bin', 'wb').write(b''.join(blob))
json.dump(out, open(f'{DIR}/light.json', 'w'))
