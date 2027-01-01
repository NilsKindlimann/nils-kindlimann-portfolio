# Karte für den Globus: Länder aus Natural Earth 1:110m (gemeinfrei), gedämpfte Farben wie auf einem alten Schulglobus.
#   Blender -b --factory-startup -P blender/pbr/globe.py -- <ne_110m_admin_0_countries.geojson> <public/pbr>
import sys, os, json, subprocess, tempfile
import numpy as np
SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
W, H, K = 1024, 512, 2
w, h = W * K, H * K
img = np.zeros((h, w, 3)); img[:] = np.array([0x6c, 0x8a, 0x8e]) / 255
lat = np.linspace(90, -90, h)[:, None]
img *= 1 - 0.10 * (np.abs(lat) / 90)[..., None] ** 2
TINT = [(0xc9, 0xb0, 0x7c), (0xb9, 0x9a, 0x6a), (0xa9, 0xa5, 0x77), (0xc4, 0xa0, 0x82), (0xd2, 0xc2, 0x98), (0x9d, 0xa0, 0x84)]
ids = np.zeros((h, w), np.int32)
def fill(ring, n):  # gerade/ungerade, Zeile für Zeile
    p = np.array(ring, float)[:, :2]; x = (p[:, 0] + 180) / 360 * w; y = (90 - p[:, 1]) / 180 * h
    for r in range(max(0, int(y.min())), min(h - 1, int(y.max()) + 1) + 1):
        c = r + 0.5; a, b = y[:-1], y[1:]; hit = (a <= c) != (b <= c)
        if not hit.any(): continue
        xs = np.sort(x[:-1][hit] + (c - a[hit]) / (b[hit] - a[hit]) * (x[1:][hit] - x[:-1][hit]))
        for s, e in zip(xs[0::2], xs[1::2]): ids[r, max(0, int(round(s))):int(round(e))] = n
for f in json.load(open(SRC))['features']:
    n = int(f['properties'].get('MAPCOLOR7') or 1) % 6 + 1
    g = f['geometry']
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        fill(poly[0], n)
        for hole in poly[1:]: fill(hole, 0)
for n, c in enumerate(TINT, 1): img[ids == n] = np.array(c) / 255
edge = (ids != np.roll(ids, 1, 1)) | (ids != np.roll(ids, 1, 0)); img[edge] *= 0.55
land = ids > 0
sea = np.zeros_like(land, float)  # Küste: dunkler Saum im Meer
for d in (2, 4, 6):
    near = land.copy()
    for ax in (0, 1):
        for s in (-d, d): near |= np.roll(land, s, ax)
    sea += near & ~land
img *= 1 - 0.05 * sea[..., None]
for g in range(0, 360, 15): img[:, int(g / 360 * w)] *= 0.86
for g in range(15, 180, 15): img[int(g / 180 * h)] *= 0.86 if g != 90 else 0.6
img = img.reshape(H, K, W, K, 3).mean((1, 3))
p = os.path.join(tempfile.mkdtemp(), 'g.ppm')
with open(p, 'wb') as f: f.write(f'P6\n{W} {H}\n255\n'.encode()); f.write(np.clip(img * 255, 0, 255).astype(np.uint8).tobytes())
subprocess.run(['cwebp', '-quiet', '-q', '80', '-m', '6', p, '-o', os.path.join(OUT, 'globe.webp')], check=True); print('[pbr] globe', os.path.getsize(os.path.join(OUT, 'globe.webp')) // 1024, 'KB')
