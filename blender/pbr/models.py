# Karten der Modelle fürs Web packen: <slug>-rm.webp (G = Rauheit, B = Metall) und <slug>-n.webp (Normalen, OpenGL).
#   Blender -b --factory-startup -P blender/pbr/models.py -- <Ordner aus extract.py> <alte desk-scene.glb> <public/pbr>
# Die alte Datei (git show 8fd8368:public/models/desk-scene.glb) hat dieselben Gitter und UVs wie die heutige und noch alle
# gebackenen Rauheits- und Metallkarten. Liste der Ergebnisse: src/models/pbr-maps.js
import bpy, sys, os, json, struct, subprocess, tempfile
import numpy as np
SRC, GLB, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
TMP = tempfile.mkdtemp()
def read(path):
    img = bpy.data.images.load(path); img.colorspace_settings.name = 'Non-Color'
    w, h = img.size; a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); bpy.data.images.remove(img)
    return a.reshape(h, w, 4)[::-1, :, :3].astype(np.float64)
def fit(a, s):
    while a.shape[0] > s: a = (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
    return a
def save(a, name, q):
    p = os.path.join(TMP, 'x.ppm'); a = np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    with open(p, 'wb') as f: f.write(f"P6\n{a.shape[1]} {a.shape[0]}\n255\n".encode()); f.write(a.tobytes())
    out = os.path.join(OUT, name + '.webp'); subprocess.run(['cwebp', '-quiet', '-q', str(q), '-m', '6', '-sharp_yuv', p, '-o', out], check=True)
    print('[pbr]', name, a.shape[1], os.path.getsize(out) // 1024, 'KB')
def height_normal(h, k):
    dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
    n = np.stack([-dx * k, dy * k, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) / 2 + 0.5
def src(name, key):
    p = os.path.join(SRC, f'{name}-{key}.png'.replace(' ', '_')); return read(p) if os.path.exists(p) else None
# Original-Karten: [Material, Slug, Grösse, Normalen: True = Karte, Zahl = aus Helligkeit]
for name, slug, size, nor in [('1920s Wooden Office Desk', 'desk', 2048, True), ('Bookcase wood', 'bookcase', 1024, 3.0), ('mug_ceramic_pbr', 'mug', 1024, True), ('monitor_displaypro', 'monitor', 1024, None)]:
    r, m, n = (src(name, k) for k in ('Roughness', 'Metallic', 'Normal'))
    r = fit(r, size)[..., 0]; m = np.zeros_like(r) if m is None else fit(m, size)[..., 0]
    if m.shape != r.shape: m = np.full_like(r, m.mean())
    rm = np.stack([np.ones_like(r), r, m], -1)
    save(rm, f'{slug}-rm', 84)
    if nor is None: continue  # die Karte des Monitors ist leer (überall gerade)
    n = fit(n, size); n = n if nor is True else height_normal(n @ np.array([.3, .6, .1]), nor)
    save(n, f'{slug}-n', 88 if size > 1024 else 82)
    print('   ', slug, 'rough', r.mean().round(2), r.std().round(3), 'metal', m.mean().round(2), 'normal', np.abs(n[..., :2] - .5).mean().round(3))
# Gebackene Karten aus der alten Datei
b = open(GLB, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); data = b[28 + jl:]
WANT = {'Back cover_baked': 'mac-back', 'Corps_baked': 'mac-body', 'Kayboard back_baked': 'mac-deck', 'Keyboard_baked': 'mac-keys', 'Top Key_baked': 'mac-top', 'Screan_baked': 'mac-lid',
        'Rideau_baked': 'curtain-a', 'Plane.004_baked': 'curtain-b', 'Tringle_baked': 'rod', 'Barres métal.001_baked': 'usm-bars', 'Pieds.001_baked': 'usm-feet',
        'magic_keyboard': 'keyboard', 'magic_mouse': 'mouse', 'window.001_baked': 'window', 'Cube_baked': 'ph-a', 'Cube.002_baked': 'ph-b', 'Cube.005_baked': 'ph-c', 'Circle_baked': 'ph-d'}
for m in j['materials']:
    slug = WANT.get(m['name']) or ('plant' if m['name'].startswith('Snake Plant') else None)
    t = m.get('pbrMetallicRoughness', {}).get('metallicRoughnessTexture')
    if not slug or not t: continue
    x = j['textures'][t['index']]; i = x.get('extensions', {}).get('EXT_texture_webp', x)['source']; v = j['bufferViews'][j['images'][i]['bufferView']]
    raw = data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    p = os.path.join(OUT, f'{slug}-rm.webp'); open(p, 'wb').write(raw); a = read(p)
    print('[pbr]', slug, a.shape[1], len(raw) // 1024, 'KB rough', a[..., 1].mean().round(2), a[..., 1].std().round(3), 'metal', a[..., 2].mean().round(2), a[..., 2].std().round(2))
