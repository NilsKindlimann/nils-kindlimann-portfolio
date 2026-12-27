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
scene.cycles.use_denoising = True  # nur die Karte; Eckpunktwerte lassen sich nicht entrauschen
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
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
ALBEDO = {'floor': (0.19, 0.125, 0.08), 'ceiling': (0.82, 0.76, 0.66), 'wall': (0.70, 0.56, 0.41), 'rug': (0.46, 0.38, 0.27)}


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


# Pro Aufgabe ein Objekt, sonst rechnet Blender für jedes Teil die ganze Szene neu:
#   shell = Raumflächen (Karte) · solid = Einrichtung · cattree = Kratzbaum (steht nur am Handy da, wirft keinen Schatten auf andere)
#   lights = Leuchtkörper: das Licht sitzt darin und muss heraus
JOB = {'shell': 'shell', 'room-cattree': 'cattree'}
jobs = {}
for m in info['meshes']:
    jobs.setdefault('lights' if m['name'] == 'opal-lights' else JOB.get(m['group'], 'solid'), []).append(m)
objs = {}
for job, parts in jobs.items():
    P, N, I, MI, UV, mats = [], [], [], [], [], []
    at = 0
    for k, m in enumerate(parts):
        pos = F(m['position']).reshape(-1, 3).copy()
        if m['at']: pos += np.array(m['at'], np.float32)
        idx = np.frombuffer(raw, np.uint32, m['index'][1], m['index'][0]).astype(np.int32)
        P.append(pos); N.append(F(m['normal']).reshape(-1, 3)); I.append(idx + at); MI.append(np.full(len(idx) // 3, k, np.int32))
        m['start'], m['count'] = at, len(pos)
        at += len(pos)
        if job == 'shell':
            UV.append(F(m['aLight']).reshape(-1, 2)[idx])
            mats.append(material(m['name'], ALBEDO.get(m['name'], ALBEDO['wall'])))
        else:
            soft = {'opal-shades': 0.55, 'linen-curtains': 0.45, 'plant-leaves': 0.3}.get(m['name'], 0)
            mats.append(material(m['name'], F(m['color']).reshape(-1, 3).mean(0).tolist(), soft))
    pos, nor, idx = np.concatenate(P), np.concatenate(N), np.concatenate(I)
    n = len(idx) // 3
    me = bpy.data.meshes.new(job)
    me.vertices.add(len(pos)); me.loops.add(len(idx)); me.polygons.add(n)
    me.vertices.foreach_set('co', np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1).ravel())
    me.loops.foreach_set('vertex_index', idx)
    me.polygons.foreach_set('loop_start', np.arange(0, len(idx), 3, dtype=np.int32))
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set('material_index', np.concatenate(MI))
    me.update()
    me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    me.normals_split_custom_set_from_vertices(np.stack([nor[:, 0], -nor[:, 2], nor[:, 1]], 1).tolist())
    if job == 'shell': me.uv_layers.new(name='light').data.foreach_set('uv', np.concatenate(UV).ravel())
    else: me.color_attributes.active_color = me.color_attributes.new('bake', 'FLOAT_COLOR', 'POINT')
    objs[job] = bpy.data.objects.new(job, me)
    scene.collection.objects.link(objs[job])
    if job == 'lights': objs[job].visible_shadow = objs[job].visible_diffuse = objs[job].visible_transmission = False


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


def show(on, off):
    for o in on: o.hide_render = False
    for o in off: o.hide_render = True


def run(o, shell, kind, samples):
    scene.cycles.samples = samples
    scene.cycles.use_denoising = shell
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    kw = dict(target='IMAGE_TEXTURES' if shell else 'VERTEX_COLORS', use_clear=False, margin=4, margin_type='EXTEND')
    if kind == 'AO': bpy.ops.object.bake(type='AO', **kw)
    else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, **kw)


baked = {}
out = {}
blob = []
size = 0
def put(key, c):
    global size
    blob.append(c.astype(np.float32).tobytes()); out[key] = [size, len(c)]; size += len(blob[-1])


for kind in ('LAMP', 'DAY', 'AO'):
    show(lamps if kind == 'LAMP' else days if kind == 'DAY' else [], (days if kind != 'DAY' else []) + (lamps if kind != 'LAMP' else []))
    img = bpy.data.images.new(kind, T, T, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    for job, o in objs.items():
        objs['cattree'].hide_render = job != 'cattree'
        less = 4 if kind == 'AO' else 1
        if job == 'shell':
            for m in o.data.materials: next(x for x in m.node_tree.nodes if x.type == 'TEX_IMAGE').image = img
            run(o, True, kind, SAMPLES_MAP // less)
            continue
        run(o, False, kind, SAMPLES_VERT // less)
        c = np.zeros(len(o.data.vertices) * 4, np.float32); o.data.color_attributes['bake'].data.foreach_get('color', c)
        baked[(kind, job)] = c.reshape(-1, 4)[:, :3].copy()
    px = np.zeros(T * T * 4, np.float32); img.pixels.foreach_get(px)
    put(f'{kind}/map', px.reshape(-1, 4)[:, :3])
    print('[bake]', kind, 'Karte max/mittel', px.max(), px.mean(), flush=True)

# Eckpunkte, die in einem anderen Teil stecken (Tischbein in der Platte), sehen gar kein Licht und würden dunkle Schlieren
# über die ganze Fläche ziehen: sie übernehmen den Mittelwert ihrer sichtbaren Nachbarn.
for job, o in objs.items():
    if job == 'shell': continue
    n = len(o.data.vertices)
    ok = baked[('AO', job)][:, 0] > 0.05
    e = np.zeros(len(o.data.edges) * 2, np.int32); o.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    e = np.concatenate([e, e[:, ::-1]])
    for _ in range(12):
        src = e[ok[e[:, 0]] & ~ok[e[:, 1]]]
        cnt = np.zeros(n); np.add.at(cnt, src[:, 1], 1)
        new = cnt > 0
        if not new.any(): break
        for kind in ('LAMP', 'DAY', 'AO'):
            c = baked[(kind, job)]; acc = np.zeros((n, 3)); np.add.at(acc, src[:, 1], c[src[:, 0]])
            c[new] = (acc[new] / cnt[new, None]) * 0.75
        ok |= new
    for m in jobs[job]:
        for kind in ('LAMP', 'DAY', 'AO'): put(f"{kind}/{m['group']}/{m['name']}", baked[(kind, job)][m['start']:m['start'] + m['count']])
open(f'{DIR}/light.bin', 'wb').write(b''.join(blob))
json.dump(out, open(f'{DIR}/light.json', 'w'))
