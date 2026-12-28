"""Miras Foto für «Nach neun»: eine Stehlampe zwischen zwei Zügelkisten mit gelben Punkten, auf dem Pflaster im Hof.
Alles aus einfacher eigener Geometrie und prozeduralen Materialien, keine fremden Bilder.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python scripts/story/mira-lamp.py -- /tmp/mira.png 128
  danach: siehe public/story/README.md
"""
import bpy, math, random, sys
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = args[0] if args else '/tmp/mira.png'
SAMPLES = int(args[1]) if len(args) > 1 else 128
random.seed(17)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def material(name, color, rough=0.8, noise=0.0, scale=20.0, bump=0.0, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Base Color'].default_value = (*color, 1)
    if emit:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = emit
    if noise or bump:
        co = nt.nodes.new('ShaderNodeTexCoord')
        tx = nt.nodes.new('ShaderNodeTexNoise')
        tx.inputs['Scale'].default_value = scale
        tx.inputs['Detail'].default_value = 8
        nt.links.new(co.outputs['Object'], tx.inputs['Vector'])
        if noise:
            r = nt.nodes.new('ShaderNodeValToRGB')
            r.color_ramp.elements[0].position = 0.3
            r.color_ramp.elements[1].position = 0.72
            r.color_ramp.elements[0].color = (*[c * (1 - noise) for c in color], 1)
            r.color_ramp.elements[1].color = (*[min(1, c * (1 + noise)) for c in color], 1)
            nt.links.new(tx.outputs['Fac'], r.inputs['Fac'])
            nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump')
            bp.inputs['Strength'].default_value = bump
            bp.inputs['Distance'].default_value = 0.01
            nt.links.new(tx.outputs['Fac'], bp.inputs['Height'])
            nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def box(name, size, at, mat, rot=(0, 0, 0), bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = bevel, 2
    o.data.materials.append(mat)
    if parent:
        o.parent = parent
    return o


def lathe(name, pts, at, mat, seg=48):
    v, f = [], []
    for r, z in pts:
        for i in range(seg):
            a = i / seg * math.tau
            v.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(len(pts) - 1):
        for i in range(seg):
            k = (i + 1) % seg
            f.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    o.location = at
    S.collection.objects.link(o)
    me.materials.append(mat)
    return o


# Pflaster: versetzte Reihen, jeder Stein etwas anders hoch, gedreht und getönt
stones = [material(f'stein{i}', c, 0.82, 0.28, 34, 0.55) for i, c in enumerate([(.155, .148, .14), (.2, .19, .175), (.125, .122, .12), (.18, .165, .145)])]
row, y = 0, -1.6
while y < 2.3:
    d = 0.098
    x = -2.7 + (0.055 if row % 2 else 0)
    while x < 2.4:
        w = 0.105 + random.uniform(-0.012, 0.014)
        o = box('stein', (w - 0.011, d - 0.011, 0.07), (x + w / 2, y, -0.035 + random.uniform(-0.004, 0.003)), random.choice(stones),
                (random.uniform(-.025, .025), random.uniform(-.025, .025), random.uniform(-.025, .025)), 0.009)
        x += w
    y += d
    row += 1
box('fugen', (6, 6, 0.02), (0, 0.3, -0.026), material('fuge', (.075, .068, .055), 1, 0.45, 60, 0.8))

# Hauswand mit Sockel, dazu die Kante einer Tür
wall = material('putz', (.5, .43, .335), 0.95, 0.1, 5, 0.35)
box('wand', (6, 0.2, 4), (0, 2.42, 2.0), wall)
box('sockel', (6, 0.24, 0.42), (0, 2.4, 0.21), material('sockel', (.235, .225, .21), 0.9, 0.2, 9, 0.5), bevel=0.012)
wood = material('tuer', (.075, .125, .105), 0.55, 0.14, 7, 0.12)
box('tuer', (0.95, 0.06, 2.2), (1.28, 2.29, 1.12), wood)
for z in (0.55, 1.5):
    box('fuellung', (0.62, 0.03, 0.72 if z > 1 else 0.6), (1.28, 2.25, z), wood, bevel=0.012)
box('schwelle', (1.15, 0.42, 0.09), (1.28, 2.2, 0.045), material('schwelle', (.3, .29, .27), 0.85, 0.16, 14, 0.4), bevel=0.01)
frame = material('rahmen', (.33, .315, .29), 0.9, 0.12, 12, 0.3)
for x in (0.755, 1.805):
    box('rahmen', (0.12, 0.1, 2.3), (x, 2.29, 1.15), frame, bevel=0.008)

# Türgriff
steel = material('griff', (.45, .44, .42), 0.35, metal=1)
box('schild', (0.04, 0.012, 0.2), (0.88, 2.255, 1.1), steel, bevel=0.004)
box('hals', (0.016, 0.055, 0.016), (0.88, 2.23, 1.13), steel, bevel=0.004)
box('druecker', (0.115, 0.016, 0.018), (0.93, 2.205, 1.13), steel, bevel=0.007)

# Zügelkisten
card = material('karton', (.4, .262, .145), 0.9, 0.09, 18, 0.12)
edge = material('spalt', (.07, .045, .026), 1)
tape = material('klebband', (.47, .34, .19), 0.32)
dot = material('punkt', (1.0, .62, .0), 0.5)
pen = material('stift', (.03, .03, .035), 0.7)


def carton(at, size, turn, dots, open_=False):
    e = bpy.data.objects.new('kiste', None)
    S.collection.objects.link(e)
    e.location, e.rotation_euler = at, (0, 0, turn)
    w, d, h = size
    box('korpus', (w, d, h), (0, 0, h / 2), card, bevel=0.006, parent=e)
    # Deckel: zwei Klappen mit Spalt, Klebband darüber und ein Stück die Seite hinunter
    for s in (-1, 1):
        box('klappe', (w - 0.004, d / 2 - 0.004, 0.005), (0, s * d / 4, h + 0.0035), card, (s * random.uniform(-.012, .004), 0, 0), 0.0015, e)
    box('fuge', (w - 0.01, 0.004, 0.006), (0, 0, h + 0.0022), edge, parent=e)
    box('band', (w + 0.002, 0.05, 0.0012), (0, 0, h + 0.0075), tape, parent=e)
    for s in (-1, 1):
        box('band', (0.0012, 0.05, 0.085), (s * (w / 2 + 0.0009), 0, h - 0.038), tape, parent=e)
        # Griffloch an der schmalen Seite
        box('griff', (0.003, 0.095, 0.03), (s * (w / 2 + 0.0002), 0, h * 0.68), edge, bevel=0.0014, parent=e)
    for (x, z, r) in dots:
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=0.0012, location=(x, -d / 2 - 0.0008, z), rotation=(math.pi / 2, 0, 0))
        o = bpy.context.object
        o.data.materials.append(dot)
        o.parent = e
    return e


carton((-0.47, 0.34, 0), (0.56, 0.4, 0.4), 0.2, [(0.135, 0.285, 0.034)])
carton((-0.5, 0.36, 0.408), (0.44, 0.34, 0.27), 0.06, [(-0.1, 0.17, 0.034)])
carton((0.49, 0.3, 0), (0.54, 0.4, 0.42), -0.26, [(-0.12, 0.3, 0.034)])

# Stehlampe: Fuss, Stange, Schirm aus Stoff, Kabel auf dem Boden
brass = material('messing', (.52, .36, .15), 0.34, 0.12, 30, metal=1)
lathe('fuss', [(0, 0.03), (0.02, 0.03), (0.03, 0.026), (0.125, 0.02), (0.135, 0.012), (0.135, 0)], (0.015, 0.36, 0.004), brass)
lathe('stange', [(0.0095, 0.02), (0.0095, 0.7), (0.014, 0.705), (0.014, 0.735), (0.0095, 0.74), (0.0095, 1.32), (0.02, 1.325), (0.02, 1.38), (0, 1.38)], (0.015, 0.36, 0.004), brass)
cloth = material('stoff', (.66, .57, .42), 0.95, 0.05, 90, 0.2)
nt = cloth.node_tree
bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
bs.inputs['Subsurface Weight'].default_value = 0.25
shade = lathe('schirm', [(0.225, 0), (0.222, 0.004), (0.15, 0.27), (0.147, 0.27), (0.219, 0.004), (0.225, 0)], (0.015, 0.36, 1.2), cloth, 72)
shade.rotation_euler = (0.045, -0.055, 0)
trim = material('borte', (.42, .33, .22), 0.9)
for r, z in ((0.2255, 0.004), (0.1505, 0.266)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.0035, major_segments=72, minor_segments=8, location=(0, 0, z))
    bpy.context.object.data.materials.append(trim)
    bpy.context.object.parent = shade
cu = bpy.data.curves.new('kabel', 'CURVE')
cu.dimensions = '3D'
cu.bevel_depth = 0.0035
sp = cu.splines.new('BEZIER')
pts = [(0.1, 0.27, 0.014), (0.21, 0.02, 0.008), (0.05, -0.17, 0.008), (-0.12, -0.05, 0.008), (-0.03, 0.09, 0.012), (0.13, -0.06, 0.012), (0.2, -0.27, 0.008)]
sp.bezier_points.add(len(pts) - 1)
for bp, p in zip(sp.bezier_points, pts):
    bp.co = p
    bp.handle_left_type = bp.handle_right_type = 'AUTO'
ko = bpy.data.objects.new('kabel', cu)
S.collection.objects.link(ko)
cu.materials.append(material('kabel', (.02, .02, .022), 0.5))
box('stecker', (0.026, 0.05, 0.018), (0.215, -0.31, 0.012), material('stecker', (.02, .02, .022), 0.5), (0, 0, -0.25), 0.005)

# ein paar welke Blätter
leaf = material('blatt', (.23, .115, .03), 0.8, 0.3, 20)
for _ in range(15):
    x, yy = random.uniform(-1.1, 1.2), random.choice([random.uniform(1.6, 2.1), random.uniform(-0.6, 1.7)])
    bpy.ops.mesh.primitive_circle_add(vertices=7, radius=random.uniform(.014, .026), fill_type='NGON', location=(x, yy, 0.012), rotation=(random.uniform(-.4, .4), random.uniform(-.4, .4), random.uniform(0, 6)))
    bpy.context.object.scale = (1, 0.55, 1)
    bpy.context.object.data.materials.append(leaf)

# Licht: bedeckter Himmel über dem Hof, von links etwas heller, warme Lampe über der Tür
w = bpy.data.worlds.new('himmel')
S.world = w
w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs['Color'].default_value = (.56, .68, .9, 1)
bg.inputs['Strength'].default_value = 0.42


def area(at, to, size, power, color):
    l = bpy.data.lights.new('l', 'AREA')
    l.size, l.energy, l.color = size, power, color
    o = bpy.data.objects.new('l', l)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    S.collection.objects.link(o)


area((-2.6, -1.2, 3.8), (0, 0.4, 0.4), 2.6, 120, (1, .93, .82))
area((1.28, 1.9, 2.5), (0.7, 0.6, 0), 0.22, 26, (1, .66, .33))

# Kamera: aus der Hand, leicht schief, wie ein schnelles Handybild
cam = bpy.data.cameras.new('c')
cam.lens = 27
cam.dof.use_dof = True
cam.dof.focus_distance = 2.45
cam.dof.aperture_fstop = 5.6
co = bpy.data.objects.new('c', cam)
co.location = (0.2, -2.0, 1.42)
q = (Vector((0.02, 0.45, 0.63)) - co.location).to_track_quat('-Z', 'Y')
co.rotation_euler = q.to_euler()
co.rotation_euler.rotate_axis('Z', 0.022)
S.collection.objects.link(co)
S.camera = co

S.render.engine = 'CYCLES'
S.cycles.samples = SAMPLES
S.cycles.use_denoising = True
try:
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'
    p.get_devices()
    for d in p.devices:
        d.use = True
    S.cycles.device = 'GPU'
except Exception as e:
    print('CPU:', e)
S.render.resolution_x, S.render.resolution_y = 900, 1200
S.view_settings.view_transform = 'AgX'
S.view_settings.exposure = 0.5
S.view_settings.look = 'AgX - Medium High Contrast'
S.render.image_settings.file_format = 'PNG'
S.render.filepath = OUT
bpy.ops.render.render(write_still=True)
